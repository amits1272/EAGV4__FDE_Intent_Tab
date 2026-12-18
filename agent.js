// A small agent loop on the Gemini API with function calling.
// The model sees the tools in tools.js, decides which to call, sees each
// result, and keeps going until it calls report_missions or runs out of steps.

import { toolDeclarations, toolImpls } from "./tools.js";

const API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const MAX_STEPS = 8;
const MAX_ATTEMPTS = 3;
const CALL_TIMEOUT_MS = 90000;

const SYSTEM_PROMPT = `You are Tab Intent Agent, a browser assistant.
Your job: figure out what the user is trying to get done from their open tabs.

Steps:
1. Call list_tabs.
2. Cluster tabs into "missions" by the user's GOAL, not by website.
   e.g. a Google Flights tab, a hotel tab and a visa page are one mission "Plan Delhi trip".
   A tab that fits no goal can be its own mission or go in "Misc".
3. For each mission with 2 or more tabs, call group_tabs once.
4. Call report_missions once with every mission: name, one-line status, one concrete next step, tab ids, group id.

Rules: never invent tab ids. Keep names under 5 words. Be specific in next_step
(e.g. "Book the 9:40 AM IndiGo flight before the price changes", not "Continue research").`;

export async function runAgent({ apiKey, model, onLog }) {
  if (!apiKey) throw new Error("Add your Gemini API key in the extension options first.");
  const log = onLog || (() => {});

  const contents = [{ role: "user", parts: [{ text: "Organize my open tabs into missions." }] }];

  for (let step = 1; step <= MAX_STEPS; step++) {
    const response = await callGemini({ apiKey, model, contents, log });
    const content = response?.candidates?.[0]?.content;
    if (!content?.parts?.length) throw new Error("The model returned an empty answer.");
    contents.push(content);

    const calls = content.parts.filter((p) => p.functionCall).map((p) => p.functionCall);
    if (calls.length === 0) {
      const text = content.parts.map((p) => p.text || "").join(" ").trim();
      log(`Model replied without a tool call: ${text.slice(0, 200)}`);
      contents.push({ role: "user", parts: [{ text: "Please finish by calling report_missions." }] });
      continue;
    }

    const results = [];
    for (const call of calls) {
      log(`Step ${step}: ${call.name}(${summarizeArgs(call.args)})`);

      if (call.name === "report_missions") {
        return { missions: call.args?.missions || [], steps: step };
      }

      const impl = toolImpls[call.name];
      let result;
      try {
        result = impl ? await impl(call.args || {}) : { error: `Unknown tool ${call.name}` };
      } catch (err) {
        result = { error: String(err?.message || err) };
      }
      results.push({ functionResponse: { name: call.name, response: result } });
    }
    contents.push({ role: "user", parts: results });
  }

  throw new Error(`Agent stopped after ${MAX_STEPS} steps without reporting.`);
}

async function callGemini({ apiKey, model, contents, log = () => {} }) {
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents,
    tools: [{ functionDeclarations: toolDeclarations }],
    generationConfig: { temperature: 0.2 },
  });

  // Retry when Gemini is overloaded (429/503) or a call hangs.
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CALL_TIMEOUT_MS);
    try {
      const res = await fetch(`${API_BASE}/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body,
        signal: controller.signal,
      });
      if (res.ok) return res.json();
      const text = await res.text();
      if ((res.status === 429 || res.status === 503) && attempt < MAX_ATTEMPTS) {
        log(`Gemini busy (${res.status}), retrying (${attempt}/${MAX_ATTEMPTS - 1})...`);
        await sleep(2000 * attempt);
        continue;
      }
      throw new Error(`Gemini API ${res.status}: ${text.slice(0, 300)}`);
    } catch (err) {
      if (err.name === "AbortError" && attempt < MAX_ATTEMPTS) {
        log(`Gemini took over ${CALL_TIMEOUT_MS / 1000}s, retrying (${attempt}/${MAX_ATTEMPTS - 1})...`);
        continue;
      }
      if (err.name === "AbortError") throw new Error("Gemini did not answer in time. Try again in a minute.");
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function summarizeArgs(args) {
  if (!args) return "";
  if (args.title) return `"${args.title}", ${args.tab_ids?.length ?? 0} tabs`;
  if (args.missions) return `${args.missions.length} missions`;
  return "";
}
