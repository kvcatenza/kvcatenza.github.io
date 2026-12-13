'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const L = require('../js/logic.js');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const near = (a, b, tol) => Math.abs(a - b) <= tol;

/* ---------- experience filter + timeline ---------- */

test('filter matches whole tags only', () => {
  assert.equal(L.matchesFilter('erp soft', 'all'), true);
  assert.equal(L.matchesFilter('dc soft erp', 'erp'), true);
  assert.equal(L.matchesFilter('eng dc', 'erp'), false);
  assert.equal(L.matchesFilter('soft', 'so'), false);
  assert.equal(L.matchesFilter(null, 'erp'), false);
});

test('every filter chip matches a role, and every role tag has a chip', () => {
  const chips = [...html.matchAll(/data-filter="(\w+)"/g)].map(m => m[1]);
  const rows = [...html.matchAll(/class="role[^"]*" data-tags="([^"]*)"/g)].map(m => m[1]);
  assert.ok(chips.length >= 3 && rows.length >= 6, 'chips and roles exist');
  for (const c of chips) assert.ok(rows.some(t => L.matchesFilter(t, c)), 'no role for ' + c);
  const set = new Set(chips);
  for (const t of rows.flatMap(r => r.split(' '))) assert.ok(set.has(t), 'no chip for ' + t);
});

test('timeline months count from Sep 2020', () => {
  assert.equal(L.monthIndex('2020-09'), 0);
  assert.equal(L.monthIndex('2024-07'), 46);
  assert.equal(L.monthIndex('2026-12'), 75);
});


/* ---------- theme / tabs ---------- */

test('theme toggles', () => {
  assert.equal(L.nextTheme('dark'), 'light');
  assert.equal(L.nextTheme('light'), 'dark');
  assert.equal(L.nextTheme('x'), 'light');
});

test('arrow keys move and wrap', () => {
  assert.equal(L.nextTabIndex(0, 'ArrowRight', 7), 1);
  assert.equal(L.nextTabIndex(6, 'ArrowRight', 7), 0);
  assert.equal(L.nextTabIndex(0, 'ArrowLeft', 7), 6);
  assert.equal(L.nextTabIndex(3, 'Home', 7), 0);
  assert.equal(L.nextTabIndex(3, 'End', 7), 6);
  assert.equal(L.nextTabIndex(3, 'x', 7), null);
});

/* ---------- thesis data ---------- */

test('12 complete sites', () => {
  assert.equal(L.SITES.length, 12);
  for (const s of L.SITES) {
    for (const k of ['lat', 'lon', 'area', 'usable', 'ghi']) assert.equal(typeof s[k], 'number');
    assert.ok(s.usable <= s.area, s.name);
  }
});

test('site averages reproduce the thesis averages (Table 4.6)', () => {
  const expect = { pr: [84.12, 82.45], lcoe: [77.43, 74.02], irr: [27.98, 31.33] };
  for (const k of Object.keys(expect)) {
    const a = L.average(k);
    assert.equal(a.fpv, expect[k][0], k);
    assert.equal(a.gm, expect[k][1], k);
  }
});

test('thesis call-outs hold in the data', () => {
  assert.equal(L.best('pr').name, 'Lake Mainit');
  assert.equal(L.best('lcoe').name, 'Lake Alindayat (Matabang)');
  assert.equal(L.best('irr').name, 'Lake Alindayat (Matabang)');
  for (const s of L.SITES) assert.ok(s.pr.fpv > s.pr.gm, s.name);
});

test('map projection lands on the thesis figure dots, and pins stay tappable', () => {
  const s = L.SITES.find(x => x.name === 'Lake Mainit');
  const p = L.project(s.lat, s.lon);
  assert.ok(near(p.x, 612.5, 1.5) && near(p.y, 672, 1.5));
  const pts = L.SITES.map(x => L.pinPosition(x));
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
    assert.ok(Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y) >= 22, L.SITES[i].name + '/' + L.SITES[j].name);
  }
});

test('the lake table in the page matches the data', () => {
  for (const s of L.SITES) {
    const row = new RegExp('<th scope="row">' + s.name.replace(/[()]/g, '\\$&') + '</th>\\s*<td>' + L.fmtNum(s.usable) + '</td>\\s*<td>' + s.pr.fpv.toFixed(2) + '</td>\\s*<td>' + s.lcoe.fpv.toFixed(2) + '</td>\\s*<td>' + s.irr.fpv.toFixed(2) + '</td>');
    assert.match(html, row, s.name);
  }
});

/* ---------- floating PV yield estimate ---------- */

test('capacity is 1 MW per usable hectare covered (thesis: 5 ha for 5 MW)', () => {
  const s = L.SITES.find(x => x.name === 'Lake Alindayat (Maalat)'); // 12 ha usable
  assert.equal(L.pvEstimate(s, 50).mw, 6);
});

test('yield of a 5 MW array lands near the thesis range of 7.3 to 8.2 GWh', () => {
  const gwh = L.SITES.map(s => L.energyGWh(5, s.ghi, s.pr.fpv));
  const avg = gwh.reduce((a, b) => a + b, 0) / gwh.length;
  assert.ok(avg > 7.75 * 0.88 && avg < 7.75 * 1.12, 'average ' + avg.toFixed(2));
});

test('farmland kept free uses the thesis 3.5 to 10 acres per MW', () => {
  const s = L.SITES.find(x => x.name === 'Pantabangan Lake');
  const e = L.pvEstimate(s, 1); // 41.12 MW
  assert.ok(near(e.landLowHa, 41.12 * 3.5 * 0.404686, 0.01));
  assert.ok(near(e.landHighHa, 41.12 * 10 * 0.404686, 0.01));
});

test('coverage is clamped to 0..100', () => {
  const s = L.SITES[0];
  assert.equal(L.pvEstimate(s, 150).mw, L.pvEstimate(s, 100).mw);
  assert.equal(L.pvEstimate(s, -5).mw, 0);
});

/* ---------- wind blade ---------- */

test('digitized Cp curve peaks where the report says (0.558 near TSR 5.8)', () => {
  let best = { t: 0, cp: 0 };
  for (let t = 1; t <= 12; t += 0.05) { const c = L.cpAt(t); if (c > best.cp) best = { t, cp: c }; }
  assert.ok(near(best.cp, 0.558, 0.002), 'peak ' + best.cp);
  assert.ok(near(best.t, 5.8, 0.2), 'at ' + best.t);
});

test('Cp never beats the Betz limit and is clamped outside 1..12', () => {
  for (let t = 0; t <= 14; t += 0.1) assert.ok(L.cpAt(t) < 0.593);
  assert.equal(L.cpAt(0), L.cpAt(1));
  assert.equal(L.cpAt(20), L.cpAt(12));
});

test('rotor power at the design point is about 1.54 MW', () => {
  const p = L.windPower(14.6, 5.8);
  assert.ok(near(p / 1e6, 1.545, 0.02), (p / 1e6).toFixed(3));
});

test('rotor power scales with wind speed cubed', () => {
  assert.ok(near(L.windPower(10, 6) / L.windPower(5, 6), 8, 1e-9));
});

test('rotor speed in rpm', () => {
  assert.ok(near(L.rotorRpm(14.6, 5.8), 37.6, 0.2));
});

/* ---------- data centre PUE model ---------- */

test('PUE is total facility power over IT power', () => {
  const r = L.pue({ cop: 4, elecLoss: 0.12, other: 0.05 });
  assert.ok(near(r.pue, 1.42, 1e-9));
  assert.ok(near(r.cooling, 0.25, 1e-9));
});

test('better cooling lowers PUE, and PUE never drops below 1', () => {
  assert.ok(L.pue({ cop: 6, elecLoss: 0.1, other: 0.04 }).pue < L.pue({ cop: 3, elecLoss: 0.1, other: 0.04 }).pue);
  assert.ok(L.pue({ cop: 1e9, elecLoss: 0, other: 0 }).pue >= 1);
});



/* ---------- contact ---------- */

test('contact builds a mailto with topic and name in the subject', () => {
  const q = new URLSearchParams(L.contactMailto('a@b.c', { topic: 'Role or opportunity', name: 'Ana Cruz', message: 'Hi\nthere & #1' }).split('?')[1]);
  assert.equal(q.get('subject'), 'Role or opportunity: Ana Cruz');
  assert.equal(q.get('body'), 'Hi\r\nthere & #1');
});

test('contact falls back to a safe topic and caps length', () => {
  const u = L.contactMailto('a@b.c', { topic: 'spam', name: '', message: 'a'.repeat(5000) });
  assert.equal(new URLSearchParams(u.split('?')[1]).get('subject'), 'Message from your website');
  assert.ok(u.length < 2000);
});

test('every topic in the form is a known topic', () => {
  const opts = [...html.matchAll(/<option>([^<]+)<\/option>/g)].map(m => m[1]).filter(o => L.TOPICS.indexOf(o) !== -1 || /opportunity|project|collaboration|Something/.test(o));
  for (const o of opts) assert.ok(L.TOPICS.includes(o), o);
});

/* ---------- privacy ---------- */

test('page keeps private data out', () => {
  assert.ok(!/\+63|\b09\d{9}\b|C:\\Users/i.test(html));
});

test('no leftover jokes in the page', () => {
  assert.ok(!/not to scale|on fire|just saying hi|one Kent/i.test(html));
});

/* ---------- review round 3 ---------- */

test('contact survives emoji at the cut point and never splits a character', () => {
  const msg = 'a'.repeat(1499) + '\u{1F600}' + 'b';
  let u;
  assert.doesNotThrow(() => { u = L.contactMailto('a@b.c', { topic: 'Something else', name: 'x', message: msg }); });
  assert.doesNotThrow(() => decodeURIComponent(u.split('body=')[1]));
  const long = L.contactMailto('a@b.c', { topic: 'Something else', name: 'x', message: 'é'.repeat(3000) });
  assert.ok(long.length < 2000);
  assert.doesNotThrow(() => decodeURIComponent(long.split('body=')[1]));
});

test('monthIndex handles year boundaries', () => {
  assert.equal(L.monthIndex('2021-01'), 4);
  assert.equal(L.monthIndex('2020-12'), 3);
});

test('energy scales in GWh at a known value', () => {
  assert.ok(near(L.energyGWh(1, 1000, 100), 1, 1e-12)); // 1 MW x 1000 kWh/m2 x PR 1 = 1 GWh
});

test('cpAt interpolates between digitized points and treats NaN as the low end', () => {
  const mid = L.cpAt(5.875);
  assert.ok(mid > Math.min(L.cpAt(5.75), L.cpAt(6)) - 1e-9 && mid < Math.max(L.cpAt(5.75), L.cpAt(6)) + 1e-9);
  assert.equal(L.cpAt(NaN), L.cpAt(1));
});

test('yield estimate treats NaN coverage as zero', () => {
  assert.equal(L.pvEstimate(L.SITES[0], NaN).mw, 0);
});

test('number formatting keeps small values readable', () => {
  assert.equal(L.fmtAmount(0.01), '0.01');
  assert.equal(L.fmtAmount(2.7), '2.7');
  assert.equal(L.fmtAmount(139.17), '139');
  assert.equal(L.fmtAmount(85759), '85,759');
});


test('coverRows maps coverage to 1..8 panel rows', () => {
  assert.equal(L.coverRows(0.1), 1);
  assert.equal(L.coverRows(5), 4);
  assert.equal(L.coverRows(10), 8);
  assert.equal(L.coverRows(NaN), 1);
});

test('a 10% PUE gain on a 5 MW IT load at PUE 1.5 saves about 6,570 MWh a year', () => {
  const r = L.pueSavings(5, 1.5, 10);
  assert.ok(Math.abs(r.mwhYear - 6570) < 0.5);
  assert.ok(Math.abs(r.newPue - 1.35) < 1e-9);
  assert.ok(Math.abs(r.mwAvg - 0.75) < 1e-9);
});
