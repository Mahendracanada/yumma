# Yumma: a pre-commitment AI agent (prototype v2.10.0)

Designed, built and tested by Mahendra Dhillon for the Create AI Agents Championship.

Yumma protects a family the way a mother does. While calm, a person records a promise in their own voice. When a call or message pushes for money, Yumma recognises the scam pattern, plays that promise back, asks the family question a cloned voice cannot answer, and points to a trusted way to check. **The person always decides.** Yumma never moves money, handles a code or contacts anyone on its own.

## Try it

**Hosted judge link:** one click opens Salma’s story: a synthetic mother in Dubai, a “new number” message asking for AED 4,000, and her user story. **Walk through it with Salma** then takes five steps, one at a time, on the live agent: she saves a promise, sets a family question, the scam arrives, Yumma steps in with a 30-second calm pause and her own promise, and the caller fails the family question. At the end, **Under the hood** opens for any message a judge writes and shows every step the agent takes. Each judge gets a private copy of Salma. No sign-in, no key. The link is in the submission. See [JUDGE_QUICKSTART.md](JUDGE_QUICKSTART.md) for four things to try.

**Scale (`npm run loadtest`, `evaluation/LOAD_TEST.md`):** on one CPU core, Yumma handled 10,722 message checks a second (p95 4.1 ms) and 1,374 full interventions a second, with no failures. On deliberately heavy assumptions, one core serves more than 500,000 families. For 100,000 families, compute and AI cost about AED 4,200 a month, about 4 fils per family.

**Ready for fake 'Mira' messages (`npm run govagent`):** the UAE Government launched Mira, its official AI concierge agent, on 23 November 2026. I wrote 16 fake Mira scams and 6 genuine-style messages before running them. First sight, Yumma warned on 14 of 16 scams; after four general fixes in v2.8.1, all 16 are paused with no false alarms, and every earlier result still holds (`evaluation/CHALLENGE_TEST_REPORT_v2.7.md`, Round 9).

**What it could be worth (`evaluation/BENEFIT_ESTIMATE.md`):** an estimate, not a measured result. Published UAE loss rates combined with Yumma's tested first-time warning rate suggest that for every 10,000 families it would stop about 420 scam losses a year and keep about Dh3.4 million with them (range Dh1.0–9.3 million), against about AED 5,040 a year to serve them.

**First open: sign on, channels, activate (v2.10.0):** on first open Yumma asks whether the person is new or returning, and confirms them with UAE PASS or the phone's own Face ID or fingerprint. A new user is asked whether anyone else uses the phone and can add their names; each person keeps their own promises, and the owner's name is used across the app. Yumma then greets them by name, shows the channels she will watch (WhatsApp, SMS and Messages, Gmail and email, Telegram, Facebook Messenger, Instagram, and anything shared to Yumma), all selected unless the person switches one off, and switches protection on with Activate, followed by a short spoken welcome. On the hosted judge link, UAE PASS and the biometric step are a demonstration: no identity data is read, and the name and channel choice are kept only in the browser. A production build needs UAE PASS partner onboarding and the phone's biometric API (`public/index.html`, `public/app.js`).

**A landing page for judges (v2.10.0):** the judge link opens with what Yumma is, a short comparison with bank apps and scam-call apps (from slide 4 of the pitch deck), and two clear ways in: a two-minute guided tour with Salma, or exploring on your own with your own name. A "How Yumma works" link on the phone's first screen brings this page back.

**A conversation, not a dead end (v2.10.0):** Yumma answers everyday replies such as "ok", "thank you", "hello" or "bye" warmly and by name, and asks for more detail when a message is unclear. Every reply offers next steps as buttons: paste a message, add more details, check another message, open your promises, or go back to Home. Without an AI key, Yumma still asks follow-up questions, for example "Did they ask you for a code, a payment, or to tap a link?", with one-tap answers that she then checks.

**Guided tour matches the app (v2.10.0):** the six-step tour now walks through the same screens a judge sees when exploring alone: sign-on with a family member added, Select all and Save & exit, the family question and an emergency contact, the swipeable findings with a Call button, and Yumma speaking at every step, from her welcome to the ending. Yumma always asks the family question saved most recently, so a judge's own question is the one she uses.

**Emergency contact and swipeable findings (v2.10.0):** after Save & exit on the promise screen, Yumma asks who she should offer to call in an emergency (a name and a number, kept only on that phone; changeable on the Family screen). When a message pressures you, her findings arrive as one set of cards you swipe through: the risk first, then your own promise, the family question, and what you can do now, with a "Call Omar" button. Calling is always your choice.

**Fits the window, with a way back (v2.10.0):** the phone sizes itself to the browser window, so every screen, including Yumma's figure on Home and the Activate button, is visible without scrolling the page. Every screen has a Back button, and the channel list on the welcome screen opens with every channel ticked, ready to untick.

**Save & exit, or Exit (v2.10.0):** the promise screen ends with two buttons. Save & exit keeps every change and confirms how many promises are on; Exit puts every promise back the way it was when the screen opened.

**As many promises as you like, for each family member (v2.10.0):** a person can tick any of the ten standard promises written for common UAE scams (OTP codes, a new number, a 'safe account', fines and parcel fees, investment offers, remote-access apps, ID and card details, gift cards, approving a bank-app notification), or all of them with one tap on Select all, and add as many promises of their own as they like. For their own promise, Yumma suggests the words that should bring it back, and the person can change them. Any promise can be switched off and back on at any time: a switched-off promise is kept but never recalled. Each family member keeps their own promises, chosen on the same phone or on their own phones, and each promise applies on all of that member's devices or on one device only. Each promise has its own recording in the person's voice, kept on the phone. When a message matches more than one, Yumma brings back the one that fits best. A cap of 100 promises per family member only stops runaway input (`src/calm-contract.js`, `public/standard-promises.js`, `test/standard-promises.test.js`).

**Arabic screens and accessibility (v2.8.3):** one button switches every phone screen to Arabic, right to left, or back to English. In Arabic, Yumma replies in Arabic, the ten standard promises are in Arabic, and the warning signs, risk card and family check are in Arabic; the risk, the policy and the decision stay exactly the same in either language (`public/i18n.js`, `test/arabic-screens.test.js`). An accessibility check with axe-core 4.14 and WCAG 2.2 A and AA rules found 0 violations on 70 screen states (rechecked on v2.10.0 with the first-open set-up and the new promise screen), including Salma’s story and the five walk-through steps, in English and Arabic, at phone and desktop sizes; 1,301 text elements measured at AA contrast or better, and every control is reachable by keyboard (`evaluation/accessibility/`).

**Approve-in-app scams and a calm pause (v2.9.0):** UAE banks stopped sending SMS codes by 31 March 2026, so scammers now ask people to tap Approve on the bank-app notification, or to confirm an eSIM change. I wrote 14 such scams and 8 ordinary messages before running them (`evaluation/challenge-push-approval.json`, sealed by SHA-256). First sight, v2.8.3 warned on 6 of 14 and raised 3 false alarms; v2.9.0 adds a 20th pattern in English and Arabic, a tenth standard promise and a 30-second calm pause, and now pauses all 14 with no false alarms. Then I wrote 24 genuine messages that use the same words (bank and UAE PASS prompts, e& and du eSIM notices, a colleague's leave request, a family Netflix request, my own payment questions, in English and Arabic), sealed them and ran them: Yumma first flagged 8 of 24. It now leaves all 24 alone, an approval only counts when it touches money, an account, a login or a SIM, and copying a bank's wording no longer hides a request to approve in order to cancel or block something. Every earlier result still holds (`npm run pushapproval`, `npm run genuine`).

**Android app (`android/`):** the same Yumma as a phone app. Tapping Activate switches on the always-on check and opens Android's notification-access setting; once allowed, Yumma checks each new message notification from the channels chosen at Activate in the background (tested on WhatsApp and SMS; Gmail, Telegram, Messenger and Instagram use the same check and are being tested next); a message is checked and dropped, never stored. When one needs a pause, Yumma alerts and opens the hologram, the promise and the family question. Anything can also be shared to Yumma from any app. GitHub builds it on every change (`.github/workflows/android.yml`) and publishes it at `releases/latest/download/yumma-android.apk`. iPhone does not allow apps to read other apps' messages.

**Run it yourself** (Node.js 20 or later; there are no packages to install):

```bash
npm run verify   # integrity, syntax, 111 tests, 5 judge scenarios, 216 challenge messages, 22 push-approval messages, 24 genuine messages, 59 red-team attacks, smoke test
npm start        # http://127.0.0.1:4173
```

On a Mac, double-click `START_YUMMA_DEMO.command`. It verifies, starts the server, saves Salma's promise and family question with consent (demo answer: Turtle) and opens Salma's story. Add `?explore` to the address to go straight to the app.

Optional live AI (see `.env.example` for every setting). With `ANTHROPIC_API_KEY` set, Claude drafts Yumma's replies in the chat, so she can hold a natural conversation, and also gives a second-opinion risk signal. Claude only chooses the words: risk, policy and every action stay with Yumma's rules, and any failure falls back to Yumma's own wording:

```bash
export ANTHROPIC_API_KEY=sk-ant-...   # or OPENAI_API_KEY=...
npm start
```

## How one request flows

Every assessment produces an **execution trace** (shown in the app, downloadable, and printed to the server log) and a **tamper-evident decision record**:

1. `receive_input`: length and a masked preview (numbers, emails and links are hidden in logs)
2. `ai_risk_signal`: provider, status, level and latency. The AI may only raise caution; it is ignored on error, after 4 seconds, or once the daily cap is reached
3. `understand` → `recall_profile_promises` → `match_scam_patterns` (20 named UAE patterns) → `apply_ai_signal` → `map_consequences` → `policy` → `protection_plan` → `family_check`
4. `recall_saved_promises`: the person's own consented promises
5. `explain`: a bounded AI explanation, rejected if it ever urges payment or reassures during a cautious decision
6. `write_decision_record`: an append-only log where each entry stores the message's SHA-256 fingerprint (never the text) and the hash of the entry before it. `GET /api/decision-log/verify` recomputes the whole chain
7. `output`: posture, with `authorizationGranted: false` and `externalActionTaken: false`

## What works in this build

| Capability | Status |
|---|---|
| 20 named UAE scam patterns (14 high-risk, 6 verify), English and Arabic, including approve-in-app and eSIM requests | Working, tested |
| 30-second calm pause on every high-risk intervention: Continue unlocks after the person's own promise has played | Working |
| Defences against disguised wording: invisible characters, look-alike letters, spaced or dotted letters, digits for letters, full-width text, Arabic vowel marks | Working, red-teamed |
| The person's promise, recalled on trigger and played back in their own voice (recorded in the browser, kept on the device) | Working |
| Family Verification Question: salted scrypt hash, constant-time check, lockout after 5 wrong answers, never authorises | Working, red-teamed |
| Consent for every saved memory, promise and question; revoking erases the content, not just hides it | Working, red-teamed |
| Optional AI risk signal (raise-only, capped per day) and bounded AI explanation (explain-only) | Working; failure modes red-teamed |
| Execution trace and hash-chained decision record | Working |
| Judge mode: access link, private synthetic profile per judge, proxy-aware rate limits, synthetic-data banner | Working, red-teamed |
| After-the-fact path: bank first, then Aman 800 2626 (Abu Dhabi), ecrime.ae (Dubai) or 999 | Working |

## Evidence

| Command | What it shows |
|---|---|
| `npm run verify` | 108/111 tests, 5/5 judge scenarios, 216/216 challenge messages, 22/22 push-approval messages, 24/24 genuine messages left alone, 59/59 red-team attacks contained, smoke PASS |
| `npm run challenge` | 216 synthetic UAE messages in seven sets, including an official-warnings round of 20 scam types that UAE authorities warned about in 2025–2026. First time seen (149 messages over five unseen rounds): 79 of 85 scams warned, 6 missed; 7 false alarms on 42 ordinary requests; 79.2% overall. All 216 pass after fixes. See `evaluation/CHALLENGE_TEST_REPORT_v2.7.md` |
| `npm run pushapproval` | 22 messages about approve-in-app and eSIM scams, written before the first run: first sight 6/14 warned and 3/8 false alarms (v2.8.3); now 14/14 paused, 0/8 false alarms (`evaluation/results-push-approval-*.json`) |
| `npm run genuine` | 24 genuine bank, operator, UAE PASS, work and family messages with approve or eSIM wording, sealed before the first run: first sight 8/24 flagged; now 0/24 (`evaluation/results-genuine-approvals-*.json`) |
| `npm run redteam` | 59 attacks on evasion, prompt injection, AI manipulation, voice spoofing, data protection, access control and error handling. Results in `evaluation/redteam-results.json` |
| `npm run blind -- file.csv` | Messages written by other people, run once; refuses to rerun the same file as first sight. See `evaluation/BLIND_TEST_KIT.md` |
| `npm run benchmark` | 10 scenarios: expected vs actual, first-sight result, latency (about 0.03 ms per message for the rules). Add `--ai` with a key to time the AI call |
| `npm run challenge:ai` | All 216 messages with the live AI signal, using my key on my machine. Saves `evaluation/results-ai-run.json` |
| `npm run ai-gap` | Every message the rules got wrong the first time they saw it, sent to the AI signal alone: how many it would have caught. `RUN_AI_TEST.command` runs this, the AI challenge run and the AI benchmark in one go, asking for the key without saving it |

## Hosting the judge build

`render.yaml` deploys the judge build on Render in one step; [docs/DEPLOY.md](docs/DEPLOY.md) has the steps. In judge mode the server listens on all interfaces behind Render's HTTPS, requires the access link, gives every judge a private synthetic profile, and caps AI calls per day. [JUDGE_ACCESS_SECURITY_GATE.md](JUDGE_ACCESS_SECURITY_GATE.md) lists each control and what remains for production.

## Where the data lives

| What | Where | How |
|---|---|---|
| Promise wording and reminder words | Yumma's server: `calm-contracts.json` in `YUMMA_DATA_DIR` (for the judge link, Render's Frankfurt data centre, on a private 1 GB disk at `/var/data`) | Saved only with consent and a stated purpose; per family member and device; can be switched off and on; removing erases it; file readable only by the server (0600) |
| Each promise in the person's own voice | The person's phone or browser (IndexedDB) | Never uploaded |
| Family question | Yumma's server | The answer only as a salted scrypt hash |
| Decision record | Yumma's server (`decision-log.jsonl`) | A SHA-256 fingerprint of each message, never the text; each entry hash-chained to the one before |
| Messages checked | Nowhere | Checked and dropped |

The judge link holds synthetic data only. At launch the server moves to a UAE data centre (Microsoft Azure UAE North, AWS Middle East (UAE) or Core42), so families' data stays in the UAE.

## Scope

Yumma runs on synthetic data. The only real input it takes is optional, anonymous three-tap feedback from people who try it (who they are, whether it would help, whether their family would pay), with no names, numbers or free text; judges' answers are counted separately. Live bank, payment, messaging and wallet connections, production identity, encrypted storage and an independent security assessment come with the production path. The tests are engineering evidence; real-world fraud-prevention accuracy comes from a supervised pilot.

Superseded design notes and earlier evidence are kept in `docs/archive/` for audit trail. Copyright © 2026 Mahendra Dhillon; see [LICENSE](LICENSE).
