/* heroflow: one living system that shows the headline as a process.
   Work items are born messy (operations), snap into a data grid, ride an automated pipeline, are routed
   through a small AI network, and land on a live chart. Click automation or AI to switch them off and
   watch the backlog build. The simulation (createSim / simStep) is pure and tested under Node. */
(function (root, factory) {
  var m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else { root.KVCG = root.KVCG || {}; root.KVCG.heroflow = m; }
})(typeof self !== 'undefined' ? self : this, function () {
  var STAGES = ['operations', 'data', 'automation', 'AI', 'better'];
  var NOTES = [
    'work arrives messy, by hand',
    'items snap into structured rows',
    'automation on: rows drain on a pipeline (click: off)',
    'AI on: routes items, flags anomalies (click: off)',
    'throughput and manual steps removed, live'
  ];
  var NOTES_OFF = [null, null, 'automation off: items queue up (click: on)', 'AI off: anomalies slip through (click: on)', null];
  var IDLE_NOTE = 'hover a stage; click automation or AI';
  var ARIA = 'Live animation of the headline as a process: work items arrive messy in operations, snap into a data grid, ride an automated pipeline, are routed through an AI network, and land on a rising line chart. Clicking automation or AI switches it off and a backlog builds.';

  /* ---------- geometry (grid units, canvas is 48 x 60) ---------- */
  var W = 48, H = 60, ASPECT = H / W;
  var BANDS = [0, 9, 24, 34, 46, 60];
  var GC = 8, GR = 3, NCELL = GC * GR, CELL_X0 = 8, CELL_DX = 32 / 7, CELL_Y0 = 13.2, CELL_DY = 2.7;
  var BCOLS = 18, BROWS = 3, NSLOT = BCOLS * BROWS;
  var PL = [[6, 28.4], [42, 28.4], [42, 32.6], [6, 32.6]], SEG = [36, 4.2, 36], PLEN = 76.2;
  var NODE_X = [12, 24, 36, 8, 19, 30, 40, 16, 32];
  var NODE_Y = [38.6, 38.6, 38.6, 41.6, 41.6, 41.6, 41.6, 44.4, 44.4];
  var CH_N = 36, CH_X0 = 8, CH_X1 = 40, CH_YT = 52.4, CH_YB = 58.8, CH_SPAN = 110, SAMPLE_DT = 0.6;
  var POOL = 220;
  var OPS = 1, TOCELL = 2, INCELL = 3, TOBACK = 4, INBACK = 5, MERGE = 6, PIPE = 7, TOAI = 8, TOCHART = 9;
  var PICK_RATE = { spawn: 6, drainAuto: 8, drainManual: 0.7, pBad: 0.14 };

  /* ---------- pure helpers ---------- */
  function ease(t) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function fmt(n) {
    var s = String(Math.max(0, Math.round(n))), out = '', i;
    for (i = 0; i < s.length; i++) { if (i && (s.length - i) % 3 === 0) out += ','; out += s.charAt(i); }
    return out;
  }
  function rnd(S) {
    S.rs = (S.rs + 0x6D2B79F5) >>> 0;
    var t = S.rs;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function cellX(c) { return CELL_X0 + (c % GC) * CELL_DX; }
  function cellY(c) { return CELL_Y0 + Math.floor(c / GC) * CELL_DY; }
  function slotX(k) { return 6 + (k % BCOLS) * (36 / (BCOLS - 1)); }
  function slotY(k) { return 20.9 + Math.floor(k / BCOLS) * 1.4; }
  var PX = 0, PY = 0;                                      // scratch output of pathPos
  function pathPos(u) {
    if (u < SEG[0]) { PX = PL[0][0] + u; PY = PL[0][1]; }
    else if (u < SEG[0] + SEG[1]) { PX = PL[1][0]; PY = PL[1][1] + (u - SEG[0]); }
    else { PX = PL[2][0] - (u - SEG[0] - SEG[1]); PY = PL[2][1]; }
  }
  function bandOf(y) {
    for (var b = 0; b < 5; b++) if (y < BANDS[b + 1]) return b;
    return 4;
  }

  /* ---------- simulation ---------- */
  function createSim(seed) {
    var S = {
      time: 0, rs: ((seed >>> 0) || 1), spawnAcc: 0, drainAcc: 0, seq: 0, belt: 0, sampleT: 0, cum: 0,
      processed: 0, caught: 0, missed: 0, remW: 0, totW: 0, headPulse: 0, freeTop: POOL,
      nOps: 0, nCell: 0, nBack: 0, nPipe: 0,
      x: new Float32Array(POOL), y: new Float32Array(POOL), wx: new Float32Array(POOL), wy: new Float32Array(POOL),
      t: new Float32Array(POOL), u: new Float32Array(POOL), age: new Float32Array(POOL),
      st: new Uint8Array(POOL), leg: new Uint8Array(POOL), bad: new Uint8Array(POOL), flag: new Uint8Array(POOL),
      auto: new Uint8Array(POOL), aiu: new Uint8Array(POOL), r1: new Uint8Array(POOL), r2: new Uint8Array(POOL), r3: new Uint8Array(POOL),
      cellOf: new Int16Array(POOL), slotOf: new Int16Array(POOL), seqOf: new Int32Array(POOL), freeStk: new Int16Array(POOL),
      cellOcc: new Int16Array(NCELL).fill(-1), slotOcc: new Int16Array(NSLOT).fill(-1),
      lit: new Float32Array(20), series: new Float32Array(CH_N)
    };
    for (var i = 0; i < POOL; i++) S.freeStk[i] = POOL - 1 - i;
    return S;
  }

  function spawn(S) {
    if (!S.freeTop) return;
    var i = S.freeStk[--S.freeTop];
    S.x[i] = 4 + rnd(S) * 40; S.y[i] = 3.2 + rnd(S) * 5; S.wx[i] = 0; S.wy[i] = 0;
    S.st[i] = OPS; S.t[i] = 1.2 + rnd(S) * 1.6; S.age[i] = 0; S.leg[i] = 0;
    S.bad[i] = rnd(S) < PICK_RATE.pBad ? 1 : 0; S.flag[i] = 0; S.auto[i] = 0; S.aiu[i] = 0;
    S.seqOf[i] = S.seq++;
  }

  function stepTo(S, i, tx, ty, vmax, dt) {
    var dx = tx - S.x[i], dy = ty - S.y[i], d = Math.sqrt(dx * dx + dy * dy);
    var step = vmax * (0.35 + Math.min(1, d / 2.5) * 0.65) * dt;
    if (d < 0.06 || d <= step) { S.x[i] = tx; S.y[i] = ty; return true; }
    S.x[i] += dx / d * step; S.y[i] += dy / d * step;
    return false;
  }
  function easeTo(S, i, tx, ty, k) {
    var dx = tx - S.x[i], dy = ty - S.y[i];
    S.x[i] += dx * k; S.y[i] += dy * k;
    return Math.abs(dx) + Math.abs(dy) < 0.07;
  }
  function headY(S) {
    var v = (S.series[CH_N - 1] - S.series[0]) / CH_SPAN;
    return CH_YB - (v < 0 ? 0 : v > 1 ? 1 : v) * (CH_YB - CH_YT);
  }
  function chartY(S, k) {
    var v = (S.series[k] - S.series[0]) / CH_SPAN;
    return CH_YB - (v < 0 ? 0 : v > 1 ? 1 : v) * (CH_YB - CH_YT);
  }
  function freeCell(S) {
    for (var c = 0; c < NCELL; c++) if (S.cellOcc[c] < 0) return c;
    return -1;
  }
  function freeSlot(S) {
    for (var k = 0; k < NSLOT; k++) if (S.slotOcc[k] < 0) return k;
    return -1;
  }
  function complete(S, i) {
    var removed = (S.auto[i] ? 2 : 0) + (S.aiu[i] ? 1 : 0);
    S.processed++; S.cum++;
    S.totW = S.totW * 0.96 + 3; S.remW = S.remW * 0.96 + removed;
    if (S.bad[i] && !S.flag[i]) S.missed++;
    S.headPulse = 1;
    S.st[i] = 0; S.freeStk[S.freeTop++] = i;
  }
  function removedPct(S) { return S.totW > 0 ? Math.round(100 * S.remW / S.totW) : 0; }

  /* o = { automation: bool, ai: bool, reduce: bool }; advances the whole system by dt seconds. */
  function simStep(S, dt, o) {
    var sp = o.reduce ? 0.6 : 1, auto = !!o.automation, ai = !!o.ai, wf = o.reduce ? 0.35 : 1;
    var i, c, k, st, nOps = 0, nCell = 0, nBack = 0, nPipe = 0, tx, ty, kk, best, bi;
    S.time += dt;
    if (S.nOps < 22) {
      S.spawnAcc += PICK_RATE.spawn * sp * dt;
      while (S.spawnAcc >= 1) { S.spawnAcc -= 1; spawn(S); }
    } else if (S.spawnAcc > 1) S.spawnAcc = 1;

    for (i = 0; i < POOL; i++) {
      st = S.st[i];
      if (!st) continue;
      S.age[i] += dt;
      if (st === OPS) {
        nOps++;
        S.wx[i] += (rnd(S) - 0.5) * 60 * dt * wf - S.wx[i] * 2 * dt;
        S.wy[i] += (rnd(S) - 0.5) * 60 * dt * wf - S.wy[i] * 2 * dt;
        S.x[i] += S.wx[i] * dt; S.y[i] += S.wy[i] * dt;
        if (S.x[i] < 3) { S.x[i] = 3; S.wx[i] = -S.wx[i]; } else if (S.x[i] > 45) { S.x[i] = 45; S.wx[i] = -S.wx[i]; }
        if (S.y[i] < 3.2) { S.y[i] = 3.2; S.wy[i] = -S.wy[i]; } else if (S.y[i] > 8.4) { S.y[i] = 8.4; S.wy[i] = -S.wy[i]; }
        S.t[i] -= dt;
        if (S.t[i] <= 0) {
          c = freeCell(S);
          if (c >= 0) { S.cellOcc[c] = i; S.cellOf[i] = c; S.st[i] = TOCELL; }
          else {
            k = freeSlot(S);
            if (k >= 0) { S.slotOcc[k] = i; S.slotOf[i] = k; S.st[i] = TOBACK; } else S.t[i] = 0.4;
          }
        }
      } else if (st === TOCELL) {
        nCell++;
        c = S.cellOf[i];
        if (easeTo(S, i, cellX(c), cellY(c), Math.min(1, dt * 7))) { S.x[i] = cellX(c); S.y[i] = cellY(c); S.st[i] = INCELL; S.t[i] = 0; }
      } else if (st === INCELL) {
        nCell++; S.t[i] += dt;
      } else if (st === TOBACK) {
        nBack++;
        k = S.slotOf[i];
        if (easeTo(S, i, slotX(k), slotY(k), Math.min(1, dt * 5))) { S.x[i] = slotX(k); S.y[i] = slotY(k); S.st[i] = INBACK; }
      } else if (st === INBACK) {
        nBack++;
      } else if (st === MERGE) {
        nPipe++;
        if (stepTo(S, i, PL[0][0], PL[0][1], (S.auto[i] ? 34 : 7) * sp, dt)) { S.st[i] = PIPE; S.u[i] = 0; }
      } else if (st === PIPE) {
        nPipe++;
        S.u[i] += (auto ? 17 : 3.2) * sp * dt;
        if (S.u[i] >= PLEN) {
          S.x[i] = PL[3][0]; S.y[i] = PL[3][1];
          S.st[i] = TOAI;
          if (ai) { S.aiu[i] = 1; S.leg[i] = 0; S.r1[i] = Math.floor(rnd(S) * 3); S.r2[i] = Math.floor(rnd(S) * 4); S.r3[i] = Math.floor(rnd(S) * 2); }
          else { S.aiu[i] = 0; S.leg[i] = 9; }
        } else { pathPos(S.u[i]); S.x[i] = PX; S.y[i] = PY; }
      } else if (st === TOAI) {
        nPipe++;
        k = S.leg[i];
        if (k === 0) { tx = NODE_X[S.r1[i]]; ty = NODE_Y[S.r1[i]]; }
        else if (k === 1) { tx = NODE_X[3 + S.r2[i]]; ty = NODE_Y[3 + S.r2[i]]; }
        else if (k === 2) { tx = NODE_X[7 + S.r3[i]]; ty = NODE_Y[7 + S.r3[i]]; }
        else { tx = 4.5; ty = 45.4; }
        if (stepTo(S, i, tx, ty, 15 * sp, dt)) {
          if (k === 0) { S.lit[S.r1[i] * 4 + S.r2[i]] = 1; S.leg[i] = 1; }
          else if (k === 1) {
            S.lit[12 + S.r2[i] * 2 + S.r3[i]] = 1; S.leg[i] = 2;
            if (S.bad[i] && !S.flag[i]) { S.flag[i] = 1; S.caught++; }
          } else S.st[i] = TOCHART;
        }
      } else if (st === TOCHART) {
        nPipe++;
        if (stepTo(S, i, CH_X1, headY(S), 18 * sp, dt)) { complete(S, i); nPipe--; }
      }
    }

    // drain the grid row by row
    S.drainAcc += (auto ? PICK_RATE.drainAuto + (S.nBack > 0 ? 4 : 0) : PICK_RATE.drainManual) * sp * dt;
    if (S.drainAcc > 2) S.drainAcc = 2;
    while (S.drainAcc >= 1) {
      bi = -1;
      for (c = 0; c < NCELL; c++) {
        k = S.cellOcc[c];
        if (k >= 0 && S.st[k] === INCELL && S.t[k] > 1.3) { bi = c; break; }
      }
      if (bi < 0) { S.drainAcc = 1; break; }
      k = S.cellOcc[bi]; S.cellOcc[bi] = -1; S.st[k] = MERGE; S.auto[k] = auto ? 1 : 0;
      S.drainAcc -= 1;
    }
    // promote the oldest backlog item into any free cell
    for (;;) {
      c = freeCell(S);
      if (c < 0) break;
      best = 2147483647; bi = -1;
      for (k = 0; k < NSLOT; k++) {
        kk = S.slotOcc[k];
        if (kk >= 0 && S.st[kk] === INBACK && S.seqOf[kk] < best) { best = S.seqOf[kk]; bi = k; }
      }
      if (bi < 0) break;
      kk = S.slotOcc[bi]; S.slotOcc[bi] = -1; S.cellOcc[c] = kk; S.cellOf[kk] = c; S.st[kk] = TOCELL;
    }

    S.belt += (auto ? 17 : 3.2) * sp * dt;
    S.sampleT += dt;
    while (S.sampleT >= SAMPLE_DT) { S.sampleT -= SAMPLE_DT; S.series.copyWithin(0, 1); S.series[CH_N - 1] = S.cum; }
    for (i = 0; i < 20; i++) { S.lit[i] -= dt * 1.6; if (S.lit[i] < 0) S.lit[i] = 0; }
    S.headPulse = Math.max(0, S.headPulse - dt * 2.5);
    S.nOps = nOps; S.nCell = nCell; S.nBack = nBack; S.nPipe = nPipe;
  }

  /* ---------- mount ---------- */
  var PAUSE_KEY = 'kvc-hero-paused', PUSH_PX = 48;
  var ICON_PAUSE = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/></svg>';
  var ICON_PLAY = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>';

  function mount(el, ctx) {
    var reduce = !!ctx.reduce;
    var destroyed = false, colors = null, layout = null, statCanvas = null;
    var S = createSim(20260714);
    var opts = { automation: true, ai: true, reduce: reduce };
    var paused = false, onScreen = true, raf = 0, last = 0, clockR = 0, fine = false;
    var hoverBand = -1, focusBand = -1, touchTimer = 0, noteText = '';
    var ox = new Float32Array(POOL), oy = new Float32Array(POOL), vx = new Float32Array(POOL), vy = new Float32Array(POOL);
    var ptrX = -1e3, ptrY = -1e3, ptrOn = false, disturbed = false, ax_ = 0, ay_ = 0;
    try { paused = localStorage.getItem(PAUSE_KEY) === '1'; } catch (e) { paused = false; }
    try { fine = !!(window.matchMedia && window.matchMedia('(pointer: fine)').matches); } catch (e2) { fine = false; }

    // DOM
    var stageBox = document.createElement('div'); stageBox.className = 'hf-stage';
    var canvas = document.createElement('canvas');
    canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', ARIA); canvas.tabIndex = 0;
    var pauseBtn = document.createElement('button');
    pauseBtn.type = 'button'; pauseBtn.className = 'hf-pause';
    stageBox.appendChild(canvas); stageBox.appendChild(pauseBtn);
    var note = document.createElement('p'); note.className = 'hf-note'; note.setAttribute('aria-hidden', 'true');
    var live = document.createElement('div'); live.className = 'hf-sr'; live.setAttribute('aria-live', 'polite'); live.setAttribute('role', 'status');
    el.appendChild(stageBox); el.appendChild(note); el.appendChild(live);

    /* ---- notes and announcements ---- */
    function noteFor(b) {
      if (b < 0) return IDLE_NOTE;
      if (b === 2 && !opts.automation) return NOTES_OFF[2];
      if (b === 3 && !opts.ai) return NOTES_OFF[3];
      return NOTES[b];
    }
    function refreshNote() {
      var t = noteFor(hoverBand >= 0 ? hoverBand : focusBand);
      if (t !== noteText) { noteText = t; note.textContent = t; }
    }
    function announce(t) { live.textContent = ''; live.textContent = t; }
    function toggle(b) {
      if (b === 2) {
        opts.automation = !opts.automation;
        announce(opts.automation ? 'Automation on: the backlog clears' : 'Automation off: items queue up');
      } else if (b === 3) {
        opts.ai = !opts.ai;
        announce(opts.ai ? 'AI on: anomalies are flagged' : 'AI off: anomalies pass through unflagged');
      } else return;
      refreshNote();
      if (paused) draw();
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
      var g = c.getContext('2d'), s = layout.cell * layout.dpr, dpr = layout.dpr, x, y, k, a, b, r;
      statCanvas = c;
      // background dot grid
      g.fillStyle = colors.faint; g.globalAlpha = 0.28;
      r = Math.max(0.6, s * 0.09);
      g.beginPath();
      for (y = 0; y < H; y++) for (x = 0; x < W; x++) { g.moveTo((x + 0.5) * s + r, (y + 0.5) * s); g.arc((x + 0.5) * s, (y + 0.5) * s, r, 0, 6.2832); }
      g.fill();
      g.strokeStyle = colors.faint; g.lineWidth = Math.max(1, dpr); g.lineJoin = 'round'; g.lineCap = 'round';
      // band separators
      g.globalAlpha = 0.4; g.setLineDash([2 * dpr, 4 * dpr]);
      for (k = 1; k < 5; k++) { g.beginPath(); g.moveTo(0, BANDS[k] * s); g.lineTo(c.width, BANDS[k] * s); g.stroke(); }
      g.setLineDash([]);
      // data table cells
      g.globalAlpha = 0.55;
      for (k = 0; k < NCELL; k++) {
        a = (cellX(k) - 1.9) * s; b = (cellY(k) - 1.0) * s;
        g.beginPath();
        if (g.roundRect) g.roundRect(a, b, 3.8 * s, 2.0 * s, 0.5 * s); else g.rect(a, b, 3.8 * s, 2.0 * s);
        g.stroke();
      }
      // conveyor belt + nodes
      g.globalAlpha = 0.1; g.strokeStyle = colors.text; g.lineWidth = 2.2 * s;
      g.beginPath(); g.moveTo(PL[0][0] * s, PL[0][1] * s);
      for (k = 1; k < 4; k++) g.lineTo(PL[k][0] * s, PL[k][1] * s);
      g.stroke();
      g.strokeStyle = colors.faint; g.lineWidth = Math.max(1, dpr); g.globalAlpha = 0.85;
      [[15, 28.4], [42, 30.5], [15, 32.6]].forEach(function (n) { g.beginPath(); g.arc(n[0] * s, n[1] * s, 1.3 * s, 0, 6.2832); g.stroke(); });
      // AI links and nodes
      g.globalAlpha = 0.22;
      g.beginPath();
      for (a = 0; a < 3; a++) for (b = 0; b < 4; b++) { g.moveTo(NODE_X[a] * s, NODE_Y[a] * s); g.lineTo(NODE_X[3 + b] * s, NODE_Y[3 + b] * s); }
      for (a = 0; a < 4; a++) for (b = 0; b < 2; b++) { g.moveTo(NODE_X[3 + a] * s, NODE_Y[3 + a] * s); g.lineTo(NODE_X[7 + b] * s, NODE_Y[7 + b] * s); }
      g.stroke();
      g.globalAlpha = 0.85;
      for (k = 0; k < 9; k++) { g.beginPath(); g.arc(NODE_X[k] * s, NODE_Y[k] * s, 1.15 * s, 0, 6.2832); g.stroke(); }
      // chart axes and gridlines
      g.globalAlpha = 0.55;
      g.beginPath(); g.moveTo((CH_X0 - 0.5) * s, (CH_YT - 0.5) * s); g.lineTo((CH_X0 - 0.5) * s, (CH_YB + 0.6) * s); g.lineTo((CH_X1 + 1.5) * s, (CH_YB + 0.6) * s); g.stroke();
      g.globalAlpha = 0.3; g.setLineDash([1 * dpr, 4 * dpr]);
      g.beginPath(); g.moveTo(CH_X0 * s, (CH_YT + (CH_YB - CH_YT) * 0.5) * s); g.lineTo(CH_X1 * s, (CH_YT + (CH_YB - CH_YT) * 0.5) * s); g.stroke();
      g.setLineDash([]);
    }
    function resize() {
      if (destroyed) return;
      readColors();
      layout = measure();
      canvas.width = Math.round(layout.w * layout.dpr); canvas.height = Math.round(layout.h * layout.dpr);
      canvas.style.width = layout.w + 'px'; canvas.style.height = layout.h + 'px';
      buildStatic();
      draw();
    }
    function recolor() { if (destroyed || !layout) return; readColors(); buildStatic(); draw(); }

    function draw() {
      if (!layout || !colors) return;
      var g = canvas.getContext('2d'), s = layout.cell * layout.dpr, dpr = layout.dpr, i, k, r0 = layout.cell * 0.4 * dpr;
      var hb = hoverBand >= 0 ? hoverBand : focusBand, TAU = 6.2832, qx, qy, rr, b, pass, f;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.drawImage(statCanvas, 0, 0);
      if (hoverBand >= 0) {
        g.globalAlpha = 0.05; g.fillStyle = colors.text;
        g.fillRect(0, BANDS[hoverBand] * s, canvas.width, (BANDS[hoverBand + 1] - BANDS[hoverBand]) * s);
      }
      if (focusBand >= 0) {
        g.globalAlpha = 0.85; g.strokeStyle = colors.text; g.lineWidth = 1.5 * dpr;
        g.strokeRect(2 * dpr, BANDS[focusBand] * s + 2 * dpr, canvas.width - 4 * dpr, (BANDS[focusBand + 1] - BANDS[focusBand]) * s - 4 * dpr);
      }
      // lit AI links
      g.strokeStyle = colors.text; g.lineWidth = Math.max(1, dpr * 1.2);
      for (k = 0; k < 20; k++) {
        if (S.lit[k] < 0.03) continue;
        var a0, b0;
        if (k < 12) { a0 = (k / 4) | 0; b0 = 3 + (k % 4); } else { a0 = 3 + (((k - 12) / 2) | 0); b0 = 7 + ((k - 12) % 2); }
        g.globalAlpha = 0.75 * S.lit[k];
        g.beginPath(); g.moveTo(NODE_X[a0] * s, NODE_Y[a0] * s); g.lineTo(NODE_X[b0] * s, NODE_Y[b0] * s); g.stroke();
      }
      // moving belt marks
      g.fillStyle = colors.faint; g.globalAlpha = 0.55; g.beginPath();
      for (k = 0; k < 30; k++) {
        pathPos((k * PLEN / 30 + S.belt) % PLEN);
        g.moveTo(PX * s + r0 * 0.4, PY * s); g.arc(PX * s, PY * s, r0 * 0.4, 0, TAU);
      }
      g.fill();
      // chart line and dots
      var cx0, cy0, cx1, cy1;
      g.strokeStyle = colors.faint; g.lineWidth = Math.max(1, dpr); g.globalAlpha = 0.5; g.beginPath();
      for (k = 0; k < CH_N; k++) {
        cx1 = (CH_X0 + k * (CH_X1 - CH_X0) / (CH_N - 1)) * s; cy1 = chartY(S, k) * s;
        if (k) g.lineTo(cx1, cy1); else g.moveTo(cx1, cy1);
      }
      g.stroke();
      g.fillStyle = colors.text; g.globalAlpha = hb === 4 ? 1 : 0.85; g.beginPath();
      for (k = 0; k < CH_N - 1; k++) {
        cx1 = (CH_X0 + k * (CH_X1 - CH_X0) / (CH_N - 1)) * s; cy1 = chartY(S, k) * s;
        g.moveTo(cx1 + r0 * 0.7, cy1); g.arc(cx1, cy1, r0 * 0.7, 0, TAU);
      }
      g.fill();
      cx1 = CH_X1 * s; cy1 = chartY(S, CH_N - 1) * s;
      g.fillStyle = colors.amber; g.globalAlpha = 1; g.beginPath(); g.arc(cx1, cy1, r0 * (1.25 + 0.5 * S.headPulse), 0, TAU); g.fill();
      if (S.headPulse > 0.02) {
        g.strokeStyle = colors.amber; g.globalAlpha = 0.6 * S.headPulse; g.lineWidth = Math.max(1, dpr);
        g.beginPath(); g.arc(cx1, cy1, r0 * (2 + 2 * (1 - S.headPulse)), 0, TAU); g.stroke();
      }
      // items: flavour (text, amber) x (in highlighted band, other)
      var jx = 0, jy = 0, st, jamp;
      for (f = 0; f < 2; f++) {
        for (pass = 0; pass < 2; pass++) {
          g.fillStyle = f ? colors.amber : colors.text;
          g.globalAlpha = hb < 0 ? (pass ? 0 : 0.92) : (pass ? 1 : 0.78);
          if (hb < 0 && pass) continue;
          g.beginPath();
          for (i = 0; i < POOL; i++) {
            st = S.st[i];
            if (!st || (S.flag[i] ? 1 : 0) !== f) continue;
            b = bandOf(S.y[i]);
            if ((hb >= 0 && b === hb ? 1 : 0) !== pass && hb >= 0) continue;
            jx = 0; jy = 0;
            if (!reduce) {
              jamp = st === OPS ? 0.22 : (!opts.automation && (st === MERGE || st === PIPE) ? 0.2 : (st === INBACK ? 0.08 : 0));
              if (jamp) { jx = Math.sin(clockR * 9 + i * 1.7) * jamp; jy = Math.cos(clockR * 8 + i * 2.3) * jamp; }
            }
            qx = (S.x[i] + ox[i] + jx) * s; qy = (S.y[i] + oy[i] + jy) * s;
            rr = r0 * Math.min(1, S.age[i] * 3) * (hb >= 0 && b === hb ? 1.12 : 1);
            g.moveTo(qx + rr, qy); g.arc(qx, qy, rr, 0, TAU);
          }
          g.fill();
        }
      }
      // labels and counters
      g.globalAlpha = 1; g.textBaseline = 'alphabetic';
      g.font = (12 * dpr) + 'px ' + colors.mono;
      g.textAlign = 'left';
      for (k = 0; k < 5; k++) {
        g.fillStyle = k === hb ? colors.text : colors.muted;
        var lab = STAGES[k];
        if (k === 2 && !opts.automation) lab += ' · off';
        if (k === 3 && !opts.ai) lab += ' · off';
        g.fillText(lab, 8 * dpr, BANDS[k] * s + 16 * dpr);
      }
      g.textAlign = 'right'; g.fillStyle = hb === 4 ? colors.text : colors.muted;
      g.fillText(fmt(S.processed) + ' items processed', canvas.width - 8 * dpr, BANDS[4] * s + 16 * dpr);
      g.fillText(removedPct(S) + '% manual steps removed', canvas.width - 8 * dpr, BANDS[4] * s + 30 * dpr);
      g.globalAlpha = 1;
    }

    function stepPointer(dt) {
      var i, R = PUSH_PX / layout.cell, R2 = R * R, dx, dy, d2, d, f, kk = 40, c = 11, any = false;
      if (dt > 0.033) dt = 0.033;
      for (i = 0; i < POOL; i++) {
        if (!S.st[i]) { ox[i] = 0; oy[i] = 0; vx[i] = 0; vy[i] = 0; continue; }
        ax_ = 0; ay_ = 0;
        if (ptrOn) {
          dx = S.x[i] + ox[i] - ptrX; dy = S.y[i] + oy[i] - ptrY; d2 = dx * dx + dy * dy;
          if (d2 < R2 && d2 > 1e-6) { d = Math.sqrt(d2); f = 90 * (1 - d / R) / d; ax_ = dx * f; ay_ = dy * f; }
        }
        vx[i] += (ax_ - kk * ox[i] - c * vx[i]) * dt;
        vy[i] += (ay_ - kk * oy[i] - c * vy[i]) * dt;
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
      if (dt > 0) { simStep(S, dt, opts); clockR += dt; }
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
    pauseBtn.addEventListener('click', function () {
      paused = !paused;
      try { localStorage.setItem(PAUSE_KEY, paused ? '1' : '0'); } catch (e) { /* ignore */ }
      renderPause();
      if (paused) { clearPointer(); draw(); } else { last = 0; sync(); }
    });
    function yCells(e) { var rc = canvas.getBoundingClientRect(); return (e.clientY - rc.top) / layout.cell; }
    function setHover(b) {
      if (b === hoverBand) return;
      hoverBand = b; refreshNote();
      canvas.style.cursor = (b === 2 || b === 3) ? 'pointer' : '';
      if (paused) draw();
    }
    function onMove(e) {
      var rc = canvas.getBoundingClientRect(), y = (e.clientY - rc.top) / layout.cell;
      var touch = e.pointerType === 'touch';
      setHover(bandOf(y));
      if (touch) { clearTimeout(touchTimer); touchTimer = setTimeout(function () { setHover(-1); }, 3000); }
      if (!fine || paused || touch) return;
      ptrX = (e.clientX - rc.left) / layout.cell; ptrY = y; ptrOn = true;
      sync();
    }
    function onLeave(e) {
      ptrOn = false;
      if (!e || e.pointerType !== 'touch') setHover(-1);
      sync();
    }
    function onClick(e) {
      var b = bandOf(yCells(e));
      setHover(b);
      toggle(b);
    }
    function onKey(e) {
      var k = e.key, nb = focusBand;
      if (k === 'ArrowDown' || k === 'ArrowRight') nb = Math.min(4, focusBand + 1);
      else if (k === 'ArrowUp' || k === 'ArrowLeft') nb = Math.max(0, focusBand - 1);
      else if (k === 'Tab') {
        if (!e.shiftKey && focusBand < 4) nb = focusBand + 1;
        else if (e.shiftKey && focusBand > 0) nb = focusBand - 1;
        else return;
      } else if (k === 'Enter' || k === ' ' || k === 'Spacebar') {
        e.preventDefault(); toggle(focusBand); return;
      } else return;
      e.preventDefault();
      if (nb !== focusBand) {
        focusBand = nb; refreshNote(); announce(STAGES[nb] + ': ' + noteFor(nb));
        if (paused) draw();
      }
    }
    function onFocus() { var fv = true; try { fv = canvas.matches(':focus-visible'); } catch (e) { fv = true; } if (!fv) return; if (focusBand < 0) focusBand = 0; refreshNote(); announce(STAGES[focusBand] + ': ' + noteFor(focusBand)); if (paused) draw(); }
    function onBlur() { focusBand = -1; refreshNote(); if (paused) draw(); }
    canvas.addEventListener('pointermove', onMove); canvas.addEventListener('pointerdown', onMove);
    canvas.addEventListener('pointerleave', onLeave); canvas.addEventListener('click', onClick);
    canvas.addEventListener('keydown', onKey); canvas.addEventListener('focus', onFocus); canvas.addEventListener('blur', onBlur);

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

    // start: warm the system up so the scene is already alive
    var w;
    for (w = 0; w < 660; w++) simStep(S, 1 / 30, opts);
    refreshNote();
    resize();
    sync();

    return {
      update: function () { resize(); },
      destroy: function () {
        destroyed = true; stopLoop(); clearTimeout(resizeTimer); clearTimeout(touchTimer);
        if (ro) ro.disconnect(); else window.removeEventListener('resize', schedule);
        if (mo) mo.disconnect();
        if (io) io.disconnect();
        if (mql) { if (mql.removeEventListener) mql.removeEventListener('change', recolor); else if (mql.removeListener) mql.removeListener(recolor); }
        document.removeEventListener('visibilitychange', onVis);
        [stageBox, note, live].forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
      }
    };
  }

  return {
    STAGES: STAGES, ease: ease, lerp: lerp, fmt: fmt, createSim: createSim, simStep: simStep,
    removedPct: removedPct, GEO: { W: W, H: H, BANDS: BANDS, POOL: POOL, CH_N: CH_N }, mount: mount
  };
});
