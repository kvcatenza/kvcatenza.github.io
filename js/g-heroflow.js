/* Hero graphic "heroflow": one set of dots that morphs through the headline:
   operations -> data -> automation -> AI -> better -> the Philippines (thesis lakes lit). */
(function (root, factory) {
  var m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else { root.KVCG = root.KVCG || {}; root.KVCG.heroflow = m; }
})(typeof self !== 'undefined' ? self : this, function () {
  var STAGES = ['operations', 'data', 'automation', 'AI', 'better', 'philippines'];
  var ARIA = 'Dots move from scattered operations into structured data, an automated pipeline, an AI network, a rising trend, and the Philippines with the twelve thesis sites';
  var COLS = 48, ROWS = 60, ASPECT = ROWS / COLS;          // grid units; canvas is 1:1.25
  var SS = 4;                                              // supersampling when sampling shapes
  var MORPH = 1.2, HOLD = 2.4;                             // seconds (gentler values when reduced motion)
  var PAUSE_KEY = 'kvc-hero-paused', PUSH_PX = 48;
  var ICON_PAUSE = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/></svg>';
  var ICON_PLAY = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>';
  function soft(t) { return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t); }
  var CROP_X = 150, CROP_W = 560, IMG_H = 989;
  var MASK_SRC = 'assets/ph-land-mask.png';
  var IDX_AI = 3, IDX_AUTO = 2, IDX_OPS = 0, IDX_BETTER = 4, IDX_MAP = 5;
  var F_TEXT = 0, F_AMBER = 1, F_DIM = 2;                  // dot flavours

  /* ---------- pure helpers ---------- */
  function ease(t) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function resample(points, n) {
    var m = points.length, out = [], i;
    if (!m || n <= 0) return out;
    for (i = 0; i < n; i++) out.push(points[Math.floor(i * m / n)]);
    return out;
  }
  function gridPoints(cols, rows, box) {
    var out = [], r, c;
    for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) {
      out.push({ x: box.x + (c + 0.5) * box.w / cols, y: box.y + (r + 0.5) * box.h / rows });
    }
    return out;
  }
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function snapHalf(v) { return Math.floor(v) + 0.5; }

  /* ---------- target builders (browser only: use offscreen canvases) ---------- */
  /* draw(g) receives [textCtx, amberCtx, dimCtx], already scaled so 1 unit = 1 grid cell. */
  function sampleShapes(draw, extra) {
    var W = COLS * SS, H = ROWS * SS, ctxs = [], datas = [], i;
    for (i = 0; i < 3; i++) {
      var c = document.createElement('canvas');
      c.width = W; c.height = H;
      var g = c.getContext('2d', { willReadFrequently: true });
      g.setTransform(SS, 0, 0, SS, 0, 0);
      g.lineCap = 'round'; g.lineJoin = 'round';
      g.fillStyle = '#000'; g.strokeStyle = '#000';
      ctxs.push(g);
    }
    draw(ctxs);
    for (i = 0; i < 3; i++) datas.push(ctxs[i].getImageData(0, 0, W, H).data);
    var map = {}, order = [F_AMBER, F_TEXT, F_DIM];       // priority when cells collide
    function cov(d, cx, cy) {
      var s = 0, x, y;
      for (y = 0; y < SS; y++) for (x = 0; x < SS; x++) s += d[(((cy * SS + y) * W) + cx * SS + x) * 4 + 3];
      return s / (SS * SS * 255);
    }
    var cy, cx, k, f;
    for (cy = 0; cy < ROWS; cy++) for (cx = 0; cx < COLS; cx++) {
      for (k = 0; k < 3; k++) {
        f = order[k];
        if (cov(datas[f], cx, cy) >= 0.42) { map[cy * COLS + cx] = f; break; }
      }
    }
    if (extra) extra.forEach(function (p) {
      var key = Math.floor(p.y) * COLS + Math.floor(p.x);
      if (p.f === F_AMBER || map[key] === undefined) map[key] = p.f;
    });
    var pts = [];
    Object.keys(map).forEach(function (key) {
      key = +key;
      pts.push({ x: (key % COLS) + 0.5, y: Math.floor(key / COLS) + 0.5, f: map[key] });
    });
    return pts;
  }

  function ring(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke(); }
  function disc(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  function line(g, x1, y1, x2, y2) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }

  function buildOperations() {
    var r = rng(7);
    var boxes = [
      [12, 14, 13, 9, -0.12], [33, 11, 11, 8, 0.1], [24, 28, 15, 11, 0.07], [9, 34, 9, 12, 0.15],
      [38, 37, 13, 9, -0.1], [19, 47, 14, 9, 0.05], [38, 51, 9, 6, -0.14]
    ];
    var stray = [];
    var i;
    for (i = 0; i < 26; i++) stray.push({ x: 2 + r() * 44, y: 3 + r() * 54, f: F_DIM });
    return sampleShapes(function (G) {
      var t = G[F_TEXT], d = G[F_DIM];
      t.lineWidth = 1.2; d.lineWidth = 1.1;
      boxes.forEach(function (b) {
        [t, d].forEach(function (g) {
          g.save(); g.translate(b[0], b[1]); g.rotate(b[4]);
        });
        t.strokeRect(-b[2] / 2, -b[3] / 2, b[2], b[3]);
        var n = Math.max(1, Math.floor((b[3] - 3) / 2.4)), j;
        for (j = 0; j < n; j++) {
          var yy = -b[3] / 2 + 2.6 + j * 2.4, len = (b[2] - 4) * (j === n - 1 ? 0.55 : 1);
          line(d, -b[2] / 2 + 2, yy, -b[2] / 2 + 2 + len, yy);
        }
        [t, d].forEach(function (g) { g.restore(); });
      });
    }, stray);
  }

  function buildData() {
    var x0 = 4.5, y0 = 10.5, w = 39, h = 39, nc = 4, nr = 6, i;
    var xs = [], ys = [];
    for (i = 0; i <= nc; i++) xs.push(snapHalf(x0 + i * w / nc));
    for (i = 0; i <= nr; i++) ys.push(snapHalf(y0 + i * h / nr));
    var hot = [[1, 2], [2, 4], [3, 1]], extra = [];
    hot.forEach(function (c) {
      var box = { x: xs[c[0]] + 1, y: ys[c[1]] + 1, w: xs[c[0] + 1] - xs[c[0]] - 1.5, h: ys[c[1] + 1] - ys[c[1]] - 1.5 };
      gridPoints(Math.max(2, Math.round(box.w / 2)), Math.max(1, Math.round(box.h / 2)), box).forEach(function (p) {
        extra.push({ x: p.x, y: p.y, f: F_AMBER });
      });
    });
    return sampleShapes(function (G) {
      var t = G[F_TEXT], d = G[F_DIM], k;
      t.lineWidth = 1.2; d.lineWidth = 1.1;
      t.strokeRect(xs[0], ys[0], xs[nc] - xs[0], ys[nr] - ys[0]);
      line(t, xs[0], ys[1], xs[nc], ys[1]);
      for (k = 1; k < nc; k++) line(d, xs[k], ys[0], xs[k], ys[nr]);
      for (k = 2; k < nr; k++) line(d, xs[0], ys[k], xs[nc], ys[k]);
    }, extra);
  }

  /* Automation: rails + three nodes are static; packets (groups of dots) travel the triangle loop. */
  var LOOP = [[24, 12], [41, 46], [7, 46]], NODE_R = 5;
  function loopLength() {
    var L = 0, i;
    for (i = 0; i < 3; i++) {
      var a = LOOP[i], b = LOOP[(i + 1) % 3];
      L += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    return L;
  }
  var LOOP_LEN = loopLength(), LUT_STEP = 0.5, LUT = null;
  function buildLut() {
    var n = Math.ceil(LOOP_LEN / LUT_STEP), xs = new Float32Array(n + 2), ys = new Float32Array(n + 2);
    var k, seg, a, b, segLen, d, rem;
    for (k = 0; k <= n + 1; k++) {
      d = (k * LUT_STEP) % LOOP_LEN;
      for (seg = 0; seg < 3; seg++) {
        a = LOOP[seg]; b = LOOP[(seg + 1) % 3];
        segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (d <= segLen || seg === 2) { rem = Math.min(d / segLen, 1); xs[k] = a[0] + (b[0] - a[0]) * rem; ys[k] = a[1] + (b[1] - a[1]) * rem; break; }
        d -= segLen;
      }
    }
    LUT = { xs: xs, ys: ys, n: n };
  }
  function lutAt(u, out) {
    var f = (((u % LOOP_LEN) + LOOP_LEN) % LOOP_LEN) / LUT_STEP, k = Math.floor(f), t = f - k;
    out.x = LUT.xs[k] + (LUT.xs[k + 1] - LUT.xs[k]) * t;
    out.y = LUT.ys[k] + (LUT.ys[k + 1] - LUT.ys[k]) * t;
  }
  function buildAutomation() {
    if (!LUT) buildLut();
    var rails = sampleShapes(function (G) {
      var d = G[F_DIM], t = G[F_TEXT];
      d.lineWidth = 1.1; t.lineWidth = 1.2;
      var i, a, b, dx, dy, len, nx, ny, off;
      [-1.9, 1.9].forEach(function (o) {
        off = o;
        for (i = 0; i < 3; i++) {
          a = LOOP[i]; b = LOOP[(i + 1) % 3];
          dx = b[0] - a[0]; dy = b[1] - a[1]; len = Math.hypot(dx, dy);
          nx = -dy / len * off; ny = dx / len * off;
          d.setLineDash([1, 1]);
          line(d, a[0] + nx, a[1] + ny, b[0] + nx, b[1] + ny);
        }
      });
      // knock the rails out inside nodes, draw nodes
      LOOP.forEach(function (n) {
        G[F_DIM].save(); G[F_DIM].globalCompositeOperation = 'destination-out';
        disc(G[F_DIM], n[0], n[1], NODE_R + 1.6); G[F_DIM].restore();
        t.setLineDash([]); t.lineWidth = 1.2;
        ring(t, n[0], n[1], NODE_R); disc(t, n[0], n[1], 2.1);
      });
    });
    // packets: groups of 4 dots; the lead dot of every third group is amber
    var per = 9.2, groups = Math.round(LOOP_LEN / per), g, k, pts = rails, pos = { x: 0, y: 0 };
    var packets = [];
    for (g = 0; g < groups; g++) for (k = 0; k < 4; k++) {
      var u = g * (LOOP_LEN / groups) + k * 1.0;
      lutAt(u, pos);
      packets.push({ x: pos.x, y: pos.y, f: (k === 3 && g % 3 === 0) ? F_AMBER : F_TEXT, u: u });
    }
    return pts.concat(packets);
  }

  function buildAI() {
    var layers = [[8, [20, 30, 40]], [24, [15, 25, 35, 45]], [40, [25, 35]]];
    var guides = [], pts;
    var li, a, b, ai, bi;
    for (li = 0; li < 2; li++) {
      for (ai = 0; ai < layers[li][1].length; ai++) for (bi = 0; bi < layers[li + 1][1].length; bi++) {
        guides.push(layers[li][0], layers[li][1][ai], layers[li + 1][0], layers[li + 1][1][bi]);
      }
    }
    pts = sampleShapes(function (G) {
      layers.forEach(function (L, idx) {
        var g = idx === 2 ? G[F_AMBER] : G[F_TEXT];
        L[1].forEach(function (y) { disc(g, L[0], y, 3); });
      });
    });
    return { pts: pts, guides: guides };
  }

  function buildBetter() {
    var data = [[8, 45], [12, 42], [16, 43], [20, 37], [24, 35], [28, 36], [32, 29], [35, 26], [38, 27], [42, 17]];
    return sampleShapes(function (G) {
      var t = G[F_TEXT], d = G[F_DIM], a = G[F_AMBER], i;
      d.lineWidth = 1.1; t.lineWidth = 1.5; a.lineWidth = 1.2;
      line(d, 7.5, 9, 7.5, 50.5); line(d, 7.5, 50.5, 44, 50.5);
      d.setLineDash([1, 2]);
      [18.5, 28.5, 38.5].forEach(function (y) { line(d, 8, y, 43, y); });
      t.beginPath(); t.moveTo(data[0][0], data[0][1]);
      for (i = 1; i < data.length; i++) t.lineTo(data[i][0], data[i][1]);
      t.stroke();
      disc(a, 42, 17, 2.4);
    });
  }

  function buildMap(img, K) {
    var s = (ROWS * 0.94) / IMG_H, dw = CROP_W * s, dh = IMG_H * s;
    var ox = COLS / 2 - dw / 2, oy = ROWS * 0.03;
    var W = COLS * SS, H = ROWS * SS;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(img, CROP_X, 0, CROP_W, IMG_H, ox * SS, oy * SS, dw * SS, dh * SS);
    var d = g.getImageData(0, 0, W, H).data, pts = [], cx, cy, x, y, sum;
    for (cy = 0; cy < ROWS; cy++) for (cx = 0; cx < COLS; cx++) {
      sum = 0;
      for (y = 0; y < SS; y++) for (x = 0; x < SS; x++) sum += d[(((cy * SS + y) * W) + cx * SS + x) * 4];
      if (sum / (SS * SS * 255) >= 0.45) pts.push({ x: cx + 0.5, y: cy + 0.5, f: F_TEXT });
    }
    K.SITES.forEach(function (site) {
      var p = K.project(site.lat, site.lon);
      var gx = COLS / 2 + (p.x - CROP_X - CROP_W / 2) * s, gy = oy + p.y * s;
      var best = -1, bd = 1e9, i, dd;
      for (i = 0; i < pts.length; i++) {
        if (pts[i].f === F_AMBER) continue;
        dd = (pts[i].x - gx) * (pts[i].x - gx) + (pts[i].y - gy) * (pts[i].y - gy);
        if (dd < bd) { bd = dd; best = i; }
      }
      if (best >= 0 && bd <= 6) pts[best].f = F_AMBER;
      else pts.push({ x: snapHalf(gx), y: snapHalf(gy), f: F_AMBER });
    });
    return pts;
  }

  /* ---------- assign a point set to N dots (stable, ordered), as typed arrays ---------- */
  function assign(points, N, withU) {
    var pts = points.slice().sort(function (a, b) { return (a.y - b.y) || (a.x - b.x); });
    var m = pts.length, st = {
      x: new Float32Array(N), y: new Float32Array(N), r: new Float32Array(N), f: new Uint8Array(N),
      u: withU ? new Float32Array(N).fill(-1) : null, count: m
    };
    var i, idx, last = -1, p;
    for (i = 0; i < N; i++) {
      if (!m) { st.x[i] = COLS / 2; st.y[i] = ROWS / 2; continue; }
      idx = Math.floor(i * m / N);
      p = pts[idx];
      st.x[i] = p.x; st.y[i] = p.y; st.f[i] = p.f;
      if (idx !== last) { st.r[i] = 1; last = idx; if (withU && p.u !== undefined) st.u[i] = p.u; }
    }
    return st;
  }

  /* ---------- mount ---------- */
  function mount(el, ctx) {
    var K = ctx.K, reduce = !!ctx.reduce;
    var NS = STAGES.length;
    var destroyed = false, colors = null, layout = null, bgCanvas = null;

    // DOM
    var stageBox = document.createElement('div'); stageBox.className = 'hf-stage';
    var canvas = document.createElement('canvas');
    canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', ARIA);
    stageBox.appendChild(canvas);
    var pauseBtn = document.createElement('button');
    pauseBtn.type = 'button'; pauseBtn.className = 'hf-pause';
    stageBox.appendChild(pauseBtn);
    el.appendChild(stageBox);

    // targets
    var stages = [], N = 0, built = false;
    var fx, fy, fr, ff, cx_, cy_, cr, cf, delay, ph1, ph2;     // from-snapshot + current render state
    var gw = new Float32Array(NS), gwFrom = new Float32Array(NS);
    var jFrom = 0, jCur = 0;
    var cur = IDX_BETTER, tgt = -1, shown = IDX_BETTER, morphT = 0, holdT = 0, clock = 0;
    var onScreen = true, raf = 0, last = 0, maskImg = null, maskFailed = false;
    var pos = { x: 0, y: 0 };
    var morphD = reduce ? 2.4 : MORPH, holdD = reduce ? 3.5 : HOLD, easeF = reduce ? soft : ease;
    var pktSpeed = 5, paused = false, ox, oy, vx, vy, ptrX = -1e3, ptrY = -1e3, ptrOn = false, fine = false, disturbed = false;
    var ax_ = 0, ay_ = 0;
    try { paused = localStorage.getItem(PAUSE_KEY) === '1'; } catch (e) { paused = false; }
    try { fine = !!(window.matchMedia && window.matchMedia('(pointer: fine)').matches); } catch (e2) { fine = false; }

    function build() {
      var raw = [], ai = buildAI(), i;
      raw[0] = { pts: buildOperations(), jit: reduce ? 0 : 0.28 };
      raw[1] = { pts: buildData(), jit: 0 };
      raw[2] = { pts: buildAutomation(), jit: 0, anim: true };
      raw[3] = { pts: ai.pts, jit: 0, guides: ai.guides };
      raw[4] = { pts: buildBetter(), jit: 0 };
      raw[5] = { pts: [], jit: 0, empty: true };
      var max = 0;
      raw.forEach(function (s) { max = Math.max(max, s.pts.length); });
      N = Math.max(720, Math.min(1100, max));
      for (i = 0; i < NS; i++) {
        var s = assign(raw[i].pts, N, !!raw[i].anim);
        s.jit = raw[i].jit; s.anim = !!raw[i].anim; s.guides = raw[i].guides || null; s.ready = !raw[i].empty;
        stages.push(s);
      }
      fx = new Float32Array(N); fy = new Float32Array(N); fr = new Float32Array(N); ff = new Uint8Array(N);
      cx_ = new Float32Array(N); cy_ = new Float32Array(N); cr = new Float32Array(N); cf = new Uint8Array(N);
      ox = new Float32Array(N); oy = new Float32Array(N); vx = new Float32Array(N); vy = new Float32Array(N);
      delay = new Float32Array(N); ph1 = new Float32Array(N); ph2 = new Float32Array(N);
      var r = rng(11);
      for (i = 0; i < N; i++) { delay[i] = (i / N) * 0.45; ph1[i] = r() * 6.283; ph2[i] = r() * 6.283; }
      built = true;
    }
    function installMap(img) {
      if (!built) return;
      var s = assign(buildMap(img, K), N, false);
      s.jit = 0; s.anim = false; s.guides = null; s.ready = true;
      stages[IDX_MAP] = s;
    }

    function snapshot() {
      fx.set(cx_); fy.set(cy_); fr.set(cr); ff.set(cf);
      gwFrom.set(gw); jFrom = jCur;
    }
    function go(i, user) {
      if (!built || !stages[i].ready || (i === shown && tgt < 0 && cur === i)) return;
      if (i === shown && tgt === i) return;
      shown = i;
      snapshot();
      tgt = i; morphT = 0; holdT = 0;
      sync();
    }
    function snapTo(i) {
      var S = stages[i], k;
      cur = i; tgt = -1;
      for (k = 0; k < NS; k++) gw[k] = k === i ? 1 : 0;
      jCur = S.jit;
      compute(0);
      draw();
    }
    function nextReady(from) {
      var i = from;
      for (var n = 0; n < NS; n++) { i = (i + 1) % NS; if (stages[i].ready) return i; }
      return from;
    }

    function stepAnim(S) {
      if (!S.anim) return;
      var i, u = S.u;
      for (i = 0; i < N; i++) {
        if (u[i] < 0) continue;
        lutAt(u[i] + clock * pktSpeed, pos);
        S.x[i] = pos.x; S.y[i] = pos.y;
      }
    }

    /* fill cur* arrays for the current moment */
    function compute(time) {
      var S = stages[tgt >= 0 ? tgt : cur], i, te, m = 0, mm;
      if (tgt >= 0) {
        m = Math.min(1, morphT / morphD);
        mm = easeF(m);
        for (i = 0; i < NS; i++) gw[i] = lerp(gwFrom[i], i === tgt ? 1 : 0, mm);
        jCur = lerp(jFrom, S.jit, mm);
      }
      stepAnim(S);
      var sx = S.x, sy = S.y, sr = S.r, sf = S.f;
      var jit = jCur, ja = 0;
      for (i = 0; i < N; i++) {
        if (tgt >= 0) {
          te = (m - delay[i]) / 0.55; te = te <= 0 ? 0 : te >= 1 ? 1 : easeF(te);
          cx_[i] = fx[i] + (sx[i] - fx[i]) * te;
          cy_[i] = fy[i] + (sy[i] - fy[i]) * te;
          cr[i] = fr[i] + (sr[i] - fr[i]) * te;
          cf[i] = te < 0.5 ? ff[i] : sf[i];
        } else {
          cx_[i] = sx[i]; cy_[i] = sy[i]; cr[i] = sr[i]; cf[i] = sf[i];
        }
        if (jit > 0.001) {
          cx_[i] += Math.sin(time * 1.9 + ph1[i]) * jit;
          cy_[i] += Math.cos(time * 1.6 + ph2[i]) * jit;
        }
      }
    }

    /* ---------- drawing ---------- */
    function readColors() {
      var cs = getComputedStyle(document.documentElement);
      function v(n, f) { return (cs.getPropertyValue(n) || '').trim() || f; }
      colors = { text: v('--text', '#F4F4F5'), faint: v('--faint', '#71717A'), amber: v('--amber', '#E3B341') };
    }
    function measure() {
      var w = el.clientWidth || 300;
      var mh = parseFloat(getComputedStyle(el).getPropertyValue('--heroflow-max-h'));
      if (mh > 0 && w * ASPECT > mh) w = mh / ASPECT;
      var cell = w / COLS;
      return { w: w, h: cell * ROWS, cell: cell, dpr: Math.min(window.devicePixelRatio || 1, 3) };
    }
    function buildBg() {
      bgCanvas = document.createElement('canvas');
      bgCanvas.width = canvas.width; bgCanvas.height = canvas.height;
      var g = bgCanvas.getContext('2d'), s = layout.cell * layout.dpr, x, y, r = Math.max(0.6, s * 0.09);
      g.fillStyle = colors.faint; g.globalAlpha = 0.3;
      g.beginPath();
      for (y = 0; y < ROWS; y++) for (x = 0; x < COLS; x++) {
        g.moveTo((x + 0.5) * s + r, (y + 0.5) * s); g.arc((x + 0.5) * s, (y + 0.5) * s, r, 0, 6.2832);
      }
      g.fill();
    }
    function resize() {
      if (destroyed || !built) return;
      readColors();
      layout = measure();
      pktSpeed = reduce ? Math.min(5, 36 / layout.cell) : 5;
      canvas.width = Math.round(layout.w * layout.dpr);
      canvas.height = Math.round(layout.h * layout.dpr);
      canvas.style.width = layout.w + 'px'; canvas.style.height = layout.h + 'px';
      buildBg();
      draw();
    }
    function recolor() { if (destroyed || !built) return; readColors(); buildBg(); draw(); }

    function draw() {
      if (!layout || !colors) return;
      var g = canvas.getContext('2d'), s = layout.cell * layout.dpr, i, r0 = layout.cell * 0.34 * layout.dpr;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.drawImage(bgCanvas, 0, 0);
      // guide lines (AI connections), faded by stage weight
      var gi, G = stages[IDX_AI].guides, w = gw[IDX_AI];
      if (w > 0.01) {
        g.strokeStyle = colors.faint; g.lineWidth = Math.max(1, layout.dpr * 0.8); g.globalAlpha = 0.34 * w;
        g.beginPath();
        for (gi = 0; gi < G.length; gi += 4) { g.moveTo(G[gi] * s, G[gi + 1] * s); g.lineTo(G[gi + 2] * s, G[gi + 3] * s); }
        g.stroke();
      }
      // pulse position for the AI network (left to right, sweeping the whole width)
      var pulse = -99, pw = 0;
      if (w > 0.01) { pulse = 4 + ((clock * (reduce ? 0.3 : 0.55)) % 1.35) * 36; pw = w; }
      if (w > 0.01 && pulse > -99) {
        // light up connections near the pulse
        g.strokeStyle = colors.text; g.lineWidth = Math.max(1, layout.dpr * 1.1);
        for (gi = 0; gi < G.length; gi += 4) {
          var mx = (G[gi] + G[gi + 2]) / 2, d = Math.abs(mx - pulse);
          if (d > 8) continue;
          g.globalAlpha = 0.45 * pw * (1 - d / 8);
          g.beginPath(); g.moveTo(G[gi] * s, G[gi + 1] * s); g.lineTo(G[gi + 2] * s, G[gi + 3] * s); g.stroke();
        }
      }
      // dots: three batches by flavour
      var qx, qy, TAU = 6.2832, flavours = [F_DIM, F_TEXT, F_AMBER], fi, f, rr, px;
      var fills = [colors.faint, colors.text, colors.amber], alphas = [0.55, 0.92, 1];
      for (fi = 0; fi < 3; fi++) {
        f = flavours[fi];
        g.globalAlpha = alphas[fi]; g.fillStyle = f === F_DIM ? colors.faint : f === F_TEXT ? colors.text : colors.amber;
        g.beginPath();
        for (i = 0; i < N; i++) {
          if (cf[i] !== f || cr[i] < 0.02) continue;
          rr = r0 * cr[i] * (1 + 0.06 * Math.sin(clock * 1.3 + ph2[i]));
          if (pw > 0) { px = Math.abs(cx_[i] - pulse); if (px < 5) rr *= 1 + 0.5 * pw * (1 - px / 5); }
          qx = (cx_[i] + ox[i]) * s; qy = (cy_[i] + oy[i]) * s;
          g.moveTo(qx + rr, qy); g.arc(qx, qy, rr, 0, TAU);
        }
        g.fill();
      }
      g.globalAlpha = 1;
    }

    /* ---------- loop ---------- */
    function autoOn() { return !paused && onScreen && !document.hidden; }
    function stepPointer(dt) {
      var i, R = PUSH_PX / layout.cell, R2 = R * R, dx, dy, d2, d, f, k = 40, c = 11, any = false;
      if (dt > 0.033) dt = 0.033;
      for (i = 0; i < N; i++) {
        ax_ = 0; ay_ = 0;
        if (ptrOn) {
          dx = cx_[i] + ox[i] - ptrX; dy = cy_[i] + oy[i] - ptrY; d2 = dx * dx + dy * dy;
          if (d2 < R2 && d2 > 1e-6) { d = Math.sqrt(d2); f = 90 * (1 - d / R) / d; ax_ = dx * f; ay_ = dy * f; }
        }
        vx[i] += (ax_ - k * ox[i] - c * vx[i]) * dt;
        vy[i] += (ay_ - k * oy[i] - c * vy[i]) * dt;
        ox[i] += vx[i] * dt; oy[i] += vy[i] * dt;
        if (ox[i] > 0.003 || ox[i] < -0.003 || oy[i] > 0.003 || oy[i] < -0.003 || vx[i] > 0.01 || vx[i] < -0.01 || vy[i] > 0.01 || vy[i] < -0.01) any = true;
        else { ox[i] = 0; oy[i] = 0; vx[i] = 0; vy[i] = 0; }
      }
      disturbed = any;
    }
    function clearPointer() { var i; for (i = 0; i < N; i++) { ox[i] = 0; oy[i] = 0; vx[i] = 0; vy[i] = 0; } disturbed = false; }
    function frame(ts) {
      raf = 0;
      if (destroyed || !onScreen || document.hidden) { last = 0; return; }
      var dt = last ? Math.min(0.1, (ts - last) / 1000) : 0;
      last = ts;
      if (paused) dt = 0;
      clock += dt;
      if (tgt >= 0) {
        morphT += dt;
        if (morphT >= morphD) {
          cur = tgt; tgt = -1; holdT = 0;
          var k; for (k = 0; k < NS; k++) gw[k] = k === cur ? 1 : 0;
          jCur = stages[cur].jit;
        }
      } else if (autoOn()) {
        holdT += dt;
        if (holdT >= holdD) go(nextReady(cur), false);
      }
      compute(clock);
      if (!paused && fine && (ptrOn || disturbed)) stepPointer(dt);
      draw();
      if (paused) { last = 0; return; }
      raf = requestAnimationFrame(frame);
    }
    function sync() {
      if (destroyed || raf || !built) return;
      if (onScreen && !document.hidden) raf = requestAnimationFrame(frame);
    }
    function stopLoop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } last = 0; }

    // controls
    function renderPause() {
      pauseBtn.innerHTML = paused ? ICON_PLAY : ICON_PAUSE;
      pauseBtn.setAttribute('aria-label', paused ? 'Play animation' : 'Pause animation');
      pauseBtn.setAttribute('aria-pressed', paused ? 'true' : 'false');
    }
    renderPause();
    pauseBtn.addEventListener('click', function () {
      paused = !paused;
      try { localStorage.setItem(PAUSE_KEY, paused ? '1' : '0'); } catch (e) { /* ignore */ }
      renderPause();
      if (paused) { clearPointer(); compute(clock); draw(); } else { holdT = 0; last = 0; sync(); }
    });
    function onMove(e) {
      if (!fine || paused || (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen')) return;
      var rc = canvas.getBoundingClientRect();
      ptrX = (e.clientX - rc.left) / layout.cell; ptrY = (e.clientY - rc.top) / layout.cell; ptrOn = true;
      sync();
    }
    function onLeave() { ptrOn = false; sync(); }
    canvas.addEventListener('pointermove', onMove); canvas.addEventListener('pointerleave', onLeave);
    // events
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

    // start
    build();
    shown = IDX_BETTER;
    cur = paused ? IDX_BETTER : IDX_OPS; shown = cur;
    readColors(); layout = measure();
    canvas.width = Math.round(layout.w * layout.dpr); canvas.height = Math.round(layout.h * layout.dpr);
    canvas.style.width = layout.w + 'px'; canvas.style.height = layout.h + 'px';
    buildBg();
    snapTo(cur);
    sync();

    var imgEl = new Image();
    imgEl.onload = function () {
      if (destroyed) return;
      maskImg = imgEl;
      installMap(imgEl);
      if (cur === IDX_MAP && tgt < 0) snapTo(IDX_MAP);
    };
    imgEl.onerror = function () { maskFailed = true; };
    imgEl.src = MASK_SRC;

    return {
      update: function () { resize(); },
      destroy: function () {
        destroyed = true; stopLoop(); clearTimeout(resizeTimer);
        if (ro) ro.disconnect(); else window.removeEventListener('resize', schedule);
        if (mo) mo.disconnect();
        if (io) io.disconnect();
        if (mql) { if (mql.removeEventListener) mql.removeEventListener('change', recolor); else if (mql.removeListener) mql.removeListener(recolor); }
        document.removeEventListener('visibilitychange', onVis);
        canvas.removeEventListener('pointermove', onMove); canvas.removeEventListener('pointerleave', onLeave);
        if (stageBox.parentNode) stageBox.parentNode.removeChild(stageBox);
      }
    };
  }

  return { STAGES: STAGES, ease: ease, lerp: lerp, resample: resample, gridPoints: gridPoints, mount: mount };
});
