(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const store = {
    get(k, d) { try { const v = localStorage.getItem('audsis:' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('audsis:' + k, JSON.stringify(v)); } catch {} }
  };

  /* ---------- Theme ---------- */
  const root = document.documentElement;
  const sysDark = matchMedia('(prefers-color-scheme: dark)').matches;
  root.dataset.theme = store.get('theme', sysDark ? 'dark' : 'light');
  const themeBtn = $('#themeBtn');
  const syncThemeBtn = () => {
    const dark = root.dataset.theme === 'dark';
    themeBtn.setAttribute('aria-label', dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
    themeBtn.innerHTML = dark
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
  };
  syncThemeBtn();
  themeBtn.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    store.set('theme', root.dataset.theme);
    syncThemeBtn();
  });

  /* ---------- Font size ---------- */
  const sizes = [16, 17.5, 19, 20.5];
  let si = store.get('fs', 1);
  const applyFs = () => root.style.setProperty('--fs', sizes[si] + 'px');
  applyFs();
  $('#fontBtn').addEventListener('click', () => { si = (si + 1) % sizes.length; store.set('fs', si); applyFs(); });

  /* ---------- Modules: reading time, TOC ---------- */
  const modules = $$('section.module');
  const toc = $('#toc');
  let totalWords = 0;
  modules.forEach((m, i) => {
    const words = m.textContent.trim().split(/\s+/).length;
    totalWords += words;
    const mins = Math.max(1, Math.round(words / 200));
    const rt = $('.rt', m); if (rt) rt.textContent = `${mins} min de lectura`;

    const li = document.createElement('li');
    li.dataset.id = m.id;
    const title = m.dataset.short || $('h2', m).textContent;
    li.innerHTML = `<a href="#${m.id}"><span class="n">${String(i + 1).padStart(2, '0')}</span><span>${title}</span><span class="dot" aria-hidden="true"></span></a>`;
    const sub = document.createElement('ul'); sub.className = 'sub';
    $$('h3:not(.review h3)', m).forEach((h, j) => {
      if (!h.id) h.id = `${m.id}-${j + 1}`;
      const a = document.createElement('a'); a.href = '#' + h.id; a.textContent = h.textContent;
      const sli = document.createElement('li'); sli.append(a); sub.append(sli);
    });
    if (sub.children.length) li.append(sub);
    toc.append(li);
  });
  const totalMin = Math.round(totalWords / 200);
  const tm = $('#totalMin'); if (tm) tm.textContent = totalMin;

  /* ---------- Studied state ---------- */
  let done = new Set(store.get('done', []));
  const syncDone = () => {
    modules.forEach(m => {
      const isDone = done.has(m.id);
      const b = $('.mark-btn', m);
      if (b) { b.setAttribute('aria-pressed', isDone); b.querySelector('span').textContent = isDone ? 'Estudiado' : 'Marcar como estudiado'; }
      const tli = toc.querySelector(`li[data-id="${m.id}"]`); if (tli) tli.classList.toggle('done', isDone);
      const card = $(`.mcard[href="#${m.id}"]`); if (card) card.classList.toggle('done', isDone);
    });
    const tracked = modules.filter(m => $('.mark-btn', m));
    const n = tracked.filter(m => done.has(m.id)).length, t = tracked.length;
    $('#doneCount').textContent = `${n} de ${t} temas`;
    const c = $('#ring .fg'); const len = 2 * Math.PI * 15;
    c.style.strokeDasharray = len; c.style.strokeDashoffset = len * (1 - n / t);
    store.set('done', [...done]);
  };
  modules.forEach(m => {
    const b = $('.mark-btn', m);
    b && b.addEventListener('click', () => { done.has(m.id) ? done.delete(m.id) : done.add(m.id); syncDone(); });
  });
  syncDone();

  /* ---------- Scrollspy & progress ---------- */
  const bar = $('#progress span');
  const toTop = $('#toTop');
  const heads = $$('section.module h3[id]');
  let ticking = false;
  const onScroll = () => {
    const h = document.documentElement;
    const p = h.scrollTop / (h.scrollHeight - h.clientHeight);
    bar.style.width = (p * 100).toFixed(2) + '%';
    toTop.classList.toggle('show', h.scrollTop > 900);

    const y = h.scrollTop + 120;
    let cur = null;
    for (const m of modules) if (m.offsetTop <= y) cur = m;
    $$('#toc > li').forEach(li => li.classList.toggle('current', !!cur && li.dataset.id === cur.id));
    let ch = null;
    if (cur) for (const hh of heads) if (cur.contains(hh) && hh.getBoundingClientRect().top + h.scrollTop <= y) ch = hh;
    $$('#toc .sub a').forEach(a => a.classList.toggle('current', !!ch && a.getAttribute('href') === '#' + ch.id));
    if (cur) store.set('last', cur.id);
    ticking = false;
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();
  toTop.addEventListener('click', () => scrollTo({ top: 0 }));

  /* continue reading */
  const cont = $('#continueBtn');
  const last = store.get('last', null);
  if (last && document.getElementById(last) && last !== modules[0].id) {
    cont.hidden = false;
    const t = document.getElementById(last).dataset.short;
    cont.querySelector('span').textContent = `Seguir con: ${t}`;
    cont.href = '#' + last;
  }

  /* ---------- Mobile drawer ---------- */
  const side = $('#sidebar'), scrim = $('#scrim'), menuBtn = $('#menuBtn');
  const setMenu = open => {
    side.classList.toggle('open', open); scrim.classList.toggle('show', open);
    menuBtn.setAttribute('aria-expanded', open);
    menuBtn.setAttribute('aria-label', open ? 'Cerrar índice' : 'Abrir índice');
  };
  menuBtn.addEventListener('click', () => setMenu(!side.classList.contains('open')));
  scrim.addEventListener('click', () => setMenu(false));
  side.addEventListener('click', e => { if (e.target.closest('a') && innerWidth <= 900) setMenu(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape') { setMenu(false); hideResults(); } });

  /* ---------- Search ---------- */
  const input = $('#q'), results = $('#results');
  const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const index = [];
  modules.forEach(m => {
    const mt = m.dataset.short;
    $$('h3, h4, p, li, td, dt, dd, summary, .f, .card h5', m).forEach(el => {
      if (el.closest('li') && el.tagName !== 'LI' && el.tagName !== 'P') return;
      const text = el.textContent.replace(/\s+/g, ' ').trim();
      if (text.length < 3) return;
      index.push({ el, text, n: norm(text), mt });
    });
  });
  const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  let active = -1;
  const hideResults = () => { results.hidden = true; active = -1; };
  const render = q => {
    const nq = norm(q.trim());
    if (nq.length < 2) { hideResults(); return; }
    const hits = [];
    for (const it of index) {
      const i = it.n.indexOf(nq);
      if (i >= 0) { hits.push({ it, i }); if (hits.length >= 30) break; }
    }
    results.innerHTML = '';
    if (!hits.length) { results.innerHTML = '<li class="empty">Sin resultados</li>'; results.hidden = false; return; }
    hits.slice(0, 12).forEach(({ it, i }) => {
      const start = Math.max(0, i - 40);
      const snip = (start ? '…' : '') + esc(it.text.slice(start, i)) + '<mark>' + esc(it.text.slice(i, i + nq.length)) + '</mark>' + esc(it.text.slice(i + nq.length, i + nq.length + 70)) + (it.text.length > i + nq.length + 70 ? '…' : '');
      const li = document.createElement('li');
      const a = document.createElement('a'); a.href = '#';
      a.innerHTML = `<small>${esc(it.mt)}</small>${snip}`;
      a.addEventListener('click', e => { e.preventDefault(); go(it.el); });
      li.append(a); results.append(li);
    });
    results.hidden = false;
  };
  const go = el => {
    hideResults(); setMenu(false);
    const d = el.closest('details'); if (d) d.open = true;
    el.scrollIntoView({ block: 'center' });
    el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
  };
  input.addEventListener('input', () => render(input.value));
  input.addEventListener('focus', () => input.value && render(input.value));
  input.addEventListener('keydown', e => {
    const links = $$('a', results);
    if (!links.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length;
      links.forEach((l, k) => l.classList.toggle('active', k === active));
    } else if (e.key === 'Enter') {
      e.preventDefault(); (links[active] || links[0]).click();
    }
  });
  document.addEventListener('click', e => { if (!e.target.closest('.search')) hideResults(); });
  addEventListener('keydown', e => {
    if ((e.key === '/' || (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey))) && document.activeElement !== input) {
      e.preventDefault();
      if (innerWidth <= 900) setMenu(true);
      input.focus(); input.select();
    }
  });

  /* ---------- Review: open/close all ---------- */
  $$('.review').forEach(r => {
    const tools = document.createElement('div'); tools.className = 'review-tools';
    tools.innerHTML = '<button class="icon-btn" type="button" data-a="open">Ver todas las respuestas</button><button class="icon-btn" type="button" data-a="close">Ocultar todas</button>';
    tools.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      $$('details', r).forEach(d => d.open = b.dataset.a === 'open');
    });
    r.querySelector('p').after(tools);
  });
})();
