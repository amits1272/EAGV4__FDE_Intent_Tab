# Tab Intent Agent: live test report

**Date:** 18 Dec 2026, 12:55 to 1:15 AM (US Central)
**Tester:** Claude, driving Chrome on Amit's Windows PC through the browser-use plugin. Amit loaded the extension and entered the API key himself.
**Build tested:** `main` at 257fd38, then 81109ef, then the commit that adds this report
**Environment:** Google Chrome 159.0.8154.107 (Windows), separate test profile (not Amit's everyday profile), real Gemini API

## Result

**Pass, after two fixes.** The agent loop, tab grouping, mission cards, Save & close and Resume all work against the real Gemini API. The first live run found two problems, both now fixed. With the new default model, a full run takes about **3 seconds**.

## Test setup

Three tabs for two different goals, plus the extension's own pages:

| Tab | Expected mission |
|---|---|
| Google Flights, Dallas to New Delhi | Delhi trip |
| Booking.com, 10 best New Delhi hotels | Delhi trip |
| pandas.merge documentation | pandas research |
| chrome://extensions, extension Options, side panel | must be ignored |

## Test cases

| # | Test | Result | Notes |
|---|---|---|---|
| 1 | Extension loads (Load unpacked) | Pass | Enabled, no manifest errors |
| 2 | Options saves the key and model | Pass | The key stayed in `chrome.storage.local`. It was never shown, logged or typed by Claude |
| 3 | Agent calls `list_tabs` first | Pass | |
| 4 | Clusters tabs by goal, not by site | Pass | Flights + Booking.com became **"Plan Delhi trip"**. The pandas docs became a separate mission |
| 5 | Creates a Chrome tab group for multi-tab missions | Pass | Blue group "Plan Delhi trip" with exactly those 2 tabs |
| 6 | Single-tab mission isn't grouped | Pass | Follows the prompt's "2 or more tabs" rule |
| 7 | Ignores chrome:// and extension pages | Pass | None appeared in any mission |
| 8 | Mission cards show status and next step | Pass | e.g. *"Select specific travel dates on Google Flights to lock in flight prices and filter hotels by neighborhood on Booking.com."* |
| 9 | Save & close | Pass | Tab count went from 6 to 4. The mission appeared under Saved, with 2 tabs and a timestamp |
| 10 | Resume | Pass | Tab count went from 4 to 6. Both URLs reopened in a new group named after the mission, and the saved entry was removed |
| 11 | Agent never closes tabs on its own | Pass | Tabs closed only on the Save & close click |
| 12 | Busy or slow Gemini is handled | Pass after fix | See bug 2 |

## Bugs found and fixed

**Bug 1: the default model was retired (blocker).**
The first run failed straight away with `Gemini API 404: models/gemini-2.5-flash is no longer available to new users`.
*Fix:* default to `gemini-3.5-flash-lite`. The Options page still lets you pick any model.

**Bug 2: no handling for an overloaded API.**
With `gemini-flash-latest`, one run took about 3 minutes, and a later run hung because the API was answering `503 high demand` or not answering at all. The UI sat on "Thinking..." with no feedback.
*Fix:* each Gemini call now has a 90-second timeout and up to 3 attempts, with backoff on 429/503. Each retry appears in the agent log, e.g. "Gemini busy (503), retrying (1/2)...". If all attempts fail, it shows a clear error. This was checked live (the retries showed in the log) and with a simulated 503 in an automated test.

**Model latency measured on the same key ("Say hi" prompt):**

| Model | Result |
|---|---|
| gemini-flash-latest | 503 (overloaded) in 2.2 s |
| gemini-3.5-flash | 200 in 73.9 s |
| gemini-3.5-flash-lite | 200 in 1.2 s |

## Small things noticed (not fixed)

- The group title and mission name can differ slightly ("Trip to New Delhi" for the group, "Plan New Delhi Trip" on the card). The model names them in two separate calls. It's cosmetic.
- Clustering only sees titles and URLs. That's fine for clear cases like these. Reading a short page snippet would help with vague titles (see the Roadmap in README).

## Automated test (CI-style)

A Playwright script also loads the extension in headless Chrome with a mocked Gemini API. It covers the tool loop, invalid tab ids from the model (ignored safely), Save & close, Resume and the 503 retry. All checks pass.
