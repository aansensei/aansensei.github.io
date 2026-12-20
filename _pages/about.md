---
layout: single
title: "About Me"
permalink: /about/
author_profile: true
description: "About Cao Thien An Nguyen, a Data Science & Economics student at UW-Madison blending data analysis, research, and storytelling."
---

<style>
.about-content{background:rgba(6,4,22,.6);backdrop-filter:blur(20px);border:1px solid rgba(201,162,39,.2);border-radius:16px;padding:35px;box-shadow:0 10px 30px rgba(0,0,0,.4),inset 0 1px 0 rgba(201,162,39,.08);color:#f8f4ec;line-height:1.8;font-size:1.05rem;position:relative;}
.about-content::before{content:'';position:absolute;top:0;left:8%;right:8%;height:1px;background:linear-gradient(to right,transparent,#c9a227,transparent);}
.about-cover-img{display:block;width:100%;height:auto;max-height:500px;object-fit:cover;object-position:center 22%;background:rgba(0,0,0,.25);border-radius:12px;margin-bottom:28px;box-shadow:0 10px 25px rgba(0,0,0,.5);border:1px solid rgba(201,162,39,.15);}
body.an-day-mode .about-content{background:rgba(255,255,255,.72);border-color:rgba(0,102,102,.26);box-shadow:0 10px 30px rgba(19,60,90,.18),inset 0 1px 0 rgba(255,255,255,.7);color:#1f2a33;}
body.an-day-mode .about-content::before{background:linear-gradient(to right,transparent,#0f8a8a,transparent);}
body.an-day-mode .about-cover-img{background:rgba(0,102,102,.08);box-shadow:0 10px 25px rgba(19,60,90,.25);border-color:rgba(0,102,102,.2);}
body.an-day-mode .about-content h2{color:#006666!important;-webkit-text-fill-color:#006666!important;text-shadow:none!important;border-bottom-color:rgba(0,102,102,.25);}
body.an-day-mode .about-content strong{color:#006666!important;}
body.an-day-mode .artist-card{background:rgba(0,128,128,.07);border-color:rgba(0,102,102,.18);}
body.an-day-mode .artist-card:hover{background:rgba(29,185,84,.12);}
body.an-day-mode .artist-name{color:#1f2a33!important;}
body.an-day-mode .artist-img{border-color:rgba(0,102,102,.35);}
.about-content h2{color:#f0c84a!important;font-family:'Cinzel Decorative',serif!important;margin-top:30px;border-bottom:1px solid rgba(201,162,39,.2);padding-bottom:10px;text-shadow:0 0 16px rgba(201,162,39,.35)!important;}
.about-content strong{color:#f0c84a!important;}
.highlight-quote{font-family:'Cormorant Garamond',serif;font-size:1.3rem;color:#c94f7c;text-align:center;margin:28px 0;font-style:italic;}
.spotify-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:18px;margin-top:22px;}
.artist-card{display:flex;flex-direction:column;align-items:center;background:rgba(0,0,0,.4);border:1px solid rgba(255,255,255,.05);border-radius:14px;padding:18px;text-align:center;transition:all .3s ease;}
.artist-card .btn-spotify{margin-top:auto!important;}
.artist-card:hover{transform:translateY(-5px);background:rgba(29,185,84,.1);border-color:#1DB954;box-shadow:0 10px 20px rgba(29,185,84,.2);}
.artist-img{width:100px;height:100px;border-radius:50%;object-fit:cover;margin-bottom:12px;border:3px solid #282828;transition:border-color .3s;}
.artist-card:hover .artist-img{border-color:#1DB954;}
.artist-name{color:#fff!important;font-weight:bold;font-size:1.05rem;margin-bottom:12px;}
.btn-spotify{display:inline-flex;align-items:center;justify-content:center;gap:7px;background-color:#1DB954;color:#fff!important;text-decoration:none!important;padding:7px 18px;border-radius:28px;font-size:.82rem;font-weight:bold;transition:background-color .3s,transform .2s;}
.btn-spotify:hover{background-color:#1ed760;transform:scale(1.05);}
:root{--song-glow:rgba(138,43,226,.5);--song-glow2:rgba(0,212,255,.5);}
.fav-song-wrapper{position:relative;margin:28px 0;container-type:inline-size;}
.pixel-tag{font-family:'Press Start 2P',monospace;font-size:.45rem;background:#06041a;color:#00d4ff;padding:7px 11px;position:absolute;top:-18px;left:18px;z-index:20;display:inline-flex;align-items:center;gap:7px;box-shadow:0 -2px 0 #00d4ff,0 2px 0 #00d4ff,-2px 0 0 #00d4ff,2px 0 0 #00d4ff;text-transform:uppercase;text-shadow:0 0 5px rgba(0,212,255,.5);white-space:nowrap;}
.pixel-tag::after{content:'';position:absolute;bottom:-4px;left:14px;width:4px;height:4px;background:#06041a;box-shadow:-2px 0 0 #00d4ff,2px 0 0 #00d4ff,0 2px 0 #00d4ff;}
.song-card{background:rgba(15,23,42,.75);backdrop-filter:blur(12px);border:1px solid rgba(255,255,255,.1);border-radius:20px;padding:20px;box-shadow:0 10px 30px -10px rgba(0,0,0,.6),0 0 20px var(--song-glow),inset 0 0 10px rgba(255,255,255,.04);transition:box-shadow .4s,transform .4s;cursor:pointer;position:relative;overflow:visible;}
.song-card:hover{box-shadow:0 15px 35px -5px rgba(0,0,0,.7),0 0 30px var(--song-glow2),inset 0 0 15px rgba(255,255,255,.07);transform:translateY(-2px);}
.vinyl-container{position:relative;width:76px;height:76px;flex-shrink:0;border-radius:50%;display:flex;align-items:center;justify-content:center;background-image:repeating-radial-gradient(#111,#111 4px,#222 5px,#222 6px);box-shadow:0 0 10px rgba(0,0,0,.8),inset 0 0 5px #333;}
.vinyl-container::before{content:'';position:absolute;inset:0;border-radius:50%;background:linear-gradient(135deg,rgba(255,255,255,.35) 0%,transparent 40%,transparent 60%,rgba(255,255,255,.08) 100%);pointer-events:none;z-index:10;}
.vinyl-cover{width:32px;height:32px;border-radius:50%;background-color:#1e293b;background-image:url('/assets/images/favorite-song-108.png');background-size:cover;background-position:center;border:2px solid #000;position:relative;}
.vinyl-cover::after{content:'';position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:8px;height:8px;background:#111;border-radius:50%;}
.vinyl-glow{position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle,rgba(0,212,255,.2),rgba(138,43,226,.1));filter:blur(8px);z-index:-1;animation:song-pulse 2s ease-in-out infinite;}
@keyframes song-pulse{0%,100%{opacity:.6}50%{opacity:1}}
@keyframes vinyl-spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
.song-card.playing .vinyl-container{animation:vinyl-spin 4s linear infinite;}
.song-progress-bar{height:4px;background:rgba(255,255,255,.1);border-radius:4px;overflow:hidden;}
.song-progress-fill{height:100%;width:38%;background:linear-gradient(90deg,#00d4ff,#8a2be2);border-radius:4px;box-shadow:0 0 8px #00d4ff;}
.song-expand-icon{transition:transform .4s ease;color:rgba(255,255,255,.5);}
.song-card.expanded .song-expand-icon{transform:rotate(180deg);}
.song-expandable{display:grid;grid-template-rows:0fr;transition:grid-template-rows .5s ease-in-out;}
.song-card.expanded .song-expandable{grid-template-rows:1fr;}
.song-expandable-inner{overflow:hidden;opacity:0;transition:opacity .4s ease-in-out;}
.song-card.expanded .song-expandable-inner{opacity:1;transition-delay:.2s;}
.song-divider{height:1px;background:linear-gradient(to right,transparent,rgba(0,212,255,.4),transparent);margin:16px 0;}
.song-why-box{background:rgba(0,0,0,.25);border-radius:14px;padding:16px;border:1px solid rgba(255,255,255,.06);position:relative;}
.song-btn-row{display:flex;gap:10px;flex-wrap:wrap;}
.song-btn{display:flex;align-items:center;justify-content:center;gap:8px;padding:10px 16px;border-radius:12px;font-weight:700;font-size:.85rem;text-decoration:none!important;transition:all .3s;position:relative;overflow:hidden;flex:1;min-width:130px;}
.song-btn::before{content:'';position:absolute;inset:0;background:linear-gradient(45deg,transparent,rgba(255,255,255,.18),transparent);transform:translateX(-100%);transition:.5s;}
.song-btn:hover::before{transform:translateX(100%);}
.song-btn-spotify{background:rgba(29,185,84,.15);border:1px solid rgba(29,185,84,.45);color:#fff!important;box-shadow:0 0 14px rgba(29,185,84,.25);}
.song-btn-spotify:hover{background:rgba(29,185,84,.35)!important;}
.song-btn-youtube{background:rgba(255,0,0,.15);border:1px solid rgba(255,0,0,.45);color:#fff!important;box-shadow:0 0 14px rgba(255,0,0,.25);}
.song-btn-youtube:hover{background:rgba(255,0,0,.35)!important;}
.music-note{position:absolute;pointer-events:none;animation:noteFloat 2s ease-out forwards;z-index:100;font-style:normal;}
@keyframes noteFloat{0%{transform:translateY(0) scale(.5) rotate(0deg);opacity:0}20%{opacity:1;transform:translateY(-20px) scale(1.2) rotate(15deg)}100%{transform:translateY(-90px) scale(1) rotate(-15deg);opacity:0}}
@media(max-width:520px){
  .song-btn{min-width:0;font-size:.82rem;padding:10px 12px;white-space:normal;text-align:center;}
  .song-btn-row{flex-direction:column;gap:8px;margin-top:12px;}
  .song-btn-row .song-btn{flex:none;width:100%;box-sizing:border-box;}
  .vinyl-container{width:62px!important;height:62px!important;}
  .vinyl-cover{width:26px;height:26px;}
  .vinyl-wrap{width:62px!important;height:62px!important;}
  .vinyl-wrap svg{display:none;}
  .vinyl-wrap img{width:28px!important;height:28px!important;border-radius:4px;border:1.5px solid rgba(255,255,255,0.15);}
}
/* The card follows its own width: under 340px the controls take a full row, under 210px the vinyl and title shrink, under 175px the chevron and play button shrink. */
@container (max-width:340px){
  .song-card{padding:16px 14px;}
  .song-head{display:grid!important;grid-template-columns:auto minmax(0,1fr) auto;column-gap:12px!important;row-gap:0!important;align-items:center;}
  .song-info{display:contents!important;}
  .song-head .vinyl-wrap{grid-column:1;grid-row:1/3;}
  .song-title-row,.song-title-row span,.song-artist{line-height:1.25!important;}
  .song-title-row{grid-column:2;grid-row:1;align-self:end;margin-bottom:0!important;min-width:0;}
  .song-artist{grid-column:2;grid-row:2;align-self:start;margin:0!important;}
  .song-head .song-expand-icon{grid-column:3;grid-row:1/3;}
  .song-controls{grid-column:1/-1;grid-row:3;gap:8px!important;margin-top:14px;}
  .song-time{font-size:.68rem!important;}
}
@container (max-width:210px){
  .vinyl-container,.vinyl-wrap{width:46px!important;height:46px!important;}
  .vinyl-wrap img{width:22px!important;height:22px!important;}
  .song-head{column-gap:9px!important;}
  .song-head .song-expand-icon{grid-row:1;}
  .song-title-row .fa-star{display:none;}
  .song-title-row span{font-size:.92rem!important;}
  .song-time{font-size:.62rem!important;}
  #song-play-btn{width:26px!important;height:26px!important;}
}
@container (max-width:175px){
  .song-head{column-gap:8px!important;}
  .song-head .song-expand-icon{font-size:.8rem!important;}
  .song-title-row span{font-size:.85rem!important;}
  #song-play-btn{width:24px!important;height:24px!important;}
  .song-controls{gap:6px!important;}
}
/* story photos sit beside the text on wide columns and stack on phones */
.about-content h2{clear:both;}
/* The doorway to the Boundary Lab: a small card whose line bends into a ring around the points */
.about-content .lab-door-wrap{display:flex;margin:6px 0 22px;}
body .about-content a.lab-door{--door-a:#f0c84a;--door-b:#a9c1ea;--door-face:rgba(8,6,28,.72);--door-ink:rgba(255,248,235,.94);position:relative;overflow:hidden;display:flex;align-items:center;gap:18px;width:100%;box-sizing:border-box;padding:14px 18px 14px 14px;border:1px solid var(--gbord)!important;border-radius:12px;background:var(--door-face);color:var(--door-ink)!important;text-decoration:none!important;box-shadow:0 18px 36px -28px rgba(0,0,20,.7);transition:transform .35s cubic-bezier(.22,1,.36,1),border-color .25s ease,box-shadow .35s ease!important;}
body.an-day-mode .about-content a.lab-door{--door-a:#0a7490;--door-b:#b8860b;--door-face:rgba(255,255,255,.8);--door-ink:#1f2a33;box-shadow:0 18px 36px -30px rgba(10,48,66,.45);}
body .about-content a.lab-door:hover,body .about-content a.lab-door:focus-visible{transform:translateY(-3px);border-color:var(--door-a)!important;box-shadow:0 22px 40px -24px var(--door-a);}
.lab-door::after{content:'';position:absolute;top:0;bottom:0;left:-40%;width:30%;transform:skewX(-20deg);background:linear-gradient(90deg,transparent,var(--door-a),transparent);opacity:.16;animation:lab-door-sweep 6s ease-in-out infinite;pointer-events:none;}
@keyframes lab-door-sweep{0%,55%{left:-40%;}80%,100%{left:130%;}}
.about-content .lab-door svg{flex-shrink:0;}
.lab-door-scene{width:84px;height:84px;}
.lab-door-a{fill:var(--door-a);}
.lab-door-b{fill:var(--door-b);}
.lab-door-line{fill:none;stroke:var(--door-a);stroke-width:2.2;stroke-linecap:round;}
.lab-door-still{display:none;}
.lab-door-a,.lab-door-b{transform-origin:48px 48px;transition:transform .6s cubic-bezier(.22,1,.36,1);}
.lab-door:hover .lab-door-a{transform:scale(1.14) rotate(14deg);}
.lab-door:hover .lab-door-b{transform:rotate(36deg);}
.lab-door-text{display:flex;flex-direction:column;gap:4px;flex:1;min-width:0;text-align:left;}
body .about-content .lab-door-kicker{font-family:'Cinzel',serif;font-size:12px;letter-spacing:.18em;text-transform:uppercase;color:var(--door-a);}
body .about-content .lab-door-title{font-family:'Cormorant Garamond',serif;font-size:19px;line-height:1.3;color:var(--door-ink);}
.lab-door-arrow{width:22px;height:22px;fill:none;stroke:var(--door-a);stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;transition:transform .35s cubic-bezier(.22,1,.36,1);}
.lab-door:hover .lab-door-arrow{transform:translateX(6px);}
@media (max-width:420px){body .about-content a.lab-door{gap:12px;padding:12px;}.lab-door-scene{width:64px;height:64px;}.lab-door-arrow{display:none;}body .about-content .lab-door-title{font-size:17px;}}
@media (prefers-reduced-motion:reduce){.lab-door::after{display:none;}.lab-door-live{display:none;}.lab-door-still{display:inline;}}
.about-content figure.about-photo{display:block;float:right;width:min(300px,44%);margin:8px 0 16px 24px;}
.about-content figure.about-photo img{display:block;width:100%;height:auto;margin:0;border-radius:12px;border:1px solid rgba(201,162,39,.25);box-shadow:0 10px 25px rgba(0,0,0,.4);}
.about-content figure.about-photo figcaption{width:100%;margin-top:8px;text-align:center;font-family:'Cormorant Garamond',serif;font-style:italic;font-size:.95rem;line-height:1.4;opacity:.8;}
body.an-day-mode .about-content figure.about-photo img{border-color:rgba(0,102,102,.22);box-shadow:0 10px 25px rgba(19,60,90,.22);}
.about-content figure.about-photo.about-photo-wide{float:none;width:min(520px,100%);margin:22px auto 18px;}.catchphrases{display:flex;flex-wrap:wrap;justify-content:center;gap:12px;margin:18px 0 8px;}
.catchphrases span{font-family:'Cormorant Garamond',serif;font-style:italic;font-weight:700;font-size:1.15rem;line-height:1.35;padding:10px 18px;border-radius:18px 18px 18px 4px;border:1px solid rgba(201,162,39,.35);background:rgba(201,162,39,.1);}
.catchphrases span:nth-child(2){border-radius:18px 18px 4px 18px;}
body.an-day-mode .catchphrases span{border-color:rgba(0,102,102,.3);background:rgba(0,128,128,.08);}
/* phones keep the same outer margins as the other pages and drop the inner card so the text stays wide */
@media(max-width:640px){
  #main .about-content{padding:0!important;background:none!important;border:0!important;box-shadow:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;}
  .about-content ul{padding-left:20px;}
  .about-content figure.about-photo{float:none;width:100%;margin:18px 0;}
  .spotify-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;}
  .artist-card{padding:14px 8px;}
  .spotify-grid .artist-card:last-child:nth-child(odd){grid-column:1/-1;justify-self:center;width:calc(50% - 6px);}
  .artist-img{width:76px;height:76px;}
  .artist-name{font-size:.95rem;line-height:1.3;}
  .song-why-box h4{padding-right:36px;}
}
@media(prefers-reduced-motion:reduce){.song-card.playing .vinyl-container,.vinyl-glow,.song-title-row .fa-star{animation:none!important;}}
/* contents: a sticky card under the author card on wide screens, below 1025px a collapsible row at the top of the page */
#main{position:relative;}
.about-toc-top{clear:both;padding-top:12px;}
.about-toc-rail{position:absolute;bottom:20px;}
.about-toc-rail .about-toc{position:sticky;top:104px;margin:0;padding:20px 18px;max-height:calc(100vh - 124px);overflow-y:auto;border-radius:14px;background:rgba(6,4,22,.6);border:1px solid rgba(201,162,39,.2);backdrop-filter:blur(20px);box-shadow:0 10px 30px rgba(0,0,0,.35);}
body.an-day-mode .about-toc-rail .about-toc{background:rgba(255,255,255,.72);border-color:rgba(0,102,102,.26);box-shadow:0 10px 30px rgba(19,60,90,.18);}
</style>

<div class="about-content">

  <div class="about-toc" id="aboutToc">
    <ul class="toc-list">
      <li><a href="#about-hello">Xin chào</a></li>
      <li><a href="#saigon">Growing Up in Saigon</a></li>
      <li><a href="#madison">Landing in Madison</a></li>
      <li><a href="#lessons">Lessons Along the Way</a></li>
      <li><a href="#lab">Boundary Lab</a></li>
      <li><a href="#music">In D Minor, 3/4</a></li>
      <li><a href="#beyond">Life Beyond the Screen</a></li>
      <li><a href="#vibes">Vibes &amp; Playlists</a></li>
    </ul>
  </div>

  <img src="/assets/images/about-cover.jpg" alt="An Nguyen" class="about-cover-img reveal-item" width="2560" height="1984">

  <p id="about-hello">Xin chào mọi người! I am Ân (uh-n). My journey started in the vibrant streets of Ho Chi Minh City, Vietnam, and has led me all the way to Madison.</p>

  <p>If I had to describe myself in three words, they would be: <strong>Curious, Analytical, and Driven</strong>. I am endlessly curious about how the world works, I love breaking down complex problems into solvable pieces, and I am driven to keep pushing forward even when my code throws a dozen errors.</p>

  <p>I also come with two catchphrases. You will hear both, often within the same hour:</p>

  <div class="catchphrases">
    <span>"Imma lock in rn."</span>
    <span>"Where should we go eating?"</span>
  </div>

  <h2 id="saigon">Growing Up in Saigon</h2>

  <p>I spent twelve school years at The Asian International School in Saigon, where I also picked up an essential life skill: crossing the street. Motorbikes roar in from every direction, nobody really stops, and you walk through them anyway. It is a live action Crossy Road, except you only get one life. The trick is to keep a steady pace, not panic, and let the river of bikes flow around you.</p>

  <p>And if you ask what I miss the most, the answer is definitely <strong>mì xào giòn</strong>: a nest of crispy fried noodles under a saucy stir fry, crunchy on the first bite and perfectly soft by the last.</p>

  <p>When those twelve years ended, my school uniform turned into a guest book. Classmates and teachers filled it with signatures, wishes, and a few things that are easier to say in marker.</p>

  <figure class="about-photo about-photo-wide">
    <img src="/assets/images/about-signed-shirt.jpg" alt="A white Asian International School uniform shirt covered in handwritten messages and signatures" width="1000" height="929" loading="lazy" decoding="async">
    <figcaption>Twelve years, written by hand.</figcaption>
  </figure>

  <p>Every line on it leads back to a memory: the jokes that got us in trouble, the advice from teachers that I only understood much later, and the long conversations with friends about who we wanted to become. None of them felt important while they were happening. Looking back, they are exactly what shaped me.</p>

  <p>We are scattered now, across different cities and time zones, and the ink will fade someday. What those people gave me will not. Whenever I doubt myself, I remember that a whole shirt of people once believed I would be fine.</p>

  <div class="highlight-quote">"I am a little bit of everyone who wrote on this shirt."</div>

  <h2 id="madison">Landing in Madison</h2>

  <figure class="about-photo">
    <img src="/assets/images/about-snow.jpg" alt="An taking a selfie in the snow in front of Science Hall" width="960" height="1280" loading="lazy" decoding="async">
    <figcaption>Science Hall, on a perfectly normal Madison day.</figcaption>
  </figure>

  <p>Then I moved to Madison, and the city introduced itself very directly. A short list of my culture shocks:</p>

  <ul>
    <li>It is cold. Not "grab a hoodie" cold. Cold cold.</li>
    <li>The wind does not just blow. It can knock you right down onto the street.</li>
    <li>My laptop's <strong>Network Interface Card</strong> (CS 544 Networking Anki flashcard) gave up and took the Wi-Fi with it.</li>
    <li>A 20 minute walk is just a normal walk.</li>
  </ul>

  <p>These days I can walk past Science Hall in a snowstorm with my headphones on and call it a regular day.</p>

  <h2 id="lessons">Lessons Along the Way</h2>

  <p>Living an ocean away from home turns every small problem into <em>my</em> problem. Case study: my glasses broke right before a final. Absolute, full scale panic. When the glasses snap, the Wi-Fi dies, or the weather turns, there is nobody to quietly hand it to, so I troubleshoot, ask for help when I need it, and keep going. Somewhere in there I grew up a little: more patient when things break, more honest about what I do not know yet, and much quicker to celebrate small wins.</p>

  <div class="highlight-quote">"Where data whispers untold stories"</div>

  <figure class="about-photo">
    <img src="/assets/images/about-business.jpg" alt="An in a black suit with one hand on the glasses frame" width="960" height="1200" loading="lazy" decoding="async">
    <figcaption>This picture looks good by the way.<br>Source: Trust me bro</figcaption>
  </figure>

  <p>To me, this phrase is the absolute core of how I see the world. I truly believe that behind every massive spreadsheet or raw dataset, there are real human experiences and hidden economic trends waiting to be discovered. Data does not just hand you the answers. It whispers them. You have to be patient, clean the noise, and listen closely with the right tools to uncover the truth.</p>

  <p>The moment I realized my true passion was when I started blending my Economics coursework with Data Science. Watching theoretical concepts like market structures or supply and demand come to life through Python visualizations was a game changer for me. I saw firsthand that numbers are not just cold statistics. They are powerful tools for telling compelling stories about human behavior and the economy.</p>

  <p>My biggest dream is to master the intersection of Data and Economics to solve real-world problems. I want to build models and dashboards that make complex economic shifts easy to understand for everyone, creating insights that can drive positive, impactful changes globally and back home in Vietnam.</p>

  <div class="lab-door-wrap" id="lab" data-toc-hold>
    <a class="lab-door" href="/lab/boundary/" draggable="false">
      <svg class="lab-door-scene" viewBox="0 0 96 96" aria-hidden="true">
        <g class="lab-door-b"><circle cx="48" cy="9" r="3"/><circle cx="71" cy="17" r="3"/><circle cx="86" cy="37" r="3"/><circle cx="85" cy="61" r="3"/><circle cx="70" cy="79" r="3"/><circle cx="47" cy="87" r="3"/><circle cx="24" cy="79" r="3"/><circle cx="10" cy="60" r="3"/><circle cx="11" cy="36" r="3"/><circle cx="25" cy="17" r="3"/></g>
        <g class="lab-door-a"><path d="M48 36 l4 4 l-4 4 l-4 -4 Z"/><path d="M39 43 l4 4 l-4 4 l-4 -4 Z"/><path d="M57 42 l4 4 l-4 4 l-4 -4 Z"/><path d="M45 52 l4 4 l-4 4 l-4 -4 Z"/><path d="M55 53 l4 4 l-4 4 l-4 -4 Z"/><path d="M48 45 l4 4 l-4 4 l-4 -4 Z"/></g>
        <path class="lab-door-line lab-door-live" d="M4 62C18 59 32 55 48 50C64 45 78 41 92 38C78 41 64 45 48 50C32 55 18 59 4 62"><animate attributeName="d" dur="6s" repeatCount="indefinite" calcMode="spline" keyTimes="0;.18;.45;.78;1" keySplines=".6 0 .2 1;.6 0 .2 1;.6 0 .2 1;.6 0 .2 1" values="M4 62C18 59 32 55 48 50C64 45 78 41 92 38C78 41 64 45 48 50C32 55 18 59 4 62;M4 62C18 59 32 55 48 50C64 45 78 41 92 38C78 41 64 45 48 50C32 55 18 59 4 62;M23 48C23 34 34 23 48 23C62 23 73 34 73 48C73 62 62 73 48 73C34 73 23 62 23 48;M23 48C23 34 34 23 48 23C62 23 73 34 73 48C73 62 62 73 48 73C34 73 23 62 23 48;M4 62C18 59 32 55 48 50C64 45 78 41 92 38C78 41 64 45 48 50C32 55 18 59 4 62"/></path>
        <path class="lab-door-line lab-door-still" d="M23 48C23 34 34 23 48 23C62 23 73 34 73 48C73 62 62 73 48 73C34 73 23 62 23 48"/>
      </svg>
      <span class="lab-door-text"><span class="lab-door-kicker">Boundary Lab</span><span class="lab-door-title">Draw a few points and watch three models listen</span></span>
      <svg class="lab-door-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>
    </a>
  </div>

  <h2 id="music">In D Minor, 3/4</h2>

  <figure class="about-photo">
    <img src="/assets/images/about-violin.jpg" alt="An playing the violin on stage" width="960" height="1076" loading="lazy" decoding="async">
    <figcaption>On stage at I "See" Your Voice.</figcaption>
  </figure>

  <p>The violin and I have a complicated history. I learned it, got discouraged, and took what I generously call "a break". Then I watched Ray Chen and TwoSet Violin make it look ridiculously fun, and the regret crept in, <em>pianissimo</em> at first and then very much <em>fortissimo</em>. I can still hear "practice 40 hours a day" in my head.</p>

  <p>It took kinda some time for my violin to go from sounding like a car engine starting up to something like a song straight from the heart. Music is the language of the heart, after all.</p>

  <p>The piano came with less drama. One day I simply wanted to brush up on music theory and try composing, and the piano is a friendly place to do both.</p>

  <p>Fun fact: my favorite key is <strong>D minor</strong> because it sounds so tender to me, and my favorite time signature is <strong>3/4</strong>. Put them together and you get a slightly wistful waltz. So does that make me waltz savvy? Probably.</p>

  <p>By my own review, my taste in music is very strange. What reliably wins me over is a good <strong>bass line</strong> and a melody worth keeping. On the classical side, my picks are:</p>

  <ul>
    <li><strong>Sibelius</strong>, Violin Concerto in D minor, Op. 47. The one I heard Ray Chen play.</li>
    <li><strong>Bach</strong>, Double Violin Concerto in D minor, BWV 1043, first movement. Yes, the one from the Suzuki violin books. Aaaaaaa.</li>
  </ul>

  <p>Both in D minor. I swear I did not plan that.</p>

  <h2 id="beyond">Life Beyond the Screen</h2>

  <!-- Favorite Song Card -->
  <div class="fav-song-wrapper">
    <div class="pixel-tag">My Favorite Song <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 11 11" fill="#ff77ff" style="shape-rendering:crispEdges;flex-shrink:0;"><rect x="2" y="2" width="2" height="1"/><rect x="7" y="2" width="2" height="1"/><rect x="1" y="3" width="4" height="1"/><rect x="6" y="3" width="4" height="1"/><rect x="1" y="4" width="9" height="1"/><rect x="1" y="5" width="9" height="1"/><rect x="2" y="6" width="7" height="1"/><rect x="3" y="7" width="5" height="1"/><rect x="4" y="8" width="3" height="1"/><rect x="5" y="9" width="1" height="1"/></svg></div>
    <div id="song-card" class="song-card playing">
      <!-- Header row -->
      <div class="song-head" style="display:flex;align-items:center;gap:16px;position:relative;z-index:1;">
        <!-- Vinyl -->
        <div class="vinyl-wrap" style="position:relative;flex-shrink:0;width:76px;height:76px;">
          <div class="vinyl-container"><div style="width:10px;height:10px;border-radius:50%;background:#111;border:1px solid #333;position:relative;z-index:1;"></div></div>
          <img src="/assets/images/favorite-song-108.png" alt="SToRY" width="36" height="36" loading="lazy" decoding="async" style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:36px;height:36px;object-fit:cover;z-index:15;pointer-events:none;">
          <svg style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);z-index:20;pointer-events:none;opacity:.9;filter:drop-shadow(0 0 3px #00d4ff);width:40px;height:40px;shape-rendering:crispEdges;" viewBox="0 0 38 38" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="38" height="38" stroke="#00d4ff" stroke-width="1" stroke-dasharray="2 2"/><rect x="0" y="0" width="3" height="3" fill="#ff77ff"/><rect x="35" y="0" width="3" height="3" fill="#ff77ff"/><rect x="0" y="35" width="3" height="3" fill="#ff77ff"/><rect x="35" y="35" width="3" height="3" fill="#ff77ff"/></svg>
          <div class="vinyl-glow"></div>
        </div>
        <!-- Info + progress -->
        <div class="song-info" style="flex:1;min-width:0;">
          <div class="song-title-row" style="display:flex;align-items:center;gap:6px;margin-bottom:2px;">
            <span style="color:#fff;font-weight:800;font-size:1.05rem;letter-spacing:.02em;">SToRY</span>
            <i class="fa-solid fa-star" style="color:#fde047;font-size:.7rem;animation:bounce 2s infinite;"></i>
          </div>
          <p class="song-artist" style="color:#67e8f9;font-size:.8rem;font-weight:700;opacity:.85;margin:0 0 10px;">Leo/need</p>
          <div class="song-controls" style="display:flex;align-items:center;gap:10px;">
            <button id="song-play-btn" type="button" aria-label="Play favorite song" style="width:30px;height:30px;border-radius:50%;background:rgba(255,255,255,.1);border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;color:#fff;transition:background .2s;flex-shrink:0;" onmouseover="this.style.background='rgba(255,255,255,.2)'" onmouseout="this.style.background='rgba(255,255,255,.1)'">
              <i id="song-play-icon" class="fa-solid fa-pause" style="font-size:.75rem;"></i>
            </button>
            <div class="song-progress-bar" style="flex:1;"><div class="song-progress-fill"></div></div>
            <span class="song-time" style="color:#9ca3af;font-size:.72rem;font-family:monospace;white-space:nowrap;">1:18 / 3:36</span>
          </div>
        </div>
        <!-- Expand arrow -->
        <i class="fa-solid fa-chevron-down song-expand-icon" style="font-size:1rem;flex-shrink:0;"></i>
      </div>
      <!-- Expandable body -->
      <div class="song-expandable">
        <div class="song-expandable-inner">
          <div class="song-divider"></div>
          <div class="song-why-box">
            <i class="fa-solid fa-quote-left" style="position:absolute;top:14px;right:16px;left:auto;color:rgba(0,212,255,.15);font-size:1.8rem;"></i>
            <h4 style="color:#67e8f9;font-weight:700;margin:0 0 10px;display:flex;align-items:center;gap:6px;font-size:.92rem;position:relative;z-index:1;"><i class="fa-solid fa-heart" style="color:#f472b6;"></i> Why I love this song?</h4>
            <p style="font-size:.85rem;color:#cbd5e1;line-height:1.75;margin:0;padding-left:20px;position:relative;z-index:1;">
              My favorite song is SToRY by DECO*27 and kemu from the Project SEKAI movie. It is a commissioned song for Leo/need, a band of childhood friends who found their way back to each other through music. I really love this song because it feels like a warm hug whenever I feel stressed about school.<br><br>
              There is a beautiful part in the lyrics that goes:<br>
              <span style="color:#a5f3fc;font-weight:700;font-style:italic;">"思い通りにいかない なんでは そのままで大丈夫だよ"</span><br>
              which means it is completely fine if things do not go the way we want.<br><br>
              That line always reminds me that I do not have to be perfect and it is okay to struggle sometimes. Listening to this song gives me so much comfort and courage to just keep growing at my own pace. ✨🎶
            </p>
          </div>
          <div class="song-btn-row">
            <a href="https://open.spotify.com/track/1KqITEnkHQw9MsQ0ObRESq?si=78d8273351594c01" target="_blank" class="song-btn song-btn-spotify"><i class="fa-brands fa-spotify" style="font-size:1.1rem;"></i> Listen on Spotify</a>
            <a href="https://youtu.be/9fnQklaziX4?si=pzvwqiunD33vpNzv" target="_blank" class="song-btn song-btn-youtube"><i class="fa-brands fa-youtube" style="font-size:1.1rem;"></i> Watch on YouTube</a>
          </div>
        </div>
      </div>
    </div>
  </div>

  <p>When I need to step away from my laptop and find some balance in Madison, I have a few favorite ways to recharge. I absolutely love playing rhythm games like <strong>Project SEKAI</strong>, which never fails to give me a burst of energy and keep my reflexes sharp. I also spend time learning Japanese by breaking down the lyrics of my favorite songs.</p>
  <p>Sometimes, the smallest things make me smile the most. It could be catching a fresh aquatic fragrance that reminds me of a gentle sea breeze, the peaceful feeling of walking around campus, or simply the immense satisfaction of finally getting my code to run flawlessly.</p>

  <h2 id="vibes">Vibes &amp; Playlists</h2>
  <p>Some of my absolute favorite artists that I think everyone should listen to:</p>

  <div class="spotify-grid">
    <div class="artist-card reveal-item">
      <img src="/assets/images/artist-leoneed.jpg" alt="Leo/need" class="artist-img" width="100" height="100" loading="lazy" decoding="async">
      <div class="artist-name">Leo/need</div>
      <a href="https://open.spotify.com/artist/7CXyP7IN0L3ySUeIQ6Ymu1" target="_blank" class="btn-spotify"><i class="fab fa-spotify"></i> Spotify</a>
    </div>
    <div class="artist-card reveal-item">
      <img src="/assets/images/artist-yoasobi.jpg" alt="YOASOBI" class="artist-img" width="100" height="100" loading="lazy" decoding="async">
      <div class="artist-name">YOASOBI</div>
      <a href="https://open.spotify.com/artist/64tJ2EAv1R6UaZqc4iOCyj" target="_blank" class="btn-spotify"><i class="fab fa-spotify"></i> Spotify</a>
    </div>
    <div class="artist-card reveal-item">
      <img src="/assets/images/artist-myuk.jpg" alt="Myuk" class="artist-img" width="100" height="100" loading="lazy" decoding="async">
      <div class="artist-name">Myuk</div>
      <a href="https://open.spotify.com/artist/7oVNI7cJUA5f1Qvu8vQlq9" target="_blank" class="btn-spotify"><i class="fab fa-spotify"></i> Spotify</a>
    </div>
    <div class="artist-card reveal-item">
      <img src="/assets/images/artist-nightcord.jpg" alt="Nightcord at 25:00" class="artist-img" width="100" height="100" loading="lazy" decoding="async">
      <div class="artist-name">Nightcord at 25:00</div>
      <a href="https://open.spotify.com/artist/1VMXuPyhNldYomz8ojLKP7" target="_blank" class="btn-spotify"><i class="fab fa-spotify"></i> Spotify</a>
    </div>
    <div class="artist-card reveal-item">
      <img src="/assets/images/artist-yorushika.jpg" alt="Yorushika" class="artist-img" width="100" height="100" loading="lazy" decoding="async">
      <div class="artist-name">Yorushika</div>
      <a href="https://open.spotify.com/artist/4UK2Lzi6fBfUi9rpDt6cik" target="_blank" class="btn-spotify"><i class="fab fa-spotify"></i> Spotify</a>
    </div>
    <div class="artist-card reveal-item">
      <img src="/assets/images/artist-zutomayo.jpg" alt="Zutomayo" class="artist-img" width="100" height="100" loading="lazy" decoding="async">
      <div class="artist-name">Zutomayo</div>
      <a href="https://open.spotify.com/artist/38WbKH6oKAZskBhqDFA8Uj" target="_blank" class="btn-spotify"><i class="fab fa-spotify"></i> Spotify</a>
    </div>
    <div class="artist-card reveal-item">
      <img src="/assets/images/artist-mrsgreenapple.jpg" alt="Mrs. GREEN APPLE" class="artist-img" width="100" height="100" loading="lazy" decoding="async">
      <div class="artist-name">Mrs. GREEN APPLE</div>
      <a href="https://open.spotify.com/artist/4QvgGvpgzgyUOo8Yp8LDm9" target="_blank" class="btn-spotify"><i class="fab fa-spotify"></i> Spotify</a>
    </div>
    <div class="artist-card reveal-item">
      <img src="/assets/images/artist-kenshi.jpg" alt="Kenshi Yonezu" class="artist-img" width="100" height="100" loading="lazy" decoding="async">
      <div class="artist-name">Kenshi Yonezu</div>
      <a href="https://open.spotify.com/artist/1snhtMLeb2DYoMOcVbb8iB" target="_blank" class="btn-spotify"><i class="fab fa-spotify"></i> Spotify</a>
    </div>
    <div class="artist-card reveal-item">
      <img src="/assets/images/artist-tsukuyomi.jpg" alt="Tsukuyomi" class="artist-img" width="100" height="100" loading="lazy" decoding="async">
      <div class="artist-name">Tsukuyomi</div>
      <a href="https://open.spotify.com/artist/2mcj8ajoE1eFlNkAihw5Cg" target="_blank" class="btn-spotify"><i class="fab fa-spotify"></i> Spotify</a>
    </div>
  </div>
</div>

<script>
// from 1025px up the contents card moves under the author card and sticks while reading, below that it leads the page like on the project pages
(function(){
  var toc=document.getElementById('aboutToc'),main=document.getElementById('main');
  var side=main&&main.querySelector('.sidebar');
  if(!toc||!side)return;
  var rail=document.createElement('div'),top=document.createElement('div');
  rail.className='about-toc-rail';
  top.className='about-toc-top';
  var wide=window.matchMedia('(min-width: 1025px)');
  function place(){
    if(wide.matches){
      if(toc.parentNode!==rail){rail.appendChild(toc);main.appendChild(rail);top.remove();}
      rail.style.top=(side.offsetTop+side.offsetHeight+20)+'px';
      rail.style.left=side.offsetLeft+'px';
      rail.style.width=side.offsetWidth+'px';
    }else if(toc.parentNode!==top){
      top.appendChild(toc);
      main.insertBefore(top,main.firstChild);
      rail.remove();
    }
  }
  place();
  window.addEventListener('resize',place);
  window.addEventListener('load',place);
  if('ResizeObserver' in window)new ResizeObserver(place).observe(side);
})();
(function(){
  var card=document.getElementById('song-card');
  var playBtn=document.getElementById('song-play-btn');
  var playIcon=document.getElementById('song-play-icon');
  if(!card)return;
  card.addEventListener('click',function(e){
    if(e.target.closest('#song-play-btn')||e.target.closest('a'))return;
    var expanded=card.classList.toggle('expanded');
    if(expanded)spawnNotes(card);
  });
  playBtn.addEventListener('click',function(e){
    e.stopPropagation();
    var playing=card.classList.toggle('playing');
    playIcon.className='fa-solid '+(playing?'fa-pause':'fa-play');
    playBtn.setAttribute('aria-label',playing?'Pause favorite song':'Play favorite song');
  });
  function spawnNotes(container){
    var chars=['♪','♫','♩','♬','✧','✦'];
    var colors=['#00d4ff','#8a2be2','#ff77ff','#ffffff'];
    var n=Math.floor(Math.random()*3)+5;
    for(var i=0;i<n;i++){
      (function(delay){
        setTimeout(function(){
          var el=document.createElement('span');
          el.className='music-note';
          el.innerText=chars[Math.floor(Math.random()*chars.length)];
          el.style.cssText='left:'+(Math.random()*80+10)+'%;top:40px;color:'+colors[Math.floor(Math.random()*colors.length)]+';font-size:'+(Math.random()*10+15)+'px;text-shadow:0 0 10px #00d4ff,0 0 20px #8a2be2;';
          container.appendChild(el);
          setTimeout(function(){el.remove();},2000);
        },delay);
      })(i*150);
    }
  }
})();
</script>

<style>
#an-overlay{position:fixed;inset: 0;width:100%;height:100%;background:rgba(2,1,10,.97);backdrop-filter:blur(20px);z-index:999999;display:block;opacity:0;pointer-events:none;transition:opacity .25s;perspective:1400px;overflow: hidden;}
#an-book{width:220px;height:340px;position:absolute;top:50%;left:50%;transform-style:preserve-3d;transform:translate(-50%,-50%) scale(0);}
.ab-layer{position:absolute;top:0;left:0;width:100%;height:100%;border-radius:5px 14px 14px 5px;transform-origin:left center;transform-style:preserve-3d;transition:transform .7s cubic-bezier(.4,0,.2,1);}
#ab-back{background:#06031a;transform:translateZ(-6px);z-index:1;}
#ab-p1{background:linear-gradient(to left,#cec6ae,#eae4d4);border:1px solid #c5bcaa;transform:translateZ(-4px);z-index:2;}
#ab-p2{background:linear-gradient(to right,#d5cdb8,#ede8dc);border:1px solid #c5bcaa;transform:translateZ(-2px);z-index:3;}
#ab-p3{background:linear-gradient(to left,#d2cabc,#e8e4d8);border:1px solid #c5bcaa;transform:translateZ(0);z-index:4;}
#ab-front{border:1px solid rgba(201,162,39,.4);box-shadow:0 0 32px rgba(0,0,0,.7),0 0 22px rgba(201,162,39,.4);display:flex;align-items:center;justify-content:center;text-align:center;padding:22px;transform:translateZ(2px);z-index:5;}
#ab-front h3{color:#fff!important;font-family:'Cinzel Decorative',serif!important;font-size:1.25rem!important;text-shadow:0 0 16px rgba(255,255,255,.8)!important;margin:0!important;pointer-events:none!important;line-height:1.4!important;}
</style>
<div id="an-overlay">
  <div id="an-book">
    <div id="ab-back" class="ab-layer"></div>
    <div id="ab-p1"   class="ab-layer"></div>
    <div id="ab-p2"   class="ab-layer"></div>
    <div id="ab-p3"   class="ab-layer"></div>
    <div id="ab-front" class="ab-layer"><h3 id="ab-title"></h3></div>
  </div>
</div>
<script>
window.addEventListener('pageshow',function(){
  document.body.style.overflow='';
  var ov=document.getElementById('an-overlay'),bk=document.getElementById('an-book');
  if(ov){ov.style.opacity='0';ov.style.pointerEvents='none';}
  if(bk&&typeof anBookReset==='function')anBookReset(bk);
});
</script>
