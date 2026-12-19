// A small agent loop on the Gemini API with function calling and STREAMING.
// The model sees the tools in tools.js, decides which to call, sees each
// result, and keeps going until it calls report_missions.
//
// Session 2 additions:
//  - Streaming: responses come from :streamGenerateContent (Server-Sent Events);
//    text is passed to onText as it arrives.
//  - Structured output: the final report_missions JSON is validated against the
//    schema in validate.js. If it fails, the model gets ONE retry with the error.
//  - Metrics: latency, tokens, validity, retries, so eval.js can compare models.

import { toolDeclarations, toolImpls } from "./tools.js";
import { validateMissions } from "./validate.js";

const API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const MAX_STEPS = 8;
const MAX_ATTEMPTS = 4;
const CALL_TIMEOUT_MS = 90000;
const MAX_VALIDATION_RETRIES = 1;

const SYSTEM_PROMPT = `You are Tab Intent Agent, a browser assistant.
Your job: figure out what the user is trying to get done from their open tabs.

Steps:
1. Call list_tabs.
2. Cluster tabs into "missions" by the user's GOAL, not by website.
   e.g. a Google Flights tab, a hotel tab and a visa page are one mission "Plan Delhi trip".
   Two YouTube videos about different topics belong to different missions.
3. For each mission with 2 or more tabs, call group_tabs once.
4. Call report_missions once with every mission: name, one-line status, one concrete next step, tab ids, group id.

Before each tool call, write ONE short sentence saying what you are about to do and why.

Rules: never invent tab ids. Every tab from list_tabs must be in exactly one mission.
Keep names under 5 words. Be specific in next_step
(e.g. "Book the 9:40 AM IndiGo flight before the price changes", not "Continue research").`;

export async function runAgent({ apiKey, model, onLog, onText, tools = toolImpls }) {
  if (!apiKey) throw new Error("Add your Gemini API key in the extension options first.");
  const log = onLog || (() => {});
  const text = onText || (() => {});
  const started = performance.now();
  const metrics = { model, steps: 0, inputTokens: 0, outputTokens: 0, validFirstTry: null, validationRetries: 0, valid: false, errors: [] };

  const contents = [{ role: "user", parts: [{ text: "Organize my open tabs into missions." }] }];
  let knownTabIds = null;

  for (let step = 1; step <= MAX_STEPS; step++) {
    metrics.steps = step;
    const { content, usage } = await callGeminiStream({ apiKey, model, contents, log, onText: text });
    metrics.inputTokens += usage?.promptTokenCount || 0;
    metrics.outputTokens += (usage?.candidatesTokenCount || 0) + (usage?.thoughtsTokenCount || 0);
    if (!content?.parts?.length) throw new Error("The model returned an empty answer.");
    contents.push(content);

    const calls = content.parts.filter((p) => p.functionCall).map((p) => p.functionCall);
    if (calls.length === 0) {
      log("Model replied without a tool call; asking it to finish.");
      contents.push({ role: "user", parts: [{ text: "Please finish by calling report_missions." }] });
      continue;
    }

    const results = [];
    for (const call of calls) {
      log(`Step ${step}: ${call.name}(${summarizeArgs(call.args)})`);

      if (call.name === "report_missions") {
        const errors = validateMissions(call.args, knownTabIds);
        if (metrics.validFirstTry === null) metrics.validFirstTry = errors.length === 0;
        if (errors.length === 0) {
          metrics.valid = true;
          log("✓ JSON valid against the mission schema");
          return { missions: call.args.missions, steps: step, metrics: finish(metrics, started) };
        }
        log(`✗ JSON invalid: ${errors.join(" ")}`);
        metrics.errors.push(...errors);
        if (metrics.validationRetries >= MAX_VALIDATION_RETRIES) {
          throw Object.assign(new Error(`Model output failed validation after a retry: ${errors[0]}`), { metrics: finish(metrics, started) });
        }
        metrics.validationRetries++;
        log("↻ Retrying once with the validation error");
        results.push({ functionResponse: { name: call.name, response: {
          error: "Validation failed. Fix these problems and call report_missions again.", problems: errors } } });
        continue;
      }

      const impl = tools[call.name];
      let result;
      try {
        result = impl ? await impl(call.args || {}) : { error: `Unknown tool ${call.name}` };
      } catch (err) {
        result = { error: String(err?.message || err) };
      }
      if (call.name === "list_tabs" && Array.isArray(result?.tabs)) knownTabIds = new Set(result.tabs.map((t) => t.id));
      results.push({ functionResponse: { name: call.name, response: result } });
    }
    contents.push({ role: "user", parts: results });
  }

  throw Object.assign(new Error(`Agent stopped after ${MAX_STEPS} steps without reporting.`), { metrics: finish(metrics, started) });
}

function finish(metrics, started) {
  metrics.latencyMs = Math.round(performance.now() - started);
  return metrics;
}

// One streamed model turn. Retries on 429/503 and on timeouts.
async function callGeminiStream({ apiKey, model, contents, log, onText }) {
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents,
    tools: [{ functionDeclarations: toolDeclarations }],
    generationConfig: { temperature: 0.2 },
  });

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CALL_TIMEOUT_MS);
    try {
      const res = await fetch(`${API_BASE}/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body,
        signal: controller.signal,
      });
      if (!res.ok) {
        const errText = await res.text();
        if ((res.status === 429 || res.status === 503) && attempt < MAX_ATTEMPTS) {
          // Honor the server's RetryInfo.retryDelay (e.g. "23s") when present.
          const m = errText.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/);
          const waitMs = m ? Math.min(65000, Math.ceil(parseFloat(m[1]) * 1000) + 1000) : (res.status === 429 ? 15000 : 2000) * attempt;
          log(`Gemini ${res.status === 429 ? "rate limit" : "busy"} (${res.status}), waiting ${Math.round(waitMs / 1000)}s then retrying (${attempt}/${MAX_ATTEMPTS - 1})...`);
          await sleep(waitMs);
          continue;
        }
        throw new Error(`Gemini API ${res.status}: ${errText.slice(0, 300)}`);
      }
      return await readStream(res, onText);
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

// Parse Server-Sent Events: each "data: {...}" line is one GenerateContentResponse chunk.
// Text parts are merged (and streamed to onText); other parts (function calls,
// with any thoughtSignature) are kept as-is so they can be sent back unchanged.
async function readStream(res, onText) {
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  const parts = [];
  let textPart = null;
  let usage = null;
  let sawText = false;

  const handle = (json) => {
    if (json.usageMetadata) usage = json.usageMetadata;
    for (const p of json?.candidates?.[0]?.content?.parts || []) {
      if (typeof p.text === "string" && !p.thought) {
        if (!textPart) { textPart = { text: "" }; parts.push(textPart); }
        textPart.text += p.text;
        if (p.thoughtSignature) textPart.thoughtSignature = p.thoughtSignature;
        if (p.text) { onText(p.text); sawText = true; }
      } else if (!p.thought) {
        parts.push(p);
        textPart = null;
      }
    }
  };

  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let nl;
    while ((nl = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (line.startsWith("data:")) {
        const data = line.slice(5).trim();
        if (data && data !== "[DONE]") handle(JSON.parse(data));
      }
    }
  }
  const rest = buffer.trim();
  if (rest.startsWith("data:")) handle(JSON.parse(rest.slice(5).trim()));
  if (sawText) onText("\n");
  return { content: { role: "model", parts }, usage };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function summarizeArgs(args) {
  if (!args) return "";
  if (args.title) return `"${args.title}", ${args.tab_ids?.length ?? 0} tabs`;
  if (args.missions) return `${args.missions.length} missions`;
  return "";
}
