/* Halftone hero graphic: the Philippines land mask as a dot screen, the 12 thesis lakes lit. */
(function (root, factory) {
  var m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else { root.KVCG = root.KVCG || {}; root.KVCG.halftone = m; }
})(typeof self !== 'undefined' ? self : this, function () {
  var CROP_X = 150, CROP_W = 560, IMG_H = 989;
  var CELL = 7, SS = 4, PERIOD = 3000;
  var MASK_SRC = 'assets/ph-land-mask.png';
  var maskPromise = null;

  function dotRadius(coverage, cell) {
    if (!(coverage >= 0.04)) return 0;
    return cell * 0.5 * Math.sqrt(Math.min(coverage, 1)) * 0.92;
  }

  function loadMask() {
    if (!maskPromise) {
      maskPromise = new Promise(function (resolve, reject) {
        var img = new Image();
        img.onload = function () { resolve(img); };
        img.onerror = function () { maskPromise = null; reject(new Error('mask failed to load')); };
        img.src = MASK_SRC;
      });
    }
    return maskPromise;
  }

  /* Average land coverage (0..1) per cell: draw the crop supersampled, then average SS x SS blocks. */
  function sampleCoverage(img, cols, rows) {
    var c = document.createElement('canvas');
    c.width = cols * SS; c.height = rows * SS;
    var g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    var srcH = Math.min(CROP_W * rows / cols, IMG_H);
    g.drawImage(img, CROP_X, 0, CROP_W, srcH, 0, 0, c.width, c.height * srcH / (CROP_W * rows / cols));
    var d = g.getImageData(0, 0, c.width, c.height).data, w = c.width;
    var out = new Float32Array(cols * rows);
    for (var r = 0; r < rows; r++) for (var q = 0; q < cols; q++) {
      var sum = 0;
      for (var y = 0; y < SS; y++) for (var x = 0; x < SS; x++) {
        sum += d[(((r * SS + y) * w) + q * SS + x) * 4];
      }
      out[r * cols + q] = sum / (SS * SS * 255);
    }
    return out;
  }

  function mount(el, ctx) {
    var K = ctx.K, reduce = !!ctx.reduce;
    var canvas = document.createElement('canvas');
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'Halftone map of the Philippines with the 12 lakes studied in the thesis lit');
    el.appendChild(canvas);

    var destroyed = false, img = null, colors = null, layout = null, base = null;
    var raf = 0, onScreen = true, resizeTimer = 0, cache = null;

    function readColors() {
      var cs = getComputedStyle(document.documentElement);
      function v(n, f) { return (cs.getPropertyValue(n) || '').trim() || f; }
      colors = { text: v('--text', '#F4F4F5'), faint: v('--faint', '#71717A'), amber: v('--amber', '#E3B341') };
    }

    function measure() {
      var avail = el.clientWidth || 320;
      var w = avail;
      var mh = parseFloat(getComputedStyle(el).getPropertyValue('--halftone-max-h'));
      if (mh > 0 && w * IMG_H / CROP_W > mh) w = mh * CROP_W / IMG_H;
      var cols = Math.max(20, Math.round(w / CELL));
      var cell = w / cols;
      var rows = Math.floor(w * IMG_H / CROP_W / cell);
      return { w: w, cols: cols, rows: rows, cell: cell, h: rows * cell, scale: w / CROP_W };
    }

    function lakes() {
      return K.SITES.map(function (s) {
        var p = K.project(s.lat, s.lon);
        return { x: (p.x - CROP_X) * layout.scale, y: p.y * layout.scale };
      });
    }

    function render() {
      if (destroyed || !img) return;
      readColors();
      layout = measure();
      var dpr = Math.min(window.devicePixelRatio || 1, 3);
      canvas.width = Math.round(layout.w * dpr);
      canvas.height = Math.round(layout.h * dpr);
      canvas.style.width = layout.w + 'px';
      canvas.style.height = layout.h + 'px';
      if (!cache || cache.cols !== layout.cols || cache.rows !== layout.rows) {
        cache = { cols: layout.cols, rows: layout.rows, cov: sampleCoverage(img, layout.cols, layout.rows) };
      }
      base = document.createElement('canvas');
      base.width = canvas.width; base.height = canvas.height;
      var g = base.getContext('2d');
      g.scale(dpr, dpr);
      var cell = layout.cell, TAU = Math.PI * 2, r, q, cx, cy, rad;
      // sea texture
      g.globalAlpha = 0.28; g.fillStyle = colors.faint;
      g.beginPath();
      for (r = 0; r < layout.rows; r++) for (q = 0; q < layout.cols; q++) {
        if (cache.cov[r * layout.cols + q] >= 0.04) continue;
        cx = (q + 0.5) * cell; cy = (r + 0.5) * cell;
        g.moveTo(cx + 0.7, cy); g.arc(cx, cy, 0.7, 0, TAU);
      }
      g.fill();
      // land halftone
      g.globalAlpha = 0.85; g.fillStyle = colors.text;
      g.beginPath();
      for (r = 0; r < layout.rows; r++) for (q = 0; q < layout.cols; q++) {
        rad = dotRadius(cache.cov[r * layout.cols + q], cell);
        if (!rad) continue;
        cx = (q + 0.5) * cell; cy = (r + 0.5) * cell;
        g.moveTo(cx + rad, cy); g.arc(cx, cy, rad, 0, TAU);
      }
      g.fill();
      // clear a small hole under each lake, then the lake dot
      var pts = lakes();
      g.globalAlpha = 1; g.globalCompositeOperation = 'destination-out';
      pts.forEach(function (p) { g.beginPath(); g.arc(p.x, p.y, cell * 1.2, 0, TAU); g.fill(); });
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = colors.amber;
      pts.forEach(function (p) { g.beginPath(); g.arc(p.x, p.y, cell * 0.6, 0, TAU); g.fill(); });
      layout.pts = pts;
      draw(0);
    }

    function draw(t) {
      if (!base || !layout) return;
      var c2 = canvas.getContext('2d');
      c2.setTransform(1, 0, 0, 1, 0, 0);
      c2.clearRect(0, 0, canvas.width, canvas.height);
      c2.drawImage(base, 0, 0);
      if (reduce) return;
      var dpr = canvas.width / layout.w, cell = layout.cell;
      c2.setTransform(dpr, 0, 0, dpr, 0, 0);
      c2.strokeStyle = colors.amber; c2.lineWidth = 1;
      layout.pts.forEach(function (p, i) {
        var ph = (((t / PERIOD) + i / layout.pts.length) % 1 + 1) % 1;
        c2.globalAlpha = 0.55 * (1 - ph);
        c2.beginPath(); c2.arc(p.x, p.y, cell * (0.6 + ph * 1.7), 0, Math.PI * 2); c2.stroke();
      });
      c2.globalAlpha = 1;
    }

    function loop(t) {
      raf = 0;
      if (destroyed || !onScreen || document.hidden) return;
      draw(t);
      raf = requestAnimationFrame(loop);
    }
    function sync() {
      if (reduce || destroyed || raf || !img) return;
      if (onScreen && !document.hidden) raf = requestAnimationFrame(loop);
    }
    function stopLoop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }

    function schedule() {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(render, 150);
    }

    var ro = null, mo = null, io = null, mql = null;
    if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(schedule); ro.observe(el); }
    else window.addEventListener('resize', schedule);
    if (typeof MutationObserver !== 'undefined') {
      mo = new MutationObserver(function () { render(); });
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }
    if (window.matchMedia) {
      mql = window.matchMedia('(prefers-color-scheme: light)');
      if (mql.addEventListener) mql.addEventListener('change', render);
      else if (mql.addListener) mql.addListener(render);
    }
    if (!reduce && typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(function (es) {
        onScreen = es[es.length - 1].isIntersecting;
        if (onScreen) sync(); else stopLoop();
      });
      io.observe(canvas);
    }
    function onVis() { if (document.hidden) stopLoop(); else sync(); }
    document.addEventListener('visibilitychange', onVis);

    loadMask().then(function (im) {
      if (destroyed) return;
      img = im; render(); sync();
    }, function () { /* leave the canvas empty if the mask is missing */ });

    return {
      update: function () { render(); },
      destroy: function () {
        destroyed = true; stopLoop(); clearTimeout(resizeTimer);
        if (ro) ro.disconnect(); else window.removeEventListener('resize', schedule);
        if (mo) mo.disconnect();
        if (io) io.disconnect();
        if (mql) {
          if (mql.removeEventListener) mql.removeEventListener('change', render);
          else if (mql.removeListener) mql.removeListener(render);
        }
        document.removeEventListener('visibilitychange', onVis);
        if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      }
    };
  }

  return { dotRadius: dotRadius, mount: mount };
});
