const test = require('node:test');
const assert = require('node:assert/strict');

test('requiring the module under Node does not throw', () => {
  assert.doesNotThrow(() => require('../js/g-datacentre.js'));
});

test('widths scales 2 + value*24', () => {
  const g = require('../js/g-datacentre.js');
  const r = g.widths({ cooling: 0.25, elec: 0.12, other: 0.05 });
  const round = (n) => Math.round(n * 100) / 100;
  assert.deepEqual({ cooling: round(r.cooling), elec: round(r.elec), other: round(r.other) },
    { cooling: 8, elec: 4.88, other: 3.2 });
});

test('widths clamps to 2..14', () => {
  const g = require('../js/g-datacentre.js');
  assert.deepEqual(g.widths({ cooling: 5, elec: 5, other: 5 }), { cooling: 14, elec: 14, other: 14 });
  assert.deepEqual(g.widths({ cooling: 0, elec: 0, other: 0 }), { cooling: 2, elec: 2, other: 2 });
});
