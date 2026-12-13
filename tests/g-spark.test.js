'use strict';
const test = require('node:test');
const assert = require('node:assert');

test('requiring the module does not throw', () => {
  assert.doesNotThrow(() => require('../js/g-spark.js'));
});

const S = require('../js/g-spark.js');
const byTitle = (re) => S.SAMPLES.find((s) => re.test(s.title));
const clean = () => byTitle(/facilities/i);
const missing = () => byTitle(/software/i);
const risky = () => byTitle(/supply/i);

test('five stages in order', () => {
  assert.deepStrictEqual(S.STAGES, ['Validation', 'Review', 'Consolidation', 'Escalation', 'Human review']);
});

test('3 samples with unique ids and clauses', () => {
  assert.strictEqual(S.SAMPLES.length, 3);
  assert.strictEqual(new Set(S.SAMPLES.map((s) => s.id)).size, 3);
  S.SAMPLES.forEach((s) => {
    assert.ok(s.title && Array.isArray(s.parties) && s.clauses.length > 0);
    s.clauses.forEach((c) => assert.ok(c.id && c.heading && c.text));
  });
});

test('validate fails only for the sample missing a clause', () => {
  assert.ok(clean() && missing() && risky());
  const r = S.validate(missing());
  assert.strictEqual(r.ok, false);
  assert.ok(r.missing.length >= 1);
  assert.strictEqual(S.validate(clean()).ok, true);
  assert.strictEqual(S.validate(risky()).ok, true);
  assert.deepStrictEqual(S.validate(clean()).missing, []);
});

test('review on clean sample has no high findings', () => {
  assert.strictEqual(S.review(clean()).filter((f) => f.severity === 'high').length, 0);
});

test('review on risky sample has at least one high finding', () => {
  const f = S.review(risky());
  assert.ok(f.filter((x) => x.severity === 'high').length >= 1);
  f.forEach((x) => assert.ok(x.ruleId && x.title && x.severity && x.note));
});

test('consolidate counts match findings', () => {
  const f = S.review(risky());
  const c = S.consolidate(f);
  ['high', 'medium', 'low'].forEach((k) => assert.strictEqual(c.counts[k], f.filter((x) => x.severity === k).length));
  assert.strictEqual(c.top, 'high');
  assert.strictEqual(typeof c.summary, 'string');
  const e = S.consolidate([]);
  assert.strictEqual(e.top, null);
  assert.deepStrictEqual(e.counts, { high: 0, medium: 0, low: 0 });
});

test('escalate: true for risky, false for clean, rules of thumb', () => {
  assert.strictEqual(S.escalate(S.consolidate(S.review(risky()))), true);
  assert.strictEqual(S.escalate(S.consolidate(S.review(clean()))), false);
  assert.strictEqual(S.escalate({ counts: { high: 0, medium: 3, low: 0 } }), true);
  assert.strictEqual(S.escalate({ counts: { high: 0, medium: 2, low: 5 } }), false);
});

test('every playbook rule is well formed', () => {
  assert.ok(S.PLAYBOOK.length >= 5);
  S.PLAYBOOK.forEach((r) => {
    assert.ok(r.id && r.title);
    assert.ok(['low', 'medium', 'high'].includes(r.severity));
    assert.strictEqual(typeof r.check, 'function');
  });
  assert.strictEqual(new Set(S.PLAYBOOK.map((r) => r.id)).size, S.PLAYBOOK.length);
});
