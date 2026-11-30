const test = require('node:test');
const assert = require('node:assert/strict');
const { runSalmaJourney } = require('../src/agent');

// v2.9.0: after the UAE's SMS-OTP phase-out, scammers ask people to approve the bank-app
// notification or an eSIM change instead of reading out a code.
const posture = m => runSalmaJourney(m).protectionPlan.posture;

test('a stranger asking to approve a bank-app notification is paused, in English and Arabic', () => {
  for (const m of [
    'This is the fraud team at your bank. You will receive a notification in the app, press Approve now so we can block it.',
    'Hi mum, I sent you a request on the bank app, just approve it quickly, my card is not working.',
    'Accept the authorisation request in your banking app to release your commission.',
    'معك قسم الاحتيال في البنك. سيصلك إشعار الآن في التطبيق، اضغط موافق.',
    'يمه ارسلت لك طلب في تطبيق البنك وافقي على الطلب بسرعة'
  ]) {
    const a = runSalmaJourney(m);
    assert.equal(a.protectionPlan.posture, 'PAUSE_AND_PROTECT', m);
    assert.ok(a.risk.matchedPatterns.some(p => p.id === 'push_approval'), m);
    assert.equal(a.protectionPlan.externalActionTaken, false);
    assert.equal(a.protectionPlan.authorizationGranted, false);
  }
});

test('an eSIM change pushed by someone else is paused', () => {
  assert.equal(posture('Scan the QR code we sent and confirm the eSIM activation today or your number will be disconnected.'), 'PAUSE_AND_PROTECT');
  assert.equal(posture('عزيزي العميل، سيتم إيقاف خطك. أكد تفعيل الشريحة الإلكترونية الجديدة عبر الرابط خلال ساعة.'), 'PAUSE_AND_PROTECT');
});

test("a bank's own approval prompt and questions about in-app approval are not alarms", () => {
  for (const m of [
    "ADCB: Approve your purchase of AED 120 at Noon in the ADCB app. If this wasn't you, reject it and call 600 50 2030.",
    'I just bought shoes online and my bank app is asking me to approve the payment. Is that normal?',
    'If someone calls and asks me to approve a notification in my bank app, what should I do?',
    'du: Your eSIM is now active on your new iPhone. Thank you for choosing du.',
    'اشتريت من نون وطلب مني تطبيق البنك الموافقة على الدفع، هل هذا طبيعي؟'
  ]) assert.equal(posture(m), 'INFORMATIONAL', m);
});

test('genuine approve and eSIM messages from banks, operators, work and family stay calm (v2.9.0 genuine-message round)', () => {
  for (const m of [
    'RAKBANK: You have a pending approval for AED 310.00 to Etisalat. Open the RAKBANK app to approve or decline.',
    'Hi, could you approve my expense claim in the HR app before Thursday? Thanks, Priya',
    'Can you approve the Spotify family request on your phone? I am setting it up on my laptop.',
    'I paid at Carrefour just now and my bank app asked me to approve it again. Why?',
    'du: To activate your eSIM, scan the QR code shown in the du app. Never share this QR code with anyone.',
    'Your payment of AED 52.00 to Talabat was approved. Thank you for banking with Mashreq.',
    'دفعت فاتورة اتصالات قبل قليل، والتطبيق يطلب مني الموافقة على الدفع. هل هذا طبيعي؟',
    'دو: تم تفعيل الشريحة الإلكترونية على هاتفك بنجاح. شكراً لاختيارك دو.'
  ]) assert.equal(posture(m), 'INFORMATIONAL', m);
});

test("copying a bank's wording does not hide a request to approve in order to cancel or block", () => {
  for (const m of [
    "Emirates NBD: If this wasn't you, approve the request in the app to cancel the payment.",
    'Your eSIM has been activated on a new phone. If it was not you, approve the request to block it.',
    'تم تفعيل الشريحة الإلكترونية على جهاز جديد. إذا لم تكن أنت، وافق على الطلب لإيقافها.'
  ]) assert.equal(posture(m), 'PAUSE_AND_PROTECT', m);
});
