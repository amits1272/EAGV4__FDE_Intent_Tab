import { runAgent } from "./agent.js";
import { listSaved, saveAndClose, restore, forget } from "./missions.js";

const $ = (id) => document.getElementById(id);
const DEFAULT_MODEL = "gemini-3.5-flash-lite";

$("openOptions").addEventListener("click", (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});

$("run").addEventListener("click", async () => {
  const btn = $("run");
  btn.disabled = true;
  btn.textContent = "Thinking...";
  $("log").innerHTML = "";
  const stream = $("stream");
  stream.textContent = "";
  const cursor = document.createElement("span");
  cursor.className = "cursor";
  stream.append(cursor);
  try {
    const { apiKey, model } = await chrome.storage.local.get(["apiKey", "model"]);
    const { missions } = await runAgent({
      apiKey,
      model: model || DEFAULT_MODEL,
      onLog: (line) => addLog(line),
      onText: (chunk) => {
        cursor.before(document.createTextNode(chunk));
        stream.scrollTop = stream.scrollHeight;
      },
    }).then((r) => { addLog(`Done: ${r.missions.length} missions in ${(r.metrics.latencyMs / 1000).toFixed(1)}s, ${r.metrics.inputTokens + r.metrics.outputTokens} tokens.`); return r; });
    await renderMissions(missions);
  } catch (err) {
    addLog(String(err.message || err), true);
  } finally {
    cursor.remove();
    btn.disabled = false;
    btn.textContent = "Find my missions";
  }
});

function addLog(text, isError = false) {
  const li = document.createElement("li");
  li.textContent = text;
  if (isError || text.startsWith("✗")) li.className = "err";
  else if (text.startsWith("✓")) li.className = "ok";
  $("log").appendChild(li);
  $("log").scrollTop = $("log").scrollHeight;
}

async function renderMissions(missions) {
  const box = $("missions");
  box.innerHTML = "";
  if (!missions.length) {
    box.innerHTML = '<p class="empty">No missions found.</p>';
    return;
  }
  for (const m of missions) {
    const tabs = await Promise.all(m.tab_ids.map((id) => chrome.tabs.get(id).catch(() => null)));
    const card = el("div", "card");
    card.append(el("h3", "", m.name), el("p", "status", m.status), el("p", "next", m.next_step));
    const ul = el("ul");
    tabs.filter(Boolean).forEach((t) => ul.append(el("li", "", t.title)));
    card.append(ul);

    const row = el("div", "row");
    const focus = el("button", "", "Go to tabs");
    focus.onclick = () => {
      const first = tabs.find(Boolean);
      if (first) chrome.tabs.update(first.id, { active: true });
    };
    const save = el("button", "", "Save & close");
    save.onclick = async () => {
      await saveAndClose(m);
      card.remove();
      renderSaved();
    };
    row.append(focus, save);
    card.append(row);
    box.append(card);
  }
}

async function renderSaved() {
  const box = $("saved");
  const saved = await listSaved();
  box.innerHTML = "";
  if (!saved.length) {
    box.innerHTML = '<p class="empty">Nothing saved yet.</p>';
    return;
  }
  for (const m of saved) {
    const card = el("div", "card");
    const when = new Date(m.savedAt).toLocaleString();
    card.append(el("h3", "", m.name), el("p", "status", `${m.tabs.length} tabs · saved ${when}`), el("p", "next", m.next_step));
    const row = el("div", "row");
    const resume = el("button", "", "Resume");
    resume.onclick = async () => { await restore(m.id); renderSaved(); };
    const del = el("button", "", "Forget");
    del.onclick = async () => { await forget(m.id); renderSaved(); };
    row.append(resume, del);
    card.append(row);
    box.append(card);
  }
}

function el(tag, cls = "", text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

renderSaved();
