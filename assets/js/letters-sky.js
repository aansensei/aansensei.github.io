(function () {
  'use strict';
  const body = document.body;
  const html = document.documentElement;
  const scene = document.querySelector('.scene');
  const root = document.querySelector('[data-letters-index]');
  const post = document.querySelector('[data-letter-post]');
  const cards = root ? [...root.querySelectorAll('[data-letter]')] : [];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const support = 'PageSwapEvent' in window && 'PageRevealEvent' in window;
  const TTL = 300000;
  const key = 'letters-sky-return';
  const openedKey = 'letters-sky-opened';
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
    themeButton.setAttribute('aria-label', isDay ? 'Switch to night' : 'Switch to day');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = isDay ? '#5dc5db' : '#083345';
    if (persist) { set('an_theme', isDay ? 'day' : 'night'); set('an_ts', Date.now()); }
    set('an_act', Date.now());
  }
  applyTheme(day(), false);
  document.querySelector('.mode').addEventListener('click', () => { applyTheme(!day(), true); send(); });
  function inactiveArt() { if (!document.hidden) html.classList.add(day() ? 'art-night' : 'art-day'); }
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
  const labels = { '/': 'Home', '/about/': 'About Me', '/contact/': 'Contact', '/projects/': 'Projects', '/experience/': 'Experience', '/blog/': 'all letters' };
  if (from && previousEntry()) {
    back.href = from.href;
    back.querySelector('[data-back-name]').textContent = 'Back to ' + (labels[from.pathname] || 'the last page');
    back.addEventListener('click', e => { if (plainClick(e)) { e.preventDefault(); history.back(); } });
  }
  if (fromList) post.querySelector('.all-letters-sheet').addEventListener('click', e => { if (plainClick(e)) { e.preventDefault(); history.back(); } });

  function pauseScene() { scene.classList.toggle('paused', document.hidden || transitioning); }
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => entries.forEach(entry => entry.target.classList.toggle('offscreen', !entry.isIntersecting)), { rootMargin: '50px' });
    scene.querySelectorAll('.babylon,.isle,.cloud,.sea').forEach(x => io.observe(x));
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
  function arrival() {
    if (!root || !cards.length || calm.matches || get(openedKey) || (from && from.pathname.startsWith('/blog/'))) return false;
    set(openedKey,'1');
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
    if(root && !(active||find(to))) {e.viewTransition.skipTransition();return;}
    if(post && to && new URL(to).pathname!=='/blog/') {e.viewTransition.skipTransition();return;}
    transitioning=true;pauseScene();
    if(root){const a=active||find(to);if(a){try{a.classList.add('is-opening');openPose(a);proxies(a);}catch(_){}}}
  });
  addEventListener('pagereveal', e=>{
    if(root){const prev=saved(),enteredFrom=window.navigation&&navigation.activation&&navigation.activation.from&&navigation.activation.from.url;const returning=prev&&(enteredFrom===prev.url||document.referrer===prev.url);const a=returning&&find(prev.url);if(!a){reset();if(e.viewTransition)e.viewTransition.skipTransition();return;}
      if(e.viewTransition&&!calm.matches){transitioning=true;pauseScene();active=a;a.classList.add('is-opening');scrollTo(0,prev.y);openPose(a);try{proxies(a)}catch(_){}e.viewTransition.finished.then(()=>{close(a);busy=false;active=null;transitioning=false;pauseScene();},reset);}
      else {reset();scrollTo(0,prev.y);}a.focus({preventScroll:true});
    } else if(post&&e.viewTransition&&!calm.matches&&fromList){transitioning=true;pauseScene();post.querySelectorAll('.back,.head h1,.head p,.body>*').forEach((el,i)=>{if(i<9)release(animate(el,[{opacity:0,transform:'translateY(16px)'},{opacity:1,transform:'none'}],320,130+i*32));});e.viewTransition.finished.then(()=>{transitioning=false;pauseScene();},()=>{transitioning=false;pauseScene();});}
    else if(e.viewTransition)e.viewTransition.skipTransition();
  });
  addEventListener('pageshow',e=>{if(e.persisted&&root){if(!support)reset();else setTimeout(()=>{if(busy||transitioning)reset();},1500);}});
  document.querySelectorAll('[data-wallet]').forEach(w=>{const s=w.querySelector('input');function calc(){const v=Math.min(65,Math.max(35,Number(s.value)))/100;if(Number(s.value)!==v*100)s.value=v*100;const up=Math.round((v/(1-v)-1)*100);w.querySelector('[data-share]').textContent=`${+(v*100).toFixed(1)}%`;w.querySelector('.n').style.width=`${v*100}%`;w.querySelector('[data-lift]').textContent=`${up<0?'\u2212'+-up:'+'+up}%`;}s.addEventListener('input',calc);calc();});
})();
