(function () {
  'use strict';
  const body = document.body;
  const html = document.documentElement;
  const scene = document.querySelector('.scene');
  const root = document.querySelector('[data-letters-index]');
  const post = document.querySelector('[data-letter-post]');
  const cards = root ? [...root.querySelectorAll('[data-letter]')] : [];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const lift = document.querySelector('.lift');
  const support = 'PageSwapEvent' in window && 'PageRevealEvent' in window;
  const TTL = 300000;
  const key = 'letters-sky-return';
  const get = k => { try { return sessionStorage.getItem(k); } catch (_) { return null; } };
  const set = (k, v) => { try { sessionStorage.setItem(k, v); } catch (_) {} };
  const remove = k => { try { sessionStorage.removeItem(k); } catch (_) {} };
  let busy = false, active = null, stampTimer = 0, planeTimer = 0, intro = null;
  let pointerFrame = 0, transitioning = false;
  const motion = new WeakMap(), prefetched = new Set();
  const day = () => body.classList.contains('an-day-mode');
  const animate = (el, frames, duration, delay = 0, easing = 'ease-out') => {
    if (!el || calm.matches) return null;
    return el.animate(frames, { duration, delay, easing, fill: 'both' });
  };
  const release = a => { if (a) a.finished.then(() => a.cancel(), () => {}); };
  const plainClick = e => !e.defaultPrevented && e.button === 0 && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey;
  const SAY = {
    en: { top: 'Back to top', back: n => 'Back to ' + n, '/': 'Home', '/about/': 'About Me', '/contact/': 'Contact', '/projects/': 'Projects', '/experience/': 'Experience', '/blog/': 'all letters', last: 'the last page', night: 'Switch to night', day: 'Switch to day', pick: 'Language' },
    vi: { top: 'Về đầu thư', back: n => 'Về ' + n, '/': 'trang chủ', '/about/': 'About Me', '/contact/': 'Contact', '/projects/': 'Projects', '/experience/': 'Experience', '/blog/': 'tất cả thư', last: 'trang trước', night: 'Chuyển sang đêm', day: 'Chuyển sang ngày', pick: 'Ngôn ngữ' },
    ja: { top: '一番上に戻る', back: n => n + 'へ｛戻｜もど｝る', '/': 'ホーム', '/about/': 'About Me', '/contact/': 'Contact', '/projects/': 'Projects', '/experience/': 'Experience', '/blog/': '｛手紙｜てがみ｝の｛一覧｜いちらん｝', last: '｛前｜まえ｝のページ', night: '夜にする', day: '昼にする', pick: '言語' }
  };
  const say = () => SAY[html.lang] || SAY.en;
  function readTheme() {
    const now = Date.now(), act = +(get('an_act') || 0), ts = +(get('an_ts') || 0);
    if (act && now - act > TTL) { remove('an_theme'); remove('an_ts'); }
    return !(get('an_theme') === 'night' && now - ts < TTL);
  }
  function applyTheme(isDay, persist) {
    html.classList.add(isDay ? 'art-day' : 'art-night');
    html.classList.toggle('an-day-mode', isDay);
    body.classList.toggle('an-day-mode', isDay);
    const themeButton = document.querySelector('.mode');
    themeButton.setAttribute('aria-label', say()[isDay ? 'night' : 'day']);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = isDay ? '#5dc5db' : '#083345';
    if (persist) { set('an_theme', isDay ? 'day' : 'night'); set('an_ts', Date.now()); }
    set('an_act', Date.now());
  }
  applyTheme(day(), false);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  let turning = false;
  // Grows a blocky circle of new sky from the guardian. The ring of light hides its edge.
  function wave(ring, x, y, cell, toDay) {
    const W = ring.width, H = ring.height, ctx = ring.getContext('2d'), cx = Math.round(x / cell), cy = Math.round(y / cell);
    const far = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)) + 14, start = performance.now();
    const light = toDay ? [[255, 255, 255], [255, 226, 143], [242, 184, 79]] : [[242, 251, 253], [143, 214, 226], [63, 147, 166]];
    return new Promise(resolve => (function step() {
      const t = Math.min(1, (performance.now() - start) / 1050), R = far * (t * t * (1.6 - .6 * t)), right = [], left = [];
      for (let j = -Math.floor(R); j < R; j++) {
        const half = Math.round(Math.sqrt(Math.max(0, R * R - (j + .5) * (j + .5)))), a = (cy + j) * cell, b = a + cell;
        if (b < 0 || a > H * cell || !half) continue;
        right.push(`${(cx + half) * cell}px ${a}px`, `${(cx + half) * cell}px ${b}px`);
        left.push(`${(cx - half) * cell}px ${a}px`, `${(cx - half) * cell}px ${b}px`);
      }
      html.style.setProperty('--wave', right.length ? `polygon(${right.concat(left.reverse()).join()})` : 'circle(0)');
      const image = ctx.createImageData(W, H), px = image.data;
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const u = Math.hypot(i - cx + .5, j - cy + .5) - R;
        if (u > 4 || u < -13) continue;
        const near = Math.abs(u) < 1.6, fade = u > 0 ? 1 - u / 4 : 1 + u / 13;
        if (!near && BAYER[(j & 3) * 4 + (i & 3)] >= fade * 13) continue;
        const c = light[near ? 0 : u > -6 ? 1 : 2], k = (j * W + i) * 4;
        px[k] = c[0]; px[k + 1] = c[1]; px[k + 2] = c[2]; px[k + 3] = 255;
      }
      ctx.putImageData(image, 0, 0);
      if (t < 1) requestAnimationFrame(step); else resolve();
    })());
  }
  async function turnSky() {
    if (turning) return;
    const toDay = !day();
    if (calm.matches || document.hidden || intro || busy || transitioning) { applyTheme(toDay, true); send(); return; }
    turning = true;
    set('an_theme', toDay ? 'day' : 'night'); set('an_ts', Date.now()); set('an_act', Date.now());
    html.classList.add('art-day', 'art-night');
    const box = scene.querySelector(toDay ? '.moon' : '.sun').getBoundingClientRect(), wide = html.clientWidth, g = innerWidth > 1240 ? 3 : 2, cell = innerWidth > 700 ? 8 : 6;
    const sx = box.left + box.width / 2, sy = box.top + box.height / 2;
    const x = Math.min(wide - 42 * g - 6, Math.max(42 * g + 6, sx)), y = Math.max(24 * g + 8, sy);
    const guardian = document.createElement('div'); guardian.className = 'guardian'; guardian.setAttribute('aria-hidden', 'true');
    guardian.style.left = x + 'px'; guardian.style.top = y + 'px';
    for (const part of ['halo', 'calm', 'open']) { const i = document.createElement('i'); i.className = part; guardian.append(i); }
    const ring = document.createElement('canvas'); ring.className = 'sky-ring'; ring.setAttribute('aria-hidden', 'true');
    ring.width = Math.ceil(innerWidth / cell); ring.height = Math.ceil(innerHeight / cell); ring.style.width = ring.width * cell + 'px'; ring.style.height = ring.height * cell + 'px';
    const home = `translate(${sx - x}px,${sy - y}px) scale(.45)`;
    guardian.style.transformOrigin = `50% ${24 * g}px`;
    try {
      body.append(guardian, ring); html.classList.add('sky-turn');
      animate(guardian, [{ transform: home, opacity: 0 }, { opacity: 1, offset: .5 }, { transform: 'none', opacity: 1 }], 420, 0, 'cubic-bezier(.2,.8,.25,1)');
      await wait(500); guardian.classList.add('raised'); await wait(140);
      if (document.startViewTransition) {
        const turn = document.startViewTransition(() => applyTheme(toDay, true));
        turn.finished.catch(() => {});
        await turn.ready.then(() => { scene.classList.add('paused'); return wave(ring, x, y, cell, toDay); }, () => {});
        await turn.finished.catch(() => {});
        pauseScene();
      } else { html.classList.remove('sky-turn'); applyTheme(toDay, true); await wave(ring, x, y, cell, toDay); }
      ring.remove(); await wait(120); guardian.classList.remove('raised'); await wait(260);
      html.classList.remove('sky-turn');
      const leave = animate(guardian, [{ transform: 'none', opacity: 1 }, { opacity: 1, offset: .4 }, { transform: home, opacity: 0 }], 420, 0, 'cubic-bezier(.6,0,.8,.4)');
      if (leave) await leave.finished.catch(() => {});
    } finally {
      if (day() !== toDay) applyTheme(toDay, true);
      guardian.remove(); ring.remove(); html.classList.remove('sky-turn'); html.style.removeProperty('--wave'); turning = false; send();
    }
  }
  document.querySelector('.mode').addEventListener('click', turnSky);
  const guardianArt = [];
  function inactiveArt() {
    if (document.hidden) return;
    html.classList.add(day() ? 'art-night' : 'art-day');
    if (guardianArt.length) return;
    const folder = scene.querySelector('.chibi').src.replace(/[^/]*$/, '');
    const scenes = new Set([...document.querySelectorAll('.letter-art')].map(a => a.dataset.scene));
    for (const name of scenes) for (const time of ['day', 'night']) for (const part of ['', 'move-']) { const i = new Image(); i.src = `${folder}${name}-${part}${time}.png?v=1`; guardianArt.push(i); }
    if (calm.matches) return;
    for (const part of ['halo', 'calm', 'open']) for (const time of ['day', 'night']) { const i = new Image(); i.src = `${folder}guardian-${part}-${time}.png?v=1`; guardianArt.push(i); }
  }
  function warmArt() { if ('requestIdleCallback' in window) requestIdleCallback(inactiveArt, { timeout: 3000 }); else setTimeout(inactiveArt, 1500); }
  addEventListener('load', warmArt, { once: true });
  setInterval(() => { if (!document.hidden) set('an_act', Date.now()); }, 30000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { applyTheme(readTheme(), false); warmArt(); }
    pauseScene();
  });
  addEventListener('pageshow', e => { if (e.persisted) applyTheme(readTheme(), false); });

  const back = document.querySelector('.sky-bar .home');
  let from = null;
  try { const u = new URL(document.referrer); if (u.origin === location.origin && u.pathname !== location.pathname) from = u; } catch (_) {}
  const previousEntry = () => window.navigation ? navigation.canGoBack : history.length > 1;
  const fromList = from && from.pathname === '/blog/' && !!post && previousEntry();
  let backPath = '/';
  if (from && previousEntry()) {
    back.href = from.href;
    backPath = from.pathname;
    back.addEventListener('click', e => { if (plainClick(e)) { e.preventDefault(); history.back(); } });
  }
  if (fromList) post.querySelector('.all-letters-sheet').addEventListener('click', e => { if (plainClick(e)) { e.preventDefault(); history.back(); } });

  // Letters can be read in three languages. English is the default and the choice is kept for the next visit.
  const FONTS = { vi: 'Playfair+Display+SC:wght@400;700', ja: 'Kaisei+Decol:wght@500;700&family=Klee+One:wght@400;600' };
  const lang = document.querySelector('.lang'), langNow = lang.querySelector('.lang-now'), langMenu = lang.querySelector('.lang-menu');
  const choices = [...langMenu.querySelectorAll('[data-tongue]')];
  const texts = [...document.querySelectorAll('[data-vi]')], tongues = [...document.querySelectorAll('.tongue')];
  texts.forEach(el => { el.dataset.en = el.textContent; });
  function loadFont(to) {
    if (!FONTS[to] || document.querySelector(`link[data-font="${to}"]`)) return Promise.resolve();
    return new Promise(done => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.dataset.font = to; l.href = `https://fonts.googleapis.com/css2?family=${FONTS[to]}&display=swap`; l.onload = l.onerror = done; document.head.append(l); setTimeout(done, 900); });
  }
  // Japanese strings carry their readings as ｛kanji｜reading｝, shown above the kanji as furigana.
  const plain = text => text.replace(/｛([^｜｝]+)｜[^｝]*｝/g, '$1');
  function write(el, text) {
    el.replaceChildren(...text.split(/(｛[^｝]+｝)/).filter(Boolean).map(part => {
      if (part[0] !== '｛') return part;
      const [kanji, reading] = part.slice(1, -1).split('｜'), ruby = document.createElement('ruby'), rt = document.createElement('rt');
      rt.textContent = reading; ruby.append(kanji, rt); return ruby;
    }));
  }
  function speak(to) {
    html.lang = to;
    texts.forEach(el => { write(el, el.dataset[to]); });
    document.title = (document.querySelector('[data-letters-index]') ? 'Blog' : plain(document.querySelector('.letters h1').dataset[to])) + ' | An Nguyen';
    const own = tongues.some(t => t.lang === to) ? to : 'en';
    tongues.forEach(t => { t.hidden = t.lang !== own; });
    write(back.querySelector('[data-back-name]'), say().back(say()[backPath] || say().last));
    document.querySelector('.mode').setAttribute('aria-label', say()[day() ? 'night' : 'day']);
    if (lift) lift.setAttribute('aria-label', say().top);
    const pick = choices.find(c => c.dataset.tongue === to);
    choices.forEach(c => c.setAttribute('aria-checked', String(c === pick)));
    langNow.querySelector('.stamp').className = 'stamp stamp-' + to; langNow.querySelector('span').textContent = pick.textContent;
    langNow.setAttribute('aria-label', `${say().pick}: ${pick.textContent}`);
  }
  function openLang(open, focus) {
    if (langMenu.hidden === !open) return;
    langMenu.hidden = !open; langNow.setAttribute('aria-expanded', String(open));
    if (open) { choices.forEach((c, i) => release(animate(c, [{ opacity: 0, transform: 'translateY(-14px) rotate(-5deg)' }, { opacity: 1, transform: 'none' }], 260, i * 55, 'cubic-bezier(.2,.9,.3,1.2)'))); if (focus) choices.find(c => c.getAttribute('aria-checked') === 'true').focus(); }
    else if (focus) langNow.focus();
  }
  async function choose(to) {
    if (to === html.lang) { openLang(false, true); return; }
    try { localStorage.setItem('an_tongue', to); } catch (_) {}
    const pick = choices.find(c => c.dataset.tongue === to), ink = post ? [...post.querySelectorAll('.back,.head h1,.meta,.short,.ends')] : [...root.querySelectorAll('.top>*,.copy>*')];
    choices.forEach(c => c.setAttribute('aria-checked', String(c === pick)));
    release(animate(pick.querySelector('.stamp'), [{ transform: 'scale(1)' }, { transform: 'scale(.82) rotate(-4deg)', offset: .35 }, { transform: 'scale(1)' }], 260));
    await Promise.all([loadFont(to), calm.matches ? 0 : wait(300)]);
    const old = ink.concat(tongues.filter(t => !t.hidden)).map(el => animate(el, [{ opacity: 1 }, { opacity: 0 }], 150)).filter(Boolean);
    await Promise.all(old.map(a => a.finished.catch(() => {})));
    speak(to); old.forEach(a => a.cancel()); openLang(false, true);
    const shown = tongues.find(t => !t.hidden);
    ink.concat(shown ? [...shown.children] : []).forEach((el, i) => release(animate(el, [{ opacity: 0, transform: 'translateY(7px)' }, { opacity: 1, transform: 'none' }], 300, Math.min(i, 12) * 35)));
  }
  langNow.addEventListener('click', () => openLang(langMenu.hidden, true));
  choices.forEach(c => c.addEventListener('click', () => choose(c.dataset.tongue)));
  document.addEventListener('pointerdown', e => { if (!lang.contains(e.target)) openLang(false); });
  lang.addEventListener('focusout', e => { if (e.relatedTarget && !lang.contains(e.relatedTarget)) openLang(false); });
  lang.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !langMenu.hidden) { e.preventDefault(); openLang(false, true); return; }
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!step) return;
    e.preventDefault(); if (langMenu.hidden) { openLang(true, true); return; }
    choices[(choices.indexOf(document.activeElement) + step + choices.length) % choices.length].focus();
  });
  loadFont(html.lang); speak(SAY[html.lang] ? html.lang : 'en');

  function pauseScene() { scene.classList.toggle('paused', document.hidden || transitioning); }
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => entries.forEach(entry => entry.target.classList.toggle('offscreen', !entry.isIntersecting)), { rootMargin: '50px' });
    scene.querySelectorAll('.babylon,.isle,.cloud,.sea,.airship').forEach(x => io.observe(x));
  }
  if (matchMedia('(hover:hover) and (pointer:fine)').matches && !calm.matches) {
    const layers = [...scene.querySelectorAll('[data-depth]')];
    let x = 0, y = 0, X = 0, Y = 0;
    function step() {
      pointerFrame = 0;
      if (document.hidden || transitioning) return;
      x += (X - x) * .06; y += (Y - y) * .06;
      layers.forEach(el => { if (!el.classList.contains('offscreen') && (!post || !el.classList.contains('babylon'))) el.style.translate = `${(-x * el.dataset.depth).toFixed(2)}px ${(-y * el.dataset.depth * .5).toFixed(2)}px`; });
      if (Math.abs(X - x) + Math.abs(Y - y) > .002) pointerFrame = requestAnimationFrame(step);
    }
    addEventListener('pointermove', e => { if (document.hidden || transitioning || intro) return; X = e.clientX / innerWidth * 2 - 1; Y = e.clientY / innerHeight * 2 - 1; if (!pointerFrame) pointerFrame = requestAnimationFrame(step); }, { passive: true });
  }

  const remember = a => set(key, JSON.stringify({ url: a.href, y: scrollY }));
  function saved() { try { return JSON.parse(get(key) || 'null'); } catch (_) { return null; } }
  const find = url => cards.find(a => a.href === url);
  const q = (a, s) => a.querySelector(s);
  function cleanupProxy(a) {
    a.querySelectorAll('.proxy').forEach(x => x.remove());
    const paper = q(a, '.paper'); if (paper) paper.style.removeProperty('opacity');
  }
  function resetCard(a) {
    cleanupProxy(a);
    (motion.get(a) || []).forEach(x => x && x.cancel()); motion.delete(a);
    ['.paper','.flap','.flapin'].forEach(s => q(a,s).style.removeProperty('transform'));
    q(a,'.whole').style.removeProperty('opacity');
    a.classList.remove('is-opening');
  }
  function reset() { cards.forEach(resetCard); busy = false; active = null; transitioning = false; pauseScene(); }
  function stamp(a) {
    const whole = q(a, '.whole'); whole.style.removeProperty('opacity');
    release(animate(whole, [{ transform: 'scale(2.1) rotate(-14deg)', opacity: 0 }, { transform: 'scale(.9)', opacity: 1, offset: .55 }, { transform: 'none', opacity: 1 }], 380, 0, 'cubic-bezier(.5,0,.4,1)'));
    release(animate(q(a,'.ring'), [{ transform: 'scale(.7)', opacity: .75 }, { transform: 'scale(2.1)', opacity: 0 }], 620, 200));
  }
  function openPose(a) {
    q(a,'.paper').style.transform = 'translateY(-66px)'; q(a,'.flap').style.transform = 'scaleY(0)';
    q(a,'.flapin').style.transform = 'scaleY(-.6)'; q(a,'.whole').style.opacity = '0';
  }
  function crack(a) {
    q(a,'.whole').style.opacity = '0';
    const all = [];
    [['.hl', -1], ['.hr', 1]].forEach(([s, n]) => all.push(animate(q(a,s), [{ opacity: 1, transform: 'none' }, { opacity: 1, transform: `translate(${n * 5}px,-2px) rotate(${n * 7}deg)`, offset: .35 }, { opacity: 0, transform: `translate(${n * 20}px,44px) rotate(${n * 46}deg)` }], 460, 0, 'cubic-bezier(.4,0,.7,1)')));
    a.querySelectorAll('.crumb').forEach((el, i) => { const x = (i - 2) * 13; all.push(animate(el, [{ opacity: 1, transform: 'none' }, { opacity: 1, transform: `translate(${x * .7}px,-12px)`, offset: .35 }, { opacity: 0, transform: `translate(${x}px,40px)` }], 430)); });
    all.push(animate(q(a,'.flap'), [{ transform: 'scaleY(1)' }, { transform: 'scaleY(0)' }], 140, 150, 'ease-in'));
    all.push(animate(q(a,'.flapin'), [{ transform: 'scaleY(0)' }, { transform: 'scaleY(-.6)' }], 180, 290));
    all.push(animate(q(a,'.paper'), [{ transform: 'none' }, { transform: 'translateY(-66px)' }], 300, 330, 'cubic-bezier(.3,.8,.3,1)'));
    motion.set(a, all);
  }
  function close(a) {
    resetCard(a);
    if (calm.matches) return;
    a.classList.add('is-opening'); q(a,'.whole').style.opacity = '0';
    release(animate(q(a,'.paper'), [{ transform: 'translateY(-66px)' }, { transform: 'none' }], 250));
    release(animate(q(a,'.flapin'), [{ transform: 'scaleY(-.6)' }, { transform: 'scaleY(0)' }], 160, 180));
    release(animate(q(a,'.flap'), [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], 160, 280));
    setTimeout(() => { stamp(a); a.classList.remove('is-opening'); }, 440);
  }
  function rect(el) { return el.getBoundingClientRect(); }
  function position(el, r) { Object.assign(el.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.width}px`, height: `${r.height}px` }); }
  function svgProxy(a, className, bounds, viewBox, children) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('class', 'proxy '+className); svg.setAttribute('viewBox',viewBox); svg.setAttribute('aria-hidden','true');
    children.forEach(el => svg.append(el.cloneNode(true))); position(svg,bounds); a.append(svg); return svg;
  }
  function proxies(a) {
    // Named HTML and SVG boxes give the shared elements stable capture bounds.
    cleanupProxy(a); const r = rect(q(a,'.f-sheet')), d = rect(q(a,'.draw')), s = rect(q(a,'.whole'));
    const sheet = document.createElement('span'); sheet.className='proxy proxy-sheet'; sheet.setAttribute('aria-hidden','true');
    position(sheet,{ x:r.x,y:r.y,width:r.width,height:r.height*.62 }); a.append(sheet);
    const drawing = q(a,'.draw'), bbox = drawing.getBBox();
    svgProxy(a,'proxy-figure',d,`${bbox.x} ${bbox.y} ${bbox.width} ${bbox.height}`,[...drawing.children]);
    const seal = svgProxy(a,'proxy-seal seal',s,'-30 -30 60 60',[...q(a,'.whole').children]);
    const crackLine = document.createElementNS('http://www.w3.org/2000/svg','path'); crackLine.setAttribute('d','M-3-26 2-17-5-8 4 2-3 13 3 22-1 27'); crackLine.setAttribute('fill','none'); crackLine.setAttribute('stroke','#06343b'); crackLine.setAttribute('stroke-width','1.3'); seal.append(crackLine);
    q(a,'.paper').style.opacity = '0';
  }
  function prefetch(a) { if (prefetched.has(a.href)) return; prefetched.add(a.href); const link = document.createElement('link'); link.rel='prefetch';link.href=a.href;link.as='document';document.head.append(link); }
  function navigate(a) {
    if (busy) return;
    if (intro) intro.skip();
    busy = true; active = a; clearTimeout(stampTimer); clearTimeout(planeTimer);
    remember(a); a.classList.add('is-opening');
    const go = () => location.assign(a.href);
    setTimeout(go, 635);
    try { crack(a); } catch (_) {}
  }
  const route = root && root.querySelector('.route'), flyer = root && root.querySelector('.flyer'), list = root && root.querySelector('.list');
  function routePath() {
    if (!route || !cards.length) return;
    const bounds = rect(list), local = r => ({ l:r.left-bounds.left,t:r.top-bounds.top,r:r.right-bounds.left,b:r.bottom-bounds.top,x:(r.left+r.right)/2-bounds.left,y:(r.top+r.bottom)/2-bounds.top });
    const envs = cards.map(a => local(rect(q(a,'.box')))), rows = cards.map(a => local(rect(a))), mobile=innerWidth<=700;
    const first=envs[0], mailbox=local(rect(scene.querySelector('.isle-post'))), c=parseFloat(getComputedStyle(body).getPropertyValue('--c'))||4;
    let d='', flight='';
    if (innerWidth>1240) {
      const x=mailbox.l+68*c, y=mailbox.t+2*c, end=first.l+first.r-first.l-(first.r-first.l)*.84, top=first.t-6;
      d=`M${x} ${y} C${x-130} ${y-150} ${end-110} ${top-150} ${end} ${top} `;
    } else {
      flight=`M-60 ${first.t-100} C${bounds.width*.2} ${first.t-200} ${bounds.width*.8} ${first.t-140} ${bounds.width+60} ${first.t-180} `;
    }
    for (let i=0;i<envs.length-1;i++) {
      const a=envs[i],b=envs[i+1],same=Math.abs(rows[i].t-rows[i+1].t)<12;
      if (mobile) { d+=`M${a.l-3} ${a.y} C-9 ${a.y} -9 ${a.y+22} -9 ${a.y+38} L-9 ${b.y-36} C-9 ${b.y-10} -9 ${b.y} ${b.l-3} ${b.y} `; continue; }
      const lane=same?Math.max(rows[i].b,rows[i+1].b)+12:(rows[i].b+rows[i+1].t)/2;
      const end=same?b.b+6:b.t-5;
      const dx=Math.sign(b.x-a.x)*Math.min(24,Math.abs(b.x-a.x)/2);
      d+=`M${a.x} ${a.b+5} L${a.x} ${lane-10} Q${a.x} ${lane} ${a.x+dx} ${lane} H${b.x-dx} Q${b.x} ${lane} ${b.x} ${lane+(same?-10:10)} L${b.x} ${end} `;
    }
    route.setAttribute('viewBox',`0 0 ${bounds.width} ${bounds.height}`);route.querySelectorAll('path').forEach(p=>p.setAttribute('d',d));
    const track=(flight+d).trim();if(track) flyer.style.offsetPath=`path("${track.replace(/M/g,(m,i)=>i?'L':'M')}")`;
  }
  function skip(turn) { turn.ready.catch(() => {}); turn.finished.catch(() => {}); turn.skipTransition(); }
  function send() {
    if (!root || !flyer || calm.matches || busy || intro || document.hidden || !cards.length) return;
    routePath(); flyer.getAnimations().forEach(a=>a.cancel());
    release(animate(flyer,[{offsetDistance:'0%',opacity:0},{opacity:1,offset:.1},{opacity:1,offset:.88},{offsetDistance:'100%',opacity:0}],2400,100,'cubic-bezier(.45,.05,.4,1)'));
    if(!day()) release(animate(route.querySelector('.star-line'),[{strokeDashoffset:1},{strokeDashoffset:0}],2400,100));
  }
  function land() {
    if (calm.matches || !cards.length || busy) return;
    cards.forEach((a,i)=>release(animate(q(a,'.envw'),[{opacity:0,transform:`translate(26px,-46px) rotate(${i%2?-7:6}deg)`},{opacity:1,transform:'none'}],620,Math.min(i,9)*120,'cubic-bezier(.2,.8,.25,1)')));
    q(cards[0],'.whole').style.opacity='0'; stampTimer=setTimeout(()=>stamp(cards[0]),560);planeTimer=setTimeout(send,900);
  }
  // The opening plays on every visit and reload. Coming back from a letter has its own animation.
  const reloaded = (performance.getEntriesByType('navigation')[0] || {}).type === 'reload';
  function fromLetter() {
    const last = window.navigation && navigation.activation && navigation.activation.from && navigation.activation.from.url;
    return last ? new URL(last).pathname.startsWith('/blog/') : !!(from && from.pathname.startsWith('/blog/'));
  }
  function arrival() {
    if (!root || !cards.length || calm.matches || (!reloaded && fromLetter())) return false;
    if (reloaded) { history.scrollRestoration = 'manual'; scrollTo(0, 0); addEventListener('load', () => setTimeout(() => { history.scrollRestoration = 'auto'; }), { once: true }); }
    const veil=document.createElement('div');veil.className='veil';veil.setAttribute('aria-hidden','true');
    for(const cls of ['bank up b1','bank down b1','bank up','bank down']) {const i=document.createElement('i');i.className=cls;veil.append(i);}
    const plane=document.createElement('img');plane.className='courier';plane.src=flyer.querySelector('img').src;plane.alt='';plane.draggable=false;veil.append(plane);body.append(veil);
    const all=[]; let done=false; let timer;
    function motion(el,frames,ms,delay=0,ease='cubic-bezier(.2,.75,.25,1)') {const a=animate(el,frames,ms,delay,ease);if(a)all.push(a);return a;}
    const inputs=['pointerdown','keydown','wheel','touchstart'];
    function finish(skip) {
      if(done)return;done=true;clearTimeout(timer);inputs.forEach(t=>removeEventListener(t,skipIntro,true));
      all.forEach(a=>a.cancel());veil.remove();intro=null;body.classList.remove('closed');
      if(skip){if(cards[0]) stamp(cards[0]);send();}else if(cards[0]) {stamp(cards[0]);send();}
     
    }
    function skipIntro(){finish(true)}
    intro={skip:skipIntro}; inputs.forEach(t=>addEventListener(t,skipIntro,{capture:true,passive:true}));
    timer=setTimeout(skipIntro,4400);
    motion(plane,[{transform:'translate(-20vw,9vh) rotate(-9deg)'},{transform:'translate(46vw,-1vh) rotate(-3deg)',offset:.5},{transform:'translate(118vw,-15vh) rotate(-12deg)'}],1500,150,'cubic-bezier(.45,.1,.5,1)');
    function part(){if(done)return;try{
      veil.querySelectorAll('.bank').forEach(b=>{const up=b.classList.contains('up'),far=b.classList.contains('b1');motion(b,[{transform:'none'},{transform:`translateY(calc(${up?'-100% - 130px':'100% + 130px'}))`}],far?1500:1250,far?120:0,'cubic-bezier(.6,0,.25,1)')});
      [['.babylon',170,1500,150],['.isle-tree',330,1250,380],['.isle-post',280,1200,520]].forEach(([s,y,t,d])=>motion(scene.querySelector(s),[{translate:`0 ${y}px`},{translate:'0 0'}],t,d));
      scene.querySelectorAll('.drift').forEach((e,i)=>motion(e,[{translate:`0 ${120+i%4*50}px`,opacity:0},{opacity:1,offset:.4},{translate:'0 0',opacity:1}],1000+i%3*180,420+i*60));
      scene.querySelectorAll('.isle-far,.cloud').forEach((e,i)=>motion(e,[{translate:`${i%2?80:-80}px 0`,opacity:0},{translate:'0 0',opacity:1}],1100,350+i*60));
      motion(cards[0].querySelector('.envw'),[{transform:'translate(20px,-65px) rotate(6deg)',opacity:0},{transform:'none',opacity:1}],620,1000);
      clearTimeout(timer);timer=setTimeout(()=>finish(false),1900);
    }catch(_){skipIntro()}}
    const ready=Promise.all([document.fonts.ready,...[...scene.querySelectorAll('img')].map(i=>i.decode().catch(()=>{}))]);
    Promise.all([new Promise(r=>setTimeout(r,620)),Promise.race([ready,new Promise(r=>setTimeout(r,2200))])]).then(part,skipIntro);
    return true;
  }
  if (root) {
    cards.forEach(a=>{['pointerenter','focus','touchstart'].forEach(e=>a.addEventListener(e,()=>prefetch(a),{passive:true}));a.addEventListener('click',e=>{if(!plainClick(e)||calm.matches||!support)return;e.preventDefault();navigate(a);});});
    if(route){new ResizeObserver(routePath).observe(list);routePath();}
    const coming=saved();if(!arrival()&&!(coming&&find(coming.url))) {land();}
  }
  addEventListener('pageswap', e => {
    if(!e.viewTransition||calm.matches)return;
    const to=e.activation&&e.activation.entry&&e.activation.entry.url;
    if(root && !(active||find(to))) {skip(e.viewTransition);return;}
    if(post && to && new URL(to).pathname!=='/blog/') {skip(e.viewTransition);return;}
    transitioning=true;pauseScene();
    if(root){const a=active||find(to);if(a){try{a.classList.add('is-opening');openPose(a);proxies(a);}catch(_){}}}
  });
  addEventListener('pagereveal', e=>{
    if(root){const prev=saved(),enteredFrom=window.navigation&&navigation.activation&&navigation.activation.from&&navigation.activation.from.url;const returning=prev&&!reloaded&&(enteredFrom===prev.url||document.referrer===prev.url);const a=returning&&find(prev.url);if(!a){reset();if(e.viewTransition)skip(e.viewTransition);return;}
      if(e.viewTransition&&!calm.matches){transitioning=true;pauseScene();active=a;a.classList.add('is-opening');scrollTo(0,prev.y);openPose(a);try{proxies(a)}catch(_){}e.viewTransition.finished.then(()=>{close(a);busy=false;active=null;transitioning=false;pauseScene();},reset);}
      else {reset();scrollTo(0,prev.y);}a.focus({preventScroll:true});
    } else if(post&&e.viewTransition&&!calm.matches&&fromList){transitioning=true;pauseScene();post.querySelectorAll('.back,.head h1,.head p,.short,.tongue:not([hidden])>*').forEach((el,i)=>{if(i<9)release(animate(el,[{opacity:0,transform:'translateY(16px)'},{opacity:1,transform:'none'}],320,130+i*32));});e.viewTransition.finished.then(()=>{transitioning=false;pauseScene();},()=>{transitioning=false;pauseScene();});}
    else if(e.viewTransition)skip(e.viewTransition);
  });
  addEventListener('pageshow',e=>{if(e.persisted&&root){if(!support)reset();else setTimeout(()=>{if(busy||transitioning)reset();},1500);}});
  // The balloon waits past the first screen and carries the reader back to the top. Where it would sit over the words it only comes when the reader scrolls up.
  if (lift) {
    const narrow = matchMedia('(max-width:979px)');
    let last = scrollY, flying = false;
    const look = () => {
      const y = scrollY, far = y > innerHeight * .8;
      if (!far) flying = false;
      if (Math.abs(y - last) > 6 || !far) {
        lift.classList.toggle('is-here', far && !flying && (!narrow.matches || y < last));
        last = y;
      }
    };
    // The burner flares, the balloon dips and climbs out of view shedding petals or sparks, clouds rush down past it, and the wax seal hops on arrival.
    const rise = () => {
      if (calm.matches) return;
      const from = lift.getBoundingClientRect(), air = document.createElement('div'), high = innerHeight + 220;
      const add = (kind, x, y) => { const el = document.createElement('i'); el.className = kind; el.style.left = x + 'px'; el.style.top = y + 'px'; air.append(el); return el; };
      air.className = 'ascent'; air.setAttribute('aria-hidden', 'true');
      const wide = innerWidth > 700;
      [[-.05, 0, 'a'], [.72, 90, 'b'], [.1, 230, 'c'], [.86, 330, 'a'], [.42, 430, 'c'], [-.08, 520, 'b']].slice(0, wide ? 6 : 4).forEach(([x, wait, kind]) => {
        animate(add('gust ' + kind, innerWidth * x, -210), [{ transform: 'none' }, { transform: `translateY(${high + 210}px)` }], 620, wait, 'cubic-bezier(.35,.1,.7,.9)');
      });
      for (let i = 0; i < 16; i++) {
        const side = (Math.random() - .5) * 90, wait = 120 + i * 34, up = Math.max(0, i - 3) ** 2 * 3.2;
        animate(add('crumb k' + i % 3, from.left + 20 + (Math.random() - .5) * 26, Math.max(-20, from.top + 52 - up)), [{ transform: 'none', opacity: 0 }, { transform: `translate(${side * .4}px,14px)`, opacity: 1, offset: .15 }, { transform: `translate(${side}px,${90 + Math.random() * 90}px)`, opacity: 0 }], 900, wait, 'linear');
      }
      body.append(air);
      lift.classList.add('is-lit');
      const seen = { opacity: 1, visibility: 'visible' };
      release(animate(lift, [{ transform: 'none', ...seen }, { transform: 'translateY(9px) scale(1.06,.93)', ...seen, offset: .16 }, { transform: 'translate(-7px,-24vh) scale(.97,1.04)', ...seen, offset: .52 }, { transform: 'translate(4px,-110vh)', ...seen }], 1150, 0, 'cubic-bezier(.45,.05,.75,.6)'));
      setTimeout(() => { air.remove(); lift.classList.remove('is-lit'); }, 1700);
      const seal = post && post.querySelector('.head .seal');
      if (seal) release(animate(seal, [{ transform: 'none' }, { transform: 'translateY(-14px) rotate(-7deg)', offset: .4 }, { transform: 'translateY(0) scale(1.07,.92)', offset: .72 }, { transform: 'none' }], 560, 860));
    };
    lift.hidden = false;
    addEventListener('scroll', look, { passive: true });
    lift.addEventListener('click', e => {
      flying = true;
      lift.classList.remove('is-here');
      rise();
      scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' });
      if (!e.detail) (post ? post.querySelector('.back') : document.querySelector('.sky-bar .home')).focus({ preventScroll: true });
    });
    look();
  }
  document.querySelectorAll('[data-wallet]').forEach(w=>{const s=w.querySelector('input');function calc(){const v=Math.min(65,Math.max(35,Number(s.value)))/100;if(Number(s.value)!==v*100)s.value=v*100;const up=Math.round((v/(1-v)-1)*100);w.querySelector('[data-share]').textContent=`${+(v*100).toFixed(1)}%`;w.querySelector('.n').style.width=`${v*100}%`;w.querySelector('[data-lift]').textContent=`${up<0?'\u2212'+-up:'+'+up}%`;}s.addEventListener('input',calc);calc();});
})();
