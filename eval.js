import { runAgent } from "./agent.js";
import { TASKS, pairAccuracy } from "./eval_tasks.js";

const $ = (id) => document.getElementById(id);
const SUCCESS_THRESHOLD = 0.9; // pairwise agreement with the expected grouping
const PAUSE_MS = 8000; // pause between tasks to stay under free-tier rate limits
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let markdown = "";

function mockTools(task) {
  let nextGroup = 1000;
  return {
    async list_tabs() { return { tabs: task.tabs }; },
    async group_tabs({ tab_ids }) {
      const valid = new Set(task.tabs.map((t) => t.id));
      const ids = (tab_ids || []).filter((id) => valid.has(id));
      if (!ids.length) return { error: "None of those tab ids are open in this window." };
      return { group_id: nextGroup++, grouped_tab_ids: ids };
    },
  };
}

function progress(line) {
  const d = document.createElement("div");
  d.textContent = line;
  $("progress").append(d);
  $("progress").scrollTop = $("progress").scrollHeight;
}

async function runModel(apiKey, model, price) {
  const rows = [];
  for (const [i, task] of TASKS.entries()) {
    if (i > 0) await sleep(PAUSE_MS);
    progress(`[${model}] ${task.name}...`);
    const row = { task: task.name, model };
    try {
      const { missions, metrics } = await runAgent({ apiKey, model, tools: mockTools(task), onLog: (l) => { if (/rate limit|busy|took over/.test(l)) progress(`[${model}]   ${l}`); } });
      Object.assign(row, metrics, { acc: pairAccuracy(task.expected, missions), missions });
    } catch (err) {
      Object.assign(row, err.metrics || {}, { acc: 0, error: String(err.message || err) });
      if (!err.metrics) { row.valid = false; row.validFirstTry = false; }
    }
    row.success = !!row.valid && row.acc >= SUCCESS_THRESHOLD;
    row.cost = ((row.inputTokens || 0) * price.in + (row.outputTokens || 0) * price.out) / 1e6;
    progress(`[${model}] ${task.name}: ${row.success ? "PASS" : "FAIL"} (acc ${row.acc.toFixed(2)}, ${((row.latencyMs || 0) / 1000).toFixed(1)}s)${row.error ? " - " + row.error : ""}`);
    rows.push(row);
  }
  return rows;
}

function summarize(rows) {
  const n = rows.length;
  const pct = (k) => Math.round((100 * rows.filter(k).length) / n) + "%";
  const lat = rows.map((r) => r.latencyMs || 0).sort((a, b) => a - b);
  return {
    model: rows[0].model,
    success: pct((r) => r.success),
    validFirst: pct((r) => r.validFirstTry),
    validFinal: pct((r) => r.valid),
    retries: rows.reduce((s, r) => s + (r.validationRetries || 0), 0),
    avgLat: (lat.reduce((a, b) => a + b, 0) / n / 1000).toFixed(1) + " s",
    p50: (lat[Math.floor(n / 2)] / 1000).toFixed(1) + " s",
    tokens: rows.reduce((s, r) => s + (r.inputTokens || 0) + (r.outputTokens || 0), 0),
    cost: rows.reduce((s, r) => s + r.cost, 0),
  };
}

function render(all, prices) {
  const sums = all.map(summarize);
  const date = new Date().toISOString().slice(0, 16).replace("T", " ");
  let md = `# Results: baseline task set on two models\n\nRun: ${date} · ${TASKS.length} tasks per model · success = valid JSON and ≥ ${SUCCESS_THRESHOLD * 100}% pairwise agreement with the expected grouping.\n\n`;
  md += `| Model | Success | Valid JSON (1st try) | Valid JSON (after 1 retry) | Validation retries | Avg latency | Median latency | Tokens | Cost (USD) |\n|---|---|---|---|---|---|---|---|---|\n`;
  for (const s of sums) md += `| ${s.model} | ${s.success} | ${s.validFirst} | ${s.validFinal} | ${s.retries} | ${s.avgLat} | ${s.p50} | ${s.tokens.toLocaleString()} | $${s.cost.toFixed(4)} |\n`;
  md += `\nPrices used (per 1M tokens, input / output): ` + prices.map((p) => `${p.model} $${p.in} / $${p.out}`).join("; ") + ".\n";
  md += `\n## Per task\n\n| Task | Model | Result | Grouping accuracy | Valid 1st try | Retries | Latency | Tokens |\n|---|---|---|---|---|---|---|---|\n`;
  for (const rows of all) for (const r of rows)
    md += `| ${r.task} | ${r.model} | ${r.success ? "✅ pass" : "❌ fail"} | ${r.acc.toFixed(2)} | ${r.validFirstTry ? "yes" : "no"} | ${r.validationRetries || 0} | ${((r.latencyMs || 0) / 1000).toFixed(1)} s | ${(r.inputTokens || 0) + (r.outputTokens || 0)} |\n`;
  markdown = md;

  const table = (head, body) => `<table><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr>${body.join("")}</table>`;
  $("summary").innerHTML = table(["Model", "Success", "Valid JSON 1st try", "Valid after retry", "Retries", "Avg latency", "Median", "Tokens", "Cost"],
    sums.map((s) => `<tr><td>${s.model}</td><td>${s.success}</td><td>${s.validFirst}</td><td>${s.validFinal}</td><td>${s.retries}</td><td>${s.avgLat}</td><td>${s.p50}</td><td>${s.tokens.toLocaleString()}</td><td>$${s.cost.toFixed(4)}</td></tr>`));
  $("detail").innerHTML = table(["Task", "Model", "Result", "Accuracy", "Valid 1st", "Retries", "Latency", "Missions / error"],
    all.flat().map((r) => `<tr><td>${r.task}</td><td>${r.model}</td><td class="${r.success ? "pass" : "fail"}">${r.success ? "PASS" : "FAIL"}</td><td>${r.acc.toFixed(2)}</td><td>${r.validFirstTry ? "yes" : "no"}</td><td>${r.validationRetries || 0}</td><td>${((r.latencyMs || 0) / 1000).toFixed(1)} s</td><td>${escapeHtml(r.error || (r.missions || []).map((m) => `${m.name} [${m.tab_ids.join(",")}]`).join("; "))}</td></tr>`));
}

const escapeHtml = (s) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);

$("run").addEventListener("click", async () => {
  const { apiKey } = await chrome.storage.local.get("apiKey");
  if (!apiKey) { progress("Add your Gemini API key in Settings first."); return; }
  const prices = [
    { model: $("mA").value.trim(), in: +$("pAin").value, out: +$("pAout").value },
    { model: $("mB").value.trim(), in: +$("pBin").value, out: +$("pBout").value },
  ];
  $("run").disabled = true; $("progress").innerHTML = "";
  try {
    // One model at a time (not in parallel) to stay under free-tier rate limits.
    const all = [];
    for (const [i, p] of prices.entries()) {
      if (i > 0) await sleep(PAUSE_MS);
      all.push(await runModel(apiKey, p.model, p));
    }
    render(all, prices);
    $("copy").disabled = $("download").disabled = false;
    progress("Done.");
  } finally {
    $("run").disabled = false;
  }
});

$("copy").addEventListener("click", async () => { await navigator.clipboard.writeText(markdown); progress("Copied results to clipboard."); });
$("download").addEventListener("click", () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([markdown], { type: "text/markdown" }));
  a.download = "RESULTS.md"; a.click();
});
