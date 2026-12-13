'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const H = require('../js/g-heroflow.js');

function run(seconds, o, warm) {
  const S = H.createSim(5);
  const steps = Math.round(seconds * 30);
  for (let i = 0; i < steps; i++) H.simStep(S, 1 / 30, o);
  return S;
}

test('module loads under Node without throwing', () => {
  assert.doesNotThrow(() => require('../js/g-heroflow.js'));
});

test('STAGES has the five names in order', () => {
  assert.deepEqual(H.STAGES, ['operations', 'data', 'automation', 'AI', 'better']);
});

test('ease hits 0, 0.5, 1 and is monotonic', () => {
  assert.equal(H.ease(0), 0);
  assert.equal(H.ease(1), 1);
  assert.ok(Math.abs(H.ease(0.5) - 0.5) < 1e-12);
  let prev = -1;
  for (let i = 0; i <= 100; i++) { const v = H.ease(i / 100); assert.ok(v >= prev); prev = v; }
});

test('lerp interpolates and fmt groups thousands', () => {
  assert.equal(H.lerp(2, 10, 0.25), 4);
  assert.equal(H.fmt(1248), '1,248');
  assert.equal(H.fmt(12), '12');
  assert.equal(H.fmt(1234567), '1,234,567');
});

test('simulation is deterministic for a seed', () => {
  const o = { automation: true, ai: true, reduce: false };
  const a = run(20, o), b = run(20, o);
  assert.equal(a.processed, b.processed);
  assert.equal(a.caught, b.caught);
});

test('automation on: items flow through and the backlog stays small', () => {
  const S = run(40, { automation: true, ai: true, reduce: false });
  assert.ok(S.processed > 80, 'processed ' + S.processed);
  assert.ok(S.nBack <= 3, 'backlog ' + S.nBack);
});

test('automation off: backlog grows and throughput drops', () => {
  const on = run(40, { automation: true, ai: true, reduce: false });
  const off = run(40, { automation: false, ai: true, reduce: false });
  assert.ok(off.nBack >= 20, 'backlog ' + off.nBack);
  assert.ok(off.processed < on.processed / 2, off.processed + ' vs ' + on.processed);
});

test('turning automation back on clears the backlog', () => {
  const S = H.createSim(5);
  for (let i = 0; i < 40 * 30; i++) H.simStep(S, 1 / 30, { automation: false, ai: true, reduce: false });
  assert.ok(S.nBack >= 20);
  for (let i = 0; i < 40 * 30; i++) H.simStep(S, 1 / 30, { automation: true, ai: true, reduce: false });
  assert.ok(S.nBack <= 3, 'backlog ' + S.nBack);
});

test('AI off: no anomalies are caught and they slip through', () => {
  const on = run(40, { automation: true, ai: true, reduce: false });
  const off = run(40, { automation: true, ai: false, reduce: false });
  assert.ok(on.caught > 0);
  assert.equal(off.caught, 0);
  assert.ok(off.missed > 0);
});

test('manual steps removed: ~100% with both on, lower with automation off', () => {
  const both = run(40, { automation: true, ai: true, reduce: false });
  const none = run(60, { automation: false, ai: false, reduce: false });
  assert.ok(H.removedPct(both) >= 95, String(H.removedPct(both)));
  assert.ok(H.removedPct(none) <= 5, String(H.removedPct(none)));
});

test('chart series rises under steady throughput and flattens with automation off', () => {
  const S = run(60, { automation: true, ai: true, reduce: false });
  const n = H.GEO.CH_N;
  assert.ok(S.series[n - 1] - S.series[0] > 60);
  const T = H.createSim(5);
  for (let i = 0; i < 60 * 30; i++) H.simStep(T, 1 / 30, { automation: false, ai: true, reduce: false });
  assert.ok(T.series[n - 1] - T.series[0] < 25);
});

test('reduced motion runs a gentler flow', () => {
  const a = run(30, { automation: true, ai: true, reduce: false });
  const r = run(30, { automation: true, ai: true, reduce: true });
  assert.ok(r.processed > 0 && r.processed < a.processed);
});
