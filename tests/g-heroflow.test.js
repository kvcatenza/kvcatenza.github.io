'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

test('module loads under Node without throwing', () => {
  assert.doesNotThrow(() => require('../js/g-heroflow.js'));
});

test('STAGES has the six names in order', () => {
  const H = require('../js/g-heroflow.js');
  assert.deepEqual(H.STAGES, ['operations', 'data', 'automation', 'AI', 'better', 'philippines']);
});

test('ease hits 0, 0.5, 1 and is monotonic', () => {
  const H = require('../js/g-heroflow.js');
  assert.equal(H.ease(0), 0);
  assert.equal(H.ease(1), 1);
  assert.ok(Math.abs(H.ease(0.5) - 0.5) < 1e-12);
  let prev = -1;
  for (let i = 0; i <= 100; i++) {
    const v = H.ease(i / 100);
    assert.ok(v >= prev, 'monotonic at ' + i);
    prev = v;
  }
});

test('lerp interpolates', () => {
  const H = require('../js/g-heroflow.js');
  assert.equal(H.lerp(2, 10, 0), 2);
  assert.equal(H.lerp(2, 10, 1), 10);
  assert.equal(H.lerp(2, 10, 0.25), 4);
});

test('resample returns exactly n points, smaller and larger, deterministically', () => {
  const H = require('../js/g-heroflow.js');
  const pts = [];
  for (let i = 0; i < 10; i++) pts.push({ x: i, y: i * 2 });
  [3, 7, 10, 25, 100].forEach((n) => {
    const a = H.resample(pts, n), b = H.resample(pts, n);
    assert.equal(a.length, n);
    assert.deepEqual(a, b);
  });
  const small = H.resample(pts, 5);
  assert.deepEqual(small.map((p) => p.x), [0, 2, 4, 6, 8]);
});

test('gridPoints returns cols*rows points inside the box', () => {
  const H = require('../js/g-heroflow.js');
  const box = { x: 5, y: 10, w: 40, h: 30 };
  const g = H.gridPoints(4, 3, box);
  assert.equal(g.length, 12);
  g.forEach((p) => {
    assert.ok(p.x >= box.x && p.x <= box.x + box.w);
    assert.ok(p.y >= box.y && p.y <= box.y + box.h);
  });
});
