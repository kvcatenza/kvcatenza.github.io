(function (root, factory) {
  var m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else { root.KVCG = root.KVCG || {}; root.KVCG.months = m; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var ROWS = [
    { key: 'edu', label: 'Education' },
    { key: 'campus', label: 'Research and leadership' },
    { key: 'work', label: 'Work' }
  ];
  var ROLES = [
    { id: 'r-up',     row: 'edu',    name: 'UP Diliman, BS Mechanical Engineering', start: '2020-09', end: '2024-07' },
    { id: 'r-ieclub', row: 'campus', name: 'UP Industrial Engineering Club, Project Manager', start: '2023-08', end: '2024-05' },
    { id: 'r-upcare', row: 'campus', name: 'UP CARE, Researcher', start: '2023-09', end: '2024-06' },
    { id: 'r-av',     row: 'work',   name: 'AV Capital Technologies, Intern', start: '2024-07', end: '2024-08' },
    { id: 'r-bw',     row: 'work',   name: 'Black and White Engineering, Graduate Mechanical Engineer', start: '2024-09', end: '2025-04' },
    { id: 'r-stt',    row: 'work',   name: 'ST Telemedia Global Data Centers, Site Operation Lead', start: '2025-04', end: '2026-08' },
    { id: 'r-doss',   row: 'work',   name: 'Doss, Forward Deployed Product Manager', start: '2026-08', end: '2026-12' }
  ];

  var LAST = '2026-12';
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var SHORT = { edu: 'Education', campus: 'Campus', work: 'Work' };
  var TINY = { edu: 'Edu', campus: 'Res.', work: 'Work' };
  var SVGNS = 'http://www.w3.org/2000/svg';

  function months() {
    var out = [], y = 2020, m = 9;
    while (true) {
      var s = y + '-' + (m < 10 ? '0' : '') + m;
      out.push(s);
      if (s === LAST) break;
      m++; if (m > 12) { m = 1; y++; }
    }
    return out;
  }

  function rolesAt(ym, rowKey) {
    return ROLES.filter(function (r) { return r.row === rowKey && r.start <= ym && ym <= r.end; });
  }

  function fmt(ym) { var p = ym.split('-'); return MON[parseInt(p[1], 10) - 1] + ' ' + p[0]; }
  function dates(r) { return fmt(r.start) + ' to ' + (r.id === 'r-doss' ? 'present' : fmt(r.end)); }
  function label(r) { return r.name + ', ' + dates(r); }

  function svg(tag, attrs) {
    var e = document.createElementNS(SVGNS, tag);
    for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) e.setAttribute(k, attrs[k]);
    return e;
  }

  function mount(el, ctx) {
    ctx = ctx || {};
    var ALL = months();
    var reduce = !!ctx.reduce;
    var played = false, timer = null, ro = null, destroyed = false, lastW = -1;
    var host, tip, cap, hintEl, scroller = null, inited = false;

    el.classList.add('gm-host');
    host = document.createElement('div'); host.className = 'gm-stage';
    tip = document.createElement('div'); tip.className = 'gm-tip'; tip.setAttribute('role', 'presentation'); tip.hidden = true;
    cap = document.createElement('p'); cap.className = 'gm-caption';
    var capText = document.createElement('span'); capText.textContent = ALL.length + ' months · ' + ROLES.length + ' roles';
    hintEl = document.createElement('span'); hintEl.className = 'gm-hint'; hintEl.textContent = 'scroll →'; hintEl.hidden = true;
    cap.appendChild(capText); cap.appendChild(hintEl);
    el.appendChild(host); el.appendChild(tip); el.appendChild(cap);

    function width() {
      var w = host.getBoundingClientRect().width || el.clientWidth || 720;
      return Math.round(w);
    }

    function showTip(role, anchor) {
      tip.textContent = '';
      var n = document.createElement('span'); n.className = 'gm-tip-name'; n.textContent = role.name;
      var d = document.createElement('span'); d.className = 'gm-tip-date'; d.textContent = dates(role);
      tip.appendChild(n); tip.appendChild(d);
      tip.hidden = false;
      var er = el.getBoundingClientRect();
      var cx = anchor.left + anchor.width / 2 - er.left;
      var top = anchor.top - er.top;
      var tw = tip.offsetWidth, th = tip.offsetHeight;
      var left = Math.max(0, Math.min(er.width - tw, cx - tw / 2));
      tip.style.left = left + 'px';
      tip.style.top = (top - th - 6) + 'px';
    }
    function hideTip() { tip.hidden = true; }

    function render() {
      if (destroyed) return;
      var W = width();
      lastW = W;
      var labelW = W < 560 ? 44 : (W < 760 ? 76 : 176);
      var rowH = 22, yearH = 22, padT = 6, right = 6, MINP = 9;
      var cols = ALL.length;
      var fit = (W - labelW - right) / cols;
      var scroll = fit < MINP;
      var pitch = scroll ? MINP : fit;
      var gridW = Math.round(cols * pitch + right);
      var H = padT + rowH * 3 + yearH;
      var lab = svg('svg', { 'class': 'gm-labels', width: labelW, height: H, viewBox: '0 0 ' + labelW + ' ' + H, 'aria-hidden': 'true' });
      var svgEl = svg('svg', { 'class': 'gm-svg', width: gridW, height: H, viewBox: '0 0 ' + gridW + ' ' + H, role: 'group', 'aria-label': 'Career by month, 2020 to 2026' });
      var base = svg('g', { 'class': 'gm-base' });
      var hits = svg('g', { 'class': 'gm-hits' });
      svgEl.appendChild(base); svgEl.appendChild(hits);

      var rA = Math.min(6, pitch * 0.42), rE = Math.max(1.2, pitch * 0.14), rO = Math.min(rA * 1.28, pitch * 0.5);
      var runs = {};
      ROLES.forEach(function (r) { runs[r.id] = []; });

      ROWS.forEach(function (row, ri) {
        var t = svg('text', { 'class': 'gm-rowlabel', x: 0, y: padT + ri * rowH + rowH / 2 + 4 });
        t.textContent = W < 560 ? TINY[row.key] : (W < 760 ? SHORT[row.key] : row.label);
        lab.appendChild(t);
      });
      for (var c = 0; c < cols; c++) {
        var ym = ALL[c];
        var cx = (c + 0.5) * pitch;
        ROWS.forEach(function (row, ri) {
          var cy = padT + ri * rowH + rowH / 2;
          var act = rolesAt(ym, row.key);
          var cls, r;
          if (!act.length) { cls = 'gm-dot gm-empty'; r = rE; }
          else if (act.length > 1) { cls = 'gm-dot gm-on gm-multi'; r = rO; }
          else if (act[0].id === 'r-doss') { cls = 'gm-dot gm-on gm-now'; r = rA; }
          else { cls = 'gm-dot gm-on'; r = rA; }
          var d = svg('circle', { 'class': cls, cx: cx.toFixed(2), cy: cy, r: r.toFixed(2) });
          if (act.length && !reduce && !played) {
            d.classList.add('gm-in');
            d.style.animationDelay = (c * 8) + 'ms';
          }
          base.appendChild(d);
          act.forEach(function (role) {
            var run = runs[role.id], last = run[run.length - 1];
            if (last && last.c1 === c - 1) { last.c1 = c; }
            else run.push({ c0: c, c1: c, cy: cy });
          });
        });
        if (ym.slice(5) === '01' && ym > '2020-12') {
          var yt = svg('text', { 'class': 'gm-year', x: (cx - pitch / 2).toFixed(2), y: padT + 3 * rowH + 15 });
          yt.textContent = ym.slice(0, 4);
          base.appendChild(yt);
        }
      }

      ROLES.forEach(function (role) {
        var g = svg('g', { 'class': 'gm-role', 'data-role': role.id, role: 'button', tabindex: '0', 'aria-label': label(role) });
        var rects = [];
        runs[role.id].forEach(function (run) {
          var x0 = run.c0 * pitch, w = (run.c1 - run.c0 + 1) * pitch;
          var overlapRow = role.row === 'campus';
          var rh = overlapRow ? rowH * 0.5 : rowH;
          var yy = run.cy - rowH / 2 + (overlapRow && role.id === 'r-upcare' ? rowH * 0.5 : 0);
          var rect = svg('rect', { 'class': 'gm-hit', x: x0.toFixed(2), y: yy.toFixed(2), width: w.toFixed(2), height: rh, rx: 4 });
          g.appendChild(rect); rects.push(rect);
          for (var k = run.c0; k <= run.c1; k++) {
            g.appendChild(svg('circle', { 'class': 'gm-ring', cx: ((k + 0.5) * pitch).toFixed(2), cy: run.cy, r: (rO + 1.5).toFixed(2) }));
          }
        });
        function on() { svgEl.classList.add('gm-has-hl'); g.classList.add('gm-active'); showTip(role, rects[0].getBoundingClientRect()); }
        function off() { svgEl.classList.remove('gm-has-hl'); g.classList.remove('gm-active'); hideTip(); }
        g.addEventListener('mouseenter', on); g.addEventListener('mouseleave', off);
        g.addEventListener('focus', on); g.addEventListener('blur', off);
        g.addEventListener('click', function () { if (ctx.onSelect) ctx.onSelect(role.id); });
        g.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); if (ctx.onSelect) ctx.onSelect(role.id); }
        });
        hits.appendChild(g);
      });

      var prev = scroller ? scroller.scrollLeft : 0;
      host.textContent = '';
      var sc = scroller = document.createElement('div');
      sc.className = 'gm-scroll' + (scroll ? ' gm-scrolls' : '');
      sc.appendChild(lab); sc.appendChild(svgEl);
      host.appendChild(sc);
      sc.style.setProperty('--gm-lw', labelW + 'px');
      if (scroll && !inited) { sc.scrollLeft = sc.scrollWidth - sc.clientWidth; inited = true; }
      else sc.scrollLeft = prev;
      function sync() {
        var max = sc.scrollWidth - sc.clientWidth, x = sc.scrollLeft;
        var more = scroll && max > 8;
        var left = more && x > 8, right = more && x < max - 8;
        sc.classList.toggle('gm-fade-l', left);
        sc.classList.toggle('gm-fade-r', right);
        hintEl.textContent = left ? '← earlier' : 'scroll →';
        hintEl.hidden = !(left || right);
      }
      sc.addEventListener('scroll', function () { hideTip(); sync(); });
      sync();
      hideTip();
      played = true;
    }

    function schedule() {
      if (destroyed) return;
      if (reduce) { if (width() !== lastW) render(); return; }
      clearTimeout(timer);
      timer = setTimeout(function () { if (width() !== lastW) render(); }, 120);
    }

    render();
    if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(schedule); ro.observe(host); }

    return {
      update: function () { render(); },
      destroy: function () {
        destroyed = true; clearTimeout(timer);
        if (ro) ro.disconnect();
        host.remove(); tip.remove(); cap.remove();
        el.classList.remove('gm-host');
      }
    };
  }

  return { ROWS: ROWS, ROLES: ROLES, months: months, rolesAt: rolesAt, mount: mount };
});
