'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const H = require('../js/g-heroflow.js');

test('module loads under Node without throwing', () => {
  assert.doesNotThrow(() => require('../js/g-heroflow.js'));
});

test('STAGES names the five patterns in order', () => {
  assert.deepEqual(H.STAGES, ['operations', 'data', 'automation', 'AI', 'better']);
});

test('ease hits 0, 0.5, 1 and is monotonic; lerp interpolates', () => {
  assert.equal(H.ease(0), 0);
  assert.equal(H.ease(1), 1);
  assert.ok(Math.abs(H.ease(0.5) - 0.5) < 1e-12);
  let prev = -1;
  for (let i = 0; i <= 100; i++) { const v = H.ease(i / 100); assert.ok(v >= prev); prev = v; }
  assert.equal(H.lerp(2, 10, 0.25), 4);
});

test('every pattern returns size, brightness and amber in range, deterministically', () => {
  const g = H.createGrid(33, 41, 1), a = new Float32Array(5), b = new Float32Array(5);
  for (let k = 0; k < 5; k++) {
    for (let r = 0; r < 41; r += 3) for (let c = 0; c < 33; c += 2) {
      const n1 = H.hash2(c, r, 11), n2 = H.hash2(c, r, 29), t = 3.7;
      H.pattern(k, g, c, r, t, n1, n2, a);
      H.pattern(k, g, c, r, t, n1, n2, b);
      for (let j = 0; j < 3; j++) assert.ok(a[j] >= 0 && a[j] <= 1, 'k' + k + ' j' + j + ' = ' + a[j]);
      assert.ok(Number.isFinite(a[3]) && Number.isFinite(a[4]));
      assert.deepEqual(Array.from(a), Array.from(b));
    }
  }
});

test('blend equals pattern A at 0 and pattern B at 1, and sits between in the middle', () => {
  const g = H.createGrid(33, 41, 1), o = new Float32Array(5), A = new Float32Array(5), B = new Float32Array(5);
  for (let r = 0; r < 41; r += 4) for (let c = 0; c < 33; c += 3) {
    const n1 = H.hash2(c, r, 11), n2 = H.hash2(c, r, 29);
    H.pattern(1, g, c, r, 2.2, n1, n2, A); H.pattern(3, g, c, r, 2.2, n1, n2, B);
    H.blend(1, 3, 0, g, c, r, 2.2, n1, n2, o); assert.deepEqual(Array.from(o), Array.from(A));
    H.blend(1, 3, 1, g, c, r, 2.2, n1, n2, o); assert.deepEqual(Array.from(o), Array.from(B));
    H.blend(1, 3, 0.5, g, c, r, 2.2, n1, n2, o);
    for (let j = 0; j < 3; j++) assert.ok(o[j] >= Math.min(A[j], B[j]) - 1e-6 && o[j] <= Math.max(A[j], B[j]) + 1e-6);
  }
});

test('the field is dense: no pattern leaves the centre empty', () => {
  const g = H.createGrid(33, 41, 1), o = new Float32Array(5);
  for (let k = 0; k < 5; k++) {
    let sum = 0, n = 0;
    for (let r = 14; r < 28; r++) for (let c = 10; c < 23; c++) {
      H.pattern(k, g, c, r, 1.3, H.hash2(c, r, 11), H.hash2(c, r, 29), o); sum += o[0]; n++;
    }
    assert.ok(sum / n > 0.15, 'pattern ' + k + ' centre mean ' + (sum / n));
  }
});

test('timeline loops through all five patterns without ever holding still', () => {
  const F = H.createField(), seen = [];
  let movingFrames = 0, frames = 0;
  for (let i = 0; i < 30 * 40; i++) {
    H.fieldStep(F, 1 / 30, false);
    if (!seen.length || seen[seen.length - 1] !== F.k) seen.push(F.k);
    frames++;
  }
  assert.deepEqual(seen.slice(0, 6), [0, 1, 2, 3, 4, 0]);
  // settle is about 1 s, morph about 3 s
  const G = H.createField(); let settle = 0;
  while (G.phase === 0) { H.fieldStep(G, 1 / 30, false); settle++; }
  assert.ok(settle / 30 >= 0.9 && settle / 30 <= 1.2);
  let morph = 0;
  while (G.phase === 1) { H.fieldStep(G, 1 / 30, false); morph++; }
  assert.ok(morph / 30 >= 2.9 && morph / 30 <= 3.2);
});

test('reduced motion morphs more slowly', () => {
  const F = H.createField(); let n = 0;
  while (F.k === 0) { H.fieldStep(F, 1 / 30, true); n++; }
  assert.ok(n / 30 > 5);
});

test('advance jumps to the next pattern early', () => {
  const F = H.createField();
  const target = H.advance(F);
  assert.equal(target, 1);
  let n = 0;
  while (F.k === 0) { H.fieldStep(F, 1 / 30, false); n++; }
  assert.ok(n / 30 < 1.5);
  assert.equal(F.k, 1);
});
