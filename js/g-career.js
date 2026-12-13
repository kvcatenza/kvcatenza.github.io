(function (root, factory) {
  var m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else { root.KVCG = root.KVCG || {}; root.KVCG.career = m; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var STATIONS = [
    { id: 'r-up',     label: 'UP Diliman, BS Mechanical Engineering', short: 'UP Diliman', start: '2020-09', end: '2024-07', line: 'edu' },
    { id: 'r-ieclub', label: 'UP Industrial Engineering Club, Project Manager', short: 'UP IE Club', start: '2023-08', end: '2024-05', line: 'edu' },
    { id: 'r-upcare', label: 'UP CARE, Researcher', short: 'UP CARE', start: '2023-09', end: '2024-06', line: 'edu' },
    { id: 'r-av',     label: 'AV Capital Technologies, Intern', short: 'AV Capital', start: '2024-07', end: '2024-08', line: 'work' },
    { id: 'r-bw',     label: 'Black and White Engineering, Graduate Mechanical Engineer', short: 'Black and White', start: '2024-09', end: '2025-04', line: 'work' },
    { id: 'r-stt',    label: 'ST Telemedia Global Data Centers, Site Operation Lead', short: 'ST Telemedia', start: '2025-04', end: '2026-08', line: 'work' },
    { id: 'r-doss',   label: 'Doss, Forward Deployed Product Manager', short: 'Doss', start: '2026-08', end: '2026-12', line: 'work' }
  ];

  var TOTAL = 76;           // months from 2020-09 to 2027-01
  var NOW = '2026-12';
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var SVGNS = 'http://www.w3.org/2000/svg';

  function idx(ym) {
    var p = String(ym).split('-');
    return (parseInt(p[0], 10) - 2020) * 12 + (parseInt(p[1], 10) - 9);
  }
  function x(ym, width) { return idx(ym) / TOTAL * width; }
  function fmt(ym) {
    var p = ym.split('-');
    return MONTHS[parseInt(p[1], 10) - 1] + ' ' + p[0];
  }
  function span(s) { return fmt(s.start) + ' – ' + (s.end >= NOW ? 'present' : fmt(s.end)); }
  function ariaLabel(s) { return s.label + ', ' + fmt(s.start) + ' to ' + (s.end >= NOW ? 'present' : fmt(s.end)); }

  /* horizontal label placement: side, anchor, dx */
  var PLACE = {
    'r-up':     { side: 'above',  anchor: 'start',  dx: -4 },
    'r-ieclub': { side: 'above',  anchor: 'end',    dx: -10 },
    'r-upcare': { side: 'above',  anchor: 'start',  dx: 10 },
    'r-av':     { side: 'below',  anchor: 'end',    dx: 8 },
    'r-bw':     { side: 'above',  anchor: 'start',  dx: -6 },
    'r-stt':    { side: 'below',  anchor: 'middle', dx: 0 },
    'r-doss':   { side: 'below2', anchor: 'end',    dx: 8 }
  };

  function mount(el, ctx) {
    ctx = ctx || {};
    var doc = el.ownerDocument;
    var win = doc.defaultView;
    var state = { w: 0, mode: '', animated: false, raf: 0, timer: 0, ro: null, onResize: null, dead: false };
    var dot = null;

    if (!el.getAttribute('data-graphic')) el.setAttribute('data-graphic', 'career');

    function S(tag, attrs, parent) {
      var n = doc.createElementNS(SVGNS, tag);
      if (attrs) for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) n.setAttribute(k, attrs[k]);
      if (parent) parent.appendChild(n);
      return n;
    }
    function text(parent, cls, str, ax, ay, anchor) {
      var t = S('text', { 'class': cls, x: ax, y: ay }, parent);
      if (anchor) t.setAttribute('text-anchor', anchor);
      t.textContent = str;
      return t;
    }

    function select(id) { if (typeof ctx.onSelect === 'function') ctx.onSelect(id); }

    function station(parent, s, cx, cy, interchange) {
      var g = S('g', {
        'class': 'gc-st gc-' + s.line + (interchange ? ' gc-interchange' : ''),
        'data-id': s.id, tabindex: '0', role: 'button', 'aria-label': ariaLabel(s)
      }, parent);
      S('circle', { 'class': 'gc-focus', cx: cx, cy: cy, r: interchange ? 16 : 13 }, g);
      S('circle', { 'class': 'gc-hit', cx: cx, cy: cy, r: 16 }, g);
      S('circle', { 'class': 'gc-mark', cx: cx, cy: cy, r: interchange ? 9 : 6.5 }, g);
      g.addEventListener('click', function () { select(s.id); });
      g.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); select(s.id); }
      });
      return g;
    }

    function nowTag(parent, cx, cy, anchor) {
      var g = S('g', { 'class': 'gc-now', 'aria-hidden': 'true' }, parent);
      var w = 38, h = 18;
      var rx = anchor === 'start' ? cx : cx - w / 2;
      S('rect', { x: rx, y: cy - h / 2, width: w, height: h, rx: 9 }, g);
      text(g, 'gc-now-t', 'Now', rx + w / 2, cy + 4, 'middle');
    }

    function renderHorizontal(svg, W) {
      var L = 26, R = 46, EY = 66, DY = 72, WY = EY + DY, AX = WY + 118, H = AX + 34;
      var pw = W - L - R;
      function px(ym) { return L + x(ym, pw); }
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      svg.setAttribute('height', H);

      var grid = S('g', { 'class': 'gc-grid', 'aria-hidden': 'true' }, svg);
      for (var y = 2021; y <= 2026; y++) {
        var gx = px(y + '-01');
        S('line', { 'class': 'gc-gridline', x1: gx, y1: 8, x2: gx, y2: AX }, grid);
        S('line', { 'class': 'gc-tick', x1: gx, y1: AX, x2: gx, y2: AX + 6 }, grid);
        text(grid, 'gc-year', String(y), gx, AX + 22, 'middle');
      }
      S('line', { 'class': 'gc-axis', x1: L, y1: AX, x2: W - R + 12, y2: AX }, grid);

      var xm = px('2024-07'), xn = px(NOW);
      var routeD = 'M' + L + ',' + EY + ' H' + (xm - DY) + ' L' + xm + ',' + WY + ' H' + xn;
      S('path', { 'class': 'gc-line gc-line-edu', d: 'M' + L + ',' + EY + ' H' + (xm - DY) + ' L' + xm + ',' + WY }, svg);
      S('path', { 'class': 'gc-line gc-line-work', d: 'M' + xm + ',' + WY + ' H' + xn }, svg);
      S('path', { 'class': 'gc-route', d: routeD, fill: 'none' }, svg);

      var stg = S('g', { 'class': 'gc-stations' }, svg);
      STATIONS.forEach(function (s) {
        var cx = px(s.start), cy = s.line === 'edu' ? EY : WY;
        var p = PLACE[s.id];
        var g = station(stg, s, cx, cy, s.id === 'r-av');
        var lx = cx + p.dx, ny, dy;
        if (p.side === 'above') { ny = cy - 32; dy = cy - 18; }
        else if (p.side === 'below') { ny = cy + 32; dy = cy + 47; }
        else {
          ny = cy + 82; dy = cy + 97;
          S('line', { 'class': 'gc-leader', x1: cx, y1: cy + 12, x2: cx, y2: ny - 16 }, g);
        }
        var lab = S('g', { 'class': 'gc-label' }, g);
        text(lab, 'gc-name', s.short, lx, ny, p.anchor);
        text(lab, 'gc-dates', span(s), lx, dy, p.anchor);
        if (s.id === 'r-doss') nowTag(g, cx, cy - 34, 'middle');
      });
      return routeD;
    }

    function renderVertical(svg, W) {
      var T = 34, PPM = 9.5, GAP = 40;
      var YEARX = 6, EX = 66, DX = 56, WX = EX + DX;
      var LABEL_E = EX + 22, LABEL_W = WX + 22;
      function py(ym) { return T + idx(ym) * PPM; }
      var H = py(NOW) + 56;
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      svg.setAttribute('height', H);

      var grid = S('g', { 'class': 'gc-grid', 'aria-hidden': 'true' }, svg);
      for (var y = 2021; y <= 2026; y++) {
        var gy = py(y + '-01');
        S('line', { 'class': 'gc-gridline', x1: 38, y1: gy, x2: W - 8, y2: gy }, grid);
        text(grid, 'gc-year', String(y), YEARX, gy + 4, 'start');
      }

      var ym0 = py('2024-07'), yn = py(NOW);
      var routeD = 'M' + EX + ',' + T + ' V' + (ym0 - DX) + ' L' + WX + ',' + ym0 + ' V' + yn;
      S('path', { 'class': 'gc-line gc-line-edu', d: 'M' + EX + ',' + T + ' V' + (ym0 - DX) + ' L' + WX + ',' + ym0 }, svg);
      S('path', { 'class': 'gc-line gc-line-work', d: 'M' + WX + ',' + ym0 + ' V' + yn }, svg);
      S('path', { 'class': 'gc-route', d: routeD, fill: 'none' }, svg);

      var items = STATIONS.map(function (s) {
        return { s: s, cx: s.line === 'edu' ? EX : WX, cy: py(s.start) };
      });
      var prev = -1e9;
      items.forEach(function (it) {
        it.ly = Math.max(it.cy, prev + GAP);
        prev = it.ly;
      });

      var stg = S('g', { 'class': 'gc-stations' }, svg);
      items.forEach(function (it) {
        var s = it.s;
        var g = station(stg, s, it.cx, it.cy, s.id === 'r-av');
        var lx = s.line === 'edu' ? LABEL_E : LABEL_W;
        if (it.ly - it.cy > 3) {
          S('path', { 'class': 'gc-leader', d: 'M' + (it.cx + 9) + ',' + it.cy + ' L' + (lx - 8) + ',' + (it.ly - 4) }, g);
        }
        var lab = S('g', { 'class': 'gc-label' }, g);
        text(lab, 'gc-name', s.short, lx, it.ly + 4, 'start');
        text(lab, 'gc-dates', span(s), lx, it.ly + 19, 'start');
        if (s.id === 'r-doss') nowTag(g, lx, it.ly + 38, 'start');
      });
      return routeD;
    }

    function stopAnim() {
      if (state.raf && win && win.cancelAnimationFrame) win.cancelAnimationFrame(state.raf);
      state.raf = 0;
      if (dot && dot.parentNode) dot.parentNode.removeChild(dot);
      dot = null;
    }

    function animate(svg) {
      if (ctx.reduce || state.animated || !win || !win.requestAnimationFrame) return;
      var route = svg.querySelector('.gc-route');
      if (!route || !route.getTotalLength) return;
      state.animated = true;
      var total = route.getTotalLength();
      dot = S('circle', { 'class': 'gc-dot', r: 6.5, 'aria-hidden': 'true' }, svg);
      var p0 = route.getPointAtLength(0);
      dot.setAttribute('cx', p0.x); dot.setAttribute('cy', p0.y);
      var t0 = null, DUR = 2500;
      function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
      function step(ts) {
        if (state.dead || !dot) return;
        if (t0 === null) t0 = ts;
        var t = Math.min(1, (ts - t0) / DUR);
        var p = route.getPointAtLength(total * ease(t));
        dot.setAttribute('cx', p.x); dot.setAttribute('cy', p.y);
        if (t < 1) state.raf = win.requestAnimationFrame(step);
        else { state.raf = 0; stopAnim(); }
      }
      state.raf = win.requestAnimationFrame(step);
    }

    function legend() {
      var ul = doc.createElement('ul');
      ul.className = 'gc-legend';
      [['edu', 'Education and research'], ['work', 'Work'], ['int', 'Interchange: graduation, Jul 2024']].forEach(function (r) {
        var li = doc.createElement('li');
        var sw = doc.createElement('span');
        sw.className = 'gc-sw gc-sw-' + r[0];
        sw.setAttribute('aria-hidden', 'true');
        li.appendChild(sw);
        li.appendChild(doc.createTextNode(r[1]));
        ul.appendChild(li);
      });
      return ul;
    }

    function render() {
      var w = Math.round(el.clientWidth) || 0;
      if (!w) w = 700;
      var mode = w < 600 ? 'v' : 'h';
      stopAnim();
      el.textContent = '';
      var svg = S('svg', {
        'class': 'gc-svg', width: '100%', role: 'group', 'aria-label': 'Career route',
        preserveAspectRatio: 'xMidYMid meet'
      });
      if (mode === 'h') renderHorizontal(svg, w); else renderVertical(svg, w);
      el.appendChild(svg);
      el.appendChild(legend());
      state.w = w; state.mode = mode;
      animate(svg);
    }

    function onResize() {
      if (state.timer) win.clearTimeout(state.timer);
      state.timer = win.setTimeout(function () {
        state.timer = 0;
        if (state.dead) return;
        var w = Math.round(el.clientWidth) || 0;
        if (w && w !== state.w) render();
      }, 150);
    }

    render();
    if (win) {
      if (typeof win.ResizeObserver === 'function') {
        state.ro = new win.ResizeObserver(onResize);
        state.ro.observe(el);
      } else {
        win.addEventListener('resize', onResize);
        state.onResize = onResize;
      }
    }

    return {
      update: function () { if (!state.dead) render(); },
      destroy: function () {
        state.dead = true;
        stopAnim();
        if (state.timer && win) win.clearTimeout(state.timer);
        if (state.ro) state.ro.disconnect();
        if (state.onResize && win) win.removeEventListener('resize', state.onResize);
        el.textContent = '';
      }
    };
  }

  return { STATIONS: STATIONS, x: x, mount: mount };
});
