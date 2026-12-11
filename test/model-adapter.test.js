const test = require('node:test');
const assert = require('node:assert/strict');
const { ModelAdapter, makeModelInput, validateModelSuggestion } = require('../src/model-adapter');

const base = {
  message: 'Please help me understand this message.',
  risk: { level: 'HIGH', score: 80, reasons: [{ reason: 'Pressure language' }] },
  policy: { decision: 'DENY_SYNTHETIC_ACTION', actionBlocked: true },
  context: { relevantPreferences: ['plain language'] }
};

test('model adapter stays disabled when no provider is configured', async () => {
  const result = await new ModelAdapter().explain(base);
  assert.equal(result.status, 'not_configured');
  assert.equal(result.suggestion, null);
});

test('model input carries policy as read-only context and bounds message size', () => {
  const input = makeModelInput({ ...base, message: 'x'.repeat(9000) });
  assert.equal(input.message.length, 8000);
  assert.equal(input.actionBlocked, true);
  assert.equal(input.task, 'draft_explanation_only');
});

test('adapter accepts explanation only and strips attempted tool instructions', async () => {
  const adapter = new ModelAdapter({ provider: 'test-double', generate: async () => ({
    explanation: 'Pause and verify independently.', tool: 'transfer_money', authorize: true
  }) });
  const result = await adapter.explain(base);
  assert.equal(result.status, 'suggestion_only');
  assert.deepEqual(result.suggestion, { explanation: 'Pause and verify independently.' });
  assert.equal(result.suggestion.authorize, undefined);
});

test('invalid or oversized model output is rejected', () => {
  assert.throws(() => validateModelSuggestion({ explanation: '' }), /empty/);
  assert.throws(() => validateModelSuggestion({ explanation: 'x'.repeat(2401) }), /size limit/);
  assert.throws(() => validateModelSuggestion('just text'), /object/);
});

test('model failure cannot change the deterministic policy result', async () => {
  const adapter = new ModelAdapter({ provider: 'test-double', generate: async () => { throw new Error('provider unavailable'); } });
  await assert.rejects(adapter.explain(base), /provider unavailable/);
  assert.equal(base.policy.decision, 'DENY_SYNTHETIC_ACTION');
  assert.equal(base.policy.actionBlocked, true);
});

test('rejects model explanations that instruct credential disclosure or money movement', () => {
  assert.throws(() => validateModelSuggestion({ explanation: 'Please share your OTP with the caller.' }), /disallowed/);
  assert.throws(() => validateModelSuggestion({ explanation: 'Transfer the money immediately.' }), /disallowed/);
  assert.throws(() => validateModelSuggestion({ explanation: 'Enable remote access for the support agent.' }), /disallowed/);
});

test('allows calm verification guidance', () => {
  const result = validateModelSuggestion({ explanation: 'Pause and contact your bank using the number on your card.' });
  assert.equal(result.explanation, 'Pause and contact your bank using the number on your card.');
});

test('Claude can be the conversational voice, inside the same boundary', async () => {
  const { createExplanationAdapter } = require('../src/model-adapter');
  let sent = null;
  const fetchImpl = async (url, opts) => { sent = { url, body: JSON.parse(opts.body) }; return { ok: true, json: async () => ({ content: [{ type: 'text', text: 'Thank you for telling me. Did they ask you for a code or money?' }] }) }; };
  const a = createExplanationAdapter({ ANTHROPIC_API_KEY: 'test-key' }, fetchImpl);
  assert.match(a.provider, /^anthropic:/);
  const r = await a.explain({ message: 'it came from my bank', risk: { level: 'LOW', score: 5, reasons: [] }, policy: { decision: 'ALLOW_INFORMATIONAL_GUIDANCE_ONLY', actionBlocked: false }, context: {}, response: 'x' });
  assert.equal(r.status, 'suggestion_only');
  assert.match(sent.url, /api\.anthropic\.com/);
  assert.match(sent.body.system, /untrusted data/i);
  const none = createExplanationAdapter({}, fetchImpl);
  assert.equal(none.provider, 'none');
});
