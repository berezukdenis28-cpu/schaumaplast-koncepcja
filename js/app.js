(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ---------- icons ---------- */
  const IC = {
    thermo: '<path d="M14 14.8V5a2 2 0 1 0-4 0v9.8a4 4 0 1 0 4 0z"/><path d="M12 9v7"/>',
    shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
    feather: '<path d="M20 4c-6 0-12 4-13 12l-3 4"/><path d="M7 16c4 0 9-2 11-8"/><path d="M10 13h5"/>',
    spring: '<path d="M6 4h12M6 20h12"/><path d="M7 7l10 2-10 2 10 2-10 2 10 2"/>',
    leaf: '<path d="M5 19c0-9 5-14 15-14 0 10-5 15-14 15"/><path d="M5 19l8-8"/>',
    flask: '<path d="M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3"/><path d="M7 15h10"/>',
    sound: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9a4 4 0 0 1 0 6M19.5 6.5a8 8 0 0 1 0 11"/>',
    flame: '<path d="M12 21c-4 0-7-2.8-7-6.5 0-3 2-5 3.5-6.5.3 2 1.3 3 2.5 3.5C11 8 12 5 14 3c1 3 5 5.5 5 11 0 4-3 7-7 7z"/>',
    check: '<path d="M4 12l5 5L20 6"/>',
    spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"/>',
    recycle: '<path d="M7 19H4.815a1.83 1.83 0 0 1-1.57-.881 1.785 1.785 0 0 1-.004-1.784L7.196 9.5"/><path d="M11 19h8.203a1.83 1.83 0 0 0 1.556-.89 1.784 1.784 0 0 0 0-1.775l-1.226-2.12"/><path d="m14 16-3 3 3 3"/><path d="M8.293 13.596 7.196 9.5 3.1 10.598"/><path d="m9.344 5.811 1.093-1.892A1.83 1.83 0 0 1 11.985 3a1.784 1.784 0 0 1 1.546.888l3.943 6.843"/><path d="m13.378 9.633 4.096 1.098 1.097-4.096"/>',
    tune: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>'
  };
  const svg = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${IC[k] || ''}</svg>`;
  $$('[data-ico]').forEach(e => e.innerHTML = svg(e.dataset.ico));

  /* ---------- language ---------- */
  const LANGS = ['pl', 'en', 'de'];
  let lang = new URLSearchParams(location.search).get('lang') || localStorage.getItem('sp-lang') || 'pl';
  if (!LANGS.includes(lang)) lang = 'pl';
  const t = k => (I18N[lang] && I18N[lang][k]) || I18N.pl[k] || k;
  const L = o => (o && (o[lang] || o.pl)) || '';

  function applyLang() {
    document.documentElement.lang = lang;
    $$('[data-i18n]').forEach(e => { if (e.id === 'wizFileName' && fileName) return; e.textContent = t(e.dataset.i18n); });
    $$('[data-i18n-html]').forEach(e => e.innerHTML = t(e.dataset.i18nHtml));
    $$('[data-i18n-ph]').forEach(e => e.placeholder = t(e.dataset.i18nPh));
    $$('.lang button').forEach(b => b.classList.toggle('on', b.dataset.lang === lang));
    renderChips(); renderFoams(); renderCmp(); renderInds(); renderFooter(); renderWizard();
    if (drawerFoam) openDrawer(drawerFoam, true);
  }
  $$('.lang button').forEach(b => b.addEventListener('click', () => { lang = b.dataset.lang; localStorage.setItem('sp-lang', lang); applyLang(); }));

  /* ---------- header / menu ---------- */
  const hdr = $('#hdr'), mbar = $('.mbar');
  const onScroll = () => {
    const y = scrollY;
    hdr.classList.toggle('is-solid', y > 40);
    if (mbar) mbar.classList.toggle('on', y > innerHeight * .8);
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  $('#burger').addEventListener('click', () => document.body.classList.toggle('menu-open'));
  $$('#nav a').forEach(a => a.addEventListener('click', () => document.body.classList.remove('menu-open')));

  /* ---------- property filter ---------- */
  const active = new Set();
  function renderChips() {
    const box = $('#propChips');
    box.innerHTML = `<button class="chip ${active.size ? '' : 'on'}" data-p="">${t('foams.all')}</button>` +
      Object.entries(PROPS).map(([k, v]) => `<button class="chip ${active.has(k) ? 'on' : ''}" data-p="${k}">${svg(v.icon)}${L(v)}</button>`).join('');
    $$('.chip', box).forEach(c => c.addEventListener('click', () => {
      const k = c.dataset.p;
      if (!k) active.clear(); else active.has(k) ? active.delete(k) : active.add(k);
      renderChips(); markFoams();
    }));
  }
  function markFoams() {
    const grid = $('#foamGrid');
    grid.classList.toggle('filtering', active.size > 0);
    $$('.foam', grid).forEach(card => {
      const f = FOAMS.find(x => x.id === card.dataset.id);
      const hit = [...active].every(a => f.props.includes(a));
      card.classList.toggle('match', active.size > 0 && hit);
      $$('.foam__props i', card).forEach(i => i.classList.toggle('hit', active.has(i.dataset.p)));
    });
  }

  /* ---------- foams ---------- */
  function renderFoams() {
    $('#foamGrid').innerHTML = FOAMS.map(f => `
      <button class="foam reveal" data-id="${f.id}">
        <span class="foam__badge">${t('foams.match')}</span>
        <span class="foam__img ${f.tint}"><img src="${f.img}" alt="${f.name}" loading="lazy">${f.badge ? `<span class="foam__ov">${svg(f.badge)}</span>` : ''}</span>
        <span class="foam__body">
          <h3>${f.name}</h3>
          <p>${L(f.tag)}</p>
          <span class="foam__props">${f.props.map(p => `<i data-p="${p}" title="${L(PROPS[p])}">${svg(PROPS[p].icon)}</i>`).join('')}</span>
        </span>
        <span class="foam__more"><span>${t('foams.more')} →</span></span>
      </button>`).join('');
    $$('.foam').forEach(c => c.addEventListener('click', () => openDrawer(c.dataset.id)));
    markFoams(); observeReveal();
  }

  function renderCmp() {
    const rows = [['cmp.r1', 5, 4, 2], ['cmp.r2', 5, 4, 3], ['cmp.r3', 4, 4, 5], ['cmp.r4', 5, 4, 2]];
    const bars = n => `<span class="bar" aria-label="${n}/5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'f' : ''}"></i>`).join('')}</span>`;
    $('#cmpBody').innerHTML = rows.map(r => `<tr><td>${t(r[0])}</td><td>${bars(r[1])}</td><td>${bars(r[2])}</td><td>${bars(r[3])}</td></tr>`).join('');
  }

  /* ---------- drawer ---------- */
  let drawerFoam = null;
  const drawer = $('#drawer');
  function openDrawer(id, keep) {
    const f = FOAMS.find(x => x.id === id); if (!f) return;
    drawerFoam = id;
    $('#drawerBody').innerHTML = `
      <div class="dr__hero ${f.tint}"><img src="${f.img}" alt="${f.name}">${f.badge ? `<span class="foam__ov foam__ov--big">${svg(f.badge)}</span>` : ''}</div>
      <div class="dr__body">
        <h3>${f.full}</h3>
        <p class="dr__tag">${L(f.tag)}</p>
        <p>${L(f.desc)}</p>
        <h4>${t('foams.strengths')}</h4>
        <div class="dr__props">${f.props.map(p => `<span>${svg(PROPS[p].icon)}${L(PROPS[p])}</span>`).join('')}</div>
        <h4>${t('foams.uses')}</h4>
        <div class="dr__uses">${L(f.uses).map(u => `<span>${u}</span>`).join('')}</div>
        <a href="#quote" class="btn btn--orange" data-ask="${f.id}">${t('foams.ask')}</a>
      </div>`;
    $('[data-ask]', drawer).addEventListener('click', () => { closeDrawer(); askFoam(f.id); });
    if (!keep) { drawer.classList.add('on'); drawer.setAttribute('aria-hidden', 'false'); document.body.style.overflow = 'hidden'; }
  }
  function closeDrawer() { drawer.classList.remove('on'); drawer.setAttribute('aria-hidden', 'true'); document.body.style.overflow = ''; drawerFoam = null; }
  $$('[data-close]', drawer).forEach(e => e.addEventListener('click', closeDrawer));
  addEventListener('keydown', e => { if (e.key === 'Escape') closeDrawer(); });

  /* ---------- industries ---------- */
  function renderInds() {
    const nm = id => (FOAMS.find(f => f.id === id) || {}).name;
    $('#indGrid').innerHTML = INDUSTRIES.map(i => `
      <button class="ind reveal" data-id="${i.id}">
        <img src="${i.img}" alt="" loading="lazy">
        <span class="ind__in">
          <h3>${L(i.name)}</h3>
          <p>${L(i.text)}</p>
          <span class="ind__foams"><em>${t('ind.best')}</em>${i.foams.slice(0, 3).map(f => `<span>${nm(f)}</span>`).join('')}</span>
        </span>
      </button>`).join('');
    $$('.ind').forEach(c => c.addEventListener('click', () => { W.ind = c.dataset.id; W.step = 1; W.foam = null; renderWizard(); $('#quote').scrollIntoView({ behavior: 'smooth' }); }));
    observeReveal();
  }
  function renderFooter() {
    $('#ftrFoams').innerHTML = FOAMS.slice(0, 6).map(f => `<li><a href="#foams">${f.name}</a></li>`).join('');
    $('#ftrInds').innerHTML = INDUSTRIES.slice(0, 6).map(i => `<li><a href="#industries">${L(i.name)}</a></li>`).join('');
  }

  /* ---------- wizard ---------- */
  const W = { step: 0, ind: null, props: new Set(), foam: null };
  let fileName = '';
  const wiz = $('#wiz');

  function recommend() {
    const ind = INDUSTRIES.find(i => i.id === W.ind);
    return FOAMS.map(f => {
      const hits = f.props.filter(p => W.props.has(p));
      const inInd = ind && ind.foams.includes(f.id);
      return { f, hits, score: (inInd ? 3 - ind.foams.indexOf(f.id) * .3 : 0) + hits.length * 1.6 };
    }).filter(x => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 3);
  }

  function renderWizard() {
    $('#wizInd').innerHTML = INDUSTRIES.map(i => `<button type="button" class="opt ${W.ind === i.id ? 'on' : ''}" data-v="${i.id}"><img src="${i.img}" alt="">${L(i.name)}</button>`).join('');
    $('#wizProps').innerHTML = Object.entries(PROPS).map(([k, v]) => `<button type="button" class="opt ${W.props.has(k) ? 'on' : ''}" data-v="${k}">${svg(v.icon)}${L(v)}</button>`).join('');
    let rec = recommend();
    if (W.foam && W.foam !== 'unsure' && !rec.some(r => r.f.id === W.foam)) rec = [{ f: FOAMS.find(f => f.id === W.foam), hits: [] }, ...rec].slice(0, 3);
    if (!rec.length) rec = ['eps', 'epp', 'etpu'].map(id => ({ f: FOAMS.find(f => f.id === id), hits: [] }));
    $('#wizFoam').innerHTML = rec.map((r, n) => `
      <button type="button" class="opt opt--foam ${W.foam === r.f.id ? 'on' : ''}" data-v="${r.f.id}">
        ${n === 0 ? '<span class="rank">★ TOP</span>' : ''}
        <span class="top"><img src="${r.f.img}" alt="">${r.f.name}</span>
        <small>${L(r.f.tag)}${r.hits.length ? `<br><b>${t('wiz.why')}</b> ${r.hits.map(h => L(PROPS[h])).join(', ')}` : ''}</small>
      </button>`).join('') +
      `<button type="button" class="opt opt--unsure ${W.foam === 'unsure' ? 'on' : ''}" data-v="unsure">${t('wiz.unsure')}</button>`;

    $$('#wizInd .opt').forEach(b => b.onclick = () => { W.ind = b.dataset.v; W.foam = null; renderWizard(); setTimeout(() => go(1), 220); });
    $$('#wizProps .opt').forEach(b => b.onclick = () => { const v = b.dataset.v; W.props.has(v) ? W.props.delete(v) : W.props.add(v); b.classList.toggle('on'); W.foam = null; });
    $$('#wizFoam .opt').forEach(b => b.onclick = () => { W.foam = b.dataset.v; $$('#wizFoam .opt').forEach(x => x.classList.toggle('on', x === b)); });

    // summary
    const ind = INDUSTRIES.find(i => i.id === W.ind);
    const foam = W.foam === 'unsure' ? t('wiz.unsure') : (FOAMS.find(f => f.id === W.foam) || {}).full;
    $('#wizSum').innerHTML = `<b>${t('wiz.sum')}</b>${[ind && L(ind.name), foam, t($('#wizQty').value === 'qty0' ? 'wiz.qty0' : 'wiz.' + $('#wizQty').value)].filter(Boolean).join(' · ')}`;
    show();
  }

  function show() {
    $$('.wiz__step', wiz).forEach(s => s.classList.toggle('on', +s.dataset.step === W.step));
    $$('#wizProg li').forEach((li, i) => { li.classList.toggle('on', i === W.step); li.classList.toggle('done', i < W.step); });
    $('#wizBack').style.visibility = W.step > 0 && W.step < 5 ? 'visible' : 'hidden';
    $('#wizNav').style.display = W.step === 5 ? 'none' : 'flex';
    $('#wizProg').style.display = W.step === 5 ? 'none' : 'flex';
    $('#wizNext').textContent = W.step === 4 ? t('wiz.send') : t('wiz.next');
    $('#wizErr').classList.remove('on');
  }

  function valid() {
    $$('.bad', wiz).forEach(e => e.classList.remove('bad'));
    let ok = true;
    if (W.step === 0 && !W.ind) { ok = false; $('#wizInd').classList.add('bad'); }
    if (W.step === 2 && !W.foam) { W.foam = 'unsure'; }
    if (W.step === 4) {
      const n = wiz.elements.name, e = wiz.elements.email, c = wiz.elements.consent;
      if (!n.value.trim()) { n.classList.add('bad'); ok = false; }
      if (!/^\S+@\S+\.\S+$/.test(e.value)) { e.classList.add('bad'); ok = false; }
      if (!c.checked) { c.closest('.check').classList.add('bad'); ok = false; }
    }
    $('#wizErr').classList.toggle('on', !ok);
    return ok;
  }

  function go(n) {
    W.step = n;
    if (n === 2 || n === 4) renderWizard(); else show();
    const top = wiz.getBoundingClientRect().top;
    if (top < 0 || top > innerHeight * .5) wiz.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  $('#wizNext').onclick = () => { if (!valid()) return; go(W.step + 1); };
  $('#wizBack').onclick = () => go(Math.max(0, W.step - 1));
  $('#wizAgain').onclick = () => { W.step = 0; W.ind = null; W.props.clear(); W.foam = null; wiz.reset(); fileName = ''; applyLang(); };
  $('#wizQty').onchange = () => renderWizard();
  $('#wizFile').onchange = e => { const f = e.target.files[0]; fileName = f ? f.name : ''; $('#wizFileName').textContent = fileName || t('wiz.fileNone'); };

  function askFoam(id) {
    W.foam = id; if (!W.ind) W.step = 0; else W.step = 3;
    if (!W.ind) { W.step = 0; }
    renderWizard();
    setTimeout(() => $('#quote').scrollIntoView({ behavior: 'smooth' }), 50);
  }

  /* ---------- counters ---------- */
  const cio = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; cio.unobserve(e.target);
    const el = e.target, to = +el.dataset.count, suf = el.dataset.suffix || '';
    const from = el.hasAttribute('data-plain') ? 1900 : 0, t0 = performance.now();
    const step = now => { const k = Math.min(1, (now - t0) / 1600), v = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3))); el.textContent = (from ? String(v) : v.toLocaleString(lang)) + (k === 1 ? suf : ''); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }), { threshold: .6 });
  $$('[data-count]').forEach(e => cio.observe(e));

  /* ---------- reveal ---------- */
  let rio;
  function observeReveal() {
    rio = rio || new IntersectionObserver(es => es.forEach((e, i) => { if (e.isIntersecting) { setTimeout(() => e.target.classList.add('in'), (i % 6) * 70); rio.unobserve(e.target); } }), { threshold: .12 });
    $$('.reveal:not(.in)').forEach(e => rio.observe(e));
  }

  applyLang();
  observeReveal();

  // debug: ?y=1200 — прокрутити одразу (для скриншотів)
  const dbgY = new URLSearchParams(location.search).get('y');
  if (dbgY) addEventListener('load', () => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, +dbgY); });
})();
