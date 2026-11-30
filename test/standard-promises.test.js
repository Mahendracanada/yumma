const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { CalmContractStore, MAX_ACTIVE_CONTRACTS } = require('../src/calm-contract');
const { STANDARD_PROMISES, MAX_PROMISES, suggestTriggers, parseTriggers } = require('../public/standard-promises.js');

const consent = { granted: true, purpose: 'Remind me of my own promise when a message pressures me' };
function setup(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yumma-std-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return new CalmContractStore(path.join(dir, 'contracts.json'));
}
const save = (store, p, profile = 'p') => store.create(profile, { commitment: p.text, triggers: p.triggers, selfAttestedCalm: true }, consent);

// A typical pressured message for each standard promise (English, and Arabic where the promise has Arabic words).
const SAMPLES = {
  'otp-pressure': ['Send me the OTP now, it is urgent'],
  'bank-code': ['This is your bank. Please confirm the verification code we just sent you.', 'أرسل لي الرمز الآن'],
  'new-number': ['Hi Mum, this is my new number, I need AED 3,000 today', 'مرحبا أمي، هذا رقمي الجديد'],
  'safe-account': ['Your account is compromised. Move your money to a safe account now.', 'حوّل أموالك إلى حساب آمن'],
  'fine-link': ['You have an unpaid fine. Pay the fine here today: bit.ly/x', 'لديك مخالفة غير مدفوعة'],
  'invest': ['Invest AED 5,000 today for a guaranteed return of 30%', 'استثمار مضمون بأرباح مضمونة'],
  'remote-app': ['Please install AnyDesk so our support team can fix your account'],
  'id-card': ['Reply with your Emirates ID and card number to keep your account active'],
  'met-online': ['I love you. Please buy me a gift card so I can visit you'],
  'approve-request': ['You will get a notification from the bank, press approve now', 'وافق على الإشعار الآن']
};
const ORDINARY = [
  'Are we still meeting for dinner on Friday?',
  'Your salary has been credited to your account.',
  'Reminder: your dentist appointment is tomorrow at 10.',
  'I am fine, thank you. How is the family?',
  'Your loan installment is due next week.'
];

test('the app and the agent agree on the promise limit', () => {
  assert.equal(MAX_PROMISES, 3);
  assert.equal(MAX_ACTIVE_CONTRACTS, MAX_PROMISES);
});

test('every standard promise is in the first person, short, and has reminder words', () => {
  assert.ok(STANDARD_PROMISES.length >= 6);
  for (const p of STANDARD_PROMISES) {
    assert.match(p.text, /^I will never /, p.id);
    assert.ok(p.text.length <= 140, p.id);
    assert.ok(p.triggers.length >= 1 && p.triggers.length <= 12, p.id);
    assert.ok(SAMPLES[p.id], `sample messages for ${p.id}`);
  }
  assert.equal(new Set(STANDARD_PROMISES.map(p => p.id)).size, STANDARD_PROMISES.length);
});

test('each standard promise comes back for the scam it is meant for', t => {
  const store = setup(t);
  for (const p of STANDARD_PROMISES) {
    const profile = 'std-' + p.id;
    save(store, p, profile);
    for (const message of SAMPLES[p.id]) {
      const m = store.match(profile, message);
      assert.equal(m.length, 1, `${p.id} should be recalled by: ${message}`);
      assert.equal(m[0].commitment, p.text);
      assert.equal(m[0].authorization, false);
      assert.equal(m[0].canExecute, false);
    }
  }
});

test('ordinary messages do not bring back any standard promise', t => {
  const store = setup(t);
  for (const p of STANDARD_PROMISES) {
    const profile = 'calm-' + p.id;
    save(store, p, profile);
    for (const message of ORDINARY) assert.equal(store.match(profile, message).length, 0, `${p.id} recalled by: ${message}`);
  }
});

test('a person keeps up to three promises; a fourth is refused until one is removed', t => {
  const store = setup(t);
  const [a, b, c, d] = STANDARD_PROMISES;
  const first = save(store, a); save(store, b); save(store, c);
  assert.equal(store.list('p').length, 3);
  assert.throws(() => save(store, d), err => err.statusCode === 409 && /up to 3 promises/.test(err.message));
  store.revoke('p', first.id, consent);
  assert.doesNotThrow(() => save(store, d));
  assert.equal(store.list('p').length, 3);
});

test('the limit applies per person', t => {
  const store = setup(t);
  for (const p of STANDARD_PROMISES.slice(0, 3)) save(store, p, 'salma');
  assert.doesNotThrow(() => save(store, STANDARD_PROMISES[0], 'layla'));
});

test('a promise written in the person’s own words gets sensible reminder words', t => {
  const own = 'I will never lend money to a cousin who calls asking for it urgently.';
  const words = suggestTriggers(own);
  assert.ok(words.includes('lend') && words.includes('money') && words.includes('cousin') && words.includes('urgently'), words.join(', '));
  assert.ok(!words.includes('will') && !words.includes('never'));
  const store = setup(t);
  store.create('p', { commitment: own, triggers: words, selfAttestedCalm: true }, consent);
  assert.equal(store.match('p', 'Your cousin here, please lend me AED 2,000 urgently').length, 1);
  assert.deepEqual(parseTriggers(' Transfer, new number ,، OTP,,x '), ['transfer', 'new number', 'otp']);
});

test('when two promises match, the one that fits the message best comes back first', t => {
  const store = setup(t);
  save(store, STANDARD_PROMISES.find(p => p.id === 'otp-pressure'));   // matches only "aed" below
  const own = 'I will never lend money to a cousin who calls asking for it urgently.';
  store.create('p', { commitment: own, triggers: suggestTriggers(own), selfAttestedCalm: true }, consent);
  const m = store.match('p', 'Your cousin here, please lend me AED 2,000 urgently');
  assert.equal(m.length, 2);
  assert.equal(m[0].commitment, own);
});
