/* heroflow: one dense halftone surface that keeps shifting between five states that tell the headline:
   operations (noisy scatter) -> data (clean cells) -> automation (flowing streams) -> AI (pulses between nodes)
   -> better (a rising chart) -> back to operations. The pattern functions are pure and tested under Node;
   they are blended (not point-morphed), so the field reads as one living surface. */
(function (root, factory) {
  var m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else { root.KVCG = root.KVCG || {}; root.KVCG.heroflow = m; }
})(typeof self !== 'undefined' ? self : this, function () {
  var STAGES = ['operations', 'data', 'automation', 'AI', 'better'];
  var DESCRIBE = [
    'operations: scattered, noisy work',
    'data: clean cells and rows',
    'automation: flowing streams',
    'AI: pulses travelling between connected nodes',
    'better: a rising chart with an amber crest'
  ];
  var ARIA = 'A dense field of dots that keeps shifting between five patterns that tell the headline: noisy scattered operations, clean data cells, flowing automation streams, AI pulses between connected nodes, and a rising chart with an amber crest. Activate it to jump to the next pattern.';
  var NP = 5, W = 48, H = 60;
  var NX = [10, 36, 22, 38, 12], NY = [12, 16, 31, 43, 50];
  var EDGES = [[0, 2], [1, 2], [2, 3], [2, 4], [0, 1], [3, 4]];

  /* ---------- pure helpers ---------- */
  function ease(t) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function c01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function hash2(a, b, seed) {
    var h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(seed | 0, 2147483647);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function createGrid(cols, rows, jit) {
    var bw = Math.max(3, Math.round(cols / 6)), bh = Math.max(3, Math.round(rows / 8));
    return { cols: cols, rows: rows, bw: bw, bh: bh, offx: (cols - Math.floor(cols / bw) * bw) >> 1, offy: (rows - Math.floor(rows / bh) * bh) >> 1, jit: jit === undefined ? 1 : jit };
  }

  /* out = [size 0..1, brightness 0..1, amber 0..1, jitterX, jitterY]; (ci, ri) grid cell, n1 n2 per-dot noise. */
  function pattern(k, g, ci, ri, t, n1, n2, out) {
    var X = (ci + 0.5) / g.cols * W, Y = (ri + 0.5) / g.rows * H;
    var s = 0.1, b = 0.25, a = 0, jx = 0, jy = 0, v, d, i, e, ex, ey, dx, dy, tp, l, pulse, core, ring, depth, yc, frac;
    if (k === 0) {
      s = (0.12 + 0.8 * n1 * n1) * (0.75 + 0.25 * Math.sin(t * 0.8 + n2 * 6.283));
      b = 0.2 + 0.7 * ((n1 * 7.3 + n2 * 3.1) % 1);
      a = n1 > 0.992 ? 1 : 0;
      jx = ((n2 - 0.5) * 0.55 + Math.sin(t * 1.7 + n1 * 40) * 0.16) * g.jit;
      jy = ((n1 - 0.5) * 0.55 + Math.cos(t * 1.5 + n2 * 37) * 0.16) * g.jit;
    } else if (k === 1) {
      var cx = ci - g.offx, cy = ri - g.offy, bc = Math.floor(cx / g.bw), br = Math.floor(cy / g.bh);
      var inb = cx >= 0 && cy >= 0 && (cx % g.bw) < g.bw - 1 && (cy % g.bh) < g.bh - 1;
      var hb = hash2(bc, br, 5);
      if (inb) {
        var ry = (cy % g.bh) / (g.bh - 1), fill = 0.5 + 0.5 * Math.sin(t * 0.5 + hb * 9);
        s = ry <= fill ? 0.82 + 0.1 * Math.sin(t * 0.7 + hb * 6.283) : 0.34;
        b = br === 0 ? 1 : (br % 2 ? 0.62 : 0.88);
        if (ry > fill) b *= 0.6;
        a = hb < 0.08 ? 1 : 0;
      } else { s = 0.15; b = 0.22; }
    } else if (k === 2) {
      v = 0.5 + 0.5 * Math.sin(Y * 0.28 - t * 2.4 + X * 0.3 + 1.3 * Math.sin(X * 0.21 + t * 0.5));
      s = 0.12 + 0.85 * v * v; b = 0.22 + 0.78 * v;
      a = (v > 0.985 && n2 > 0.55) ? 1 : 0;
    } else if (k === 3) {
      pulse = 0; core = 0;
      for (i = 0; i < 5; i++) {
        dx = X - NX[i]; dy = Y - NY[i]; d = Math.sqrt(dx * dx + dy * dy);
        ring = Math.sin(d * 0.6 - t * 2.2 + i * 1.7);
        if (ring > 0) pulse += ring * ring * Math.exp(-d * 0.09);
        if (d < 1.9) core = 1;
      }
      l = 0;
      for (i = 0; i < 6; i++) {
        e = EDGES[i]; ex = NX[e[1]] - NX[e[0]]; ey = NY[e[1]] - NY[e[0]];
        dx = X - NX[e[0]]; dy = Y - NY[e[0]];
        tp = c01((dx * ex + dy * ey) / (ex * ex + ey * ey));
        dx -= ex * tp; dy -= ey * tp;
        v = Math.exp(-(dx * dx + dy * dy) * 0.9) * (0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 2 - tp * 8 + i)));
        if (v > l) l = v;
      }
      pulse = c01(pulse);
      s = core ? 1 : 0.1 + 0.45 * pulse + 0.85 * l; b = core ? 1 : 0.2 + 0.5 * pulse + 0.6 * l; a = core;
    } else {
      yc = 54 - 40 * Math.pow(X / W, 1.7) + 1.4 * Math.sin(X * 0.33 - t * 0.8);
      depth = Y - yc;
      if (depth < -0.9) { s = 0.1 + 0.05 * Math.sin(X * 0.5 + t); b = 0.2; }
      else if (depth <= 1.0) { s = 1; b = 1; a = 1; }
      else {
        frac = c01(depth / (H - yc + 0.001));
        s = (0.45 + 0.5 * Math.pow(1 - frac, 0.7)) * (0.88 + 0.12 * Math.sin(X * 0.6 + t * 1.2));
        b = 0.85 - 0.5 * frac;
      }
    }
    out[0] = c01(s); out[1] = c01(b); out[2] = a; out[3] = jx; out[4] = jy;
  }

  var TMP = new Float32Array(5);
  /* Blend pattern A and B: result is exactly A at m = 0 and exactly B at m = 1. */
  function blend(ka, kb, m, g, ci, ri, t, n1, n2, out) {
    pattern(ka, g, ci, ri, t, n1, n2, out);
    if (m <= 0) return;
    pattern(kb, g, ci, ri, t, n1, n2, TMP);
    for (var j = 0; j < 5; j++) out[j] = out[j] + (TMP[j] - out[j]) * m;
  }

  /* timeline: settle ~1 s, morph ~3 s, then the next morph; never stops moving */
  function createField() { return { time: 0, k: 0, phase: 0, pt: 0, m: 0, fast: 0 }; }
  function fieldStep(F, dt, reduce) {
    var settleD = reduce ? 1.6 : 1, morphD = reduce ? 5 : 3;
    F.time += dt;
    if (F.phase === 0) {
      F.pt += dt;
      if (F.pt >= settleD) { F.phase = 1; F.pt = 0; F.m = 0; }
    } else {
      F.pt += dt * (F.fast ? 3 : 1);
      F.m = F.pt / morphD;
      if (F.m >= 1) { F.k = (F.k + 1) % NP; F.phase = 0; F.pt = 0; F.m = 0; F.fast = 0; }
    }
  }
  function advance(F) {
    if (F.phase === 0) { F.phase = 1; F.pt = 0; F.m = 0; }
    F.fast = 1;
    return (F.k + 1) % NP;
  }

  /* ---------- mount ---------- */
  var PAUSE_KEY = 'kvc-hero-paused', LENS_PX = 90, CELL_PX = 11;
  var ICON_PAUSE = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/></svg>';
  var ICON_PLAY = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>';
  var ALPHA = [0.3, 0.5, 0.75, 0.55, 0.78, 1, 1];            // buckets 0-2 faint, 3-5 text, 6 amber

  function mount(el, ctx) {
    var reduce = !!ctx.reduce;
    var destroyed = false, colors = null, layout = null, grid = null;
    var F = createField();
    var paused = false, onScreen = true, raf = 0, last = 0, fine = false;
    var n1, n2, ls, lv, ldx, ldy, ds, bk, ox_, oy_, N = 0;
    var ptrX = -1e3, ptrY = -1e3, ptrOn = false, disturbed = false;
    var out = new Float32Array(5);
    try { paused = localStorage.getItem(PAUSE_KEY) === '1'; } catch (e) { paused = false; }
    try { fine = !!(window.matchMedia && window.matchMedia('(pointer: fine)').matches); } catch (e2) { fine = false; }

    var stageBox = document.createElement('div'); stageBox.className = 'hf-stage';
    var canvas = document.createElement('canvas');
    canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', ARIA); canvas.tabIndex = 0;
    var pauseBtn = document.createElement('button');
    pauseBtn.type = 'button'; pauseBtn.className = 'hf-pause';
    stageBox.appendChild(canvas); stageBox.appendChild(pauseBtn);
    var live = document.createElement('div'); live.className = 'hf-sr'; live.setAttribute('aria-live', 'polite'); live.setAttribute('role', 'status');
    el.appendChild(stageBox); el.appendChild(live);

    function announce(t) { live.textContent = ''; live.textContent = t; }
    function next() {
      var kk = advance(F);
      announce('Pattern: ' + DESCRIBE[kk]);
      if (paused) { fieldStep(F, 0.001, reduce); draw(); }
    }

    function readColors() {
      var cs = getComputedStyle(document.documentElement);
      function v(n, f) { return (cs.getPropertyValue(n) || '').trim() || f; }
      colors = { text: v('--text', '#F4F4F5'), faint: v('--faint', '#71717A'), amber: v('--amber', '#E3B341') };
    }
    function measure() {
      var w = el.clientWidth || 300;
      var mh = parseFloat(getComputedStyle(el).getPropertyValue('--heroflow-max-h'));
      if (mh > 0 && w * 1.25 > mh) w = mh / 1.25;
      var cols = Math.max(20, Math.round(w / CELL_PX)), cell = w / cols, rows = Math.max(20, Math.round(w * 1.25 / cell));
      return { w: w, h: cell * rows, cell: cell, cols: cols, rows: rows, dpr: Math.min(window.devicePixelRatio || 1, 3) };
    }
    function resize() {
      if (destroyed) return;
      readColors();
      layout = measure();
      canvas.width = Math.round(layout.w * layout.dpr); canvas.height = Math.round(layout.h * layout.dpr);
      canvas.style.width = layout.w + 'px'; canvas.style.height = layout.h + 'px';
      grid = createGrid(layout.cols, layout.rows, reduce ? 0 : 1);
      N = layout.cols * layout.rows;
      n1 = new Float32Array(N); n2 = new Float32Array(N); ls = new Float32Array(N); lv = new Float32Array(N);
      ldx = new Float32Array(N); ldy = new Float32Array(N); ds = new Float32Array(N); bk = new Uint8Array(N);
      ox_ = new Float32Array(N); oy_ = new Float32Array(N);
      var c, r;
      for (r = 0; r < layout.rows; r++) for (c = 0; c < layout.cols; c++) { n1[r * layout.cols + c] = hash2(c, r, 11); n2[r * layout.cols + c] = hash2(c, r, 29); }
      draw();
    }
    function recolor() { if (destroyed || !layout) return; readColors(); draw(); }

    function draw() {
      if (!layout || !colors) return;
      var g = canvas.getContext('2d'), s = layout.cell * layout.dpr, cols = layout.cols, rows = layout.rows, TAU = 6.2832;
      var t = F.time * (reduce ? 0.6 : 1), ka = F.k, kb = (F.k + 1) % NP, m = F.phase ? ease(F.m) : 0;
      var i, r, c, q, rr, rmax = s * 0.44, sz, bt;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, canvas.width, canvas.height);
      i = 0;
      for (r = 0; r < rows; r++) for (c = 0; c < cols; c++, i++) {
        blend(ka, kb, m, grid, c, r, t, n1[i], n2[i], out);
        sz = out[0] + ls[i] * 0.55;
        ds[i] = sz > 1.25 ? 1.25 : sz;
        ox_[i] = out[3] + ldx[i] * ls[i] * 0.6; oy_[i] = out[4] + ldy[i] * ls[i] * 0.6;
        if (out[2] >= 0.5) bk[i] = 6;
        else { q = Math.floor(out[1] * 6); bk[i] = q > 5 ? 5 : q; }
      }
      for (bt = 0; bt < 7; bt++) {
        g.fillStyle = bt === 6 ? colors.amber : (bt < 3 ? colors.faint : colors.text);
        g.globalAlpha = ALPHA[bt]; g.beginPath();
        i = 0;
        for (r = 0; r < rows; r++) for (c = 0; c < cols; c++, i++) {
          if (bk[i] !== bt) continue;
          rr = rmax * ds[i];
          if (rr < 0.5) continue;
          var qx = (c + 0.5 + ox_[i]) * s, qy = (r + 0.5 + oy_[i]) * s;
          g.moveTo(qx + rr, qy); g.arc(qx, qy, rr, 0, TAU);
        }
        g.fill();
      }
      g.globalAlpha = 1;
    }

    /* pointer: a lens/ripple. Dots near the cursor swell and ripple outward, damped. */
    function stepPointer(dt) {
      var i, c, r, R = LENS_PX / layout.cell, R2 = R * R, dx, dy, d2, d, w, tw, any = false, t = F.time;
      if (dt > 0.033) dt = 0.033;
      i = 0;
      for (r = 0; r < layout.rows; r++) for (c = 0; c < layout.cols; c++, i++) {
        tw = 0;
        if (ptrOn) {
          dx = c + 0.5 - ptrX; dy = r + 0.5 - ptrY; d2 = dx * dx + dy * dy;
          if (d2 < R2) {
            d = Math.sqrt(d2); w = 1 - d / R; w = w * w * (3 - 2 * w);
            tw = w * (0.5 + 0.5 * Math.sin(d * 1.1 - t * 7));
            if (d > 1e-4) { ldx[i] = dx / d; ldy[i] = dy / d; }
          }
        }
        lv[i] += ((tw - ls[i]) * 45 - lv[i] * 8) * dt;
        ls[i] += lv[i] * dt;
        if (ls[i] > 0.002 || ls[i] < -0.002 || lv[i] > 0.01 || lv[i] < -0.01) any = true;
        else { ls[i] = 0; lv[i] = 0; }
      }
      disturbed = any;
    }
    function clearPointer() { var i; for (i = 0; i < N; i++) { ls[i] = 0; lv[i] = 0; } disturbed = false; }

    function frame(ts) {
      raf = 0;
      if (destroyed || !onScreen || document.hidden) { last = 0; return; }
      var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0;
      last = ts;
      if (paused) dt = 0;
      if (dt > 0) fieldStep(F, dt, reduce);
      if (!paused && fine && (ptrOn || disturbed)) stepPointer(dt || 0.016);
      draw();
      if (paused) { last = 0; return; }
      raf = requestAnimationFrame(frame);
    }
    function sync() {
      if (destroyed || raf || !layout) return;
      if (onScreen && !document.hidden) raf = requestAnimationFrame(frame);
    }
    function stopLoop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } last = 0; }

    function renderPause() {
      pauseBtn.innerHTML = paused ? ICON_PLAY : ICON_PAUSE;
      pauseBtn.setAttribute('aria-label', paused ? 'Play animation' : 'Pause animation');
      pauseBtn.setAttribute('aria-pressed', paused ? 'true' : 'false');
    }
    renderPause();
    pauseBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      paused = !paused;
      try { localStorage.setItem(PAUSE_KEY, paused ? '1' : '0'); } catch (e2) { /* ignore */ }
      renderPause();
      if (paused) { clearPointer(); draw(); } else { last = 0; sync(); }
    });
    function onMove(e) {
      if (!fine || paused || (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen')) return;
      var rc = canvas.getBoundingClientRect();
      ptrX = (e.clientX - rc.left) / layout.cell; ptrY = (e.clientY - rc.top) / layout.cell; ptrOn = true;
      sync();
    }
    function onLeave() { ptrOn = false; sync(); }
    function onKey(e) { if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); next(); } }
    canvas.addEventListener('pointermove', onMove); canvas.addEventListener('pointerleave', onLeave);
    canvas.addEventListener('click', next); canvas.addEventListener('keydown', onKey);

    var resizeTimer = 0;
    function schedule() { clearTimeout(resizeTimer); resizeTimer = setTimeout(resize, 150); }
    var ro = null, mo = null, io = null, mql = null;
    if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(schedule); ro.observe(el); }
    else window.addEventListener('resize', schedule);
    if (typeof MutationObserver !== 'undefined') {
      mo = new MutationObserver(recolor);
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }
    if (window.matchMedia) {
      mql = window.matchMedia('(prefers-color-scheme: light)');
      if (mql.addEventListener) mql.addEventListener('change', recolor); else if (mql.addListener) mql.addListener(recolor);
    }
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(function (es) {
        onScreen = es[es.length - 1].isIntersecting;
        if (onScreen) sync(); else stopLoop();
      });
      io.observe(canvas);
    }
    function onVis() { if (document.hidden) stopLoop(); else sync(); }
    document.addEventListener('visibilitychange', onVis);

    resize();
    sync();

    return {
      _F: F,
      update: function () { resize(); },
      destroy: function () {
        destroyed = true; stopLoop(); clearTimeout(resizeTimer);
        if (ro) ro.disconnect(); else window.removeEventListener('resize', schedule);
        if (mo) mo.disconnect();
        if (io) io.disconnect();
        if (mql) { if (mql.removeEventListener) mql.removeEventListener('change', recolor); else if (mql.removeListener) mql.removeListener(recolor); }
        document.removeEventListener('visibilitychange', onVis);
        [stageBox, live].forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
      }
    };
  }

  return {
    STAGES: STAGES, ease: ease, lerp: lerp, hash2: hash2, createGrid: createGrid, pattern: pattern, blend: blend,
    createField: createField, fieldStep: fieldStep, advance: advance, mount: mount
  };
});
