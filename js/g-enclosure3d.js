(function (root, factory) {
  var m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else { root.KVCG = root.KVCG || {}; root.KVCG.enclosure3d = m; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* Conventions: right-handed maths, y up. Faces are wound counter-clockwise seen from OUTSIDE
     (outward normal = cross(v1-v0, v2-v0)). The camera sits at z = -d looking toward +z, so a
     LARGER z means FARTHER from the camera. */

  var TAU = Math.PI * 2;
  var DEF_YAW = 0.62, DEF_PITCH = 0.36, PITCH_MAX = Math.PI / 3;
  var CAPTION = 'Sample model, approximated from the CAD render. Not to scale.';
  var LABEL = '3D model of the VOC sensor enclosure. Use arrow keys or drag to rotate.';

  /* ---------- geometry ---------- */

  var BOX_FACES = [[4, 5, 6, 7], [1, 0, 3, 2], [5, 1, 2, 6], [0, 4, 7, 3], [3, 7, 6, 2], [0, 1, 5, 4]];

  function boxInto(verts, faces, x0, x1, y0, y1, z0, z1) {
    var o = verts.length;
    verts.push([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
               [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
    for (var i = 0; i < BOX_FACES.length; i++) {
      var f = BOX_FACES[i];
      faces.push([f[0] + o, f[1] + o, f[2] + o, f[3] + o]);
    }
  }

  function box(x0, x1, y0, y1, z0, z1) {
    var v = [], f = [];
    boxInto(v, f, x0, x1, y0, y1, z0, z1);
    return { verts: v, faces: f };
  }

  // vertical cylinder (axis y)
  function cylY(cx, cz, r, y0, y1, n) {
    var v = [], f = [], i, a;
    for (i = 0; i < n; i++) { a = TAU * i / n; v.push([cx + r * Math.cos(a), y0, cz + r * Math.sin(a)]); }
    for (i = 0; i < n; i++) { a = TAU * i / n; v.push([cx + r * Math.cos(a), y1, cz + r * Math.sin(a)]); }
    for (i = 0; i < n; i++) { var j = (i + 1) % n; f.push([i, n + i, n + j, j]); }
    var top = [], bot = [];
    for (i = n - 1; i >= 0; i--) top.push(n + i);
    for (i = 0; i < n; i++) bot.push(i);
    f.push(top, bot);
    return { verts: v, faces: f };
  }

  // prism along x (ring in the y-z plane) from x0 to x1
  function prismX(cy, r, x0, x1, n) {
    var v = [], f = [], i, a;
    for (i = 0; i < n; i++) { a = TAU * i / n; v.push([x0, cy + r * Math.cos(a), r * Math.sin(a)]); }
    for (i = 0; i < n; i++) { a = TAU * i / n; v.push([x1, cy + r * Math.cos(a), r * Math.sin(a)]); }
    for (i = 0; i < n; i++) { var j = (i + 1) % n; f.push([i, j, n + j, n + i]); }
    var cap1 = [], cap0 = [];
    for (i = 0; i < n; i++) cap1.push(n + i);
    for (i = n - 1; i >= 0; i--) cap0.push(i);
    f.push(cap1, cap0);
    return { verts: v, faces: f };
  }

  // flat disc on a +x facing plane
  function discX(cy, cz, r, x, n) {
    var v = [], face = [], i, a;
    for (i = 0; i < n; i++) { a = TAU * i / n; v.push([x, cy + r * Math.cos(a), cz + r * Math.sin(a)]); face.push(i); }
    return { verts: v, faces: [face] };
  }

  function part(name, kind, shape, dx, dy, dz, tone) {
    var p = {
      name: name, kind: kind, faces: shape.faces,
      verts: shape.verts.map(function (q) { return [q[0] + dx, q[1] + dy, q[2] + dz]; })
    };
    if (tone) p.tone = tone;
    return p;
  }

  function geometry(explode) {
    var e = Math.max(0, Math.min(1, +explode || 0));
    var up = 0.55 * e, down = -0.45 * e, side = 0.55 * e;
    var W = 0.5, D = 0.4;                       // half width, half depth
    var yBase0 = -0.8, yBase1 = -0.55, yLid0 = 0.62, yLid1 = 0.8;

    // horizontal vent slots on all four faces of the base
    var vv = [], vf = [], k, y, off = 0.012, inset = 0.07;
    for (k = 0; k < 4; k++) {
      y = -0.78 + k * 0.045;
      boxInto(vv, vf, -W + inset, W - inset, y, y + 0.022, -D - off, -D);
      boxInto(vv, vf, -W + inset, W - inset, y, y + 0.022, D, D + off);
      boxInto(vv, vf, W, W + off, y, y + 0.022, -D + inset, D - inset);
      boxInto(vv, vf, -W - off, -W, y, y + 0.022, -D + inset, D - inset);
    }

    // two small slots on the lid top, beside the sensor port
    var sv = [], sf = [];
    boxInto(sv, sf, 0.09, 0.15, yLid1, yLid1 + 0.012, -0.2, -0.16);
    boxInto(sv, sf, 0.23, 0.29, yLid1, yLid1 + 0.012, -0.2, -0.16);

    var lugY = -0.15, lugR = 0.25;
    return {
      parts: [
        part('body', 'body', box(-W, W, yBase1, yLid0, -D, D), 0, 0, 0),
        part('lid', 'lid', box(-W, W, yLid0, yLid1, -D, D), 0, up, 0),
        part('base', 'base', box(-W, W, yBase0, yBase1, -D, D), 0, down, 0),
        part('port', 'port', cylY(-0.2, -0.18, 0.1, yLid1, yLid1 + 0.07, 14), 0, up, 0),
        part('lid-slots', 'lid', { verts: sv, faces: sf }, 0, up, 0, 'dark'),
        part('window', 'window', box(-0.4, 0.4, -0.5, 0.55, -D - 0.012, -D), 0, 0, 0),
        part('vents', 'vent', { verts: vv, faces: vf }, 0, down, 0),
        part('lug', 'lug', prismX(lugY, lugR, W - 0.02, W + 0.24, 14), side, 0, 0),
        part('lug-hole', 'lug', discX(lugY, 0, 0.075, W + 0.246, 12), side, 0, 0, 'dark'),
        part('lug-pin', 'lug', discX(lugY, 0.17, 0.035, W + 0.246, 8), side, 0, 0, 'dark')
      ]
    };
  }

  /* ---------- maths ---------- */

  // yaw about y, then pitch about x. yaw pi/2 sends +x to -z; pitch pi/2 sends +y to -z.
  function rotate(p, yaw, pitch) {
    var cy = Math.cos(yaw), sy = Math.sin(yaw);
    var x = p[0] * cy + p[2] * sy;
    var z = -p[0] * sy + p[2] * cy;
    var y = p[1];
    var cp = Math.cos(pitch), sp = Math.sin(pitch);
    return [x, y * cp + z * sp, -y * sp + z * cp];
  }

  // perspective: camera at z = -d, centre (0,0). z in the result is the input depth (larger = farther).
  function project(p, d, s) {
    var f = s * d / (d + p[2]);
    return { x: p[0] * f, y: p[1] * f, z: p[2] };
  }

  /* ---------- colour helpers ---------- */

  function parseColor(str, fb) {
    str = (str || '').trim();
    var m;
    if ((m = /^#([0-9a-f]{3})$/i.exec(str))) {
      return [parseInt(m[1][0] + m[1][0], 16), parseInt(m[1][1] + m[1][1], 16), parseInt(m[1][2] + m[1][2], 16)];
    }
    if ((m = /^#([0-9a-f]{6})/i.exec(str))) {
      return [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4, 6), 16)];
    }
    if ((m = /^rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/i.exec(str))) return [+m[1], +m[2], +m[3]];
    return fb;
  }
  function mix(a, b, t) { return [a[0] * (1 - t) + b[0] * t, a[1] * (1 - t) + b[1] * t, a[2] * (1 - t) + b[2] * t]; }
  function clamp255(n) { return Math.max(0, Math.min(255, Math.round(n))); }
  function rgb(c, k, a) {
    var s = clamp255(c[0] * k) + ',' + clamp255(c[1] * k) + ',' + clamp255(c[2] * k);
    return a == null ? 'rgb(' + s + ')' : 'rgba(' + s + ',' + a + ')';
  }
  function lum(c) { return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255; }

  function readColors(el) {
    var cs = getComputedStyle(el);
    var get = function (n, fb) { return parseColor(cs.getPropertyValue(n), fb); };
    var bg = get('--bg', [12, 12, 15]), panel2 = get('--panel-2', [26, 26, 31]), line = get('--line', [42, 42, 48]);
    var text = get('--text', [244, 244, 245]), faint = get('--faint', [113, 113, 122]), amber = get('--amber', [227, 179, 65]);
    var dark = lum(bg) < 0.5;
    var tone = dark ? mix(text, panel2, 0.15) : mix(faint, panel2, 0.6);
    var win = dark ? mix(bg, tone, 0.12) : mix(text, tone, 0.25);
    return {
      dark: dark, tone: tone, win: win, vent: mix(win, [0, 0, 0], 0.25), amber: amber,
      edge: dark ? bg : text, edgeA: dark ? 0.75 : 0.5, shadow: line
    };
  }

  /* ---------- scene drawing ---------- */

  var LIGHT = (function () {
    var v = [-0.45, 0.75, -0.5], l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
    return [v[0] / l, v[1] / l, v[2] / l];
  })();
  var CAM_D = 6.5;

  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function norm(a) { var l = Math.sqrt(dot(a, a)) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }

  function draw(g2, w, h, st, C) {
    g2.clearRect(0, 0, w, h);
    var cx = w / 2, cy = h / 2 + h * 0.02;
    var s = Math.min(w, h * 1.25) * (0.35 - 0.08 * st.explode);
    var geo = geometry(st.explode), list = [], P, F, i, j, k;

    g2.save();
    g2.fillStyle = rgb(C.shadow, 1, C.dark ? 0.55 : 0.5);
    g2.beginPath();
    g2.ellipse(cx, cy + s * 1.55, s * 0.95, s * 0.2, 0, 0, TAU);
    g2.fill();
    g2.restore();

    for (i = 0; i < geo.parts.length; i++) {
      P = geo.parts[i];
      var rv = P.verts.map(function (v) { return rotate(v, st.yaw, st.pitch); });
      var pv = rv.map(function (v) { return project(v, CAM_D, s); });
      var overlay = P.kind === 'window' || P.kind === 'vent' || P.tone === 'dark';
      for (j = 0; j < P.faces.length; j++) {
        F = P.faces[j];
        var a = rv[F[0]], n = norm(cross(sub(rv[F[1]], a), sub(rv[F[2]], a)));
        if (dot(n, sub([0, 0, -CAM_D], a)) <= 0) continue;     // back face
        var zc = 0;
        for (k = 0; k < F.length; k++) zc += rv[F[k]][2];
        zc = zc / F.length - (overlay ? 0.03 : 0) - (P.kind === 'port' ? 0.01 : 0);
        list.push({ P: P, F: F, pv: pv, n: n, z: zc });
      }
    }
    list.sort(function (p, q) { return q.z - p.z; });          // farthest first

    g2.lineJoin = 'round';
    for (i = 0; i < list.length; i++) {
      var it = list[i], P2 = it.P, lam = Math.max(0, dot(it.n, LIGHT));
      var shade = 0.4 + 0.6 * lam, base;
      if (P2.kind === 'port') base = C.amber;
      else if (P2.kind === 'window') { base = C.win; shade = 0.75 + 0.45 * lam; }
      else if (P2.kind === 'vent' || P2.tone === 'dark') { base = C.vent; shade = 0.7 + 0.3 * lam; }
      else base = C.tone;
      g2.beginPath();
      for (k = 0; k < it.F.length; k++) {
        var q = it.pv[it.F[k]];
        if (k) g2.lineTo(cx + q.x, cy - q.y); else g2.moveTo(cx + q.x, cy - q.y);
      }
      g2.closePath();
      g2.fillStyle = rgb(base, shade);
      g2.fill();
      g2.lineWidth = (P2.kind === 'vent' || P2.tone === 'dark') ? 0.5 : 1;
      g2.strokeStyle = rgb(C.edge, 1, C.edgeA);
      g2.stroke();
    }
  }

  /* ---------- mount ---------- */

  function mount(el, ctx) {
    ctx = ctx || {};
    var reduce = !!ctx.reduce;
    var st = { yaw: DEF_YAW, pitch: DEF_PITCH, explode: 0 };
    var C = null, destroyed = false, auto = !reduce, onScreen = true, visible = true;
    var raf = 0, pending = 0, last = 0, anim = null, w = 0, h = 0, dpr = 1, resizeT = 0;
    var cleanups = [];
    function on(t, ev, fn, opt) { t.addEventListener(ev, fn, opt); cleanups.push(function () { t.removeEventListener(ev, fn, opt); }); }

    el.textContent = '';
    var stage = document.createElement('div'); stage.className = 'g3-stage';
    var canvas = document.createElement('canvas');
    canvas.className = 'g3-canvas'; canvas.tabIndex = 0; canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', LABEL);
    stage.appendChild(canvas);
    var bar = document.createElement('div'); bar.className = 'g3-controls'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Model controls');
    function btn(text) { var b = document.createElement('button'); b.type = 'button'; b.className = 'g3-btn'; b.textContent = text; bar.appendChild(b); return b; }
    var bL = btn('Rotate left'), bR = btn('Rotate right'), bReset = btn('Reset view'), bEx = btn('Exploded view');
    bEx.setAttribute('aria-pressed', 'false');
    var cap = document.createElement('p'); cap.className = 'g3-caption'; cap.textContent = CAPTION;
    el.appendChild(stage); el.appendChild(bar); el.appendChild(cap);
    var g2 = canvas.getContext('2d');

    function colours() { C = readColors(el); }
    function clampPitch() { st.pitch = Math.max(-PITCH_MAX, Math.min(PITCH_MAX, st.pitch)); }

    function render() {
      if (destroyed || !g2 || !w) return;
      if (!C) colours();
      g2.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(g2, w, h, st, C);
    }

    function wantLoop() { return !reduce && !destroyed && onScreen && visible && (auto || !!anim); }
    function ensureLoop() { if (!raf && wantLoop()) raf = requestAnimationFrame(frame); }
    function frame(t) {
      raf = 0;
      if (!wantLoop()) { last = 0; return; }
      var dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
      last = t;
      if (auto) st.yaw += (12 * Math.PI / 180) * dt;
      if (anim) {
        if (!anim.t0) anim.t0 = t;
        var p = Math.min(1, (t - anim.t0) / anim.dur);
        var e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        st.explode = anim.from + (anim.to - anim.from) * e;
        if (p >= 1) { st.explode = anim.to; anim = null; }
      }
      render();
      ensureLoop();
    }
    function redraw() {       // on-demand draw (also the only path when reduce is on)
      if (pending || destroyed) return;
      pending = requestAnimationFrame(function () { pending = 0; render(); });
    }
    function stopAuto() { auto = false; }

    function size() {
      var cw = Math.floor(stage.clientWidth || el.clientWidth || 320);
      if (cw < 40) return;
      var ch = Math.min(460, Math.round(cw * 0.8));
      dpr = Math.min(3, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
      if (cw === w && ch === h && canvas.width === Math.round(cw * dpr)) return;
      w = cw; h = ch;
      canvas.style.height = h + 'px';
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      render();
    }

    // Dragging: mouse and pen rotate at once; touch only after clear horizontal intent (>6px),
    // and the canvas uses touch-action: pan-y so vertical swipes still scroll the page.
    var drag = null;
    function beginDrag(id) {
      drag.on = true; try { canvas.setPointerCapture(id); } catch (_) {}
      canvas.classList.add('g3-drag'); stopAuto();
    }
    on(canvas, 'pointerdown', function (e) {
      if (e.button != null && e.button > 0) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false, touch: e.pointerType === 'touch' };
      if (!drag.touch) beginDrag(e.pointerId);
    });
    on(canvas, 'pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.on) {
        if (Math.abs(dx) <= 6 || Math.abs(dx) < Math.abs(dy)) return;
        beginDrag(e.pointerId);
      }
      drag.x = e.clientX; drag.y = e.clientY;
      st.yaw -= dx * 0.01;
      if (!drag.touch) { st.pitch += dy * 0.01; clampPitch(); }
      if (e.cancelable) e.preventDefault();
      if (!raf) redraw();
    });
    function endDrag(e) {
      if (!drag || (e && e.pointerId !== drag.id)) return;
      drag = null; canvas.classList.remove('g3-drag');
    }
    on(canvas, 'pointerup', endDrag); on(canvas, 'pointercancel', endDrag); on(canvas, 'lostpointercapture', endDrag);

    function nudge(dyaw, dpitch) {
      stopAuto(); st.yaw += dyaw; st.pitch += dpitch; clampPitch(); redraw();
    }
    function resetView() { stopAuto(); st.yaw = DEF_YAW; st.pitch = DEF_PITCH; redraw(); }
    var D10 = 10 * Math.PI / 180, D15 = 15 * Math.PI / 180;
    on(canvas, 'keydown', function (e) {
      var k = e.key, hit = true;
      if (k === 'ArrowLeft') nudge(D10, 0);
      else if (k === 'ArrowRight') nudge(-D10, 0);
      else if (k === 'ArrowUp') nudge(0, -D10);
      else if (k === 'ArrowDown') nudge(0, D10);
      else if (k === 'Home') resetView();
      else hit = false;
      if (hit) e.preventDefault();
    });
    on(bL, 'click', function () { nudge(D15, 0); });
    on(bR, 'click', function () { nudge(-D15, 0); });
    on(bReset, 'click', resetView);
    on(bEx, 'click', function () {
      var to = bEx.getAttribute('aria-pressed') === 'true' ? 0 : 1;
      bEx.setAttribute('aria-pressed', to ? 'true' : 'false');
      if (!wantLoopIfAnimated()) { st.explode = to; anim = null; redraw(); return; }
      anim = { from: st.explode, to: to, t0: 0, dur: 600 };
      last = 0; ensureLoop();
    });
    function wantLoopIfAnimated() { return !reduce && onScreen && visible; }

    // theme changes
    var mo = null;
    if (typeof MutationObserver !== 'undefined') {
      mo = new MutationObserver(function () { colours(); redraw(); });
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
    }
    var mq = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;
    function onMq() { colours(); redraw(); }
    if (mq) { if (mq.addEventListener) mq.addEventListener('change', onMq); else if (mq.addListener) mq.addListener(onMq); }

    // size and visibility
    var ro = null, io = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(function () { clearTimeout(resizeT); resizeT = setTimeout(function () { if (!destroyed) size(); }, 80); });
      ro.observe(stage);
    } else on(window, 'resize', function () { clearTimeout(resizeT); resizeT = setTimeout(size, 80); });
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(function (es) { onScreen = es[es.length - 1].isIntersecting; last = 0; ensureLoop(); });
      io.observe(el);
    }
    on(document, 'visibilitychange', function () { visible = !document.hidden; last = 0; ensureLoop(); });
    visible = !document.hidden;

    colours();
    size();
    render();
    ensureLoop();

    return {
      update: function () { colours(); size(); render(); },
      destroy: function () {
        destroyed = true;
        if (raf) cancelAnimationFrame(raf);
        if (pending) cancelAnimationFrame(pending);
        clearTimeout(resizeT);
        cleanups.forEach(function (f) { f(); });
        if (mo) mo.disconnect();
        if (io) io.disconnect();
        if (ro) ro.disconnect();
        if (mq) { if (mq.removeEventListener) mq.removeEventListener('change', onMq); else if (mq.removeListener) mq.removeListener(onMq); }
        el.textContent = '';
      }
    };
  }

  return { geometry: geometry, rotate: rotate, project: project, mount: mount };
});
