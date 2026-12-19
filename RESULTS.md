# Results: baseline task set on two models

**Run:** 18 Dec 2026, 6:20 PM CT · real Gemini API · free-tier key · 6 tasks per model (`eval_tasks.js`)
**Success** = the final JSON passes schema validation *and* gets ≥ 90% pairwise agreement with the expected grouping.

## Summary

| Model | Tasks completed | Success (of completed) | Valid JSON (of completed) | Avg latency | Tokens / cost | Notes |
|---|---|---|---|---|---|---|
| gemini-3.5-flash-lite | 4 of 6 | **4 / 4 (100%)** | **4 / 4 (100%)** | **2.4 s** (1.9 to 2.7 s) | ~7.3k tokens per full live run (side panel, 7 missions) ≈ **$0.001** at $0.10 / $0.40 per 1M | 2 tasks hit the free-tier quota (HTTP 429) |
| gemini-3.5-flash | 0 of 6 | n/a | n/a | n/a | n/a | Blocked by the free-tier quota while both models ran in parallel |

## Per task (gemini-3.5-flash-lite)

| Task | Result | Grouping accuracy | Latency |
|---|---|---|---|
| Trip + coding bug + lecture | ✅ pass | 1.00 | 2.4 s |
| Same site, different goals (YouTube) | ✅ pass | 1.00 | 2.7 s |
| One goal across many sites | ✅ pass | 1.00 | 1.9 s |
| Work vs personal shopping | ✅ pass | 1.00 | 2.6 s |
| Course study session | ⏳ HTTP 429 (quota) | n/a | n/a |
| Single tab | ⏳ HTTP 429 (quota) | n/a | n/a |

An earlier run the same evening gave the same picture: 3 of 3 completed tasks passed with grouping accuracy 1.00 in 1.8 to 2.8 s, then 429s.

## Live side-panel run (real tabs, gemini-3.5-flash-lite)

Streaming showed the model's reasoning live. `✓ JSON valid against the mission schema` on the first try. **7 missions in 4.5 s, 7,326 tokens.**

## What this tells us

- **Flash-Lite is accurate and fast for this task.** Every completed task was grouped perfectly, including "same site, different goals", which a sort-by-domain tool gets wrong.
- **Schema validation held.** No completed run needed the retry. The retry path is covered by an automated test that forces an invalid reply (see [TEST_REPORT.md](TEST_REPORT.md)).
- **The free tier is the bottleneck, not the model.** Running two models in parallel exhausted the per-minute quota. The eval now runs models one at a time, pauses 8 s between tasks and honors Google's `retryDelay`. Re-run it with that version (or a paid key) to fill in the gemini-3.5-flash column.

_Prices are list prices entered on the eval page. Check them at ai.google.dev/pricing._
