# Yumma: judge quick-start

**The judge link from the submission signs a judge in and opens a private copy of Salma, a synthetic user.** Salma has already saved a promise ("I will never share an OTP or transfer money under pressure") and a family question. Everything here is test data.

## What Yumma shows in about four minutes

Turn the sound on: Yumma speaks, in a woman's voice from the browser.

1. **Salma's story, then a two-minute walk-through.** The link opens on Salma's story: her son Omar studies abroad, and a message from a new number asks for AED 4,000 today and says *"Please don't call."* **Walk through it with Salma** takes five steps, one at a time, with her phone beside each step: she saves a promise (*"I will never send money to a new number until I have called my family on the number I already know"*), sets a family question (*What did we call Grandma's old green car?*), the message arrives, **Check with Yumma** brings Yumma up as a hologram with a 30-second calm pause and Salma's own promise, and the caller's guess `Bluebird` gets "does not match: call back on a number you already know". The real answer is `Turtle`, and even a match approves nothing. **Skip, I'll explore on my own** goes straight to the app; **Start the guided walk-through** brings the story back.

After the walk-through, on a laptop, Salma's phone sits in the middle of the page and **Under the hood** sits beside it. On a phone, the app fills the screen and **Judges** at the top opens the same panel.
2. **Any scam a judge writes.** **Under the hood → Send a test message to Salma's phone** takes any message, in English or Arabic, including disguised ones such as `0TP`, `O T P` or text with invisible characters. The seven ready-made messages include an Arabic bank-code scam and an approve-in-app request.
3. **The newest scam: "tap Approve in your app".** UAE banks dropped SMS codes in 2026, so scammers now ask people to approve the bank-app notification. The ready-made **Approve-in-app request** shows Yumma pausing it, with a 30-second calm pause before Continue unlocks.
4. **An ordinary question.** Typed in the chat, *What time does the bank open on Saturday?* gets a plain answer and no alarm. Short follow-ups such as *Why is this risky?* explain the last decision.

## What each decision shows

- **What Yumma just did:** all 14 steps as they run, with timings: the AI signal (status and latency), the pattern match, the policy and the promise recall. **Download trace** saves the full JSON.
- **Decision record:** each decision goes into an append-only, hash-chained log that keeps a fingerprint of the message, not the message itself. **Verify record chain** recomputes every link.
- **Safety, every time:** authorisation granted: NO; external action taken: NONE; the AI can never lower a risk.

## Running it locally

```bash
git clone <repository link from the submission> && cd yumma
npm run verify && npm start      # Node.js 20+, no packages to install; http://127.0.0.1:4173
```
