const test = require('node:test');
const assert = require('node:assert');

test('requiring the module does not throw', () => {
  assert.doesNotThrow(() => require('../js/g-floatpv.js'));
});

test('single row sits at centre of water span', () => {
  const g = require('../js/g-floatpv.js');
  const c = (g.WATER.x0 + g.WATER.x1) / 2;
  assert.ok(Math.abs(g.rowX(0, 1, 1000) - c) <= 0.5);
});

test('8 rows strictly increasing and inside water', () => {
  const g = require('../js/g-floatpv.js');
  let prev = -Infinity;
  for (let i = 0; i < 8; i++) {
    const x = g.rowX(i, 8, 1000);
    assert.ok(x > prev);
    assert.ok(x >= g.WATER.x0 && x <= g.WATER.x1);
    prev = x;
  }
});

test('rowX scales linearly with width', () => {
  const g = require('../js/g-floatpv.js');
  assert.ok(Math.abs(g.rowX(2, 5, 500) * 2 - g.rowX(2, 5, 1000)) < 0.001);
});
