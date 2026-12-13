/* Pure logic and data for the site. Browser: window.KVC. Node tests: require('./logic.js'). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KVC = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* Thesis Table 4.1 (site data) and Table 4.6 (simulation results). fpv = floating, gm = ground-mounted.
     area / usable in hectares, ghi = annual global horizontal irradiation, lcoe in USD as printed. */
  function S(name, lat, lon, area, usable, ghi, pr, prg, lc, lcg, irr, irrg) {
    return { name: name, lat: lat, lon: lon, area: area, usable: usable, ghi: ghi,
      pr: { fpv: pr, gm: prg }, lcoe: { fpv: lc, gm: lcg }, irr: { fpv: irr, gm: irrg } };
  }
  var SITES = [
    S('Angat Lake', 14.912058, 121.163366, 1596, 1094, 1660.98, 84.20, 82.56, 78.30, 74.80, 27.57, 30.97),
    S('Bayongan Dam', 9.952092, 124.351052, 238, 160, 1729.60, 83.94, 82.31, 76.30, 72.80, 28.40, 30.97),
    S('Caliraya Lake', 14.294266, 121.500746, 862, 541, 1718.47, 84.13, 82.48, 79.50, 76.00, 27.05, 30.37),
    S('Laguna Lake', 14.321643, 121.467835, 87022, 85759, 1821.34, 84.13, 82.47, 79.40, 75.90, 27.10, 30.45),
    S('Lake Alindayat (Maalat)', 15.621803, 119.939387, 20, 12, 1873.75, 84.08, 82.31, 73.20, 70.20, 29.81, 33.38),
    S('Lake Alindayat (Matabang)', 15.609342, 119.941921, 66, 54, 1876.14, 84.08, 82.30, 73.00, 70.00, 29.92, 33.51),
    S('Lake Mainit', 9.360997, 125.525669, 14206, 13917, 1662.19, 84.47, 82.88, 80.60, 76.90, 26.62, 29.95),
    S('Lalaguna Marsh', 13.875175, 122.331892, 84, 65, 1709.83, 84.00, 82.41, 82.30, 78.50, 25.97, 29.24),
    S('Lumot Lake', 14.259204, 121.54594, 617, 467, 1669.58, 84.28, 82.69, 81.80, 78.00, 26.16, 29.43),
    S('Mapaneupe Lake', 14.983859, 120.293754, 617, 528, 1749.80, 84.05, 82.38, 77.40, 73.90, 27.95, 31.43),
    S('Pantabangan Lake', 15.837038, 121.152625, 4748, 4112, 1886.45, 84.15, 82.43, 73.80, 70.80, 29.51, 33.05),
    S('Uacon Lake', 15.673343, 119.938288, 81, 62, 1844.49, 83.96, 82.20, 73.50, 70.40, 29.67, 33.26)
  ];

  /* Higher is better for performance ratio and return; lower is better for cost. */
  var HIGHER = { pr: true, lcoe: false, irr: true };

  /* Half-up to 2 places, with a small offset so 77.42499999 (float noise for 77.425) rounds like the thesis did. */
  function round2(v) { return Math.round(v * 100 + 1e-7) / 100; }

  function average(metric) {
    var f = 0, g = 0;
    SITES.forEach(function (s) { f += s[metric].fpv; g += s[metric].gm; });
    return { fpv: round2(f / SITES.length), gm: round2(g / SITES.length) };
  }

  function rank(metric) {
    var hi = HIGHER[metric];
    return SITES.slice().sort(function (a, b) {
      return hi ? b[metric].fpv - a[metric].fpv : a[metric].fpv - b[metric].fpv;
    });
  }

  function best(metric) { return rank(metric)[0]; }

  /* Linear fit from the site dots in thesis Figure 4.1 (745 x 989 px), error under 0.3 px. */
  function project(lat, lon) {
    return { x: 66.7834 * lon - 7770.539, y: -66.8312 * lat + 1297.525 };
  }

  /* Close-together lakes are drawn slightly apart (with a leader line to the real spot) so each pin can be tapped. */
  var PIN_OFFSET = {
    'Laguna Lake': [-26, -10], 'Caliraya Lake': [-12, 22], 'Lumot Lake': [20, 4],
    'Uacon Lake': [-22, -18], 'Lake Alindayat (Maalat)': [-28, 8], 'Lake Alindayat (Matabang)': [6, 26]
  };
  function pinPosition(s) {
    var p = project(s.lat, s.lon), d = PIN_OFFSET[s.name];
    return d ? { x: p.x + d[0], y: p.y + d[1] } : p;
  }

  /* Readable amounts: two decimals under 1, one under 10, whole numbers with separators above. */
  function fmtAmount(v) {
    if (v < 1) return v.toFixed(2);
    if (v < 10) return String(Math.round(v * 10) / 10);
    return fmtNum(Math.round(v));
  }

  function fmtNum(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function matchesFilter(tags, filter) {
    if (filter === 'all') return true;
    if (!tags) return false;
    return tags.split(' ').indexOf(filter) !== -1;
  }

  function nextTheme(current) { return current === 'light' ? 'dark' : 'light'; }

  function nextTabIndex(i, key, len) {
    if (key === 'ArrowRight' || key === 'ArrowDown') return (i + 1) % len;
    if (key === 'ArrowLeft' || key === 'ArrowUp') return (i - 1 + len) % len;
    if (key === 'Home') return 0;
    if (key === 'End') return len - 1;
    return null;
  }

  /* ---------- Career timeline ---------- */
  /* Months since Sep 2020 (start of university). */
  function monthIndex(ym) {
    var p = ym.split('-');
    return (parseInt(p[0], 10) - 2020) * 12 + (parseInt(p[1], 10) - 9);
  }

  /* ---------- Floating PV yield estimate ---------- */
  /* Thesis 3.1.1: a 5 MW array needs at least 5 ha of usable water, i.e. 1 MW per ha.
     Thesis 1.1: ground-mounted PV needs 3.5 to 10 acres per MW (Johnston, 2022). */
  var MW_PER_HA = 1, ACRE_HA = 0.404686;
  /* Simple yield estimate: capacity x annual sunlight x performance ratio. */
  function energyGWh(mw, ghi, prPct) {
    return mw * 1000 * ghi * (prPct / 100) / 1e6;
  }
  function pvEstimate(site, coveragePct) {
    var c = isFinite(coveragePct) ? Math.min(100, Math.max(0, coveragePct)) : 0;
    var mw = round2(site.usable * c / 100 * MW_PER_HA);
    return {
      mw: mw,
      gwh: energyGWh(mw, site.ghi, site.pr.fpv),
      landLowHa: mw * 3.5 * ACRE_HA,
      landHighHa: mw * 10 * ACRE_HA
    };
  }

  /* Panel rows drawn in the floating PV schematic for a coverage of 0.1 to 10 %. */
  function coverRows(pct) {
    if (!isFinite(pct)) return 1;
    return Math.max(1, Math.min(8, Math.round(pct / 10 * 8)));
  }

  /* ---------- Wind blade ---------- */
  /* Cp against tip-speed ratio, digitized from Figure 4 of the blade report (BEM in QBlade).
     Report: peak 0.558 at TSR 5.8. Digitized peak: 0.5577 at TSR 5.72. */
  var CP = [0.034, 0.0435, 0.0576, 0.0757, 0.0985, 0.1275, 0.1627, 0.2026, 0.2479, 0.2981, 0.3472, 0.3941, 0.4365,
    0.4712, 0.4985, 0.5196, 0.535, 0.5463, 0.554, 0.5575, 0.5574, 0.5539, 0.5478, 0.5393, 0.5296, 0.52, 0.5102,
    0.5004, 0.4908, 0.481, 0.4709, 0.4608, 0.4504, 0.439, 0.427, 0.4142, 0.4003, 0.3857, 0.3702, 0.3529, 0.3354,
    0.3173, 0.2985, 0.279, 0.2621]; /* TSR 1 to 12, step 0.25 */
  /* Report: 20 m blade on a 3 m hub (radius 21.5 m), air 1.225 kg/m3, design wind 14.6 m/s (Abra de Ilog). */
  var ROTOR = { radius: 21.5, rho: 1.225, designWind: 14.6 };
  function cpAt(tsr) {
    var t = isFinite(tsr) ? Math.min(12, Math.max(1, tsr)) : 1;
    var x = (t - 1) / 0.25, i = Math.floor(x), f = x - i;
    if (i >= CP.length - 1) return CP[CP.length - 1];
    return CP[i] + (CP[i + 1] - CP[i]) * f;
  }
  function windPower(v, tsr) {
    var area = Math.PI * ROTOR.radius * ROTOR.radius;
    return 0.5 * ROTOR.rho * area * cpAt(tsr) * v * v * v;
  }
  function rotorRpm(v, tsr) { return tsr * v / ROTOR.radius * 60 / (2 * Math.PI); }

  /* ---------- Data centre PUE model (illustrative) ---------- */
  /* PUE = total facility power / IT power. Per kW of IT load: cooling = 1/COP, plus electrical losses and other loads. */
  function pue(o) {
    var cooling = 1 / o.cop;
    return { it: 1, cooling: cooling, elec: o.elecLoss, other: o.other, pue: 1 + cooling + o.elecLoss + o.other };
  }

  /* Energy a PUE improvement saves: facility power = IT load x PUE, so the saving is IT x (PUE drop) all year. */
  function pueSavings(itMw, basePue, gainPct) {
    var newPue = basePue * (1 - gainPct / 100);
    var mwAvg = itMw * (basePue - newPue);
    return { newPue: newPue, mwAvg: mwAvg, mwhYear: mwAvg * 8760 };
  }

  /* ---------- Contact ---------- */
  var TOPICS = ['Role or opportunity', 'Consulting or project', 'Research or collaboration', 'Something else'];
  function contactMailto(to, t) {
    var who = (t.name || '').trim();
    var subject = TOPICS.indexOf(t.topic) !== -1 ? t.topic + (who ? ': ' + who : '') : 'Message from your website';
    /* Cut by whole characters (code points), never inside an emoji or accented letter,
       and keep the whole link under about 2000 characters. */
    var head = 'mailto:' + to + '?subject=' + encodeURIComponent(subject) + '&body=';
    var chars = Array.from((t.message || '').replace(/\r\n/g, '\n')), body = '', i;
    for (i = 0; i < chars.length && i < 1500; i++) {
      var piece = encodeURIComponent(chars[i]).replace(/%0A/g, '%0D%0A');
      if (head.length + body.length + piece.length > 1990) break;
      body += piece;
    }
    return head + body;
  }

  return {
    SITES: SITES, HIGHER: HIGHER, average: average, rank: rank, best: best, project: project, pinPosition: pinPosition,
    fmtNum: fmtNum, fmtAmount: fmtAmount, matchesFilter: matchesFilter, nextTheme: nextTheme, nextTabIndex: nextTabIndex,
    monthIndex: monthIndex, energyGWh: energyGWh, pvEstimate: pvEstimate, coverRows: coverRows,
    CP: CP, ROTOR: ROTOR, cpAt: cpAt, windPower: windPower, rotorRpm: rotorRpm, pue: pue, pueSavings: pueSavings,
    TOPICS: TOPICS, contactMailto: contactMailto
  };
});
