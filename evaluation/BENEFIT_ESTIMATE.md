# What Yumma could be worth to families: an estimate

Prepared by Mahendra Dhillon · 26 November 2026 · Yumma v2.8.0

**This is an estimate built from published UAE figures and Yumma's own test results. It is not a measured outcome.** The 100-seat pilot measures the real effect.

## The answer

For every 10,000 families Yumma protects, I estimate it would stop about **420 scam losses a year** and keep about **Dh3.4 million** with those families. The range runs from about **Dh1.0 million** in the cautious case to **Dh9.3 million** in the optimistic one. It costs about **AED 5,040 a year** to serve those 10,000 families.

| | Cautious | Central | Optimistic |
| --- | --- | --- | --- |
| Families protected | 10,000 | 10,000 | 10,000 |
| Lose money to a scam in a year (A) | 27% → 2,700 | 30% → 3,000 | 33% → 3,300 |
| Scam reaches them as a message Yumma checks (C) | 50% → 1,350 | 60% → 1,800 | 75% → 2,475 |
| Yumma warns, first time it sees the scam (D) | 80% → 1,080 | 93% → 1,674 | 93% → 2,302 |
| The person stops after the warning (H) | 12% → **130** | 25% → **419** | 50% → **1,151** |
| Average loss per victim (L) | Dh8,058 | Dh8,058 | Dh8,058 |
| **Money kept with families, per year** | **Dh1.04 million** | **Dh3.37 million** | **Dh9.27 million** |
| Share of all their scam losses prevented | 4.8% | 14.0% | 34.9% |
| Compared with the cost to serve (AED 5,040 a year) | 207× | 669× | 1,840× |

Losses stopped = families × A × C × D × H. Money kept = losses stopped × L.

## Where each number comes from

| Input | Value used | Source |
| --- | --- | --- |
| A: residents losing money to scams in a year | 27% cautious; 33% optimistic; 30% central, between the two | 27%: The 2024 State of Scams in the UAE, UAE Cybersecurity Council and TRENDS (1,964 respondents), reported by [Khaleej Times, 28 Nov 2024](https://khaleejtimes.com/uae/over-55-of-uae-residents-targeted-by-scams-monthly-shopping-fraud-identity-theft-most-common). 33%: [GASA and Trend Micro, State of Scams in the UAE 2025](https://gasa.org/knowledge-base/blog/scams-hit-uae-residents-every-three-days-on-average-new-research-finds) (one in three lost money in the last year) |
| C: scams arriving as messages | 50–75% (my assumption) | The 2024 survey found most scams in the UAE are delivered through instant messaging, with WhatsApp the most misused platform ([Zawya](https://zawya.com/en/business/technology-and-telecom/2024-state-of-scams-in-uae-survey-reveals-65-scam-awareness-jefqcw8p)); SMS and email add to that. Scams that start on a fake website or a call with no message are left out. |
| D: Yumma warns the first time | 93% central and optimistic; 80% cautious | Tested: 79 of 85 unseen scams warned the first time, over five rounds. The cautious case uses my weakest unseen round, 16 of 20 (see `CHALLENGE_TEST_REPORT_v2.7.md` and `TECHNICAL_TEST_EVIDENCE_v2.8.txt`). The 100% reached after fixes is not used. |
| H: the person stops after the warning | 12% cautious; 25% central and 50% optimistic (my assumptions) | 12%: National Australia Bank found 12% of payments were abandoned after a real-time scam prompt in its app ([NAB, July 2023](https://www.nab.com.au/news/personal-finance/scam-strategy-update)). That figure includes many genuine payments, so it is a floor for real scams. Yumma's warning is more personal: the person's own promise in their own voice, plus a family question a cloned voice can't answer. |
| L: average loss | Dh8,058 | The 2024 survey above. It is the loss before any recovery; only 9% of victims recovered everything. |
| Cost to serve | AED 4,200 a month per 100,000 families → AED 5,040 a year per 10,000 | Measured: `evaluation/LOAD_TEST.md` |

## What it means for a sponsor

A sponsor pays AED 20 per active family a month, AED 2.4 million a year for 10,000 families. That breaks even when Yumma prevents about **298 losses a year, one for every 34 families**. The central estimate is **419, one for every 24 families**, or 1.4 times the sponsor's cost. The cautious case falls below break-even and the optimistic case is 3.9 times above it. Finding out which is true is exactly what the pilot measures.

## What the estimate leaves out

- It counts one person per family. A family usually has more than one adult who could be targeted.
- It leaves out money banks save on reimbursement, fraud investigations and complaints, and the stress victims report: two in three UAE victims felt stressed.
- It counts each family as losing to a scam at most once a year, although victims are often targeted again.

Each of these would make the benefit larger, not smaller.
