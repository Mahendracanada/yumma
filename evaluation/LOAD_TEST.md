# Yumma load test and cost to serve

Run it yourself: `npm run loadtest` (results in `evaluation/load-test-results.json`).

## What I measured (25 November 2026, Yumma 2.8.0)

Yumma ran on **one CPU core** (cloud Intel Xeon, Node 22), with synthetic data and the AI step off. The test replayed all 216 challenge messages, 32 at a time, from 4,000 simulated phones, for 20 seconds per endpoint after a 3-second warm-up.

| What was checked | Per second | Typical (p50) | p95 | p99 | Failed |
|---|---|---|---|---|---|
| Message check: what the Android app sends for each new message | **10,722** | 2.8 ms | 4.1 ms | 6.0 ms | 0 of 214,454 |
| Full intervention: hologram, trace and tamper-evident record written | **1,374** | 22.2 ms | 33.1 ms | 49.2 ms | 0 of 27,529 |

A second run gave 10,850 and 1,412 per second.

## What that means for cost to serve (planning estimate)

These assumptions are deliberately heavy:

- **Messages:** each family's phones receive 200 messages a day (6,000 a month), and every one is checked.
- **Interventions:** 30 full interventions per family a month.
- **Busy hours:** the busiest hour carries three times the average load, and servers stay half idle even then.

| | |
|---|---|
| CPU per family per month | 6,000 ÷ 10,722 + 30 ÷ 1,374 ≈ 0.58 core-seconds |
| Usable core-seconds per core per month | 2,592,000 × 50% ÷ 3 = 432,000 |
| **Families per CPU core** | **≈ 740,000**; I use "more than 500,000" |
| **100,000 families** | Two 1-CPU servers for resilience (Render Standard, $25 a month each ≈ AED 184), plus AI at 100 checks per family a month (≈ AED 4,000) |
| **Total compute and AI** | **≈ AED 4,200 a month, about 4 fils per family**, or 0.2% of AED 20 a month sponsored pricing |

**Not included:** storage, support, sales, security reviews and staff. Message volume per family is a planning assumption, so the supervised pilot measures the real figure. The message check runs the rules only. The optional AI step runs only in the full intervention, so the AI cost doesn't grow with message volume.
