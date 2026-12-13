/* Simulations and tile previews. Talks to mounted graphics through window.KVCI (set by core.js). */
(function () {
  'use strict';
  var K = window.KVC;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (id) { return document.getElementById(id); };
  var SVGNS = 'http://www.w3.org/2000/svg';
  function svgEl(tag, attrs, parent) {
    var e = document.createElementNS(SVGNS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function fix(v, d) { return Number(v).toFixed(d); }
  window.KVCI = window.KVCI || {};
  function graphic(name) { return window.KVCI[name]; }

  /* Current state that graphics need when they mount */
  var state = { pue: null, rows: 1, phase: 0 };
  window.KVCS = {
    sync: function (name) {
      var g = graphic(name);
      if (!g || !g.update) return;
      if (name === 'datacentre' && state.pue) g.update({ cooling: state.pue.cooling, elec: state.pue.elec, other: state.pue.other });
      if (name === 'floatpv') g.update({ rows: state.rows });
      if (name === 'erpflow') g.update({ phase: state.phase });
    }
  };

  /* ---------- Tile previews ---------- */
  /* Career mini route */
  (function () {
    var svg = $('mini-route');
    if (!svg) return;
    var W = 400, x = function (ym) { return 14 + (K.monthIndex(ym) - K.monthIndex('2020-09')) / (K.monthIndex('2027-01') - K.monthIndex('2020-09')) * (W - 28); };
    svgEl('path', { 'class': 'ln edu', d: 'M' + x('2020-09') + ' 22H' + x('2024-07') + 'L' + (x('2024-07') + 12) + ' 44' }, svg);
    svgEl('path', { 'class': 'ln work', d: 'M' + (x('2024-07') + 12) + ' 44H' + x('2026-12') }, svg);
    [['2020-09', 22, 'edu'], ['2023-08', 22, 'edu'], ['2024-07', 44, 'work'], ['2024-09', 44, 'work'], ['2025-04', 44, 'work'], ['2026-08', 44, 'work']].forEach(function (s) {
      svgEl('circle', { 'class': 'st ' + s[2], cx: x(s[0]) + (s[0] === '2024-07' ? 12 : 0), cy: s[1], r: 6 }, svg);
    });
    for (var y = 2021; y <= 2026; y++) svgEl('text', { 'class': 'yr', x: x(y + '-01'), y: 66, 'text-anchor': 'middle' }, svg).textContent = y;
  })();

  /* Solar mini map pins */
  (function () {
    var g = $('mini-pins');
    if (!g) return;
    K.SITES.forEach(function (s, i) {
      var p = K.pinPosition(s);
      var c = svgEl('circle', { 'class': 'mp', cx: fix(p.x, 1), cy: fix(p.y, 1), r: 13 }, g);
      c.style.setProperty('--d', (i * 0.2) + 's');
    });
  })();

  /* ERP segments and Spark chips cycle while visible */
  function cycler(nodes, onStep, ms) {
    if (!nodes.length) return;
    var i = 0, t = null;
    function tick() { onStep(i); i = (i + 1) % nodes.length; }
    tick();
    if (reduce || !('IntersectionObserver' in window)) return;
    new IntersectionObserver(function (en) {
      en.forEach(function (e) {
        if (e.isIntersecting && !t) t = setInterval(tick, ms);
        else if (!e.isIntersecting && t) { clearInterval(t); t = null; }
      });
    }).observe(nodes[0].parentNode);
  }
  var PHASE_NAMES = ['Discovery', 'Process design', 'Configuration', 'Data and integration', 'Testing (UAT)', 'Go-live', 'Hypercare'];
  var segs = document.querySelectorAll('#seg i');
  cycler(segs, function (i) {
    segs.forEach(function (s, j) { s.classList.toggle('on', j <= i); });
    if ($('seg-label')) $('seg-label').textContent = PHASE_NAMES[i];
  }, 1200);
  var chips = document.querySelectorAll('#spark-chips i');
  cycler(chips, function (i) { chips.forEach(function (c, j) { c.classList.toggle('on', j === i); }); }, 900);

  /* ---------- PUE model ---------- */
  var cop = $('cop'), elec = $('elec'), oth = $('oth');
  function updatePue() {
    var r = K.pue({ cop: parseFloat(cop.value), elecLoss: parseFloat(elec.value) / 100, other: parseFloat(oth.value) / 100 });
    state.pue = r;
    $('cop-out').textContent = fix(cop.value, 1);
    $('elec-out').textContent = elec.value + '%';
    $('oth-out').textContent = oth.value + '%';
    $('pue-val').textContent = fix(r.pue, 2);
    [['it', r.it], ['cool', r.cooling], ['elec', r.elec], ['oth', r.other]].forEach(function (x) {
      $('pb-' + x[0]).style.width = (x[1] / r.pue * 100) + '%';
      $('lg-' + x[0]).textContent = K.fmtNum(Math.round(x[1] * 1000)) + ' kW';
    });
    /* tile gauge: PUE 1.0 to 2.0 mapped onto the arc */
    if ($('g-fill')) {
      var gv = Math.max(2, Math.min(100, (r.pue - 1) * 100));
      $('g-fill').style.setProperty('--gv', fix(gv, 1));
      $('g-val').textContent = fix(r.pue, 2);
    }
    var g = graphic('datacentre');
    if (g && g.update) g.update({ cooling: r.cooling, elec: r.elec, other: r.other });
  }
  [cop, elec, oth].forEach(function (el) { el.addEventListener('input', updatePue); });
  updatePue();

  /* ---------- ERP phases ---------- */
  var PHASE_TEXT = [
    'Work directly with the client, engineering and product teams to understand how operations run today and define the requirements.',
    'Turn requirements for supply chain, procurement, inventory, fulfilment and finance into target workflows and data schemas.',
    'Configure the ERP: workflows, data schemas and automations, prioritized with the client and the product team.',
    'Cleanse, map, validate and reconcile migration data. Configure and test API integrations between operational systems.',
    'Run user acceptance testing with the client, troubleshoot configurations and resolve the issues it surfaces.',
    'Move the client onto the system, with process documentation and training materials for the people who use it.',
    'Address post-go-live incidents, and use client feedback to improve workflows and inform product changes.'
  ];
  var phTabs = Array.prototype.slice.call(document.querySelectorAll('.phases [role="tab"]'));
  function selectPhase(i, focus) {
    state.phase = i;
    phTabs.forEach(function (t, j) {
      t.setAttribute('aria-selected', String(j === i));
      t.tabIndex = j === i ? 0 : -1;
      t.classList.toggle('done', j < i);
    });
    $('ph-panel').setAttribute('aria-labelledby', phTabs[i].id);
    $('ph-title').textContent = PHASE_NAMES[i];
    $('ph-text').textContent = PHASE_TEXT[i];
    $('ph-fill').style.setProperty('--p', ((i + 1) / PHASE_NAMES.length * 100) + '%');
    var g = graphic('erpflow');
    if (g && g.update) g.update({ phase: i });
    if (focus) phTabs[i].focus();
  }
  phTabs.forEach(function (t, i) {
    t.addEventListener('click', function () { selectPhase(i, false); });
    t.addEventListener('keydown', function (e) {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      var n = K.nextTabIndex(i, e.key, phTabs.length);
      if (n !== null) { e.preventDefault(); selectPhase(n, true); }
    });
  });
  selectPhase(0, false);

  /* ---------- Lake explorer ---------- */
  var pins = $('pins'), leads = $('leads'), label = $('pin-label'), sel = $('site-select');
  var rankers = document.querySelectorAll('[data-rank]');
  var current = null;
  var LABEL = { pr: 'Performance ratio', lcoe: 'Cost of electricity', irr: 'Internal rate of return' };
  var MAX = { pr: 100, lcoe: 90, irr: 40 };
  var NOTE = {
    pr: 'Share of the theoretical energy actually delivered. Higher is better.',
    lcoe: 'USD per unit of power over the plant life, as printed in the thesis. Lower is better.',
    irr: 'Annual return on the investment. Higher is better.'
  };
  function fmtM(k, v) { return k === 'lcoe' ? '$' + fix(v, 2) : fix(v, 2) + '%'; }
  K.SITES.forEach(function (st, i) {
    var p = K.pinPosition(st), real = K.project(st.lat, st.lon);
    if (p.x !== real.x || p.y !== real.y) svgEl('path', { 'class': 'lead', d: 'M' + fix(real.x, 1) + ' ' + fix(real.y, 1) + 'L' + fix(p.x, 1) + ' ' + fix(p.y, 1) }, leads);
    var g = svgEl('g', { 'class': 'pin', 'data-i': i, tabindex: '0', role: 'button', 'aria-label': st.name, 'aria-pressed': 'false', transform: 'translate(' + fix(p.x, 1) + ' ' + fix(p.y, 1) + ')' }, pins);
    g.innerHTML = '<circle class="hit" r="12"/><circle class="focus" r="15"/><circle class="ring" r="11"/><circle class="dot" r="8"/>';
    g.addEventListener('click', function () { choose(i); });
    g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(i); } });
    g.addEventListener('focus', function () { showLabel(i); });
    g.addEventListener('blur', function () { showLabel(current); });
    g.addEventListener('mouseenter', function () { showLabel(i); });
    g.addEventListener('mouseleave', function () { showLabel(current); });
    var o = document.createElement('option');
    o.value = i; o.textContent = st.name;
    sel.appendChild(o);
  });
  sel.addEventListener('change', function () { choose(parseInt(sel.value, 10)); });
  function showLabel(i) {
    if (i === null || i === undefined) { label.textContent = ''; return; }
    var p = K.pinPosition(K.SITES[i]), left = p.x > 430;
    label.textContent = K.SITES[i].name;
    label.setAttribute('x', fix(p.x + (left ? -18 : 18), 1));
    label.setAttribute('y', fix(p.y + 6, 1));
    label.setAttribute('text-anchor', left ? 'end' : 'start');
  }
  function choose(i, fromRank) {
    current = i;
    var st = K.SITES[i];
    sel.value = i;
    Array.prototype.forEach.call(pins.children, function (g) {
      var on = parseInt(g.getAttribute('data-i'), 10) === i;
      g.classList.toggle('on', on);
      g.setAttribute('aria-pressed', String(on));
    });
    showLabel(i);
    if (!fromRank) rankers.forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
    $('ro-name').textContent = st.name;
    $('ro-meta').textContent = K.fmtNum(st.usable) + ' of ' + K.fmtNum(st.area) + ' ha usable. Annual sunlight ' + K.fmtNum(Math.round(st.ghi)) + ' kWh/m².';
    var html = '';
    ['pr', 'lcoe', 'irr'].forEach(function (k) {
      var f = st[k].fpv, gm = st[k].gm;
      html += '<div class="vs-row"><span class="vs-label">' + LABEL[k] + '</span><div class="vs-bars">' +
        '<div class="vs-bar"><span>Floating</span><span class="vs-track"><span class="vs-fill f" style="--w:' + (f / MAX[k] * 100) + '%"></span></span><span class="vs-val">' + fmtM(k, f) + '</span></div>' +
        '<div class="vs-bar"><span>Ground</span><span class="vs-track"><span class="vs-fill" style="--w:' + (gm / MAX[k] * 100) + '%"></span></span><span class="vs-val">' + fmtM(k, gm) + '</span></div>' +
        '</div><span class="vs-note">' + NOTE[k] + '</span></div>';
    });
    $('ro-bars').innerHTML = html;
    $('est-lake').textContent = st.name;
    updateEstimate();
  }
  rankers.forEach(function (b) {
    b.addEventListener('click', function () {
      rankers.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      choose(K.SITES.indexOf(K.best(b.getAttribute('data-rank'))), true);
    });
  });

  /* Yield estimator drives the floating PV schematic */
  var cover = $('cover');
  function updateEstimate() {
    if (current === null) return;
    var pct = parseFloat(cover.value), e = K.pvEstimate(K.SITES[current], pct);
    $('cover-out').textContent = fix(pct, 1) + '%';
    cover.setAttribute('aria-valuetext', fix(pct, 1) + ' percent');
    $('est-mw').textContent = K.fmtAmount(e.mw) + ' MW';
    $('est-gwh').textContent = K.fmtAmount(e.gwh) + ' GWh a year';
    $('est-land').textContent = K.fmtAmount(e.landLowHa) + ' to ' + K.fmtAmount(e.landHighHa) + ' ha';
    state.rows = K.coverRows(pct);
    var g = graphic('floatpv');
    if (g && g.update) g.update({ rows: state.rows });
  }
  cover.addEventListener('input', updateEstimate);
  choose(K.SITES.indexOf(K.best('pr')));

  /* ---------- Wind simulation ---------- */
  var cpSvg = $('cp-chart'), tsr = $('tsr'), wind = $('wind-v');
  var CW = 520, CH = 300, PL = 44, PR = 16, PT = 16, PB = 40;
  function cx(t) { return PL + (t - 1) / 11 * (CW - PL - PR); }
  function cy(v) { return PT + (1 - v / 0.65) * (CH - PT - PB); }
  (function () {
    for (var v = 0; v <= 0.6001; v += 0.1) {
      svgEl('line', { 'class': 'grid', x1: PL, x2: CW - PR, y1: cy(v), y2: cy(v) }, cpSvg);
      svgEl('text', { 'class': 'axis-t', x: PL - 8, y: cy(v) + 4, 'text-anchor': 'end' }, cpSvg).textContent = fix(v, 1);
    }
    for (var t = 2; t <= 12; t += 2) svgEl('text', { 'class': 'axis-t', x: cx(t), y: CH - PB + 18, 'text-anchor': 'middle' }, cpSvg).textContent = t;
    svgEl('text', { 'class': 'axis-t', x: (PL + CW - PR) / 2, y: CH - 4, 'text-anchor': 'middle' }, cpSvg).textContent = 'Tip-speed ratio';
    svgEl('line', { 'class': 'betz', x1: PL, x2: CW - PR, y1: cy(0.593), y2: cy(0.593) }, cpSvg);
    svgEl('text', { 'class': 'betz-t', x: CW - PR, y: cy(0.593) - 6, 'text-anchor': 'end' }, cpSvg).textContent = 'Betz limit 0.593';
    var d = '';
    K.CP.forEach(function (v2, i) { d += (i ? 'L' : 'M') + fix(cx(1 + i * 0.25), 1) + ' ' + fix(cy(v2), 1); });
    svgEl('path', { 'class': 'curve', d: d }, cpSvg);
    svgEl('line', { 'class': 'op-line', id: 'op-line', x1: 0, x2: 0, y1: PT, y2: CH - PB }, cpSvg);
    svgEl('circle', { 'class': 'op', id: 'op-dot', r: 7, cx: 0, cy: 0 }, cpSvg);
  })();
  var mini = $('mini-rotor');
  function updateWind() {
    var t = parseFloat(tsr.value), v = parseFloat(wind.value);
    var cpv = K.cpAt(t), p = K.windPower(v, t), rpm = K.rotorRpm(v, t);
    $('tsr-out').textContent = fix(t, 1);
    $('wind-out').textContent = fix(v, 1) + ' m/s';
    wind.setAttribute('aria-valuetext', fix(v, 1) + ' metres per second');
    $('op-line').setAttribute('x1', fix(cx(t), 1)); $('op-line').setAttribute('x2', fix(cx(t), 1));
    $('op-dot').setAttribute('cx', fix(cx(t), 1)); $('op-dot').setAttribute('cy', fix(cy(cpv), 1));
    $('w-cp').textContent = fix(cpv, 2);
    $('w-p').textContent = p >= 1e6 ? fix(p / 1e6, 2) + ' MW' : Math.round(p / 1e3) + ' kW';
    $('w-rpm').textContent = fix(rpm, 1) + ' rpm';
    $('w-tip').textContent = Math.round(t * v) + ' m/s';
    mini.style.setProperty('--spin', fix(Math.max(0.3, Math.min(8, 72 / Math.max(rpm, 1))), 2) + 's');
  }
  tsr.addEventListener('input', updateWind);
  wind.addEventListener('input', updateWind);
  updateWind();

  /* ---------- Project Spark flow (panel) ---------- */
  var steps = document.querySelectorAll('.flow li');
  if (reduce) steps.forEach(function (li) { li.classList.add('lit'); });
  else {
    var step = 0;
    setInterval(function () {
      if (!document.getElementById('spark').classList.contains('open') && document.documentElement.classList.contains('js')) return;
      steps.forEach(function (li, i) { li.classList.toggle('lit', i <= step); });
      step = (step + 1) % (steps.length + 1);
    }, 800);
  }
})();
