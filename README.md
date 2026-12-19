# EAGV4 FDE Intent Tab: Tab Intent Agent

This repository holds my **Session 1 assignment for EAG V4** (Extensive Agentic GenAI, The School of AI): a Chrome extension built around an LLM agent.

**Tab Intent Agent** looks at your open tabs and works out *what you are trying to get done*. It groups the tabs into goal-based **missions**, tells you how far along each one is and what to do next, and lets you save a mission and pick it up later.

> Most tab managers sort tabs by website. This one sorts them by **intent**.

▶️ **[Animated explainer video](docs/how-it-works.mp4)** · 🧭 **[Interactive animated walkthrough (HTML)](docs/how-it-works.html)** · 🎬 **[Demo guide and 2-minute script](docs/DEMO_GUIDE.md)**

---

## What it does

| You have open | The agent produces |
|---|---|
| Google Flights, a Marriott page, an Indian e-visa page | **Plan Delhi trip**: "Flights compared, hotel not booked." Next: "Book the hotel for Jan 12-18 before rates rise." |
| A Stack Overflow answer, pandas docs, a GitHub issue | **Fix pandas merge bug**: "Found the likely cause (dtype mismatch)." Next: "Cast `user_id` to int in both frames and re-run." |
| A YouTube lecture, the Axiom course page | **EAG V4 Session 2 prep**: ... |

For each mission you can:
- **Go to tabs**: jump to the mission's tabs (they are already in a named Chrome tab group).
- **Save & close**: store the tabs and the next step, then close them to free memory and attention.
- **Resume**: reopen a saved mission as a tab group, right where you left it.

---

## How the agent works

The extension runs a small **agent loop** (`agent.js`) on the Gemini API with **function calling**. The model is not told what to do step by step. It is given tools and a goal, and it decides which tools to call.

```
User clicks "Find my missions"
        │
        ▼
┌──────────────┐   list_tabs()                 ┌──────────────────┐
│              │ ────────────────────────────▶ │                  │
│   Gemini     │ ◀──── tab ids, titles, urls ─ │  Chrome APIs     │
│   (LLM)      │                               │  (tools.js)      │
│              │   group_tabs(title, ids, color)│                  │
│  plans and   │ ────────────────────────────▶ │  chrome.tabs     │
│  decides     │ ◀──── group id ────────────── │  chrome.tabGroups│
│              │   ... once per mission ...    │                  │
│              │   report_missions([...])      └──────────────────┘
└──────┬───────┘
       ▼
Side panel shows mission cards (name, status, next step, tabs)
```

### Tools

| Tool | What it does |
|---|---|
| `list_tabs` | Reads the tabs in the current window: id, title, URL, active, current group |
| `group_tabs` | Creates a named, coloured Chrome tab group for one mission |
| `report_missions` | The final answer: each mission's name, status, next step, tab ids. Ends the loop |

### Guardrails

- The agent can **read and group** tabs, but it has **no tool to close anything**. Tabs close only when you click *Save & close*.
- The loop stops after **8 steps** at most.
- Tab ids returned by the model are checked against real open tabs before use.
- Only tab titles and URLs are sent to the model. Page contents are never read. Browser pages such as `chrome://` are skipped.
- Your API key stays in `chrome.storage.local` in your own browser.

---

## Project structure

```
manifest.json    Manifest V3 (permissions: tabs, tabGroups, storage, sidePanel)
background.js    Opens the side panel when the toolbar icon is clicked
agent.js         Agent loop, system prompt, streaming Gemini call, validation + retry
validate.js      Mission JSON schema validator
eval.html/.js    Two-model eval page (results table)
eval_tasks.js    Baseline task set with expected groupings
tools.js         Tool declarations (for the LLM) and implementations (Chrome APIs)
missions.js      Save / resume / forget missions in chrome.storage.local
sidepanel.html   Side panel UI: run button, live agent log, mission cards
sidepanel.css
sidepanel.js
options.html     Settings page: Gemini API key and model
options.js
```

---

## Install and run

1. Get a free Gemini API key at <https://aistudio.google.com/apikey>.
2. Clone this repo:
   ```bash
   git clone https://github.com/amits1272/EAGV4__FDE_Intent_Tab.git
   ```
3. In Chrome, open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, and pick the cloned folder.
4. Right-click the extension icon, choose **Options**, paste your API key and click **Save**.
   The model defaults to `gemini-3.5-flash-lite` (fast, and supports function calling; in testing it answered in about 1 second while larger Flash models were overloaded). Any Gemini model with function calling works.
5. Open tabs for two or three different tasks, click the extension icon, and press **Find my missions**.
   Watch the **Agent log** to see each tool call the model makes.

---

## Setting up on a new machine

See [NEW_LAPTOP_SETUP.md](NEW_LAPTOP_SETUP.md) for the full install checklist (Git, VS Code, Node, Claude Code, folders, extension).

---

## Latest test results

**Live eval on real Gemini, 18 Dec 2026, 6:05 PM CT.** Baseline task set, model `gemini-3.5-flash-lite`:

| Task | Result | Grouping accuracy | Valid JSON (1st try) | Latency |
|---|---|---|---|---|
| Trip + coding bug + lecture | ✅ pass | 1.00 | yes | 2.7 s |
| Same site, different goals (YouTube) | ✅ pass | 1.00 | yes | 2.8 s |
| One goal across many sites | ✅ pass | 1.00 | yes | 1.8 s |
| Work vs personal shopping | ⏳ rate-limited (429), re-run | | | |
| Course study session | ⏳ rate-limited (429), re-run | | | |
| Single tab | ⏳ rate-limited (429), re-run | | | |

Every task that ran passed with perfect grouping on its first valid-JSON attempt, in under 3 seconds. The remaining tasks, and the second model, hit the free-tier per-minute quota because both models ran in parallel. The eval now runs them one at a time and honors Google's `retryDelay`. The full two-model table goes in **[RESULTS.md](RESULTS.md)** after a re-run.

**Live side-panel tests on Amit's Chrome:**

| Test | Result |
|---|---|
| **Session 2 build, real Gemini (6:19 PM CT)** | ✅ **Streaming**: the "Model (streaming)" box filled live with the model's reasoning ✅ **Schema**: `✓ JSON valid against the mission schema` on the first try ✅ 7 missions from the real window in **4.5 s, 7,326 tokens** |
| Trip / pandas / lecture tabs | ✅ "Plan Delhi Trip" (Flights + Booking.com), "Pandas Merge Debugging" (docs + GitHub issue) |
| Save & close, then Resume | ✅ 6 tabs → 4 → 6, regrouped under the mission name |
| Retired default model (`gemini-2.5-flash`) | 🐞 found and fixed: default is now `gemini-3.5-flash-lite` |
| Gemini overloaded (503) | 🐞 found and fixed: 90 s timeout + retries |

**Automated tests (headless Chrome, mocked Gemini SSE):** streaming text shown live ✅, `thoughtSignature` preserved ✅, forced schema failure, then one retry with the exact error, then valid ✅, eval page end to end ✅.

Full details: [TEST_REPORT.md](TEST_REPORT.md).

---

## Session 2: streaming, structured output and model eval

| Requirement | Where |
|---|---|
| Connected to Gemini Flash | `agent.js`, default `gemini-3.5-flash-lite` (pick any model in Settings) |
| **Streaming**: the reply appears while it arrives | `agent.js` calls `:streamGenerateContent?alt=sse` and parses the Server-Sent Events. The side panel's **Model (streaming)** box shows the model's reasoning word by word |
| **JSON that follows a schema, validated every time** | The final answer is the `report_missions` JSON, whose schema is declared in `tools.js`. `validate.js` checks every reply: required fields, types, lengths, real tab ids, no tab in two missions, and every tab covered |
| **Retry once with the error** | If validation fails, `agent.js` sends the exact problems back to the model and asks again, once. The log shows `✗ JSON invalid: …`, then `↻ Retrying…`, then `✓ JSON valid` |
| **Baseline task set on two models** | `eval_tasks.js` holds 6 fixed tab scenarios with expected groupings. `eval.html` (the **Run eval** link in the side panel) runs them on two models with mocked tools and reports success, valid-JSON rate, latency, tokens and cost |
| **Results table** | [RESULTS.md](RESULTS.md) |

---

## Roadmap

- Run fully on-device with Chrome's built-in Gemini Nano (Prompt API), so no data leaves the browser.
- Read a short snippet of each page for sharper clustering.
- Remind you about a saved mission after a few days.
- Track missions across windows and devices.

---

## Course

- **Course:** EAG V4, The School of AI (instructor: Rohan Shravan)
- **Assignment:** Session 1, *Project Kickoff, Foundations & the SDLC Baseline*

## License

MIT, see [LICENSE](LICENSE).
