/* FacturaCheck PE — app.js. Estado mínimo, render con FC.* (render.js), eventos delegados. */
(function () {
  'use strict';
  const cfg = window.FC_CONFIG, FC = window.FC, app = document.getElementById('app');
  const store = {
    get: (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento */ } },
  };
  const mq = window.matchMedia('(max-width: 960px)');
  const s = {
    lang: store.get('fc.lang', 'es'),
    theme: store.get('fc.theme', window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
    page: 'workbench', mob: mq.matches, today: new Date().toISOString().slice(0, 10),
    data: null, selected: null, filter: 'all', sort: null, xmlOpen: false, sheetOpen: false,
    loading: false, files: [], banner: null, rules: null, last: null,
  };

  /* ---------- API ---------- */
  const api = {
    json: (r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); },
    samples: () => (cfg.demo ? Promise.resolve(window.FC_DEMO.samples) : fetch(cfg.apiBase + '/api/samples').then(api.json)),
    rules: (lang) => (cfg.demo ? Promise.resolve(window.FC_DEMO.rules[lang]) : fetch(cfg.apiBase + '/api/rules?lang=' + lang).then(api.json)),
    validate: (files, onProgress) => new Promise((ok, fail) => {
      if (cfg.demo) return fail(new Error('demo: sin API'));
      const fd = new FormData(); files.forEach((f) => fd.append('files', f, f.name));
      const x = new XMLHttpRequest(); x.open('POST', cfg.apiBase + '/api/validate'); x.timeout = 30000;
      x.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
      x.upload.onload = () => onProgress(1);
      x.onload = () => (x.status >= 200 && x.status < 300 ? ok(JSON.parse(x.responseText)) : fail(new Error('POST /api/validate → ' + x.status)));
      x.onerror = () => fail(new Error('POST /api/validate → red'));
      x.ontimeout = () => fail(new Error('POST /api/validate → 30 s'));
      x.send(fd);
    }),
    file: (path, invoices) => (cfg.demo && path.endsWith('.csv')
      ? Promise.resolve(new Blob([FC.errorRows(s.data).map((r) => r.slice(0, 5).join(',') + ',"' + r[5] + '"').join('\n')], { type: 'text/csv' }))
      : cfg.demo ? Promise.reject(new Error('demo: sin API'))
      : fetch(cfg.apiBase + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ invoices: invoices, lang: 'es' }) })
        .then((r) => { if (!r.ok) throw new Error('POST ' + path + ' → ' + r.status); return r.blob(); })),
  };
  const save = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  const fail = (e) => { s.loading = false; s.banner = { kind: 'api', err: e.message }; draw(); };

  /* ---------- acciones ---------- */
  const setData = (d) => {
    s.data = d; s.loading = false; s.banner = null; s.filter = 'all'; s.sort = null; s.xmlOpen = false; s.sheetOpen = false;
    const f = d.invoices.find((x) => x.status === 'issues') || d.invoices[0]; s.selected = f ? f.id : null;
  };
  const size = (b) => (b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(1).replace('.', ',') + ' kB' : (b / 1048576).toFixed(1).replace('.', ',') + ' MB');
  const loadSamples = () => {
    s.last = { kind: 'samples' }; s.banner = null; s.loading = true; s.files = [{ name: 'GET /api/samples', size: '', phase: 'read' }]; draw();
    api.samples().then((d) => { setData(d); draw(); }).catch(fail);
  };
  const ingest = (list) => {
    const all = Array.from(list); if (!all.length) return;
    if (all.length > cfg.maxFiles) { s.banner = { kind: 'toomany', n: all.length }; return draw(); }
    const big = all.find((f) => f.size > cfg.maxFileMB * 1048576);
    const files = all.filter((f) => f.size <= cfg.maxFileMB * 1048576);
    s.banner = big ? { kind: 'toolarge', file: big.name, mb: (big.size / 1048576).toFixed(1).replace('.', ',') } : null;
    if (!files.length) return draw();
    send(files);
  };
  const send = (files) => {
    s.last = { kind: 'files', files: files }; s.loading = true;
    const total = files.reduce((a, f) => a + f.size, 0) || 1;
    const setPhase = (frac) => {
      let acc = 0;
      s.files = files.map((f) => {
        const a = acc / total, b = (acc + f.size) / total; acc += f.size;
        const ph = frac >= 1 ? 'read' : frac >= b ? 'sent' : frac > a ? 'up' : 'wait';
        const pct = frac >= 1 ? 100 : Math.max(0, Math.min(100, ((frac - a) / (b - a || 1)) * 100));
        return { name: f.name, size: size(f.size), phase: ph, pct: pct };
      });
      draw();
    };
    setPhase(0);
    api.validate(files, setPhase).then((d) => { s.files = s.files.map((f) => Object.assign(f, { phase: 'done' })); setData(d); draw(); }).catch(fail);
  };
  const invoices = () => (s.data ? s.data.invoices : []);
  const download = (kind) => {
    const xl = kind === 'xlsx';
    api.file(xl ? '/api/export.xlsx' : '/api/export-errors.csv', invoices()).then((b) => save(b, xl ? 'registro-de-compras.xlsx' : 'errores.csv')).catch(fail);
  };
  const open = (id, fromKeyboard) => { s.selected = id; s.xmlOpen = false; if (s.mob) s.sheetOpen = true; draw(); if (s.mob && fromKeyboard !== false) { const d = app.querySelector('[data-det]'); d && d.focus && (d.tabIndex = -1, d.focus()); } };

  /* ---------- render ---------- */
  function route() {
    const p = (location.hash.replace(/^#\//, '') || 'workbench').split('?')[0];
    s.page = ['workbench', 'rules', 'export', 'built', 'case'].indexOf(p) >= 0 ? p : 'workbench';
    if (s.page === 'rules') loadRules();
  }
  function loadRules() {
    const lang = s.lang;
    if (s.rules && s.rules.lang === lang) return;
    api.rules(lang).then((r) => { s.rules = { lang: lang, list: r }; draw(); }).catch(() => { s.rules = { lang: lang, list: [] }; draw(); });
  }
  function content() {
    switch (s.page) {
      case 'rules': return FC.rulesPage(s.lang, s.rules ? s.rules.list : []);
      case 'export': return FC.exportPage(s.lang, s.data);
      case 'built': return FC.builtPage(s.lang);
      case 'case': return FC.casePage(s.lang);
      default: return FC.workbench(Object.assign({}, s, { rules: s.rules && s.rules.lang === s.lang ? s.rules.list.reduce((a, r) => (a[r.code] = r, a), {}) : null }));
    }
  }
  function draw() {
    const a = document.activeElement; const key = a && a.closest && a.closest('[data-action],[data-id],[data-file]');
    const sel = key ? (key.dataset.id ? '[data-id="' + key.dataset.id + '"]' : key.dataset.action ? '[data-action="' + key.dataset.action + '"]' + (key.dataset.v ? '[data-v="' + key.dataset.v + '"]' : '') : null) : null;
    app.className = 'fc' + (s.mob ? ' mob' : ''); app.dataset.theme = s.theme; app.lang = s.lang;
    document.documentElement.lang = s.lang;
    app.innerHTML = FC.shell({ lang: s.lang, theme: s.theme, page: s.page, mob: s.mob }, content());
    document.title = 'FacturaCheck PE · ' + FC.I18N[s.lang].nav[s.page];
    if (sel) { const n = app.querySelector(sel); n && n.focus({ preventScroll: true }); }
  }

  /* ---------- eventos ---------- */
  app.addEventListener('click', (e) => {
    const t = e.target.closest('[data-action],tr.r'); if (!t) return;
    if (t.matches('tr.r')) return open(t.dataset.id, false);
    const v = t.dataset.v;
    switch (t.dataset.action) {
      case 'lang': s.lang = v; store.set('fc.lang', v); if (s.page === 'rules') loadRules(); draw(); break;
      case 'theme': s.theme = v; store.set('fc.theme', v); draw(); break;
      case 'samples': loadSamples(); break;
      case 'retry': s.last && (s.last.kind === 'samples' ? loadSamples() : send(s.last.files)); break;
      case 'filter': s.filter = v; draw(); break;
      case 'sort': s.sort = s.sort && s.sort.key === v ? { key: v, dir: s.sort.dir === 'asc' ? 'desc' : 'asc' } : { key: v, dir: 'asc' }; draw(); break;
      case 'xml': s.xmlOpen = !s.xmlOpen; draw(); break;
      case 'goto': s.filter = 'all'; open(v, false); break;
      case 'close': { const id = s.selected; s.sheetOpen = false; draw(); const r = app.querySelector('[data-id="' + id + '"]'); r && r.focus(); break; }
      case 'xlsx': case 'csv': download(t.dataset.action); break;
      case 'clear': s.data = null; s.selected = null; s.banner = null; s.sheetOpen = false; s.files = []; s.last = null; draw(); break;
    }
  });
  app.addEventListener('change', (e) => { if (e.target.matches('[data-file]')) { ingest(e.target.files); e.target.value = ''; } });
  app.addEventListener('dragover', (e) => { const d = e.target.closest('[data-drop]'); if (d) { e.preventDefault(); d.classList.add('over'); } });
  app.addEventListener('dragleave', (e) => { const d = e.target.closest('[data-drop]'); if (d) d.classList.remove('over'); });
  app.addEventListener('drop', (e) => { const d = e.target.closest('[data-drop]'); if (d) { e.preventDefault(); d.classList.remove('over'); ingest(e.dataTransfer.files); } });
  window.addEventListener('dragover', (e) => e.preventDefault()); window.addEventListener('drop', (e) => e.preventDefault());
  app.addEventListener('keydown', (e) => {
    const r = e.target.closest('tr.r');
    if (r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); return open(r.dataset.id); }
    if (r && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); const n = e.key === 'ArrowDown' ? r.nextElementSibling : r.previousElementSibling; n && n.focus && n.focus(); }
    if (e.key === 'Escape' && s.sheetOpen) { s.sheetOpen = false; const id = s.selected; draw(); const x = app.querySelector('[data-id="' + id + '"]'); x && x.focus(); }
  });
  window.addEventListener('hashchange', () => { route(); draw(); window.scrollTo(0, 0); });
  (mq.addEventListener ? mq.addEventListener.bind(mq, 'change') : mq.addListener.bind(mq))((e) => { s.mob = e.matches; s.sheetOpen = false; draw(); });

  route(); draw();
})();
