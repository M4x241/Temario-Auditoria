(() => {
  const $ = s => document.querySelector(s), B = window.BANCO;
  const store = {
    get(k, d) { try { const v = localStorage.getItem('audsis:' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('audsis:' + k, JSON.stringify(v)); } catch {} }
  };
  const el = (tag, props = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) k in n ? n[k] = v : n.setAttribute(k, v);
    n.append(...kids.filter(k => k != null && k !== false)); return n;
  };
  const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const ST = { v: 'Calificada', c: 'Según copias', d: 'Dudosa' }, HOT = 10;

  /* tema claro / oscuro */
  const root = document.documentElement, tb = $('#themeBtn');
  const syncT = () => { tb.textContent = root.dataset.theme === 'dark' ? 'Modo claro' : 'Modo oscuro'; };
  tb.onclick = () => { root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; store.set('theme', root.dataset.theme); syncT(); };
  syncT();

  /* avance: id -> true (última vez bien) | false (última vez mal) */
  const log = store.get('banco', {});
  const syncProg = () => {
    const ok = B.filter(q => log[q.id] === true).length, bad = B.filter(q => log[q.id] === false).length;
    $('#barOk').style.width = ok / B.length * 100 + '%'; $('#barBad').style.width = bad / B.length * 100 + '%';
    $('#progTxt').textContent = ok + bad ? `${ok} bien, ${bad} por corregir y ${B.length - ok - bad} sin responder, de ${B.length} preguntas.` : `${B.length} preguntas. Tu avance se guarda en este navegador.`;
  };

  /* filtros */
  const SETS = {
    all: ['Todas', () => true],
    hot: ['Las más repetidas', q => q.f >= HOT],
    bad: ['Las que fallé', q => log[q.id] === false],
    new: ['Sin responder', q => !(q.id in log)],
    ver: ['Solo calificadas', q => q.s === 'v'],
    dud: ['Solo dudosas', q => q.s === 'd']
  };
  const topics = [...new Set(B.map(q => q.t))];
  const fSet = $('#fSet'), fTopic = $('#fTopic'), fN = $('#fN'), fQ = $('#fQ'), zona = $('#zona');
  const pool = () => B.filter(q => SETS[fSet.value][1](q) && (!fTopic.value || q.t === fTopic.value));
  const fillFilters = () => {
    const s = fSet.value || 'hot', t = fTopic.value;
    fSet.replaceChildren(...Object.entries(SETS).map(([k, [n, f]]) => new Option(`${n} (${B.filter(f).length})`, k)));
    fSet.value = s;
    fTopic.replaceChildren(new Option('Todos los temas', ''), ...topics.map(x => new Option(x, x)));
    fTopic.value = t;
  };

  const meta = q => el('div', { className: 'q-meta' }, el('span', { className: 'st ' + q.s }, ST[q.s]), el('span', {}, q.t), q.f >= HOT && el('span', {}, `Aparece en ${q.f} páginas del PDF`));
  const note = q => q.note && el('p', { className: 'alert' }, q.note);

  /* ---------- Practicar ---------- */
  let run = null;
  const start = list => {
    const n = +fN.value; let l = shuffle(list || pool()); if (!list && n) l = l.slice(0, n);
    run = { l, i: 0, ok: 0, bad: [] }; show();
  };
  const show = focus => {
    if (!run.l.length) {
      zona.replaceChildren(el('div', { className: 'q' }, el('h3', {}, 'No hay preguntas con estos filtros'), el('p', { className: 'q-hint' }, 'Elige otro grupo o «Todos los temas».'))); return;
    }
    if (run.i >= run.l.length) return finish();
    const q = run.l[run.i], card = el('article', { className: 'q ' + q.type });
    const h = el('h3', { tabIndex: -1 }, q.q), act = el('div', { className: 'q-act' });
    const check = el('button', { className: 'btn btn-primary', type: 'button', disabled: true }, 'Comprobar');
    const skip = el('button', { className: 'btn btn-ghost', type: 'button' }, 'No la sé');
    act.append(check, skip);
    const hint = { multi: 'Marca todas las correctas.', match: 'Elige la pareja de cada fila.', order: 'Elige qué va en cada posición.', text: 'Escribe la respuesta.' }[q.type];
    const w = widget(q, r => { check.disabled = !r; });
    card.append(meta(q), h, hint ? el('p', { className: 'q-hint' }, hint) : '', w.node, act);
    const done = ok => {
      log[q.id] = ok; store.set('banco', log); ok ? run.ok++ : run.bad.push(q); syncProg(); w.mark();
      const next = el('button', { className: 'btn btn-primary', type: 'button', onclick: () => { run.i++; show(true); } }, run.i + 1 < run.l.length ? 'Siguiente' : 'Ver resultado');
      card.insertBefore(el('div', { className: 'why', role: 'status' }, el('p', { className: 'res ' + (ok ? 'ok' : 'bad') }, ok ? 'Correcto' : 'Incorrecto'), el('p', {}, q.why), note(q)), act);
      act.replaceChildren(next); next.focus({ preventScroll: true }); next.scrollIntoView({ block: 'nearest' });
    };
    check.onclick = () => done(w.test()); skip.onclick = () => done(false);
    zona.replaceChildren(el('div', { className: 'run' }, el('span', {}, `Pregunta ${run.i + 1} de ${run.l.length}`), el('span', {}, `${run.ok} correctas`)), card);
    if (focus) { h.focus({ preventScroll: true }); zona.scrollIntoView({ block: 'start' }); }
  };
  const widget = (q, ready) => {
    if (q.o) {
      const ord = q.fix ? q.o.map((_, i) => i) : shuffle(q.o.map((_, i) => i)), sel = new Set();
      const bs = ord.map((oi, n) => el('button', { type: 'button', className: 'opt', 'aria-pressed': 'false', onclick: () => {
        if (q.type === 'one') sel.clear();
        sel.has(oi) ? sel.delete(oi) : sel.add(oi);
        bs.forEach((b, k) => b.setAttribute('aria-pressed', sel.has(ord[k]))); ready(sel.size > 0);
      } }, el('i', {}, String.fromCharCode(97 + n)), el('span', {}, q.o[oi])));
      return { node: el('div', { className: 'opts' }, ...bs), test: () => sel.size === q.a.length && q.a.every(x => sel.has(x)),
        mark: () => bs.forEach((b, k) => { b.disabled = true; const good = q.a.includes(ord[k]); if (good) b.classList.add('ok'); else if (sel.has(ord[k])) b.classList.add('bad'); if (good || sel.has(ord[k])) b.firstChild.textContent = good ? '✓' : '✗'; }) };
    }
    if (q.type === 'text') {
      const i = el('input', { type: 'text', autocomplete: 'off', 'aria-label': 'Tu respuesta', oninput: () => ready(!!i.value.trim()), onkeydown: e => { if (e.key === 'Enter' && i.value.trim()) { e.preventDefault(); i.closest('.q').querySelector('.btn-primary').click(); } } });
      const box = el('div', {}, i), test = () => q.r.some(r => norm(r) === norm(i.value).replace(/^(la|el|las|los|fase de) /, '') || norm(r) === norm(i.value));
      return { node: box, test, mark: () => { const ok = test(); i.disabled = true; i.classList.add(ok ? 'ok' : 'bad'); if (!ok) box.append(el('p', { className: 'ans' }, 'Respuesta: ' + q.r[0])); } };
    }
    const pairs = q.p || q.l.map((x, i) => [`${i + 1}.º`, x]);
    const vals = [...new Set(pairs.map(p => p[1]))], opts = shuffle(vals), short = pairs.every(p => p[0].length < 5);
    const ss = pairs.map(p => el('select', { 'aria-label': p[0], onchange: () => ready(ss.every(s => s.value)) }, new Option('Elegir…', ''), ...opts.map(o => new Option(o, o))));
    const rows = pairs.map((p, i) => el('div', { className: 'pair' + (short ? ' short' : '') }, el('span', {}, p[0]), ss[i]));
    return { node: el('div', { className: 'pairs' }, ...rows), test: () => pairs.every((p, i) => ss[i].value === p[1]),
      mark: () => pairs.forEach((p, i) => { const ok = ss[i].value === p[1]; ss[i].disabled = true; ss[i].classList.add(ok ? 'ok' : 'bad'); if (!ok) rows[i].append(el('span', { className: 'fix' }, p[1])); }) };
  };
  const finish = () => {
    const bad = run.bad;
    const b = (t, c, f) => el('button', { className: 'btn ' + c, type: 'button', onclick: f }, t);
    zona.replaceChildren(el('div', { className: 'q end' }, el('h2', { tabIndex: -1 }, `${run.ok} de ${run.l.length} correctas`),
      el('p', {}, bad.length ? 'Abajo están las que fallaste, con su respuesta.' : 'No fallaste ninguna.'),
      el('div', { className: 'q-act' }, bad.length ? b('Repetir las que fallé', 'btn-primary', () => start(bad)) : null, b('Otra ronda', bad.length ? 'btn-ghost' : 'btn-primary', () => start()))),
      ...bad.map(q => study(q, false)));
    fillFilters(); zona.querySelector('h2').focus({ preventScroll: true }); zona.scrollIntoView({ block: 'start' });
  };

  /* ---------- Repasar ---------- */
  let hide = false;
  const answer = q => {
    if (q.o) return q.a.length === 1 ? el('p', { className: 'ans' }, q.o[q.a[0]]) : el('ul', { className: 'ans-list ans' }, ...q.a.map(i => el('li', {}, q.o[i])));
    if (q.r) return el('p', { className: 'ans' }, q.r[0]);
    if (q.l) return el('ol', { className: 'ans-list ans' }, ...q.l.map(x => el('li', {}, x)));
    const short = q.p.every(p => p[0].length < 5);
    return el('div', { className: 'pairs' }, ...q.p.map(p => el('div', { className: 'pair' + (short ? ' short' : '') }, el('span', {}, p[0]), el('span', { className: 'ans' }, p[1]))));
  };
  const study = (q, h) => {
    const body = [answer(q), el('div', { className: 'why' }, el('p', {}, q.why), note(q))];
    return el('article', { className: 'q' }, meta(q), el('h3', {}, q.q), ...(h ? [el('details', { className: 'reveal' }, el('summary', {}, 'Ver respuesta'), ...body)] : body));
  };
  const list = () => {
    const nq = norm(fQ.value), l = pool().filter(q => !nq || norm([q.q, ...(q.o || []), ...(q.r || []), ...(q.l || []), ...(q.p || []).flat(), q.why].join(' ')).includes(nq));
    const out = [el('div', { className: 'rtools' }, el('span', { role: 'status' }, l.length === 1 ? '1 pregunta' : `${l.length} preguntas`), el('button', { className: 'icon-btn', type: 'button', onclick: () => { hide = !hide; list(); } }, hide ? 'Mostrar respuestas' : 'Ocultar respuestas'))];
    for (const t of topics) { const g = l.filter(q => q.t === t).sort((a, b) => b.f - a.f); if (g.length) out.push(el('h2', { className: 'grp' }, t), ...g.map(q => study(q, hide))); }
    zona.replaceChildren(...out);
  };

  /* ---------- Modo ---------- */
  let mode = store.get('modo', 'practicar');
  const go = () => {
    document.body.dataset.view = mode; document.querySelectorAll('.seg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === mode));
    mode === 'practicar' ? start() : list();
  };
  document.querySelectorAll('.seg button').forEach(b => b.onclick = () => { mode = b.dataset.mode; store.set('modo', mode); fillFilters(); go(); });
  [fSet, fTopic, fN].forEach(s => s.onchange = go); fQ.oninput = list;
  fillFilters(); syncProg(); go();
})();
