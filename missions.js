// Saved missions live in chrome.storage.local so they survive restarts.

const KEY = "savedMissions";

export async function listSaved() {
  const data = await chrome.storage.local.get(KEY);
  return data[KEY] || [];
}

// Save a mission's tabs, then close them (only on the user's click).
export async function saveAndClose(mission) {
  const tabs = await Promise.all(
    mission.tab_ids.map((id) => chrome.tabs.get(id).catch(() => null))
  );
  const open = tabs.filter(Boolean);
  const saved = {
    id: crypto.randomUUID(),
    name: mission.name,
    status: mission.status,
    next_step: mission.next_step,
    savedAt: Date.now(),
    tabs: open.map((t) => ({ title: t.title, url: t.url })),
  };
  const all = await listSaved();
  await chrome.storage.local.set({ [KEY]: [saved, ...all] });
  if (open.length) await chrome.tabs.remove(open.map((t) => t.id));
  return saved;
}

// Reopen a saved mission as a tab group and remove it from storage.
export async function restore(savedId) {
  const all = await listSaved();
  const mission = all.find((m) => m.id === savedId);
  if (!mission) return;
  const created = [];
  for (const t of mission.tabs) {
    created.push(await chrome.tabs.create({ url: t.url, active: false }));
  }
  if (created.length) {
    const groupId = await chrome.tabs.group({ tabIds: created.map((t) => t.id) });
    await chrome.tabGroups.update(groupId, { title: mission.name.slice(0, 40) });
  }
  await chrome.storage.local.set({ [KEY]: all.filter((m) => m.id !== savedId) });
}

export async function forget(savedId) {
  const all = await listSaved();
  await chrome.storage.local.set({ [KEY]: all.filter((m) => m.id !== savedId) });
}
