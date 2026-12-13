(function (root, factory) {
  var m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else { root.KVCG = root.KVCG || {}; root.KVCG.datacentre = m; }
})(typeof self !== 'undefined' ? self : this, function () {
  var uid = 0;

  function clamp(v) {
    v = Number(v);
    if (!isFinite(v)) v = 0;
    return Math.min(14, Math.max(2, 2 + v * 24));
  }

  function widths(o) {
    o = o || {};
    return { cooling: clamp(o.cooling), elec: clamp(o.elec), other: clamp(o.other) };
  }

  function kw(v) {
    var n = Math.round((Number(v) || 0) * 1000);
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function pipe(cls, key, color, w, d) {
    return '<path class="dc-pipe ' + cls + '" data-key="' + key + '" d="' + d + '" style="stroke:var(--' + color + ')" stroke-width="' + w + '"/>' +
      '<path class="dc-flow" d="' + d + '"/>';
  }
  function fixedPipe(color, w, d) {
    return '<path class="dc-pipe" d="' + d + '" style="stroke:var(--' + color + ')" stroke-width="' + w + '"/><path class="dc-flow" d="' + d + '"/>';
  }
  function head(x, y, dir, color) {
    /* arrow head with its tip at (x,y); dir: r, l, u, d */
    var k = 7, d;
    if (dir === 'r') d = 'M' + (x - k) + ' ' + (y - k) + ' L' + x + ' ' + y + ' L' + (x - k) + ' ' + (y + k);
    else if (dir === 'l') d = 'M' + (x + k) + ' ' + (y - k) + ' L' + x + ' ' + y + ' L' + (x + k) + ' ' + (y + k);
    else if (dir === 'u') d = 'M' + (x - k) + ' ' + (y + k) + ' L' + x + ' ' + y + ' L' + (x + k) + ' ' + (y + k);
    else d = 'M' + (x - k) + ' ' + (y - k) + ' L' + x + ' ' + y + ' L' + (x + k) + ' ' + (y - k);
    return '<path class="dc-arrow" d="' + d + '" style="stroke:var(--' + color + ')"/>';
  }
  function r1(v) { return Math.round(v * 10) / 10; }

  /* Wide layout (container >= 600): one left-to-right cutaway. The viewBox width equals the
     drawn width, so labels stay 12.5px on screen at any container width. */
  function build(id, W) {
    var w = widths({ cooling: 0.25, elec: 0.12, other: 0.05 });
    var H = 396, s = '', i;
    function X(f) { return r1(f * W); }
    var yTop = 200, yBot = 320, yMid = 260;
    var hx = X(0.185), hw = X(0.775), hy = 144, hh = 228;
    function tw(n) { return n * 7.8 + 20; } /* label width plus 10px padding each side */
    var ux = 8, uw = Math.max(X(0.12), r1(tw(7)));
    var sx = X(0.215), sw = Math.max(X(0.17), r1(tw(10)));
    var rx0 = X(0.47), rw = Math.max(X(0.19), r1(tw(12)));
    var cx0 = X(0.76), cw = X(0.13), ccx = r1(cx0 + cw / 2);
    var chx = X(0.64), chw = X(0.31), chy = 40, chh = 50;
    var xs = r1(ccx - 16), xr = r1(ccx + 16);
    var swc = r1(sx + sw / 2);

    s += '<svg class="dc-svg dc-wide" viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-labelledby="' + id + '-t ' + id + '-d" xmlns="http://www.w3.org/2000/svg">';
    s += '<title id="' + id + '-t">Data hall power and cooling layout</title>';
    s += '<desc id="' + id + '-d">Illustrative cutaway of a 1 MW data hall, left to right. Utility power flows through switchgear and UPS to the server racks. A CRAH unit beside the racks supplies cold air to them. One rooftop chiller sends chilled water to the CRAH and takes warm return water back, and rejects the heat outdoors. Electrical losses leave the UPS as heat; lighting and other loads branch off the switchgear. Line widths scale with the PUE inputs.</desc>';

    /* hall outline */
    s += '<rect class="dc-hall" x="' + hx + '" y="' + hy + '" width="' + hw + '" height="' + hh + '" rx="6"/>';

    /* utility */
    s += '<rect class="dc-box" x="' + ux + '" y="' + (yMid - 30) + '" width="' + uw + '" height="60" rx="4"/>';
    s += '<text class="dc-label" x="' + r1(ux + uw / 2) + '" y="' + (yMid - 2) + '" text-anchor="middle">Utility</text><text class="dc-label" x="' + r1(ux + uw / 2) + '" y="' + (yMid + 14) + '" text-anchor="middle">feed</text>';

    /* switchgear + UPS */
    s += '<rect class="dc-box" x="' + sx + '" y="' + yTop + '" width="' + sw + '" height="' + (yBot - yTop) + '" rx="4"/>';
    s += '<text class="dc-label" x="' + swc + '" y="' + (yMid - 2) + '" text-anchor="middle">Switchgear</text><text class="dc-label" x="' + swc + '" y="' + (yMid + 14) + '" text-anchor="middle">and UPS</text>';

    /* racks */
    var rk = (rw - 16) / 3;
    for (i = 0; i < 3; i++) {
      var rxx = r1(rx0 + i * (rk + 8));
      s += '<rect class="dc-box" x="' + rxx + '" y="' + yTop + '" width="' + r1(rk) + '" height="96" rx="3"/>';
      s += '<path class="dc-slot" d="M' + r1(rxx + 6) + ' 220 H' + r1(rxx + rk - 6) + ' M' + r1(rxx + 6) + ' 240 H' + r1(rxx + rk - 6) + ' M' + r1(rxx + 6) + ' 260 H' + r1(rxx + rk - 6) + ' M' + r1(rxx + 6) + ' 280 H' + r1(rxx + rk - 6) + '"/>';
    }
    s += '<text class="dc-label" x="' + r1(rx0 + rw / 2) + '" y="' + (yBot - 4) + '" text-anchor="middle">Server racks</text>';

    /* CRAH */
    s += '<rect class="dc-box" x="' + cx0 + '" y="' + yTop + '" width="' + cw + '" height="' + (yBot - yTop) + '" rx="4"/>';
    s += '<text class="dc-label" x="' + ccx + '" y="' + (yMid - 2) + '" text-anchor="middle">CRAH</text><text class="dc-label" x="' + ccx + '" y="' + (yMid + 14) + '" text-anchor="middle">unit</text>';

    /* power path (amber, fixed) */
    s += fixedPipe('amber', 4, 'M' + (ux + uw) + ' ' + yMid + ' H' + (sx - 6));
    s += head(sx - 2, yMid, 'r', 'amber');
    s += fixedPipe('amber', 4, 'M' + r1(sx + sw) + ' ' + yMid + ' H' + (rx0 - 6));
    s += head(rx0 - 2, yMid, 'r', 'amber');

    /* cold air: CRAH to racks */
    var gx1 = r1(rx0 + rw), gx2 = cx0, gm = r1((gx1 + gx2) / 2);
    s += fixedPipe('teal', 2, 'M' + gx2 + ' ' + yMid + ' H' + (gx1 + 6));
    s += head(gx1 + 2, yMid, 'l', 'teal');
    s += '<text class="dc-label dc-muted" x="' + gm + '" y="' + (yMid - 26) + '" text-anchor="middle">Cold</text><text class="dc-label dc-muted" x="' + gm + '" y="' + (yMid - 10) + '" text-anchor="middle">air</text>';

    /* other loads: switchgear up to a small box */
    var ob = { x: r1(sx), y: 148, w: r1(sw), h: 36 };
    s += '<rect class="dc-box" x="' + ob.x + '" y="' + ob.y + '" width="' + ob.w + '" height="' + ob.h + '" rx="4"/>';
    s += '<text class="dc-label" x="' + r1(ob.x + ob.w / 2) + '" y="' + (ob.y + 15) + '" text-anchor="middle">Lighting</text><text class="dc-label" x="' + r1(ob.x + ob.w / 2) + '" y="' + (ob.y + 30) + '" text-anchor="middle">and other</text>';
    s += pipe('dc-other', 'other', 'slate', w.other, 'M' + swc + ' ' + yTop + ' V' + (ob.y + ob.h));
    s += '<text class="dc-label" x="' + r1(ob.x + ob.w + 10) + '" y="' + (ob.y + 22) + '" data-text="other">Other 50 kW</text>';

    /* losses: UPS down to a heat mark */
    var my = 346;
    s += pipe('dc-loss', 'loss', 'amber', w.elec, 'M' + swc + ' ' + yBot + ' V' + (my - 8));
    s += '<path class="dc-heat" d="M' + (swc - 9) + ' ' + my + ' q4.5 -7 9 0 t9 0"/>';
    s += '<text class="dc-label" x="' + (swc + 24) + '" y="' + (my + 4) + '" data-text="loss"><tspan>Losses </tspan><tspan>120 kW</tspan></text>';

    /* chiller on the roof */
    s += '<rect class="dc-box" x="' + chx + '" y="' + chy + '" width="' + chw + '" height="' + chh + '" rx="4"/>';
    s += '<text class="dc-label" x="' + r1(chx + chw / 2) + '" y="' + (chy + 30) + '" text-anchor="middle">Rooftop chiller</text>';
    for (i = 0; i < 3; i++) {
      var hxx = r1(chx + chw * (0.2 + i * 0.3));
      s += fixedPipe('coral', 2, 'M' + hxx + ' ' + chy + ' V14');
      s += head(hxx, 10, 'u', 'coral');
    }
    s += '<text class="dc-label dc-muted" x="' + (chx - 12) + '" y="26" text-anchor="end">Heat rejected</text>';

    /* chilled water supply (down) and warm return (up) */
    s += pipe('dc-cool', 'cooling', 'teal', w.cooling, 'M' + xs + ' ' + (chy + chh) + ' V' + (yTop - 8));
    s += head(xs, yTop - 2, 'd', 'teal');
    s += pipe('dc-cool', 'ret', 'coral', w.cooling, 'M' + xr + ' ' + yTop + ' V' + (chy + chh + 8));
    s += head(xr, chy + chh + 2, 'u', 'coral');
    s += '<text class="dc-label" x="' + (xs - 14) + '" y="112" text-anchor="end" data-text="cooling">Cooling 250 kW</text>';
    s += '<text class="dc-label dc-muted" x="' + (xs - 14) + '" y="130" text-anchor="end">Chilled water</text>';
    s += '<text class="dc-label dc-muted" x="' + (xr + 18) + '" y="112">Warm</text><text class="dc-label dc-muted" x="' + (xr + 18) + '" y="130">return</text>';

    s += '<text class="dc-label dc-muted" x="12" y="' + (H - 6) + '">Illustrative layout, 1 MW IT load</text>';
    s += '</svg>';
    return s;
  }

  /* Narrow layout (container < WIDE): one vertical schematic, top to bottom:
     chiller (heat out), CRAH, racks, switchgear/UPS, utility. viewBox width equals the
     container width, so 12.5px text is 12.5px on screen. */
  function buildStacked(id, W) {
    var w = widths({ cooling: 0.25, elec: 0.12, other: 0.05 });
    var H = 610, s = '', i, pad = 12;
    var bw = Math.round(W * 0.52), bx = pad, cx = r1(bx + bw / 2), rx = bx + bw;
    var tx = rx + 14;
    var xs = r1(cx - 16), xr = r1(cx + 16);
    var chY = 42, chH = 44, craY = 196, craH = 56, rkY = 304, rkH = 72, swY = 416, swH = 90, utY = 540, utH = 44;
    function label(txt, x, y, cls, anchor) {
      return '<text class="dc-label' + (cls ? ' ' + cls : '') + '" x="' + x + '" y="' + y + '"' + (anchor ? ' text-anchor="' + anchor + '"' : '') + '>' + txt + '</text>';
    }
    function box(y, h, l1, l2) {
      var r = '<rect class="dc-box" x="' + bx + '" y="' + y + '" width="' + bw + '" height="' + h + '" rx="4"/>';
      if (l2) r += label(l1, cx, y + h / 2 - 3, '', 'middle') + label(l2, cx, y + h / 2 + 13, '', 'middle');
      else r += label(l1, cx, y + h / 2 + 4, '', 'middle');
      return r;
    }
    s += '<svg class="dc-svg dc-stacked" style="--dc-fs:12.5px" viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-labelledby="' + id + '-t ' + id + '-d" xmlns="http://www.w3.org/2000/svg">';
    s += '<title id="' + id + '-t">Data hall power and cooling layout</title>';
    s += '<desc id="' + id + '-d">Illustrative vertical cutaway of a 1 MW data hall, top to bottom. One rooftop chiller rejects heat outdoors and sends chilled water to the CRAH unit, taking warm return water back. The CRAH supplies cold air to the server racks. Utility power flows up through switchgear and UPS to the racks. Electrical losses leave the UPS as heat; lighting and other loads branch off the switchgear. Line widths scale with the PUE inputs.</desc>';

    /* hall outline around CRAH, racks, switchgear */
    s += '<rect class="dc-hall" x="6" y="172" width="' + (W - 12) + '" height="352" rx="6"/>';

    /* chiller and heat out */
    for (i = 0; i < 3; i++) {
      var hx = r1(bx + bw * (0.2 + i * 0.3));
      s += fixedPipe('coral', 2, 'M' + hx + ' ' + chY + ' V16');
      s += head(hx, 12, 'u', 'coral');
    }
    s += label('Heat rejected', tx, 28, 'dc-muted');
    s += box(chY, chH, 'Rooftop chiller');

    /* chilled water supply (down) and warm return (up) */
    s += pipe('dc-cool', 'cooling', 'teal', w.cooling, 'M' + xs + ' ' + (chY + chH) + ' V' + (craY - 8));
    s += head(xs, craY - 2, 'd', 'teal');
    s += pipe('dc-cool', 'ret', 'coral', w.cooling, 'M' + xr + ' ' + craY + ' V' + (chY + chH + 8));
    s += head(xr, chY + chH + 2, 'u', 'coral');
    s += label('Cooling 250 kW', tx, 110, '', '').replace('<text ', '<text data-text="cooling" ');
    s += label('Chilled water', tx, 128, 'dc-muted');
    s += label('Warm return', tx, 146, 'dc-muted');

    /* CRAH */
    s += box(craY, craH, 'CRAH', 'unit');

    /* cold air */
    s += fixedPipe('teal', 2, 'M' + cx + ' ' + (craY + craH) + ' V' + (rkY - 6));
    s += head(cx, rkY - 2, 'd', 'teal');
    s += label('Cold air', tx, 284, 'dc-muted');

    /* racks */
    s += '<rect class="dc-box" x="' + bx + '" y="' + rkY + '" width="' + bw + '" height="' + rkH + '" rx="4"/>';
    var rk = (bw - 32) / 3;
    for (i = 0; i < 3; i++) {
      var rxx = r1(bx + 8 + i * (rk + 8));
      s += '<rect class="dc-box" x="' + rxx + '" y="' + (rkY + 8) + '" width="' + r1(rk) + '" height="30" rx="3"/>';
    }
    s += label('Server racks', cx, rkY + rkH - 10, '', 'middle');

    /* power up into the racks */
    s += fixedPipe('amber', 4, 'M' + cx + ' ' + swY + ' V' + (rkY + rkH + 8));
    s += head(cx, rkY + rkH + 2, 'u', 'amber');

    /* switchgear + UPS */
    s += box(swY, swH, 'Switchgear', 'and UPS');

    /* other loads: stub right to a small box */
    var ox = rx + 24, ow = W - pad - ox, oy = swY + 4;
    s += pipe('dc-other', 'other', 'slate', w.other, 'M' + rx + ' ' + (oy + 16) + ' H' + ox);
    s += '<rect class="dc-box" x="' + ox + '" y="' + oy + '" width="' + ow + '" height="34" rx="4"/>';
    s += label('Lighting', r1(ox + ow / 2), oy + 14, '', 'middle') + label('and other', r1(ox + ow / 2), oy + 29, '', 'middle');
    s += label('Other 50 kW', tx, oy + 52, '').replace('<text ', '<text data-text="other" ');

    /* losses: stub right to a heat mark */
    var ly = swY + 72;
    s += pipe('dc-loss', 'loss', 'amber', w.elec, 'M' + rx + ' ' + ly + ' H' + (ox + 4));
    s += '<path class="dc-heat" d="M' + (ox + 12) + ' ' + ly + ' q4.5 -7 9 0 t9 0"/>';
    s += '<text class="dc-label" x="' + tx + '" y="' + (ly + 24) + '" data-text="loss"><tspan>Losses </tspan><tspan>120 kW</tspan></text>';

    /* utility */
    s += fixedPipe('amber', 4, 'M' + cx + ' ' + utY + ' V' + (swY + swH + 8));
    s += head(cx, swY + swH + 2, 'u', 'amber');
    s += box(utY, utH, 'Utility feed');
    s += label('Illustrative, 1 MW IT load', pad, H - 10, 'dc-muted');
    s += '</svg>';
    return s;
  }

  var WIDE = 460;
  function cw(el) {
    var n = el.clientWidth, cs;
    try { cs = getComputedStyle(el); n -= (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0); } catch (e) {}
    return n;
  }


  function mount(el, ctx) {
    ctx = ctx || {};
    var id = 'dc' + (++uid);
    var svg, coolEls, lossEl, otherEl, tCool, tOther, tLoss;
    var last = { cooling: 0.25, elec: 0.12, other: 0.05 };
    var curW = 0, curMode = '', timer = 0, ro = null, onWin = null;

    function measure() { return Math.round(cw(el)) || 1000; }

    function render() {
      var W = measure();
      var wide = W >= WIDE;
      var shown = Math.min(W, 1100);
      curW = W;
      curMode = wide ? 'wide' : 'stacked';
      /* wide drawing is 1000 units; make labels 12.5px on screen whatever the scale */
      el.innerHTML = wide ? build(id, Math.max(WIDE, shown)) : buildStacked(id, Math.max(260, W));
      svg = el.querySelector('svg');
      if (wide) svg.style.maxWidth = shown + 'px';
            if (!ctx.reduce) svg.setAttribute('class', svg.getAttribute('class') + ' is-animated');
      coolEls = svg.querySelectorAll('.dc-cool');
      lossEl = svg.querySelector('.dc-loss');
      otherEl = svg.querySelector('.dc-other');
      tCool = svg.querySelector('[data-text="cooling"]');
      tOther = svg.querySelector('[data-text="other"]');
      tLoss = svg.querySelector('[data-text="loss"]');
      update(last);
    }

    function setW(node, w) {
      node.setAttribute('stroke-width', w);
      var f = node.nextElementSibling;
      if (f) f.setAttribute('stroke-width', Math.max(1.5, w * 0.4));
    }

    function update(o) {
      o = o || {};
      last = o;
      var w = widths(o);
      var i;
      for (i = 0; i < coolEls.length; i++) setW(coolEls[i], w.cooling);
      setW(lossEl, w.elec);
      setW(otherEl, w.other);
      tCool.textContent = 'Cooling ' + kw(o.cooling) + ' kW';
      tOther.textContent = 'Other ' + kw(o.other) + ' kW';
      tLoss.firstChild.textContent = 'Losses ';
      tLoss.lastChild.textContent = kw(o.elec) + ' kW';
    }

    function check() {
      timer = 0;
      var W = measure();
      var mode = W >= WIDE ? 'wide' : 'stacked';
      if (mode !== curMode || Math.abs(W - curW) >= 8) render();
    }
    function onResize() {
      if (ctx.reduce) { check(); return; }
      if (timer) clearTimeout(timer);
      timer = setTimeout(check, 120);
    }

    render();
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(onResize);
      ro.observe(el);
    } else if (typeof window !== 'undefined' && window.addEventListener) {
      onWin = onResize;
      window.addEventListener('resize', onWin);
    }

    return {
      update: update,
      destroy: function () {
        if (timer) { clearTimeout(timer); timer = 0; }
        if (ro) { ro.disconnect(); ro = null; }
        if (onWin) { window.removeEventListener('resize', onWin); onWin = null; }
        el.innerHTML = '';
      }
    };
  }

  return { widths: widths, mount: mount };
});
