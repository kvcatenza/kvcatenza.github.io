(function (root, factory) {
  var m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else { root.KVCG = root.KVCG || {}; root.KVCG.erpflow = m; }
})(typeof self !== 'undefined' ? self : this, function () {
  var NODES = ['sources', 'cleanse', 'procurement', 'inventory', 'fulfilment', 'finance', 'integrations', 'reporting'];
  var HIGHLIGHT = [
    ['sources'],
    ['procurement', 'inventory', 'fulfilment', 'finance'],
    ['procurement', 'inventory', 'fulfilment', 'finance'],
    ['cleanse', 'integrations'],
    ['procurement', 'inventory', 'fulfilment', 'finance', 'reporting'],
    NODES.slice(),
    ['reporting', 'integrations']
  ];
  var PHASES = ['Discovery', 'Process design', 'Configuration', 'Data and integration', 'Testing (UAT)', 'Go-live', 'Hypercare'];
  var LABEL = {
    sources: 'Sources', cleanse: 'Cleanse, map, validate', procurement: 'Procurement', inventory: 'Inventory',
    fulfilment: 'Fulfilment', finance: 'Finance', integrations: 'Integrations (APIs)', reporting: 'Reporting'
  };
  var TITLE = {
    sources: ['Sources'], cleanse: ['Cleanse, map,', 'validate'], procurement: ['Procurement'], inventory: ['Inventory'],
    fulfilment: ['Fulfilment'], finance: ['Finance'], integrations: ['Integrations', '(APIs)'], reporting: ['Reporting']
  };
  var SUB = { sources: ['Spreadsheets', 'Legacy systems'] };
  var MODS = ['procurement', 'inventory', 'fulfilment', 'finance'];
  var NS = 'http://www.w3.org/2000/svg';
  var BREAK = 720; // below this container width the diagram runs top to bottom
  var uid = 0;

  function layout(W) {
    var horiz = W >= BREAK, n = {}, g, links = [], H;
    var T = 18, S = 16;
    function nodeH(id) { return 24 + TITLE[id].length * T + (SUB[id] ? SUB[id].length * S : 0); }
    if (horiz) {
      var pad = 8, gap = 40, cw = Math.floor((W - pad * 2 - gap * 4) / 5), mh = 56, mg = 14;
      var gh = 34 + MODS.length * mh + (MODS.length - 1) * mg + 14;
      H = gh + 16;
      var cy = 8 + gh / 2, x = pad;
      n.sources = { x: x, y: cy - nodeH('sources') / 2, w: cw, h: nodeH('sources') };
      x += cw + gap;
      n.cleanse = { x: x, y: cy - nodeH('cleanse') / 2, w: cw, h: nodeH('cleanse') };
      x += cw + gap;
      g = { x: x, y: 8, w: cw, h: gh };
      MODS.forEach(function (id, k) { n[id] = { x: x + 10, y: 8 + 34 + k * (mh + mg), w: cw - 20, h: mh }; });
      x += cw + gap;
      n.integrations = { x: x, y: cy - nodeH('integrations') / 2, w: cw, h: nodeH('integrations') };
      x += cw + gap;
      n.reporting = { x: x, y: cy - nodeH('reporting') / 2, w: cw, h: nodeH('reporting') };
    } else {
      var w = Math.min(W - 24, 360), x0 = (W - w) / 2, vg = 38, y = 8, mw = (w - 30) / 2, mhv = 50;
      n.sources = { x: x0, y: y, w: w, h: nodeH('sources') };
      y += n.sources.h + vg;
      n.cleanse = { x: x0, y: y, w: w, h: 44 };
      y += 44 + vg;
      var gh2 = 34 + mhv * 2 + 10 + 12;
      g = { x: x0, y: y, w: w, h: gh2 };
      MODS.forEach(function (id, k) {
        n[id] = { x: x0 + 10 + (k % 2) * (mw + 10), y: y + 34 + Math.floor(k / 2) * (mhv + 10), w: mw, h: mhv };
      });
      y += gh2 + vg;
      n.integrations = { x: x0, y: y, w: w, h: 44 };
      y += 44 + vg;
      n.reporting = { x: x0, y: y, w: w, h: 44 };
      y += 44 + 8;
      H = y;
    }
    function link(a, b) {
      var A = n[a], B = n[b], d, x1, y1, x2, y2, m;
      if (horiz) {
        x1 = A.x + A.w; y1 = A.y + A.h / 2; x2 = B.x; y2 = B.y + B.h / 2; m = (x1 + x2) / 2;
        d = 'M' + x1 + ' ' + y1 + 'C' + m + ' ' + y1 + ' ' + m + ' ' + y2 + ' ' + (x2 - 2) + ' ' + y2;
      } else {
        x1 = A.x + A.w / 2; y1 = A.y + A.h; x2 = B.x + B.w / 2; y2 = B.y; m = (y1 + y2) / 2;
        d = 'M' + x1 + ' ' + y1 + 'C' + x1 + ' ' + m + ' ' + x2 + ' ' + m + ' ' + x2 + ' ' + (y2 - 2);
      }
      links.push({ a: a, b: b, d: d });
    }
    link('sources', 'cleanse');
    // stacked layout: only the near row is wired, so no connector crosses a module box
    MODS.forEach(function (id, k) { if (horiz || k < 2) link('cleanse', id); });
    MODS.forEach(function (id, k) { if (horiz || k >= 2) link(id, 'integrations'); });
    link('integrations', 'reporting');
    return { W: W, H: Math.ceil(H), horiz: horiz, n: n, g: g, links: links };
  }

  function cw(el) {
    var n = el.clientWidth, cs;
    try { cs = getComputedStyle(el); n -= (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0); } catch (e) {}
    return n;
  }

  function mk(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag), k;
    for (k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  function mount(el, ctx) {
    ctx = ctx || {};
    var reduce = !!ctx.reduce, phase = 0, id = ++uid, L, svg, descEl, groupEl, nodeEls, linkEls, packets = [],
      raf = 0, visible = true, io = null, ro = null, timer = 0, lastW = 0, t0 = 0, onVis, onResize;

    function lit(i) { return HIGHLIGHT[phase].indexOf(i) !== -1; }

    function describe() {
      var act = HIGHLIGHT[phase].map(function (i) { return LABEL[i]; });
      descEl.textContent = 'Flow diagram of an ERP implementation: sources feed a cleanse, map and validate step, then the ERP modules ' +
        '(Procurement, Inventory, Fulfilment, Finance), then integrations through APIs, then reporting. Active in ' +
        PHASES[phase] + ': ' + act.join(', ') + '.';
    }

    function apply() {
      var any = false;
      nodeEls.forEach(function (o) {
        var on = lit(o.id);
        if (on && MODS.indexOf(o.id) !== -1) any = true;
        o.g.setAttribute('class', 'erp-node' + (on ? ' is-on' : ''));
      });
      groupEl.setAttribute('class', 'erp-group' + (any ? ' is-on' : ''));
      linkEls.forEach(function (o) {
        var on = lit(o.a) && lit(o.b);
        o.p.setAttribute('class', 'erp-link' + (on ? ' is-on' : ''));
        o.p.setAttribute('marker-end', 'url(#erp-ah' + (on ? 'on' : 'off') + '-' + id + ')');
        o.on = on;
      });
      packets.forEach(function (o, k) { o.c.setAttribute('class', 'erp-packet' + (linkEls[k].on ? ' is-on' : '')); });
      describe();
    }

    function render() {
      stop();
      var W = Math.max(280, Math.round(cw(el) || 800));
      lastW = cw(el);
      L = layout(W);
      el.textContent = '';
      svg = mk('svg', {
        viewBox: '0 0 ' + L.W + ' ' + L.H, width: '100%', role: 'img', 'aria-labelledby': 'erp-t-' + id + ' erp-d-' + id,
        'class': 'erp-svg ' + (L.horiz ? 'is-h' : 'is-v'), focusable: 'false'
      }, el);
      svg.style.height = 'auto';
      svg.style.display = 'block';
      var t = mk('title', { id: 'erp-t-' + id }, svg);
      t.textContent = 'ERP implementation data flow';
      descEl = mk('desc', { id: 'erp-d-' + id }, svg);
      var defs = mk('defs', {}, svg);
      ['on', 'off'].forEach(function (s) {
        var mkr = mk('marker', {
          id: 'erp-ah' + s + '-' + id, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 8, markerHeight: 8, orient: 'auto'
        }, defs);
        mk('path', { d: 'M1 1L9 5L1 9z', 'class': 'erp-ah erp-ah-' + s }, mkr);
      });
      groupEl = mk('g', { 'class': 'erp-group' }, svg);
      mk('rect', { x: L.g.x, y: L.g.y, width: L.g.w, height: L.g.h, rx: 12, 'class': 'erp-group-box' }, groupEl);
      var gt = mk('text', { x: L.g.x + 14, y: L.g.y + 22, 'class': 'erp-group-label' }, groupEl);
      gt.textContent = 'ERP';
      linkEls = L.links.map(function (l) {
        return { a: l.a, b: l.b, p: mk('path', { d: l.d, 'class': 'erp-link', fill: 'none' }, svg) };
      });
      nodeEls = NODES.map(function (nid) {
        var b = L.n[nid], g = mk('g', { 'class': 'erp-node', 'data-node': nid }, svg), cx = b.x + b.w / 2;
        mk('rect', { x: b.x, y: b.y, width: b.w, height: b.h, rx: 10, 'class': 'erp-box' }, g);
        var tl = TITLE[nid], sl = SUB[nid] || [], total = tl.length * 18 + sl.length * 16, y = b.y + (b.h - total) / 2, k, tx;
        for (k = 0; k < tl.length; k++) {
          tx = mk('text', { x: cx, y: y + 14 + k * 18, 'text-anchor': 'middle', 'class': 'erp-title' }, g);
          tx.textContent = tl[k];
        }
        y += tl.length * 18;
        for (k = 0; k < sl.length; k++) {
          tx = mk('text', { x: cx, y: y + 12 + k * 16, 'text-anchor': 'middle', 'class': 'erp-sub' }, g);
          tx.textContent = sl[k];
        }
        return { id: nid, g: g };
      });
      packets = [];
      if (!reduce) {
        linkEls.forEach(function (o, k) {
          var c = mk('circle', { r: 3.5, cx: -10, cy: -10, 'class': 'erp-packet' }, svg), len = 0;
          try { len = o.p.getTotalLength(); } catch (e) { len = 0; }
          packets.push({ c: c, p: o.p, len: len, off: (k * 0.37) % 1 });
        });
      }
      apply();
      start();
    }

    function frame(ts) {
      raf = 0;
      if (!visible || reduce) return;
      if (!t0) t0 = ts;
      var base = (ts - t0) / 3200;
      packets.forEach(function (o) {
        var u = (base + o.off) % 1, pt;
        if (!o.len) return;
        try { pt = o.p.getPointAtLength(o.len * u); } catch (e) { return; }
        o.c.setAttribute('cx', pt.x.toFixed(1));
        o.c.setAttribute('cy', pt.y.toFixed(1));
      });
      raf = requestAnimationFrame(frame);
    }
    function start() { if (!reduce && !raf && visible && packets.length) raf = requestAnimationFrame(frame); }
    function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }

    render();

    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(function (es) {
        visible = es[es.length - 1].isIntersecting && !document.hidden;
        if (visible) start(); else stop();
      });
      io.observe(el);
    }
    onVis = function () { visible = !document.hidden; if (visible) start(); else stop(); };
    document.addEventListener('visibilitychange', onVis);

    onResize = function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        var w = cw(el);
        if (w && Math.abs(w - lastW) >= 2) render();
      }, 150);
    };
    if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(onResize); ro.observe(el); }
    else window.addEventListener('resize', onResize);

    return {
      update: function (o) {
        var p = o && typeof o.phase === 'number' ? Math.round(o.phase) : phase;
        if (p < 0 || p >= HIGHLIGHT.length) return;
        phase = p;
        apply();
      },
      destroy: function () {
        stop();
        clearTimeout(timer);
        if (io) io.disconnect();
        if (ro) ro.disconnect(); else window.removeEventListener('resize', onResize);
        document.removeEventListener('visibilitychange', onVis);
        el.textContent = '';
      }
    };
  }

  return { NODES: NODES, HIGHLIGHT: HIGHLIGHT, mount: mount };
});
