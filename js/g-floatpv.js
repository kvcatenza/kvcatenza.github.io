(function (root, factory) {
  var m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else { root.KVCG = root.KVCG || {}; root.KVCG.floatpv = m; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  // Usable water span, in viewBox units of a 1000-wide scene.
  var WATER = { x0: 190, x1: 590 };
  var MAX_ROWS = 8;
  var H = 420, WATER_Y = 250, LAND_Y = 238, BED_Y = 368;

  function cw0(el) {
    var n = el.clientWidth, cs;
    try { cs = getComputedStyle(el); n -= (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0); } catch (e) {}
    return n;
  }

  function clampRows(n) {
    n = Math.round(Number(n));
    if (!isFinite(n)) n = 1;
    return Math.max(1, Math.min(MAX_ROWS, n));
  }

  // x of panel row i (0-based) of `rows`, spread evenly over the water span, scaled to width.
  function rowX(i, rows, width) {
    var s = (width == null ? 1000 : width) / 1000;
    var n = clampRows(rows);
    return s * (WATER.x0 + (WATER.x1 - WATER.x0) * (i + 0.5) / n);
  }

  function mount(el, ctx) {
    ctx = ctx || {};
    var reduce = !!ctx.reduce;
    var doc = el.ownerDocument;
    var state = { rows: 4 };
    var svg = null, W = 0, refs = null;
    var timer = null, ro = null, onWin = null;

    function S(tag, attrs, parent) {
      var n = doc.createElementNS(NS, tag);
      if (attrs) for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) n.setAttribute(k, attrs[k]);
      if (parent) parent.appendChild(n);
      return n;
    }
    function r1(v) { return Math.round(v * 10) / 10; }

    function build() {
      var cw = cw0(el);
      W = Math.round(Math.max(240, Math.min(1000, cw > 0 ? cw : 1000)));
      var s = W / 1000, narrow = W < 600;
      function X(u) { return u * s; }
      el.textContent = '';
      svg = S('svg', {
        viewBox: '0 0 ' + W + ' ' + H, width: '100%', role: 'img',
        preserveAspectRatio: 'xMidYMid meet', 'class': 'fpv' + (reduce ? ' fpv-noanim' : ' fpv-anim')
      });
      var t = S('title', { id: 'fpv-t' }, svg);
      t.textContent = 'Schematic cross-section of a floating solar array on a lake';
      var d = S('desc', { id: 'fpv-d' }, svg);
      d.textContent = 'Side view of rows of tilted PV modules on HDPE floats on a lake, moored to anchors on the lake bed. A floating cable runs to an inverter and a substation on the shore. The sun at the upper left sends light onto the modules.';
      svg.setAttribute('aria-labelledby', 'fpv-t fpv-d');

      var shoreStart = X(700), shoreW = W - shoreStart;
      var bl = X(30);
      var aL = X(140), aR = X(650);

      // Water, then ground over it.
      S('rect', { 'class': 'fpv-water', x: 0, y: WATER_Y, width: r1(shoreStart), height: H - WATER_Y }, svg);
      var ground = 'M0 ' + (LAND_Y + 2) + ' L' + r1(bl) + ' ' + WATER_Y +
        ' C' + r1(bl + X(25)) + ' 330 ' + r1(bl + X(55)) + ' ' + BED_Y + ' ' + r1(X(125)) + ' ' + BED_Y +
        ' L' + r1(X(665)) + ' ' + BED_Y +
        ' C' + r1(X(690)) + ' ' + BED_Y + ' ' + r1(X(698)) + ' 300 ' + r1(shoreStart) + ' ' + LAND_Y +
        ' L' + W + ' ' + LAND_Y + ' L' + W + ' ' + H + ' L0 ' + H + ' Z';
      S('path', { 'class': 'fpv-ground', d: ground }, svg);
      S('path', { 'class': 'fpv-surface', d: 'M' + r1(bl) + ' ' + WATER_Y + ' L' + r1(shoreStart - 2) + ' ' + WATER_Y }, svg);

      // Gentle wave ticks.
      var ticks = [[75, 272], [330, 288], [470, 276], [610, 292], [250, 300]];
      for (var ti = 0; ti < ticks.length; ti++) {
        var tx = X(ticks[ti][0]);
        if (tx < bl + 10 || tx > aR - 10) continue;
        S('path', { 'class': 'fpv-wave', d: 'M' + r1(tx) + ' ' + ticks[ti][1] + ' q6 -4 12 0 t12 0' }, svg);
      }

      // Sun and light.
      var sunX = Math.max(34, X(95)), sunY = 62, sunR = narrow ? 13 : 16;
      var rays = S('g', { 'class': 'fpv-rays' }, svg);
      var targets = [220, 320, 430, 545];
      for (var ri = 0; ri < targets.length; ri++) {
        var tx2 = X(targets[ri]), ty2 = 208;
        var dx = tx2 - sunX, dy = ty2 - sunY, len = Math.sqrt(dx * dx + dy * dy);
        var sx0 = sunX + dx / len * (sunR + 10), sy0 = sunY + dy / len * (sunR + 10);
        S('path', { 'class': 'fpv-ray', d: 'M' + r1(sx0) + ' ' + r1(sy0) + ' L' + r1(tx2) + ' ' + ty2 }, rays);
      }
      var sun = S('g', { 'class': 'fpv-sun' }, svg);
      for (var a = 0; a < 8; a++) {
        var ang = a * Math.PI / 4, c = Math.cos(ang), sn = Math.sin(ang);
        S('line', { 'class': 'fpv-sun-tick', x1: r1(sunX + c * (sunR + 4)), y1: r1(sunY + sn * (sunR + 4)),
          x2: r1(sunX + c * (sunR + 8)), y2: r1(sunY + sn * (sunR + 8)) }, sun);
      }
      S('circle', { 'class': 'fpv-sun-disc', cx: r1(sunX), cy: sunY, r: sunR }, sun);

      // Lake-bed anchors.
      function anchor(ax) {
        S('rect', { 'class': 'fpv-anchor', x: r1(ax - 9), y: BED_Y - 10, width: 18, height: 10, rx: 2 }, svg);
      }
      anchor(aL); anchor(aR);

      // Dynamic parts (moorings, cable) drawn before rows so floats sit on top.
      var moorL = S('line', { 'class': 'fpv-moor' }, svg);
      var moorR = S('line', { 'class': 'fpv-moor' }, svg);
      var cable = S('path', { 'class': 'fpv-cable' }, svg);

      // Shore plant.
      var invW = narrow ? 34 : 54, invH = 34;
      var invX = shoreStart + shoreW * 0.1, invTop = LAND_Y - invH;
      var inv = S('g', { 'class': 'fpv-plant' }, svg);
      S('rect', { 'class': 'fpv-box', x: r1(invX), y: invTop, width: invW, height: invH, rx: 3 }, inv);
      var cx0 = invX + invW / 2, cy0 = invTop + invH / 2;
      S('path', { 'class': 'fpv-glyph', d: 'M' + r1(cx0 - invW * 0.28) + ' ' + r1(cy0) + ' q' + r1(invW * 0.14) + ' -9 ' + r1(invW * 0.28) + ' 0 t' + r1(invW * 0.28) + ' 0' }, inv);
      var subX = shoreStart + shoreW * 0.5, subW = shoreW * 0.44, postH = 48;
      var sub = S('g', { 'class': 'fpv-plant' }, svg);
      var p1 = subX + 4, p2 = subX + subW - 4, topY = LAND_Y - postH;
      S('line', { 'class': 'fpv-steel', x1: r1(p1), y1: LAND_Y, x2: r1(p1), y2: topY }, sub);
      S('line', { 'class': 'fpv-steel', x1: r1(p2), y1: LAND_Y, x2: r1(p2), y2: topY }, sub);
      S('line', { 'class': 'fpv-steel', x1: r1(p1), y1: topY, x2: r1(p2), y2: topY }, sub);
      var trW = Math.max(18, subW * 0.4), trX = subX + (subW - trW) / 2;
      S('rect', { 'class': 'fpv-box', x: r1(trX), y: LAND_Y - 22, width: r1(trW), height: 22, rx: 2 }, sub);
      S('line', { 'class': 'fpv-steel', x1: r1(trX + trW * 0.3), y1: topY, x2: r1(trX + trW * 0.3), y2: LAND_Y - 22 }, sub);
      S('line', { 'class': 'fpv-steel', x1: r1(trX + trW * 0.7), y1: topY, x2: r1(trX + trW * 0.7), y2: LAND_Y - 22 }, sub);
      // Inverter to transformer, and line out.
      S('path', { 'class': 'fpv-cable', d: 'M' + r1(invX + invW) + ' ' + (LAND_Y - 12) + ' L' + r1(trX) + ' ' + (LAND_Y - 12) }, svg);
      S('path', { 'class': 'fpv-ac', d: 'M' + r1(p2) + ' ' + topY + ' Q' + r1((p2 + W) / 2) + ' ' + (topY + 10) + ' ' + W + ' ' + (topY - 4) }, svg);

      // Rows.
      var slot8 = X(WATER.x1 - WATER.x0) / MAX_ROWS;
      var pw = Math.max(16, slot8 * 0.72), fw = pw + 4, rise = pw * 0.22;
      var rowsG = S('g', { 'class': 'fpv-rows' }, svg);
      var rowEls = [];
      for (var i = 0; i < MAX_ROWS; i++) {
        var g = S('g', { 'class': 'fpv-row' }, rowsG);
        g.style.opacity = '0';
        g.style.transform = 'translate(' + r1(rowX(i, MAX_ROWS, W)) + 'px,' + WATER_Y + 'px)';
        var hw = pw / 2, base = -14;
        S('line', { 'class': 'fpv-leg', x1: r1(-pw * 0.3), y1: -5, x2: r1(-pw * 0.3), y2: r1(base - rise * 0.2) }, g);
        S('line', { 'class': 'fpv-leg', x1: r1(pw * 0.3), y1: -5, x2: r1(pw * 0.3), y2: r1(base - rise * 0.8) }, g);
        S('rect', { 'class': 'fpv-float', x: r1(-fw / 2), y: -5, width: r1(fw), height: 10, rx: 3 }, g);
        S('polygon', { 'class': 'fpv-module', points: r1(-hw) + ',' + base + ' ' + r1(hw) + ',' + r1(base - rise) + ' ' + r1(hw) + ',' + r1(base - rise - 4) + ' ' + r1(-hw) + ',' + (base - 4) }, g);
        rowEls.push({ g: g, shown: false, x: rowX(i, MAX_ROWS, W) });
      }

      // Labels.
      var labels = S('g', { 'class': 'fpv-labels' }, svg);
      function text(str, x, y, anchor, cls) {
        var n = S('text', { 'class': 'fpv-label' + (cls ? ' ' + cls : ''), x: r1(x), y: r1(y), 'text-anchor': anchor || 'middle' }, labels);
        n.textContent = str;
        return n;
      }
      function leader(x1, y1, x2, y2) {
        var l = S('line', { 'class': 'fpv-leader', x1: r1(x1), y1: r1(y1), x2: r1(x2), y2: r1(y2) }, labels);
        S('circle', { 'class': 'fpv-dot', cx: r1(x2), cy: r1(y2), r: 2 }, labels);
        return l;
      }
      var cx = X((WATER.x0 + WATER.x1) / 2);
      text('PV modules', cx, 150, 'middle');
      var pvLead = leader(cx, 156, cx, 214);
      text('HDPE floats', cx, 308, 'middle');
      var hdLead = leader(cx, 294, cx, 259);
      if (narrow) {
        text('Mooring line', X(650) + 10, 322, 'start');
      } else {
        text('Mooring line', X(140) + 6, 312, 'end');
      }
      if (!narrow) {
        text('Anchor', aL, 402, 'middle');
        leader(aL, 388, aL, BED_Y + 3);
        text('Floating cable', X(640), 206, 'middle');
        leader(X(640), 212, X(640), 253);
        text('Inverter', cx0, invTop - 22, 'middle');
        leader(cx0, invTop - 16, cx0, invTop - 2);
      }
      var subCx = subX + subW / 2, subLab = 'Substation';
      var halfT = subLab.length * 3.2;
      var subAnchor = 'middle', subLx = subCx;
      if (subCx + halfT > W - 4) { subAnchor = 'end'; subLx = W - 6; }
      text(subLab, subLx, topY - 24, subAnchor);
      leader(subCx, topY - 18, subCx, topY - 2);
      var note = 'Cooler water keeps modules more efficient';
      if (narrow) {
        text('Cooler water keeps', cx, 336, 'middle', 'fpv-note');
        text('modules more efficient', cx, 351, 'middle', 'fpv-note');
      } else {
        text(note, cx, 340, 'middle', 'fpv-note');
      }
      var cap = text('Schematic', W - 10, H - 10, 'end', 'fpv-cap');
      cap.setAttribute('aria-hidden', 'true');

      el.appendChild(svg);
      refs = { rowEls: rowEls, moorL: moorL, moorR: moorR, cable: cable, pvLead: pvLead, hdLead: hdLead,
        pw: pw, fw: fw, aL: aL, aR: aR, shoreStart: shoreStart, invX: invX, invTop: invTop, cx: cx };
      apply(true);
    }

    function apply(initial) {
      if (!refs) return;
      var n = clampRows(state.rows), i, first = rowX(0, n, W), last = rowX(n - 1, n, W);
      for (i = 0; i < MAX_ROWS; i++) {
        var r = refs.rowEls[i], g = r.g, vis = i < n;
        if (vis) {
          var x = rowX(i, n, W);
          if (!r.shown && !reduce && !initial) {
            g.style.transition = 'none';
            g.style.transform = 'translate(' + r1(x) + 'px,' + (WATER_Y + 8) + 'px)';
            g.style.opacity = '0';
            void g.getBoundingClientRect();
            g.style.transition = '';
          }
          g.style.transform = 'translate(' + r1(x) + 'px,' + WATER_Y + 'px)';
          g.style.opacity = '1';
          r.x = x;
        } else {
          g.style.opacity = '0';
        }
        r.shown = vis;
      }
      refs.moorL.setAttribute('x1', r1(first)); refs.moorL.setAttribute('y1', WATER_Y + 6);
      refs.moorL.setAttribute('x2', r1(refs.aL)); refs.moorL.setAttribute('y2', BED_Y - 10);
      refs.moorR.setAttribute('x1', r1(last)); refs.moorR.setAttribute('y1', WATER_Y + 6);
      refs.moorR.setAttribute('x2', r1(refs.aR)); refs.moorR.setAttribute('y2', BED_Y - 10);
      var xr = last + refs.fw / 2, e = refs.shoreStart - 2, span = e - xr;
      refs.cable.setAttribute('d', 'M' + r1(xr) + ' ' + (WATER_Y + 3) +
        ' C' + r1(xr + span * 0.35) + ' ' + (WATER_Y + 10) + ' ' + r1(xr + span * 0.7) + ' ' + (WATER_Y + 10) + ' ' + r1(e) + ' ' + (WATER_Y + 1) +
        ' L' + r1(refs.shoreStart + 3) + ' ' + (LAND_Y + 1) + ' L' + r1(refs.invX) + ' ' + (LAND_Y - 12));
      var mid = rowX(Math.floor((n - 1) / 2), n, W);
      refs.pvLead.setAttribute('x2', r1(mid));
      refs.pvLead.nextSibling.setAttribute('cx', r1(mid));
      refs.hdLead.setAttribute('x2', r1(mid));
      refs.hdLead.nextSibling.setAttribute('cx', r1(mid));
    }

    function onResize() {
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () {
        timer = null;
        var cw = cw0(el);
        if (cw > 0 && Math.round(Math.max(240, Math.min(1000, cw))) !== W) build();
      }, 120);
    }

    build();
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(onResize);
      ro.observe(el);
    } else if (typeof window !== 'undefined') {
      onWin = onResize;
      window.addEventListener('resize', onWin);
    }

    return {
      update: function (o) {
        if (o && o.rows != null) state.rows = clampRows(o.rows);
        apply(false);
      },
      destroy: function () {
        if (timer) { clearTimeout(timer); timer = null; }
        if (ro) { ro.disconnect(); ro = null; }
        if (onWin) { window.removeEventListener('resize', onWin); onWin = null; }
        el.textContent = '';
        svg = null; refs = null;
      }
    };
  }

  return { WATER: WATER, rowX: rowX, mount: mount };
});
