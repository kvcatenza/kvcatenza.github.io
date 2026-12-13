'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

test('module loads under Node without throwing', () => {
  assert.doesNotThrow(() => require('../js/g-halftone.js'));
});

test('dotRadius is 0 below the coverage threshold', () => {
  const H = require('../js/g-halftone.js');
  assert.equal(H.dotRadius(0, 8), 0);
  assert.equal(H.dotRadius(0.03, 8), 0);
});

test('dotRadius scales with sqrt(coverage)', () => {
  const H = require('../js/g-halftone.js');
  assert.ok(Math.abs(H.dotRadius(1, 8) - 3.68) < 1e-9);
  assert.ok(Math.abs(H.dotRadius(0.25, 8) - 1.84) < 1e-9);
});

test('mount is a function', () => {
  assert.equal(typeof require('../js/g-halftone.js').mount, 'function');
});
