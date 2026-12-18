# Tab Intent Agent: Demo guide

A 2-minute demo you can record, plus what is happening under the hood at each step, so you can explain it confidently.

> Watch [`how-it-works.mp4`](how-it-works.mp4) first (about 60 seconds). It animates the same flow you'll demo.

---

## The big picture

```mermaid
flowchart LR
    U([You click<br/>Find my missions]) --> P[Side panel<br/>sidepanel.js]
    P --> A{{Agent loop<br/>agent.js}}
    A -- "prompt + tools" --> G[(Gemini<br/>LLM)]
    G -- "function call" --> A
    A -- "run tool" --> T[Tools<br/>tools.js]
    T -- "chrome.tabs<br/>chrome.tabGroups" --> C[Your Chrome tabs]
    T -- "result" --> A
    A -- "report_missions" --> P
    P --> M[Mission cards<br/>Save / Resume<br/>missions.js]
```

**In one sentence:** the LLM never touches Chrome directly. It *asks* for tools by name, the extension runs them, sends back the results, and the LLM decides what to do next until it reports the final answer.

---

## One run, step by step

```mermaid
sequenceDiagram
    autonumber
    participant You
    participant Panel as Side panel
    participant Agent as Agent loop
    participant Gemini
    participant Chrome
    You->>Panel: Click "Find my missions"
    Panel->>Agent: runAgent()
    Agent->>Gemini: System prompt + 3 tool definitions
    Gemini-->>Agent: call list_tabs()
    Agent->>Chrome: chrome.tabs.query()
    Chrome-->>Agent: 5 tabs (id, title, url)
    Agent->>Gemini: here are the tabs
    Gemini-->>Agent: call group_tabs("Plan Delhi trip", [12, 14])
    Gemini-->>Agent: call group_tabs("Fix pandas bug", [13, 15])
    Agent->>Chrome: chrome.tabs.group() + tabGroups.update()
    Chrome-->>Agent: group ids
    Agent->>Gemini: groups created
    Gemini-->>Agent: call report_missions([...])
    Agent->>Panel: missions (name, status, next step)
    Panel->>You: Mission cards appear
```

Each numbered arrow is one line you can point at in the **Agent log** during the demo.

---

## Before you record (setup checklist)

- [ ] Extension loaded (`chrome://extensions`, then **Load unpacked**, then the repo folder)
- [ ] Gemini key saved in the extension's Options (get it at **https://aistudio.google.com/apikey**)
- [ ] All other tabs closed. Open these **5 tabs in one window**, in this mixed order:

| # | Tab | Becomes mission |
|---|---|---|
| 1 | Google Flights: Dallas to New Delhi | ✈️ Plan Delhi trip |
| 2 | `pandas.pydata.org/docs/reference/api/pandas.merge.html` | 🐼 Fix pandas bug |
| 3 | Booking.com: New Delhi hotels | ✈️ Plan Delhi trip |
| 4 | Stack Overflow: "pandas merge returns empty dataframe" | 🐼 Fix pandas bug |
| 5 | YouTube: any LLM / agents lecture | 🎓 Learning |

- [ ] Extension pinned (puzzle icon, then the pin)
- [ ] Recorder ready: **Win + Shift + R** (Snipping Tool), drag over the Chrome window
- [ ] Do one practice run first, then **ungroup** the tabs (right-click a group, then *Ungroup*) before the real take

---

## The 2-minute script

### Scene 1: The problem (0:00 to 0:15)
**On screen:** the messy tab bar. Hover slowly across the 5 tabs.
**Say:** *"Hi, I'm Amit. This is my EAG V4 Session 1 project, Tab Intent Agent. Like everyone, I have tabs open for several tasks, all mixed up: a trip, a coding bug, a lecture."*
**Under the hood:** nothing yet. This sets up the problem.

### Scene 2: Open the agent (0:15 to 0:25)
**Click:** the extension icon, so the side panel slides open.
**Say:** *"Normal tab managers sort by website. Mine uses an LLM agent to sort tabs by what I'm trying to get done."*
**Under the hood:** `background.js` told Chrome to open `sidepanel.html` on icon click.

### Scene 3: The agent thinks (0:25 to 0:55)
**Click:** **Find my missions**. **Point at each line** of the Agent log as it appears.
**Say:**
- At `Step 1: list_tabs()`: *"First the model asks to see my tabs. It doesn't get Chrome access, it calls a tool, and my code runs it."*
- At `Step 2: group_tabs(...)`: *"Now it decides on its own which tabs belong together and asks to group them, once per goal."*
- At `Step 3: report_missions(...)`: *"Finally it reports each mission with a status and a next step. That's the end of the loop."*

**Under the hood:** `agent.js` sends Gemini the system prompt + 3 function declarations. Gemini replies with `functionCall` parts, and the loop runs them through `tools.js` and feeds the results back. There are at most 8 steps, and every call has a 90-second timeout with retries.

### Scene 4: The result (0:55 to 1:15)
**Point:** first at the **coloured tab groups** in the tab bar, then at the **mission cards**.
**Say:** *"It worked out that Flights and the hotel are one goal, Plan Delhi trip, and Stack Overflow plus the pandas docs are another. Each card tells me where I am and the next concrete step."*
**Under the hood:** `chrome.tabs.group()` + `chrome.tabGroups.update()` created the groups. Tab ids the model invents are filtered out before use.

### Scene 5: Save & close (1:15 to 1:30)
**Click:** **Save & close** on the Delhi card. The 2 tabs disappear and the mission appears under *Saved missions*.
**Say:** *"When I'm done for today, Save & close stores the mission and frees up my browser. Notice the agent itself has no tool to close tabs. Only my click can. That's a deliberate guardrail."*
**Under the hood:** `missions.js` writes the titles, URLs and next step to `chrome.storage.local`, then calls `chrome.tabs.remove()`.

### Scene 6: Resume (1:30 to 1:45)
**Click:** **Resume** on the saved mission. The tabs come back as a named group.
**Say:** *"Tomorrow, one click brings the whole mission back, grouped and ready."*

### Scene 7: Wrap up (1:45 to 2:00)
**On screen:** the GitHub repo README.
**Say:** *"The code, the tool design, guardrails and a live test report are on GitHub at amits1272/EAGV4__FDE_Intent_Tab. Thanks for watching!"*

---

## Explain it in an interview (cheat sheet)

| Question | Your answer |
|---|---|
| *What makes it an agent, not a prompt?* | The model chooses which tools to call and in what order. It loops until it decides it's done. |
| *What tools does it have?* | `list_tabs` (read), `group_tabs` (act), `report_missions` (final answer). |
| *How is it kept safe?* | No close tool, 8-step cap, tab ids checked, only titles and URLs sent, key stays in the browser. |
| *What happens if Gemini is down?* | A 90-second timeout, 3 attempts with backoff on 429/503, and a clear error in the log. |
| *What would you add next?* | On-device Gemini Nano, page snippets for better clustering, reminders for saved missions. |

---

## If something goes wrong while recording

| You see | Do this |
|---|---|
| `Gemini busy (503), retrying…` | Fine to keep. It shows the error handling. |
| Red `did not answer in time` | Wait 30 seconds and click again |
| `Add your Gemini API key…` | Options, paste the key, **Save** |
| Only 1 mission | Make sure all tabs are in the **same window** as the side panel |
| Old groups still there | Right-click the group, choose **Ungroup**, and run again |
