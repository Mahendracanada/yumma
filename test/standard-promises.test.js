const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { CalmContractStore, MAX_PROMISES_PER_MEMBER } = require('../src/calm-contract');
const { STANDARD_PROMISES, suggestTriggers, parseTriggers } = require('../public/standard-promises.js');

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

test('a person can choose every standard promise and add as many of their own as they like', t => {
  const store = setup(t);
  for (const p of STANDARD_PROMISES) store.create('p', { commitment: p.text, triggers: p.triggers, standardId: p.id, selfAttestedCalm: true }, consent);
  for (let i = 1; i <= 15; i++) store.create('p', { commitment: `I will never lend money to cousin number ${i} without asking my sister first.`, triggers: ['lend', `cousin ${i}`], selfAttestedCalm: true }, consent);
  assert.equal(store.list('p').length, STANDARD_PROMISES.length + 15);
  assert.ok(MAX_PROMISES_PER_MEMBER >= 50, 'the cap only stops runaway input');
});

test('choosing a standard promise twice keeps one copy (Select all is safe to repeat)', t => {
  const store = setup(t);
  const p = STANDARD_PROMISES[0];
  const a = store.create('p', { commitment: p.text, triggers: p.triggers, standardId: p.id, selfAttestedCalm: true }, consent);
  const b = store.create('p', { commitment: p.text, triggers: p.triggers, standardId: p.id, selfAttestedCalm: true }, consent);
  assert.equal(a.id, b.id);
  assert.equal(store.list('p').length, 1);
});

test('a promise can be switched off and back on at any time; off promises are never recalled', t => {
  const store = setup(t);
  const p = STANDARD_PROMISES.find(s => s.id === 'new-number');
  const row = store.create('p', { commitment: p.text, triggers: p.triggers, standardId: p.id, selfAttestedCalm: true }, consent);
  const msg = SAMPLES['new-number'][0];
  assert.equal(store.match('p', msg).length, 1);
  store.setActive('p', row.id, false, consent);
  assert.equal(store.match('p', msg).length, 0, 'switched off: not recalled');
  assert.equal(store.list('p').length, 0);
  assert.equal(store.list('p', { includePaused: true })[0].status, 'paused', 'switched off: still kept');
  store.setActive('p', row.id, true, consent);
  assert.equal(store.match('p', msg).length, 1, 'switched back on: recalled again');
  // choosing a switched-off standard promise again switches it back on
  store.setActive('p', row.id, false, consent);
  const again = store.create('p', { commitment: p.text, triggers: p.triggers, standardId: p.id, selfAttestedCalm: true }, consent);
  assert.equal(again.id, row.id); assert.equal(again.status, 'active');
  assert.throws(() => store.setActive('p', row.id, true, null), err => err.statusCode === 403, 'switching needs consent');
});

const byId = id => STANDARD_PROMISES.find(s => s.id === id);
test('each family member keeps their own promises on the same phone', t => {
  const store = setup(t);
  const a = byId('new-number'), b = byId('invest');
  store.create('fam', { commitment: a.text, triggers: a.triggers, standardId: a.id, member: 'salma', device: 'all', selfAttestedCalm: true }, consent);
  store.create('fam', { commitment: b.text, triggers: b.triggers, standardId: b.id, member: 'omar', device: 'all', selfAttestedCalm: true }, consent);
  assert.deepEqual(store.list('fam', { member: 'salma', device: 'phone-1' }).map(r => r.standardId), [a.id]);
  assert.deepEqual(store.list('fam', { member: 'omar', device: 'phone-1' }).map(r => r.standardId), [b.id]);
  assert.equal(store.match('fam', SAMPLES[a.id][0], { member: 'omar', device: 'phone-1' }).length, 0, 'Salma’s promise is not recalled for Omar');
  assert.equal(store.match('fam', SAMPLES[a.id][0], { member: 'salma', device: 'phone-1' }).length, 1);
});

test('a promise can apply on all of a member’s devices, or on one device only', t => {
  const store = setup(t);
  const a = byId('new-number'), b = byId('invest');
  store.create('fam', { commitment: a.text, triggers: a.triggers, standardId: a.id, member: 'salma', device: 'all', selfAttestedCalm: true }, consent);
  store.create('fam', { commitment: b.text, triggers: b.triggers, standardId: b.id, member: 'salma', device: 'tablet-1', selfAttestedCalm: true }, consent);
  assert.deepEqual(store.list('fam', { member: 'salma', device: 'phone-1' }).map(r => r.standardId), [a.id]);
  assert.deepEqual(store.list('fam', { member: 'salma', device: 'tablet-1' }).map(r => r.standardId).sort(), [a.id, b.id].sort());
  assert.equal(store.match('fam', SAMPLES[b.id][0], { member: 'salma', device: 'phone-1' }).length, 0, 'tablet-only promise is not recalled on the phone');
  assert.equal(store.match('fam', SAMPLES[b.id][0], { member: 'salma', device: 'tablet-1' }).length, 1);
});

test('family members are kept per family, and older promises belong to the first member on all devices', t => {
  const store = setup(t);
  assert.deepEqual(store.members('fam').map(m => m.name), ['Salma']);
  const omar = store.addMember('fam', 'Omar');
  assert.equal(store.addMember('fam', 'omar').id, omar.id, 'the same name is not added twice');
  assert.deepEqual(store.members('fam').map(m => m.name), ['Salma', 'Omar']);
  assert.deepEqual(store.members('other').map(m => m.name), ['Salma']);
  store.renameMember('fam', 'salma', 'Mahendra');
  assert.deepEqual(store.members('fam').map(m => m.name), ['Mahendra', 'Omar'], 'the owner signs on under their own name');
  const db = store.read(); db.profiles.old = [{ id: 'csc-old', commitment: 'I will never share an OTP.', triggers: ['otp'], status: 'active' }]; store.write(db);
  assert.equal(store.match('old', 'send me the OTP', { member: 'salma', device: 'phone-1' }).length, 1);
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
