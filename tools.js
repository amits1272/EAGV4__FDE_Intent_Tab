// Tools the agent can call. Each tool has a Gemini function declaration
// and a JS implementation that runs against the Chrome extension APIs.
//
// The agent may only READ tabs and GROUP them. Closing tabs is never a tool:
// it happens only when the user clicks "Save & close" in the side panel.

const GROUP_COLORS = ["grey", "blue", "red", "yellow", "green", "pink", "purple", "cyan", "orange"];

const SKIP_URL = /^(chrome|chrome-extension|edge|about|devtools):/;

export const toolDeclarations = [
  {
    name: "list_tabs",
    description:
      "List the user's open tabs in the current window: id, title, url, whether active, and the group it is in (if any).",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "group_tabs",
    description:
      "Put a set of tabs into one Chrome tab group with a short title. Use once per mission. Tabs already in another group are moved.",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string", description: "Short group title, 1-4 words." },
        tab_ids: { type: "array", items: { type: "integer" } },
        color: { type: "string", enum: GROUP_COLORS },
      },
      required: ["title", "tab_ids"],
    },
  },
  {
    name: "report_missions",
    description:
      "Finish the run. Report every mission you found. Call this exactly once, as your last step.",
    parameters: {
      type: "object",
      properties: {
        missions: {
          type: "array",
          items: {
            type: "object",
            properties: {
              name: { type: "string", description: "Goal in a few words, e.g. 'Compare flights to Delhi'." },
              status: { type: "string", description: "One line: how far along the user seems to be." },
              next_step: { type: "string", description: "One concrete suggested next action." },
              tab_ids: { type: "array", items: { type: "integer" } },
              group_id: { type: "integer", description: "Group id returned by group_tabs, if grouped." },
            },
            required: ["name", "status", "next_step", "tab_ids"],
          },
        },
      },
      required: ["missions"],
    },
  },
];

async function currentWindowTabs() {
  const tabs = await chrome.tabs.query({ currentWindow: true });
  return tabs.filter((t) => t.url && !SKIP_URL.test(t.url));
}

export const toolImpls = {
  async list_tabs() {
    const tabs = await currentWindowTabs();
    return {
      tabs: tabs.map((t) => ({
        id: t.id,
        title: (t.title || "").slice(0, 120),
        url: (t.url || "").slice(0, 200),
        active: t.active,
        group_id: t.groupId === chrome.tabGroups.TAB_GROUP_ID_NONE ? null : t.groupId,
      })),
    };
  },

  async group_tabs({ title, tab_ids, color }) {
    const valid = new Set((await currentWindowTabs()).map((t) => t.id));
    const ids = (tab_ids || []).filter((id) => valid.has(id));
    if (ids.length === 0) return { error: "None of those tab ids are open in this window." };
    const groupId = await chrome.tabs.group({ tabIds: ids });
    await chrome.tabGroups.update(groupId, {
      title: String(title || "Mission").slice(0, 40),
      color: GROUP_COLORS.includes(color) ? color : "blue",
    });
    return { group_id: groupId, grouped_tab_ids: ids };
  },

  // report_missions is handled by the agent loop itself (it ends the run).
};
