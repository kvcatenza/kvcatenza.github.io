'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const H = require('../js/g-heroflow.js');

function run(seconds, o) {
  const S = H.createSim(5);
  for (let i = 0; i < Math.round(seconds * 30); i++) H.simStep(S, 1 / 30, o);
  return S;
}

test('module loads under Node without throwing', () => {
  assert.doesNotThrow(() => require('../js/g-heroflow.js'));
});

test('STAGES names the three moments', () => {
  assert.deepEqual(H.STAGES, ['operations', 'automation', 'better']);
});

test('ease hits 0, 0.5, 1 and is monotonic', () => {
  assert.equal(H.ease(0), 0);
  assert.equal(H.ease(1), 1);
  assert.ok(Math.abs(H.ease(0.5) - 0.5) < 1e-12);
  let prev = -1;
  for (let i = 0; i <= 100; i++) { const v = H.ease(i / 100); assert.ok(v >= prev); prev = v; }
});

test('lerp interpolates', () => {
  assert.equal(H.lerp(2, 10, 0), 2);
  assert.equal(H.lerp(2, 10, 1), 10);
  assert.equal(H.lerp(2, 10, 0.25), 4);
});

test('simulation is deterministic for a seed', () => {
  const o = { automated: true, reduce: false };
  const a = run(30, o), b = run(30, o);
  assert.equal(a.processed, b.processed);
  assert.equal(H.lineRise(a), H.lineRise(b));
});

test('automated: the line rises clearly; manual: it flattens', () => {
  const auto = run(60, { automated: true, reduce: false });
  const manual = run(60, { automated: false, reduce: false });
  assert.ok(H.lineRise(auto) > 60, 'auto rise ' + H.lineRise(auto));
  assert.ok(H.lineRise(manual) < H.lineRise(auto) / 3, 'manual rise ' + H.lineRise(manual));
});

test('manual: dots wander wider and pile up in the scatter', () => {
  const auto = run(40, { automated: true, reduce: false });
  const manual = run(40, { automated: false, reduce: false });
  assert.ok(manual.nDrift > auto.nDrift);
  assert.ok(manual.spread > 0.9 && auto.spread < 0.1);
});

test('switching back to automated re-forms the stream', () => {
  const S = H.createSim(5);
  for (let i = 0; i < 40 * 30; i++) H.simStep(S, 1 / 30, { automated: false, reduce: false });
  const before = S.processed;
  for (let i = 0; i < 30 * 30; i++) H.simStep(S, 1 / 30, { automated: true, reduce: false });
  assert.ok(S.processed - before > 60);
});

test('dot budget: a rich but bounded number of moving dots', () => {
  const S = run(40, { automated: true, reduce: false });
  let live = 0;
  for (let i = 0; i < H.GEO.POOL; i++) if (S.st[i]) live++;
  assert.ok(live >= 50 && live <= 140, 'live ' + live);
});

test('switching to manual shatters the stream at once', () => {
  const o = { automated: true, reduce: false };
  const S = run(30, o);
  let stream = 0;
  for (let i = 0; i < H.GEO.POOL; i++) if (S.st[i] === 3 || S.st[i] === 2) stream++;
  assert.ok(stream > 3, 'stream ' + stream);
  H.simStep(S, 1 / 30, { automated: false, reduce: false });
  let after = 0;
  for (let i = 0; i < H.GEO.POOL; i++) if (S.st[i] === 3 || S.st[i] === 2) after++;
  assert.equal(after, 0);
  assert.ok(S.shock > 0.9);
});

test('switching back to automated re-assembles with a boosted release', () => {
  const S = H.createSim(3);
  for (let i = 0; i < 30 * 20; i++) H.simStep(S, 1 / 30, { automated: false, reduce: false });
  H.simStep(S, 1 / 30, { automated: true, reduce: false });
  assert.ok(S.reassemble > 1.5);
});

test('the line sags in manual mode and recovers when automated', () => {
  const S = H.createSim(3);
  for (let i = 0; i < 30 * 10; i++) H.simStep(S, 1 / 30, { automated: false, reduce: false });
  assert.ok(S.sag > 0.9);
  for (let i = 0; i < 30 * 10; i++) H.simStep(S, 1 / 30, { automated: true, reduce: false });
  assert.ok(S.sag < 0.1);
});

test('ambient bursts add dots without exceeding the pool', () => {
  const S = H.createSim(9);
  let sawBurst = false;
  for (let i = 0; i < 30 * 40; i++) { H.simStep(S, 1 / 30, { automated: true, reduce: false }); if (S.burstFx > 0.9) sawBurst = true; assert.ok(S.freeTop >= 0); }
  assert.ok(sawBurst);
});

test('reduced motion runs a gentler flow', () => {
  const a = run(30, { automated: true, reduce: false });
  const r = run(30, { automated: true, reduce: true });
  assert.ok(r.processed > 0 && r.processed < a.processed);
});

test('the dot field covers the whole canvas edge to edge', () => {
  [300, 360, 500].forEach((w) => {
    const f = H.fieldLayout(w);
    assert.ok(Math.abs(f.cols * f.cell - w) < 1e-6);
    assert.ok(Math.abs(f.h - w * 1.25) <= f.cell / 2 + 1e-6, 'height ' + f.h);
    assert.equal(f.n, f.cols * f.rows);
  });
  const f = H.fieldLayout(360);
  assert.ok(f.n >= 1100 && f.n <= 1600, 'dots ' + f.n);
  assert.ok(f.cell >= 10 && f.cell <= 12);
});

test('the field lights up near the stream, node, bursts and pointer, and stays in range', () => {
  const q = { pulse: 0, burstFx: 0, bx: 10, by: 8, headY: 50, headPulse: 0, shock: 0, ptrOn: false, ptrX: 0, ptrY: 0 };
  const far = H.fieldBoost(2, 25, 1, q), onStream = H.fieldBoost(24, 26, 1, q), atNode = H.fieldBoost(24, 31, 1, q);
  assert.ok(onStream > far + 0.2 && atNode > far + 0.2);
  q.burstFx = 1; assert.ok(H.fieldBoost(10, 8, 1, q) > 0.8);
  q.ptrOn = true; q.ptrX = 6; q.ptrY = 40; assert.ok(H.fieldBoost(6, 40, 1, q) > 0.8);
  for (let X = 0; X < 48; X += 3) for (let Y = 0; Y < 60; Y += 3) {
    const v = H.fieldBoost(X, Y, 2, q);
    assert.ok(v >= 0 && v <= 1);
  }
});
