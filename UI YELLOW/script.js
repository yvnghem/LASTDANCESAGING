/* ============================================================
   DARK SYSTEM — SPA Page Switching (original behaviour kept)
   + UI layer: loading bar, mobile top bar/drawer, toasts, help
     dialog, dropzone preview + validation, history search and
     CSV export, settings validation + browser persistence.
   ============================================================ */

const MAIN_SELECTOR = '.main';

// Which page is actually rendered. (location is already updated when
// popstate fires, so comparing against it made Back/Forward skip the swap.)
let shownFile = location.pathname.split('/').pop() || 'index.html';

async function navigate(url, push = true) {
  if (url === shownFile) { UI.closeMenu(); return; }

  const currentMain = document.querySelector(MAIN_SELECTOR);
  if (!currentMain) return;

  UI.progress(true);
  // Fade out
  currentMain.style.opacity = '0';
  currentMain.style.transform = 'translateY(6px)';

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('Failed to load');
    const html = await res.text();

    const doc = new DOMParser().parseFromString(html, 'text/html');
    const newMain = doc.querySelector(MAIN_SELECTOR);
    if (!newMain) throw new Error('No main content');

    setTimeout(() => {
      currentMain.innerHTML = newMain.innerHTML;
      currentMain.style.opacity = '1';
      currentMain.style.transform = 'translateY(0)';
      window.scrollTo({ top: 0, behavior: 'smooth' });
      shownFile = url;
      UI.afterSwap();
      UI.progress(false);
    }, 150);

    // Update sidebar active state
    document.querySelectorAll('.nav-item').forEach(item => {
      item.classList.toggle('active', item.getAttribute('href') === url);
    });

    // Update document title
    document.title = doc.title;

    if (push) history.pushState({ url }, '', url);
    UI.closeMenu();
  } catch (err) {
    // Fallback: regular navigation
    window.location.href = url;
  }
}

/* ---- Intercept sidebar clicks ---- */
document.addEventListener('click', function (e) {
  const go = e.target.closest('[data-href]');          // buttons that act as links
  if (go) { navigate(go.getAttribute('data-href')); return; }

  const link = e.target.closest('.nav-item');
  if (!link) return;

  const href = link.getAttribute('href');
  if (!href || href.startsWith('http') || href.startsWith('#') || href.startsWith('mailto:')) return;

  e.preventDefault();
  navigate(href);
});

/* ---- Handle browser back/forward ---- */
window.addEventListener('popstate', function (e) {
  const url = (e.state && e.state.url) || location.pathname.split('/').pop() || 'index.html';
  navigate(url, false);
});

/* ---- Store initial state ---- */
history.replaceState({ url: location.pathname.split('/').pop() || 'index.html' }, '', location.href);

/* ---- Mark correct nav item on first load ---- */
document.addEventListener('DOMContentLoaded', function () {
  const currentFile = location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-item').forEach(item => {
    item.classList.toggle('active', item.getAttribute('href') === currentFile);
  });
});


/* ============================================================
   UI LAYER
   ============================================================ */
const UI = (() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const el = (tag, cls, html) => { const n = document.createElement(tag); if (cls) n.className = cls; if (html) n.innerHTML = html; return n; };

  /* ---------- pixel banana sprites (generated, no image files) ---------- */
  const PAL = { k:'#3A2A08', y:'#FFD84D', g:'#E5AE24', h:'#FFF3B0', s:'#8BA83A', b:'#6B4A12', e:'#3A2A08', p:'#FF9E8A' };
  function sprite(rows, px, cls = '') {
    const w = Math.max(...rows.map(r => r.length)), h = rows.length;
    let r = '';
    rows.forEach((row, y) => {
      let x = 0;
      while (x < w) {
        const c = row[x] || '.';
        if (c === '.') { x++; continue; }
        let e = x + 1; while (e < w && (row[e] || '.') === c) e++;
        r += `<rect x="${x}" y="${y}" width="${e - x}" height="1" fill="${PAL[c]}"/>`;
        x = e;
      }
    });
    return `<svg class="px ${cls}" viewBox="0 0 ${w} ${h}" width="${w * px}" height="${h * px}" shape-rendering="crispEdges" aria-hidden="true" focusable="false">${r}</svg>`;
  }
  function bananaRows(N, face) {
    const W = N + 2, O = 1;
    const o = { x: N * .46 + O, y: N * .54 + O, r: N * .45 }, k = N * .2;
    const i = { x: o.x + k, y: o.y - k, r: N * .43 };
    const dx = i.x - o.x, dy = i.y - o.y, d = Math.hypot(dx, dy);
    const a = (o.r * o.r - i.r * i.r + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, o.r * o.r - a * a));
    const mx = o.x + a * dx / d, my = o.y + a * dy / d;
    const t1 = { x: mx + hh * dy / d, y: my - hh * dx / d }, t2 = { x: mx - hh * dy / d, y: my + hh * dx / d };
    const g = Array.from({ length: W }, () => Array(W).fill('.'));
    const mask = (x, y) => { const cx = x + .5, cy = y + .5; return Math.hypot(cx - o.x, cy - o.y) <= o.r && Math.hypot(cx - i.x, cy - i.y) > i.r; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      if (!mask(x, y)) continue;
      const cx = x + .5, cy = y + .5, eO = o.r - Math.hypot(cx - o.x, cy - o.y), eI = Math.hypot(cx - i.x, cy - i.y) - i.r;
      let c = 'y';
      if (eO < N * .09) c = 'g'; else if (eI < N * .07) c = 'h';
      if (Math.hypot(cx - t1.x, cy - t1.y) < N * .13) c = 's';
      if (Math.hypot(cx - t2.x, cy - t2.y) < N * .1) c = 'b';
      g[y][x] = c;
    }
    const filled = (x, y) => g[y] && g[y][x] && g[y][x] !== '.' && g[y][x] !== 'k';
    const edge = [];
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++)
      if (g[y][x] === '.' && (filled(x + 1, y) || filled(x - 1, y) || filled(x, y + 1) || filled(x, y - 1))) edge.push([x, y]);
    edge.forEach(([x, y]) => g[y][x] = 'k');
    if (face) {
      const t = d + (o.r - i.r), u = { x: -.707, y: .707 }, pp = { x: .707, y: .707 };
      const c = { x: o.x + u.x * (o.r - t / 2), y: o.y + u.y * (o.r - t / 2) };
      const put = (ax, ay, ch, sz = 1) => { const px = Math.round(ax - sz / 2), py = Math.round(ay - sz / 2); for (let yy = 0; yy < sz; yy++) for (let xx = 0; xx < sz; xx++) if (g[py + yy] && g[py + yy][px + xx] && g[py + yy][px + xx] !== '.') g[py + yy][px + xx] = ch; };
      const at = (a, b) => [c.x + u.x * a * N + pp.x * b * N, c.y + u.y * a * N + pp.y * b * N];
      const eyeSz = N >= 24 ? 2 : 1;
      [-.1, .1].forEach(b => put(...at(-.03, b), 'e', eyeSz));
      [-.17, .17].forEach(b => put(...at(.04, b), 'p'));
      put(...at(.075, -.045), 'e'); put(...at(.095, 0), 'e'); put(...at(.075, .045), 'e');
    }
    return g.map(r => r.join(''));
  }
  const SPR = {
    logo:   sprite(bananaRows(16, false), 2),
    mascot: sprite(bananaRows(30, true), 5),
    small:  sprite(bananaRows(16, false), 3),
    splash: sprite(bananaRows(16, false), 5)
  };

  /* ---------- loading bar ---------- */
  let bar, barTimer;
  function progress(on) {
    if (!bar) { bar = el('div', 'nav-progress'); document.body.appendChild(bar); }
    clearTimeout(barTimer);
    if (on) { bar.style.transition = 'none'; bar.style.width = '0'; bar.classList.add('on'); void bar.offsetWidth; bar.style.transition = ''; bar.style.width = '72%'; }
    else { bar.style.width = '100%'; barTimer = setTimeout(() => { bar.classList.remove('on'); bar.style.width = '0'; }, 280); }
  }

  /* ---------- toasts ---------- */
  let stack;
  function toast(msg, type = 'info', detail = '') {
    if (!stack) { stack = el('div', 'toasts'); stack.setAttribute('role', 'status'); stack.setAttribute('aria-live', 'polite'); document.body.appendChild(stack); }
    const t = el('div', 'toast ' + type);
    t.textContent = msg;
    if (detail) { const s = el('small'); s.textContent = detail; t.appendChild(s); }
    stack.appendChild(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 260); }, 3600);
  }

  /* ---------- chrome: top bar, drawer, help dialog ---------- */
  function closeMenu() { document.body.classList.remove('menu-open'); }

  function decorateChrome() {
    const bi = $('.brand-icon'); if (bi && !bi.dataset.ui) { bi.dataset.ui = 1; bi.innerHTML = SPR.logo; }
    if (!$('.topbar')) {
      const bar = el('header', 'topbar',
        '<button type="button" class="topbar-btn" aria-label="Open menu"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>' +
        SPR.logo + '<span class="topbar-title">DARK SYSTEM</span>');
      $('.topbar-btn', bar).addEventListener('click', () => document.body.classList.toggle('menu-open'));
      document.body.insertBefore(bar, $('.app'));
      const back = el('div', 'backdrop');
      back.addEventListener('click', closeMenu);
      document.body.appendChild(back);
    }

    const help = $('.help-btn');
    if (help && !help.dataset.ui) {
      help.dataset.ui = 1;
      help.setAttribute('aria-label', 'How it works');
      const modal = el('div', 'modal');
      modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true'); modal.setAttribute('aria-labelledby', 'help-title');
      modal.innerHTML = `
        <div class="dialog">
          <div class="dialog-head">${SPR.small}<h3 id="help-title">How it works</h3><button type="button" class="dialog-x" aria-label="Close">&times;</button></div>
          <div class="dialog-body">
            <p>Grade Lakatan bananas from a single photo.</p>
            <ol class="steps">
              <li>Open Banana Inspection and add a clear, well-lit photo.</li>
              <li>YOLOv11-Nano locates each banana in the image.</li>
              <li>ResNet-50 classifies its ripeness and freshness.</li>
              <li>You get a quality score and a Pass, Caution or Fail result.</li>
            </ol>
            <button type="button" class="btn-primary dialog-close">Got it</button>
          </div>
        </div>`;
      document.body.appendChild(modal);
      const open = () => { modal.classList.add('open'); $('.dialog-close', modal).focus(); };
      const close = () => { modal.classList.remove('open'); help.focus(); };
      help.addEventListener('click', open);
      $('.dialog-close', modal).addEventListener('click', close);
      $('.dialog-x', modal).addEventListener('click', close);
      modal.addEventListener('click', e => { if (e.target === modal) close(); });
      document.addEventListener('keydown', e => { if (e.key === 'Escape') { close(); closeMenu(); } });
    }
  }

  /* ---------- theme + command palette ---------- */
  const PAGES = [
    { label: 'Dashboard', href: 'index.html', hint: 'Overview' },
    { label: 'Banana Inspection', href: 'inspection.html', hint: 'Upload and analyze' },
    { label: 'Inspection History', href: 'history.html', hint: 'Past records' },
    { label: 'Dataset', href: 'dataset.html', hint: 'Images and annotation' },
    { label: 'Model Performance', href: 'model.html', hint: 'Metrics' },
    { label: 'Settings', href: 'settings.html', hint: 'Configuration' }
  ];

  function initPalette() {
    if ($('.cmdk-modal')) return;
    const modal = el('div', 'modal cmdk-modal');
    modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true'); modal.setAttribute('aria-label', 'Quick navigation');
    modal.innerHTML = '<div class="cmdk"><input class="cmdk-input" type="text" placeholder="Go to a page or run a command…" aria-label="Search pages and commands" autocomplete="off"><ul class="cmdk-list" role="listbox"></ul><div class="cmdk-foot"><span><kbd>↑</kbd> <kbd>↓</kbd> navigate</span><span><kbd>Enter</kbd> open</span><span><kbd>Esc</kbd> close</span></div></div>';
    document.body.appendChild(modal);
    const input = $('.cmdk-input', modal), list = $('.cmdk-list', modal);
    let items = [], idx = 0;

    const build = () => {
      const q = input.value.trim().toLowerCase();
      items = [
        ...PAGES.map(p => ({ ...p, group: 'Pages', run: () => navigate(p.href) })),
        { label: 'Start a new inspection', hint: 'Upload a banana photo', group: 'Commands', run: () => navigate('inspection.html') }
      ].filter(i => !q || (i.label + ' ' + i.hint).toLowerCase().includes(q));
      idx = 0; list.innerHTML = '';
      if (!items.length) { list.innerHTML = '<li class="cmdk-empty">No results found.</li>'; return; }
      let g = '';
      items.forEach((it, n) => {
        if (it.group !== g) { g = it.group; list.appendChild(el('li', 'cmdk-group', g)); }
        const li = el('li', 'cmdk-item' + (n === 0 ? ' on' : ''), '<span></span><small></small>');
        li.setAttribute('role', 'option');
        $('span', li).textContent = it.label; $('small', li).textContent = it.hint;
        li.addEventListener('mousemove', () => mark(n));
        li.addEventListener('click', () => choose(n));
        list.appendChild(li);
      });
    };
    const mark = n => { idx = n; $$('.cmdk-item', list).forEach((li, i) => li.classList.toggle('on', i === n)); const on = $('.cmdk-item.on', list); if (on) on.scrollIntoView({ block: 'nearest' }); };
    const close = () => modal.classList.remove('open');
    const choose = n => { const it = items[n]; if (!it) return; close(); it.run(); };
    const open = () => { closeMenu(); modal.classList.add('open'); input.value = ''; build(); input.focus(); };

    input.addEventListener('input', build);
    input.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); mark(Math.min(idx + 1, items.length - 1)); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); mark(Math.max(idx - 1, 0)); }
      else if (e.key === 'Enter') { e.preventDefault(); choose(idx); }
    });
    modal.addEventListener('click', e => { if (e.target === modal) close(); });
    document.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); modal.classList.contains('open') ? close() : open(); }
      else if (e.key === 'Escape') close();
    });
    return open;
  }

  function decorateSidebar(open) {
    const sb = $('.sidebar');
    if (!sb || sb.dataset.ui) return;
    sb.dataset.ui = 1;
    const mac = /Mac|iPhone|iPad/.test(navigator.platform || '');
    const btn = el('button', 'cmdk-btn',
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><span>Quick search</span><kbd>' + (mac ? '⌘K' : 'Ctrl K') + '</kbd>');
    btn.type = 'button';
    btn.addEventListener('click', open);
    const nav = $('.nav', sb); sb.insertBefore(btn, nav);

  }

  /* numbers count up once when a page appears */
  function countUp(root) {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    $$('.stat-value', root).forEach(v => {
      const raw = v.textContent.trim();
      const m = raw.match(/^(\d[\d,]*)(\.\d+)?(%?)$/);
      if (!m || v.dataset.counted) return;
      v.dataset.counted = 1;
      const target = parseFloat(raw.replace(/[,%]/g, '')), dec = m[2] ? m[2].length - 1 : 0, comma = raw.includes(','), pct = m[3];
      const t0 = performance.now(), dur = 700;
      const fmt = n => { let t = n.toFixed(dec); if (comma) { const [a, b] = t.split('.'); t = Number(a).toLocaleString('en-US') + (b ? '.' + b : ''); } return t + pct; };
      const tick = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3); v.textContent = fmt(target * e); if (k < 1) requestAnimationFrame(tick); else v.textContent = raw; };
      requestAnimationFrame(tick);
    });
  }

  /* ---------- content enhancements ---------- */
  function labelTables(root) {            // lets tables reflow into cards on phones
    $$('.table', root).forEach(t => {
      const heads = $$('thead th', t).map(th => th.textContent.trim());
      $$('tbody tr', t).forEach(tr => $$('td', tr).forEach((td, i) => td.setAttribute('data-label', heads[i] || '')));
    });
  }

  function initDropzone(root) {
    const dz = $('.dropzone', root);
    if (!dz || dz.dataset.ui) return;
    dz.dataset.ui = 1;
    const dzIcon = $('.dropzone-icon', dz); if (dzIcon) dzIcon.innerHTML = SPR.logo;

    const input = el('input'); input.type = 'file'; input.accept = 'image/jpeg,image/png,image/webp'; input.hidden = true;
    const pv = el('div', 'dz-preview', '<img alt="Selected banana photo preview"><span></span>');
    dz.append(input, pv);
    dz.tabIndex = 0; dz.setAttribute('role', 'button'); dz.setAttribute('aria-label', 'Upload banana image');

    const err = el('p', 'form-error'); err.setAttribute('role', 'alert');
    const row = $('.analyze-row', root);
    if (row) row.insertAdjacentElement('afterend', err);
    const showErr = m => { err.textContent = m; err.classList.toggle('show', !!m); dz.classList.toggle('is-error', !!m); };

    let url = null;
    const clear = () => { if (url) URL.revokeObjectURL(url); url = null; dz.classList.remove('has-file'); input.value = ''; showErr(''); };
    const show = file => {
      if (!file) return;
      if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { showErr('Unsupported file type. Use a JPG, PNG or WEBP image.'); return; }
      if (file.size > 10 * 1024 * 1024) { showErr('This image is larger than 10 MB. Choose a smaller file.'); return; }
      clear();
      url = URL.createObjectURL(file);
      $('img', pv).src = url;
      $('span', pv).textContent = file.name;
      dz.classList.add('has-file');
    };

    dz.addEventListener('click', e => { if (e.target !== input) input.click(); });
    dz.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
    input.addEventListener('change', () => show(input.files[0]));
    ['dragenter', 'dragover'].forEach(t => dz.addEventListener(t, e => { e.preventDefault(); dz.classList.add('is-drag'); }));
    ['dragleave', 'drop'].forEach(t => dz.addEventListener(t, e => { e.preventDefault(); dz.classList.remove('is-drag'); }));
    dz.addEventListener('drop', e => show(e.dataTransfer.files[0]));

    const reset = $('.btn-icon[title="Reset"]', root);
    if (reset) reset.addEventListener('click', clear);
    const analyze = $('.btn-analyze', root);
    if (analyze) analyze.addEventListener('click', () => {
      if (!dz.classList.contains('has-file')) { showErr('Choose a banana image before analyzing.'); dz.focus(); return; }
      showErr('');
      toast('Analysis is not available yet', 'info', 'The detection model is not connected to this page.');
    });
  }

  function initHistory(root) {
    const q = $('.search-input', root), tb = $('.table tbody', root);
    if (!q || !tb || q.dataset.ui) return;
    q.dataset.ui = 1;
    const card = q.closest('.card'), title = $('.card-title', card);
    const rows = $$('tr', tb);
    const empty = el('tr', 'empty-row', `<td colspan="8"><div class="empty-state">${SPR.small}<strong>No inspections found</strong><span>Try a different ID, status or date.</span></div></td>`);
    empty.style.display = 'none'; tb.appendChild(empty);

    q.addEventListener('input', () => {
      const v = q.value.trim().toLowerCase();
      let n = 0;
      rows.forEach(tr => { const hit = !v || tr.textContent.toLowerCase().includes(v); tr.style.display = hit ? '' : 'none'; if (hit) n++; });
      empty.style.display = n ? 'none' : '';
      if (title) title.textContent = v ? `${n} of ${rows.length} Records` : `${rows.length} Records`;
    });

    const exp = $('.btn-ghost', card);
    if (exp) exp.addEventListener('click', () => {
      const clean = s => s.replace(/\s+/g, ' ').trim();
      const heads = $$('thead th', card).map(th => clean(th.textContent)).filter(Boolean);
      const data = rows.filter(r => r.style.display !== 'none')
        .map(r => $$('td', r).slice(0, heads.length).map(td => clean(td.textContent)));
      const csv = [heads, ...data].map(r => r.map(c => `"${c.replace(/"/g, '""')}"`).join(',')).join('\r\n');
      const a = el('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
      a.download = 'inspection-history.csv'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      toast('CSV exported', 'success', `${data.length} record${data.length === 1 ? '' : 's'} saved to your downloads.`);
    });
  }

  /* settings: validate, then persist in this browser */
  const RULES = {
    'Confidence Threshold': v => (v !== '' && !isNaN(v) && +v >= 0 && +v <= 1) || 'Enter a number between 0 and 1.',
    'IoU Threshold':        v => (v !== '' && !isNaN(v) && +v >= 0 && +v <= 1) || 'Enter a number between 0 and 1.',
    'Top-K Results':        v => (/^\d+$/.test(v) && +v >= 1 && +v <= 10) || 'Enter a whole number from 1 to 10.',
    'Softmax Temperature':  v => (v !== '' && !isNaN(v) && +v > 0) || 'Enter a number greater than 0.',
    'Inspection Auto-Save': v => /^(enabled|disabled)$/i.test(v) || 'Enter Enabled or Disabled.',
    'Image Max Size':       v => /^\d+(\.\d+)?\s*(KB|MB|GB)$/i.test(v) || 'Use a size such as 10 MB.',
    'Project Name':         v => v !== '' || 'Project name is required.',
    'Version':              v => v !== '' || 'Version is required.'
  };
  const KEY = 'dark-system-settings';

  function initSettings(root) {
    const save = $('.btn-save', root);
    if (!save || save.dataset.ui) return;
    save.dataset.ui = 1;
    const fields = $$('.field', root).map(f => ({ f, label: $('label', f).textContent.trim(), input: $('.input', f) }));
    let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
    fields.forEach(({ label, input }) => { if (saved[label] != null) input.value = saved[label]; });

    const setErr = (f, msg) => {
      f.classList.toggle('has-error', !!msg);
      let e = $('.field-error', f);
      if (msg) { if (!e) { e = el('p', 'field-error'); e.setAttribute('role', 'alert'); f.appendChild(e); } e.textContent = msg; }
      else if (e) e.remove();
    };
    const check = ({ f, label, input }) => { const r = RULES[label] ? RULES[label](input.value.trim()) : true; setErr(f, r === true ? '' : r); return r === true; };
    fields.forEach(x => x.input.addEventListener('input', () => { if (x.f.classList.contains('has-error')) check(x); }));

    save.addEventListener('click', () => {
      const ok = fields.map(check).every(Boolean);
      if (!ok) { toast('Settings not saved', 'error', 'Fix the highlighted fields and try again.'); const bad = $('.has-error .input', root); if (bad) bad.focus(); return; }
      const out = {}; fields.forEach(({ label, input }) => out[label] = input.value.trim());
      try { localStorage.setItem(KEY, JSON.stringify(out)); toast('Settings saved', 'success', 'Stored in this browser.'); }
      catch (e) { toast('Could not save settings', 'error', 'Browser storage is unavailable.'); }
    });
  }

  function initBanner(root) {
    const b = $('.page-header.banner', root);
    if (!b || b.dataset.ui) return;
    b.dataset.ui = 1;
    b.appendChild(el('div', 'banner-art', SPR.mascot + '<span>LAKATAN</span>'));
  }

  /* splash loader: once per browser session */
  (function splash() {
    let seen = false;
    try { seen = sessionStorage.getItem('ds-splash') === '1'; sessionStorage.setItem('ds-splash', '1'); } catch (e) {}
    if (seen || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) || !document.body) return;
    const n = 10;
    const ov = el('div', 'splash', SPR.splash + '<div class="splash-bar">' + '<i></i>'.repeat(n) + '</div><div class="splash-text">LOADING</div>');
    document.body.appendChild(ov);
    const bars = ov.querySelectorAll('i'); let k = 0;
    const t = setInterval(() => { if (k < n) bars[k++].classList.add('on'); else { clearInterval(t); ov.classList.add('done'); setTimeout(() => ov.remove(), 400); } }, 60);
  })();

  function enhance(root) { initBanner(root); countUp(root); labelTables(root); initDropzone(root); initHistory(root); initSettings(root); }
  function afterSwap() { enhance($(MAIN_SELECTOR)); }

  function init() { decorateChrome(); decorateSidebar(initPalette()); enhance(document); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  return { progress, toast, closeMenu, afterSwap, SPR };
})();
