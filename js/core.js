/* Core: theme (system/light/dark), sidebar drawer, command palette, hash routing to panels,
   graphic mounting, counters, role filter, contact. */
(function () {
  'use strict';
  var K = window.KVC;
  var root = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (id) { return document.getElementById(id); };
  window.KVCI = window.KVCI || {};

  /* ---------- Theme: System / Light / Dark ---------- */
  var seg = document.querySelectorAll('.theme-seg button');
  function mode() { try { return localStorage.getItem('kvc-theme') || 'system'; } catch (e) { return 'system'; } }
  function applyMode(m) {
    if (m === 'light' || m === 'dark') root.setAttribute('data-theme', m); else root.removeAttribute('data-theme');
    try { localStorage.setItem('kvc-theme', m); } catch (e) {}
    seg.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-mode') === m)); });
    var light = m === 'light' || (m === 'system' && window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', light ? '#FAFAFA' : '#0C0C0F');
  }
  seg.forEach(function (b) { b.addEventListener('click', function () { applyMode(b.getAttribute('data-mode')); }); });
  applyMode(mode());

  /* ---------- Background spotlight follows a fine pointer ---------- */
  if (!reduce && window.matchMedia && window.matchMedia('(pointer: fine)').matches) {
    var raf = 0, px = 0, py = 0;
    window.addEventListener('pointermove', function (e) {
      px = e.clientX; py = e.clientY;
      if (raf) return;
      raf = requestAnimationFrame(function () {
        root.style.setProperty('--mx', px + 'px');
        root.style.setProperty('--my', py + 'px');
        raf = 0;
      });
    }, { passive: true });
  }

  /* ---------- Email ---------- */
  var mail = $('mail');
  var ADDR = mail.getAttribute('data-u') + '@' + mail.getAttribute('data-d');
  mail.href = 'mailto:' + ADDR;
  mail.textContent = ADDR;

  /* ---------- Graphics ---------- */
  function mountGraphics(scope, overviewOnly) {
    scope.querySelectorAll('[data-graphic]').forEach(function (el) {
      if (overviewOnly && el.closest('.panel')) return;
      var name = el.getAttribute('data-graphic');
      if (window.KVCI[name] || !window.KVCG || !window.KVCG[name]) return;
      try {
        window.KVCI[name] = window.KVCG[name].mount(el, { K: K, reduce: reduce, onSelect: openRole });
        if (window.KVCS) window.KVCS.sync(name);
      } catch (err) {
        if (window.console) console.error('Graphic ' + name + ' failed', err);
      }
    });
  }
  /* overview graphics mount now; panel graphics mount when their panel opens */
  mountGraphics($('main'), true);

  /* ---------- Sidebar drawer (phones) ---------- */
  var side = $('side'), menuBtn = $('menu-btn');
  var small = window.matchMedia('(max-width: 900px)');
  function syncDrawer() {
    var open = side.classList.contains('open');
    if (small.matches && !open) side.setAttribute('inert', ''); else side.removeAttribute('inert');
    menuBtn.setAttribute('aria-expanded', String(open));
  }
  function setDrawer(open, returnFocus) {
    side.classList.toggle('open', open);
    syncDrawer();
    if (open) side.querySelector('a').focus();
    else if (returnFocus) menuBtn.focus();
  }
  menuBtn.addEventListener('click', function () { setDrawer(!side.classList.contains('open'), true); });
  side.addEventListener('click', function (e) { if (e.target.closest('a')) setDrawer(false, false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && side.classList.contains('open')) setDrawer(false, true); });
  document.addEventListener('click', function (e) {
    if (side.classList.contains('open') && !side.contains(e.target) && e.target !== menuBtn) setDrawer(false, true);
  });
  if (small.addEventListener) small.addEventListener('change', syncDrawer);
  syncDrawer();

  /* ---------- Panels as dialogs, routed by location.hash ---------- */
  var panels = {};
  document.querySelectorAll('.panel').forEach(function (p) { panels[p.id] = p; });
  var openPanel = null, lastFocus = null, pendingRole = null, openedInApp = false, firstRoute = true;
  var shell = document.querySelector('.shell'), mobileBar = document.querySelector('.mobile-bar'), skip = document.querySelector('.skip');
  var FOCUSABLE = 'a[href],button:not([disabled]),input,select,textarea,summary,[tabindex]:not([tabindex="-1"])';

  function show(id) {
    var p = panels[id];
    if (openPanel && openPanel !== p) hide(openPanel);
    if (openPanel !== p) lastFocus = document.activeElement;
    openPanel = p;
    p.classList.add('open');
    p.setAttribute('role', 'dialog');
    p.setAttribute('aria-modal', 'true');
    document.body.classList.add('locked');
    shell.setAttribute('inert', '');
    if (mobileBar) mobileBar.setAttribute('inert', '');
    if (skip) skip.setAttribute('inert', '');
    openedInApp = !firstRoute;
    p.scrollTop = 0;
    mountGraphics(p);
    /* graphics measured while hidden re-layout now that the panel is visible */
    p.querySelectorAll('[data-graphic]').forEach(function (el) {
      var g = window.KVCI[el.getAttribute('data-graphic')];
      if (g && g.update && window.KVCS) window.KVCS.sync(el.getAttribute('data-graphic'));
      if (g && g.update && el.getAttribute('data-graphic') === 'career') g.update();
    });
    var h = p.querySelector('h2');
    h.setAttribute('tabindex', '-1');
    h.focus({ preventScroll: true });
    if (pendingRole) { var r = pendingRole; pendingRole = null; setTimeout(function () { openRole(r); }, 60); }
  }
  function hide(p) {
    p.classList.remove('open');
    p.removeAttribute('role');
    p.removeAttribute('aria-modal');
  }
  function close(updateHash) {
    if (!openPanel) return;
    var id = openPanel.id;
    hide(openPanel);
    openPanel = null;
    document.body.classList.remove('locked');
    shell.removeAttribute('inert');
    if (mobileBar) mobileBar.removeAttribute('inert');
    if (skip) skip.removeAttribute('inert');
    if (updateHash !== false && location.hash) {
      if (openedInApp) history.back();
      else history.replaceState('', document.title, location.pathname + location.search);
    }
    var fallback = document.querySelector('.main a[href="#' + id + '"]');
    var back = (lastFocus && document.contains(lastFocus) && lastFocus !== document.body) ? lastFocus : fallback;
    if (back) back.focus({ preventScroll: true });
  }
  function route() {
    var id = location.hash.slice(1);
    if (panels[id]) show(id);
    else if (openPanel) close(false);
    firstRoute = false;
  }
  window.addEventListener('hashchange', route);
  document.querySelectorAll('.panel .close').forEach(function (b) { b.addEventListener('click', function () { close(true); }); });
  /* experience rows open the career panel at that role */
  document.querySelectorAll('[data-role]').forEach(function (a) {
    a.addEventListener('click', function () { pendingRole = a.getAttribute('data-role'); });
  });
  document.addEventListener('keydown', function (e) {
    if (!openPanel || pal.open) return;
    if (e.key === 'Escape') { e.preventDefault(); close(true); return; }
    if (e.key !== 'Tab') return;
    var f = Array.prototype.filter.call(openPanel.querySelectorAll(FOCUSABLE), function (el) { return el.offsetParent !== null; });
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === first || !openPanel.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  /* run after layout so focus lands on the panel heading on a direct link */
  requestAnimationFrame(route);

  /* ---------- Active section in the sidebar ---------- */
  var navLinks = document.querySelectorAll('.side-nav a'), byId = {};
  navLinks.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
  if ('IntersectionObserver' in window) {
    var nio = new IntersectionObserver(function (en) {
      en.forEach(function (e) {
        if (!e.isIntersecting || !byId[e.target.id]) return;
        navLinks.forEach(function (a) { a.removeAttribute('aria-current'); });
        byId[e.target.id].setAttribute('aria-current', 'true');
      });
    }, { rootMargin: '-35% 0px -60% 0px' });
    Object.keys(byId).forEach(function (id) { var s = $(id); if (s) nio.observe(s); });
  }

  /* ---------- Command palette (Ctrl+K / Cmd+K) ---------- */
  var DEST = [
    ['Overview', '#top', 'section'], ['Experience', '#experience', 'section'], ['Research', '#research', 'section'],
    ['Projects', '#projects', 'section'], ['Stack', '#stack', 'section'], ['Certifications', '#certifications', 'section'],
    ['Education', '#education', 'section'], ['Contact', '#contact', 'section'],
    ['Career route', '#career', 'detail'], ['Data centre efficiency', '#datacentre', 'model'], ['Floating solar lake explorer', '#solar', 'model'],
    ['Wind blade simulation', '#wind', 'model'], ['ERP implementation flow', '#erp', 'detail'], ['Project Spark', '#spark', 'detail'],
    ['Sensor enclosure', '#enclosure', 'detail'], ['Skills and where they were used', '#skills', 'detail']
  ];
  var pal = $('palette'), q = $('pal-q'), list = $('pal-list'), selIdx = 0, shown = [];
  function renderPal() {
    var term = q.value.trim().toLowerCase();
    shown = DEST.filter(function (d) { return !term || d[0].toLowerCase().indexOf(term) !== -1; });
    selIdx = Math.min(selIdx, Math.max(0, shown.length - 1));
    list.innerHTML = '';
    shown.forEach(function (d, i) {
      var li = document.createElement('li');
      li.id = 'pal-opt-' + i;
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', String(i === selIdx));
      li.innerHTML = '<b></b><span aria-hidden="true"></span>';
      li.firstChild.textContent = d[0];
      li.lastChild.textContent = d[2];
      li.setAttribute('aria-label', d[0]);
      li.addEventListener('mousedown', function (e) { e.preventDefault(); go(i); });
      list.appendChild(li);
    });
    if (!shown.length) {
      var none = document.createElement('li');
      none.className = 'none';
      none.textContent = 'No section matches. Try "solar", "wind" or "contact".';
      list.appendChild(none);
    }
    q.setAttribute('aria-activedescendant', shown.length ? 'pal-opt-' + selIdx : '');
    q.setAttribute('aria-expanded', String(shown.length > 0));
    var cur = $('pal-opt-' + selIdx);
    if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest' });
  }
  function go(i) {
    var d = shown[i];
    if (!d) return;
    pal.close();
    if (openPanel && !panels[d[1].slice(1)]) {
      /* close without history.back(), which would race with the new hash */
      openedInApp = false;
      close(true);
    }
    location.hash = d[1];
    if (!panels[d[1].slice(1)]) {
      var t = $(d[1].slice(1));
      if (t) {
        var h = t.querySelector('h1, h2') || t;
        h.setAttribute('tabindex', '-1');
        h.focus({ preventScroll: true });
        t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
      }
    }
  }
  function openPal() {
    if (typeof pal.showModal !== 'function') return;
    q.value = ''; selIdx = 0; renderPal();
    pal.showModal();
    q.focus();
  }
  $('palette-btn').addEventListener('click', openPal);
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); pal.open ? pal.close() : openPal(); }
  });
  q.addEventListener('input', function () { selIdx = 0; renderPal(); });
  q.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); selIdx = Math.min(shown.length - 1, selIdx + 1); renderPal(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); selIdx = Math.max(0, selIdx - 1); renderPal(); }
    else if (e.key === 'Enter') { e.preventDefault(); go(selIdx); }
  });
  pal.addEventListener('click', function (e) { if (e.target === pal) pal.close(); });

  /* ---------- Roles: filter and open from the career graphics ---------- */
  var chips = document.querySelectorAll('.filters .chip');
  var roles = document.querySelectorAll('.role');
  function setFilter(f) {
    chips.forEach(function (c) { c.setAttribute('aria-pressed', String(c.getAttribute('data-filter') === f)); });
    roles.forEach(function (r) { r.hidden = !K.matchesFilter(r.getAttribute('data-tags'), f); });
  }
  chips.forEach(function (c) { c.addEventListener('click', function () { setFilter(c.getAttribute('data-filter')); }); });
  function openRole(id) {
    if (!openPanel || openPanel.id !== 'career') { pendingRole = id; location.hash = 'career'; return; }
    var role = $(id);
    if (!role) return;
    setFilter('all');
    var d = role.querySelector('details');
    d.open = true;
    role.classList.remove('flash'); void role.offsetWidth; role.classList.add('flash');
    role.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    d.querySelector('summary').focus({ preventScroll: true });
  }

  /* ---------- Counters ---------- */
  function countUp(el) {
    var target = parseInt(el.getAttribute('data-count'), 10), t0 = null;
    function step(ts) {
      if (t0 === null) t0 = ts;
      var p = Math.min((ts - t0) / 1100, 1);
      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  if (!reduce && 'IntersectionObserver' in window) {
    var cio = new IntersectionObserver(function (en) {
      en.forEach(function (e) { if (e.isIntersecting) { countUp(e.target); cio.unobserve(e.target); } });
    }, { threshold: 0.6 });
    document.querySelectorAll('[data-count]').forEach(function (c) { cio.observe(c); });
  }

  /* ---------- Contact ---------- */
  $('contact-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target;
    window.location.href = K.contactMailto(ADDR, { name: f.name.value, topic: f.topic.value, message: f.message.value });
  });
})();
