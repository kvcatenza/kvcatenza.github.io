'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

test('requiring the module does not throw', () => {
  assert.doesNotThrow(() => require('../js/g-months.js'));
});

const M = require('../js/g-months.js');

test('months() spans 2020-09..2026-12 (76)', () => {
  const m = M.months();
  assert.strictEqual(m.length, 76);
  assert.strictEqual(m[0], '2020-09');
  assert.strictEqual(m[m.length - 1], '2026-12');
});

test('rolesAt campus 2024-01 returns both clubs', () => {
  const ids = M.rolesAt('2024-01', 'campus').map(r => r.id).sort();
  assert.deepStrictEqual(ids, ['r-ieclub', 'r-upcare']);
});

test('rolesAt work 2025-04 returns overlap', () => {
  const ids = M.rolesAt('2025-04', 'work').map(r => r.id).sort();
  assert.deepStrictEqual(ids, ['r-bw', 'r-stt']);
});

test('rolesAt work 2020-09 is empty', () => {
  assert.strictEqual(M.rolesAt('2020-09', 'work').length, 0);
});

test('every role id appears in index.html', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  M.ROLES.forEach(r => assert.ok(html.includes('id="' + r.id + '"'), r.id));
});
