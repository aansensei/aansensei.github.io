(function(){
  'use strict';
  const shelf=document.querySelector('.bookcase');
  if(!shelf)return;
  const sheet=document.querySelector('link[href*="/assets/css/bookcase.css"]');
  if(!sheet||!sheet.sheet){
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
  let current='all', columns=0, reader=null, source=null, mouse=null, phase='idle', closeTimer=0, navigationTimer=0, journey=null;
  let cloneSerial=0, frame=0, lastFrame=0, aimedAt=0, speed=0, mouseTime=0, slotsDirty=true, slotTop=0, slotBottom=0, viewX=0, viewY=0, viewW=0, viewH=0, mastBottom=0;
  const slots=new Map(), tilts=new Map(), prepared=new Map(), retiring=new Map();
  let prepareJob=0, prepareExpiry=0, prepareBook=null, lastSourcePoint=null, pointerTarget=null;
  let filterRun=0, entryAnimations=[], lastTheme=document.body.classList.contains('an-day-mode'), suppressFocus=false, lastWidth=0, themeTimer=0, ignoreScrollUntil=0, scrollAtOpen=0, aimed=null;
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
    const rails=[...bays.querySelectorAll('.case-tier-rail')];
    const widths=rails.map(rail=>rail.getBoundingClientRect().width);
    rails.forEach((rail,index)=>{
      const width=widths[index];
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
    lastWidth=width;
    const cap=width>=690?4:width>=480?3:2;
    if(!force&&cap===columns){sizeRails();slotsDirty=true;slots.clear();return;}
    columns=cap;shelf.style.setProperty('--columns',columns);
    const showing=books.filter(b=>current==='all'||b.dataset.category===current);
    let start=0;
    const fragment=document.createDocumentFragment();
    groups(showing.length,columns).forEach((n,i)=>{
      const row=document.createElement('div');row.className='case-tier';row.dataset.tier='';decorateTier(row,i);
      showing.slice(start,start+n).forEach(b=>{b.hidden=false;row.append(b);});start+=n;fragment.append(row);
    });
    books.filter(b=>!showing.includes(b)).forEach(b=>{b.hidden=true;hidden.append(b)});
    bays.replaceChildren(fragment);sizeRails();slotsDirty=true;slots.clear();
  }
  function setFilter(name,animate=true){
    if(!['all','academic','recreational'].includes(name))name='all';
    const run=++filterRun;resetEntry();clearPointer();close(false);discardPrepared();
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
    if(slotsDirty||!slots.has(b))cacheSlots();
    const rect=slot(b),vw=viewW,vh=viewH;
    const nudge=b.classList.contains('nudge-left')?-7:b.classList.contains('nudge-right')?7:0;
    rect.left+=nudge;rect.right+=nudge;
    const top=Math.max(10,Math.min(100,mastBottom)+10)+(fine.matches?0:17);
    const w=Math.min(236,Math.floor((vw-24)/2));
    const h=Math.min(424, Math.max(250,vh-top-14));
    // the right page rises over the book's own place, so the next book on the tier stays within reach
    const left=clamp(rect.left+rect.width/2-1.5*w,12,vw-2*w-12);
    const y=clamp(rect.top,top,Math.max(top,vh-h-14));
    return {rect,w,h,x:left+w,y};
  }
  function uniqueIds(node){
    const ids=new Map();
    node.querySelectorAll('[id]').forEach(el=>{const old=el.id, next=old+'-reader-'+cloneSerial;ids.set(old,next);el.id=next;});
    node.querySelectorAll('[fill],[stroke],[filter],[clip-path],[mask],[href],[style]').forEach(el=>[...el.attributes].forEach(a=>{
      if(a.name==='id')return;let value=a.value;
      if(value.startsWith('#')&&ids.has(value.slice(1)))value='#'+ids.get(value.slice(1));
      value=value.replace(/url\(#([^)]+)\)/g,(m,id)=>ids.has(id)?'url(#'+ids.get(id)+')':m);
      if(value!==a.value)el.setAttribute(a.name,value);
    }));
  }
  // The shelf slots are read after arrangement, not during each pointer movement.
  function cacheSlots(){
    slots.clear();viewY=scrollY;viewX=scrollX;viewW=document.documentElement.clientWidth;viewH=innerHeight;
    const mast=document.querySelector('.masthead');mastBottom=mast?mast.getBoundingClientRect().bottom:0;
    bays.querySelectorAll('.case-tier').forEach(row=>{
      const r=row.getBoundingClientRect();row.querySelectorAll('.book-container').forEach(b=>{
        slots.set(b,{left:r.left+viewX+row.clientLeft+b.offsetLeft,top:r.top+viewY+row.clientTop+b.offsetTop,width:b.offsetWidth,height:b.offsetHeight});
      });
    });
    slotTop=Math.min(...[...slots.values()].map(r=>r.top));slotBottom=Math.max(...[...slots.values()].map(r=>r.top+r.height));slotsDirty=false;
  }
  function slot(b){
    const r=slots.get(b);if(!r)return null;
    const left=r.left-viewX,top=r.top-viewY;return {left,top,right:left+r.width,bottom:top+r.height,width:r.width,height:r.height};
  }
  function inside(r,x,y,p=0){return r&&x>=r.left-p&&x<=r.right+p&&y>=r.top-p&&y<=r.bottom+p;}
  function discardPrepared(){
    if(prepareJob){if(window.cancelIdleCallback)cancelIdleCallback(prepareJob);else clearTimeout(prepareJob)}
    prepareJob=0;prepareBook=null;clearTimeout(prepareExpiry);prepared.clear();
  }
  function queuePrepare(b){
    if(!b||b===source||prepared.has(b)||prepareBook===b||retiring.has(b))return;
    if(prepareJob){if(window.cancelIdleCallback)cancelIdleCallback(prepareJob);else clearTimeout(prepareJob)}
    prepareBook=b;
    const build=()=>{
      prepareJob=0;prepareBook=null;
      if(b.hidden||b===source||retiring.has(b))return;
      if(prepared.size>=2)prepared.delete(prepared.keys().next().value);
      prepared.set(b,makeReader(b));clearTimeout(prepareExpiry);
      prepareExpiry=setTimeout(()=>prepared.clear(),850);
    };
    prepareJob=window.requestIdleCallback?requestIdleCallback(build):setTimeout(build,0);
  }
  function makeReader(b){
    const r=document.createElement('div');r.className='book-container case-reader '+cls(b);
    r.setAttribute('role','group');r.setAttribute('aria-label',title(b));
    const content=b.querySelector('.book').cloneNode(true);++cloneSerial;uniqueIds(content);
    content.querySelector('.book-light').remove();content.removeAttribute('style');content.querySelectorAll('[inert]').forEach(e=>{e.inert=false;e.removeAttribute('aria-hidden')});
    content.querySelectorAll('img').forEach(i=>{i.loading='eager';i.draggable=false;i.addEventListener('error',()=>i.classList.add('case-image-missing'),{once:true});if(i.complete&&!i.naturalWidth)i.classList.add('case-image-missing')});
    content.querySelectorAll('a').forEach(a=>{a.tabIndex=0;a.draggable=false});
    r.append(content);const button=document.createElement('button');button.type='button';button.className='case-dismiss';button.setAttribute('aria-label','Close book');button.textContent='×';button.tabIndex=0;r.append(button);
    button.addEventListener('click',()=>{if(reader===r)close()});
    let turned=false;
    r.addEventListener('pointerdown',()=>{turned=isTurned(r)},true);
    r.addEventListener('click',e=>{
      const link=e.target.closest('a');if(!link){if(reader===r&&phase==='closing')open(b);return}
      if(reader!==r||(e.detail&&!turned)){e.preventDefault();e.stopPropagation();return}
      if(link.matches('.btn-view-story')&&plain(e)){e.preventDefault();travel(b,link);}
    },true);
    r.addEventListener('auxclick',e=>{if(e.target.closest('a')&&!turned){e.preventDefault();e.stopPropagation()}},true);
    r.addEventListener('dragstart',e=>e.preventDefault());
    return r;
  }
  function destroy(state){
    clearTimeout(state.timer);state.r.getAnimations().forEach(a=>a.cancel());state.r.remove();
    state.b.classList.remove('is-retiring');retiring.delete(state.b);
  }
  function removeReader(soft=false){
    clearTimeout(closeTimer);closeTimer=0;
    const old=reader, b=source, focusBack=old&&old.contains(document.activeElement);
    if(b){b.setAttribute('aria-expanded','false');if(focusBack){suppressFocus=true;b.focus({preventScroll:true});suppressFocus=false;}}
    reader=null;source=null;phase='idle';neighbors(null);
    if(old){const state=old.__case;if(soft&&!reduced.matches&&old.animate){
      clearTimeout(state.timer);old.inert=true;old.classList.add('is-leaving');
      old.animate([{opacity:1},{opacity:0}],{duration:170,easing:'ease-out',fill:'both'});
      state.timer=setTimeout(()=>destroy(state),180);
    }else destroy(state)}
    retiring.forEach(destroy);retiring.clear();
  }
  function isTurned(r){
    if(!r||r!==reader||phase==='closing'||phase==='navigating')return false;
    if(reduced.matches||r.classList.contains('keyboard-open'))return true;
    try{return new DOMMatrix(getComputedStyle(r.querySelector('.front-cover')).transform).m11<-.97;}catch(e){return false}
  }
  // Reversing the same lift keeps its current transform; CSS reverses the cover from its current angle.
  function moveReader(state,opening){
    const {r,a}=state;clearTimeout(state.timer);++state.run;const run=state.run;
    r.classList.toggle('is-open',opening);r.classList.toggle('is-closing',!opening);
    if(a){a.playbackRate=opening?1:-1;a.play()}
    const remaining=a?Math.max(0,opening?480-(a.currentTime||0):(a.currentTime||0)):0;
    state.timer=setTimeout(()=>{
      if(state.run!==run)return;
      if(opening){if(reader===r){phase='open';watch()}}
      else if(reader===r){removeReader()}else destroy(state);
    },reduced.matches?0:Math.max(remaining,opening?530:540));
  }
  function close(animate=true){
    clearTimeout(closeTimer);closeTimer=0;
    if(!reader||phase==='navigating')return;
    if(!animate||reduced.matches){removeReader();return}
    if(phase==='closing')return;
    phase='closing';moveReader(reader.__case,false);
  }
  function retire(){
    if(!reader)return;
    const state=reader.__case;
    if(reduced.matches){removeReader();return}
    // The departing copy is inert, but its animation continues back to the shelf.
    state.b.setAttribute('aria-expanded','false');state.b.classList.add('is-retiring');
    if(retiring.size>=1)retiring.forEach(destroy);
    retiring.set(state.b,state);state.r.inert=true;state.r.classList.add('is-retiring-reader');
    reader=null;source=null;phase='idle';moveReader(state,false);
  }
  function open(b,keyboard=false,instant=false){
    if(b.hidden||phase==='navigating'||(source===b&&phase!=='closing'))return;
    clearTimeout(closeTimer);closeTimer=0;
    if(source===b&&phase==='closing'){
      phase='opening';moveReader(reader.__case,true);return;
    }
    let state=retiring.get(b);
    const geo=state?null:boxFor(b);resetEntry();
    if(state){retiring.delete(b);state.b.classList.remove('is-retiring');}
    retire();
    if(state){
      reader=state.r;source=b;phase='opening';reader.inert=false;reader.classList.remove('is-retiring-reader');
      b.setAttribute('aria-expanded','true');neighbors(b);moveReader(state,true);return;
    }
    if(geo.w<1)return;
    scrollAtOpen=viewY;source=b;phase='opening';b.setAttribute('aria-expanded','true');
    const r=prepared.get(b)||makeReader(b);prepared.delete(b);
    const tilt=tilts.get(b), lift=tilt?tilt.lift:0;
    r.classList.toggle('keyboard-open',keyboard);
    r.style.setProperty('--reader-w',geo.w+'px');r.style.setProperty('--reader-h',geo.h+'px');r.style.setProperty('--reader-x',geo.x+'px');r.style.setProperty('--reader-y',geo.y+'px');
    const oldCopy=retiring.values().next().value;if(oldCopy)document.body.insertBefore(r,oldCopy.r);else document.body.append(r);reader=r;neighbors(b);setTilt(b,0,0,0);
    const from='translate('+(geo.rect.left-geo.x)+'px,'+(geo.rect.top-geo.y-lift)+'px) scale('+(geo.rect.width/geo.w)+','+(geo.rect.height/geo.h)+')';
    const a=instant||keyboard||reduced.matches?null:motion(r,[{transform:from},{transform:'none'}],480);
    state={r,b,geo,a,timer:0,run:0};r.__case=state;
    if(a){a.pause();a.currentTime=0;}
    // The wheel stays with an overflowing page; the read is deferred until the lift has started.
    requestAnimationFrame(()=>{
      if(!r.isConnected)return;
      r.querySelectorAll('.inside-pages,.cover-back').forEach(e=>e.classList.toggle('has-more',e.scrollHeight>e.clientHeight+1));
    });
    if(instant||keyboard||reduced.matches){r.classList.add('is-open');phase='open';return}
    // Snapshot the closed cover before starting its reversible transition.
    requestAnimationFrame(()=>{if(reader===r&&phase==='opening')moveReader(state,true)});
    if(mouse)lastSourcePoint={x:mouse.x,y:mouse.y};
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
  // One damped frame loop works on the hovered cover and finishes when it is at rest.
  function setTilt(b,x,y,lift){
    if(reduced.matches)return;
    let t=tilts.get(b);
    if(!t){if(!lift)return;t={x:0,y:0,lift:2,tx:0,ty:0,tl:0};tilts.set(b,t)}
    t.tx=x;t.ty=y;t.tl=lift;
    kick();
  }
  function kick(){if(!frame){lastFrame=performance.now();frame=requestAnimationFrame(feelFrame)}}
  function feelFrame(now){
    frame=0;const dt=clamp(now-lastFrame,0,50), ease=1-Math.exp(-dt/45);lastFrame=now;let moving=false;
    tilts.forEach((t,b)=>{
      t.x+=(t.tx-t.x)*ease;t.y+=(t.ty-t.y)*ease;t.lift+=(t.tl-t.lift)*ease;
      const book=b.querySelector('.book');
      const still=Math.abs(t.x-t.tx)+Math.abs(t.y-t.ty)+Math.abs(t.lift-t.tl)<.035;
      if(still){t.x=t.tx;t.y=t.ty;t.lift=t.tl}else moving=true;
      if(still&&!t.tl){book.style.removeProperty('transform');b.querySelector('.book-light').style.opacity=0;b.classList.remove('is-feeling');tilts.delete(b);return}
      b.classList.add('is-feeling');book.style.transform='translate3d(0,'+(-t.lift)+'px,0) perspective(700px) rotateX('+t.y+'deg) rotateY('+t.x+'deg)';
      b.querySelector('.book-light').style.opacity=t.lift/8*.17;
    });
    if(aimed&&aimed!==source&&mouse&&phase!=='navigating'){
      const elapsed=now-aimedAt, stopped=now-mouseTime;
      const r=slot(aimed), central=r&&Math.abs(mouse.x-(r.left+r.width/2))<r.width*.38;
      if(elapsed>=24&&(stopped>=30||(speed<.22&&central)||elapsed>=85&&speed<.48)){
        const b=aimed;aimed=null;open(b);
      }else moving=true;
    }else if(aimed&&aimed===source&&phase==='closing'){open(aimed);aimed=null;}
    if(moving)frame=requestAnimationFrame(feelFrame);
  }
  function clearPointer(){
    aimed=null;pointerTarget=null;tilts.forEach((t,b)=>setTilt(b,0,0,0));
  }
  function updateAim(b){
    if(b!==aimed){if(aimed&&aimed!==source)setTilt(aimed,0,0,0);aimed=b;aimedAt=performance.now()}
    if(!b||b===source&&phase!=='closing')return;
    const r=slot(b);
    if(r&&!reduced.matches){const x=clamp((mouse.x-r.left)/r.width*2-1,-1,1),y=clamp((mouse.y-r.top)/r.height*2-1,-1,1);setTilt(b,x*3.2,-y*3,7)}
    queuePrepare(b);kick();
  }
  books.forEach(b=>{
    b.tabIndex=0;b.setAttribute('role','link');b.setAttribute('aria-label','Read the Tale: '+title(b));b.setAttribute('aria-expanded','false');
    b.querySelectorAll('.cover-back,.inside-pages').forEach(e=>{e.inert=true;e.setAttribute('aria-hidden','true')});
    b.querySelectorAll('a').forEach(a=>a.tabIndex=-1);
    const light=document.createElement('span');light.className='book-light';light.setAttribute('aria-hidden','true');b.querySelector('.book').append(light);
    b.addEventListener('focus',()=>{if(!suppressFocus&&b.matches(':focus-visible'))open(b,true)});
    b.addEventListener('pointerdown',e=>{if(e.target.closest('a'))e.preventDefault()},true);
    b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();open(b);},true);
    b.addEventListener('keydown',e=>{
      if(e.key==='Enter'){e.preventDefault();if(source!==b)open(b,true,true);const link=reader&&reader.querySelector('.btn-view-story');if(link)travel(b,link);}
      if(e.key===' '){e.preventDefault();open(b,true)}
    });
    b.addEventListener('dragstart',e=>e.preventDefault());
  });
  // The final page rectangle and the source slot define a corridor toward the open pages.
  function towardPages(previous,now,rect){
    if(!previous||!rect)return false;
    const dx=now.x-previous.x,dy=now.y-previous.y;if(Math.abs(dx)+Math.abs(dy)<1)return false;
    const cx=clamp(now.x,rect.left,rect.right),cy=clamp(now.y,rect.top,rect.bottom);
    const vx=cx-now.x,vy=cy-now.y, distance=Math.hypot(vx,vy);
    if(distance>105||distance<1)return false;
    return (dx*vx+dy*vy)/(Math.hypot(dx,dy)*distance)>.72;
  }
  function watch(previous){
    if(!fine.matches||!mouse||!reader||phase==='navigating'||reader.classList.contains('keyboard-open'))return;
    const g=reader.__case.geo,r={left:g.x-g.w,right:g.x+g.w,top:g.y,bottom:g.y+g.h},s=slot(source),{x,y}=mouse;
    const over=inside(r,x,y,5)||inside(s,x,y,5);
    if(inside(s,x,y,5))lastSourcePoint={x,y};
    if(over){clearTimeout(closeTimer);closeTimer=0;if(phase==='closing'&&(inside(s,x,y,0)||(pointerTarget&&reader.contains(pointerTarget))))open(source);return}
    if(!closeTimer&&phase!=='closing'){
      const delay=towardPages(previous||lastSourcePoint,mouse,r)?85:58;
      closeTimer=setTimeout(()=>{closeTimer=0;close()},delay);
    }
  }
  document.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse'||!fine.matches)return;
    const now=performance.now(),previous=mouse;
    // the browser also reports a move when the page scrolls under a resting mouse; that opens nothing
    if(previous&&e.clientX===previous.x&&e.clientY===previous.y)return;
    if(previous){const delta=Math.hypot(e.clientX-previous.x,e.clientY-previous.y);speed=delta/Math.max(8,now-mouseTime)}
    mouse={x:e.clientX,y:e.clientY};mouseTime=now;pointerTarget=e.target;
    let b=e.target.closest('.bookcase .book-container');
    if(slotsDirty&&(b||shelf.contains(e.target)))cacheSlots();
    // A visible neighbour keeps its intent when the reader overlaps the last part of its slot.
    if(!b&&aimed&&aimed!==source&&inside(slot(aimed),mouse.x,mouse.y)&&!e.target.closest('a,button'))b=aimed;
    updateAim(b);watch(previous);
    if(!b&&slots.size&&mouse.y>=slotTop-viewY-90&&mouse.y<=slotBottom-viewY+90){
      let near=null,best=90;
      slots.forEach((_,c)=>{if(c===source)return;const r=slot(c),d=Math.hypot(mouse.x-clamp(mouse.x,r.left,r.right),mouse.y-clamp(mouse.y,r.top,r.bottom));if(d<best){best=d;near=c}});
      if(near)queuePrepare(near);
    }
  },{passive:true});
  document.documentElement.addEventListener('pointerleave',e=>{if(e.pointerType!=='mouse')return;clearPointer();if(reader&&!reader.classList.contains('keyboard-open')&&!closeTimer)closeTimer=setTimeout(()=>close(),58)});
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
  document.addEventListener('scroll',()=>{viewX=scrollX;viewY=scrollY;clearPointer();if(reader&&phase!=='navigating'&&!reader.classList.contains('is-closing')&&performance.now()>ignoreScrollUntil&&Math.abs(scrollY-scrollAtOpen)>15)removeReader(true)},{passive:true});
  tabs.forEach(t=>t.addEventListener('click',()=>setFilter(t.dataset.filter)));
  shelf.classList.add('is-ready');arrange(true);
  const resize=()=>{const w=shelf.getBoundingClientRect().width;if(Math.abs(w-lastWidth)>1){lastWidth=w;close(false);arrange()}};
  if('ResizeObserver'in window)new ResizeObserver(resize).observe(shelf);
  addEventListener('resize',()=>{if(reader&&phase!=='navigating')close(false);clearPointer();slotsDirty=true;slots.clear();resize()},{passive:true});
  if('IntersectionObserver'in window)new IntersectionObserver(es=>{shelf.classList.toggle('case-in-view',es[0].isIntersecting)}).observe(shelf);else shelf.classList.add('case-in-view');
  document.addEventListener('visibilitychange',()=>{if(document.hidden){clearPointer();discardPrepared()}shelf.classList.toggle('case-paused',document.hidden);if(reader)reader.classList.toggle('case-paused',document.hidden)});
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
