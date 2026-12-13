const test = require('node:test');
const assert = require('node:assert');

test('requiring the module does not throw', () => {
  assert.doesNotThrow(() => require('../js/g-erpflow.js'));
});

test('HIGHLIGHT has 7 phases and the expected anchors', () => {
  const m = require('../js/g-erpflow.js');
  assert.strictEqual(m.HIGHLIGHT.length, 7);
  assert.deepStrictEqual(m.HIGHLIGHT[0], ['sources']);
  for (const id of m.NODES) assert.ok(m.HIGHLIGHT[5].includes(id), id);
  assert.strictEqual(typeof m.mount, 'function');
});

test('every highlighted id is a known node', () => {
  const m = require('../js/g-erpflow.js');
  m.HIGHLIGHT.forEach((list) => list.forEach((id) => assert.ok(m.NODES.includes(id), id)));
});
