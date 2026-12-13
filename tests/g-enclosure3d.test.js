'use strict';
// Convention: right-handed math, y up. rotate: yaw about y (x' = x cos + z sin, z' = -x sin + z cos),
// then pitch about x (y' = y cos + z sin, z' = -y sin + z cos). Camera sits at z = -d looking toward +z,
// so LARGER z = FARTHER from the camera.
const test = require('node:test');
const assert = require('node:assert');

test('requiring the module does not throw', () => {
  assert.doesNotThrow(() => require('../js/g-enclosure3d.js'));
});

const E = require('../js/g-enclosure3d.js');
const near = (a, b, eps) => Math.abs(a - b) < (eps || 1e-9);
const minY = (p) => Math.min.apply(null, p.verts.map((v) => v[1]));
const maxX = (p) => Math.max.apply(null, p.verts.map((v) => v[0]));
const byKind = (g, k) => g.parts.filter((p) => p.kind === k);

test('geometry(0) has the required kinds', () => {
  const g = E.geometry(0);
  ['body', 'lid', 'base', 'port', 'lug', 'window', 'vent'].forEach((k) => {
    assert.ok(byKind(g, k).length >= 1, 'missing kind ' + k);
  });
  g.parts.forEach((p) => assert.ok(typeof p.name === 'string' && p.name));
});

test('every face index is within its part verts and faces have 3+ points', () => {
  [0, 0.5, 1].forEach((e) => {
    E.geometry(e).parts.forEach((p) => {
      p.faces.forEach((f) => {
        assert.ok(f.length >= 3);
        f.forEach((i) => assert.ok(Number.isInteger(i) && i >= 0 && i < p.verts.length, p.name + ' idx ' + i));
      });
      p.verts.forEach((v) => { assert.strictEqual(v.length, 3); v.forEach((n) => assert.ok(isFinite(n))); });
    });
  });
});

test('body is about 1.0 x 0.8 x 1.6 in size', () => {
  const g = E.geometry(0);
  const all = [].concat.apply([], g.parts.filter((p) => ['body', 'lid', 'base'].includes(p.kind)).map((p) => p.verts));
  const ext = (i) => Math.max.apply(null, all.map((v) => v[i])) - Math.min.apply(null, all.map((v) => v[i]));
  assert.ok(near(ext(0), 1.0, 0.05)); assert.ok(near(ext(1), 1.6, 0.05)); assert.ok(near(ext(2), 0.8, 0.05));
});

test('geometry(1) lifts the lid, drops the base, moves the lug sideways', () => {
  const a = E.geometry(0), b = E.geometry(1);
  assert.ok(minY(byKind(b, 'lid')[0]) > minY(byKind(a, 'lid')[0]));
  assert.ok(minY(byKind(b, 'base')[0]) < minY(byKind(a, 'base')[0]));
  assert.ok(maxX(byKind(b, 'lug')[0]) > maxX(byKind(a, 'lug')[0]));
  assert.ok(near(minY(byKind(b, 'body')[0]), minY(byKind(a, 'body')[0])));
});

test('rotate convention: yaw pi/2 sends +x to -z', () => {
  const r = E.rotate([1, 0, 0], Math.PI / 2, 0);
  assert.ok(near(r[0], 0) && near(r[1], 0) && near(r[2], -1));
});

test('rotate pitch pi/2 sends +y to -z (top tilts toward camera)', () => {
  const r = E.rotate([0, 1, 0], 0, Math.PI / 2);
  assert.ok(near(r[0], 0) && near(r[1], 0) && near(r[2], -1));
});

test('rotate preserves length', () => {
  const p = [0.3, -0.7, 1.1];
  const r = E.rotate(p, 0.83, -0.41);
  const L = (v) => Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
  assert.ok(near(L(p), L(r)));
});

test('project origin gives 0,0', () => {
  const q = E.project([0, 0, 0], 5, 100);
  assert.ok(near(q.x, 0) && near(q.y, 0));
});

test('farther point (larger z) projects closer to centre', () => {
  const nearP = E.project([1, 1, -1], 5, 100), farP = E.project([1, 1, 1], 5, 100);
  assert.ok(Math.abs(farP.x) < Math.abs(nearP.x));
  assert.ok(Math.abs(farP.y) < Math.abs(nearP.y));
  assert.ok(farP.z > nearP.z);
});
