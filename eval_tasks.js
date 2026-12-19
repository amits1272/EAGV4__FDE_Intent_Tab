// Baseline task set: fixed tab lists with the expected missions.
// The eval runs the real agent loop and the real model, but with MOCK tools,
// so your actual Chrome tabs are never read or grouped.
// expected: lists of tab ids that should end up in the same mission.

const t = (id, title, url) => ({ id, title, url, active: false, group_id: null });

export const TASKS = [
  {
    name: "Trip + coding bug + lecture",
    tabs: [t(1, "Dallas to New Delhi | Google Flights", "https://www.google.com/travel/flights"),
           t(2, "pandas.merge — pandas documentation", "https://pandas.pydata.org/docs/reference/api/pandas.merge.html"),
           t(3, "10 Best New Delhi Hotels | Booking.com", "https://www.booking.com/city/in/new-delhi.html"),
           t(4, "merge returns empty DataFrame · pandas-dev/pandas", "https://github.com/pandas-dev/pandas/issues/41234"),
           t(5, "LLM Agents and Function Calling - Lecture 3 - YouTube", "https://www.youtube.com/watch?v=abc123")],
    expected: [[1, 3], [2, 4], [5]],
  },
  {
    name: "Same site, different goals (YouTube)",
    tabs: [t(11, "Sony WH-1000XM6 vs Bose QC Ultra review - YouTube", "https://www.youtube.com/watch?v=hp1"),
           t(12, "Pandas merge tutorial for beginners - YouTube", "https://www.youtube.com/watch?v=pd1"),
           t(13, "Delhi travel vlog: 3 days in Old Delhi - YouTube", "https://www.youtube.com/watch?v=dl1"),
           t(14, "pandas merge on multiple columns - Google Search", "https://www.google.com/search?q=pandas+merge+on+multiple+columns"),
           t(15, "best time to visit delhi - Google Search", "https://www.google.com/search?q=best+time+to+visit+delhi")],
    expected: [[11], [12, 14], [13, 15]],
  },
  {
    name: "One goal across many sites",
    tabs: [t(21, "Apartments for rent in Austin, TX | Zillow", "https://www.zillow.com/austin-tx/rentals/"),
           t(22, "Austin neighborhoods guide - Reddit r/Austin", "https://www.reddit.com/r/Austin/comments/x1/neighborhoods/"),
           t(23, "Moving truck rental Dallas to Austin | U-Haul", "https://www.uhaul.com/Truck-Rentals/"),
           t(24, "Change your address | USPS", "https://moversguide.usps.com/"),
           t(25, "Austin Energy - Start electric service", "https://austinenergy.com/start-service")],
    expected: [[21, 22, 23, 24, 25]],
  },
  {
    name: "Work vs personal shopping",
    tabs: [t(31, "Q4 roadmap - Google Docs", "https://docs.google.com/document/d/q4roadmap"),
           t(32, "JIRA-1423 Fix login timeout - Jira", "https://company.atlassian.net/browse/JIRA-1423"),
           t(33, "Running shoes for men | Nike", "https://www.nike.com/w/mens-running-shoes"),
           t(34, "Sprint 42 board - Jira", "https://company.atlassian.net/jira/software/projects/APP/boards/1"),
           t(35, "Brooks Ghost 16 review - Runner's World", "https://www.runnersworld.com/gear/brooks-ghost-16")],
    expected: [[31, 32, 34], [33, 35]],
  },
  {
    name: "Course study session",
    tabs: [t(41, "EAG V4 - Session 2 Assignment | Axiom", "https://axiom.theschoolofai.in/courses/x/assignments/eagv4s02asg"),
           t(42, "Structured outputs | Gemini API", "https://ai.google.dev/gemini-api/docs/structured-output"),
           t(43, "Server-sent events - MDN", "https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events"),
           t(44, "Netflix - Stranger Things", "https://www.netflix.com/watch/8100"),
           t(45, "JSON Schema reference", "https://json-schema.org/understanding-json-schema/reference")],
    expected: [[41, 42, 43, 45], [44]],
  },
  {
    name: "Single tab",
    tabs: [t(51, "Weather in Dallas - Google Search", "https://www.google.com/search?q=weather+dallas")],
    expected: [[51]],
  },
];

// Pairwise agreement between expected and predicted grouping (1.0 = perfect).
export function pairAccuracy(expected, missions) {
  const exp = new Map(), got = new Map();
  expected.forEach((g, i) => g.forEach((id) => exp.set(id, i)));
  missions.forEach((m, i) => (m.tab_ids || []).forEach((id) => got.set(id, i)));
  const ids = [...exp.keys()];
  if (ids.length < 2) return got.has(ids[0]) ? 1 : 0;
  let agree = 0, total = 0;
  for (let a = 0; a < ids.length; a++)
    for (let b = a + 1; b < ids.length; b++) {
      total++;
      const sameExp = exp.get(ids[a]) === exp.get(ids[b]);
      const sameGot = got.has(ids[a]) && got.has(ids[b]) && got.get(ids[a]) === got.get(ids[b]);
      if (sameExp === sameGot) agree++;
    }
  return agree / total;
}
