'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

test('module loads under Node without throwing', () => {
  assert.doesNotThrow(() => require('../js/g-fan.js'));
});

test('layout single card is flat', () => {
  const F = require('../js/g-fan.js');
  assert.deepEqual(F.layout(0, 1), { rot: 0, x: 0, y: 0 });
});

test('layout 6 cards: outer rotations', () => {
  const F = require('../js/g-fan.js');
  assert.equal(F.layout(0, 6).rot, -12.5);
  assert.equal(F.layout(5, 6).rot, 12.5);
});

test('layout centre card of 5 is flat', () => {
  const F = require('../js/g-fan.js');
  assert.deepEqual(F.layout(2, 5), { rot: 0, x: 0, y: 0 });
});

test('layout x and y follow the offsets', () => {
  const F = require('../js/g-fan.js');
  const l = F.layout(0, 5);
  assert.equal(l.x, -92);
  assert.equal(l.y, 16);
});

test('spread puts cards side by side with rot 0', () => {
  const F = require('../js/g-fan.js');
  const a = F.spread(0, 3, 200), c = F.spread(2, 3, 200);
  assert.equal(a.x, -200);
  assert.equal(c.x, 200);
  assert.equal(a.rot, 0);
  assert.equal(c.rot, 0);
  assert.equal(F.spread(1, 3, 200).x, 0);
});
