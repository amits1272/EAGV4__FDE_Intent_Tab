# EAGV4 FDE Intent Tab: Tab Intent Agent

This repository holds my **Session 1 assignment for EAG V4** (Extensive Agentic GenAI, The School of AI): a Chrome extension built around an LLM agent.

**Tab Intent Agent** looks at your open tabs and works out *what you are trying to get done*. It groups the tabs into goal-based **missions**, tells you how far along each one is and what to do next, and lets you save a mission and pick it up later.

> Most tab managers sort tabs by website. This one sorts them by **intent**.

▶️ **[Watch the 1-minute animated explainer](docs/how-it-works.mp4)** · 🎬 **[Demo guide and 2-minute script](docs/DEMO_GUIDE.md)**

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
agent.js         Agent loop, system prompt, Gemini API call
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
