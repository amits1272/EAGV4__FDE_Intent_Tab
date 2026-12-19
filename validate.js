// Validates the agent's final JSON (the report_missions arguments) against the
// mission schema below. Returns a list of human-readable errors; empty = valid.
//
// Schema (also sent to the model as the report_missions function declaration):
// {
//   "missions": [
//     { "name": string (1-60 chars),
//       "status": string (1-200 chars),
//       "next_step": string (1-200 chars),
//       "tab_ids": integer[] (>= 1, each an open tab, no tab in two missions),
//       "group_id"?: integer }
//   ]
// }
// Extra rule: every tab the agent saw in list_tabs must be in exactly one mission.

export function validateMissions(args, knownTabIds = null) {
  const errors = [];
  if (!args || typeof args !== "object") return ["Reply is not a JSON object."];
  const missions = args.missions;
  if (!Array.isArray(missions)) return ['"missions" must be an array.'];
  if (missions.length === 0) return ['"missions" must contain at least one mission.'];

  const seen = new Map();
  missions.forEach((m, i) => {
    const at = `missions[${i}]`;
    if (!m || typeof m !== "object") { errors.push(`${at} must be an object.`); return; }
    for (const [field, max] of [["name", 60], ["status", 200], ["next_step", 200]]) {
      const v = m[field];
      if (typeof v !== "string" || !v.trim()) errors.push(`${at}.${field} must be a non-empty string.`);
      else if (v.length > max) errors.push(`${at}.${field} is longer than ${max} characters.`);
    }
    if (!Array.isArray(m.tab_ids) || m.tab_ids.length === 0) {
      errors.push(`${at}.tab_ids must be a non-empty array of integers.`);
    } else {
      for (const id of m.tab_ids) {
        if (!Number.isInteger(id)) errors.push(`${at}.tab_ids contains a non-integer: ${JSON.stringify(id)}.`);
        else if (knownTabIds && !knownTabIds.has(id)) errors.push(`${at}.tab_ids contains ${id}, which is not an open tab.`);
        else if (seen.has(id)) errors.push(`Tab ${id} is in both missions[${seen.get(id)}] and ${at}.`);
        else seen.set(id, i);
      }
    }
    if (m.group_id != null && !Number.isInteger(m.group_id)) errors.push(`${at}.group_id must be an integer if present.`);
  });

  if (knownTabIds) {
    const missing = [...knownTabIds].filter((id) => !seen.has(id));
    if (missing.length) errors.push(`These tabs are in no mission: ${missing.join(", ")}. Put every tab in exactly one mission.`);
  }
  return errors;
}
