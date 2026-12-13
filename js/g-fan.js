(function (root, factory) {
  var m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else { root.KVCG = root.KVCG || {}; root.KVCG.fan = m; }
})(typeof self !== 'undefined' ? self : this, function () {
  var WIDE = 760;      // px: stack at or above this container width, scroll row below
  var CARD_W = 300;    // px: card width in the stack
  var GAP = 14;        // px: gap between spread cards
  var MIN_SCALE = 0.6;
  var PAD = 120;       // px: vertical breathing room top and bottom
  var XK_MAX = 3;      // cap on the resting offset multiplier (offset = 46 * xk px)
  var ROT_K = 0.24;    // resting rotation factor: max about 3 degrees
  var LIFT = -8;       // px: hovered card lift

  function layout(i, n) {
    var d = i - (n - 1) / 2;
    return { rot: d * 5, x: d * 46, y: Math.abs(d) * 8 };
  }

  function spread(i, n, spacing) {
    return { rot: 0, x: (i - (n - 1) / 2) * spacing, y: 0 };
  }

  function mount(el, ctx) {
    ctx = ctx || {};
    var items = Array.prototype.slice.call(el.children).filter(function (c) { return c.tagName === 'LI'; });
    var n = items.length;
    var mode = null;       // 'stack' | 'row'
    var open = false;
    var active = -1;       // hovered or focused card index
    var timer = 0;
    var ro = null;
    var scale = 1, spacing = 0, xk = XK_MAX, front = n >> 1;

    function clearStack() {
      el.classList.remove('is-stack');
      el.style.height = '';
      el.style.removeProperty('--strip');
      items.forEach(function (li) {
        li.style.transform = ''; li.style.zIndex = ''; li.style.height = ''; li.classList.remove('is-front', 'is-right');
      });
    }

    function paint() {
      items.forEach(function (li, i) {
        var t = open ? spread(i, n, spacing) : layout(i, n);
        var lift = (open && i === active) ? LIFT : 0;
        var s = open ? (i === active ? Math.min(1, scale * 1.3) : scale) : 1;
        if (!open) t = { rot: t.rot * ROT_K, x: t.x * xk, y: t.y };
        li.style.transform = 'translate(' + t.x + 'px,' + (t.y + lift) + 'px) rotate(' + t.rot + 'deg) scale(' + s + ')';
        var z = (i === active) ? 100 : Math.round(50 - Math.abs(i - front) * 8);
        li.style.zIndex = String(z);
        li.classList.toggle('is-front', i === front);
        li.classList.toggle('is-right', i > front);
      });
    }

    function measure() {
      var W = el.getBoundingClientRect().width;
      var natural = CARD_W + GAP;
      var total = (n - 1) * natural + CARD_W;
      scale = Math.max(MIN_SCALE, Math.min(1, W / total));
      spacing = n > 1 ? Math.min(natural * scale, (W - CARD_W * scale - 8) / (n - 1)) : 0;
      xk = n > 1 ? Math.min(XK_MAX, (W - CARD_W - 40) / ((n - 1) * 46)) : 1;
      xk = Math.max(xk, 1);
      el.style.setProperty('--strip', Math.round(46 * xk) + 'px');
      var h = 0;
      items.forEach(function (li) { li.style.height = ''; });
      items.forEach(function (li) { h = Math.max(h, li.offsetHeight); });
      items.forEach(function (li) { li.style.height = h + 'px'; });
      el.style.height = Math.ceil(h + layout(0, n).y + PAD * 2) + 'px';
    }

    function onScroll() {
      var end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2;
      el.classList.toggle('is-end', end);
    }

    function setMode() {
      var W = el.getBoundingClientRect().width;
      var want = (W >= WIDE && n > 1) ? 'stack' : 'row';
      if (want !== mode) {
        if (mode === 'stack') clearStack();
        mode = want;
        el.classList.toggle('is-row', mode === 'row');
        if (mode === 'stack') el.classList.add('is-stack');
      }
      el.classList.toggle('is-reduce', !!ctx.reduce);
      el.classList.toggle('is-open', open && mode === 'stack');
      if (mode === 'stack') { measure(); paint(); }
      else onScroll();
    }

    function setOpen(v, idx) {
      open = v;
      if (idx !== undefined) active = idx;
      if (!v) active = -1;
      el.classList.toggle('is-open', open && mode === 'stack');
      if (mode === 'stack') paint();
    }

    function indexOf(node) {
      for (var i = 0; i < n; i++) if (items[i].contains(node)) return i;
      return -1;
    }

    function onOver(e) { var i = indexOf(e.target); if (i >= 0) setOpen(true, i); }
    function onLeave() {
      var a = document.activeElement;
      if (a && a !== document.body && el.contains(a)) { setOpen(true, indexOf(a)); return; }
      setOpen(false);
    }
    function onFocusIn(e) { var i = indexOf(e.target); if (i >= 0) setOpen(true, i); }
    function onFocusOut(e) {
      if (e.relatedTarget && el.contains(e.relatedTarget)) return;
      setOpen(false);
    }
    function onKey(e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      var i = indexOf(document.activeElement);
      if (i < 0) return;
      var j = e.key === 'ArrowRight' ? Math.min(n - 1, i + 1) : Math.max(0, i - 1);
      if (j === i) return;
      e.preventDefault();
      var a = items[j].querySelector('a');
      if (a) a.focus();
    }

    el.addEventListener('mouseover', onOver);
    el.addEventListener('mouseleave', onLeave);
    el.addEventListener('focusin', onFocusIn);
    el.addEventListener('focusout', onFocusOut);
    el.addEventListener('keydown', onKey);
    el.addEventListener('scroll', onScroll);

    function debounced() {
      clearTimeout(timer);
      timer = setTimeout(setMode, 80);
    }
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(debounced);
      ro.observe(el.parentElement || el);
    } else if (typeof window !== 'undefined') {
      window.addEventListener('resize', debounced);
    }

    setMode();

    return {
      update: function () { setMode(); },
      destroy: function () {
        clearTimeout(timer);
        if (ro) ro.disconnect();
        else if (typeof window !== 'undefined') window.removeEventListener('resize', debounced);
        el.removeEventListener('mouseover', onOver);
        el.removeEventListener('mouseleave', onLeave);
        el.removeEventListener('focusin', onFocusIn);
        el.removeEventListener('focusout', onFocusOut);
        el.removeEventListener('keydown', onKey);
        el.removeEventListener('scroll', onScroll);
        clearStack();
        el.classList.remove('is-row', 'is-open', 'is-reduce', 'is-end');
      }
    };
  }

  return { layout: layout, spread: spread, mount: mount };
});
