'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('module loads under Node without throwing', () => {
  assert.doesNotThrow(() => require('../js/g-career.js'));
});

test('x maps Sep 2020..Jan 2027 linearly onto 0..width', () => {
  const C = require('../js/g-career.js');
  assert.equal(C.x('2020-09', 600), 0);
  assert.equal(C.x('2027-01', 600), 600);
  const mid = C.x('2023-11', 600);
  assert.ok(mid > 0 && mid < 600);
});

test('STATIONS has the 7 ids in order with start <= end', () => {
  const C = require('../js/g-career.js');
  assert.deepEqual(C.STATIONS.map(s => s.id),
    ['r-up', 'r-ieclub', 'r-upcare', 'r-av', 'r-bw', 'r-stt', 'r-doss']);
  C.STATIONS.forEach(s => assert.ok(s.start <= s.end, s.id));
});

test('every station id exists in index.html', () => {
  const C = require('../js/g-career.js');
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  C.STATIONS.forEach(s => assert.ok(html.includes('id="' + s.id + '"'), s.id));
});
