/* heroflow: one idea, drawn richly. Scattered dots of manual work converge into one stream, pass a single
   node (automation and AI), and settle into a rising area chart with an amber head.
   Click, tap or press Enter to switch automated / manual: manual shatters the stream and the line sags,
   automated re-assembles it. The simulation (createSim / simStep) is pure and tested under Node. */
(function (root, factory) {
  var m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else { root.KVCG = root.KVCG || {}; root.KVCG.heroflow = m; }
})(typeof self !== 'undefined' ? self : this, function () {
  var STAGES = ['operations', 'automation', 'better'];
  var ARIA = 'Animation of the headline: a cloud of scattered dots of manual work converges into one orderly stream, passes a single glowing automation node and settles into a rising area chart with an amber head. Activate it to switch between automated and manual.';

  /* ---------- geometry (grid units, canvas is 48 x 60) ---------- */
  var W = 48, H = 60, ASPECT = H / W;
  var SX = 24, S_TOP = 20, NODE_Y = 31, S_END = 41;
  var CH_N = 48, CH_X0 = 7, CH_X1 = 41, CH_YT = 44.5, CH_YB = 58, CH_SPAN = 150, SAMPLE_DT = 0.45;
  var POOL = 160, TR = 6, SPARKS = 16;
  var DRIFT = 1, TOSTREAM = 2, STREAM = 3, TOCHART = 4;
  var RATE = { spawn: 9, auto: 7, manual: 0.5 };
  var SZ = [0.6, 0.95, 1.4], AL = [0.5, 0.8, 1];

  /* ---------- pure helpers ---------- */
  function ease(t) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rnd(S) {
    S.rs = (S.rs + 0x6D2B79F5) >>> 0;
    var t = S.rs;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  /* ---------- dense field under the flow ---------- */
  var FIELD_CELL_PX = 11;
  /* Dot grid that covers the whole canvas edge to edge (about 11 px cells). */
  function fieldLayout(w) {
    var cols = Math.max(20, Math.round(w / FIELD_CELL_PX)), cell = w / cols, rows = Math.max(20, Math.round(w * ASPECT / cell));
    return { cols: cols, rows: rows, cell: cell, w: w, h: rows * cell, n: cols * rows };
  }
  /* 0..1: how much the flow lights this spot (stream, node, bursts, head, shock ring, pointer). q holds the live sources. */
  function fieldBoost(X, Y, t, q) {
    var b = 0, dx = X - SX, dy = Y - NODE_Y, d2 = dx * dx + dy * dy, v, r, ex, ey;
    if (Y > S_TOP - 3 && Y < S_END + 3) { v = Math.exp(-dx * dx / 30) * (0.55 + 0.25 * Math.sin(Y * 0.45 - t * 4)); if (v > b) b = v; }
    if (d2 < 400) { v = Math.exp(-d2 / 80) * (0.5 + 0.5 * q.pulse); if (v > b) b = v; }
    if (q.burstFx > 0.01) { ex = X - q.bx; ey = Y - q.by; v = Math.exp(-(ex * ex + ey * ey) / 30) * q.burstFx; if (v > b) b = v; }
    ex = X - CH_X1; ey = Y - q.headY; v = Math.exp(-(ex * ex + ey * ey) / 34) * (0.35 + 0.65 * q.headPulse); if (v > b) b = v;
    if (q.shock > 0.01) { r = Math.sqrt(d2) - (2 + (1 - q.shock) * 24); v = Math.exp(-r * r / 5) * q.shock; if (v > b) b = v; }
    if (q.ptrOn) { ex = X - q.ptrX; ey = Y - q.ptrY; v = Math.exp(-(ex * ex + ey * ey) / 80); if (v > b) b = v; }
    return b > 1 ? 1 : b;
  }

  /* ---------- simulation ---------- */
  function createSim(seed) {
    var S = {
      time: 0, rs: ((seed >>> 0) || 1), spawnAcc: 0, relAcc: 0, sampleT: 0, cum: 0, processed: 0,
      spread: 0, pulse: 0, headPulse: 0, headV: 0, sag: 0, shock: 0, reassemble: 0, mode: 1,
      burstT: 4, burstFx: 0, bx: 0, by: 0, sparkT: 1, trT: 0, trHead: 0, sparkHead: 0,
      freeTop: POOL, nDrift: 0,
      x: new Float32Array(POOL), y: new Float32Array(POOL), wx: new Float32Array(POOL), wy: new Float32Array(POOL),
      t: new Float32Array(POOL), age: new Float32Array(POOL), vel: new Float32Array(POOL), flash: new Float32Array(POOL),
      st: new Uint8Array(POOL), passed: new Uint8Array(POOL), tier: new Uint8Array(POOL),
      freeStk: new Int16Array(POOL), series: new Float32Array(CH_N),
      hx: new Float32Array(TR * POOL), hy: new Float32Array(TR * POOL),
      spx: new Float32Array(SPARKS), spy: new Float32Array(SPARKS), spvx: new Float32Array(SPARKS), spvy: new Float32Array(SPARKS), spl: new Float32Array(SPARKS)
    };
    for (var i = 0; i < POOL; i++) S.freeStk[i] = POOL - 1 - i;
    return S;
  }
  function place(S, i, x, y) {
    var k;
    S.x[i] = x; S.y[i] = y;
    for (k = 0; k < TR; k++) { S.hx[k * POOL + i] = x; S.hy[k * POOL + i] = y; }
  }
  function spawnAt(S, x, y, wx, wy) {
    if (!S.freeTop) return -1;
    var i = S.freeStk[--S.freeTop], r = rnd(S);
    place(S, i, x, y); S.wx[i] = wx; S.wy[i] = wy;
    S.st[i] = DRIFT; S.t[i] = 2.5 + rnd(S) * 3; S.age[i] = 0; S.passed[i] = 0; S.vel[i] = 0; S.flash[i] = 0;
    S.tier[i] = r < 0.5 ? 0 : r < 0.85 ? 1 : 2;
    return i;
  }
  function stepTo(S, i, tx, ty, vmax, dt) {
    var dx = tx - S.x[i], dy = ty - S.y[i], d = Math.sqrt(dx * dx + dy * dy);
    var step = vmax * (0.4 + Math.min(1, d / 3) * 0.6) * dt;
    if (d < 0.06 || d <= step) { S.x[i] = tx; S.y[i] = ty; return true; }
    S.x[i] += dx / d * step; S.y[i] += dy / d * step;
    return false;
  }
  function baseV(S) { return S.series[0] + (S.series[1] - S.series[0]) * (S.sampleT / SAMPLE_DT); }
  function valY(S, v) { return CH_YB - clamp01(v) * (1 - 0.55 * S.sag) * (CH_YB - CH_YT); }
  function seriesV(S, k) { return (S.series[k] - baseV(S)) / CH_SPAN; }
  function headY(S) { return valY(S, S.headV); }
  function lineRise(S) { return S.series[CH_N - 1] - S.series[0]; }
  function spark(S, n) {
    var k, j;
    for (k = 0; k < n; k++) {
      j = S.sparkHead; S.sparkHead = (j + 1) % SPARKS;
      S.spx[j] = CH_X1; S.spy[j] = headY(S);
      S.spvx[j] = 2 + rnd(S) * 6; S.spvy[j] = -(3 + rnd(S) * 7); S.spl[j] = 1;
    }
  }

  /* o = { automated: bool, reduce: bool } */
  function simStep(S, dt, o) {
    var sp = o.reduce ? 0.6 : 1, wf = o.reduce ? 0.35 : 1, auto = !!o.automated;
    var i, n = 0, ymax, st, a, d, v, k, j;

    if (!auto && S.mode) {                                    // shatter the stream
      for (i = 0; i < POOL; i++) {
        st = S.st[i];
        if (st === STREAM || st === TOSTREAM) {
          a = Math.atan2(S.y[i] - NODE_Y, S.x[i] - SX) + (rnd(S) - 0.5) * 1.6; v = 8 + rnd(S) * 14;
          S.wx[i] = Math.cos(a) * v; S.wy[i] = Math.sin(a) * v; S.st[i] = DRIFT; S.t[i] = 4 + rnd(S) * 3; S.passed[i] = 0;
        }
      }
      S.shock = 1; S.pulse = 1;
    } else if (auto && !S.mode) S.reassemble = 1.8;
    S.mode = auto ? 1 : 0;

    S.time += dt;
    S.spread += ((auto ? 0 : 1) - S.spread) * Math.min(1, dt * 0.8);
    S.sag += ((auto ? 0 : 1) - S.sag) * Math.min(1, dt * 1.3);
    ymax = 22 + S.spread * 18;
    if (S.nDrift < 64) {
      S.spawnAcc += RATE.spawn * sp * dt;
      while (S.spawnAcc >= 1) { S.spawnAcc -= 1; spawnAt(S, 4 + rnd(S) * 40, 3 + rnd(S) * (12 + S.spread * 20), 0, 0); }
    } else if (S.spawnAcc > 1) S.spawnAcc = 1;

    S.burstT -= dt;
    if (S.burstT <= 0) {                                     // ambient burst: a messy cluster joins at once
      S.burstT = (5 + rnd(S) * 4) / sp;
      S.bx = 8 + rnd(S) * 32; S.by = 5 + rnd(S) * 8; S.burstFx = 1;
      for (k = 0; k < 9; k++) {
        a = rnd(S) * 6.2832; v = 3 + rnd(S) * 5;
        spawnAt(S, S.bx + Math.cos(a) * 0.6, S.by + Math.sin(a) * 0.6, Math.cos(a) * v, Math.sin(a) * v);
      }
    }

    S.relAcc += (auto ? RATE.auto * (S.reassemble > 0 ? 2.6 : 1) : RATE.manual) * sp * dt;
    if (S.relAcc > 2) S.relAcc = 2;

    for (i = 0; i < POOL; i++) {
      st = S.st[i];
      if (!st) continue;
      S.age[i] += dt;
      if (S.flash[i] > 0) S.flash[i] = Math.max(0, S.flash[i] - dt * 2.2);
      if (st === DRIFT) {
        n++;
        S.wx[i] += (rnd(S) - 0.5) * 36 * dt * wf - S.wx[i] * 1.6 * dt;
        S.wy[i] += (rnd(S) - 0.5) * 36 * dt * wf - S.wy[i] * 1.6 * dt;
        if (S.reassemble > 0) { S.wx[i] += (SX - S.x[i]) * 5 * dt; S.wy[i] += (S_TOP - S.y[i]) * 1.2 * dt; }
        S.x[i] += S.wx[i] * dt; S.y[i] += S.wy[i] * dt;
        if (S.x[i] < 3) { S.x[i] = 3; S.wx[i] = -S.wx[i]; } else if (S.x[i] > 45) { S.x[i] = 45; S.wx[i] = -S.wx[i]; }
        if (S.y[i] < 3) { S.y[i] = 3; S.wy[i] = -S.wy[i]; } else if (S.y[i] > ymax) { S.y[i] = ymax; S.wy[i] = -S.wy[i]; }
        if (S.t[i] > 0) S.t[i] -= dt;
        if (S.t[i] <= 0 && S.relAcc >= 1) { S.relAcc -= 1; S.st[i] = TOSTREAM; S.vel[i] = 2; n--; }
      } else if (st === TOSTREAM) {                           // accelerate as they converge
        S.vel[i] = Math.min(S.vel[i] + 26 * sp * dt, 13 * sp);
        if (stepTo(S, i, SX, S_TOP, S.vel[i], dt)) S.st[i] = STREAM;
      } else if (st === STREAM) {
        S.x[i] += (SX - S.x[i]) * Math.min(1, dt * 8);
        v = (S.y[i] < NODE_Y ? 9 : 17) * sp;
        S.vel[i] += (v - S.vel[i]) * Math.min(1, dt * 4);
        S.y[i] += S.vel[i] * dt;
        if (!S.passed[i] && S.y[i] >= NODE_Y) { S.passed[i] = 1; S.pulse = Math.min(1, S.pulse + 0.4); S.flash[i] = 1; }
        if (S.y[i] >= S_END) S.st[i] = TOCHART;
      } else if (st === TOCHART) {
        if (stepTo(S, i, CH_X1, headY(S), 13 * sp, dt)) {
          S.processed++; S.cum++; S.headPulse = 1;
          if (rnd(S) < 0.3) spark(S, 2);
          S.st[i] = 0; S.freeStk[S.freeTop++] = i;
        }
      }
    }
    S.nDrift = n;

    S.sampleT += dt;
    while (S.sampleT >= SAMPLE_DT) { S.sampleT -= SAMPLE_DT; S.series.copyWithin(0, 1); S.series[CH_N - 1] = S.cum; }
    S.headV += ((S.cum - baseV(S)) / CH_SPAN - S.headV) * Math.min(1, dt * 5);

    S.trT += dt;
    if (S.trT >= 1 / 45) {
      S.trT = 0; S.trHead = (S.trHead + 1) % TR;
      for (i = 0; i < POOL; i++) if (S.st[i]) { S.hx[S.trHead * POOL + i] = S.x[i]; S.hy[S.trHead * POOL + i] = S.y[i]; }
    }
    S.sparkT -= dt;
    if (S.sparkT <= 0) { S.sparkT = 1 + rnd(S) * 1.5; spark(S, 3); }
    for (j = 0; j < SPARKS; j++) {
      if (S.spl[j] <= 0) continue;
      S.spx[j] += S.spvx[j] * dt; S.spy[j] += S.spvy[j] * dt; S.spvy[j] += 9 * dt; S.spl[j] -= dt * 1.5;
    }
    S.pulse = Math.max(0, S.pulse - dt * 1.4);
    S.headPulse = Math.max(0, S.headPulse - dt * 2);
    S.shock = Math.max(0, S.shock - dt * 1.1);
    S.burstFx = Math.max(0, S.burstFx - dt * 1.4);
    S.reassemble = Math.max(0, S.reassemble - dt);
  }

  /* ---------- mount ---------- */
  var PAUSE_KEY = 'kvc-hero-paused', PUSH_PX = 72, ORBIT_PX = 16;
  var ICON_PAUSE = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/></svg>';
  var ICON_PLAY = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>';

  function mount(el, ctx) {
    var reduce = !!ctx.reduce;
    var destroyed = false, colors = null, layout = null, statCanvas = null;
    var S = createSim(20260714);
    var opts = { automated: true, reduce: reduce };
    var paused = false, onScreen = true, raf = 0, last = 0, fine = false;
    var ox = new Float32Array(POOL), oy = new Float32Array(POOL), vx = new Float32Array(POOL), vy = new Float32Array(POOL);
    var ptrX = -1e3, ptrY = -1e3, ptrOn = false, disturbed = false;
    var px = new Float32Array(CH_N + 1), py = new Float32Array(CH_N + 1);
    var fl = null, fX, fY, fPh, fS, fBk;                      // field layout and per-dot arrays
    var fq = { pulse: 0, burstFx: 0, bx: 0, by: 0, headY: 0, headPulse: 0, shock: 0, ptrOn: false, ptrX: 0, ptrY: 0 };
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
    function toggle() {
      opts.automated = !opts.automated;
      announce(opts.automated ? 'Automated: the stream re-forms and the line rises' : 'Manual: the stream shatters and the line sags');
      if (paused) { simStep(S, 0.001, opts); draw(); }
    }

    /* ---- drawing ---- */
    function readColors() {
      var cs = getComputedStyle(document.documentElement);
      function v(n, f) { return (cs.getPropertyValue(n) || '').trim() || f; }
      colors = { text: v('--text', '#F4F4F5'), muted: v('--muted', '#A1A1AA'), faint: v('--faint', '#71717A'), amber: v('--amber', '#E3B341'), mono: v('--mono', 'ui-monospace, monospace') };
    }
    function measure() {
      var w = el.clientWidth || 300;
      var mh = parseFloat(getComputedStyle(el).getPropertyValue('--heroflow-max-h'));
      if (mh > 0 && w * ASPECT > mh) w = mh / ASPECT;
      var cell = w / W;
      return { w: w, h: cell * H, cell: cell, dpr: Math.min(window.devicePixelRatio || 1, 3) };
    }
    function buildStatic() {
      var c = document.createElement('canvas');
      c.width = canvas.width; c.height = canvas.height;
      var g = c.getContext('2d'), s = layout.cell * layout.dpr, dpr = layout.dpr, x, y, r = Math.max(0.6, s * 0.08);
      statCanvas = c;
      g.strokeStyle = colors.faint; g.lineWidth = Math.max(1, dpr * 0.8); g.lineCap = 'round';
      g.globalAlpha = 0.5; g.setLineDash([1 * dpr, 4 * dpr]);
      g.beginPath(); g.moveTo(SX * s, S_TOP * s); g.lineTo(SX * s, S_END * s); g.stroke();
      g.setLineDash([]); g.globalAlpha = 0.5;
      g.beginPath(); g.moveTo((CH_X0 - 0.5) * s, (CH_YB + 0.8) * s); g.lineTo((CH_X1 + 1.5) * s, (CH_YB + 0.8) * s); g.stroke();
    }
    function resize() {
      if (destroyed) return;
      readColors();
      layout = measure();
      canvas.width = Math.round(layout.w * layout.dpr); canvas.height = Math.round(layout.h * layout.dpr);
      canvas.style.width = layout.w + 'px'; canvas.style.height = layout.h + 'px';
      buildStatic();
      fl = fieldLayout(layout.w);
      fX = new Float32Array(fl.n); fY = new Float32Array(fl.n); fPh = new Float32Array(fl.n); fS = new Float32Array(fl.n); fBk = new Uint8Array(fl.n);
      var fc, fr, fi = 0;
      for (fr = 0; fr < fl.rows; fr++) for (fc = 0; fc < fl.cols; fc++, fi++) {
        fX[fi] = (fc + 0.5) * fl.cell / layout.cell; fY[fi] = (fr + 0.5) * fl.cell / layout.cell;
        fPh[fi] = (((fc * 73856093) ^ (fr * 19349663)) >>> 0) / 4294967296 * 6.283;
      }
      draw();
    }
    function recolor() { if (destroyed || !layout) return; readColors(); buildStatic(); draw(); }
    /* the dense field: faint breathing halftone, lit up where the flow passes (no allocation) */
    function drawField(g, s, dpr, t, cdx) {
      var n = fl.n, i, bt, X, Y, bst, sz, kk, rr, rmax = fl.cell * dpr * 0.44, tt = reduce ? t * 0.5 : t, TAU = 6.2832;
      fq.pulse = S.pulse; fq.burstFx = S.burstFx; fq.bx = S.bx; fq.by = S.by; fq.headY = headY(S); fq.headPulse = S.headPulse; fq.shock = S.shock;
      fq.ptrOn = ptrOn; fq.ptrX = ptrX; fq.ptrY = ptrY;
      for (i = 0; i < n; i++) {
        X = fX[i]; Y = fY[i];
        if (X >= CH_X0 - 0.5 && X <= CH_X1 + 0.5 && Y > CH_YT - 3) {     // leave the chart area to the chart's own fill
          kk = Math.floor((X * s - px[0]) / (cdx * s)); kk = kk < 0 ? 0 : kk > CH_N - 1 ? CH_N - 1 : kk;
          if (Y * s > py[kk] - 0.6 * s) { fBk[i] = 255; continue; }
        }
        bst = fieldBoost(X, Y, tt, fq);
        sz = 0.17 + 0.04 * Math.sin(X * 0.21 + Y * 0.14 - tt * 0.5 + fPh[i]) + 0.4 * bst;
        fS[i] = sz;
        fBk[i] = bst < 0.1 ? 0 : bst < 0.28 ? 1 : bst < 0.5 ? 2 : bst < 0.75 ? 3 : 4;
      }
      for (bt = 0; bt < 5; bt++) {
        g.fillStyle = bt < 3 ? colors.faint : colors.text;
        g.globalAlpha = bt === 0 ? 0.16 : bt === 1 ? 0.26 : bt === 2 ? 0.4 : bt === 3 ? 0.4 : 0.6;
        g.beginPath();
        for (i = 0; i < n; i++) {
          if (fBk[i] !== bt) continue;
          rr = rmax * fS[i];
          g.moveTo(fX[i] * s + rr, fY[i] * s); g.arc(fX[i] * s, fY[i] * s, rr, 0, TAU);
        }
        g.fill();
      }
      g.globalAlpha = 1;
    }
    function mod(v, m) { return ((v % m) + m) % m; }

    function draw() {
      if (!layout || !colors) return;
      var g = canvas.getContext('2d'), s = layout.cell * layout.dpr, dpr = layout.dpr, i, k, j, TAU = 6.2832;
      var r0 = layout.cell * 0.34 * dpr, qx, qy, rr, cx, cy, t = S.time, dx = (CH_X1 - CH_X0) / (CH_N - 1);
      var frac = S.sampleT / SAMPLE_DT, hy0, tier, a, b, x0, y0, x1, y1;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.drawImage(statCanvas, 0, 0);

      // ---- area chart: points, fill, dot pattern, glow, line ----
      for (k = 0; k < CH_N; k++) { px[k] = (CH_X1 - (CH_N - 1 - k + frac) * dx) * s; py[k] = valY(S, seriesV(S, k)) * s; }
      px[CH_N] = CH_X1 * s; py[CH_N] = headY(S) * s;
      drawField(g, s, dpr, t, dx);
      g.save();
      g.beginPath(); g.rect((CH_X0 - 0.3) * s, (CH_YT - 4) * s, (CH_X1 - CH_X0 + 5) * s, (CH_YB - CH_YT + 8) * s); g.clip();
      g.fillStyle = colors.text; g.globalAlpha = 0.05; g.beginPath(); g.moveTo(px[0], (CH_YB + 0.8) * s);
      for (k = 0; k <= CH_N; k++) g.lineTo(px[k], py[k]);
      g.lineTo(px[CH_N], (CH_YB + 0.8) * s); g.closePath(); g.fill();
      g.fillStyle = colors.text;
      for (j = 0; j < 3; j++) {
        g.globalAlpha = j === 0 ? 0.5 : j === 1 ? 0.3 : 0.16; g.beginPath();
        for (k = 0; k < CH_N; k += 2) {
          if (px[k] < CH_X0 * s) continue;
          y0 = py[k] + (1.15 + j * 1.3) * s;
          for (a = 0; a < (j === 2 ? 3 : 1); a++) {
            y1 = y0 + a * 1.3 * s;
            if (y1 > (CH_YB + 0.4) * s) break;
            g.moveTo(px[k] + r0 * 0.42, y1); g.arc(px[k], y1, r0 * 0.42, 0, TAU);
          }
        }
        g.fill();
      }
      g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = colors.amber; g.globalAlpha = 0.14; g.lineWidth = 5 * dpr;
      g.beginPath(); g.moveTo(px[0], py[0]); for (k = 1; k <= CH_N; k++) g.lineTo(px[k], py[k]); g.stroke();
      g.strokeStyle = colors.text; g.globalAlpha = 0.9; g.lineWidth = Math.max(1, dpr * 1.2);
      g.beginPath(); g.moveTo(px[0], py[0]); for (k = 1; k <= CH_N; k++) g.lineTo(px[k], py[k]); g.stroke();
      g.restore();

      // ---- the node: glow, rotating dashed orbit, ring ----
      cx = SX * s; cy = NODE_Y * s;
      g.fillStyle = colors.amber;
      g.globalAlpha = 0.05 + 0.07 * S.pulse; g.beginPath(); g.arc(cx, cy, 7 * s, 0, TAU); g.fill();
      g.globalAlpha = 0.07 + 0.1 * S.pulse; g.beginPath(); g.arc(cx, cy, 4.8 * s, 0, TAU); g.fill();
      g.strokeStyle = colors.text; g.lineWidth = Math.max(1, dpr * 0.9); g.globalAlpha = 0.5;
      g.setLineDash([3 * dpr, 5 * dpr]); g.lineDashOffset = -t * 9 * dpr;
      g.beginPath(); g.arc(cx, cy, 4.4 * s, 0, TAU); g.stroke();
      g.setLineDash([]);
      g.globalAlpha = 0.65 + 0.35 * S.pulse; g.lineWidth = Math.max(1, dpr * (1 + S.pulse));
      g.beginPath(); g.arc(cx, cy, (2.5 + 0.3 * S.pulse) * s, 0, TAU); g.stroke();
      g.fillStyle = colors.amber; g.globalAlpha = 0.5 + 0.5 * S.pulse; g.beginPath(); g.arc(cx, cy, r0 * 0.7, 0, TAU); g.fill();
      if (S.shock > 0.02) {
        g.strokeStyle = colors.amber; g.globalAlpha = 0.55 * S.shock; g.lineWidth = Math.max(1, dpr * 1.5);
        g.beginPath(); g.arc(cx, cy, (2 + (1 - S.shock) * 24) * s, 0, TAU); g.stroke();
      }
      if (S.burstFx > 0.02) {
        g.strokeStyle = colors.text; g.globalAlpha = 0.3 * S.burstFx; g.lineWidth = Math.max(1, dpr);
        g.beginPath(); g.arc(S.bx * s, S.by * s, (1 + (1 - S.burstFx) * 6) * s, 0, TAU); g.stroke();
      }

      // ---- trails ----
      g.strokeStyle = colors.text; g.lineCap = 'round';
      for (j = 0; j < TR - 1; j++) {
        g.globalAlpha = 0.34 * (1 - j / (TR - 1)); g.lineWidth = Math.max(1, r0 * 1.1 * (1 - j * 0.14));
        g.beginPath();
        a = (S.trHead - j + 1 + TR * 2) % TR; b = (S.trHead - j + TR * 2) % TR;
        for (i = 0; i < POOL; i++) {
          if (!S.st[i]) continue;
          if (j === 0) { x0 = S.x[i] + ox[i]; y0 = S.y[i] + oy[i]; } else { x0 = S.hx[a * POOL + i] + ox[i]; y0 = S.hy[a * POOL + i] + oy[i]; }
          x1 = S.hx[b * POOL + i] + ox[i]; y1 = S.hy[b * POOL + i] + oy[i];
          if (Math.abs(x0 - x1) + Math.abs(y0 - y1) < 0.12) continue;
          g.moveTo(x0 * s, y0 * s); g.lineTo(x1 * s, y1 * s);
        }
        g.stroke();
      }

      // ---- items: three size/brightness tiers, then amber flashes ----
      g.fillStyle = colors.text;
      for (tier = 0; tier < 3; tier++) {
        g.globalAlpha = AL[tier]; g.beginPath();
        for (i = 0; i < POOL; i++) {
          if (!S.st[i] || S.tier[i] !== tier || S.flash[i] > 0.05) continue;
          qx = (S.x[i] + ox[i]) * s; qy = (S.y[i] + oy[i]) * s;
          rr = r0 * SZ[tier] * Math.min(1, S.age[i] * 2.5);
          g.moveTo(qx + rr, qy); g.arc(qx, qy, rr, 0, TAU);
        }
        g.fill();
      }
      g.fillStyle = colors.amber; g.globalAlpha = 1; g.beginPath();
      for (i = 0; i < POOL; i++) {
        if (!S.st[i] || S.flash[i] <= 0.05) continue;
        qx = (S.x[i] + ox[i]) * s; qy = (S.y[i] + oy[i]) * s;
        rr = r0 * SZ[S.tier[i]] * (1 + 0.5 * S.flash[i]);
        g.moveTo(qx + rr, qy); g.arc(qx, qy, rr, 0, TAU);
      }
      g.fill();

      // ---- head glow and sparks ----
      cx = CH_X1 * s; cy = py[CH_N];
      g.fillStyle = colors.amber;
      g.globalAlpha = 0.09 + 0.08 * S.headPulse; g.beginPath(); g.arc(cx, cy, r0 * (3.6 + S.headPulse), 0, TAU); g.fill();
      g.globalAlpha = 0.18 + 0.12 * S.headPulse; g.beginPath(); g.arc(cx, cy, r0 * 2.2, 0, TAU); g.fill();
      g.globalAlpha = 1; g.beginPath(); g.arc(cx, cy, r0 * (1.3 + 0.3 * S.headPulse), 0, TAU); g.fill();
      for (j = 0; j < SPARKS; j++) {
        if (S.spl[j] <= 0) continue;
        g.globalAlpha = Math.min(1, S.spl[j]); g.beginPath();
        g.arc(S.spx[j] * s, S.spy[j] * s, r0 * 0.45 * S.spl[j] + 0.4, 0, TAU); g.fill();
      }

      // ---- the single word ----
      g.globalAlpha = 1; g.fillStyle = colors.muted; g.font = (12 * dpr) + 'px ' + colors.mono; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillText(opts.automated ? 'automated' : 'manual', (SX + 6) * s, NODE_Y * s);
      g.globalAlpha = 1;
    }

    /* pointer: dots near the cursor swirl into a small orbit, then spring back (damped) */
    function stepPointer(dt) {
      var i, R = PUSH_PX / layout.cell, R2 = R * R, ro = ORBIT_PX / layout.cell, dx, dy, d2, d, w, nd, ang, ca, sa, tx, ty, any = false;
      if (dt > 0.033) dt = 0.033;
      for (i = 0; i < POOL; i++) {
        if (!S.st[i]) { ox[i] = 0; oy[i] = 0; vx[i] = 0; vy[i] = 0; continue; }
        tx = 0; ty = 0;
        if (ptrOn) {
          dx = S.x[i] - ptrX; dy = S.y[i] - ptrY; d2 = dx * dx + dy * dy;
          if (d2 < R2 && d2 > 1e-6) {
            d = Math.sqrt(d2); w = 1 - d / R; w = w * w * (3 - 2 * w);
            nd = d + (ro - d) * w * 0.9;
            ang = w * 1.2 + S.time * 1.4 * w;
            ca = Math.cos(ang); sa = Math.sin(ang);
            tx = ptrX + (dx * ca - dy * sa) * nd / d - S.x[i]; ty = ptrY + (dx * sa + dy * ca) * nd / d - S.y[i];
          }
        }
        vx[i] += (50 * (tx - ox[i]) - 10 * vx[i]) * dt;
        vy[i] += (50 * (ty - oy[i]) - 10 * vy[i]) * dt;
        ox[i] += vx[i] * dt; oy[i] += vy[i] * dt;
        if (ox[i] > 0.003 || ox[i] < -0.003 || oy[i] > 0.003 || oy[i] < -0.003 || vx[i] > 0.01 || vx[i] < -0.01 || vy[i] > 0.01 || vy[i] < -0.01) any = true;
        else { ox[i] = 0; oy[i] = 0; vx[i] = 0; vy[i] = 0; }
      }
      disturbed = any;
    }
    function clearPointer() { var i; for (i = 0; i < POOL; i++) { ox[i] = 0; oy[i] = 0; vx[i] = 0; vy[i] = 0; } disturbed = false; }

    /* ---- loop ---- */
    function frame(ts) {
      raf = 0;
      if (destroyed || !onScreen || document.hidden) { last = 0; return; }
      var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0;
      last = ts;
      if (paused) dt = 0;
      if (dt > 0) simStep(S, dt, opts);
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

    /* ---- controls and events ---- */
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
    function onKey(e) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); toggle(); }
    }
    canvas.addEventListener('pointermove', onMove); canvas.addEventListener('pointerleave', onLeave);
    canvas.addEventListener('click', toggle); canvas.addEventListener('keydown', onKey);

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

    var w;
    for (w = 0; w < 1200; w++) simStep(S, 1 / 30, opts);      // warm up so the scene is already alive
    S.burstT = 3;
    resize();
    sync();

    return {
      _S: S, _opts: opts, _fq: fq,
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
    STAGES: STAGES, ease: ease, lerp: lerp, createSim: createSim, simStep: simStep, lineRise: lineRise,
    GEO: { W: W, H: H, POOL: POOL, CH_N: CH_N }, fieldLayout: fieldLayout, fieldBoost: fieldBoost, mount: mount
  };
});
