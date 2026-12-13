(function (root, factory) {
  var m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else { root.KVCG = root.KVCG || {}; root.KVCG.spark = m; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var STAGES = ['Validation', 'Review', 'Consolidation', 'Escalation', 'Human review'];
  var STEP_MS = 700;
  var REQUIRED = ['Parties', 'Scope', 'Term', 'Payment'];
  var RANK = { high: 3, medium: 2, low: 1 };

  /* Made-up contracts. No real companies, no real data. */
  var SAMPLES = [
    {
      id: 'facilities', title: 'Facilities maintenance agreement', parties: ['Client', 'Vendor A'],
      clauses: [
        { id: 'c1', heading: 'Parties', text: 'This agreement is between Client and Vendor A, a facilities services provider.', fields: {} },
        { id: 'c2', heading: 'Scope', text: "Vendor A provides monthly preventive maintenance for Client's building systems and responds to urgent faults within 24 hours.", fields: {} },
        { id: 'c3', heading: 'Term', text: "Twelve months from the start date. It renews for further twelve-month periods unless either party gives 60 days' written notice.", fields: { months: 12, autoRenew: true, noticeDays: 60 } },
        { id: 'c4', heading: 'Payment', text: 'Client pays each monthly invoice within 30 days of receipt.', fields: { days: 30 } },
        { id: 'c5', heading: 'Termination', text: "Either party may end this agreement for convenience with 90 days' written notice.", fields: { convenience: true } },
        { id: 'c6', heading: 'Limitation of liability', text: "Each party's total liability is capped at the fees paid in the previous twelve months.", fields: {} },
        { id: 'c7', heading: 'Governing law', text: 'This agreement is governed by the laws of the Philippines.', fields: {} }
      ]
    },
    {
      id: 'software', title: 'Software subscription', parties: ['Client', 'Vendor B'],
      clauses: [
        { id: 'c1', heading: 'Parties', text: 'This agreement is between Client and Vendor B, a software provider.', fields: {} },
        { id: 'c2', heading: 'Scope', text: 'Vendor B provides hosted access to its project tracking software for up to 50 Client users, including their names and work emails.', fields: { personalData: true } },
        { id: 'c3', heading: 'Term', text: 'Twelve months from the start date, ending automatically unless the parties agree in writing to extend it.', fields: { months: 12, autoRenew: false } },
        { id: 'c4', heading: 'Termination', text: "Either party may end this agreement for convenience with 30 days' written notice.", fields: { convenience: true } },
        { id: 'c5', heading: 'Limitation of liability', text: "Vendor B's total liability is capped at the annual subscription fee.", fields: {} },
        { id: 'c6', heading: 'Data protection', text: "Vendor B processes personal data only on Client's instructions and keeps it secure.", fields: {} },
        { id: 'c7', heading: 'Governing law', text: 'This agreement is governed by the laws of the Philippines.', fields: {} }
      ]
    },
    {
      id: 'supply', title: 'Supply agreement', parties: ['Client', 'Vendor C'],
      clauses: [
        { id: 'c1', heading: 'Parties', text: 'This agreement is between Client and Vendor C, a supplier of office equipment.', fields: {} },
        { id: 'c2', heading: 'Scope', text: "Vendor C delivers office equipment to Client's sites and keeps delivery contact details of Client staff on file.", fields: { personalData: true } },
        { id: 'c3', heading: 'Term', text: 'Twelve months from the start date. It renews automatically for further twelve-month periods.', fields: { months: 12, autoRenew: true, noticeDays: 0 } },
        { id: 'c4', heading: 'Payment', text: 'Client pays each invoice within 90 days of receipt.', fields: { days: 90 } },
        { id: 'c5', heading: 'Termination', text: 'Either party may end this agreement only for an unremedied material breach.', fields: { convenience: false } }
      ]
    }
  ];

  function find(contract, heading) {
    var cs = (contract && contract.clauses) || [];
    for (var i = 0; i < cs.length; i++) if (cs[i].heading === heading) return cs[i];
    return null;
  }

  var PLAYBOOK = [
    { id: 'pay-days', title: 'Payment terms over 60 days', severity: 'medium', check: function (c) {
      var p = find(c, 'Payment');
      return p && p.fields && p.fields.days > 60 ? { clause: p.heading, note: 'Payment is due in ' + p.fields.days + ' days; the playbook limit is 60.' } : null;
    } },
    { id: 'liability', title: 'No limitation of liability', severity: 'high', check: function (c) {
      return find(c, 'Limitation of liability') ? null : { clause: null, note: 'No limitation of liability clause, so exposure is uncapped.' };
    } },
    { id: 'auto-renew', title: 'Auto-renewal without notice period', severity: 'medium', check: function (c) {
      var t = find(c, 'Term');
      return t && t.fields && t.fields.autoRenew && !t.fields.noticeDays ? { clause: t.heading, note: 'Renews automatically and gives no notice period to opt out.' } : null;
    } },
    { id: 'convenience', title: 'Termination for convenience missing', severity: 'low', check: function (c) {
      var t = find(c, 'Termination');
      return t && t.fields && t.fields.convenience ? null : { clause: t ? t.heading : null, note: 'Neither party can end the agreement without cause.' };
    } },
    { id: 'law', title: 'Governing law missing', severity: 'medium', check: function (c) {
      return find(c, 'Governing law') ? null : { clause: null, note: 'No governing law clause, so disputes have no set legal basis.' };
    } },
    { id: 'data', title: 'Data protection clause missing', severity: 'high', check: function (c) {
      var cs = c.clauses || [], pd = null;
      for (var i = 0; i < cs.length; i++) if (cs[i].fields && cs[i].fields.personalData) { pd = cs[i]; break; }
      return pd && !find(c, 'Data protection') ? { clause: pd.heading, note: 'Personal data is processed but there is no data protection clause.' } : null;
    } }
  ];

  function validate(contract) {
    var missing = REQUIRED.filter(function (h) { return !find(contract, h); });
    return { ok: missing.length === 0, missing: missing };
  }

  function review(contract) {
    var out = [];
    PLAYBOOK.forEach(function (r) {
      var hit = r.check(contract);
      if (hit) out.push({ ruleId: r.id, title: r.title, severity: r.severity, clause: hit.clause, note: hit.note });
    });
    out.sort(function (a, b) { return RANK[b.severity] - RANK[a.severity]; });
    return out;
  }

  function consolidate(findings) {
    var counts = { high: 0, medium: 0, low: 0 }, top = null;
    (findings || []).forEach(function (f) {
      counts[f.severity]++;
      if (!top || RANK[f.severity] > RANK[top]) top = f.severity;
    });
    var total = counts.high + counts.medium + counts.low;
    var summary = total === 0
      ? 'No findings: the contract matches the playbook.'
      : total + (total === 1 ? ' finding' : ' findings') + ' (' + counts.high + ' high, ' + counts.medium + ' medium, ' + counts.low + ' low); highest severity is ' + top + '.';
    return { counts: counts, top: top, summary: summary };
  }

  function escalate(summary) {
    var c = (summary && summary.counts) || {};
    return (c.high || 0) > 0 || (c.medium || 0) >= 3;
  }

  /* ---------- UI ---------- */
  var uid = 0;

  function h(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  var SVGNS = 'http://www.w3.org/2000/svg';
  function icon(d) {
    var s = document.createElementNS(SVGNS, 'svg');
    s.setAttribute('viewBox', '0 0 16 16'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'gs-ico');
    var p = document.createElementNS(SVGNS, 'path');
    p.setAttribute('d', d); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor');
    p.setAttribute('stroke-width', '2'); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round');
    s.appendChild(p); return s;
  }
  function checkIcon() { return icon('M3.5 8.5l3 3 6-7'); }
  function crossIcon() { return icon('M4 4l8 8M12 4l-8 8'); }

  function mount(el, ctx) {
    ctx = ctx || {};
    var reduce = !!ctx.reduce;
    var id = 'gs' + (++uid);
    var timers = [], runId = 0, t0 = 0, audit = [], state = 'idle';
    var sample = SAMPLES[0], findings = [], destroyed = false, ro = null;
    var stepEls = [], clauseEls = {};

    el.textContent = '';
    var rootEl = h('div', 'gs');
    el.appendChild(rootEl);

    rootEl.appendChild(h('p', 'gs-note', 'Illustrative demo with made-up contracts and rules. Not the pilot’s data.'));
    rootEl.appendChild(h('p', 'gs-lede', 'Four automated stages prepare the review. A person makes the final decision.'));

    var controls = h('div', 'gs-controls');
    var field = h('div', 'gs-field');
    var lab = h('label', 'gs-label', 'Sample contract'); lab.setAttribute('for', id + '-sel');
    var sel = h('select', 'gs-select'); sel.id = id + '-sel';
    SAMPLES.forEach(function (s) { var o = h('option', null, s.title); o.value = s.id; sel.appendChild(o); });
    field.appendChild(lab); field.appendChild(sel);
    var runBtn = h('button', 'gs-btn gs-primary', 'Run review'); runBtn.type = 'button';
    controls.appendChild(field); controls.appendChild(runBtn);
    rootEl.appendChild(controls);

    var ol = h('ol', 'gs-stepper'); ol.setAttribute('aria-label', 'Workflow stages');
    STAGES.forEach(function (name, i) {
      var li = h('li', 'gs-step'); li.setAttribute('data-state', 'pending');
      var mk = h('span', 'gs-mark'); var num = h('span', 'gs-num', String(i + 1)); mk.appendChild(num);
      var tx = h('span', 'gs-stage', name);
      var sr = h('span', 'gs-sr', ' (pending)');
      li.appendChild(mk); li.appendChild(tx); li.appendChild(sr);
      ol.appendChild(li); stepEls.push({ li: li, mk: mk, num: num, sr: sr });
    });
    rootEl.appendChild(ol);

    var body = h('div', 'gs-body');
    var results = h('div', 'gs-results'); results.setAttribute('aria-live', 'polite'); results.setAttribute('aria-atomic', 'false');
    var viewerWrap = h('div', 'gs-viewer');
    var vHead = h('p', 'gs-vhead');
    var vList = h('ol', 'gs-clauses'); vList.tabIndex = 0; vList.setAttribute('aria-label', 'Contract text');
    viewerWrap.appendChild(vHead); viewerWrap.appendChild(vList);
    body.appendChild(results); body.appendChild(viewerWrap);
    rootEl.appendChild(body);

    function paintViewer() {
      vHead.textContent = sample.title + ' · ' + sample.parties.join(' and ');
      vList.textContent = ''; clauseEls = {};
      sample.clauses.forEach(function (c) {
        var li = h('li', 'gs-clause');
        li.appendChild(h('span', 'gs-ch', c.heading));
        li.appendChild(h('span', 'gs-ct', c.text));
        vList.appendChild(li); clauseEls[c.heading] = li;
      });
    }

    function highlight(heading) {
      Object.keys(clauseEls).forEach(function (k) { clauseEls[k].classList.remove('gs-hl'); });
      var li = heading && clauseEls[heading];
      if (!li) return;
      li.classList.add('gs-hl');
      if (vList.scrollHeight > vList.clientHeight) vList.scrollTop = Math.max(0, li.offsetTop - vList.offsetTop - 8);
    }

    function clearTimers() { timers.forEach(clearTimeout); timers = []; }
    function later(fn, ms) { timers.push(setTimeout(fn, ms)); }

    var STATE_WORD = { pending: 'pending', active: 'in progress', done: 'done', failed: 'failed', skipped: 'not run' };
    function setStep(i, st) {
      var s = stepEls[i]; if (!s) return;
      s.li.setAttribute('data-state', st);
      if (st === 'active') s.li.setAttribute('aria-current', 'step'); else s.li.removeAttribute('aria-current');
      s.mk.textContent = '';
      if (st === 'done') s.mk.appendChild(checkIcon());
      else if (st === 'failed') s.mk.appendChild(crossIcon());
      else s.mk.appendChild(s.num);
      s.sr.textContent = ' (' + STATE_WORD[st] + ')';
    }

    function logAudit(text) {
      audit.push({ t: '+' + ((performance.now() - t0) / 1000).toFixed(1) + ' s', text: text });
    }

    function card(title) {
      var c = h('section', 'gs-card');
      c.appendChild(h('h3', 'gs-ctitle', title));
      results.appendChild(c); return c;
    }

    function chip(sev) { return h('span', 'gs-chip gs-' + sev, sev); }

    function reset() {
      runId++; clearTimers(); state = 'idle'; findings = []; audit = [];
      results.textContent = '';
      STAGES.forEach(function (_, i) { setStep(i, 'pending'); });
      Object.keys(clauseEls).forEach(function (k) { clauseEls[k].classList.remove('gs-hl'); });
      results.appendChild(h('p', 'gs-idle', 'Choose a contract and select Run review. Each stage reports here as it finishes.'));
    }

    function run() {
      reset();
      results.textContent = '';
      var my = runId; t0 = performance.now(); state = 'running';
      var summary = null, esc = false;

      function stage(i, work) {
        setStep(i, 'active');
        if (reduce) work();
        else later(function () { if (my === runId && !destroyed) work(); }, STEP_MS);
      }

      function auditCard() {
        var c = card('Audit trail');
        var ul = h('ul', 'gs-audit');
        audit.forEach(function (a) {
          var li = h('li', 'gs-ali'); li.appendChild(h('span', 'gs-at', a.t)); li.appendChild(h('span', 'gs-atx', a.text)); ul.appendChild(li);
        });
        c.appendChild(ul);
      }

      function s0() {
        stage(0, function () {
          var v = validate(sample), c = card('Validation');
          if (!v.ok) {
            setStep(0, 'failed');
            for (var k = 1; k < STAGES.length; k++) setStep(k, 'skipped');
            c.appendChild(h('p', 'gs-line', 'Fail: a required clause is missing.'));
            c.appendChild(h('p', 'gs-line gs-strong', 'Returned to sender: missing ' + v.missing.join(', ') + '.'));
            c.appendChild(h('p', 'gs-line gs-muted', 'The run stops here. No review is made until the contract is complete.'));
            logAudit('Validation: failed, missing ' + v.missing.join(', '));
            state = 'returned';
            auditCard();
            return;
          }
          setStep(0, 'done');
          c.appendChild(h('p', 'gs-line', 'Pass: all ' + REQUIRED.length + ' required clauses are present (' + REQUIRED.join(', ') + ').'));
          logAudit('Validation: passed');
          s1();
        });
      }
      function s1() {
        stage(1, function () {
          findings = review(sample);
          var c = card('Review against the playbook');
          if (!findings.length) c.appendChild(h('p', 'gs-line', 'No playbook rule was triggered.'));
          else {
            var ul = h('ul', 'gs-findings');
            findings.forEach(function (f) {
              var li = h('li', 'gs-fli');
              var b = h('button', 'gs-find'); b.type = 'button'; b.setAttribute('aria-pressed', 'false');
              var top = h('span', 'gs-ftop');
              top.appendChild(chip(f.severity));
              top.appendChild(h('span', 'gs-ftitle', f.title));
              b.appendChild(top);
              b.appendChild(h('span', 'gs-fclause', f.clause ? 'Clause: ' + f.clause : 'Clause: missing from contract'));
              b.appendChild(h('span', 'gs-fnote', f.note));
              b.addEventListener('click', function () {
                var on = b.getAttribute('aria-pressed') !== 'true';
                Array.prototype.forEach.call(ul.querySelectorAll('.gs-find'), function (x) { x.setAttribute('aria-pressed', 'false'); });
                if (on) { b.setAttribute('aria-pressed', 'true'); highlight(f.clause); }
                else highlight(null);
              });
              li.appendChild(b); ul.appendChild(li);
            });
            c.appendChild(ul);
            c.appendChild(h('p', 'gs-line gs-muted', 'Select a finding to see its clause in the contract.'));
          }
          setStep(1, 'done');
          logAudit('Review: ' + findings.length + (findings.length === 1 ? ' finding' : ' findings'));
          s2();
        });
      }
      function s2() {
        stage(2, function () {
          summary = consolidate(findings);
          var c = card('Consolidation');
          c.appendChild(h('p', 'gs-line', summary.summary));
          var counts = h('p', 'gs-counts');
          ['high', 'medium', 'low'].forEach(function (k) {
            var s = h('span', 'gs-count'); s.appendChild(chip(k)); s.appendChild(h('span', 'gs-n', String(summary.counts[k]))); counts.appendChild(s);
          });
          c.appendChild(counts);
          setStep(2, 'done');
          logAudit('Consolidation: ' + summary.counts.high + ' high, ' + summary.counts.medium + ' medium, ' + summary.counts.low + ' low');
          s3();
        });
      }
      function s3() {
        stage(3, function () {
          esc = escalate(summary);
          var c = card('Escalation');
          c.appendChild(h('p', 'gs-line gs-strong', esc ? 'Escalated to legal reviewer' : 'No escalation needed'));
          c.appendChild(h('p', 'gs-line gs-muted', esc ? 'Rule: any high finding, or three or more medium findings.' : 'No high findings and fewer than three medium findings.'));
          setStep(3, 'done');
          logAudit('Escalation: ' + (esc ? 'escalated to legal reviewer' : 'not needed'));
          s4();
        });
      }
      function s4() {
        setStep(4, 'active');
        state = 'awaiting';
        var c = card('Human review');
        c.appendChild(h('p', 'gs-line', (esc ? 'A legal reviewer picks this up. ' : '') + 'The AI assists; the person decides. Nothing is final until you choose.'));
        var row = h('div', 'gs-actions');
        var ok = h('button', 'gs-btn gs-primary', 'Approve'); ok.type = 'button';
        var ch = h('button', 'gs-btn', 'Request changes'); ch.type = 'button';
        row.appendChild(ok); row.appendChild(ch); c.appendChild(row);
        function decide(txt, entry) {
          if (my !== runId || state !== 'awaiting') return;
          state = 'done';
          ok.disabled = true; ch.disabled = true;
          setStep(4, 'done');
          logAudit('Human review: ' + entry);
          var fin = h('p', 'gs-final gs-strong', txt); fin.tabIndex = -1;
          c.appendChild(fin);
          auditCard();
          fin.focus({ preventScroll: true });
        }
        var n = findings.length + (findings.length === 1 ? ' finding' : ' findings');
        ok.addEventListener('click', function () { decide('Approved by the reviewer. The AI flagged ' + n + '; the person made the call.', 'approved by reviewer'); });
        ch.addEventListener('click', function () { decide('Changes requested by the reviewer. The contract goes back for revision.', 'changes requested by reviewer'); });
      }
      s0();
    }

    function onSample() {
      sample = SAMPLES.filter(function (s) { return s.id === sel.value; })[0] || SAMPLES[0];
      paintViewer(); reset();
    }

    function size() {
      var w = el.clientWidth || 0;
      rootEl.classList.toggle('gs-narrow', w > 0 && w < 560);
      rootEl.classList.toggle('gs-stack', w > 0 && w < 760);
    }
    sel.addEventListener('change', onSample);
    runBtn.addEventListener('click', run);
    if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(size); ro.observe(el); }
    else window.addEventListener('resize', size);
    size(); paintViewer(); reset();

    return {
      update: function () { size(); },
      destroy: function () {
        destroyed = true; runId++; clearTimers();
        sel.removeEventListener('change', onSample); runBtn.removeEventListener('click', run);
        if (ro) ro.disconnect(); else window.removeEventListener('resize', size);
        el.textContent = '';
      }
    };
  }

  return {
    STAGES: STAGES, SAMPLES: SAMPLES, PLAYBOOK: PLAYBOOK, REQUIRED: REQUIRED,
    validate: validate, review: review, consolidate: consolidate, escalate: escalate, mount: mount
  };
});
