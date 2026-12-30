---
layout: splash
title: "Shadow Rent Index"
permalink: /projects/shadow-rent/
description: "Asking rent moves first and official CPI rent follows about 13 months later. A daily updated site with a tested forecast, a Madison rent dashboard, a price model and a 3D map."
---

<link href="https://fonts.googleapis.com/css2?family=Cinzel+Decorative:wght@700&family=Cormorant+Garamond:ital,wght@0,300;0,400;0,600;1,400&display=swap" rel="stylesheet">

<style>
.page__inner-wrap{max-width:1400px!important;background:transparent!important;border:none!important;box-shadow:none!important;padding:0 20px!important;}
.project-grid{display:grid;grid-template-columns:240px 1fr 270px;gap:24px;margin-top:28px;margin-bottom:50px;align-items:start;}
.glass-box{background:rgba(16,27,64,.6);backdrop-filter:blur(20px);border:1px solid rgba(201,71,122,.2);border-radius:16px;padding:24px;box-shadow:0 10px 30px rgba(0,0,0,.4),inset 0 1px 0 rgba(201,71,122,.08);position:relative;}
.glass-box::before{content:'';position:absolute;top:0;left:10%;right:10%;height:1px;background:linear-gradient(to right,transparent,rgba(201,71,122,.35),transparent);}

.col-left{position:sticky;top:100px;max-height:85vh;overflow-y:auto;}
.col-left::-webkit-scrollbar{width:4px;}
.col-left::-webkit-scrollbar-thumb{background:rgba(201,71,122,.3);border-radius:10px;}

.back-btn{--back-a:#f6a0bd;--back-b:#c9477a;--back-glow:201,71,122;display:flex;align-items:center;gap:10px;color:#c9477a!important;text-decoration:none!important;font-weight:700;font-family:'Cormorant Garamond',serif;font-size:1rem;letter-spacing:.05em;margin-bottom:24px;transition:.3s;cursor:pointer;}
.back-btn:hover{color:#f07aa0!important;transform:translateX(-5px);text-shadow:0 0 10px rgba(201,71,122,.5);}


.toc-title{color:#c9477a!important;font-family:'Cormorant Garamond',serif!important;font-size:.95rem!important;font-weight:700!important;margin-bottom:14px;text-transform:uppercase;letter-spacing:.15em;opacity:.75;}
.toc-list{list-style:none;padding:0;margin:0;}
.toc-list li{margin-bottom:10px;}
.toc-list a{color:rgba(255,248,235,.7)!important;text-decoration:none!important;font-family:'Cormorant Garamond',serif;font-size:.93rem;transition:.2s;display:block;}
.toc-list a:hover{color:#f07aa0!important;padding-left:5px;}

.col-main{min-height:800px;color:rgba(240,230,208,.9);line-height:1.85;}
.col-main h1{font-family:'Cinzel Decorative',serif!important;font-size:1.25rem!important;color:#f07aa0!important;text-shadow:0 0 18px rgba(201,71,122,.4)!important;border-bottom:1px solid rgba(201,71,122,.2);padding-bottom:14px;margin-top:0;}
.col-main h2,.col-main h3{color:var(--teal-l)!important;font-family:'Cormorant Garamond',serif!important;font-size:1.15rem!important;font-weight:700!important;margin-top:28px;margin-bottom:10px;}
.col-main img{border-radius:12px;box-shadow:0 5px 20px rgba(0,0,0,.5),0 0 0 1px rgba(201,71,122,.1);margin:18px 0;max-width:100%;display:block;}
.col-main blockquote{border-left:3px solid #c9477a;padding:10px 15px;font-family:'Cormorant Garamond',serif;font-style:italic;font-size:1.1rem;color:#f07aa0!important;background:rgba(201,71,122,.06);border-radius:0 8px 8px 0;margin:18px 0;text-shadow:none!important;}
.col-main p,.col-main ul,.col-main ol{margin-bottom:14px;}
.col-main ul{padding-left:20px;}.col-main li{margin-bottom:8px;}
.col-main strong{color:#faeab1!important;}.col-main em{color:var(--teal-l)!important;font-style:italic;}
.col-main code{font-family:'Courier New',monospace;font-size:.88em;padding:2px 7px;background:rgba(201,71,122,.15);border:1px solid rgba(201,71,122,.35);border-radius:6px;color:#f07aa0!important;}

.col-right{position:sticky;top:100px;text-align:center;}
.cover-img{width:100%;border-radius:12px;margin-bottom:8px;box-shadow:0 0 22px rgba(0,0,0,.6),0 0 0 1px rgba(201,71,122,.12);}
.proj-title{font-family:'Cinzel Decorative',serif!important;font-size:1.05rem!important;color:#f07aa0!important;text-shadow:0 0 14px rgba(201,71,122,.4)!important;margin-bottom:18px;line-height:1.4;}
.btn-action{display:block;width:100%;padding:11px;border-radius:28px;margin-bottom:11px;text-decoration:none!important;font-weight:700;font-family:'Cormorant Garamond',serif;font-size:.97rem;letter-spacing:.05em;transition:color .3s,-webkit-text-fill-color .3s,background-color .3s,border-color .3s,box-shadow .3s,transform .3s,opacity .3s,filter .3s;color:#fff!important;}
.btn-live{background:linear-gradient(135deg,#c9477a,#7b1040);box-shadow:0 4px 14px rgba(201,71,122,.4);}
.btn-live:hover{transform:translateY(-3px);box-shadow:0 0 20px rgba(201,71,122,.7);}
.btn-git{background:rgba(201,71,122,.1);border:1px solid rgba(201,71,122,.3);}
.btn-git:hover{background:rgba(201,71,122,.2);border-color:#c9477a;transform:translateY(-3px);box-shadow:0 4px 14px rgba(201,71,122,.3);}
.proj-skills{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:14px;justify-content:center;}
.proj-skill{font-family:'Cormorant Garamond',serif;font-size:.8rem;padding:3px 10px;background:rgba(201,71,122,.1);border:1px solid rgba(201,71,122,.3);border-radius:14px;color:#f07aa0!important;}
.proj-divider{border:none;border-top:1px solid rgba(201,71,122,.2);margin:0 0 14px;}

@media(max-width:1024px){.project-grid{grid-template-columns:1fr;}.col-left,.col-right{position:relative;top:0;max-height:none;overflow:visible;}.col-right{order:1;}.col-main{order:2;}}
</style>

<div class="project-grid">

  <div class="glass-box col-left">
    <a href="/projects/" class="back-btn"><i class="fas fa-arrow-left"><svg class="fa-svg fa-line" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#ico-arrow-left"></use></svg></i>Back to Collection</a>
    <p class="toc-title">🌙 Contents</p>
    <ul class="toc-list">
      <li><a href="#executive-summary">Executive Summary</a></li>
      <li><a href="#1-motivation">1. The Motivation</a></li>
      <li><a href="#2-delay">2. Measuring the Delay</a></li>
      <li><a href="#3-forecast">3. A Forecast With a Scorecard</a></li>
      <li><a href="#4-dashboard">4. The Madison Dashboard</a></li>
      <li><a href="#5-price">5. A Fair Price</a></li>
      <li><a href="#6-madison">6. Madison in 3D</a></li>
      <li><a href="#7-pipeline">7. How It Runs</a></li>
      <li><a href="#8-version-one">8. What Version One Got Wrong</a></li>
      <li><a href="#9-limits">9. Limits</a></li>
      <li><a href="#10-future">10. Future Directions</a></li>
    </ul>
  </div>

  <div class="glass-box col-main">
    <h1>Shadow Rent Index: Rent Moves First</h1>

    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcset="/assets/images/shadow-rent/lined-up.webp">
      <img src="/assets/images/shadow-rent/drag.webp" alt="The official CPI rent line slides back 13 months until it sits on the asking rent line" width="960" height="525">
    </picture>
    <p><em>Figure 1: The official line, dragged back 13 months until it fits the market. The shaded part is where the official number is not out yet.</em></p>

    <h2 id="executive-summary">Executive Summary</h2>
    <blockquote>"Official inflation data looks in the rearview mirror. I wanted to build something that looks out the windshield."</blockquote>
    <p>The Shadow Rent Index shows how far official rent inflation trails the rental market. With data through November 2026, the yearly change in US asking rent (Zillow) leads the yearly change in CPI rent (Bureau of Labor Statistics) by about <strong>13 months</strong>. The correlation is <strong>0.90</strong> at that delay and only 0.14 with no delay. The site lets you drag one line onto the other, turns that delay into a forecast it grades in public, and looks closely at one city, Madison, WI, with a dashboard, a price model and a 3D map.</p>
    <p>That asking rents lead CPI rent is well documented, so this project does not claim a new finding. It makes the delay something you can see and move, and it keeps the numbers fresh.</p>

    <p>Another hidden cost is explored by <a href="https://aansensei.dev/shrinkflation-detective/">Shrinkflation Detective</a>: packages that get smaller over time.</p>
    <h2 id="1-motivation">1. The Motivation: A Macroeconomic Blindspot</h2>
    <p>In my macroeconomics class, I learned that <strong>Shelter Cost makes up roughly one-third of the U.S. Consumer Price Index (CPI)</strong>. But here is the catch: CPI rent measures what <strong>all tenants</strong> are paying, including people on leases signed long ago. Rents that were locked in a year ago are still shaping what the government calls "today's inflation."</p>
    <p>Living in <strong>Madison, WI</strong>, a fast-growing college town, I kept noticing a gap between what the news was saying and what my friends and I were actually experiencing. Official reports said inflation was cooling down, but landlords around campus were raising rents. As a student studying <strong>Data Science and Economics</strong>, I wanted to try building something that could show that gap.</p>
    <p>The clearest example is <strong>January 2022</strong>. Asking rent was up 15.3% from a year earlier, while CPI rent was up only 3.8%.</p>

    <h2 id="2-delay">2. Measuring the Delay</h2>
    <p>The method is simple on purpose:</p>
    <ol>
      <li>Take the change from the same month a year earlier, for both asking rent and CPI rent.</li>
      <li>Shift the CPI line back by 0 to 24 months, one month at a time.</li>
      <li>Compute the correlation at every shift. The shift with the highest correlation wins.</li>
    </ol>
    <p>The best fit is a shift of 13 months, which is where the line in Figure 1 comes to rest.</p>

    <h2 id="3-forecast">3. A Forecast With a Scorecard</h2>
    <p>If the delay holds, today's asking rents already hint at next year's CPI rent. Before the site shows a forecast, it replays the model on the past, using only the months known at each date, and compares it with the simplest guess: no change at all.</p>
    <ul>
      <li><strong>12 months ahead:</strong> the model wins, with an error of 1.15 percentage points against 2.74 for no change.</li>
      <li><strong>6 months ahead:</strong> it loses, 2.25 against 1.45.</li>
      <li><strong>3 months ahead:</strong> it loses again, 1.63 against 0.74.</li>
    </ul>
    <p>So the model is only worth using about a year out, and the page says so. Each forecast at that distance is recorded once and never rewritten, so it can be scored when the official number comes out.</p>
    <img src="/assets/images/shadow-rent/forecast.webp" alt="A forecast of CPI rent for November 2027, above a comparison of past errors at 3, 6 and 12 months" width="1200" height="1038" loading="lazy">
    <p><em>Figure 2: The forecast, and how the same method would have done in the past.</em></p>

    <h2 id="4-dashboard">4. The Madison Dashboard</h2>
    <p>Pick bedrooms, an area, a price band or a move in month, and every number and chart follows. It shows the median rent with a 95% interval, the lowest and highest rent, a box plot of the selection against all homes, the total asking rent by area, and the income a rent would need at 30% of pay. The listing table can be downloaded as a CSV file.</p>
    <img src="/assets/images/shadow-rent/dashboard.webp" alt="Dashboard filters, eight headline figures and a box plot of 274 listed homes" width="1200" height="994" loading="lazy">
    <p><em>Figure 3: The homes one landlord listed on December 30, 2026, before any filter.</em></p>
    <p>Those homes come from a single landlord, so a second source gives the wider picture around campus and downtown: <strong>1,327 floor plans in 493 buildings</strong> from many landlords on December 30, 2026, with 30% already marked rented. Some buildings appear in both lists, so the two are shown apart and never added together. Prices that are plainly per person are left out.</p>
    <img src="/assets/images/shadow-rent/market.webp" alt="A table of floor plans by number of bedrooms, with the lowest, median and highest advertised rent" width="1200" height="602" loading="lazy">
    <p><em>Figure 4: The second source, from studios to homes with five or more bedrooms.</em></p>

    <h2 id="5-price">5. A Fair Price</h2>
    <p>What should a home like this ask? A regression on the log of rent looks at floor area, bedrooms, bathrooms, area, building type and whether the home is open now. Fitted on 273 listings, it explains 85% of the differences in rent (R² 0.85), and its typical miss on a home it has not seen is 10.7%.</p>
    <p>The estimate sits next to comparable listings, and the page says when the two disagree.</p>
    <img src="/assets/images/shadow-rent/estimate.webp" alt="Sliders for a 700 square foot one bedroom home, with an estimate of 1,655 dollars and a range" width="1200" height="703" loading="lazy">
    <p><em>Figure 5: An estimate with its range. Here the model and the comparable homes disagree, so the page tells you to trust it less.</em></p>
    <p>For a simpler question, is my rent normal, you can type in a rent and see where it falls among today's listings, one dot for each home.</p>
    <img src="/assets/images/shadow-rent/rent-check.webp" alt="A row of dots, one for each listed home, with a line marking a rent of 1,400 dollars" width="1200" height="610" loading="lazy">
    <p><em>Figure 6: A rent of $1,400 against the one bedroom homes listed on December 30, 2026.</em></p>

    <h2 id="6-madison">6. Madison in 3D</h2>
    <p>Each ZIP code gets a pillar as tall as its typical asking rent, standing on ground colored by the change over a year. You can turn the map, play the years to watch the pillars grow, or zoom in on the UW campus. In November 2026 the metro was up 1.2% from a year earlier, and the downtown ZIP code (53703) had a typical asking rent of $2,083.</p>
    <img src="/assets/images/shadow-rent/madison.webp" alt="A 3D map of Madison ZIP codes with a rent pillar on each and the UW campus in deep indigo" width="1200" height="951" loading="lazy">
    <p><em>Figure 7: The Madison map. Campus outline © OpenStreetMap contributors.</em></p>

    <h2 id="7-pipeline">7. How It Runs</h2>
    <p>The whole project runs without a server, a database or my laptop. <strong>GitHub Actions</strong> is scheduled to do this every day:</p>
    <ol>
      <li><strong>Collect:</strong> A Python script reads four public sources and saves a dated copy in the repository.</li>
      <li><strong>Build:</strong> A second script computes the delay, the forecast, its backtest and the price model, then writes the file the page reads.</li>
      <li><strong>Publish:</strong> A <strong>React and TypeScript</strong> page, with charts drawn by hand in SVG and the map in <strong>three.js</strong>, goes out on <strong>GitHub Pages</strong>.</li>
    </ol>
    <p>The Python side uses only the standard library. If a source fails, the last good copy stays on the site and is marked as old.</p>
    <ul>
      <li><strong>Zillow Research:</strong> typical asking rent for the United States, the Madison metro and its ZIP codes.</li>
      <li><strong>FRED:</strong> CPI rent of primary residence, from the Bureau of Labor Statistics.</li>
      <li><strong>Madison Property Management:</strong> the asking rent of each home it lists. The collector asks for one page a day under its own name and stops if <code>robots.txt</code> says no.</li>
      <li><strong>Madison Campus and Downtown Apartments:</strong> advertised rent and rented status of each floor plan, from many landlords in ZIP codes 53703, 53715 and 53726.</li>
      <li><strong>Census TIGERweb:</strong> the outlines of ZIP codes and lakes, fetched once.</li>
      <li><strong>OpenStreetMap:</strong> the outline of the UW campus, fetched once.</li>
    </ul>

    <h2 id="8-version-one">8. What Version One Got Wrong</h2>
    <p>The first version scraped apartment listings from my laptop into <strong>PostgreSQL</strong> and showed them in <strong>Streamlit</strong>. It ran, but its data had three problems:</p>
    <ul>
      <li><strong>No dates:</strong> The rows did not say when they were collected, so the project could not show change over time, which was the whole point.</li>
      <li><strong>Repeats:</strong> Every run added the same homes again. The table had 14,963 rows for only 591 addresses, so the listing count was inflated.</li>
      <li><strong>Wrong labels:</strong> Price ranges were recorded as studio rents.</li>
    </ul>
    <p>So I rebuilt it. Version two uses sources that publish their own history, keeps one dated snapshot of the local listings per day, and drops the database.</p>

    <h2 id="9-limits">9. Limits</h2>
    <ul>
      <li>Asking rents are not signed rents, and they are not what current tenants pay.</li>
      <li>There is no CPI for Madison, so the delay is measured for the whole country.</li>
      <li>One large swing, from 2021 to 2023, drives most of the fit, and the forecast leans on that same swing.</li>
      <li>The home by home list, which also feeds the price model, comes from one landlord, mostly near campus and downtown. It is a sample and not the whole city.</li>
      <li>The second source gives advertised ranges for floor plans, not one rent for each home.</li>
      <li>The daily local record starts on December 24, 2026.</li>
    </ul>

    <h2 id="10-future">10. Future Directions</h2>
    <p>Three items from my old list are done: the CPI comparison is now the heart of the site, there is a forecast, and nothing depends on my computer being on. These are still open:</p>
    <ul>
      <li><strong>Multi-City Expansion:</strong> Run the same pipeline for other university towns like Ann Arbor, Austin, and Boulder.</li>
      <li><strong>Wider Local Coverage:</strong> Add listings from the rest of the city, since both local sources lean toward campus and downtown.</li>
      <li><strong>Scoring the Forecast:</strong> Compare each recorded forecast with the official number once it is published.</li>
    </ul>
  </div>

  <div class="glass-box col-right">
    <img src="/assets/images/shadow-rent/cover-600.webp" alt="The Shadow Rent Index site, with asking rent and CPI rent on one chart" class="cover-img" width="600" height="403" decoding="async">
    <h2 class="proj-title">Shadow Rent Index</h2>
    <div class="proj-skills">
      <span class="proj-skill">Python</span>
      <span class="proj-skill">TypeScript</span>
      <span class="proj-skill">React</span>
      <span class="proj-skill">three.js</span>
      <span class="proj-skill">SVG</span>
      <span class="proj-skill">GitHub Actions</span>
      <span class="proj-skill">GitHub Pages</span>
      <span class="proj-skill">Time Series</span>
      <span class="proj-skill">Forecasting</span>
      <span class="proj-skill">Backtesting</span>
      <span class="proj-skill">Regression</span>
      <span class="proj-skill">Economics</span>
    </div>
    <hr class="proj-divider">
    <a href="https://aansensei.dev/shadow-rent-index/" target="_blank" class="btn-action btn-live"><i class="fas fa-chart-line"><svg class="fa-svg fa-line" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#ico-chart-line"></use></svg></i> Live Site</a>
    <a href="https://github.com/aansensei/shadow-rent-index" target="_blank" class="btn-action btn-git"><i class="fab fa-github"><svg class="fa-svg fa-line" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#ico-github"></use></svg></i> View Source Code</a>
  </div>


  {% include write-door.html grid=true %}
</div>

<style>
#an-overlay{position:fixed;inset: 0;width:100%;height:100%;background:rgba(2,1,10,.97);backdrop-filter:blur(20px);z-index:999999;display:block;opacity:0;pointer-events:none;transition:opacity .25s;perspective:1400px;overflow: hidden;}
#an-book{width:220px;height:340px;position:absolute;top:50%;left:50%;transform-style:preserve-3d;transform:translate(-50%,-50%) scale(0);}
.ab-layer{position:absolute;top:0;left:0;width:100%;height:100%;border-radius:5px 14px 14px 5px;transform-origin:left center;transform-style:preserve-3d;transition:transform .7s cubic-bezier(.4,0,.2,1);}
#ab-back{background:#06031a;transform:translateZ(-6px);z-index:1;}
#ab-p1{background:linear-gradient(to left,#cec6ae,#eae4d4);border:1px solid #c5bcaa;transform:translateZ(-4px);z-index:2;}
#ab-p2{background:linear-gradient(to right,#d5cdb8,#ede8dc);border:1px solid #c5bcaa;transform:translateZ(-2px);z-index:3;}
#ab-p3{background:linear-gradient(to left,#d2cabc,#e8e4d8);border:1px solid #c5bcaa;transform:translateZ(0);z-index:4;}
#ab-front{border:1px solid rgba(201,71,122,.4);box-shadow:0 0 32px rgba(0,0,0,.7),0 0 22px rgba(201,71,122,.4);display:flex;align-items:center;justify-content:center;text-align:center;padding:22px;transform:translateZ(2px);z-index:5;}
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
