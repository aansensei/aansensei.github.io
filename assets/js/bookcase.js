(function(){
  'use strict';
  const shelf=document.querySelector('.bookcase');
  if(!shelf)return;
  if(!getComputedStyle(shelf).getPropertyValue('--case-rail').trim()){
    shelf.querySelectorAll('.case-crown,.case-base').forEach(e=>e.hidden=true);
    document.querySelector('.shelf-filter').hidden=true;
    shelf.querySelectorAll('.book-container').forEach(b=>{
      const front=b.querySelector('.front-cover'),page=b.querySelector('.inside-pages');
      if(front)front.hidden=true;
      if(page)Object.assign(page.style,{position:'static',width:'100%',height:'auto',minHeight:'180px',overflow:'visible',marginBlock:'12px'});
      Object.assign(b.style,{position:'static',width:'100%',height:'auto',transform:'none'});
    });
    return;
  }
  const bays=shelf.querySelector('.case-bays'), filter=document.querySelector('.shelf-filter');
  const books=[...shelf.querySelectorAll('.book-container')], tabs=[...filter.querySelectorAll('.shelf-tab')];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)'), fine=matchMedia('(hover:hover) and (pointer:fine)');
  const key='an-bookcase-return-v1', introKey='an-bookcase-arrived-v1';
  let current='all', columns=0, reader=null, source=null, mouse=null, phase='idle', serial=0, closeTimer=0, navigationTimer=0, journey=null;
  let filterRun=0, entryAnimations=[], lastTheme=document.body.classList.contains('an-day-mode'), suppressFocus=false, lastWidth=0, themeTimer=0, ignoreScrollUntil=0, scrollAtOpen=0, aimed=null, aimTimer=0;
  const get=k=>{try{return sessionStorage.getItem(k)}catch(e){return null}};
  const set=(k,v)=>{try{sessionStorage.setItem(k,v)}catch(e){}};
  const remove=k=>{try{sessionStorage.removeItem(k)}catch(e){}};
  const plain=e=>e.button===0&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey;
  const motion=(el,frames,duration,delay=0)=>reduced.matches||!el.animate?null:el.animate(frames,{duration,delay,easing:'cubic-bezier(.22,.75,.24,1)',fill:'both'});
  const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
  const cls=b=>[...b.classList].find(c=>/^book-\d+$/.test(c));
  const title=b=>b.dataset.title||b.querySelector('.inside-pages h4').textContent.trim();
  const resetEntry=()=>{entryAnimations.forEach(a=>a&&a.cancel());entryAnimations=[];};
  const hidden=document.createElement('div');hidden.hidden=true;hidden.className='case-reserve';shelf.append(hidden);
  function groups(n,max){
    const count=Math.ceil(n/max), base=Math.floor(n/count), extra=n%count;
    return Array.from({length:count},(_,i)=>base+(i<extra?1:0));
  }
  const svgNS='http://www.w3.org/2000/svg';
  function ornament(className,viewBox,symbol){
    const svg=document.createElementNS(svgNS,'svg');
    svg.setAttribute('class',className);svg.setAttribute('viewBox',viewBox);
    svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
    if(symbol){
      const use=document.createElementNS(svgNS,'use');use.setAttribute('href','#'+symbol);use.setAttribute('width','100%');use.setAttribute('height','100%');svg.append(use);
    }
    return svg;
  }
  function decorateTier(row,index){
    const art=document.createElement('div');art.className='case-tier-art';art.setAttribute('aria-hidden','true');
    art.style.setProperty('--tier-index',index);
    art.append(ornament('case-inlay left','0 0 106 240','case-river'),ornament('case-inlay right','0 0 106 240','case-river'),
      ornament('case-tier-rail','0 0 24 14'),ornament('case-joint left','0 0 22 48','case-joint'),ornament('case-joint right','0 0 22 48','case-joint'));
    row.append(art);
  }
  function sizeRails(){
    bays.querySelectorAll('.case-tier-rail').forEach(rail=>{
      const width=rail.getBoundingClientRect().width;
      const n=Math.max(1,Math.floor(width/23));
      if(rail.childElementCount===n)return;
      rail.setAttribute('viewBox','0 0 '+(n*24)+' 14');
      const pieces=document.createDocumentFragment();
      for(let i=0;i<n;i++){
        const use=document.createElementNS(svgNS,'use');use.setAttribute('href','#case-lattice');
        use.setAttribute('x',i*24);use.setAttribute('width','24');use.setAttribute('height','14');pieces.append(use);
      }
      rail.replaceChildren(pieces);
    });
  }
  function arrange(force=false){
    const width=shelf.getBoundingClientRect().width;
    const cap=width>=690?4:width>=480?3:2;
    if(!force&&cap===columns){sizeRails();return;}
    columns=cap;shelf.style.setProperty('--columns',columns);
    const showing=books.filter(b=>current==='all'||b.dataset.category===current);
    let start=0;
    const fragment=document.createDocumentFragment();
    groups(showing.length,columns).forEach((n,i)=>{
      const row=document.createElement('div');row.className='case-tier';row.dataset.tier='';decorateTier(row,i);
      showing.slice(start,start+n).forEach(b=>{b.hidden=false;row.append(b);});start+=n;fragment.append(row);
    });
    books.filter(b=>!showing.includes(b)).forEach(b=>{b.hidden=true;hidden.append(b)});
    bays.replaceChildren(fragment);sizeRails();
  }
  function setFilter(name,animate=true){
    if(!['all','academic','recreational'].includes(name))name='all';
    const run=++filterRun;resetEntry();close(false);
    const before=new Map(books.filter(b=>!b.hidden).map(b=>[b,b.getBoundingClientRect()]));
    books.forEach(b=>b.getAnimations().forEach(a=>a.cancel()));
    current=name;
    tabs.forEach((t,i)=>{const on=t.dataset.filter===name;t.setAttribute('aria-pressed',String(on));if(on)filter.style.setProperty('--i',i)});
    const leaving=books.filter(b=>!b.hidden&&name!=='all'&&b.dataset.category!==name);
    function settle(){
      if(run!==filterRun)return;
      leaving.forEach(b=>b.getAnimations().forEach(a=>a.cancel()));arrange(true);
      if(!animate||reduced.matches)return;
      books.filter(b=>!b.hidden).forEach((b,i)=>{
        const old=before.get(b), now=b.getBoundingClientRect();
        const a=old?motion(b,[{transform:'translate('+(old.left-now.left)+'px,'+(old.top-now.top)+'px)'},{transform:'none'}],380):motion(b,[{transform:'translateY(20px)',opacity:0},{transform:'none',opacity:1}],350,i*25);
        if(a)a.finished.then(()=>a.cancel(),()=>{});
      });
    }
    if(!animate||reduced.matches||!leaving.length){settle();return}
    const jobs=leaving.map(b=>motion(b,[{opacity:1,transform:'none'},{opacity:0,transform:'translateY(18px) scale(.94)'}],170));
    Promise.all(jobs.map(a=>a?a.finished.catch(()=>{}):Promise.resolve())).then(settle);
  }
  function neighbors(b){
    books.forEach(c=>c.classList.remove('nudge-left','nudge-right','is-selected'));
    bays.querySelectorAll('.is-reading').forEach(t=>t.classList.remove('is-reading'));
    if(!b)return;
    b.classList.add('is-selected');b.parentElement.classList.add('is-reading');const row=[...b.parentElement.querySelectorAll('.book-container')],i=row.indexOf(b);
    if(i>0)row[i-1].classList.add('nudge-left');
    if(i+1<row.length)row[i+1].classList.add('nudge-right');
  }
  function boxFor(b){
    const rect=b.getBoundingClientRect();
    const vw=document.documentElement.clientWidth, vh=innerHeight;
    const mast=document.querySelector('.masthead');
    const top=Math.max(10,mast?Math.min(100,mast.getBoundingClientRect().bottom)+10:10)+(fine.matches?0:17);
    const w=Math.min(236,Math.floor((vw-24)/2));
    const h=Math.min(424, Math.max(250,vh-top-14));
    // the right page rises over the book's own place, so the next book on the tier stays within reach
    const left=clamp(rect.left+rect.width/2-1.5*w,12,vw-2*w-12);
    const y=clamp(rect.top,top,Math.max(top,vh-h-14));
    return {rect,w,h,x:left+w,y};
  }
  function uniqueIds(node){
    const ids=new Map();
    node.querySelectorAll('[id]').forEach(el=>{const old=el.id, next=old+'-reader-'+serial;ids.set(old,next);el.id=next;});
    node.querySelectorAll('[fill],[stroke],[filter],[clip-path],[mask],[href],[style]').forEach(el=>[...el.attributes].forEach(a=>{
      if(a.name==='id')return;let value=a.value;
      if(value.startsWith('#')&&ids.has(value.slice(1)))value='#'+ids.get(value.slice(1));
      value=value.replace(/url\(#([^)]+)\)/g,(m,id)=>ids.has(id)?'url(#'+ids.get(id)+')':m);
      if(value!==a.value)el.setAttribute(a.name,value);
    }));
  }
  // the open book fades where it stands, already out of reach of the mouse and the keyboard
  function fadeOut(r){
    r.inert=true;r.classList.add('is-leaving');
    r.animate([{opacity:getComputedStyle(r).opacity},{opacity:0}],{duration:170,easing:'ease-out',fill:'both'});
    setTimeout(()=>r.remove(),180);
  }
  function removeReader(soft=false){
    clearTimeout(closeTimer);++serial;
    const focusBack=reader&&reader.contains(document.activeElement);
    const old=reader;
    if(old&&!(soft&&!reduced.matches&&old.animate)){old.getAnimations().forEach(a=>a.cancel());old.remove();}
    if(source){source.setAttribute('aria-expanded','false');if(focusBack){suppressFocus=true;source.focus({preventScroll:true});suppressFocus=false;}}
    reader=null;source=null;phase='idle';neighbors(null);
    if(old&&old.isConnected)fadeOut(old);
  }
  function close(animate=true){
    if(!reader)return;
    if(!animate||reduced.matches){removeReader();return}
    if(phase==='closing'||phase==='navigating')return;
    const r=reader,b=source,token=++serial,rect=b.getBoundingClientRect(),cr=r.getBoundingClientRect();
    phase='closing';r.classList.remove('is-open');r.classList.add('is-closing');
    r.getAnimations().forEach(a=>a.cancel());
    const a=motion(r,[{transform:'none'},{transform:'translate('+(rect.left-cr.left)+'px,'+(rect.top-cr.top)+'px) scale('+(rect.width/cr.width)+','+(rect.height/cr.height)+')'}],480);
    function finish(){if(token===serial)removeReader();}
    if(a)a.finished.then(finish,finish);closeTimer=setTimeout(finish,550);
  }
  function isTurned(r){
    if(!r||phase!=='open')return false;
    try{return new DOMMatrix(getComputedStyle(r.querySelector('.front-cover')).transform).m11<-.97;}catch(e){return false}
  }
  function open(b,keyboard=false,instant=false){
    if(b.hidden||phase==='navigating'||(source===b&&phase!=='closing'))return;
    resetEntry();removeReader(true);
    const geo=boxFor(b);if(geo.w<1)return;
    scrollAtOpen=scrollY;const token=++serial;source=b;phase='opening';b.setAttribute('aria-expanded','true');
    const r=document.createElement('div');r.className='book-container case-reader '+cls(b)+(keyboard?' keyboard-open':'');
    r.setAttribute('role','group');r.setAttribute('aria-label',title(b));
    r.style.setProperty('--reader-w',geo.w+'px');r.style.setProperty('--reader-h',geo.h+'px');r.style.setProperty('--reader-x',geo.x+'px');r.style.setProperty('--reader-y',geo.y+'px');
    const content=b.querySelector('.book').cloneNode(true);uniqueIds(content);
    content.querySelectorAll('[inert]').forEach(e=>{e.inert=false;e.removeAttribute('aria-hidden')});
    content.querySelectorAll('img').forEach(i=>{i.loading='eager';i.draggable=false;i.addEventListener('error',()=>i.classList.add('case-image-missing'),{once:true});if(i.complete&&!i.naturalWidth)i.classList.add('case-image-missing')});
    content.querySelectorAll('a').forEach(a=>{a.tabIndex=0;a.draggable=false});
    r.append(content);const button=document.createElement('button');button.type='button';button.className='case-dismiss';button.setAttribute('aria-label','Close book');button.textContent='×';button.tabIndex=0;r.append(button);
    button.addEventListener('click',()=>close());
    let turned=false;
    r.addEventListener('pointerdown',()=>{turned=isTurned(r)},true);
    r.addEventListener('click',e=>{
      const link=e.target.closest('a');if(!link)return;
      if(e.detail&&!turned){e.preventDefault();e.stopPropagation();return}
      if(link.matches('.btn-view-story')&&plain(e)){e.preventDefault();travel(b,link);}
    },true);
    r.addEventListener('auxclick',e=>{if(e.target.closest('a')&&!turned){e.preventDefault();e.stopPropagation()}},true);
    r.addEventListener('dragstart',e=>e.preventDefault());
    document.body.append(r);reader=r;neighbors(b);
    // only a page with more to read keeps the wheel; over any other page the wheel scrolls the site
    r.querySelectorAll('.inside-pages,.cover-back').forEach(e=>e.classList.toggle('has-more',e.scrollHeight>e.clientHeight+1));
    if(instant||keyboard||reduced.matches){r.classList.add('is-open');phase='open';return}
    const from='translate('+(geo.rect.left-geo.x)+'px,'+(geo.rect.top-geo.y)+'px) scale('+(geo.rect.width/geo.w)+','+(geo.rect.height/geo.h)+')';
    const a=motion(r,[{transform:from},{transform:'none'}],480);
    requestAnimationFrame(()=>requestAnimationFrame(()=>{if(token===serial)r.classList.add('is-open')}));
    const finish=()=>{if(token===serial&&phase==='opening'){phase='open';if(a)a.cancel();watch()}};
    setTimeout(finish,560);
  }
  function travel(b,link){
    if(phase==='navigating')return;
    const url=link.href;phase='navigating';clearTimeout(closeTimer);
    set(key,JSON.stringify({book:cls(b),y:scrollY,filter:current,href:url}));
    if(reduced.matches||(reader&&reader.classList.contains('keyboard-open'))){location.assign(url);return}
    const original=reader?reader.querySelector('.inside-pages').getBoundingClientRect():b.getBoundingClientRect();
    const overlay=document.createElement('div');overlay.className='case-journey';overlay.setAttribute('aria-hidden','true');
    const sheet=document.createElement('div');sheet.className='journey-sheet';
    const ink=document.createElement('div');ink.className='journey-ink';
    const rule=document.createElementNS('http://www.w3.org/2000/svg','svg');rule.setAttribute('viewBox','0 0 100 20');rule.setAttribute('class','journey-rule');
    rule.innerHTML='<path d="M0 10H33L50 2L67 10H100M33 10L50 18L67 10" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M50 5L55 10L50 15L45 10Z" fill="currentColor"/>';
    const heading=document.createElement('h2');heading.textContent=title(b);
    const desc=document.createElement('p');desc.textContent=b.querySelector('.inside-pages p').textContent;
    ink.append(rule,heading,desc);sheet.append(ink);
    const fold=document.createElement('div');fold.className='journey-fold';overlay.append(sheet,fold);document.body.append(overlay);journey=overlay;
    const rect='inset('+Math.max(0,original.top)+'px '+Math.max(0,innerWidth-original.right)+'px '+Math.max(0,innerHeight-original.bottom)+'px '+Math.max(0,original.left)+'px round 6px)';
    motion(sheet,[{clipPath:rect},{clipPath:'inset(0px round 0px)'}],640);
    motion(ink,[{transform:'translateY(24px) scale(.92)',opacity:0},{transform:'none',opacity:1}],430,160);
    motion(fold,[{clipPath:'polygon(0 0,0 0,0 100%,0 100%)',opacity:0},{clipPath:'polygon(0 0,55% 0,47% 100%,0 100%)',opacity:.75},{clipPath:'polygon(96% 0,100% 0,100% 100%,91% 100%)',opacity:.65},{clipPath:'polygon(100% 0,100% 0,100% 100%,100% 100%)',opacity:0}],610);
    navigationTimer=setTimeout(()=>location.assign(url),690);
  }
  function restore(){
    clearTimeout(navigationTimer);
    if(journey){journey.remove();journey=null}
    const raw=get(key);let saved;
    try{saved=JSON.parse(raw)}catch(e){}
    if(!saved){removeReader();return}
    const b=books.find(b=>cls(b)===saved.book);
    if(!b){remove(key);removeReader();return}
    remove(key);removeReader();setFilter(saved.filter,false);ignoreScrollUntil=performance.now()+900;scrollTo({top:saved.y,left:0,behavior:'instant'});
    suppressFocus=true;b.focus({preventScroll:true});suppressFocus=false;
    if(!reduced.matches){open(b,false,true);setTimeout(()=>close(true),120)}
    else neighbors(null);
  }
  // a book opens when the mouse settles on it, not when the mouse crosses it or the page scrolls it by
  function aim(b){
    clearTimeout(aimTimer);aimed=b;let last=mouse;
    (function settle(){
      aimTimer=setTimeout(()=>{
        if(aimed!==b)return;
        const far=Math.hypot(mouse.x-last.x,mouse.y-last.y);last=mouse;
        if(far<16)open(b);else settle();
      },70);
    })();
  }
  books.forEach(b=>{
    b.tabIndex=0;b.setAttribute('role','link');b.setAttribute('aria-label','Read the Tale: '+title(b));b.setAttribute('aria-expanded','false');
    b.querySelectorAll('.cover-back,.inside-pages').forEach(e=>{e.inert=true;e.setAttribute('aria-hidden','true')});
    b.querySelectorAll('a').forEach(a=>a.tabIndex=-1);
    b.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&fine.matches&&aimed!==b&&mouse&&(e.clientX!==mouse.x||e.clientY!==mouse.y))aim(b)},{passive:true});
    b.addEventListener('pointerleave',()=>{if(aimed===b){clearTimeout(aimTimer);aimed=null}});
    b.addEventListener('focus',()=>{if(!suppressFocus&&b.matches(':focus-visible'))open(b,true)});
    b.addEventListener('pointerdown',e=>{if(e.target.closest('a'))e.preventDefault()},true);
    b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();open(b);},true);
    b.addEventListener('keydown',e=>{
      if(e.key==='Enter'){e.preventDefault();if(source!==b)open(b,true,true);const link=reader&&reader.querySelector('.btn-view-story');if(link)travel(b,link);}
      if(e.key===' '){e.preventDefault();open(b,true)}
    });
    b.addEventListener('dragstart',e=>e.preventDefault());
  });
  // closes the open book once the mouse rests outside both of its pages and its place on the shelf
  function watch(){
    if(!fine.matches||!mouse||!reader||phase!=='open'||reader.classList.contains('keyboard-open'))return;
    const r=reader.getBoundingClientRect(),s=source.getBoundingClientRect(), {x,y}=mouse;
    const over=(x>=r.left-r.width-6&&x<=r.right+6&&y>=r.top-6&&y<=r.bottom+6)||(x>=s.left-5&&x<=s.right+5&&y>=s.top-5&&y<=s.bottom+5);
    if(over)clearTimeout(closeTimer);else{clearTimeout(closeTimer);closeTimer=setTimeout(()=>close(),170)}
  }
  document.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;mouse={x:e.clientX,y:e.clientY};watch()},{passive:true});
  document.addEventListener('pointerdown',e=>{
    if(reader&&phase!=='navigating'&&!reader.contains(e.target)&&!source.contains(e.target)&&!e.target.closest('.book-container'))close();
  },true);
  document.addEventListener('focusin',e=>{if(reader&&!reader.contains(e.target)&&!source.contains(e.target)&&!e.target.closest('.book-container'))close()},true);
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||!reader)return;
    e.preventDefault();
    if(phase==='navigating'){
      clearTimeout(navigationTimer);remove(key);if(journey){journey.remove();journey=null}
      phase='open';close(false);
    }else close();
  });
  document.addEventListener('scroll',()=>{if(reader&&phase!=='navigating'&&!reader.classList.contains('is-closing')&&performance.now()>ignoreScrollUntil&&Math.abs(scrollY-scrollAtOpen)>15)removeReader(true)},{passive:true});
  tabs.forEach(t=>t.addEventListener('click',()=>setFilter(t.dataset.filter)));
  shelf.classList.add('is-ready');arrange(true);
  const resize=()=>{const w=shelf.getBoundingClientRect().width;if(Math.abs(w-lastWidth)>1){lastWidth=w;close(false);arrange()}};
  if('ResizeObserver'in window)new ResizeObserver(resize).observe(shelf);
  addEventListener('resize',()=>{if(reader&&phase!=='navigating')close(false);resize()},{passive:true});
  if('IntersectionObserver'in window)new IntersectionObserver(es=>{shelf.classList.toggle('case-in-view',es[0].isIntersecting)}).observe(shelf);else shelf.classList.add('case-in-view');
  document.addEventListener('visibilitychange',()=>{shelf.classList.toggle('case-paused',document.hidden);if(reader)reader.classList.toggle('case-paused',document.hidden)});
  new MutationObserver(()=>{const day=document.body.classList.contains('an-day-mode');if(day===lastTheme)return;lastTheme=day;if(reduced.matches)return;clearTimeout(themeTimer);shelf.classList.remove('theme-turn');requestAnimationFrame(()=>{shelf.classList.add('theme-turn');themeTimer=setTimeout(()=>shelf.classList.remove('theme-turn'),850)})}).observe(document.body,{attributes:true,attributeFilter:['class']});
  function safeTransition(e){const t=e.viewTransition;if(!t)return;[t.ready,t.finished,t.updateCallbackDone].forEach(p=>{if(p)p.catch(()=>{})});if(journey&&e.type==='pageswap')t.skipTransition()}
  addEventListener('pageswap',safeTransition);addEventListener('pagereveal',safeTransition);
  addEventListener('pageshow',e=>{const nav=performance.getEntriesByType('navigation')[0];if(e.persisted||(nav&&nav.type==='back_forward'))restore();else if(journey){journey.remove();journey=null;removeReader()}});
  if(!get(introKey)&&!reduced.matches){
    set(introKey,'1');
    entryAnimations=[...shelf.querySelectorAll('.case-crown,.case-base'),...books.filter(b=>!b.hidden)].map((b,i)=>motion(b,[{opacity:0,transform:'translateY(13px)'},{opacity:1,transform:'none'}],300,Math.min(i,7)*34));
    entryAnimations.forEach(a=>{if(a)a.finished.then(()=>a.cancel(),()=>{})});
  }
})();
