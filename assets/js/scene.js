---
---
  window.anBookOpen = function (url, bg, title, e) { if (e) e.preventDefault(); window.location.href = url; };
  window.anBookClose = function (url, bg, title, e) { if (e) e.preventDefault(); window.location.href = url; };
  window.anBookReset = function (bk) {
    if (!bk) return;
    bk.style.transition = 'none'; bk.style.transform = 'translate(-50%,-50%) scale(0)';
    bk.querySelectorAll('.ab-layer').forEach(function (el) { el.style.transition = ''; el.style.transitionDelay = ''; el.style.transform = ''; });
  };

  function hex2rgb(h) { var v = parseInt(h.replace('#', ''), 16); return [v >> 16 & 255, v >> 8 & 255, v & 255]; }
  function lerpC(c1, c2, t) {
    var r1 = hex2rgb(c1), r2 = hex2rgb(c2);
    return Math.round(r1[0] + (r2[0] - r1[0]) * t) + ',' + Math.round(r1[1] + (r2[1] - r1[1]) * t) + ',' + Math.round(r1[2] + (r2[2] - r1[2]) * t);
  }
  // drawCastle() can run three times per frame with the same themeT, so lerpC results are cached for that frame
  var _lerpCCache = {};
  function lerpCCached(c1, c2, t) {
    var k = c1 + '|' + c2 + '|' + t;
    var hit = _lerpCCache[k];
    if (hit === undefined) { hit = lerpC(c1, c2, t); _lerpCCache[k] = hit; }
    return hit;
  }
  function prand(seed) { return Math.abs(Math.sin(seed * 12.9898) * 43758.5453) % 1; }

  var globalPropAngle = 0;

  document.addEventListener('DOMContentLoaded', function () {
    // the custom cursor needs a fine hovering pointer; touch support alone does not rule it out, since touchscreen laptops use a mouse too
    var canHover = window.matchMedia
      ? (window.matchMedia('(pointer: fine)').matches && window.matchMedia('(hover: hover)').matches)
      : !(('ontouchstart' in window) || (navigator.maxTouchPoints > 0));
    var isTouch = !canHover;

    var isTabActive = !document.hidden;
    var activeTime = 0;
    var lastTick = performance.now();
    var lastRafTick = lastTick;
    var lastRenderTick = 0;
    var slowFrameCount = 0;
    // a tier change builds its bitmaps in the first frames, so the frame monitor waits before judging the new tier
    var autoGraceUntil = 0;
    var frameScale = 1;
    var mainRafId = null;
    var mainWaitId = null;
    var idleWait = 0;
    var displayFrame = 1000 / 60;
    var fwTimeoutId = null;
    var shootTimeoutId = null;

    var sceneQualityKey = 'an_scene_quality';
    var sceneQualityPreference = 'auto';
    var sceneQuality = 'balanced';
    var reduceMotionQuery = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
    var qualityLabels = { auto: 'SCENE: AUTO', full: 'SCENE: FULL', lite: 'SCENE: LITE' };

    try {
      var savedQuality = localStorage.getItem(sceneQualityKey);
      if (savedQuality === 'auto' || savedQuality === 'full' || savedQuality === 'lite') sceneQualityPreference = savedQuality;
    } catch (err) {
    }

    // Auto starts on balanced, moves to full with headroom or down when frames stutter, and remembers a drop for the tab session
    var autoCapKey = 'an_auto_cap';
    var autoCap = '';
    try { autoCap = sessionStorage.getItem(autoCapKey) || ''; } catch (err) { }
    var autoCores = navigator.hardwareConcurrency || 4;
    var autoMemory = navigator.deviceMemory || 8;
    var autoCanFull = false;
    function refreshAutoCanFull() { autoCanFull = !isTouch && autoCores >= 6 && autoMemory >= 8 && !autoCap; }
    refreshAutoCanFull();
    var drawCostAvg = 0, drawSamples = 0;

    function setAutoTier(tier, cap) {
      sceneQuality = tier;
      slowFrameCount = 0;
      autoGraceUntil = performance.now() + 2500;
      drawCostAvg = 0; drawSamples = 0;
      document.body.classList.toggle('an-scene-lite', tier === 'lite');
      document.body.setAttribute('data-scene-tier', tier);
      refreshQualityLabel();
      if (cap) {
        autoCap = cap; autoCanFull = false;
        try { sessionStorage.setItem(autoCapKey, cap); } catch (err) { }
      }
      // lite draws at one buffer pixel per CSS pixel, so a tier change rebuilds the buffer
      if (typeof resize === 'function' && bg) resize();
    }

    function getAutoSceneQuality() {
      if (reduceMotionQuery && reduceMotionQuery.matches) return 'lite';
      if (autoCap === 'lite') return 'lite';
      var cores = autoCores;
      var memory = autoMemory;
      // all but very small machines start on balanced, because core and memory counts say little about real speed
      if (isTouch) return cores <= 2 || memory <= 4 ? 'lite' : 'balanced';
      return cores <= 2 || memory <= 2 ? 'lite' : 'balanced';
    }

    function applySceneQuality() {
      // Auto follows the reduced motion setting and picks lite, while a tier the visitor chose is always respected
      sceneQuality = sceneQualityPreference === 'auto' ? getAutoSceneQuality() : sceneQualityPreference;
      document.body.classList.toggle('an-scene-lite', sceneQuality === 'lite');
      document.body.setAttribute('data-scene-tier', sceneQuality);
      slowFrameCount = 0; drawCostAvg = 0; drawSamples = 0;
      autoGraceUntil = performance.now() + 2500;
      refreshQualityLabel();
    }

    // the button shows the choice the visitor made: Auto, Full or Lite
    function refreshQualityLabel() {
      var qualityButton = document.getElementById('an-scene-quality');
      if (!qualityButton) return;
      var text = qualityLabels[sceneQualityPreference];
      qualityButton.textContent = text;
      qualityButton.setAttribute('aria-label', text);
    }

    var qualityButton = document.createElement('button');
    qualityButton.id = 'an-scene-quality';
    qualityButton.type = 'button';
    qualityButton.title = 'Change scene quality';
    qualityButton.addEventListener('click', function () {
      sceneQualityPreference = sceneQualityPreference === 'auto' ? 'full' : sceneQualityPreference === 'full' ? 'lite' : 'auto';
      try { localStorage.setItem(sceneQualityKey, sceneQualityPreference); } catch (err) { }
      if (sceneQualityPreference === 'auto') {
        // choosing Auto again forgets the tier it fell back to in this tab, so the machine is measured afresh
        autoCap = '';
        try { sessionStorage.removeItem(autoCapKey); } catch (err) { }
        refreshAutoCanFull();
      }
      applySceneQuality();
      if (typeof resize === 'function' && bg) resize();
    });
    document.body.appendChild(qualityButton);
    applySceneQuality();

    if (reduceMotionQuery && reduceMotionQuery.addEventListener) {
      reduceMotionQuery.addEventListener('change', function () {
        applySceneQuality();
        if (typeof resize === 'function' && bg) resize();
      });
    }

    // flowers, grass, vines and cherry branches respond to the pointer and release when a touch ends or cancels
    var cX = -1000, cY = -1000, cMovedAt = -1000;
    var lastTouchEnd = -1e9, lastPointerType = 'mouse', touchScrolls = false;
    function releasePointer() { lastTouchEnd = performance.now(); cX = -1000; cY = -1000; }
    document.addEventListener('pointerdown', function (ev) { lastPointerType = ev.pointerType || 'mouse'; }, { passive: true });
    document.addEventListener('mousemove', function (ev) {
      if (performance.now() - lastTouchEnd < 500) return;
      cX = ev.clientX; cY = ev.clientY; cMovedAt = activeTime;
    });
    document.addEventListener('touchstart', function (ev) {
      if (!ev.touches || !ev.touches.length) return;
      touchScrolls = false;
      cX = ev.touches[0].clientX; cY = ev.touches[0].clientY; cMovedAt = activeTime;
    }, { passive: true });
    document.addEventListener('touchmove', function (ev) {
      if (!ev.touches || !ev.touches.length) return;
      cX = ev.touches[0].clientX; cY = ev.touches[0].clientY; cMovedAt = activeTime;
    }, { passive: true });
    document.addEventListener('touchend', function (ev) {
      if (!ev.touches || !ev.touches.length) releasePointer();
    }, { passive: true });
    document.addEventListener('touchcancel', releasePointer, { passive: true });
    // the browser cancels the pointer when a finger starts to scroll the page: the trees still follow it, the grass rests to keep scrolling light
    document.addEventListener('pointercancel', function () { touchScrolls = true; releasePointer(); }, { passive: true });

    var bg = document.createElement('canvas'); bg.id = 'an-bg'; document.body.prepend(bg);
    // the sky gradient covers every pixel, so the canvas is opaque and the browser skips blending it with the page
    var ctx = bg.getContext('2d', { alpha: false });
    var W = 0, H = 0;
    // W and H stay in CSS pixels, because every layout measure uses them; S is the buffer pixels per CSS pixel
    var S = 1, lastSceneDpr = 0;
    // two device pixels per CSS pixel are enough on a phone, a third one costs time and cannot be seen
    var MAX_SCALE = 2;
    // a buffer past this many pixels spends memory the extra sharpness cannot repay
    var MAX_BUFFER_PX = 2600000;
    // W and H are the screen the scene is composed for; on touch screens the canvas has extra rows below H that mirror its foot
    var BLEED = isTouch ? 160 : 0;
    if (BLEED) bg.className = 'an-bg-bleed';
    function sceneScale(cssW, cssH) {
      if (sceneQuality === 'lite') return 1;
      var dpr = window.devicePixelRatio || 1;
      // a phone at 2x fills four times the pixels, which balanced cannot paint in time
      var cap = isTouch && sceneQuality !== 'full' ? 1.5 : MAX_SCALE;
      var s = Math.min(dpr, cap);
      var area = Math.max(1, cssW * (cssH + BLEED));
      if (area * s * s > MAX_BUFFER_PX) s = Math.max(1, Math.sqrt(MAX_BUFFER_PX / area));
      return s;
    }
    function fitBuffer(cv, cssW, cssH) {
      cv.width = Math.max(1, Math.round(cssW * S));
      cv.height = Math.max(1, Math.round(cssH * S));
    }
    function paintOn(c) { c.setTransform(S, 0, 0, S, 0, 0); }
    var GLOW_CACHE = Object.create(null);
    var GLOW_CACHE_KEY = '';
    function clearGlowCache() {
      for (var k in GLOW_CACHE) {
        var e = GLOW_CACHE[k];
        if (e.cv) { e.cv.width = 0; e.cv.height = 0; }
      }
      GLOW_CACHE = Object.create(null);
    }
    // returns a device-pixel sprite centered at (0, 0) and clears the cache when canvas size or S changes
    function getGlowSprite(key, cssHalfX, cssHalfY, paint) {
      var cacheKey = W + '|' + H + '|' + S;
      if (GLOW_CACHE_KEY !== cacheKey) {
        clearGlowCache();
        GLOW_CACHE_KEY = cacheKey;
      }
      var entry = GLOW_CACHE[key];
      if (entry) return entry;
      var oxPx = Math.ceil(cssHalfX * S);
      var oyPx = Math.ceil(cssHalfY * S);
      var pw = oxPx * 2, ph = oyPx * 2;
      var cv = document.createElement('canvas');
      cv.width = pw; cv.height = ph;
      // Castle lantern glow sprites use software raster at their original pixel size.
      var g = cv.getContext('2d', key.indexOf('lan|') === 0 ? { willReadFrequently: true } : undefined);
      g.setTransform(S, 0, 0, S, oxPx, oyPx);
      paint(g);
      entry = { cv: cv, ox: oxPx / S, oy: oyPx / S, w: pw / S, h: ph / S };
      GLOW_CACHE[key] = entry;
      return entry;
    }
    // shifts solid shapes far off the sprite so only their blurred shadow lands centered at (0, 0)
    function getShadowSprite(key, cssHalfX, cssHalfY, blurR, shadowColor, drawFn) {
      return getGlowSprite(key, cssHalfX, cssHalfY, function (g) {
        var offPx = Math.ceil((Math.max(cssHalfX, cssHalfY) * 2 + 200) * S);
        g.shadowBlur = blurR * S;
        g.shadowColor = shadowColor;
        g.shadowOffsetX = offPx;
        drawFn(g, offPx / S);
        g.shadowBlur = 0; g.shadowOffsetX = 0;
      });
    }
    var GRAIN = null, grainQueued = false;
    // a still tile of 128 device pixels with black and white specks one or two steps strong, which hides stripes in long gradients
    function buildGrain() {
      if (GRAIN) return;
      var tile = document.createElement('canvas');
      tile.width = tile.height = 128;
      var g = tile.getContext('2d'), img = g.createImageData(128, 128);
      for (var i = 0; i < img.data.length; i += 4) {
        img.data[i] = img.data[i + 1] = img.data[i + 2] = prand(i + 0.3) < 0.5 ? 0 : 255;
        img.data[i + 3] = Math.floor(prand(i + 1.7) * 3);
      }
      g.putImageData(img, 0, 0);
      GRAIN = ctx.createPattern(tile, 'repeat');
    }
    function drawGrain() {
      if (!GRAIN) {
        if (!grainQueued) {
          grainQueued = true;
          whenIdle(buildGrain, 250);
        }
        return;
      }
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.fillStyle = GRAIN;
      ctx.fillRect(0, 0, bg.width, bg.height);
      ctx.restore();
    }
    // night lies under day during a theme fade and leaves only near its end, so the layer never turns see through
    function stampFade(night, day, t, a, x, y, w, h) {
      ctx.save();
      if (t < 1) { ctx.globalAlpha = a * Math.min(1, (1 - t) / 0.3); ctx.drawImage(night, x, y, w, h); }
      if (t > 0) { ctx.globalAlpha = a * t; ctx.drawImage(day, x, y, w, h); }
      ctx.restore();
    }
    // the buffer is resized only when the size really changed, because assigning canvas.width wipes it and would blank the sky
    function resize() {
      if (sceneQuality === 'lite') clearMeadowLayers();
      var nw = window.innerWidth, nh = bg.clientHeight ? bg.clientHeight - BLEED : window.innerHeight;
      var dpr = window.devicePixelRatio || 1;
      var ns = sceneScale(nw, nh);
      var bw = Math.round(nw * ns), bh = Math.round((nh + BLEED) * ns);
      if (bg.width === bw && bg.height === bh && S === ns && lastSceneDpr === dpr) return;
      if (W && isTouch && nw === W && Math.abs(nh - H) < 160 && lastSceneDpr === dpr && S === ns) return;
      W = nw; H = nh; S = ns; lastSceneDpr = dpr;
      bg.width = bw; bg.height = bh;
      paintOn(ctx);
      lastRenderTick = 0;
    }
    resize(); window.addEventListener('resize', resize);

    var mtnA = 0, casA = 0, skyA = 1, shipA = 0;
    var themeT = document.body.classList.contains('an-day-mode') ? 1 : 0;
    // the plain fade blends the sky colours within SKY_MS; the sun and the moon turn into each other in place within ORB_MS
    var SKY_MS = 1000, ORB_MS = 800, ORB_LEAD = 110;
    var themeAim = themeT, themeFrom = themeT, skyClock = SKY_MS;
    // orbT is 1 for the sun and 0 for the moon; orbGoal lets it change before the page does, and orbDone runs ORB_LEAD into the change
    var orbT = themeT, orbFrom = themeT, orbAim = themeT, orbClock = ORB_MS, orbSpin = 0, orbGoal = null, orbDone = null;
    // the sky takes the colours of goal at once, while the sun or the moon goes on changing from the shape it has
    function snapSky(goal) {
      themeT = themeAim = themeFrom = goal; skyClock = SKY_MS;
      orbGoal = orbDone = null; burstAt = burstR = burstP = 0;
    }
    // the wave of a switch: burstAt is its start, burstR the distance its edge has reached; both rest at 0
    var BURST_MS = 1300, WAVE_MS = 1150, burstAt = 0, burstGoal = 0, burstReach = 0, burstR = 0, burstP = 0;
    // how far the wave is, from 0 to 1: the curve cubic-bezier(.33, .08, .42, 1), a soft start and a long calm end
    function waveEase(p) {
      var lo = 0, hi = 1, v = p;
      for (var i = 0; i < 10; i++) {
        var u = 1 - v;
        if (.99 * u * u * v + 1.26 * u * v * v + v * v * v < p) lo = v; else hi = v;
        v = (lo + hi) * .5;
      }
      return .24 * (1 - v) * (1 - v) * v + 3 * (1 - v) * v * v + v * v * v;
    }
    function stepBurst(now) {
      if (!burstAt) return;
      burstP = Math.max(0, (now - burstAt) / BURST_MS);
      if (burstP >= 1) { burstAt = burstR = burstP = 0; return; }
      burstR = waveEase(Math.min(1, burstP * BURST_MS / WAVE_MS)) * burstReach;
    }
    // lights curl into the sun or the moon while it changes; meanwhile two thin rings leave it with stars at night, or with sun and cherry petals by day
    function drawSwitchSparks() {
      var gather = orbClock < ORB_MS ? orbClock / ORB_MS : 0;
      if (!gather && !burstAt) return;
      var o = celestialLayout(), i, a, d, s;
      ctx.save(); ctx.translate(o.x, o.y);
      if (gather) {
        ctx.fillStyle = orbAim ? '#ffe08a' : '#d6ecff';
        for (i = 0; i < 18; i++) {
          s = Math.min(1, Math.max(0, gather * 1.5 - prand(i + .2) * .5));
          d = o.R * (1 + 3.2 * (1 - s * s)); a = prand(i + .7) * 6.283 + s * 2.4;
          ctx.globalAlpha = Math.sin(s * Math.PI) * .9;
          ctx.beginPath(); ctx.arc(Math.cos(a) * d, Math.sin(a) * d, 1.2 + prand(i + .4) * 1.6, 0, Math.PI * 2); ctx.fill();
        }
      }
      if (burstAt) {
        var out = 1 - Math.pow(1 - burstP, 3), fade = 1 - span(burstP, .45, 1);
        ctx.strokeStyle = burstGoal ? 'rgb(255,236,170)' : 'rgb(196,226,255)';
        for (i = 0; i < 2; i++) {
          s = Math.max(0, burstP * 1.25 - i * .16); if (!s || s >= 1) continue;
          ctx.globalAlpha = .55 * (1 - s) * (1 - s); ctx.lineWidth = 1.6 - i * .7;
          ctx.beginPath(); ctx.arc(0, 0, o.R * (1.2 + 5.5 * (1 - Math.pow(1 - s, 3))), 0, Math.PI * 2); ctx.stroke();
        }
        for (i = 0; i < 26; i++) {
          a = (i + prand(i + .1) * .8) / 26 * 6.283; d = o.R + (.25 + .75 * prand(i + .5)) * Math.min(620, W * .7) * out;
          s = (burstGoal ? 6 : 4) + 5 * prand(i + .9);
          ctx.save(); ctx.translate(Math.cos(a) * d, Math.sin(a) * d + 60 * burstP * burstP); ctx.rotate(burstGoal ? a + burstP * 5 * (prand(i) - .5) : .3 * (prand(i) - .5));
          ctx.beginPath();
          if (burstGoal) {
            ctx.globalAlpha = fade * .9; ctx.fillStyle = i % 3 ? '#ffd968' : '#ffb7cf';
            ctx.moveTo(-s, 0); ctx.quadraticCurveTo(0, -s * .7, s, 0); ctx.quadraticCurveTo(0, s * .7, -s, 0);
          } else {
            ctx.globalAlpha = fade * (.55 + .45 * Math.sin(burstP * 22 + i * 2)); ctx.fillStyle = i % 4 ? '#dcefff' : '#ffe9a8';
            ctx.moveTo(0, -s); ctx.quadraticCurveTo(0, 0, s, 0); ctx.quadraticCurveTo(0, 0, 0, s); ctx.quadraticCurveTo(0, 0, -s, 0); ctx.quadraticCurveTo(0, 0, 0, -s);
          }
          ctx.fill(); ctx.restore();
        }
      }
      ctx.restore();
    }
    // paints the scene at once and lets its loop go on from there
    function renderNow() {
      if (!isTabActive) return;
      cancelAnimationFrame(mainRafId); clearTimeout(mainWaitId);
      idleWait = 0; lastRenderTick = 0;
      render();
    }
    function easeSwing(p) { return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(2 - 2 * p, 3) / 2; }
    // a soft step from 0 at a to 1 at b
    function span(v, a, b) { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); }
    function stepDayNight(goal, ms) {
      if (goal !== themeAim) { themeAim = goal; themeFrom = themeT; skyClock = 0; }
      if (skyClock < SKY_MS) {
        skyClock = Math.min(SKY_MS, skyClock + ms);
        themeT = skyClock === SKY_MS ? goal : themeFrom + (goal - themeFrom) * easeSwing(skyClock / SKY_MS);
      }
      var aim = orbGoal === null ? goal : orbGoal;
      if (aim !== orbAim) { orbAim = aim; orbFrom = orbT; orbClock = 0; }
      if (orbClock < ORB_MS) {
        orbClock = Math.min(ORB_MS, orbClock + ms);
        orbT = orbClock === ORB_MS ? aim : orbFrom + (aim - orbFrom) * span(orbClock / ORB_MS, 0, 1);
        // rays, rings and stars around it turn faster while it changes
        orbSpin += ms * .001 * 5 * Math.sin(orbClock / ORB_MS * Math.PI);
      }
      if (orbDone && orbClock >= ORB_LEAD) { var done = orbDone; orbDone = null; done(); }
    }

    // the page height is read only when the page changes size, because reading it on every scroll event forces a layout
    var pageHeight = 0;
    function measurePage() { pageHeight = document.documentElement.scrollHeight; }

    var lastShowControls = null, lastShowTop = null;
    function updateAlpha(scrollPos) {
      var s = scrollPos !== undefined ? scrollPos : window.scrollY;
      var maxScroll = Math.max(1, pageHeight - window.innerHeight);
      var scrollPct = s / maxScroll;

      mtnA = Math.min(1, Math.max(0, (scrollPct - 0.40) / 0.20));
      shipA = Math.min(1, Math.max(0, (scrollPct - 0.30) / 0.20));
      // the castle eases in over a short stretch, because the bright valley shows through its walls while it is half transparent
      var casT = Math.min(1, Math.max(0, (scrollPct - 0.74) / 0.07));
      casA = casT * casT * (3 - 2 * casT);
      skyA = Math.max(0, 1 - (scrollPct / 0.35));

      if (maxScroll < 300) { mtnA = 1; casA = 1; skyA = 1; shipA = 1; }
      // on a phone the fixed button would cover the text, so it appears only near the very bottom of the page
      var narrow = isTouch || window.innerWidth <= 768;
      var showControls = casA > 0.05 && (!narrow || maxScroll - s < 220);
      if (showControls !== lastShowControls) {
        lastShowControls = showControls;
        qualityButton.classList.toggle('is-visible', showControls);
      }
    }
    function remeasure() { measurePage(); updateAlpha(); }
    // scroll work runs once per frame, however many scroll events arrive
    var scrollQueued = false;
    function flushScroll() {
      if (!scrollQueued) return;
      scrollQueued = false;
      var s = window.scrollY;
      updateAlpha(s);
      if (topBtn) {
        var showTop = s > 300;
        if (showTop !== lastShowTop) {
          lastShowTop = showTop;
          topBtn.classList.toggle('show', showTop);
        }
      }
    }
    window.addEventListener('scroll', function () {
      if (!scrollQueued) { scrollQueued = true; requestAnimationFrame(flushScroll); }
    }, { passive: true });
    window.addEventListener('resize', remeasure);
    window.addEventListener('load', remeasure);
    if (window.ResizeObserver) {
      var pageSize = new ResizeObserver(remeasure);
      pageSize.observe(document.documentElement);
      pageSize.observe(document.body);
    } else {
      window.addEventListener('scroll', measurePage, { passive: true });
    }
    remeasure();

    // stars are white, with some a very pale blue and a few a very pale amber
    var STAR_TINTS = ['255,255,255', '255,255,255', '212,230,255', '212,230,255', '255,238,210'];
    var STARS = Array.from({ length: 320 }, function () { return { x: Math.random(), y: Math.random() * .92, r: Math.random() * 1.5 + .2, a: Math.random(), da: (Math.random() * .009 + .003) * (Math.random() > .5 ? 1 : -1), sp: Math.random() > .82, ph: Math.random() * Math.PI * 2 }; });
    var PIS = [{ x: .60, y: .07 }, { x: .57, y: .11 }, { x: .53, y: .145 }, { x: .50, y: .115 }, { x: .545, y: .07 }, { x: .565, y: .175 }, { x: .538, y: .218 }, { x: .510, y: .258 }, { x: .470, y: .238 }, { x: .430, y: .208 }, { x: .398, y: .238 }, { x: .430, y: .272 }, { x: .468, y: .295 }];
    var PIL = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [1, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 12], [12, 8]];
    var SH = [];
    function spawnShoot() { var x = Math.random() * W * .85, y = Math.random() * H * .35, a = Math.PI / 4 + (Math.random() - .5) * .6; SH.push({ x: x, y: y, vx: Math.cos(a) * (8 + Math.random() * 11), vy: Math.sin(a) * (8 + Math.random() * 11), life: 1, decay: .014 + Math.random() * .013, trail: [] }); }

    function scheduleShoot() {
      if (!isTabActive) return;
      shootTimeoutId = setTimeout(function () {
        if (isTabActive) spawnShoot();
        scheduleShoot();
      }, 600 + Math.random() * 1000);
    }
    scheduleShoot(); spawnShoot(); spawnShoot(); spawnShoot();

{% include head/scene-fireworks.html %}

    var SHIP_SMOKE = [];
    var SHIP_WIND = [];
    var shipBaseX = -300;

    document.addEventListener('click', function (ev) {
      if (!ev.target.closest('a,button,.page__inner-wrap,.sidebar,.masthead,.book-container,#an-overlay')) {
        var isDay = themeT > 0.5;
        var clickedTree = false;

        if (isDay && sceneQuality !== 'lite' && casA > 0.4) {
          var slack = (lastPointerType === 'touch' || lastPointerType === 'pen' || isTouch) ? 24 : 12;
          var treeHit = hitTestCherryTrees(ev.clientX, ev.clientY, slack);
          if (treeHit) {
            clickedTree = true;
            var reduced = isReducedMotion();
            if (!reduced) {
              var pushDir = ev.clientX >= treeHit.csx ? -1 : 1;
              if (treeHit.kind === 'trunk') {
                addTreeImpulse(treeHit.treeIdx, treeHit.lx, treeHit.ly, true, 0.95, 0, treeHit.treeIdx === 0 ? 1 : -1, 0.15);
              } else {
                addTreeImpulse(treeHit.treeIdx, treeHit.lx, treeHit.ly, false, 1.0, 0, pushDir, 0.35);
              }
            }
            if (treeHit.kind === 'trunk') {
              spawnCrownPetals(treeHit.treeIdx, reduced ? 8 : 30, false, 1);
            } else {
              var pCount = reduced ? (4 + Math.floor(Math.random() * 3)) : (10 + Math.floor(Math.random() * 9));
              spawnClusterPetals(treeHit, pCount);
            }
          }
        }

        if (!clickedTree) {
          if (!isDay) {
            if (ev.clientY > H * (H > W ? 0.65 : 0.82)) {
              if (sceneQuality === 'full' && window._river_fishes) {
                var sc = Math.max(W / 1280, H > W ? 1.2 : 0.4);
                var fTypes = ['koi', 'golden_carp', 'goby'];
                var rType = fTypes[Math.floor(Math.random() * fTypes.length)];
                window._river_fishes.push({
                  x: ev.clientX / W, y: ev.clientY, startY: ev.clientY,
                  vx: (Math.random() - 0.5) * 4 * sc, vy: -(5 + Math.random() * 4) * sc,
                  state: 'jumping', life: 1, type: rType
                });
              }
            } else {
              makeFW(ev.clientX, Math.max(ev.clientY - H * .08, H * .04));
            }
          }
          else if (sceneQuality !== 'lite' && casA > 0.3) {
            for (var k = 0; k < 15; k++) {
              FF.push({
                x: ev.clientX / W, y: ev.clientY / H,
                vx: (Math.random() - 0.5) * 0.01, vy: (Math.random() - 0.5) * 0.01 - 0.005,
                r: Math.random() * 2 + 1, hue: 320, ph: Math.random() * Math.PI * 2, sp: Math.random() * 2 + 1, isTemp: true
              });
            }
          }
        }
      }
    });

    function maxLoosePetals() { return (isTouch || W < 768) ? 70 : 120; }
    function countLoosePetals() {
      var n = 0;
      for (var i = 0; i < FF.length; i++) if (FF[i].type === 'petal') n++;
      return n;
    }

    function spawnPetalBurst(cx, cy) {
      if (sceneQuality === 'lite') return;
      var room = maxLoosePetals() - countLoosePetals();
      var count = Math.min(45, room);
      for (var k = 0; k < count; k++) {
        var angle = Math.random() * Math.PI * 2;
        var speed = Math.random() * 0.01 + 0.008;
        FF.push({
          x: cx / W + Math.cos(angle) * 0.03,
          y: cy / H - 0.3 + Math.random() * 0.15,
          vx: Math.cos(angle) * speed * 0.3 + (Math.random() > 0.5 ? 0.003 : -0.003),
          vy: Math.sin(angle) * speed * 0.1 + Math.random() * 0.005 + 0.003,
          r: Math.random() * 2 + 1.5,
          hue: 330,
          ph: Math.random() * Math.PI * 2,
          sp: Math.random() * 2 + 1,
          isTemp: true,
          type: 'petal',
          age: 0,
          maxAge: 4.5 + Math.random() * 2.5,
          rotX: Math.random() * Math.PI * 2,
          rotSpd: (Math.random() - 0.5) * 0.2,
          swayPhase: Math.random() * Math.PI * 2,
          swaySpd: Math.random() * 2 + 1
        });
      }
    }

    var VL = Array.from({ length: 50 }, function () { return { px: Math.random(), py: Math.random() * 14 - 4, r: .8 + Math.random() * 2.4, hue: [40, 50, 55, 200, 0, 280][Math.floor(Math.random() * 6)], ph: Math.random() * Math.PI * 2, sp: .4 + Math.random() * 1.2 }; });

    var FF = Array.from({ length: 60 }, function () {
      return { x: Math.random(), y: Math.random() * 0.18 + 0.82, vx: (Math.random() - 0.5) * 0.0006, vy: (Math.random() - 0.5) * 0.0006, r: Math.random() * 1.5 + 0.5, hue: Math.random() > 0.55 ? 60 : 160, ph: Math.random() * Math.PI * 2, sp: Math.random() * 1.5 + 0.5 };
    });

    function drawFireflies(a, t) {
      ctx.save(); ctx.globalAlpha = a;
      var nt = activeTime * 0.001;
      var aNight = Math.max(0, 1 - t * 1.5);
      var aDay = Math.max(0, (t - 0.2) * 1.25);

      var needAlphaFlip = Math.abs(t - 1) > 0.0001;
      for (var i = FF.length - 1; i >= 0; i--) {
        var f = FF[i];
        if (f.type === 'petal') {
          f.x += f.vx * frameScale; f.y += f.vy * frameScale;
          var sway = Math.sin(nt * (f.swaySpd || 2) + (f.swayPhase || 0)) * 0.0008;
          f.x += sway * frameScale; f.rotX = (f.rotX || 0) + (f.rotSpd || 0.05) * frameScale;
          if (f.maxAge) {
            f.age = (f.age || 0) + frameScale / 60;
            if (f.age >= f.maxAge) { FF.splice(i, 1); continue; }
          }
        } else {
          f.x += (f.vx + Math.sin(nt * f.sp + f.ph) * 0.0002) * frameScale;
          f.y += (f.vy + Math.cos(nt * f.sp * 0.8 + f.ph) * 0.0001) * frameScale;
        }

        var px = f.x * W, py = f.y * H;
        if (cY > H * 0.5) {
          var dx = px - cX, dy = py - cY;
          var d2 = dx * dx + dy * dy;
          if (d2 < 22500 && d2 > 0) {
            var dist = Math.sqrt(d2);
            var force = (150 - dist) / 150;
            f.x += (dx / dist) * force * 0.008 * frameScale; f.y += (dy / dist) * force * 0.008 * frameScale;
          }
        }

        if (!f.isTemp) {
          if (f.x < 0) f.x = 1; if (f.x > 1) f.x = 0;
          if (f.y < 0.82) f.y = 1; if (f.y > 1) f.y = 0.82;
        } else {
          if (f.y < 0 || f.x < 0 || f.x > 1 || f.y > 1) { FF.splice(i, 1); continue; }
        }

        px = f.x * W; py = f.y * H;
        var br = 0.2 + 0.8 * Math.abs(Math.sin(nt * f.sp * 2 + f.ph));

        if (aNight > 0 && f.type !== 'petal') {
          if (!f._glow) {
            var r5 = f.r * 5;
            var fg = ctx.createRadialGradient(0, 0, 0, 0, 0, r5);
            fg.addColorStop(0, 'hsla(' + f.hue + ', 90%, 65%, 1)');
            fg.addColorStop(1, 'transparent');
            f._glow = fg;
            f._r5 = r5;
            f._core = 'hsl(' + f.hue + ', 100%, 85%)';
          }
          ctx.save();
          ctx.translate(px, py);
          ctx.globalAlpha = a * br * 0.6 * aNight;
          ctx.fillStyle = f._glow; ctx.beginPath(); ctx.arc(0, 0, f._r5, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
          ctx.globalAlpha = a * br * aNight;
          ctx.fillStyle = f._core;
          ctx.beginPath(); ctx.arc(px, py, f.r, 0, Math.PI * 2); ctx.fill();
          if (aDay > 0 || needAlphaFlip) ctx.globalAlpha = a;
        }

        if (aDay > 0) {
          if (f.type === 'petal') {
            var lifeFade = f.maxAge ? Math.max(0, Math.min(1, (f.maxAge - f.age) / 1.0)) : 1;
            var edgeFade = Math.min(1, (1 - f.y) * 4, Math.min(f.x, 1 - f.x) * 12);
            var petalAlpha = aDay * (f.isTemp ? Math.max(0, Math.min(lifeFade, edgeFade)) : 1);
            var flip = Math.cos(f.rotX);
            ctx.fillStyle = 'rgba(255, 182, 193, ' + petalAlpha + ')';
            ctx.save(); ctx.translate(px, py); ctx.rotate(nt * f.sp * 2 + f.ph); ctx.scale(1, flip);
            ctx.beginPath(); ctx.moveTo(0, -f.r * 2); ctx.quadraticCurveTo(f.r * 1.5, 0, 0, f.r * 2); ctx.quadraticCurveTo(-f.r * 1.5, 0, 0, -f.r * 2); ctx.fill();
            ctx.restore();
          } else {
            var flap = Math.abs(Math.sin(nt * 12 * f.sp + f.ph));
            ctx.fillStyle = f.hue > 100 ? 'rgba(255, 182, 193, ' + aDay + ')' : 'rgba(255, 228, 225, ' + aDay + ')';
            if (f.isTemp) ctx.fillStyle = 'rgba(255, 255, 255, ' + aDay + ')';
            ctx.save(); ctx.translate(px, py); ctx.rotate(Math.sin(nt * f.sp) * 0.5); ctx.scale(flap + 0.3, 1);
            ctx.beginPath(); ctx.ellipse(-3 * f.r, 0, 3 * f.r, 5 * f.r, Math.PI / 6, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.ellipse(3 * f.r, 0, 3 * f.r, 5 * f.r, -Math.PI / 6, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
          }
        }
      }
      ctx.restore();
    }

    var MIST_LAYERS_FRONT = [
      { y: 0.82, amp: 0.035, spd: 0.6, wv: 2.2, cN: '#8a6a1c', cD: '#ffffff', grad: null, key: '' },
      { y: 0.88, amp: 0.045, spd: -0.4, wv: 1.5, cN: '#645096', cD: '#f0f8ff', grad: null, key: '' }
    ];
    var MIST_LAYERS_BACK = [
      { y: 0.78, amp: 0.03, spd: -0.2, wv: 2.5, cN: '#181228', cD: '#ffffff', grad: null, key: '' }
    ];
    function drawMist(a, isFront, t) {
      ctx.save(); ctx.globalAlpha = a;
      var time = activeTime * 0.0003;
      var mistLayers = isFront ? MIST_LAYERS_FRONT : MIST_LAYERS_BACK;
      var gKey = H + '|' + t;
      var checkPtr = cY > H * 0.5;

      for (var li = 0; li < mistLayers.length; li++) {
        var m = mistLayers[li];
        var baseY = m.y * H;
        ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, baseY);
        for (var x = 0; x <= W; x += 30) {
          var pct = x / W;
          var wave1 = Math.sin(pct * Math.PI * m.wv + time * m.spd) * m.amp * H;
          var wave2 = Math.sin(pct * Math.PI * m.wv * 2 - time * m.spd * 1.5) * (m.amp * 0.5) * H;
          var waveFinalY = baseY + wave1 + wave2;
          if (checkPtr) {
            var distX = Math.abs(x - cX);
            if (distX < 250) {
              var dent = Math.pow(Math.cos((distX / 250) * (Math.PI / 2)), 2) * 80;
              waveFinalY += dent;
            }
          }
          ctx.lineTo(x, waveFinalY);
        }
        ctx.lineTo(W, H); ctx.closePath();
        if (m.key !== gKey) {
          var col = lerpCCached(m.cN, m.cD, t);
          var grad = ctx.createLinearGradient(0, baseY - H * 0.15, 0, H);
          grad.addColorStop(0, 'rgba(' + col + ', 0)'); grad.addColorStop(0.4, 'rgba(' + col + ', 0.06)'); grad.addColorStop(1, 'rgba(' + col + ', 0.12)');
          m.grad = grad;
          m.key = gKey;
        }
        ctx.fillStyle = m.grad; ctx.fill();
      }
      ctx.restore();
    }

    // mountains: four ridge layers of sine waves plus noise, with lit crests, mist, and a pagoda on the second layer
    // points are [xFrac, yFrac] fractions, so every ridge goes through the same mobile scaling
    var MTN_COLORS = [
      { nTop: '#3a5a8c', nBot: '#4c709e', dTop: '#8cbcd1', dBot: '#c6e8f5' },
      { nTop: '#274372', nBot: '#38598a', dTop: '#68a1b5', dBot: '#8cbcd1' },
      { nTop: '#1a3059', nBot: '#264270', dTop: '#419084', dBot: '#8cc4b6' },
      { nTop: '#11213f', nBot: '#182c50', dTop: '#267059', dBot: '#5aa388' }
    ];
    var MTN_MIST_NIGHT = '#33557f', MTN_MIST_DAY = '#dff2f7';
    var MTN_LAYERS = null, MTN_MVW = 0;
    var MTN_PAGODA = { xFrac: 0, yFrac: 0, exists: false };

    function genMtnLayers(MVW) {
      var configs = [
        { baseY: 0.35, amp: 0.08, f1: 1.5, f2: 2.3, p: 0.0, detail: 0.15, lift: 0.07 },
        { baseY: 0.48, amp: 0.11, f1: 2.1, f2: 3.7, p: 2.5, detail: 0.12, lift: 0.07 }, // this ridge carries the Thien Mu pagoda
        { baseY: 0.62, amp: 0.14, f1: 1.8, f2: 3.1, p: 4.2, detail: 0.10, lift: 0.06 },
        { baseY: 0.78, amp: 0.16, f1: 1.2, f2: 2.5, p: 1.1, detail: 0.08, lift: 0.05 }
      ];
      var layers = [], lightAt = (skyLightX() + (MVW - W) / 2) / MVW;
      MTN_PAGODA.exists = false;
      configs.forEach(function (cfg, index) {
        var points = [];
        var step = Math.max(5, MVW / 300);
        for (var x = 0; x <= MVW + step; x += step) {
          var nx = MVW > 0 ? x / MVW : 0;
          var wave1 = Math.sin(nx * Math.PI * 2 * cfg.f1 + cfg.p);
          var wave2 = Math.cos(nx * Math.PI * 2 * cfg.f2 + cfg.p * 1.5);
          var noise1 = Math.sin(nx * Math.PI * 2 * cfg.f1 * 5) * cfg.detail;
          var microNoise = Math.cos(nx * Math.PI * 2 * cfg.f1 * 18) * (cfg.detail * 0.3);
          var yFrac = cfg.baseY - wave1 * cfg.amp - wave2 * (cfg.amp * 0.5) - noise1 * cfg.amp - microNoise * cfg.amp;
          // the two sides climb toward the screen edges and the middle stays low, so the ranges frame the gate
          yFrac -= cfg.lift * Math.pow(Math.abs(nx * 2 - 1), 1.6);
          // the two far ridges dip under the sun and the moon, so both hang free in the sky
          if (index < 2) yFrac += (index ? 0.07 : 0.17) * Math.exp(-Math.pow((nx - lightAt) / 0.11, 2));
          points.push([x / MVW, yFrac]);
        }
        layers.push(points);
        if (index === 1) {
          var targetX = 0.63, searchRange = 0.05, peakYFrac = 99, peakXFrac = 0;
          points.forEach(function (pt) {
            if (pt[0] > targetX - searchRange && pt[0] < targetX + searchRange && pt[1] < peakYFrac) {
              peakYFrac = pt[1]; peakXFrac = pt[0];
            }
          });
          if (peakYFrac !== 99) { MTN_PAGODA = { xFrac: peakXFrac, yFrac: peakYFrac, exists: true }; }
        }
      });
      return layers;
    }

    // Phuoc Duyen tower of Thien Mu: seven square tiers that narrow toward the top, on a low plinth
    function drawMtnPagoda(cx, cy, color, t, MVW) {
      var ps = Math.max(MVW / 1280, 0.5) * 1.25;
      ctx.shadowBlur = 12 * ps * S;
      ctx.shadowColor = 'rgba(255,200,100,' + (0.35 * (1 - t)) + ')';
      ctx.fillStyle = color;
      ctx.fillRect(cx - 9 * ps, cy - 2 * ps, 18 * ps, 2.4 * ps);
      var y = cy - 2 * ps;
      for (var tier = 0; tier < 7; tier++) {
        var w = (11.5 - tier * 1.15) * ps, bodyH = 4.4 * ps, eave = w + 3.2 * ps;
        ctx.fillRect(cx - w / 2, y - bodyH, w, bodyH);
        ctx.beginPath();
        ctx.moveTo(cx - eave / 2 - 1.2 * ps, y - bodyH + 0.4 * ps);
        ctx.lineTo(cx + eave / 2 + 1.2 * ps, y - bodyH + 0.4 * ps);
        ctx.lineTo(cx + eave / 2, y - bodyH - 1.4 * ps);
        ctx.lineTo(cx - eave / 2, y - bodyH - 1.4 * ps);
        ctx.closePath();
        ctx.fill();
        y -= bodyH + 1.2 * ps;
      }
      ctx.fillRect(cx - 0.7 * ps, y - 7 * ps, 1.4 * ps, 7 * ps);
      ctx.beginPath(); ctx.arc(cx, y - 7.6 * ps, 1.3 * ps, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    }

    function drawMtnMist(layerIndex, mScale, yOffset, MVW, t) {
      var nt = activeTime * 0.001;
      var mistColorRGB = lerpC(MTN_MIST_NIGHT, MTN_MIST_DAY, t);
      var mistY = (0.45 + layerIndex * 0.14) * H * mScale + yOffset;
      var mistAmp = H * 0.045 * mScale;
      var mistSpeed = nt * (0.4 + layerIndex * 0.2);
      var step = Math.max(8, MVW / 60);

      ctx.beginPath(); ctx.moveTo(0, H);
      for (var x = 0; x <= MVW; x += step) {
        var nx = x / MVW;
        var wave1 = Math.sin(nx * Math.PI * 2.5 + mistSpeed) * mistAmp;
        var wave2 = Math.cos(nx * Math.PI * 4.5 - mistSpeed * 1.5) * (mistAmp * 0.4);
        ctx.lineTo(x, mistY + wave1 + wave2);
      }
      ctx.lineTo(MVW, H); ctx.closePath();

      var mistGrad = ctx.createLinearGradient(0, mistY - mistAmp * 2.5, 0, H);
      mistGrad.addColorStop(0, 'rgba(' + mistColorRGB + ',0)');
      mistGrad.addColorStop(0.4, 'rgba(' + mistColorRGB + ',0.25)');
      mistGrad.addColorStop(1, 'rgba(' + mistColorRGB + ',0.65)');
      ctx.fillStyle = mistGrad;
      // 'screen' forces a GPU readback, so an additive glow at night cross fades into a plain alpha blend by day
      var baseAlpha = ctx.globalAlpha;
      if (t < 0.98) {
        ctx.globalAlpha = baseAlpha * (t > 0.02 ? 1 - t : 1);
        ctx.globalCompositeOperation = 'lighter';
        ctx.fill();
      }
      if (t > 0.02) {
        ctx.globalAlpha = baseAlpha * (t < 0.98 ? t : 1);
        ctx.globalCompositeOperation = 'source-over';
        ctx.fill();
      }
      ctx.globalAlpha = baseAlpha;
      ctx.globalCompositeOperation = 'source-over';
    }

    // at the foot of the page the night sky turns from indigo to a moonlit blue behind the ridges
    var NIGHT_SKY = { grad: null, h: 0 };
    function drawNightHorizon(a) {
      var h = H * (H > W ? 0.62 : 0.6);
      if (NIGHT_SKY.h !== h) {
        NIGHT_SKY.h = h;
        var g = NIGHT_SKY.grad = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, 'rgba(16,30,78,0.55)'); g.addColorStop(0.35, 'rgba(28,58,122,0.75)'); g.addColorStop(0.68, 'rgba(62,112,172,0.9)'); g.addColorStop(0.86, 'rgba(120,164,206,0.85)'); g.addColorStop(1, 'rgba(120,164,206,0)');
      }
      ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = NIGHT_SKY.grad; ctx.fillRect(0, 0, W, h);
      ctx.restore();
    }

    // where the sun and the moon rest across the page, so ridges, grass, blossoms and water are lit from the same side
    function skyLightX() {
      return W < 768 ? W - 85 : W - Math.max(65, Math.min(110, Math.min(W, H) * 0.11)) * 2.2;
    }

    // each ridge layer is painted once for night and once for day, then the two pictures fade
    var MTN_CACHE = [], MTN_CACHE_KEY = '';
    var MTN_CACHE_MARGIN = 80;

    function paintMtnLayer(i, MVW, peakY, t, top) {
      var pts = MTN_LAYERS[i];
      var c = MTN_COLORS[i];
      var cTop = lerpC(c.nTop, c.dTop, t), cBot = lerpC(c.nBot, c.dBot, t);

      var minY = 1e9;
      for (var k = 0; k < pts.length; k++) { var yy = peakY(pts[k]); if (yy < minY) minY = yy; }

      var mGrad = ctx.createLinearGradient(0, minY, 0, H);
      mGrad.addColorStop(0, 'rgb(' + cTop + ')'); mGrad.addColorStop(1, 'rgb(' + cBot + ')');
      ctx.fillStyle = mGrad;
      ctx.beginPath();
      ctx.moveTo(pts[0][0] * MVW, H);
      ctx.lineTo(pts[0][0] * MVW, peakY(pts[0]));
      for (var j = 1; j < pts.length; j++) {
        var xc = (pts[j - 1][0] * MVW + pts[j][0] * MVW) / 2;
        var yc = (peakY(pts[j - 1]) + peakY(pts[j])) / 2;
        ctx.quadraticCurveTo(pts[j - 1][0] * MVW, peakY(pts[j - 1]), xc, yc);
      }
      ctx.lineTo(pts[pts.length - 1][0] * MVW, peakY(pts[pts.length - 1]));
      ctx.lineTo(MVW, H);
      ctx.closePath();
      ctx.fill();

      // pale mist settles in the valley, so each ridge stays apart from the one behind it
      ctx.save();
      ctx.clip();
      var valley;
      if (t > 0.5) {
        // by day the mist lies just under each crest, where the darker ridge in front can stand out against it
        valley = ctx.createLinearGradient(0, minY + H * 0.03, 0, minY + H * 0.34);
        valley.addColorStop(0, 'rgba(220,239,246,0)');
        valley.addColorStop(1, 'rgba(220,239,246,' + (i < 3 ? 0.5 - i * 0.08 : 0.18) + ')');
      } else {
        valley = ctx.createLinearGradient(0, minY + (H - minY) * 0.35, 0, H);
        valley.addColorStop(0, 'rgba(186,198,220,0)');
        valley.addColorStop(0.55, 'rgba(186,198,220,0.1)');
        valley.addColorStop(1, 'rgba(186,198,220,0.04)');
      }
      ctx.fillStyle = valley;
      ctx.fillRect(0, minY, MVW, H - minY);
      ctx.restore();

      // the slopes nearest the sun or the moon catch its light, and the far ridges catch the most
      var lightX = skyLightX() + (MVW - W) / 2, lightR = Math.max(W * 0.46, 260), near = 1 - i * 0.2;
      var tone = t > 0.5 ? '255,236,190,' : '190,214,255,';
      var slope = ctx.createRadialGradient(lightX, minY, 0, lightX, minY, lightR);
      slope.addColorStop(0, 'rgba(' + tone + (t > 0.5 ? 0.2 : 0.22) * near + ')');
      slope.addColorStop(0.45, 'rgba(' + tone + 0.08 * near + ')');
      slope.addColorStop(1, 'rgba(' + tone + '0)');
      ctx.fillStyle = slope;
      ctx.fill();

      // lit rim that sharpens the crest
      ctx.strokeStyle = 'rgba(210,226,255,' + (0.28 + 0.12 * t) + ')';
      ctx.lineWidth = 1.15;
      ctx.stroke();
      // the nearest crest carries firs, so only the three behind it get a bright edge
      if (i < 3) {
        var crest = ctx.createLinearGradient(lightX - lightR, 0, lightX + lightR, 0);
        crest.addColorStop(0, 'rgba(' + tone + '0)');
        crest.addColorStop(0.5, 'rgba(' + tone + 0.85 * near + ')');
        crest.addColorStop(1, 'rgba(' + tone + '0)');
        ctx.strokeStyle = crest;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      // small firs stand in loose groups on the nearest crest, with bare stretches between them
      if (i === 3) {
        ctx.fillStyle = 'rgb(' + cTop + ')';
        for (var j = 1; j < pts.length - 1; j++) {
          if (prand(Math.floor(j / 3) * 5.3 + 2) < 0.6) continue;
          var ax = (pts[j - 1][0] + pts[j][0]) / 2 * MVW, ay = (peakY(pts[j - 1]) + peakY(pts[j])) / 2;
          var bx = pts[j][0] * MVW, by = peakY(pts[j]);
          var ex = (pts[j][0] + pts[j + 1][0]) / 2 * MVW, ey = (by + peakY(pts[j + 1])) / 2;
          for (var f = 0; f < 3; f++) {
            var u = (f + prand(j * 7.1 + f)) / 3, v = 1 - u;
            var tx = v * v * ax + 2 * v * u * bx + u * u * ex, ty = v * v * ay + 2 * v * u * by + u * u * ey + 1;
            var th = 5 + prand(j * 3.1 + f * 1.9) * 8, tw = th * 0.24;
            ctx.beginPath();
            ctx.moveTo(tx, ty - th); ctx.lineTo(tx + tw * 0.7, ty - th * 0.45); ctx.lineTo(tx + tw * 0.35, ty - th * 0.45);
            ctx.lineTo(tx + tw, ty); ctx.lineTo(tx - tw, ty); ctx.lineTo(tx - tw * 0.35, ty - th * 0.45); ctx.lineTo(tx - tw * 0.7, ty - th * 0.45);
            ctx.closePath(); ctx.fill();
          }
        }
      }

      // the pagoda stands on the second ridge, in front of the far range
      if (i === 1 && MTN_PAGODA.exists) {
        // darker than the ridge it stands on, by day and by night
        var pc = cTop.split(','), pk = t > 0.5 ? 0.72 : 0.5;
        var pagodaColor = 'rgb(' + Math.min(255, Math.round(pc[0] * pk)) + ',' + Math.min(255, Math.round(pc[1] * pk)) + ',' + Math.min(255, Math.round(pc[2] * pk)) + ')';
        drawMtnPagoda(MTN_PAGODA.xFrac * MVW, peakY([0, MTN_PAGODA.yFrac]), pagodaColor, t, MVW);
      }
      return minY;
    }

    function paintMtnStill(c, which, tt, i, MVW, peakY, visX, visW, ch) {
      fitBuffer(c[which], visW, ch);
      var screenCtx = ctx;
      ctx = c[which].getContext('2d');
      try {
        paintOn(ctx);
        ctx.clearRect(0, 0, visW, ch);
        ctx.translate(-visX, -c.top);
        paintMtnLayer(i, MVW, peakY, tt, c.top);
      } finally {
        ctx = screenCtx;
      }
      c[which + 'On'] = true;
    }

    function drawMtns(a, t) {
      ctx.save(); ctx.globalAlpha = a;
      var isMobilePortrait = W < 768 && H > W;
      var mScale = isMobilePortrait ? 0.65 : (W < 768 ? 0.45 : 0.85);
      var MVW = W < 768 ? 900 : W;
      var yOffset = isMobilePortrait ? H * 0.12 : (W < 768 ? H * 0.32 : 0);
      var minPeakY = isMobilePortrait ? H * 0.20 : 0; // hard limit: on a portrait phone no peak rises into the top 20% of the screen
      function peakY(p) { var y = p[1] * H * mScale + yOffset; return minPeakY ? Math.max(y, minPeakY) : y; }

      if (!MTN_LAYERS || MTN_MVW !== MVW) { MTN_LAYERS = genMtnLayers(MVW); MTN_MVW = MVW; }

      var cacheKey = W + 'x' + H + ':' + MVW + ':' + S;
      // empty the ridge pictures before a size change, or their buffers stay in memory
      if (MTN_CACHE_KEY !== cacheKey) {
        for (var mi = 0; mi < MTN_CACHE.length; mi++) {
          var oldM = MTN_CACHE[mi];
          if (!oldM) continue;
          oldM.night.width = oldM.night.height = 0;
          oldM.day.width = oldM.day.height = 0;
        }
        MTN_CACHE = [];
        MTN_CACHE_KEY = cacheKey;
      }

      ctx.translate((W - MVW) / 2, 0);
      // a phone paints a 900 CSS pixel mountain strip, so the cache keeps only the slice that can appear on screen
      var visX = Math.max(0, Math.floor((MVW - W) / 2));
      var visW = Math.min(Math.ceil(MVW), Math.ceil(W));

      for (var i = 0; i < MTN_LAYERS.length; i++) {
        var c = MTN_CACHE[i];
        if (!c) {
          c = MTN_CACHE[i] = { night: document.createElement('canvas'), day: document.createElement('canvas'), nightOn: false, dayOn: false, top: 0, w: 0, h: 0, s: 0 };
        }
        var layerTop = 1e9, pts = MTN_LAYERS[i];
        for (var k = 0; k < pts.length; k++) { var yy = peakY(pts[k]); if (yy < layerTop) layerTop = yy; }
        c.top = Math.max(0, Math.floor(layerTop) - MTN_CACHE_MARGIN);
        var ch = Math.max(1, Math.ceil(H) - c.top);
        if (c.w !== visW || c.h !== ch || c.s !== S) {
          c.night.width = c.night.height = 0; c.day.width = c.day.height = 0;
          c.nightOn = false; c.dayOn = false;
          c.w = visW; c.h = ch; c.s = S;
        }
        if (t < 1 && !c.nightOn) paintMtnStill(c, 'night', 0, i, MVW, peakY, visX, visW, ch);
        if (t > 0 && !c.dayOn) paintMtnStill(c, 'day', 1, i, MVW, peakY, visX, visW, ch);
        stampFade(c.night, c.day, t, a, visX, c.top, visW, c.h);
        // the unused still picture is released once the fade has settled
        if (t === 0 && c.dayOn) { c.day.width = c.day.height = 0; c.dayOn = false; }
        if (t === 1 && c.nightOn) { c.night.width = c.night.height = 0; c.nightOn = false; }

        // mist drifting between the layers
        if (i < MTN_LAYERS.length - 1 && sceneQuality !== 'lite') { drawMtnMist(i, mScale, yOffset, MVW, t); }
      }

      ctx.restore();
    }

    function drawForest(a, t) {
      ctx.save(); ctx.globalAlpha = a;
      ctx.fillStyle = 'rgb(' + lerpC('#0a0e1a', '#3d7c47', t) + ')'; ctx.fillRect(0, H * .86, W, H * .14);
      function tree(px, py, tw, th) {
        ctx.fillStyle = 'rgb(' + lerpC('#070518', '#2d5a27', t) + ')';
        ctx.fillRect(px - tw * .08, py, tw * .16, th * .3);
        [[0, .3, .52, .9], [-.12, .08, .62, .52], [-.2, -.02, .7, .32]].forEach(function (p) { ctx.beginPath(); ctx.moveTo(px + p[0] * tw, py + p[1] * th); ctx.lineTo(px, py - p[3] * th); ctx.lineTo(px - p[0] * tw - p[2] * tw, py + p[1] * th); ctx.closePath(); ctx.fill(); });
      }
      [[.02, .86, 26, 52], [.055, .85, 20, 46], [.09, .86, 28, 58], [.13, .855, 22, 48], [.17, .85, 24, 50], [.22, .86, 19, 42], [.27, .855, 26, 54], [.31, .86, 21, 45], [.36, .855, 28, 56], [.40, .86, 22, 48], [.45, .855, 25, 50], [.49, .86, 19, 42], [.54, .855, 26, 52], [.58, .86, 20, 44], [.63, .855, 28, 56], [.67, .86, 22, 48], [.72, .855, 24, 50], [.76, .86, 19, 42], [.81, .855, 26, 54], [.85, .86, 21, 45], [.89, .855, 28, 56], [.93, .86, 22, 48], [.97, .855, 22, 48]].forEach(function (p) { tree(p[0] * W, p[1] * H, p[2], p[3]); });
      ctx.restore();
    }

    // Hue Imperial City: Ngo Mon gate and the citadel walls
{% include head/scene-castle.html %}
    // flower meadow data
    var FLOWERS = (function () {
      var types = ['poppy', 'lavender', 'cosmos', 'daisy', 'buttercup', 'bluebell'];
      return Array.from({ length: 220 }, function () {
        return {
          x: Math.random(), layer: Math.random(),
          ph: Math.random() * Math.PI * 2,
          s: 0.35 + Math.random() * 0.65,
          type: types[Math.floor(Math.random() * types.length)],
          sp: 0.5 + Math.random() * 1.5
        };
      });
    })();

    var FLOWERS_BY_DEPTH = FLOWERS.slice().sort(function (fa, fb) { return fa.layer - fb.layer; });

    var GRASS = Array.from({ length: 360 }, function () {
      return {
        x: Math.random(), layer: Math.random(),
        h: 10 + Math.random() * 22,
        ph: Math.random() * Math.PI * 2,
        hue: 88 + Math.random() * 55,
        sat: 35 + Math.random() * 30
      };
    });

    var MPETALS = Array.from({ length: 50 }, function () {
      return {
        x: Math.random(), y: Math.random(),
        ph: Math.random() * Math.PI * 2,
        r: 1.5 + Math.random() * 2.5,
        hue: Math.random() < 0.6 ? 310 + Math.random() * 40 : 40 + Math.random() * 30,
        sp: 0.3 + Math.random() * 0.7
      };
    });

    var MEADOW_CACHE = null;
    var MEADOW_GROUND = { cv: document.createElement('canvas'), w: 0, h: 0, s: 0, y0: 0 };

    // hills and the path do not sway, so they are painted once for the window size
    // shade that seats the wall and the trees on the grass, painted into the still ground
    function paintMeadowShade(c, bY, mH, trees) {
      c.save();
      c.globalCompositeOperation = 'source-atop';
      var foot = c.createLinearGradient(0, bY - mH * 0.04, 0, bY + mH * 0.26);
      foot.addColorStop(0, 'rgba(14,52,44,0.5)'); foot.addColorStop(0.4, 'rgba(14,52,44,0.2)'); foot.addColorStop(1, 'rgba(14,52,44,0)');
      c.fillStyle = foot;
      c.fillRect(0, bY - mH * 0.3, W, mH * 0.6);
      if (trees) {
        // soft shade under each canopy, leaning away from the sun
        var narrow = W < 768 && H > W, reach = Math.min(W, H) * (narrow ? 0.34 : 0.4);
        [[0.05, 1], [0.95, -1]].forEach(function (tr) {
          var mx = tr[0] * W + tr[1] * reach * 0.42 - reach * 0.12, my = bY + mH * (narrow ? 0.72 : 0.6);
          var pool = c.createRadialGradient(0, 0, 0, 0, 0, reach);
          pool.addColorStop(0, 'rgba(12,54,40,0.34)'); pool.addColorStop(0.55, 'rgba(12,54,40,0.2)'); pool.addColorStop(1, 'rgba(12,54,40,0)');
          c.save(); c.translate(mx, my); c.scale(1, 0.3); c.fillStyle = pool; c.fillRect(-reach, -reach, reach * 2, reach * 2); c.restore();
        });
      }
      c.restore();
    }

    // petals that have come to rest under the two cherry trees, thickest near the trunk
    function paintFallenPetals(c, bY, mH) {
      var narrow = W < 768 && H > W, reach = Math.min(W, H) * (narrow ? 0.4 : 0.5), size = cherryScale();
      for (var i = 0; i < 170; i++) {
        var side = i % 2 ? 1 : -1, far = Math.pow(prand(i * 3.1 + 1), 1.4), turn = prand(i * 5.7 + 2) * 6.283;
        var px = (side > 0 ? 0.05 : 0.95) * W + side * reach * 0.35 + Math.cos(turn) * far * reach;
        var py = bY + mH * (narrow ? 0.7 : 0.62) + Math.sin(turn) * far * mH * 0.34, near = (py - bY) / mH;
        if (near < 0.12) continue;
        c.fillStyle = prand(i + 0.4) > 0.5 ? 'rgba(255,214,224,0.8)' : 'rgba(244,170,192,0.75)';
        c.beginPath(); c.ellipse(px, py, (1.6 + 2.6 * near) * size, (0.8 + 1.2 * near) * size, prand(i + 0.9) * 0.8 - 0.4, 0, 6.283); c.fill();
      }
    }

    function ensureMeadowGround() {
      var bY = H * (H > W ? 0.65 : 0.82), mH = H - bY;
      var y0 = Math.max(0, Math.floor(bY - mH * 0.4));
      // light mode draws no trees, so its ground carries no tree shade
      var trees = sceneQuality !== 'lite';
      if (MEADOW_GROUND.w === W && MEADOW_GROUND.h === H && MEADOW_GROUND.s === S && MEADOW_GROUND.y0 === y0 && MEADOW_GROUND.trees === trees) return;
      MEADOW_GROUND.trees = trees;
      fitBuffer(MEADOW_GROUND.cv, W, Math.max(1, Math.ceil(H - y0)));
      MEADOW_GROUND.w = W; MEADOW_GROUND.h = H; MEADOW_GROUND.s = S; MEADOW_GROUND.y0 = y0;
      var c = MEADOW_GROUND.cv.getContext('2d');
      paintOn(c);
      c.clearRect(0, 0, W, Math.max(1, Math.ceil(H - y0)));
      c.translate(0, -y0);
      var hills = [
        { yOff: 0.04, amp: 0.07, wv: 3.2, c0: '#9ccb78', c1: '#69a852', op: 0.70 },
        { yOff: 0.20, amp: 0.06, wv: 2.6, c0: '#6cad4e', c1: '#3f8036', op: 0.83 },
        { yOff: 0.37, amp: 0.045, wv: 4.1, c0: '#52963e', c1: '#296427', op: 0.94 }
      ];
      hills.forEach(function (hd) {
        var baseY = bY + mH * hd.yOff;
        c.beginPath(); c.moveTo(0, H); c.lineTo(0, baseY);
        for (var xi = 0; xi <= 50; xi++) {
          var xp = xi / 50 * W;
          var wave = Math.sin(xp / W * Math.PI * hd.wv) * mH * hd.amp
            + Math.sin(xp / W * Math.PI * hd.wv * 1.7 + 1.2) * mH * hd.amp * 0.38;
          c.lineTo(xp, baseY + wave);
        }
        c.lineTo(W, H); c.closePath();
        var hg = c.createLinearGradient(0, baseY, 0, H);
        hg.addColorStop(0, hd.c0); hg.addColorStop(1, hd.c1);
        c.fillStyle = hg; c.globalAlpha = hd.op; c.fill();
      });
      c.globalAlpha = 1;
      var pathMob = W < 768, pathS = Math.max((pathMob ? 900 : W) / 1280, pathMob ? 0.9 : .4) * 1.1 * (pathMob ? 1.25 : 1);
      var pathTop = bY + mH * 0.02, pathBot = bY + mH * 0.62, pw0 = 46 * pathS, pw1 = 150 * pathS;
      var pathG = c.createLinearGradient(0, pathTop, 0, pathBot);
      pathG.addColorStop(0, 'rgba(206,196,170,0.95)'); pathG.addColorStop(1, 'rgba(206,196,170,0)');
      c.fillStyle = pathG;
      c.beginPath();
      c.moveTo(W / 2 - pw0 / 2, pathTop); c.lineTo(W / 2 + pw0 / 2, pathTop);
      c.lineTo(W / 2 + pw1 / 2, pathBot); c.lineTo(W / 2 - pw1 / 2, pathBot);
      c.closePath(); c.fill();
      c.strokeStyle = 'rgba(120,108,84,1)'; c.lineWidth = Math.max(1, pathS);
      for (var pk = 1; pk < 7; pk++) {
        var pf = pk / 7, py2 = pathTop + (pathBot - pathTop) * pf * pf, pwid = pw0 + (pw1 - pw0) * (py2 - pathTop) / (pathBot - pathTop);
        c.globalAlpha = 0.32 * (1 - pf * 0.85);
        c.beginPath(); c.moveTo(W / 2 - pwid / 2, py2); c.lineTo(W / 2 + pwid / 2, py2); c.stroke();
      }
      c.globalAlpha = 1;
      // low sunlight crosses the grass from the side of the sun
      var sunX = skyLightX(), sunR = W * 0.85, sweep = c.createRadialGradient(0, 0, 0, 0, 0, sunR);
      sweep.addColorStop(0, 'rgba(238,240,160,0.3)'); sweep.addColorStop(0.5, 'rgba(226,236,150,0.1)'); sweep.addColorStop(1, 'rgba(226,236,150,0)');
      c.save(); c.globalCompositeOperation = 'source-atop'; c.translate(sunX, bY + mH * 0.2); c.scale(1, mH * 0.9 / sunR);
      c.fillStyle = sweep; c.fillRect(-sunR, -sunR, sunR * 2, sunR * 2); c.restore();
      paintMeadowShade(c, bY, mH, trees);
      if (trees) paintFallenPetals(c, bY, mH);
    }

    var GRASS_MID = GRASS.length >> 1;
    var MEADOW_LAYERS = {
      layers: [
        { cv: document.createElement('canvas'), cx: null },
        { cv: document.createElement('canvas'), cx: null },
        { cv: document.createElement('canvas'), cx: null }
      ],
      ready: false,
      dirty: true,
      turn: 0,
      w: 0, h: 0, s: 0,
      sw: 0, sh: 0, y0Px: 0
    };
    var _meadowGeoKey = '', _meadowColKey = '', _meadowMinY = 0;
    var FLOWER_TYPES = ['poppy', 'lavender', 'cosmos', 'daisy', 'buttercup', 'bluebell'];
    var FLOWER_ALPHA_BUCKETS = 4;
    var FLOWER_ATLAS = { cv: document.createElement('canvas'), key: '', refS: 1, ox: 0, oy: 0, cw: 0, ch: 0, sw: 0, sh: 0 };

    // packs all flower types and depth-opacity buckets into one shared texture
    function ensureFlowerAtlas(maxFsc) {
      var refS = Math.max(0.6, Math.ceil(maxFsc * 10) / 10);
      var key = refS + '|' + S;
      if (FLOWER_ATLAS.key === key) return;
      var ox = Math.ceil(22 * refS) + 2;
      var oy = Math.ceil(33 * refS) + 2;
      var cw = ox * 2, ch = oy * 2;
      FLOWER_ATLAS.key = key;
      FLOWER_ATLAS.refS = refS;
      FLOWER_ATLAS.ox = ox;
      FLOWER_ATLAS.oy = oy;
      FLOWER_ATLAS.cw = cw;
      FLOWER_ATLAS.ch = ch;
      FLOWER_ATLAS.sw = cw * S;
      FLOWER_ATLAS.sh = ch * S;
      fitBuffer(FLOWER_ATLAS.cv, cw * FLOWER_TYPES.length, ch * FLOWER_ALPHA_BUCKETS);
      var ac = FLOWER_ATLAS.cv.getContext('2d');
      for (var bi = 0; bi < FLOWER_ALPHA_BUCKETS; bi++) {
        var layer = (bi + 0.5) / FLOWER_ALPHA_BUCKETS;
        for (var ti = 0; ti < FLOWER_TYPES.length; ti++) {
          ac.setTransform(S, 0, 0, S, (ti * cw + ox) * S, (bi * ch + oy) * S);
          paintFlowerHead(ac, { type: FLOWER_TYPES[ti], layer: layer }, refS);
        }
      }
    }

    function assignFlowerSprite(fl, fsc) {
      var ti = FLOWER_TYPES.indexOf(fl.type);
      if (ti < 0) ti = FLOWER_TYPES.length - 1;
      var bi = Math.floor(fl.layer * FLOWER_ALPHA_BUCKETS);
      if (bi >= FLOWER_ALPHA_BUCKETS) bi = FLOWER_ALPHA_BUCKETS - 1;
      var k = fsc / FLOWER_ATLAS.refS;
      fl._fsx = ti * FLOWER_ATLAS.sw;
      fl._fsy = bi * FLOWER_ATLAS.sh;
      fl._fox = FLOWER_ATLAS.ox * k;
      fl._foy = FLOWER_ATLAS.oy * k;
      fl._fw2 = fl._fox * 2;
      fl._fh2 = fl._foy * 2;
    }

    // shrinks the three swaying meadow layer buffers when light mode turns off animation
    function clearMeadowLayers() {
      if (!MEADOW_LAYERS) return;
      for (var i = 0; i < MEADOW_LAYERS.layers.length; i++) {
        var cv = MEADOW_LAYERS.layers[i].cv;
        if (cv.width || cv.height) { cv.width = 0; cv.height = 0; }
      }
      MEADOW_LAYERS.ready = false;
      MEADOW_LAYERS.dirty = true;
      MEADOW_LAYERS.turn = 0;
      MEADOW_LAYERS.w = 0; MEADOW_LAYERS.h = 0; MEADOW_LAYERS.s = 0;
      MEADOW_LAYERS.sw = 0; MEADOW_LAYERS.sh = 0; MEADOW_LAYERS.y0Px = 0;
    }

    // caches meadow geometry, colors, flower head sprites and the highest unbent pixel row
    function ensureMeadowData(bY, mH, sc, geoKey, colKey, t) {
      var rebuildGeo = _meadowGeoKey !== geoKey;
      var rebuildCol = _meadowColKey !== colKey;
      if (rebuildGeo) { _meadowGeoKey = geoKey; _meadowMinY = H; }
      if (rebuildCol) { _meadowColKey = colKey; }
      if (!rebuildGeo && !rebuildCol) return false;

      for (var gi = 0; gi < GRASS.length; gi++) {
        var g = GRASS[gi];
        if (rebuildGeo) {
          var gsc = (0.4 + g.layer * 0.85) * sc;
          g._px = g.x * W;
          g._py = bY + g.layer * mH * 0.96;
          g._gh = g.h * gsc;
          g._swayBase = 5 * gsc;
          g._lw = (0.7 + g.layer * 1.3) * sc;
          g._lit = g.layer < 0.34 ? 28 : g.layer < 0.67 ? 34 : 40;
          g._baseA = 0.42 + g.layer * 0.48;
          var gTop = g._py - g._gh - g._lw * 0.5;
          if (gTop < _meadowMinY) _meadowMinY = gTop;
        }
        if (rebuildCol) {
          g._col = 'hsla(' + g.hue + ',' + g.sat + '%,' + g._lit + '%,' + (t * g._baseA) + ')';
        }
      }

      var maxFsc = 0;
      if (rebuildGeo) {
        for (var fi0 = 0; fi0 < FLOWERS_BY_DEPTH.length; fi0++) {
          var fl0 = FLOWERS_BY_DEPTH[fi0];
          var fsc0 = fl0.s * (0.22 + fl0.layer * 0.82) * sc;
          fl0._fsc = fsc0;
          if (fsc0 > maxFsc) maxFsc = fsc0;
        }
        ensureFlowerAtlas(maxFsc);
      }

      for (var fi = 0; fi < FLOWERS_BY_DEPTH.length; fi++) {
        var fl = FLOWERS_BY_DEPTH[fi];
        if (rebuildGeo) {
          var fsc = fl._fsc;
          fl._px = fl.x * W;
          fl._py = bY + fl.layer * mH * 0.88;
          fl._swayBase = 7 * fsc;
          fl._stemW = 1.2 * fsc;
          fl._stemBot = fl._py + 28 * fsc;
          fl._stemMid = fl._py + 13 * fsc;
          fl._baseA = 0.62 + fl.layer * 0.32;
          assignFlowerSprite(fl, fsc);
          var fTop = fl._py - fl._foy;
          var sTop = fl._py - fl._stemW * 0.5;
          if (sTop < fTop) fTop = sTop;
          if (fTop < _meadowMinY) _meadowMinY = fTop;
        }
        if (rebuildCol) {
          fl._stemCol = 'rgba(38,108,28,' + (t * fl._baseA * 0.88) + ')';
        }
      }

      if (rebuildGeo) {
        for (var pi = 0; pi < MPETALS.length; pi++) {
          var p = MPETALS[pi];
          p._rx = p.r * sc;
          p._ry = p.r * 0.45 * sc;
        }
      }
      return rebuildGeo;
    }

    // checks whether the pointer is close enough to bend any grass blade or flower
    function meadowPointerNear(bY, mH) {
      if (touchScrolls || cY <= H * 0.5) return false;
      if (cX < -110 || cX > W + 110) return false;
      var maxGrassY = bY + mH * 0.96 + 90;
      var maxFlowerY = bY + mH * 0.88 + 110;
      if (cY < bY - 110 || cY > (maxGrassY > maxFlowerY ? maxGrassY : maxFlowerY)) return false;
      for (var gi = 0; gi < GRASS.length; gi++) {
        var g = GRASS[gi];
        var dx = g._px - cX, dy = g._py - cY, d2 = dx * dx + dy * dy;
        if (d2 < 8100 && d2 > 0) return true;
      }
      for (var fi = 0; fi < FLOWERS_BY_DEPTH.length; fi++) {
        var fl = FLOWERS_BY_DEPTH[fi];
        var fdx = fl._px - cX, fdy = fl._py - cY, fd2 = fdx * fdx + fdy * fdy;
        if (fd2 < 12100 && fd2 > 0) return true;
      }
      return false;
    }

    function paintMeadowGrass(c, start, end, nt, checkPtr) {
      c.lineCap = 'round';
      for (var gi = start; gi < end; gi++) {
        var g = GRASS[gi];
        var px = g._px, py = g._py, gh = g._gh;
        var sway = Math.sin(nt * 1.1 + g.ph) * g._swayBase;
        if (checkPtr) {
          var dx = px - cX, dy = py - cY, d2 = dx * dx + dy * dy;
          if (d2 < 8100 && d2 > 0) sway += dx / Math.sqrt(d2) * 14;
        }
        c.strokeStyle = g._col;
        c.lineWidth = g._lw;
        c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(px + sway * 0.5, py - gh * 0.55, px + sway, py - gh); c.stroke();
      }
    }

    function paintMeadowFlowers(c, nt, checkPtr, stemA, headA) {
      var diffAlpha = Math.abs(headA - stemA) > 0.0001;
      c.lineCap = 'round';
      for (var fi = 0; fi < FLOWERS_BY_DEPTH.length; fi++) {
        var fl = FLOWERS_BY_DEPTH[fi];
        var fpx = fl._px, fpy = fl._py;
        var fsway = Math.sin(nt * fl.sp + fl.ph) * fl._swayBase;
        if (checkPtr) {
          var fdx = fpx - cX, fdy = fpy - cY, fd2 = fdx * fdx + fdy * fdy;
          if (fd2 < 12100 && fd2 > 0) fsway += fdx / Math.sqrt(fd2) * 18;
        }
        var fsx = fpx + fsway * 0.4;
        if (diffAlpha) c.globalAlpha = stemA;
        c.strokeStyle = fl._stemCol;
        c.lineWidth = fl._stemW;
        c.beginPath(); c.moveTo(fpx, fl._stemBot); c.quadraticCurveTo(fsx, fl._stemMid, fsx, fpy); c.stroke();
        if (diffAlpha) c.globalAlpha = headA;
        c.drawImage(FLOWER_ATLAS.cv, fl._fsx, fl._fsy, FLOWER_ATLAS.sw, FLOWER_ATLAS.sh, fsx - fl._fox, fpy - fl._foy, fl._fw2, fl._fh2);
      }
    }

    function paintMeadowLayer(idx, nt, sw, sh, y0Px) {
      var slot = MEADOW_LAYERS.layers[idx];
      var lc = slot.cx;
      if (!lc) { lc = slot.cx = slot.cv.getContext('2d'); }
      lc.setTransform(1, 0, 0, 1, 0, 0);
      lc.clearRect(0, 0, sw, sh);
      lc.setTransform(S, 0, 0, S, 0, -y0Px);
      lc.globalAlpha = 1;
      if (idx === 0) paintMeadowGrass(lc, 0, GRASS_MID, nt, false);
      else if (idx === 1) paintMeadowGrass(lc, GRASS_MID, GRASS.length, nt, false);
      else paintMeadowFlowers(lc, nt, false, 1, 1);
    }

    function drawMeadow(a, t) {
      if (t < 0.01) return;
      ctx.save();
      var bY = H * (H > W ? 0.65 : 0.82), mH = H - bY, nt = activeTime * 0.001;
      var sc = Math.max(W / 1280, H > W ? 1.2 : 0.4);
      var geoKey = W + '|' + H + '|' + S;
      var colKey = geoKey + '|' + t;
      ensureMeadowData(bY, mH, sc, geoKey, colKey, t);

      // hills and the royal path sit in a still picture; grass and flowers keep their sway
      ensureMeadowGround();
      var stemA = a * t, headA = stemA * t;
      ctx.globalAlpha = stemA;
      ctx.drawImage(MEADOW_GROUND.cv, 0, MEADOW_GROUND.y0, W, H - MEADOW_GROUND.y0);

      // draw directly while day and night fade or when the pointer bends a blade or flower
      var useDirect = t !== 1 || meadowPointerNear(bY, mH);
      if (useDirect) {
        MEADOW_LAYERS.dirty = true;
        var checkPtr = cY > H * 0.5;
        paintMeadowGrass(ctx, 0, GRASS.length, nt, checkPtr);
        paintMeadowFlowers(ctx, nt, checkPtr, stemA, headA);
      } else {
        var y0Px = Math.max(0, Math.floor(_meadowMinY * S) - 2);
        var sw = Math.max(1, Math.round(W * S));
        var sh = Math.max(1, Math.ceil(H * S) - y0Px);
        var needAll = !MEADOW_LAYERS.ready || MEADOW_LAYERS.dirty
          || MEADOW_LAYERS.w !== W || MEADOW_LAYERS.h !== H || MEADOW_LAYERS.s !== S
          || MEADOW_LAYERS.sw !== sw || MEADOW_LAYERS.sh !== sh || MEADOW_LAYERS.y0Px !== y0Px;
        if (needAll) {
          if (MEADOW_LAYERS.sw !== sw || MEADOW_LAYERS.sh !== sh) {
            for (var li = 0; li < MEADOW_LAYERS.layers.length; li++) {
              MEADOW_LAYERS.layers[li].cv.width = sw;
              MEADOW_LAYERS.layers[li].cv.height = sh;
            }
            MEADOW_LAYERS.sw = sw; MEADOW_LAYERS.sh = sh;
          }
          MEADOW_LAYERS.w = W; MEADOW_LAYERS.h = H; MEADOW_LAYERS.s = S; MEADOW_LAYERS.y0Px = y0Px;
          paintMeadowLayer(0, nt, sw, sh, y0Px);
          paintMeadowLayer(1, nt, sw, sh, y0Px);
          paintMeadowLayer(2, nt, sw, sh, y0Px);
          MEADOW_LAYERS.ready = true;
          MEADOW_LAYERS.dirty = false;
          MEADOW_LAYERS.turn = 0;
        } else {
          paintMeadowLayer(MEADOW_LAYERS.turn, nt, sw, sh, y0Px);
          MEADOW_LAYERS.turn = (MEADOW_LAYERS.turn + 1) % 3;
        }
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = stemA;
        ctx.drawImage(MEADOW_LAYERS.layers[0].cv, 0, y0Px);
        ctx.drawImage(MEADOW_LAYERS.layers[1].cv, 0, y0Px);
        ctx.drawImage(MEADOW_LAYERS.layers[2].cv, 0, y0Px);
        ctx.restore();
      }

      // drifting petals and pollen
      for (var pi = 0; pi < MPETALS.length; pi++) {
        var p = MPETALS[pi];
        if (!p._col) p._col = 'hsla(' + p.hue + ',65%,75%,1)';
        var ppx = (p.x + Math.sin(nt * p.sp + p.ph) * 0.055) * W;
        var rawY = (p.y - nt * p.sp * 0.038) % 1;
        var ppy = bY + ((rawY + 1) % 1) * mH;
        var wobble = Math.sin(nt * 1.8 + p.ph) * 4;
        ctx.globalAlpha = stemA * (0.28 + 0.32 * Math.abs(Math.sin(nt * 0.85 + p.ph)));
        ctx.fillStyle = p._col;
        ctx.save(); ctx.translate(ppx + wobble, ppy); ctx.rotate(nt * p.sp + p.ph);
        ctx.beginPath(); ctx.ellipse(0, 0, p._rx, p._ry, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      ctx.globalAlpha = stemA;
      ctx.restore();
    }

    // paints one flower head onto ctx at the current flower scale and depth
    function paintFlowerHead(c, fl, fsc) {
      var alp = 0.62 + fl.layer * 0.32;
      if (fl.type === 'poppy') {
        for (var i = 0; i < 5; i++) {
          c.save(); c.rotate(i * Math.PI * 2 / 5);
          c.fillStyle = 'rgba(222,88,66,' + alp + ')';
          c.beginPath(); c.ellipse(0, -7 * fsc, 4 * fsc, 10 * fsc, 0, 0, Math.PI * 2); c.fill();
          c.strokeStyle = 'rgba(255,210,180,' + (alp * 0.45) + ')'; c.lineWidth = 0.6 * fsc; c.stroke();
          c.restore();
        }
        c.fillStyle = 'rgba(28,8,4,' + alp + ')';
        c.beginPath(); c.arc(0, 0, 3 * fsc, 0, Math.PI * 2); c.fill();
      } else if (fl.type === 'lavender') {
        for (var j = 0; j < 6; j++) {
          var lx = Math.sin(j * 0.9) * 2.5 * fsc, ly = -j * 5 * fsc;
          c.fillStyle = 'rgba(135,85,198,' + alp + ')';
          c.beginPath(); c.ellipse(lx, ly, 2.5 * fsc, 3.5 * fsc, 0.1, 0, Math.PI * 2); c.fill();
          c.fillStyle = 'rgba(182,130,222,' + (alp * 0.62) + ')';
          c.beginPath(); c.ellipse(lx - 2 * fsc, ly + 2 * fsc, 1.4 * fsc, 2.4 * fsc, 0.3, 0, Math.PI * 2); c.fill();
          c.beginPath(); c.ellipse(lx + 2 * fsc, ly + 2 * fsc, 1.4 * fsc, 2.4 * fsc, -0.3, 0, Math.PI * 2); c.fill();
        }
      } else if (fl.type === 'cosmos') {
        for (var i = 0; i < 8; i++) {
          c.save(); c.rotate(i * Math.PI / 4);
          c.fillStyle = 'rgba(210,96,150,' + alp + ')';
          c.beginPath(); c.ellipse(0, -8 * fsc, 3.5 * fsc, 9 * fsc, 0, 0, Math.PI * 2); c.fill();
          c.strokeStyle = 'rgba(255,220,235,' + (alp * 0.4) + ')'; c.lineWidth = 0.55 * fsc; c.stroke();
          c.restore();
        }
        c.fillStyle = 'rgba(255,192,55,' + alp + ')';
        c.beginPath(); c.arc(0, 0, 4 * fsc, 0, Math.PI * 2); c.fill();
      } else if (fl.type === 'daisy') {
        for (var i = 0; i < 10; i++) {
          c.save(); c.rotate(i * Math.PI / 5);
          c.fillStyle = 'rgba(255,250,228,' + alp + ')';
          c.beginPath(); c.ellipse(0, -7 * fsc, 2.5 * fsc, 7 * fsc, 0, 0, Math.PI * 2); c.fill();
          c.strokeStyle = 'rgba(255,255,245,' + (alp * 0.45) + ')'; c.lineWidth = 0.5 * fsc; c.stroke();
          c.restore();
        }
        c.fillStyle = 'rgba(255,205,38,' + alp + ')';
        c.beginPath(); c.arc(0, 0, 3.5 * fsc, 0, Math.PI * 2); c.fill();
      } else if (fl.type === 'buttercup') {
        for (var i = 0; i < 5; i++) {
          c.save(); c.rotate(i * Math.PI * 2 / 5);
          c.fillStyle = 'rgba(238,196,72,' + alp + ')';
          c.beginPath(); c.ellipse(0, -5 * fsc, 4 * fsc, 6 * fsc, 0, 0, Math.PI * 2); c.fill();
          c.strokeStyle = 'rgba(255,236,150,' + (alp * 0.4) + ')'; c.lineWidth = 0.5 * fsc; c.stroke();
          c.restore();
        }
        c.fillStyle = 'rgba(38,65,12,' + alp + ')';
        c.beginPath(); c.arc(0, 0, 2.2 * fsc, 0, Math.PI * 2); c.fill();
      } else { // bluebell
        for (var j = 0; j < 3; j++) {
          c.save(); c.translate((j - 1) * 4.5 * fsc, -j * 7 * fsc);
          c.fillStyle = 'rgba(78,118,208,' + alp + ')';
          c.beginPath(); c.moveTo(-3 * fsc, 0); c.bezierCurveTo(-3 * fsc, -5 * fsc, 3 * fsc, -5 * fsc, 3 * fsc, 0); c.bezierCurveTo(3 * fsc, 5 * fsc, -3 * fsc, 5 * fsc, -3 * fsc, 0); c.fill(); c.restore();
        }
      }
    }

    // lite paints the meadow into a still picture: ground and grass at once, then the flowers in batches across idle slots
    function drawMeadowCached(a, t) {
      clearMeadowLayers();
      if (t < 0.01 || a <= 0.003) return;
      var bY = H * (H > W ? 0.65 : 0.82), mH = H - bY;
      var y0 = Math.max(0, Math.floor(bY - mH * 0.4));
      var c = MEADOW_CACHE;
      if (!c) {
        c = MEADOW_CACHE = { cv: document.createElement('canvas'), w: 0, h: 0, s: 0, jobId: 0 };
        c.cx = c.cv.getContext('2d');
      }
      if (c.w !== W || c.h !== H || c.s !== S) {
        var ch = Math.max(1, Math.ceil(H - y0));
        fitBuffer(c.cv, W, ch); c.w = W; c.h = H; c.s = S; c.jobId++;
        var jobId = c.jobId;
        var sc = Math.max(W / 1280, H > W ? 1.2 : 0.4);
        var mc = c.cx;
        ensureMeadowGround();
        paintOn(mc);
        mc.clearRect(0, 0, W, ch);
        mc.translate(0, -y0);
        mc.globalAlpha = 1;
        mc.drawImage(MEADOW_GROUND.cv, 0, MEADOW_GROUND.y0, W, H - MEADOW_GROUND.y0);
        mc.lineCap = 'round';
        GRASS.forEach(function (g) {
          var px = g.x * W, py = bY + g.layer * mH * 0.96;
          var gsc = (0.4 + g.layer * 0.85) * sc;
          var gh = g.h * gsc;
          var sway = Math.sin(g.ph) * 5 * gsc;
          var gLit = g.layer < 0.34 ? 28 : g.layer < 0.67 ? 34 : 40;
          mc.strokeStyle = 'hsla(' + g.hue + ',' + g.sat + '%,' + gLit + '%,' + (0.42 + g.layer * 0.48) + ')';
          mc.lineWidth = (0.7 + g.layer * 1.3) * sc;
          mc.beginPath(); mc.moveTo(px, py); mc.quadraticCurveTo(px + sway * 0.5, py - gh * 0.55, px + sway, py - gh); mc.stroke();
        });
        var idx = 0;
        var BATCH = 35;
        var maxLiteFsc = 0;
        for (var fiL = 0; fiL < FLOWERS_BY_DEPTH.length; fiL++) {
          var flL = FLOWERS_BY_DEPTH[fiL];
          var fscL = flL.s * (0.22 + flL.layer * 0.82) * sc;
          if (fscL > maxLiteFsc) maxLiteFsc = fscL;
        }
        ensureFlowerAtlas(maxLiteFsc);
        function buildBatch() {
          if (c.jobId !== jobId) return;
          var end = Math.min(FLOWERS_BY_DEPTH.length, idx + BATCH);
          for (; idx < end; idx++) {
            var fl = FLOWERS_BY_DEPTH[idx];
            var px = fl.x * W, py = bY + fl.layer * mH * 0.88;
            var fsc = fl.s * (0.22 + fl.layer * 0.82) * sc;
            var sway = Math.sin(fl.ph) * 7 * fsc;
            mc.save(); mc.translate(px + sway * 0.4, py);
            mc.strokeStyle = 'rgba(38,108,28,' + ((0.62 + fl.layer * 0.32) * 0.88) + ')';
            mc.lineWidth = 1.2 * fsc; mc.lineCap = 'round';
            mc.beginPath(); mc.moveTo(-sway * 0.4, 28 * fsc); mc.quadraticCurveTo(0, 13 * fsc, 0, 0); mc.stroke();
            assignFlowerSprite(fl, fsc);
            mc.drawImage(FLOWER_ATLAS.cv, fl._fsx, fl._fsy, FLOWER_ATLAS.sw, FLOWER_ATLAS.sh, -fl._fox, -fl._foy, fl._fw2, fl._fh2);
            mc.restore();
          }
          if (idx < FLOWERS_BY_DEPTH.length) whenIdle(buildBatch, 80);
        }
        whenIdle(buildBatch, 80);
      }
      ctx.save(); ctx.globalAlpha = a * t;
      ctx.drawImage(c.cv, 0, y0, W, Math.max(1, Math.ceil(H - y0)));
      ctx.restore();
    }

{% include head/scene-river.html %}

    // every blossom cluster is painted once into one shared picture, so the branches can bend in each frame at little cost
    var CHERRY = { cv: document.createElement('canvas'), key: '' };
    var CHERRY_COLS = 14;

    // round tufts with a soft rim and light from the upper right, in three deep pinks and three pale ones
    var TUFTS = null;
    function buildTufts() {
      TUFTS = document.createElement('canvas'); TUFTS.width = 6 * 64; TUFTS.height = 64;
      // kept in ordinary memory: painted on the graphics card these gradients would hold up the page for a moment
      var c = TUFTS.getContext('2d', { willReadFrequently: true });
      [['#f3a9bd', '#ea94ae'], ['#f6b5c6', '#eea1b8'], ['#f9c3d0', '#f3afc2'], ['#fccbd6', '#f7b8c8'], ['#fdd8e0', '#fac6d2'], ['#ffecef', '#fdd9e1']].forEach(function (tone, i) {
        var g = c.createRadialGradient(i * 64 + 40, 23, 2, i * 64 + 32, 32, 30);
        g.addColorStop(0, tone[0]); g.addColorStop(0.35, tone[0]); g.addColorStop(0.84, tone[1] + 'f2'); g.addColorStop(1, tone[1] + '00');
        c.fillStyle = g; c.fillRect(i * 64, 0, 64, 64);
      });
    }

    function paintBlossoms(c, s, depth, seed) {
      if (!TUFTS) buildTufts();
      function stamp(i, x, y, r) { c.drawImage(TUFTS, i * 64, 0, 64, 64, x - r, y - r, r * 2, r * 2); }
      var blossoms = Math.floor(prand(seed) * 32) + 27, k, bSeed;
      // the lower tufts come first in a deeper pink, so the lit ones rest on top of them
      for (var pass = 0; pass < 2; pass++) {
        for (k = 0; k < blossoms; k++) {
          bSeed = seed + k * 0.1;
          var oy = (prand(bSeed + 2) * 0.9 - 0.2) * 55 * s, low = oy > 10 * s;
          if (low !== (pass === 0)) continue;
          var ox = (prand(bSeed + 1) - 0.5) * 51 * s, size = prand(bSeed + 8), tone = prand(bSeed + 3);
          var r = (prand(bSeed) * (4 - depth) * 4 + 3) * 1.12 * s * (size < 0.33 ? 0.7 : size < 0.75 ? 1 : 1.25);
          stamp((low ? 0 : 3) + (tone > 0.6 ? 0 : tone > 0.3 ? 1 : 2), ox, oy, r * 1.22);
        }
      }
    }

    function cherryScale() {
      // on an upright phone the blossoms grow with the trunk, measured on a 402 px wide screen
      if (W < 768 && H > W) return Math.min(1, 0.65 * W / 402);
      return Math.max(W / 1280, W < 768 ? 0.7 : 0.4);
    }

    var CHERRY_STROKE = [0, 1, 2, 3, 4, 5, 6].map(function (d) { return 'rgba(70, 45, 42, ' + (0.5 + d * 0.1) + ')'; });
    var CHERRY_SW = 0, CHERRY_SH = 0, CHERRY_CELLS = [];
    function ensureCherryBlossoms() {
      var s = cherryScale(), key = s + '|' + S;
      if (CHERRY.key === key) return;
      var clusters = [];
      // the same order in which drawBranch meets them
      (function walk(depth, seed) {
        if (depth === 0) return;
        if (depth <= 3) clusters.push([depth, seed]);
        walk(depth - 1, seed * 1.1 + 1); walk(depth - 1, seed * 1.2 + 2);
        if (depth === 6 && seed === 100) walk(6, 200);
      })(6, 100);
      CHERRY.key = key;
      CHERRY.ox = 47 * s + 2; CHERRY.oy = 32 * s + 2;
      CHERRY.w = 94 * s + 4; CHERRY.h = 92 * s + 4;
      CHERRY_SW = CHERRY.w * S; CHERRY_SH = CHERRY.h * S;
      CHERRY_CELLS = [];
      fitBuffer(CHERRY.cv, CHERRY.w * CHERRY_COLS, CHERRY.h * Math.ceil(clusters.length / CHERRY_COLS));
      var c = CHERRY.cv.getContext('2d');
      clusters.forEach(function (cl, n) {
        var cx = (n % CHERRY_COLS) * CHERRY.w, cy = Math.floor(n / CHERRY_COLS) * CHERRY.h;
        CHERRY_CELLS.push([cx * S, cy * S]);
        paintOn(c);
        c.translate(cx + CHERRY.ox, cy + CHERRY.oy);
        paintBlossoms(c, s, cl[0], cl[1]);
        // each cluster is paler toward the sun and a deeper pink on its far side
        var sunlit = c.createLinearGradient(-28 * s, 34 * s, 26 * s, -20 * s);
        sunlit.addColorStop(0, 'rgba(222,96,140,0.3)'); sunlit.addColorStop(0.5, 'rgba(240,140,170,0)'); sunlit.addColorStop(1, 'rgba(255,248,226,0.42)');
        c.globalCompositeOperation = 'source-atop';
        c.fillStyle = sunlit;
        c.fillRect(-CHERRY.ox, -CHERRY.oy, CHERRY.w, CHERRY.h);
        c.globalCompositeOperation = 'source-over';
      });
    }

    var TREE_MAX_IMPULSES = 6;
    var TREE_MAX_ENERGY = 1.8;
    var TREE_STATE = [
      { nodes: [], count: 0, impulses: [], offX: [], offY: [], s: 1 },
      { nodes: [], count: 0, impulses: [], offX: [], offY: [], s: 1 }
    ];
    var treeFullyInViewAt = -1;
    var treeGustDone = false;

    function isReducedMotion() {
      return !!(reduceMotionQuery && reduceMotionQuery.matches);
    }

    function clearTreeMotion() {
      for (var ti = 0; ti < TREE_STATE.length; ti++) {
        var ts = TREE_STATE[ti];
        ts.impulses.length = 0;
        for (var i = 0; i < ts.offX.length; i++) { ts.offX[i] = 0; ts.offY[i] = 0; }
      }
    }

    function pointToSegDist2(px, py, x0, y0, x1, y1) {
      var vx = x1 - x0, vy = y1 - y0;
      var len2 = vx * vx + vy * vy;
      var u = len2 > 0 ? ((px - x0) * vx + (py - y0) * vy) / len2 : 0;
      if (u < 0) u = 0; else if (u > 1) u = 1;
      var dx = px - (x0 + u * vx), dy = py - (y0 + u * vy);
      return dx * dx + dy * dy;
    }

    // tests a screen point against the drawn blossom clusters first, then trunk and limbs
    function hitTestCherryTrees(px, py, slack) {
      if (themeT <= 0.5 || sceneQuality === 'lite' || casA <= 0.4) return null;
      var best = null, bestD2 = Infinity;
      for (var ti = 0; ti < 2; ti++) {
        var ts = TREE_STATE[ti];
        for (var i = 0; i < ts.count; i++) {
          var nd = ts.nodes[i];
          if (nd.depth > 3) continue;
          // blossoms that lean away from the pointer still count as touched
          var r = nd.cr + slack + 20 * ts.s * bend;
          var dx = px - nd.csx, dy = py - nd.csy, d2 = dx * dx + dy * dy;
          if (d2 <= r * r && d2 < bestD2) {
            bestD2 = d2;
            best = { treeIdx: ti, kind: 'cluster', lx: nd.lx, ly: nd.ly, csx: nd.csx, csy: nd.csy, cr: nd.cr, s: ts.s };
          }
        }
      }
      if (best) return best;
      for (var ti2 = 0; ti2 < 2; ti2++) {
        var ts2 = TREE_STATE[ti2];
        for (var j = 0; j < ts2.count; j++) {
          var seg = ts2.nodes[j];
          if (seg.depth <= 3) continue;
          var sr = seg.halfW + slack;
          var sd2 = pointToSegDist2(px, py, seg.sx0, seg.sy0, seg.sx1, seg.sy1);
          if (sd2 <= sr * sr && sd2 < bestD2) {
            bestD2 = sd2;
            best = {
              treeIdx: ti2,
              kind: seg.depth >= 5 ? 'trunk' : 'branch',
              lx: seg.lx, ly: seg.ly,
              csx: seg.sx1, csy: seg.sy1,
              cr: seg.halfW, s: ts2.s
            };
          }
        }
      }
      return best;
    }

    // queues a damped wave impulse with bounded buildup so fast presses stay gentle
    function addTreeImpulse(treeIdx, lx, ly, isTrunk, ampScale, startDelay, dirX, dirY) {
      var ts = TREE_STATE[treeIdx];
      if (!ts) return;
      var activePower = 0;
      for (var i = 0; i < ts.impulses.length; i++) {
        var im = ts.impulses[i];
        activePower += im.amp * Math.exp(-Math.max(0, im.age - im.startDelay) * 2.8);
      }
      var amp = Math.min(ampScale, Math.max(0.08, (TREE_MAX_ENERGY - activePower) * 0.72));
      if (activePower >= TREE_MAX_ENERGY * 0.92 && ts.impulses.length >= TREE_MAX_IMPULSES) {
        return;
      }
      if (ts.impulses.length >= TREE_MAX_IMPULSES) {
        var oldestIdx = 0;
        for (var j = 1; j < ts.impulses.length; j++) {
          if (ts.impulses[j].age > ts.impulses[oldestIdx].age) oldestIdx = j;
        }
        ts.impulses.splice(oldestIdx, 1);
      }
      ts.impulses.push({
        lx: lx, ly: ly, isTrunk: isTrunk,
        amp: amp, age: 0, startDelay: startDelay,
        dirX: dirX, dirY: dirY
      });
    }

    function pushPetal(px, py, vx, vy, r, ph, sp, rotX, rotSpd, swayPhase, swaySpd, maxAge) {
      var sx = Math.max(4, Math.min(W - 4, px));
      var sy = Math.max(4, Math.min(H - 12, py));
      FF.push({
        x: sx / W, y: sy / H, vx: vx, vy: vy, r: r, hue: 330,
        ph: ph, sp: sp, isTemp: true, type: 'petal',
        age: 0, maxAge: maxAge,
        rotX: rotX, rotSpd: rotSpd, swayPhase: swayPhase, swaySpd: swaySpd
      });
    }

    function spawnClusterPetals(hit, count) {
      if (sceneQuality === 'lite') return;
      var room = maxLoosePetals() - countLoosePetals();
      var n = Math.min(room, count);
      for (var k = 0; k < n; k++) {
        var ox = (Math.random() - 0.5) * 52 * hit.s;
        var oy = (Math.random() - 0.5) * 44 * hit.s;
        var drift = (Math.random() - 0.5) * 0.0022 + 0.0008;
        pushPetal(
          hit.csx + ox, hit.csy + oy,
          drift, 0.001 + Math.random() * 0.0022,
          Math.random() * 1.8 + 1.3,
          Math.random() * Math.PI * 2,
          Math.random() * 1.6 + 0.8,
          Math.random() * Math.PI * 2,
          (Math.random() - 0.5) * 0.16,
          Math.random() * Math.PI * 2,
          Math.random() * 1.8 + 1.0,
          4.5 + Math.random() * 2.5
        );
      }
    }

    // deterministic true uses prand so the initial gust never shifts Math.random calls
    function spawnCrownPetals(treeIdx, count, deterministic, seedBase) {
      if (sceneQuality === 'lite') return;
      var ts = TREE_STATE[treeIdx];
      if (!ts || !ts.count) return;
      var room = maxLoosePetals() - countLoosePetals();
      var n = Math.min(room, count);
      if (n <= 0) return;
      var clusters = [];
      var allClusters = [];
      for (var i = 0; i < ts.count; i++) {
        var cnd = ts.nodes[i];
        if (cnd.depth > 3) continue;
        allClusters.push(cnd);
        if (cnd.csx >= 4 && cnd.csx <= W - 4 && cnd.csy >= 4 && cnd.csy <= H - 8) {
          clusters.push(cnd);
        }
      }
      if (!clusters.length) clusters = allClusters;
      if (!clusters.length) return;
      for (var k = 0; k < n; k++) {
        var sb = seedBase + k * 7.31;
        var r1 = deterministic ? prand(sb) : Math.random();
        var r2 = deterministic ? prand(sb + 1.1) : Math.random();
        var r3 = deterministic ? prand(sb + 2.2) : Math.random();
        var r4 = deterministic ? prand(sb + 3.3) : Math.random();
        var r5 = deterministic ? prand(sb + 4.4) : Math.random();
        var r6 = deterministic ? prand(sb + 5.5) : Math.random();
        var r7 = deterministic ? prand(sb + 6.6) : Math.random();
        var r8 = deterministic ? prand(sb + 7.7) : Math.random();
        var cl = clusters[Math.floor(r1 * clusters.length)];
        var ox = (r2 - 0.5) * 44 * ts.s;
        var oy = (r3 - 0.5) * 36 * ts.s;
        pushPetal(
          cl.csx + ox, cl.csy + oy,
          (r4 - 0.5) * 0.002 + (deterministic ? 0.0014 : 0.0006),
          0.001 + r5 * 0.002,
          r6 * 1.8 + 1.3,
          r7 * Math.PI * 2,
          r8 * 1.5 + 0.8,
          r2 * Math.PI * 2,
          (r3 - 0.5) * 0.16,
          r4 * Math.PI * 2,
          r5 * 1.8 + 1.0,
          4.5 + r6 * 2.5
        );
      }
    }

    var bendX = 0, bendY = 0, bend = 0;
    function drawCherryBlossomTrees(a, t) {
      if (t < 0.01) return;
      ensureCherryBlossoms();
      ctx.save(); ctx.globalAlpha = a * t;
      var nt = activeTime * 0.001, cluster = 0;
      var narrow = W < 768 && H > W;
      var s = cherryScale();
      var baseA = a * t, blosA = baseA * t;
      var reduced = isReducedMotion();

      // one soft gust passes through both trees once per page load after they stay fully in view
      if (!treeGustDone) {
        if (reduced) {
          treeGustDone = true;
        } else if (casA >= 0.99 && themeT > 0.99 && TREE_STATE[0].count > 0 && TREE_STATE[1].count > 0) {
          if (treeFullyInViewAt < 0) treeFullyInViewAt = activeTime;
          else if (activeTime - treeFullyInViewAt >= 5200) {
            treeGustDone = true;
            addTreeImpulse(0, 0, -120 * s, true, 0.65, 0, 1, 0.15);
            addTreeImpulse(1, 0, -120 * s, true, 0.65, 0.22, 1, 0.15);
            spawnCrownPetals(0, 4, true, 301);
            spawnCrownPetals(1, 3, true, 507);
          }
        } else if (casA < 0.99) {
          treeFullyInViewAt = -1;
        }
      }

      // advance active spring wave impulses and retire settled ones
      var dtSec = frameScale / 60;
      for (var ti = 0; ti < 2; ti++) {
        var imps = TREE_STATE[ti].impulses;
        for (var ii = imps.length - 1; ii >= 0; ii--) {
          imps[ii].age += dtSec;
          if (imps[ii].age > imps[ii].startDelay + 2.1) imps.splice(ii, 1);
        }
      }

      // the branches follow the pointer with a short delay, so they lean away and swing back without a jolt
      var nearTrees = cY > H * 0.12, follow = 1 - Math.pow(0.86, frameScale);
      if (nearTrees) {
        if (bend < 0.02) { bendX = cX; bendY = cY; }
        bendX += (cX - bendX) * follow; bendY += (cY - bendY) * follow;
      }
      bend += ((nearTrees ? 1 : 0) - bend) * follow;
      var checkPtr = bend > 0.01;
      var petalRoom = checkPtr ? maxLoosePetals() - countLoosePetals() : 0;

      ctx.lineCap = 'round';

      // each tree is drawn from its own root, so the pointer is turned into that tree's coordinates
      var ptrX = 0, ptrY = 0, rootX = 0, rootCos = 1, rootSin = 0, canShed = false;
      var curTree = null, curNodeIdx = 0;
      var waveSpeed = 420 * s, waveFalloff = 170 * s, trunkSpeed = 560 * s, maxNodeOff = 16 * Math.max(s, 0.85), maxStep = 3.0 * frameScale;
      var clusterRadius = 32 * s;
      // a small tree on a phone answers a press with nearly the same reach as a large one
      var give = Math.max(s * 1.5, 1.7);
      function drawTree(treeIdx, x, turn, angle, seed) {
        curTree = TREE_STATE[treeIdx];
        curTree.s = s;
        curTree.count = 0;
        curNodeIdx = 0;
        rootX = x; rootCos = Math.cos(turn); rootSin = Math.sin(turn);
        var rx = bendX - x, ry = bendY - H;
        ptrX = rx * rootCos + ry * rootSin; ptrY = ry * rootCos - rx * rootSin;
        canShed = activeTime - cMovedAt < 250 && petalRoom > 0;
        ctx.save(); ctx.translate(x, H); ctx.rotate(turn);
        drawBranch(0, 0, scale, angle, 6, seed);
        ctx.restore();
      }

      function drawBranch(startX, startY, len, angle, depth, seed) {
        if (depth === 0) return;
        var ni = curNodeIdx++;
        var endX = startX + Math.cos(angle) * len, endY = startY + Math.sin(angle) * len;
        var swayX = Math.sin(nt * 1.5 + depth) * (depth < 3 ? 8 * s : 2 * s);
        var swayY = Math.cos(nt * 1.2 + depth * 0.8) * (depth < 3 ? 4 * s : 1 * s);

        var imps = curTree.impulses;
        if (imps.length > 0 && !reduced) {
          var wx = 0, wy = 0;
          for (var ii = 0; ii < imps.length; ii++) {
            var im = imps[ii];
            var u, atten, env, dw;
            if (im.isTrunk) {
              var hAbove = Math.max(0, -endY);
              u = im.age - (im.startDelay + hAbove / trunkSpeed);
              if (u <= 0) continue;
              atten = 0.25 + 0.75 * Math.min(1, hAbove / (160 * s));
              env = Math.sin(u * 7.5) * Math.exp(-u * 3.0) * Math.min(1, u * 10);
              dw = depth <= 3 ? 0.28 : depth === 4 ? 0.22 : depth === 5 ? 0.16 : 0.10;
              wx += im.dirX * im.amp * 16 * give * atten * env * dw;
              wy += im.dirY * im.amp * 4 * give * atten * env * dw;
            } else {
              var ddx = endX - im.lx, ddy = endY - im.ly;
              var wDist = Math.sqrt(ddx * ddx + ddy * ddy);
              u = im.age - (im.startDelay + wDist / waveSpeed);
              if (u <= 0) continue;
              atten = Math.exp(-wDist / waveFalloff);
              env = Math.sin(u * 15) * Math.exp(-u * 3.8) * Math.min(1, u * 16);
              dw = depth <= 3 ? 0.45 : depth === 4 ? 0.30 : depth === 5 ? 0.16 : 0.08;
              wx += im.dirX * im.amp * 14 * give * atten * env * dw;
              wy += im.dirY * im.amp * 6 * give * atten * env * dw;
            }
          }
          wx = wx / (1 + Math.abs(wx) / maxNodeOff);
          wy = wy / (1 + Math.abs(wy) / maxNodeOff);
          var pox = curTree.offX[ni] || 0, poy = curTree.offY[ni] || 0;
          var dxStep = wx - pox, dyStep = wy - poy;
          var stepLen = Math.sqrt(dxStep * dxStep + dyStep * dyStep);
          if (stepLen > maxStep) {
            var inv = maxStep / stepLen;
            wx = pox + dxStep * inv;
            wy = poy + dyStep * inv;
          }
          curTree.offX[ni] = wx;
          curTree.offY[ni] = wy;
          swayX += wx; swayY += wy;
        } else if (curTree.offX[ni] || curTree.offY[ni]) {
          curTree.offX[ni] = 0; curTree.offY[ni] = 0;
        }
        endX += swayX; endY += swayY;

        if (checkPtr) {
          var dx = endX - ptrX, dy = endY - ptrY, d2 = dx * dx + dy * dy;
          if (d2 < 19600 && d2 > 0) {
            var dist = Math.sqrt(d2);
            // the push fades to nothing at the pointer itself, where its direction turns around
            var force = (140 - dist) / 140 * Math.min(1, dist / 60) * bend;
            endX += (dx / dist) * force * 35 * s; endY += (dy / dist) * force * 35 * s;

            // a moving pointer shakes loose at most one petal per tree in a frame
            if (canShed && depth <= 3 && Math.random() < 0.03 * force * frameScale) {
              canShed = false;
              petalRoom--;
              pushPetal(
                rootX + endX * rootCos - endY * rootSin,
                H + endX * rootSin + endY * rootCos,
                (Math.random() - 0.5) * 0.003, Math.random() * 0.002 + 0.001,
                Math.random() * 1.5 + 1.2,
                Math.random() * Math.PI * 2, Math.random() * 2 + 1,
                Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.2,
                Math.random() * Math.PI * 2, Math.random() * 2 + 1,
                4.5 + Math.random() * 2.5
              );
            }
          }
        }

        // record drawn branch and blossom coordinates for hit testing
        var sx0 = rootX + startX * rootCos - startY * rootSin;
        var sy0 = H + startX * rootSin + startY * rootCos;
        var sx1 = rootX + endX * rootCos - endY * rootSin;
        var sy1 = H + endX * rootSin + endY * rootCos;
        var cly = endY + 14 * s;
        var csx = rootX + endX * rootCos - cly * rootSin;
        var csy = H + endX * rootSin + cly * rootCos;
        var rec = curTree.nodes[ni];
        if (!rec) rec = curTree.nodes[ni] = {};
        rec.sx0 = sx0; rec.sy0 = sy0; rec.sx1 = sx1; rec.sy1 = sy1;
        rec.csx = csx; rec.csy = csy; rec.lx = endX; rec.ly = endY;
        rec.depth = depth; rec.cr = clusterRadius; rec.halfW = depth * 1.25 * s;
        curTree.count = ni + 1;

        // Branches
        ctx.strokeStyle = CHERRY_STROKE[depth];
        ctx.lineWidth = depth * 2.5 * s;
        ctx.beginPath(); ctx.moveTo(startX, startY); ctx.lineTo(endX, endY); ctx.stroke();
        // the thick limbs catch a line of light along one side
        if (depth > 3) {
          var rim = depth * 0.7 * s;
          ctx.strokeStyle = 'rgba(186,142,128,0.4)'; ctx.lineWidth = depth * 0.55 * s;
          ctx.beginPath(); ctx.moveTo(startX + rim, startY); ctx.lineTo(endX + rim, endY); ctx.stroke();
        }

        if (depth <= 3) {
          var cell = CHERRY_CELLS[cluster++];
          ctx.globalAlpha = blosA;
          ctx.drawImage(CHERRY.cv, cell[0], cell[1], CHERRY_SW, CHERRY_SH, endX - CHERRY.ox, endY - CHERRY.oy, CHERRY.w, CHERRY.h);
          ctx.globalAlpha = baseA;
        }

        drawBranch(endX, endY, len * (0.7 + prand(seed + 4) * 0.1), angle - 0.4 - prand(seed + 5) * 0.2, depth - 1, seed * 1.1 + 1);
        drawBranch(endX, endY, len * (0.7 + prand(seed + 6) * 0.1), angle + 0.4 + prand(seed + 7) * 0.2, depth - 1, seed * 1.2 + 2);
      }

      var scale = Math.min(W, H) * (narrow ? 0.178 : 0.22);
      var lean = narrow ? -0.18 : 0.3;
      drawTree(0, W * 0.05, -0.1, -Math.PI / 2 + lean, 100);
      drawTree(1, W * 0.95, 0.1, -Math.PI / 2 - lean, 200);
      ctx.restore();
    }

    var SPATH = null;
    function initShipPaths() {
      SPATH = {
        wingBg: new Path2D("M 280 230 L 520 220 L 520 210 L 280 215 Z"),
        rudder1: new Path2D("M 120 280 C 80 280, 50 250, 40 230 L 80 230 C 100 250, 110 260, 120 280 Z"),
        rudder2: new Path2D("M 90 230 L 30 230 L 50 310 C 80 290, 100 270, 110 240 Z"),
        hull: new Path2D("M 80 230 C 80 340, 250 380, 450 340 C 580 310, 650 260, 680 230 C 580 260, 300 280, 80 230 Z"),
        wl1: new Path2D("M 90 250 C 200 290, 450 290, 650 235"),
        wl2: new Path2D("M 110 270 C 220 320, 400 320, 600 250"),
        wl3: new Path2D("M 140 295 C 250 350, 380 340, 520 275"),
        wl4: new Path2D("M 210 320 C 300 370, 380 360, 440 305"),
        mb1: new Path2D("M 180 240 C 190 280, 190 310, 175 325"),
        mb2: new Path2D("M 320 250 C 330 290, 330 330, 310 365"),
        mb3: new Path2D("M 480 245 C 490 270, 490 300, 470 330"),
        cb1: new Path2D("M 140 280 L 160 160 L 450 160 L 480 280 Z"),
        cr1: new Path2D("M 135 160 L 455 160 L 450 150 L 140 150 Z"),
        cb2: new Path2D("M 200 150 L 220 90 L 380 90 L 400 150 Z"),
        cr2: new Path2D("M 190 90 L 390 90 L 380 80 L 200 80 Z"),
        cb3: new Path2D("M 280 80 L 290 40 L 330 40 L 340 80 Z"),
        cr3: new Path2D("M 275 40 L 345 40 L 330 25 L 290 25 Z"),
        sb: new Path2D("M 230 90 L 270 90 L 265 50 L 235 50 Z"),
        p1: new Path2D("M 440 220 L 490 200 L 490 230 L 440 240 Z"),
        p2: new Path2D("M 520 225 L 560 210 L 560 235 L 520 240 Z"),
        p3: new Path2D("M 670 235 L 710 235 L 710 255 L 650 255 Z"),
        wf: new Path2D("M 200 250 C 400 230, 600 240, 750 260 L 730 270 C 550 260, 350 270, 150 265 Z"),
        wfl1: new Path2D("M 280 245 L 260 265"),
        wfl2: new Path2D("M 380 242 L 360 265"),
        wfl3: new Path2D("M 480 245 L 450 265"),
        wfl4: new Path2D("M 580 250 L 540 265"),
        wfl5: new Path2D("M 680 255 L 630 268")
      };
    }

    function roundRectSafe(ctx, x, y, w, h, r) {
      if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); }
      else {
        ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
      }
    }

    var SHIP_THEME = null, SHIP_THEME_T = -1;
    function getShipTheme(t) {
      if (SHIP_THEME && SHIP_THEME_T === t) return SHIP_THEME;
      SHIP_THEME_T = t;
      var gWood = ctx.createLinearGradient(0, 230, 0, 380);
      gWood.addColorStop(0, 'rgb(' + lerpC('#151225', '#D8C6AC', t) + ')'); gWood.addColorStop(0.5, 'rgb(' + lerpC('#0c0a18', '#CAB9A4', t) + ')'); gWood.addColorStop(1, 'rgb(' + lerpC('#06050d', '#C2AF94', t) + ')');
      var gCabin = ctx.createLinearGradient(0, 40, 0, 280);
      gCabin.addColorStop(0, 'rgb(' + lerpC('#18122a', '#CDB59E', t) + ')'); gCabin.addColorStop(1, 'rgb(' + lerpC('#0a0815', '#A58B70', t) + ')');
      var gRoof = ctx.createLinearGradient(0, 25, 0, 160);
      gRoof.addColorStop(0, 'rgb(' + lerpC('#2a1111', '#B65D46', t) + ')'); gRoof.addColorStop(1, 'rgb(' + lerpC('#1a0808', '#863521', t) + ')');
      var gMetal = ctx.createLinearGradient(0, 0, 0, 400);
      gMetal.addColorStop(0, 'rgb(' + lerpC('#161822', '#8698a6', t) + ')'); gMetal.addColorStop(1, 'rgb(' + lerpC('#0a0b12', '#4b5b68', t) + ')');
      var gBrass = ctx.createLinearGradient(0, -50, 0, 100);
      gBrass.addColorStop(0, 'rgb(' + lerpC('#1a1508', '#e8c86d', t) + ')'); gBrass.addColorStop(0.5, 'rgb(' + lerpC('#120e05', '#c49a3f', t) + ')'); gBrass.addColorStop(1, 'rgb(' + lerpC('#080602', '#82601c', t) + ')');
      var gWing = ctx.createLinearGradient(0, 230, 0, 270);
      gWing.addColorStop(0, 'rgb(' + lerpC('#1a1822', '#fff0ed', t) + ')'); gWing.addColorStop(1, 'rgb(' + lerpC('#100e16', '#d6c5c1', t) + ')');
      SHIP_THEME = {
        gWood: gWood, gCabin: gCabin, gRoof: gRoof, gMetal: gMetal, gBrass: gBrass, gWing: gWing,
        propBlade: 'rgb(' + lerpC('#1a1e28', '#5a6875', t) + ')',
        wingBg: 'rgb(' + lerpC('#121018', '#756761', t) + ')',
        rudderStroke: 'rgb(' + lerpC('#06050d', '#311d0e', t) + ')',
        outline: 'rgb(' + lerpC('#050308', '#2a1a12', t) + ')',
        winDay: 'rgb(' + lerpC('#080510', '#3e2723', t) + ')',
        lantern: 'rgb(' + lerpC('#881111', '#ff3333', t) + ')',
        hullPanel: 'rgb(' + lerpC('#080510', '#3b2518', t) + ')',
        mast: 'rgb(' + lerpC('#050508', '#222222', t) + ')',
        rig: 'rgb(' + lerpC('#0a0a10', '#444444', t) + ')',
        flag: 'rgb(' + lerpC('#661111', '#da251d', t) + ')',
        star: 'rgb(' + lerpC('#999900', '#ffff00', t) + ')',
        stackCap: 'rgb(' + lerpC('#050505', '#111111', t) + ')',
        wingStroke: 'rgb(' + lerpC('#100e16', '#75625a', t) + ')',
        wingLine: 'rgb(' + lerpC('#181620', '#a39891', t) + ')'
      };
      return SHIP_THEME;
    }

    var SHIP_WINDOWS = [];
    (function () {
      for (var wx = 180; wx <= 420; wx += 40) SHIP_WINDOWS.push([wx, 185]);
      for (var wx = 240; wx <= 360; wx += 40) SHIP_WINDOWS.push([wx, 110]);
    })();
    var SHIP_LANTERNS = [[135, 160], [455, 160], [195, 90], [385, 90], [275, 40], [340, 40]];

    function drawAirship(a, t) {
      if (a <= 0) return;
      if (!SPATH) initShipPaths();
      ctx.save(); ctx.globalAlpha = a;

      var nt = activeTime * 0.001, isDay = t > 0.5, isNight = t <= 0.5;

      shipBaseX += W < 768 ? 0.43 : 0.87;
      if (shipBaseX > W + 400) shipBaseX = -600;

      var shipY = (H * 0.15) + Math.sin(nt * 1.5) * 15;
      var pitch = Math.cos(nt * 1.5) * 0.04;
      var scale = Math.max(0.12, (W / 5000) * 0.95);

      var dx = (250 - 400) * scale, dy = (-15 - 250) * scale;
      var smX = shipBaseX + dx * Math.cos(pitch) - dy * Math.sin(pitch);
      var smY = shipY + dx * Math.sin(pitch) + dy * Math.cos(pitch);

      if (Math.random() < 0.3 * frameScale) {
        SHIP_SMOKE.push({ x: smX + (Math.random() * 15 - 7.5), y: smY + (Math.random() * 10 - 5), life: 1, vx: -1.5 - Math.random() * 1.5, vy: -0.3 - Math.random() * 0.5, size: Math.random() * 15 + 15 });
      }

      for (var i = SHIP_SMOKE.length - 1; i >= 0; i--) {
        var sm = SHIP_SMOKE[i];
        sm.x += sm.vx * frameScale; sm.y += sm.vy * frameScale; sm.life -= 0.006 * frameScale; sm.size += 0.5 * frameScale;
        if (sm.life <= 0) { SHIP_SMOKE.splice(i, 1); continue; }
        var smAlpha = sm.life * (isDay ? 0.6 : 0.3) * a;
        var sg = ctx.createRadialGradient(sm.x, sm.y, 0, sm.x, sm.y, sm.size);
        if (isDay) {
          sg.addColorStop(0, 'rgba(255, 240, 245, ' + smAlpha + ')'); sg.addColorStop(0.4, 'rgba(255, 220, 230, ' + (smAlpha * 0.7) + ')'); sg.addColorStop(1, 'rgba(255, 220, 230, 0)');
        } else {
          sg.addColorStop(0, 'rgba(120, 125, 140, ' + smAlpha + ')'); sg.addColorStop(0.4, 'rgba(80, 85, 100, ' + (smAlpha * 0.7) + ')'); sg.addColorStop(1, 'rgba(80, 85, 100, 0)');
        }
        ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sm.x, sm.y, sm.size, 0, Math.PI * 2); ctx.fill();
      }

      var shipOff = shipBaseX + 950 * scale + 60 < 0 || shipBaseX - 500 * scale - 60 > W;

      ctx.translate(shipBaseX, shipY); ctx.rotate(pitch); ctx.scale(scale, scale);

      if (Math.random() < 0.6 * frameScale) {
        SHIP_WIND.push({ x: 450 + Math.random() * 200, y: -80 + Math.random() * 160, l: Math.random() * 150 + 80, v: 30 + Math.random() * 15 });
      }
      ctx.lineCap = 'round';
      for (var i = SHIP_WIND.length - 1; i >= 0; i--) {
        var w = SHIP_WIND[i];
        w.x -= w.v * frameScale;
        if (w.x + w.l < -450) { SHIP_WIND.splice(i, 1); } else if (!shipOff) {
          var wg = ctx.createLinearGradient(w.x, w.y, w.x + w.l, w.y);
          wg.addColorStop(0, 'rgba(255, 255, 255, 0)'); wg.addColorStop(0.5, 'rgba(255, 255, 255, ' + (0.4 * a) + ')'); wg.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.strokeStyle = wg; ctx.lineWidth = 1 + Math.random() * 2.5;
          ctx.beginPath(); ctx.moveTo(w.x, w.y); ctx.lineTo(w.x + w.l, w.y); ctx.stroke();
        }
      }

      globalPropAngle += 0.18 * frameScale;
      if (shipOff) { ctx.restore(); return; }

      ctx.translate(-400, -250);

      var st = getShipTheme(t);
      var gWood = st.gWood, gCabin = st.gCabin, gRoof = st.gRoof, gMetal = st.gMetal, gBrass = st.gBrass, gWing = st.gWing;
      var scKey = scale.toFixed(4);
      var invScale = 1 / scale;

      function drawPropeller(px, py) {
        ctx.save(); ctx.translate(px, py);
        ctx.fillStyle = gMetal; ctx.beginPath(); ctx.moveTo(-25, -10); ctx.lineTo(25, -30); ctx.lineTo(25, 10); ctx.lineTo(-25, 20); ctx.closePath(); ctx.fill();
        for (var s = 0; s < 3; s++) {
          ctx.save(); ctx.rotate(globalPropAngle + s * (Math.PI * 2 / 3)); ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 36, -0.38, 0.38); ctx.closePath();
          ctx.fillStyle = isDay ? 'rgba(155,140,115,0.22)' : 'rgba(70,88,115,0.22)'; ctx.fill(); ctx.restore();
        }
        ctx.rotate(globalPropAngle);
        for (var b = 0; b < 3; b++) {
          ctx.save(); ctx.rotate(b * (Math.PI * 2 / 3));
          ctx.fillStyle = st.propBlade; ctx.beginPath(); ctx.ellipse(0, -29, 5.5, 32, 0.14, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = isDay ? 'rgba(255,255,255,0.10)' : 'rgba(180,205,255,0.08)'; ctx.beginPath(); ctx.ellipse(-1.2, -28, 2, 27, 0.14, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        }
        ctx.fillStyle = gBrass; ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }

      ctx.fillStyle = st.wingBg; ctx.fill(SPATH.wingBg);
      ctx.fillStyle = gWood; ctx.fill(SPATH.rudder1); ctx.fill(SPATH.rudder2);
      ctx.strokeStyle = st.rudderStroke; ctx.lineWidth = 2; ctx.stroke(SPATH.rudder2);

      // cabins, drawn before the hull that covers their foot
      ctx.lineWidth = 2; ctx.strokeStyle = st.outline;
      [SPATH.cb1, SPATH.cb2, SPATH.cb3].forEach(function (p) {
        ctx.fillStyle = gCabin; ctx.fill(p); ctx.stroke(p);
      });
      [SPATH.cr1, SPATH.cr2, SPATH.cr3].forEach(function (p) {
        ctx.fillStyle = gRoof; ctx.fill(p); ctx.stroke(p);
      });

      // vertical wood panel lines on the cabins
      ctx.save();
      ctx.strokeStyle = 'rgba(0,0,0,0.1)'; ctx.lineWidth = 1; ctx.setLineDash([6, 4]);
      for (var vx = 150; vx < 460; vx += 25) { ctx.beginPath(); ctx.moveTo(vx, 160); ctx.lineTo(vx, 250); ctx.stroke(); }
      for (var vx = 210; vx < 390; vx += 25) { ctx.beginPath(); ctx.moveTo(vx, 90); ctx.lineTo(vx, 150); ctx.stroke(); }
      for (var vx = 280; vx < 340; vx += 20) { ctx.beginPath(); ctx.moveTo(vx, 40); ctx.lineTo(vx, 80); ctx.stroke(); }
      ctx.restore();

      // evenly spaced windows with clear panes
      var winSpr = isNight ? getShadowSprite('swin|' + scKey, 8 * scale + 30, 11 * scale + 30, 15, '#ffb300', function (g, off) {
        g.fillStyle = '#000';
        g.beginPath(); roundRectSafe(g, -off - 8 * scale, -11 * scale, 16 * scale, 22 * scale, 2 * scale); g.fill();
      }) : null;
      SHIP_WINDOWS.forEach(function (w) {
        var wW = 16, wH = 22;
        if (winSpr) ctx.drawImage(winSpr.cv, w[0] + 8 - winSpr.ox * invScale, w[1] + 11 - winSpr.oy * invScale, winSpr.w * invScale, winSpr.h * invScale);
        ctx.fillStyle = isNight ? '#ffebb5' : st.winDay;
        ctx.beginPath(); roundRectSafe(ctx, w[0], w[1], wW, wH, 2); ctx.fill();

        // window crossbar
        ctx.strokeStyle = isNight ? '#3e2723' : '#1a100e'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(w[0] + wW / 2, w[1]); ctx.lineTo(w[0] + wW / 2, w[1] + wH); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(w[0], w[1] + wH / 2); ctx.lineTo(w[0] + wW, w[1] + wH / 2); ctx.stroke();
      });

      // red lanterns under the eave
      var lf = isNight ? (0.8 + 0.2 * Math.sin(nt * 3)) : 1;
      var slSpr = null;
      if (isNight) {
        var lq = Math.round(((lf - 0.6) / 0.4) * 15);
        if (lq < 0) lq = 0; else if (lq > 15) lq = 15;
        var lfq = 0.6 + (lq / 15) * 0.4;
        var lBlur = 12 * lfq;
        slSpr = getShadowSprite('slan|' + scKey + '|' + lq, 4 * scale + 2 * lBlur, 6 * scale + 2 * lBlur, lBlur, '#ff5500', function (g, off) {
          g.fillStyle = '#000';
          g.fillRect(-off - 4 * scale, -6 * scale, 8 * scale, 12 * scale);
        });
      }
      SHIP_LANTERNS.forEach(function (pos) {
        var lx = pos[0], ly = pos[1];
        if (slSpr) ctx.drawImage(slSpr.cv, lx - slSpr.ox * invScale, ly + 6 - slSpr.oy * invScale, slSpr.w * invScale, slSpr.h * invScale);
        ctx.fillStyle = st.lantern;
        ctx.fillRect(lx - 4, ly, 8, 12);
        ctx.fillStyle = '#ffcc00'; ctx.fillRect(lx - 3, ly, 6, 2); ctx.fillRect(lx - 3, ly + 10, 6, 2);
        ctx.strokeStyle = '#222'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx, ly - 5); ctx.stroke();
      });

      // hull, drawn over the foot of the cabins
      ctx.fillStyle = gWood; ctx.strokeStyle = st.outline; ctx.lineWidth = 3;
      ctx.fill(SPATH.hull); ctx.stroke(SPATH.hull);

      // wood panels on the hull
      ctx.save(); ctx.globalAlpha = 0.5; ctx.strokeStyle = st.hullPanel; ctx.lineWidth = 2;
      ctx.stroke(SPATH.wl1); ctx.stroke(SPATH.wl2); ctx.stroke(SPATH.wl3); ctx.stroke(SPATH.wl4);
      // Vertical panels
      ctx.lineWidth = 1; ctx.setLineDash([5, 5]);
      for (var vx = 120; vx < 650; vx += 30) { ctx.beginPath(); ctx.moveTo(vx, 250); ctx.lineTo(vx, 350); ctx.stroke(); }
      ctx.restore();

      // Top railing of hull
      ctx.strokeStyle = gBrass; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(80, 230); ctx.quadraticCurveTo(300, 280, 580, 260); ctx.stroke();

      ctx.strokeStyle = gMetal; ctx.lineWidth = 8; ctx.stroke(SPATH.mb1); ctx.stroke(SPATH.mb2); ctx.stroke(SPATH.mb3);
      ctx.save(); ctx.globalAlpha = 0.3; ctx.fillStyle = '#fff';
      [[184, 255], [187, 280], [184, 305], [325, 265], [327, 295], [324, 330], [316, 355]].forEach(function (p) { ctx.beginPath(); ctx.arc(p[0], p[1], 1.5, 0, Math.PI * 2); ctx.fill(); }); ctx.restore();

      if (isNight) {
        var cockSpr = getShadowSprite('scock|' + scKey, 10 * scale + 50, 10 * scale + 50, 25, '#ffb300', function (g, off) {
          g.fillStyle = '#000';
          g.beginPath(); g.arc(-off, 0, 10 * scale, 0, Math.PI * 2); g.fill();
        });
        ctx.drawImage(cockSpr.cv, 310 - cockSpr.ox * invScale, 60 - cockSpr.oy * invScale, cockSpr.w * invScale, cockSpr.h * invScale);
        ctx.fillStyle = '#ffebb5';
      } else { ctx.fillStyle = '#1a1a1a'; }
      ctx.beginPath(); ctx.arc(310, 60, 10, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = st.outline; ctx.lineWidth = 2; ctx.stroke();

      ctx.strokeStyle = gBrass; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(85, 230); ctx.lineTo(680, 230); ctx.stroke();
      ctx.strokeStyle = st.mast; ctx.beginPath(); ctx.moveTo(310, 25); ctx.lineTo(310, -50); ctx.stroke();
      ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(170, 150); ctx.lineTo(170, -20); ctx.stroke();
      ctx.strokeStyle = st.rig; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(310, -30); ctx.lineTo(170, 50); ctx.stroke(); ctx.beginPath(); ctx.moveTo(310, -10); ctx.lineTo(450, 160); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(170, 0); ctx.lineTo(80, 230); ctx.stroke(); ctx.beginPath(); ctx.moveTo(170, 50); ctx.lineTo(220, 150); ctx.stroke();

      // flag, blown along the wind
      var fx = 310, fy = -45, fw = -55, fh = 35;
      var wave1 = Math.sin(nt * 8) * 8, wave2 = Math.sin(nt * 8 - 1) * 8;
      ctx.fillStyle = st.flag;
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.quadraticCurveTo(fx + fw * 0.5, fy + wave1, fx + fw, fy + wave2); ctx.lineTo(fx + fw, fy + fh + wave2); ctx.quadraticCurveTo(fx + fw * 0.5, fy + fh + wave1, fx, fy + fh); ctx.closePath(); ctx.fill();
      var sx = fx + fw * 0.45, sy = fy + fh * 0.5 + wave1 * 0.5, sr1 = 7.5, sr2 = 3, rot = Math.PI / 2 * 3, step = Math.PI / 5;
      ctx.fillStyle = st.star;
      ctx.beginPath(); for (var i = 0; i < 5; i++) { ctx.lineTo(sx + Math.cos(rot) * sr1, sy + Math.sin(rot) * sr1); rot += step; ctx.lineTo(sx + Math.cos(rot) * sr2, sy + Math.sin(rot) * sr2); rot += step; } ctx.closePath(); ctx.fill();

      ctx.fillStyle = gMetal; ctx.fill(SPATH.sb); ctx.fillRect(238, -10, 24, 60);
      ctx.fillStyle = gBrass; ctx.fillRect(235, 30, 30, 5); ctx.fillRect(235, 10, 30, 5);
      ctx.fillStyle = st.stackCap; ctx.fillRect(232, -15, 36, 8);

      ctx.fillStyle = gMetal; ctx.strokeStyle = st.stackCap; ctx.lineWidth = 2;
      ctx.fill(SPATH.p1); ctx.stroke(SPATH.p1); ctx.fill(SPATH.p2); ctx.stroke(SPATH.p2); ctx.fill(SPATH.p3); ctx.stroke(SPATH.p3);

      drawPropeller(495, 215); drawPropeller(565, 222); drawPropeller(715, 245);

      ctx.strokeStyle = gMetal; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(260, 260); ctx.lineTo(310, 180); ctx.stroke(); ctx.beginPath(); ctx.moveTo(400, 265); ctx.lineTo(380, 180); ctx.stroke(); ctx.beginPath(); ctx.moveTo(530, 260); ctx.lineTo(450, 180); ctx.stroke();

      ctx.fillStyle = gMetal;
      ctx.beginPath(); roundRectSafe(ctx, 250, 340, 80, 35, 15); ctx.fill(); ctx.stroke();
      ctx.beginPath(); roundRectSafe(ctx, 350, 325, 90, 40, 20); ctx.fill(); ctx.stroke();
      ctx.beginPath(); roundRectSafe(ctx, 460, 305, 60, 30, 15); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#050505';
      ctx.fillRect(270, 340, 4, 35); ctx.fillRect(310, 340, 4, 35);
      ctx.fillRect(375, 325, 5, 40); ctx.fillRect(415, 325, 5, 40);

      ctx.fillStyle = gWing; ctx.strokeStyle = st.wingStroke; ctx.lineWidth = 2;
      ctx.fill(SPATH.wf); ctx.stroke(SPATH.wf);
      ctx.strokeStyle = st.wingLine; ctx.lineWidth = 2;
      ctx.stroke(SPATH.wfl1); ctx.stroke(SPATH.wfl2); ctx.stroke(SPATH.wfl3); ctx.stroke(SPATH.wfl4); ctx.stroke(SPATH.wfl5);

      if (isNight || t < 0.8) {
        var blinkR = 0.5 + 0.5 * Math.sin(nt * 6);
        if (blinkR > 0) {
          var rdSpr = getShadowSprite('sred|' + scKey, 5 * scale + 24, 5 * scale + 24, 12, '#ff0000', function (g, off) {
            g.fillStyle = '#000';
            g.beginPath(); g.arc(-off, 0, 5 * scale, 0, Math.PI * 2); g.fill();
          });
          ctx.globalAlpha = a * blinkR;
          ctx.drawImage(rdSpr.cv, 740 - rdSpr.ox * invScale, 265 - rdSpr.oy * invScale, rdSpr.w * invScale, rdSpr.h * invScale);
          ctx.drawImage(rdSpr.cv, 40 - rdSpr.ox * invScale, 230 - rdSpr.oy * invScale, rdSpr.w * invScale, rdSpr.h * invScale);
          ctx.fillStyle = 'rgb(255, 60, 60)';
          ctx.beginPath(); ctx.arc(740, 265, 5, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(40, 230, 5, 0, Math.PI * 2); ctx.fill();
        }

        var blinkW = 0.2 + 0.6 * Math.sin(nt * 3);
        if (blinkW > 0) {
          var whSpr = getShadowSprite('swh|' + scKey, 3 * scale + 30, 3 * scale + 30, 15, '#c8dcff', function (g, off) {
            g.fillStyle = '#000';
            g.beginPath(); g.arc(-off, 0, 3 * scale, 0, Math.PI * 2); g.fill();
          });
          ctx.globalAlpha = a * blinkW;
          ctx.drawImage(whSpr.cv, 175 - whSpr.ox * invScale, 325 - whSpr.oy * invScale, whSpr.w * invScale, whSpr.h * invScale);
          ctx.drawImage(whSpr.cv, 470 - whSpr.ox * invScale, 330 - whSpr.oy * invScale, whSpr.w * invScale, whSpr.h * invScale);
          ctx.drawImage(whSpr.cv, 285 - whSpr.ox * invScale, 45 - whSpr.oy * invScale, whSpr.w * invScale, whSpr.h * invScale);
          ctx.fillStyle = 'rgb(200, 220, 255)';
          ctx.beginPath(); ctx.arc(175, 325, 3, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(470, 330, 3, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(285, 45, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = a;
      }

      var birdSpr = isNight ? getShadowSprite('sbird|' + scKey, 2.5 * scale + 16, 2.5 * scale + 16, 8, '#00ffff', function (g, off) {
        g.fillStyle = 'rgba(0,0,0,0.9)';
        g.beginPath(); g.arc(-off, 0, 2.5 * scale, 0, Math.PI * 2); g.fill();
      }) : null;
      function drawBird(bx, by, wingPhase) {
        ctx.save(); ctx.translate(bx, by);
        var flap = Math.sin(wingPhase) * 15;
        ctx.fillStyle = gBrass; ctx.beginPath(); ctx.ellipse(0, 0, 12, 6, 0.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = gWood; ctx.beginPath(); ctx.moveTo(0, -3); ctx.quadraticCurveTo(-10, -20 + flap, -25, -15 + flap); ctx.lineTo(0, 3); ctx.fill();
        if (birdSpr) ctx.drawImage(birdSpr.cv, 7 - birdSpr.ox * invScale, -2 - birdSpr.oy * invScale, birdSpr.w * invScale, birdSpr.h * invScale);
        ctx.fillStyle = isNight ? 'rgba(0, 255, 255, 0.9)' : 'rgba(255, 200, 50, 0.9)';
        ctx.beginPath(); ctx.arc(7, -2, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      drawBird(800, 80, nt * 12); drawBird(850, 110, nt * 12 + 1);
      drawBird(770, 150, nt * 12 + 2); drawBird(900, 60, nt * 12 + 3);

      if (!isNight) {
        ctx.strokeStyle = '#9e9e9e'; ctx.lineWidth = 1.5; ctx.fillStyle = '#fff';
        var bx = Math.sin(nt * 2) * 10, by = Math.sin(nt * 4) * 5;
        ctx.beginPath(); ctx.moveTo(580 + bx, 380 + by); ctx.quadraticCurveTo(590 + bx, 370 + by, 600 + bx, 380 + by); ctx.quadraticCurveTo(590 + bx, 375 + by, 580 + bx, 380 + by); ctx.fill(); ctx.stroke();
        var bx2 = Math.sin(nt * 2.3 + 1) * 12, by2 = Math.sin(nt * 4.6 + 1) * 6;
        ctx.beginPath(); ctx.moveTo(620 + bx2, 395 + by2); ctx.quadraticCurveTo(630 + bx2, 385 + by2, 640 + bx2, 395 + by2); ctx.quadraticCurveTo(630 + bx2, 390 + by2, 620 + bx2, 395 + by2); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }

    var CEL_MOON_COORDS = [[-0.2, -0.3], [0.3, -0.4], [0.1, 0.2], [-0.4, 0.1], [0.4, 0.3], [-0.1, 0.6], [0.5, -0.1], [-0.3, 0.5]];
    var CEL_MG = null, CEL_SG = null, CEL_FG = null, CEL_R = -1;
    // the sun and the moon share one place in the sky
    function celestialLayout() {
      var R = Math.max(65, Math.min(110, Math.min(W, H) * 0.11)), cx = W - R * 2.2, cy = 240;
      if (W < 768) { R = 50; cx = W - Math.max(65, Math.min(110, Math.min(W, H) * 0.11)) * 1.4 - 15; cy = 180; }
      return { R: R, x: cx, y: cy - R * 1.5 };
    }
    // the disc between the two: it grows from the sun's core to the moon while a circle slides in from the upper left and cuts the crescent
    function drawOrbBody(m, R) {
      var grow = span(m, .1, .75), slide = span(m, .3, .95), D = R * (.65 + .35 * grow), C = R * .95;
      var off = (D + C) * (1 - slide) + R * .3536 * slide, dx = -off * Math.SQRT1_2;
      ctx.fillStyle = 'rgb(' + Math.round(255 - 15 * grow) + ',' + Math.round(245 + 5 * grow) + ',' + Math.round(200 + 55 * grow) + ')';
      ctx.beginPath();
      if (off >= D + C - .01) ctx.arc(0, 0, D, 0, Math.PI * 2);
      else {
        // both circles meet on a line across the way from one centre to the other
        var along = (D * D - C * C + off * off) / (2 * off), a = Math.acos(Math.max(-1, Math.min(1, along / D))), b = Math.acos(Math.max(-1, Math.min(1, (off - along) / C)));
        var dir = -Math.PI * .75, back = Math.PI * .25;
        ctx.arc(0, 0, D, dir + a, dir - a + Math.PI * 2, false);
        ctx.arc(dx, dx, C, back + b, back - b, true);
      }
      ctx.closePath(); ctx.fill();
    }
    // sun is 1 for the sun, 0 for the moon, and anything between while one turns into the other
    function drawHolyCelestial(sun, nt) {
      ctx.save();
      var layout = celestialLayout(), R = layout.R, turn = 1 - sun;
      if (CEL_R !== R) {
        CEL_R = R;
        CEL_MG = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 3.2); CEL_MG.addColorStop(0, 'rgba(160, 210, 255, 0.4)'); CEL_MG.addColorStop(0.3, 'rgba(100, 160, 255, 0.1)'); CEL_MG.addColorStop(1, 'transparent');
        CEL_SG = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 5.5); CEL_SG.addColorStop(0, 'rgba(255, 245, 200, 0.85)'); CEL_SG.addColorStop(0.2, 'rgba(255, 210, 100, 0.4)'); CEL_SG.addColorStop(0.5, 'rgba(255, 150, 50, 0.15)'); CEL_SG.addColorStop(1, 'transparent');
        CEL_FG = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 2.2); CEL_FG.addColorStop(0, 'rgba(255,255,245,0.9)'); CEL_FG.addColorStop(0.3, 'rgba(255,240,180,0.35)'); CEL_FG.addColorStop(1, 'rgba(255,240,180,0)');
      }
      ctx.translate(layout.x, layout.y);
      // a small swell as the wave leaves
      if (burstAt && burstP < .5) { var swell = 1 + .09 * Math.sin(burstP * 2 * Math.PI) * (1 - burstP); ctx.scale(swell, swell); }

      // the petals fold into the disc first, then the rings and the crystal of the moon open around it
      var moonOp = span(turn, .4, .88), sunOp = 1 - span(turn, .3, .78), faceOp = 1 - span(turn, 0, .35);
      var moonScale = .78 + .22 * span(turn, .4, 1), fold = 1 - .72 * span(turn, 0, .72), sunRing = 1 - .12 * span(turn, 0, .78);

      if (moonOp > 0.001) {
        ctx.save(); ctx.scale(moonScale, moonScale); ctx.globalAlpha = moonOp; ctx.rotate(Math.sin(nt * 1.2) * 0.08);
        ctx.fillStyle = CEL_MG; ctx.beginPath(); ctx.arc(0, 0, R * 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(200, 230, 255, 0.8)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(0, 0, R * 2.1, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([2, 6]); ctx.beginPath(); ctx.arc(0, 0, R * 2.3, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = 'rgba(180, 210, 255, 0.4)'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.arc(0, 0, R * 2.45, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        for (var j = 0; j < 8; j++) { var ha = j * (Math.PI / 4) + nt * 0.05; ctx.beginPath(); ctx.arc(Math.cos(ha) * R * 2.1, Math.sin(ha) * R * 2.1, 1.5, 0, Math.PI * 2); ctx.fill(); }
        ctx.strokeStyle = 'rgba(150, 190, 255, 0.35)'; ctx.lineWidth = 1;
        for (var i = 0; i < 3; i++) {
          ctx.save(); ctx.rotate(nt * (0.2 + i * 0.05) + i * Math.PI / 3); ctx.beginPath(); ctx.ellipse(0, 0, R * 1.4, R * 0.4, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = 'rgba(255, 255, 255, 0.6)'; ctx.beginPath(); ctx.arc(R * 1.4, 0, 2, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(-R * 1.4, 0, 2, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(255, 255, 255, 0.4)'; ctx.beginPath(); ctx.arc(0, R * 0.4, 1.2, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(0, -R * 0.4, 1.2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        }
        ctx.fillStyle = 'rgba(8, 15, 35, 0.8)'; ctx.beginPath(); ctx.arc(0, 0, R * 0.9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff';
        CEL_MOON_COORDS.forEach(function (sc, i) { var sAlpha = 0.3 + 0.7 * Math.abs(Math.sin(nt * 2 + i)); ctx.globalAlpha = moonOp * sAlpha; ctx.beginPath(); ctx.arc(sc[0] * R, sc[1] * R, 1.2, 0, Math.PI * 2); ctx.fill(); }); ctx.globalAlpha = moonOp;
        ctx.fillStyle = 'rgba(150, 200, 255, 0.15)'; ctx.beginPath(); ctx.arc(0, 0, R * 0.8, -Math.PI * 0.25, Math.PI * 1.25, false); ctx.arc(-R * 0.15, -R * 0.15, R * 0.75, Math.PI * 1.25, -Math.PI * 0.25, true); ctx.fill();
        var mCreSpr = getShadowSprite('mcre|' + R.toFixed(2), R + 48, R + 48, 15, '#bce2ff', function (g, off) {
          g.fillStyle = 'rgba(0,0,0,0.98)';
          g.beginPath(); g.arc(-off, 0, R, -Math.PI * 0.35, Math.PI * 1.35, false); g.arc(-off - R * 0.25, -R * 0.25, R * 0.95, Math.PI * 1.35, -Math.PI * 0.35, true); g.fill();
        });
        ctx.drawImage(mCreSpr.cv, -mCreSpr.ox, -mCreSpr.oy, mCreSpr.w, mCreSpr.h);
        ctx.fillStyle = 'rgba(240, 250, 255, 0.98)'; ctx.beginPath(); ctx.arc(0, 0, R, -Math.PI * 0.35, Math.PI * 1.35, false); ctx.arc(-R * 0.25, -R * 0.25, R * 0.95, Math.PI * 1.35, -Math.PI * 0.35, true); ctx.fill();
        // faint maria sit on the lit crescent, clipped so the rings stay as they are
        ctx.save();
        ctx.beginPath(); ctx.arc(0, 0, R, -Math.PI * 0.35, Math.PI * 1.35, false); ctx.arc(-R * 0.25, -R * 0.25, R * 0.95, Math.PI * 1.35, -Math.PI * 0.35, true); ctx.clip();
        ctx.fillStyle = 'rgba(150, 175, 210, 0.16)';
        ctx.beginPath(); ctx.ellipse(-R * 0.18, -R * 0.12, R * 0.22, R * 0.14, 0.4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(R * 0.22, R * 0.18, R * 0.16, R * 0.11, -0.3, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(R * 0.05, R * 0.42, R * 0.12, R * 0.08, 0.2, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.strokeStyle = 'rgba(180, 220, 255, 0.5)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(-R * 0.1, -R * 0.1, R * 0.6, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.arc(R * 0.5, R * 0.5, R * 0.1, 0, Math.PI * 2); ctx.stroke();
        ctx.save(); ctx.translate(R * 0.1, R * 0.9); ctx.rotate(Math.sin(nt * 2.5) * 0.12); ctx.strokeStyle = 'rgba(200, 230, 255, 0.7)'; ctx.lineWidth = 0.8; ctx.setLineDash([2, 2]); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, R * 0.65); ctx.stroke(); ctx.setLineDash([]);
        var cryY = R * 0.825;
        var mCrySpr = getShadowSprite('mcry|' + R.toFixed(2), R * 0.12 + 22, R * 0.175 + 22, 10, '#88ccff', function (g, off) {
          g.fillStyle = 'rgba(0,0,0,0.95)';
          g.beginPath(); g.moveTo(-off, R * 0.65 - cryY); g.lineTo(-off + R * 0.12, R * 0.78 - cryY); g.lineTo(-off, R * 1.0 - cryY); g.lineTo(-off - R * 0.12, R * 0.78 - cryY); g.closePath(); g.fill();
          g.strokeStyle = 'rgba(0,0,0,0.8)'; g.lineWidth = 0.5;
          g.beginPath(); g.moveTo(-off, R * 0.65 - cryY); g.lineTo(-off, R * 1.0 - cryY); g.stroke();
          g.beginPath(); g.moveTo(-off - R * 0.12, R * 0.78 - cryY); g.lineTo(-off + R * 0.12, R * 0.78 - cryY); g.stroke();
        });
        ctx.drawImage(mCrySpr.cv, -mCrySpr.ox, cryY - mCrySpr.oy, mCrySpr.w, mCrySpr.h);
        ctx.fillStyle = 'rgba(180, 240, 255, 0.95)'; ctx.beginPath(); ctx.moveTo(0, R * 0.65); ctx.lineTo(R * 0.12, R * 0.78); ctx.lineTo(0, R * 1.0); ctx.lineTo(-R * 0.12, R * 0.78); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(0, R * 0.65); ctx.lineTo(0, R * 1.0); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-R * 0.12, R * 0.78); ctx.lineTo(R * 0.12, R * 0.78); ctx.stroke();
        ctx.restore(); ctx.restore();
      }

      if (sunOp > 0.001) {
        ctx.save(); ctx.scale(sunRing, sunRing); ctx.globalAlpha = sunOp;
        ctx.fillStyle = CEL_SG; ctx.beginPath(); ctx.arc(0, 0, R * 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255, 230, 120, 0.8)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(0, 0, R * 2.4, 0, Math.PI * 2); ctx.stroke();
        ctx.save(); ctx.rotate(nt * 0.06); ctx.strokeStyle = 'rgba(255, 210, 100, 0.6)'; ctx.setLineDash([1, 6, 3, 6]); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 0, R * 2.65, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
        ctx.save(); ctx.rotate(-nt * 0.09); ctx.fillStyle = 'rgba(255, 240, 150, 0.9)';
        for (var j = 0; j < 12; j++) {
          var ha = j * (Math.PI / 6), cx_diamond = Math.cos(ha) * R * 2.4, cy_diamond = Math.sin(ha) * R * 2.4;
          ctx.beginPath(); ctx.moveTo(cx_diamond, cy_diamond - 3); ctx.lineTo(cx_diamond + 3, cy_diamond); ctx.lineTo(cx_diamond, cy_diamond + 3); ctx.lineTo(cx_diamond - 3, cy_diamond); ctx.fill();
          var ha_dot = ha + (Math.PI / 12); ctx.beginPath(); ctx.arc(Math.cos(ha_dot) * R * 2.55, Math.sin(ha_dot) * R * 2.55, 1.2, 0, Math.PI * 2); ctx.fill();
        } ctx.restore();
        ctx.save(); ctx.rotate(nt * 0.02);
        for (var k = 0; k < 6; k++) { ctx.rotate(Math.PI / 3); ctx.fillStyle = 'rgba(255, 220, 100, 0.9)'; ctx.beginPath(); ctx.moveTo(0, -R * 2.4); ctx.lineTo(R * 0.05, -R * 2.4 + R * 0.08); ctx.lineTo(0, -R * 2.4 + R * 0.16); ctx.lineTo(-R * 0.05, -R * 2.4 + R * 0.08); ctx.fill(); ctx.beginPath(); ctx.arc(0, -R * 2.15, 2, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();
        ctx.save(); ctx.scale(fold, fold); ctx.rotate(-nt * 0.025); ctx.fillStyle = 'rgba(255, 190, 50, 0.5)'; var stretch4 = 1 + 0.15 * Math.sin(nt * 2.5);
        for (var j = 0; j < 16; j++) { ctx.rotate(Math.PI / 8); ctx.beginPath(); ctx.moveTo(0, -R * 0.7); ctx.lineTo(R * 0.06, -R * 1.9 * stretch4); ctx.lineTo(0, -R * 2.3 * stretch4); ctx.lineTo(-R * 0.06, -R * 1.9 * stretch4); ctx.fill(); }
        ctx.restore();
        ctx.save(); ctx.scale(fold, fold); ctx.rotate(nt * 0.035); ctx.fillStyle = 'rgba(255, 210, 80, 0.7)'; var stretch5 = 1 + 0.15 * Math.sin(nt * 2.5 + Math.PI);
        for (var j = 0; j < 16; j++) { ctx.rotate(Math.PI / 8); ctx.beginPath(); ctx.moveTo(0, -R * 0.6); ctx.lineTo(R * 0.1, -R * 1.0 * stretch5); ctx.lineTo(0, -R * 1.4 * stretch5); ctx.lineTo(-R * 0.1, -R * 1.0 * stretch5); ctx.fill(); }
        ctx.restore();
        ctx.save(); ctx.scale(fold, fold); ctx.rotate(-nt * 0.025); var stretch6 = 1 + 0.08 * Math.cos(nt * 2.5);
        var petSpr = null, petCy = 0;
        // quantizes petal length into 16 steps so all 8 petals share one shadow sprite per step
        var pq = Math.round(((stretch6 - 0.92) / 0.16) * 15);
        if (pq < 0) pq = 0; else if (pq > 15) pq = 15;
        var stq = 0.92 + (pq / 15) * 0.16;
        petCy = -R * (0.3 + 1.75 * stq) * 0.5;
        var petHalfY = R * (0.875 * stq - 0.15) + 25;
        petSpr = getShadowSprite('spet|' + R.toFixed(2) + '|' + pq, R * 0.2 + 25, petHalfY, 10, 'rgba(255, 150, 0, 0.5)', function (g, off) {
          g.fillStyle = 'rgba(0,0,0,0.95)';
          g.beginPath(); g.moveTo(-off, -R * 0.3 - petCy); g.quadraticCurveTo(-off + R * 0.35, -R * 0.8 * stq - petCy, -off, -R * 1.75 * stq - petCy); g.quadraticCurveTo(-off - R * 0.35, -R * 0.8 * stq - petCy, -off, -R * 0.3 - petCy); g.fill();
        });
        for (var i = 0; i < 8; i++) {
          ctx.save(); ctx.rotate((Math.PI / 4) * i);
          if (petSpr) {
            ctx.drawImage(petSpr.cv, -petSpr.ox, petCy - petSpr.oy, petSpr.w, petSpr.h);
            ctx.fillStyle = 'rgba(255, 235, 120, 0.95)'; ctx.beginPath(); ctx.moveTo(0, -R * 0.3); ctx.quadraticCurveTo(R * 0.35, -R * 0.8 * stretch6, 0, -R * 1.75 * stretch6); ctx.quadraticCurveTo(-R * 0.35, -R * 0.8 * stretch6, 0, -R * 0.3); ctx.fill();
          } else {
            ctx.fillStyle = 'rgba(255, 235, 120, 0.95)'; ctx.shadowBlur = 10 * S; ctx.shadowColor = 'rgba(255, 150, 0, 0.5)'; ctx.beginPath(); ctx.moveTo(0, -R * 0.3); ctx.quadraticCurveTo(R * 0.35, -R * 0.8 * stretch6, 0, -R * 1.75 * stretch6); ctx.quadraticCurveTo(-R * 0.35, -R * 0.8 * stretch6, 0, -R * 0.3); ctx.fill(); ctx.shadowBlur = 0;
          }
          ctx.fillStyle = 'rgba(255, 255, 220, 0.9)'; ctx.beginPath(); ctx.moveTo(0, -R * 0.4); ctx.quadraticCurveTo(R * 0.12, -R * 0.8 * stretch6, 0, -R * 1.45 * stretch6); ctx.quadraticCurveTo(-R * 0.12, -R * 0.8 * stretch6, 0, -R * 0.4); ctx.fill();
          ctx.rotate(Math.PI / 8); ctx.strokeStyle = 'rgba(255, 240, 180, 0.9)'; ctx.lineWidth = 1.5; var rayLen = R * 1.5 * stretch6; ctx.beginPath(); ctx.moveTo(0, -R * 0.5); ctx.lineTo(0, -rayLen); ctx.stroke();
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -rayLen, R * 0.05, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        } ctx.restore();
        var sCoreSpr = getShadowSprite('scoe|' + R.toFixed(2), R * 0.65 + 60, R * 0.65 + 60, 25, '#ffaa00', function (g, off) {
          g.fillStyle = '#000';
          g.beginPath(); g.arc(-off, 0, R * 0.65, 0, Math.PI * 2); g.fill();
        });
        ctx.drawImage(sCoreSpr.cv, -sCoreSpr.ox, -sCoreSpr.oy, sCoreSpr.w, sCoreSpr.h);
        ctx.restore();
      }

      // the body fades only once the crescent under it is complete
      if (turn < .999) { ctx.globalAlpha = 1 - span(turn, .88, 1); drawOrbBody(turn, R); ctx.globalAlpha = 1; }

      if (sunOp > 0.001) {
        ctx.save(); ctx.scale(sunRing, sunRing); ctx.globalAlpha = faceOp;
        ctx.save(); ctx.rotate(nt * 0.015); ctx.strokeStyle = 'rgba(220, 120, 10, 0.8)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, 0, R * 0.45, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([3, 5]); ctx.beginPath(); ctx.arc(0, 0, R * 0.35, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(255, 140, 0, 0.9)';
        for (var i = 0; i < 8; i++) { ctx.rotate(Math.PI / 4); ctx.beginPath(); ctx.moveTo(0, -R * 0.08); ctx.lineTo(R * 0.06, -R * 0.08); ctx.lineTo(0, -R * 0.28); ctx.lineTo(-R * 0.06, -R * 0.08); ctx.closePath(); ctx.fill(); } ctx.restore();
        ctx.globalAlpha = sunOp;
        ctx.fillStyle = '#fff';
        for (var m = 0; m < 12; m++) { var am = nt * 0.5 + m * (Math.PI * 2 / 12), dist = R * 1.3 + Math.sin(nt * 2.5 + m) * R * 0.4; ctx.globalAlpha = sunOp * (0.3 + 0.7 * Math.abs(Math.sin(nt * 3 + m))); ctx.beginPath(); ctx.arc(Math.cos(am) * dist, Math.sin(am) * dist, 1.5 + Math.random(), 0, Math.PI * 2); ctx.fill(); }
        ctx.globalAlpha = sunOp;
        var flarePulse = Math.pow(Math.max(0, Math.sin(nt * 0.11)), 10);
        if (flarePulse > 0.01) {
          ctx.globalAlpha = sunOp * flarePulse;
          ctx.fillStyle = CEL_FG; ctx.beginPath(); ctx.arc(0, 0, R * 2.2, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1;
          for (var fr = 0; fr < 4; fr++) { ctx.save(); ctx.rotate(fr * Math.PI / 4 + nt * 0.02); ctx.beginPath(); ctx.moveTo(0, -R * 2.6); ctx.lineTo(0, R * 2.6); ctx.stroke(); ctx.restore(); }
        }
        ctx.globalAlpha = sunOp; ctx.restore();
      }
      ctx.restore();
    }

    // the three colour bands drift slowly, so they are drawn at half resolution about six times a second and pasted each frame
    var SKY_BANDS = [
      { y: 0.06, col1: 'rgba(0,255,160,', col2: 'rgba(0,180,255,', amp: 0.035, spd: 0.8, wv: 3.5 },
      { y: 0.12, col1: 'rgba(100,50,220,', col2: 'rgba(150,50,255,', amp: 0.028, spd: 0.6, wv: 2.8 },
      { y: 0.18, col1: 'rgba(0,220,200,', col2: 'rgba(0,140,255,', amp: 0.030, spd: 1.0, wv: 4.5 }
    ];
    var SKY_BAND_SCALE = 0.5;
    var SKY_BAND_REACH = 0.7;
    var skyBandCv = document.createElement('canvas'), skyBandCx = skyBandCv.getContext('2d');
    var skyBandAt = -1e9, skyBandW = 0, skyBandH = 0;
    function drawSkyBands(starAlpha) {
      var bw = Math.max(1, Math.round(W * SKY_BAND_SCALE)), bh = Math.max(1, Math.round(H * SKY_BAND_REACH * SKY_BAND_SCALE));
      if (skyBandW !== bw || skyBandH !== bh) {
        skyBandCv.width = bw; skyBandCv.height = bh; skyBandW = bw; skyBandH = bh; skyBandAt = -1e9;
      }
      if (activeTime - skyBandAt > 160) {
        skyBandAt = activeTime;
        var c = skyBandCx, nt = activeTime * 0.001, tTime = activeTime * 0.0003;
        c.setTransform(SKY_BAND_SCALE, 0, 0, SKY_BAND_SCALE, 0, 0);
        c.clearRect(0, 0, W, H);
        SKY_BANDS.forEach(function (b) {
          var baseY = b.y * H;
          c.beginPath(); c.moveTo(0, H); c.lineTo(0, baseY);
          for (var xi = 0; xi <= 100; xi++) {
            var xp = (xi / 100) * W;
            var wave = Math.sin(xi / 100 * Math.PI * b.wv + tTime * b.spd * 2) * b.amp * H
              + Math.sin(xi / 100 * Math.PI * b.wv * 1.6 + tTime * b.spd * 1.3 + 1.2) * b.amp * 0.5 * H;
            c.lineTo(xp, baseY + wave);
          }
          c.lineTo(W, H); c.closePath();
          var grad = c.createLinearGradient(0, baseY - H * 0.15, 0, H);
          var pulse = 0.04 + 0.03 * Math.sin(nt * 0.3 + b.spd);
          grad.addColorStop(0, b.col1 + '0)'); grad.addColorStop(0.35, b.col1 + (pulse * 0.8) + ')'); grad.addColorStop(0.5, b.col2 + (pulse * 1.1) + ')'); grad.addColorStop(0.65, b.col1 + (pulse * 0.8) + ')'); grad.addColorStop(1, b.col1 + '0)');
          c.fillStyle = grad; c.fill();
        });
        // the bands are nearly invisible below 70% of the screen, so the side canvas stops there and a short fade hides its edge
        var fadeTop = H * (SKY_BAND_REACH - 0.15), fade = c.createLinearGradient(0, fadeTop, 0, H * SKY_BAND_REACH);
        fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,1)');
        c.globalCompositeOperation = 'destination-out';
        c.fillStyle = fade; c.fillRect(0, fadeTop, W, H * 0.15 + 1);
        c.globalCompositeOperation = 'source-over';
      }
      ctx.save(); ctx.globalAlpha = starAlpha; ctx.drawImage(skyBandCv, 0, 0, W, H * SKY_BAND_REACH); ctx.restore();
    }

    var _skyGrad = null, _skyKey = '';
    function paintSkyGradient(t) {
      var key = H + '|' + t;
      if (_skyKey !== key) {
        _skyKey = key;
        var sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, 'rgb(' + lerpC('#0a1026', '#135c9e', t) + ')');
        sky.addColorStop(.35, 'rgb(' + lerpC('#0f1a3a', '#358ece', t) + ')');
        sky.addColorStop(.65, 'rgb(' + lerpC('#152650', '#62d2d6', t) + ')');
        sky.addColorStop(.85, 'rgb(' + lerpC('#1c2658', '#f0d4a4', t) + ')');
        sky.addColorStop(1, 'rgb(' + lerpC('#26225c', '#e8b46a', t) + ')');
        _skyGrad = sky;
      }
      ctx.fillStyle = _skyGrad; ctx.fillRect(0, 0, W, H);
    }
    var _cyanGrad = null, _cyanKey = '';
    var _glowGrad = null, _glowKey = '';

    function render(frameTime) {
      if (!isTabActive) return;
      var now = frameTime || performance.now();
      // the planned wait between two pictures is not a stutter, so it is left out of the measured gap
      var rafGap = now - lastRafTick - idleWait;
      // two frames in a row without a wait show how long one refresh of this display takes
      if (!idleWait && rafGap > 3 && rafGap < displayFrame) displayFrame = rafGap;
      idleWait = 0;
      lastRafTick = now;
      var themeGoal = document.body.classList.contains('an-day-mode') ? 1 : 0;
      // a theme switch rebuilds layers for a moment, so Auto judges frames again only after it has settled
      if (themeT !== themeGoal || orbClock < ORB_MS) { autoGraceUntil = Math.max(autoGraceUntil, now + 1500); slowFrameCount = 0; }
      if (sceneQualityPreference === 'auto') {
        if (sceneQuality === 'balanced') {
          if (activeTime > 2500 && now > autoGraceUntil) slowFrameCount = rafGap > 50 ? slowFrameCount + 1 : Math.max(0, slowFrameCount - 1);
          if (slowFrameCount >= 6) setAutoTier('lite', 'lite');
        } else if (sceneQuality === 'full') {
          // full asks for 60fps, so a gap past 40ms means the machine cannot keep up
          if (now > autoGraceUntil) slowFrameCount = rafGap > 40 ? slowFrameCount + 1 : Math.max(0, slowFrameCount - 1);
          if (slowFrameCount >= 12) setAutoTier('balanced', 'balanced');
        }
      }
      var frameInterval = sceneQuality === 'full' ? 1000 / 60 : sceneQuality === 'balanced' ? 1000 / 30 : 1000 / 20;
      // the switch between day and night is drawn at every refresh where the scene is light enough
      if ((orbClock < ORB_MS || burstAt) && sceneQuality !== 'lite' && drawCostAvg < 8) frameInterval = 1000 / 60;
      var elapsed = now - lastRenderTick;
      // a small tolerance keeps a 30fps target on a 60Hz display from slipping to every third refresh, which reads as judder
      if (elapsed < frameInterval - 3) { mainRafId = requestAnimationFrame(render); return; }
      flushScroll();
      frameScale = lastRenderTick === 0 ? 1 : Math.min(4, Math.max(0.5, elapsed / 16.667));
      lastRenderTick = now;
      activeTime += Math.min(now - lastTick, 100);
      lastTick = now;
      // sleeps until just before the refresh that shows the next picture, so the page makes no frames in between only to skip them
      var wait = Math.floor((Math.ceil((frameInterval - 3) / displayFrame - 0.05) - 0.6) * displayFrame);
      if (wait >= 10) {
        idleWait = wait;
        mainWaitId = setTimeout(function () { mainRafId = requestAnimationFrame(render); }, wait);
      } else {
        mainRafId = requestAnimationFrame(render);
      }
      var drawStart = performance.now();

      ctx.clearRect(0, 0, W, H);
      // once the castle is fully opaque it hides the sky, mountains and mist below the horizon, so they are clipped to the area above it
      var occludeY = casA >= 0.999 ? Math.min(H, Math.ceil(H * (H > W ? 0.65 : 0.82)) + 2) : H;
      var occluding = occludeY < H;
      if (occluding) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, occludeY); ctx.clip(); }
      var nt = activeTime * .001;
      _lerpCCache = {};

      // the switch follows elapsed time, so it takes equally long on every tier
      stepDayNight(themeGoal, frameScale * 16.667);

      paintSkyGradient(themeT);

      var horizonCyan = mtnA * themeT;
      if (horizonCyan > 0.01) {
        var bandH = H * 0.54;
        var cKey = H + '|' + horizonCyan;
        if (_cyanKey !== cKey) {
          _cyanKey = cKey;
          var cb = ctx.createLinearGradient(0, 0, 0, bandH);
          cb.addColorStop(0, 'rgba(75,163,227,0)');
          cb.addColorStop(0.3, 'rgba(66,190,222,' + (0.55 * horizonCyan) + ')');
          cb.addColorStop(0.56, 'rgba(160,228,238,' + (0.88 * horizonCyan) + ')');
          cb.addColorStop(0.78, 'rgba(255,214,226,' + (0.85 * horizonCyan) + ')');
          cb.addColorStop(1, 'rgba(255,214,226,0)');
          _cyanGrad = cb;
        }
        ctx.fillStyle = _cyanGrad; ctx.fillRect(0, 0, W, bandH);
      }
      var horizonNight = mtnA * (1 - themeT);
      if (horizonNight > 0.01) drawNightHorizon(horizonNight);

      stepBurst(now);
      drawHolyCelestial(orbT, nt + orbSpin);

      var starAlpha = Math.max(0, 1 - themeT * 1.5);
      if (starAlpha > 0) {
        var front = burstAt && !burstGoal ? celestialLayout() : null;
        for (var si = 0; si < STARS.length; si++) {
          var s = STARS[si];
          s.a = Math.max(.03, Math.min(1, s.a + s.da * frameScale)); if (s.a >= 1 || s.a <= .03) s.da *= -1;
          var sx = s.x * W, sy = s.y * H;
          if (front) {
            // each star flares once when the edge of the wave passes it
            var behind = (burstR - Math.hypot(sx - front.x, sy - front.y)) / 260;
            if (behind > 0 && behind < 1) {
              var flare = Math.sin(Math.sqrt(behind) * Math.PI), fl = 2 + 5 * s.r * flare;
              ctx.strokeStyle = 'rgba(214,236,255,' + .8 * flare + ')'; ctx.lineWidth = .8;
              ctx.beginPath(); ctx.moveTo(sx - fl, sy); ctx.lineTo(sx + fl, sy); ctx.moveTo(sx, sy - fl); ctx.lineTo(sx, sy + fl); ctx.stroke();
            }
          }
          // a quick soft shimmer rides on the slow glow, each star in its own time, and never lifts it past its full light
          var shimmer = (.4 + .6 * s.a) * (.74 + .26 * Math.sin(nt * (2 + s.r) + s.ph * 5)), tint = STAR_TINTS[Math.floor(s.ph * 7) % 5];
          if (s.sp) {
            var br = .9 * shimmer, sz = s.r + 1.4 + Math.sin(nt * 3 + s.ph) * .6;
            ctx.strokeStyle = 'rgba(' + tint + ',' + (br * starAlpha) + ')'; ctx.lineWidth = .6;
            ctx.beginPath(); ctx.moveTo(sx - sz, sy); ctx.lineTo(sx + sz, sy); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(sx, sy - sz); ctx.lineTo(sx, sy + sz); ctx.stroke();
          } else {
            ctx.beginPath(); ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(' + tint + ',' + 0.75 * shimmer * starAlpha + ')';
            ctx.fill();
          }
        }
      }

      if (skyA * starAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = skyA * starAlpha;
      if (W < 768) {
        var orb = celestialLayout();
        ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(orb.x, orb.y, orb.R, 0, Math.PI * 2); ctx.clip('evenodd');
      }
      var pisc = W < 768 ? 4.0 : 2.5;
      var pisr = W < 768 ? 1.5 : 1.0;
      ctx.strokeStyle = 'rgba(180,210,255,.45)'; ctx.lineWidth = W < 768 ? 2.5 : 1.8;
      PIL.forEach(function (l) {
        var ax = (PIS[l[0]].x - .5) * pisc + .5, ay = (PIS[l[0]].y - .15) * pisc + .15;
        var bx = (PIS[l[1]].x - .5) * pisc + .5, by = (PIS[l[1]].y - .15) * pisc + .15;
        ctx.beginPath(); ctx.moveTo(ax * W, ay * H); ctx.lineTo(bx * W, by * H); ctx.stroke();
      });
      PIS.forEach(function (st, i) {
        var px = (st.x - .5) * pisc + .5, py = (st.y - .15) * pisc + .15;
        var tw = .5 + .45 * Math.sin(nt * 1.4 + i * .9), rr = (i === 0 || i === 7 || i === 12 ? 4 : 2.5) * pisr;
        var sg = ctx.createRadialGradient(px * W, py * H, 0, px * W, py * H, rr * 4); sg.addColorStop(0, 'rgba(180,210,255,' + tw * .5 + ')'); sg.addColorStop(1, 'transparent');
        ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(px * W, py * H, rr * 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(230,245,255,' + Math.min(1, tw * 1.3) + ')'; ctx.beginPath(); ctx.arc(px * W, py * H, rr, 0, Math.PI * 2); ctx.fill();
      });
      ctx.restore();
      }

      if (starAlpha > 0 && sceneQuality !== 'lite') drawSkyBands(starAlpha);

      for (var i = SH.length - 1; i >= 0; i--) {
        var s = SH[i];
        s.trail.push({ x: s.x, y: s.y });
        var maxTrail = Math.max(8, Math.round(28 / frameScale));
        while (s.trail.length > maxTrail) s.trail.shift();
        s.x += s.vx * frameScale; s.y += s.vy * frameScale; s.life -= s.decay * frameScale;
        if (s.life <= 0) { SH.splice(i, 1); continue; }
        for (var tIdx = 1; tIdx < s.trail.length; tIdx++) {
          var pct = tIdx / s.trail.length;
          ctx.beginPath(); ctx.moveTo(s.trail[tIdx - 1].x, s.trail[tIdx - 1].y); ctx.lineTo(s.trail[tIdx].x, s.trail[tIdx].y);
          ctx.strokeStyle = 'rgba(255,240,180,' + pct * s.life * 0.9 * starAlpha + ')'; ctx.lineWidth = pct * 3 * s.life; ctx.stroke();
        }
      }

      if (mtnA > 0) drawMtns(mtnA, themeT);
      if (shipA > 0) drawAirship(shipA, themeT);

      // fireworks do not depend on the castle, so a click launches them anywhere on the page
      // they are drawn after the mountains and before the castle, whose walls hide their foot
      // an error here must not stop the main animation loop
      try {
        renderFireworksLayer();
      } catch (fwErr) {
        ctx.globalCompositeOperation = 'source-over';
      }

      if (casA <= 0) {
        // nothing below the castle is simulated off screen, so drop whatever a click left behind
        clearTreeMotion();
        for (var fi = FF.length - 1; fi >= 0; fi--) { if (FF[fi].isTemp) FF.splice(fi, 1); }
      }
      if (casA > 0) {
        if (sceneQuality === 'full') drawMist(casA * 0.5, false, themeT);
        drawForest(casA, themeT);
        if (occluding) { ctx.restore(); occluding = false; }
        drawCastleCached(casA, themeT, false);
        if (sceneQuality !== 'lite') drawMeadow(casA, themeT); else drawMeadowCached(casA, themeT);
        if (sceneQuality === 'lite') drawRiverCached(casA, themeT); else drawRiver(casA, themeT);
        if (sceneQuality !== 'lite') {
          drawMist(casA * 0.7, true, themeT);
          drawFireflies(casA, themeT);
        }
        if (sceneQuality !== 'lite') drawCherryBlossomTrees(casA, themeT);
      }

      var scenePulse = Math.pow(Math.max(0, Math.sin(nt * 0.07 + 2)), 12) * themeT;
      if (scenePulse > 0.01) {
        var shimmerG = ctx.createRadialGradient(W * 0.78, H * 0.18, 0, W * 0.78, H * 0.18, W * 0.6);
        shimmerG.addColorStop(0, 'rgba(255,240,205,' + (0.16 * scenePulse) + ')');
        shimmerG.addColorStop(1, 'rgba(255,240,205,0)');
        ctx.fillStyle = shimmerG; ctx.fillRect(0, 0, W, H);
      }

      ctx.globalCompositeOperation = 'overlay';
      var gKey = H + '|' + themeT;
      if (_glowKey !== gKey) {
        _glowKey = gKey;
        var fg = ctx.createLinearGradient(0, 0, 0, H);
        fg.addColorStop(0, 'rgba(' + lerpC('#18103c', '#1561a3', themeT) + ', 0.35)');
        fg.addColorStop(0.5, 'rgba(' + lerpC('#2e1a5a', '#3fb0a9', themeT) + ', 0.25)');
        fg.addColorStop(1, 'rgba(' + lerpC('#3d0f3c', '#d6be74', themeT) + ', 0.35)');
        _glowGrad = fg;
      }
      ctx.fillStyle = _glowGrad;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';

      // one pass over the finished picture, so sky, ridges and water share the same grain
      drawGrain();
      drawSwitchSparks();

      if (BLEED) {
        ctx.save();
        ctx.translate(0, 2 * H);
        ctx.scale(1, -1);
        ctx.drawImage(bg, 0, Math.round((H - BLEED) * S), Math.round(W * S), Math.round(BLEED * S), 0, H - BLEED, W, BLEED);
        ctx.restore();
      }

      // promotion is judged only while the castle is on screen, where full adds its work, and only after the grace period of a new tier
      if (sceneQualityPreference === 'auto' && (sceneQuality === 'balanced' || sceneQuality === 'full') && now > autoGraceUntil) {
        drawSamples++;
        var drawCost = performance.now() - drawStart;
        drawCostAvg = drawCostAvg === 0 ? drawCost : drawCostAvg * 0.9 + drawCost * 0.1;
        if (sceneQuality === 'balanced' && autoCanFull && casA > 0.5 && activeTime > 6000 && slowFrameCount === 0 && drawCostAvg < 5) {
          setAutoTier('full');
        } else if (sceneQuality === 'full' && drawSamples > 45 && drawCostAvg > 13) {
          setAutoTier('balanced', 'balanced');
        }
      }
    }
    function whenIdle(fn, timeout) {
      var ms = timeout || 1500;
      if (window.requestIdleCallback) requestIdleCallback(fn, { timeout: ms }); else setTimeout(fn, 200);
    }

    // shows the plain sky immediately and lets the first full scene frame start in an idle slot
    paintSkyGradient(themeT);
    whenIdle(function () { if (isTabActive && !lastRenderTick) render(); }, 250);

    // paints each cached layer near the foot of the page one per idle slot, nearest to the viewport first
    function warmScene() {
      var spare = document.createElement('canvas'), page = ctx;
      fitBuffer(spare, W, H);
      var spareCtx = spare.getContext('2d', { alpha: false });
      paintOn(spareCtx);
      var lite = sceneQuality === 'lite';
      var steps = [];
      // the sun, the moon and the shape between them, so the first switch does not wait for their glow
      [1, 0, .3].forEach(function (sun) { steps.push(function () { drawHolyCelestial(sun, 0); }); });
      steps.push(function () { if (!lite) drawSkyBands(1); });

      // prepare mountain ridge bitmaps one layer per idle slot without painting animated mist onto the spare canvas
      var isMobilePortrait = W < 768 && H > W;
      var mScale = isMobilePortrait ? 0.65 : (W < 768 ? 0.45 : 0.85);
      var MVW = W < 768 ? 900 : W;
      var yOffset = isMobilePortrait ? H * 0.12 : (W < 768 ? H * 0.32 : 0);
      var minPeakY = isMobilePortrait ? H * 0.20 : 0;
      function peakY(p) { var y = p[1] * H * mScale + yOffset; return minPeakY ? Math.max(y, minPeakY) : y; }
      steps.push(function () {
        if (!MTN_LAYERS || MTN_MVW !== MVW) { MTN_LAYERS = genMtnLayers(MVW); MTN_MVW = MVW; }
        var cacheKey = W + 'x' + H + ':' + MVW + ':' + S;
        if (MTN_CACHE_KEY !== cacheKey) {
          for (var mi = 0; mi < MTN_CACHE.length; mi++) {
            var oldM = MTN_CACHE[mi];
            if (!oldM) continue;
            oldM.night.width = oldM.night.height = 0;
            oldM.day.width = oldM.day.height = 0;
          }
          MTN_CACHE = [];
          MTN_CACHE_KEY = cacheKey;
        }
        var visX = Math.max(0, Math.floor((MVW - W) / 2));
        var visW = Math.min(Math.ceil(MVW), Math.ceil(W));
        var which = themeT >= 0.5 ? 'day' : 'night';
        var tt = themeT >= 0.5 ? 1 : 0;
        var mtnJobs = [];
        for (var i = 0; i < MTN_LAYERS.length; i++) {
          (function (idx) {
            mtnJobs.push(function () {
              var c = MTN_CACHE[idx];
              if (!c) {
                c = MTN_CACHE[idx] = { night: document.createElement('canvas'), day: document.createElement('canvas'), nightOn: false, dayOn: false, top: 0, w: 0, h: 0, s: 0 };
              }
              var layerTop = 1e9, pts = MTN_LAYERS[idx];
              for (var k = 0; k < pts.length; k++) { var yy = peakY(pts[k]); if (yy < layerTop) layerTop = yy; }
              c.top = Math.max(0, Math.floor(layerTop) - MTN_CACHE_MARGIN);
              var ch = Math.max(1, Math.ceil(H) - c.top);
              if (c.w !== visW || c.h !== ch || c.s !== S) {
                c.night.width = c.night.height = 0; c.day.width = c.day.height = 0;
                c.nightOn = false; c.dayOn = false;
                c.w = visW; c.h = ch; c.s = S;
              }
              if (!c[which + 'On']) paintMtnStill(c, which, tt, idx, MVW, peakY, visX, visW, ch);
            });
          })(i);
        }
        steps = mtnJobs.concat(steps);
      });

      steps.push(function () { drawForest(1, themeT); });
      steps.push(function () { drawCastleCached(1, themeT, false); });
      steps.push(function () {
        if (lite) drawMeadowCached(1, themeT);
        else {
          ensureMeadowGround();
          var bY0 = H * (H > W ? 0.65 : 0.82), mH0 = H - bY0, sc0 = Math.max(W / 1280, H > W ? 1.2 : 0.4);
          ensureMeadowData(bY0, mH0, sc0, W + '|' + H + '|' + S, W + '|' + H + '|' + S + '|' + themeT, themeT);
        }
      });
      steps.push(function () { if (lite) drawRiverCached(1, themeT); else ensureRiverWater(); });
      if (!lite) {
        steps.push(function () { drawRiver(1, themeT); });
        steps.push(function () { ensureCherryBlossoms(); });
      }
      function next() {
        if (document.documentElement.classList.contains('an-theme-swap')) { setTimeout(function () { whenIdle(next); }, 350); return; }
        var step = steps.shift();
        if (!step || casA > 0 || document.hidden) { spare.width = spare.height = 0; return; }
        ctx = spareCtx;
        try { step(); } catch (err) { } finally { ctx = page; }
        // asking for one pixel as a bitmap makes the browser run the queued drawing
        createImageBitmap(spare, 0, 0, 1, 1).then(function (bit) { bit.close(); whenIdle(next); }, function () { });
      }
      whenIdle(next);
    }
    window.addEventListener('load', function () { setTimeout(warmScene, 1200); });

    document.addEventListener('visibilitychange', function () {
      document.documentElement.classList.toggle('an-page-hidden', document.hidden);
      document.querySelectorAll('svg.lab-door-scene').forEach(function (svg) {
        if (!svg.pauseAnimations) return;
        if (document.hidden) svg.pauseAnimations(); else if (!svg.closest('.an-rest')) svg.unpauseAnimations();
      });
      if (document.hidden) {
        isTabActive = false;
        clearTimeout(fwTimeoutId);
        clearTimeout(shootTimeoutId);
        cancelAnimationFrame(mainRafId);
        clearTimeout(mainWaitId);
      } else {
        isTabActive = true;
        lastTick = performance.now();
        lastRafTick = lastTick;
        lastRenderTick = 0;
        // clears the running loop and timers first, because two 'visible' events in a row would start two loops side by side
        cancelAnimationFrame(mainRafId);
        clearTimeout(mainWaitId);
        clearTimeout(fwTimeoutId);
        clearTimeout(shootTimeoutId);
        idleWait = 0;
        render();
        scheduleFW(); scheduleShoot();
        if (themeT < 0.5) { makeFW(W * 0.5, H * 0.4); } else { spawnPetalBurst(W * 0.5, H * 0.5); }
      }
    });

    var SYMS = ['∑', '∫', '≈', 'Δ', 'μ', 'σ', 'λ', '∞', 'θ', 'π', 'β', 'ε', '{}', 'f(x)', 'def', '∂', '∇'];
    var SCOL = ['rgba(201,162,39,O)', 'rgba(168,127,22,O)', 'rgba(240,200,74,O)', 'rgba(210,200,240,O)'];
    var storm = document.createElement('div'); storm.id = 'an-storm'; document.body.appendChild(storm);
    // concrete per-symbol keyframes keep every floating symbol on the compositor
    var symRules = '';
    for (var i = 0; i < 22; i++) {
      var el = document.createElement('div'); el.className = 'an-sym';
      var op = (Math.random() * .07 + .04).toFixed(2);
      var col = SCOL[Math.floor(Math.random() * SCOL.length)].replace('O', op);
      el.innerText = SYMS[Math.floor(Math.random() * SYMS.length)];
      el.style.color = col; el.style.textShadow = '0 0 8px ' + col;
      el.style.fontSize = (Math.random() * .85 + .6) + 'rem'; el.style.left = (Math.random() * 100) + 'vw';
      var dur = Math.random() * 16 + 12;
      var rot = (Math.random() * 360 - 180).toFixed(1);
      symRules += '@keyframes anSymUp' + i + '{0%{transform:translateY(110vh) rotate(0deg);opacity:0}10%{opacity:' + op + '}90%{opacity:' + op + '}100%{transform:translateY(-10vh) rotate(' + rot + 'deg);opacity:0}}';
      el.style.animationName = 'anSymUp' + i;
      el.style.animationDuration = dur + 's'; el.style.animationDelay = '-' + (Math.random() * dur) + 's';
      storm.appendChild(el);
    }
    var symStyle = document.createElement('style');
    symStyle.textContent = symRules;
    document.head.appendChild(symStyle);

    // decorative loops rest while their part of the page is far outside the screen
    var restObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        e.target.classList.toggle('an-rest', !e.isIntersecting);
        var doorSvg = e.target.querySelector && e.target.querySelector('svg.lab-door-scene');
        if (doorSvg && doorSvg.pauseAnimations) {
          if (e.isIntersecting && !document.hidden) doorSvg.unpauseAnimations(); else doorSvg.pauseAnimations();
        }
      });
    }, { rootMargin: '200px' });
    document.querySelectorAll('.lab-door,.book-container,.shelf-motes,.shelf-inscription,.shelf-glow-sweep,.page__title,.exp-network,.contact-open-dot,.song-card,#mb-btn-force').forEach(function (el) { restObs.observe(el); });

    var obs = new IntersectionObserver(function (entries, o) { entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('reveal-visible'); o.unobserve(e.target); } }); }, { threshold: .1 });
    document.querySelectorAll('.reveal-item').forEach(function (el) { obs.observe(el); });

    document.querySelectorAll('.btn-cta-project,.tech-tag,.back-btn').forEach(function (btn) {
      btn.addEventListener('mousemove', function (ev) { var r = btn.getBoundingClientRect(); btn.style.transform = 'translate(' + (ev.clientX - r.left - r.width / 2) * .14 + 'px,' + (ev.clientY - r.top - r.height / 2) * .14 + 'px) scale(1.04)'; btn.style.transition = 'transform .1s ease-out'; });
      btn.addEventListener('mouseleave', function () { btn.style.transform = ''; btn.style.transition = 'all .45s cubic-bezier(.25,1,.5,1)'; });
    });

    function fixSidebar() {
      document.querySelectorAll('.author__urls-wrapper nav,.author__urls-wrapper .author__urls').forEach(function (el) {
        el.style.setProperty('opacity', '1', 'important');
        el.style.setProperty('visibility', 'visible', 'important');
      });
      document.querySelectorAll('.author__urls-wrapper button,.author__urls-wrapper [class*=\"btn\"]').forEach(function (el) { el.style.cssText = 'display:none!important;height:0!important;visibility:hidden!important;pointer-events:none!important;margin:0!important;padding:0!important;border:none!important;'; });
      document.querySelectorAll('.author__urls a,.sidebar a').forEach(function (a) { if (a.href && new URL(a.href).pathname !== '/blog/' && !a.href.startsWith('mailto') && !a.href.includes(window.location.hostname + window.location.pathname)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; } });
    }
    fixSidebar(); setTimeout(fixSidebar, 500); setTimeout(fixSidebar, 1500);

    var topBtn = document.createElement('button'); topBtn.id = 'an-top';
    topBtn.innerHTML = '<img src="/assets/images/kanade-chibi-120.webp" alt="Top" width="54" height="54" loading="lazy" decoding="async"><span>Back to top</span>';
    topBtn.onclick = function () { window.scrollTo({ top: 0, behavior: 'smooth' }); };
    document.body.appendChild(topBtn);

    window.addEventListener('pageshow', function () {
      document.body.style.overflow = '';
      var ov = document.getElementById('an-overlay'), bk = document.getElementById('an-book');
      if (ov) { ov.style.opacity = '0'; ov.style.pointerEvents = 'none'; }
      if (bk) anBookReset(bk);
      remeasure(); fixSidebar();
    });

    (function () {
      var KTHEME = 'an_theme', KTS = 'an_ts', KACT = 'an_act', TTL = 300000;
      setTimeout(function () {
        var d = document.body.classList.contains('an-day-mode');
        ['an-theme-icon-desktop'].forEach(function (id) {
          var ic = document.getElementById(id);
          if (!ic) return;
          ic.className = ic.className.replace(/fa-sun|fa-moon/g, '').trim();
          ic.classList.add(d ? 'fa-moon' : 'fa-sun');
        });
      }, 80);

      new MutationObserver(function () {
        try {
          var d = document.body.classList.contains('an-day-mode');
          sessionStorage.setItem(KTHEME, d ? 'day' : 'night'); sessionStorage.setItem(KTS, Date.now());
        } catch (e) { }
      }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

      // the chosen theme lasts for as long as a page stays open, also while its tab is in the background
      function ping() {
        try {
          var now = Date.now();
          sessionStorage.setItem(KACT, now);
          if (sessionStorage.getItem(KTHEME)) sessionStorage.setItem(KTS, now);
        } catch (e) { }
      }
      setInterval(ping, 30000);
      window.addEventListener('pageshow', function (e) {
        if (!e.persisted) return;
        try {
          var now = Date.now(), ts = +sessionStorage.getItem(KTS) || 0;
          document.body.classList.toggle('an-day-mode', !(sessionStorage.getItem(KTHEME) === 'night' && now - ts < TTL));
        } catch (err) { }
      });
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden) {
          try {
            if (Date.now() - (+sessionStorage.getItem(KACT) || 0) > TTL) {
              sessionStorage.removeItem(KTHEME); sessionStorage.removeItem(KTS); document.body.classList.add('an-day-mode');
              ['an-theme-icon-desktop'].forEach(function (id) {
                var ic = document.getElementById(id);
                if (!ic) return;
                ic.className = ic.className.replace(/fa-sun|fa-moon/g, '').trim();
                ic.classList.add('fa-moon');
              });
            }
          } catch (e) { }
        }
        ping();
      });

      var SWAP_MS = WAVE_MS;
      var haloCache = { key: '', day: null, night: null, pending: false };
      function haloSize() { return Math.min(1400, Math.max(760, innerWidth * 1.4)); }
      // an Art Nouveau halo in two wheels, gold for the night and cyan for the day: the rim of pearls, scallops and whiplash
      // stems that rides on the edge of the circle, and inside it a rosette of lilies with a moon or a sun between them
      function haloSheets(day) {
        var line = day ? '#065a75' : '#f0c84a', soft = day ? '#86d6ea' : '#fbeaaf', pale = day ? '#f2fdff' : '#fffaf0', deep = day ? '#0c7b99' : '#c9922e';
        function ring(n, draw) { for (var s = '', k = 0; k < n; k++) s += '<g transform="rotate(' + k * 360 / n + ')">' + draw(k) + '</g>'; return s; }
        function pen(d, w) { return '<path d="' + d + '" fill="none" stroke="' + line + '" stroke-width="' + w + '" stroke-linecap="round"/>'; }
        function both(d) { return '<path d="' + d + '"/><path d="' + d + '" transform="scale(-1 1)"/>'; }
        // dark lines on a bright page look thinner than gold on the night, so the day draws them wider
        function sheet(inner) { if (day) inner = inner.replace(/stroke-width="([.\d]+)"/g, function (_, w) { return 'stroke-width="' + (w * 1.45).toFixed(2) + '"'; }); return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 200 200" width="100%" height="100%" style="display:block">' + inner + '</svg>'; }
        var glow = '<defs><radialGradient id="an-halo-glow" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="100"><stop offset=".74" stop-color="' + soft + '" stop-opacity="0"/><stop offset=".93" stop-color="' + soft + '" stop-opacity=".3"/><stop offset="1" stop-color="' + pale + '" stop-opacity=".75"/></radialGradient></defs><circle r="99.6" fill="url(#an-halo-glow)"/>';
        var rim = glow + '<g fill="none" stroke="' + line + '"><circle r="99.4" stroke-width=".7"/><circle r="98.2" stroke-width=".2"/><circle r="94.6" stroke-width=".2"/></g>' +
          ring(90, function (k) { return '<circle cy="-96.4" r="' + (k % 5 ? .5 : .95) + '" fill="' + (k % 5 ? soft : pale) + '" stroke="' + line + '" stroke-width=".16"/>'; }) +
          ring(18, function () {
            return '<path d="M-14.6 -82.7A15.1 15.1 0 0 1 14.6 -82.7" fill="none" stroke="' + line + '" stroke-width=".32"/>' +
              '<path d="M-12.3 -83.2A12.7 12.7 0 0 1 12.3 -83.2" fill="none" stroke="' + deep + '" stroke-width=".18"/>' +
              '<path d="M0 -92.9C-1.7 -90.9 -1.7 -88.6 0 -86.8C1.7 -88.6 1.7 -90.9 0 -92.9Z" fill="' + pale + '" stroke="' + line + '" stroke-width=".28"/>' +
              '<g fill="' + soft + '" stroke="' + line + '" stroke-width=".2">' + both('M.6 -87C2.6 -88.2 5.4 -88.2 6.9 -90.5C4.2 -91.5 1.7 -90.1 .6 -87Z') + '</g>' +
              pen('M0 -86.8C1.4 -83.6 6.2 -82.2 10.4 -84.2C14 -86 13.6 -90 10.7 -90C8.9 -90 8.6 -87.7 10.2 -87.3', .42) + pen('M3.6 -84C6.4 -81.3 10 -80.7 13.8 -81.9', .2);
          });
        var core = '<g fill="none" stroke="' + line + '"><circle r="78.5" stroke-width=".3"/><circle r="77.3" stroke-width=".14"/><circle r="55" stroke-width=".22"/></g>' +
          ring(144, function (k) { return '<path d="M0 -55V' + (k % 12 ? k % 3 ? -56.6 : -58 : -60) + '" stroke="' + line + '" stroke-width=".16"/>'; }) +
          ring(12, function () {
            return pen('M0 -58.5C0 -61.5 0 -63.5 0 -66', .4) + '<g fill="' + soft + '" stroke="' + line + '" stroke-width=".24">' +
              both('M.3 -65.6C3.3 -66.2 5.6 -69.4 8.2 -69.2C8.9 -71.7 6.3 -73.3 4.3 -72C2.2 -70.7 .9 -68.3 .3 -65.6Z') + both('M.2 -65.7C1.8 -68.7 3.5 -72.7 2.7 -76C.9 -74.8 .1 -72.5 0 -70Z') +
              '<path d="M0 -65.5C-2 -68.5 -1.9 -73.3 0 -76.8C1.9 -73.3 2 -68.5 0 -65.5Z" fill="' + pale + '"/></g>' +
              '<g fill="none" stroke="' + deep + '" stroke-width=".2" stroke-linecap="round">' + both('M0 -66C.5 -69 1 -71 1.3 -72.9') + '<path d="M0 -66V-73.6"/></g>' +
              '<g fill="none" stroke="' + line + '" stroke-width=".34" stroke-linecap="round">' + both('M0 -60.5C3.6 -62.8 7.9 -61.6 9.3 -64.7C10.3 -67.2 7.9 -68.7 6.8 -67.1C6 -65.9 7.1 -64.9 7.9 -65.4') + '</g>';
          }) +
          '<g transform="rotate(15)">' + ring(12, function () {
            return '<g transform="translate(0 -72.3)">' + (day ? ring(12, function (k) { return '<path d="M-.34 -1.9L0 ' + (k % 2 ? -3 : -3.7) + 'L.34 -1.9Z" fill="' + line + '"/>'; }) + '<circle r="1.55" fill="' + pale + '" stroke="' + line + '" stroke-width=".26"/>' :
              '<path d="M.9 -2.9A3 3 0 1 0 .9 2.9A2.5 2.5 0 1 1 .9 -2.9Z" transform="rotate(-28)" fill="' + pale + '" stroke="' + line + '" stroke-width=".22"/>') + '</g><circle cy="-66.4" r=".5" fill="' + line + '"/><circle cy="-64.6" r=".3" fill="' + line + '"/>';
          }) + '</g>';
        return { rim: sheet(rim), core: sheet(core) };
      }
      function haloDrawing(day) {
        var s = haloSheets(day);
        return s.rim + '<div style="position:absolute;inset:0;view-transition-name:an-halo-core">' + s.core + '</div>';
      }
      // decodes one wheel SVG off the main thread in idle time so the transition inserts two ready images without parsing 58 KB of SVG
      function bakeWheel(svgText) {
        return new Promise(function (resolve, reject) {
          var url = URL.createObjectURL(new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' }));
          var img = new Image();
          img.alt = '';
          img.draggable = false;
          img.decoding = 'async';
          img.style.cssText = 'display:block;width:100%;height:100%;pointer-events:none';
          img.src = url;
          if (img.decode) {
            img.decode().then(function () { resolve({ img: img, url: url }); }, function () { URL.revokeObjectURL(url); reject(); });
          } else {
            img.onload = function () { resolve({ img: img, url: url }); };
            img.onerror = function () { URL.revokeObjectURL(url); reject(); };
          }
        });
      }
      function dropHaloEntry(entry) {
        if (!entry) return;
        if (entry.rim && entry.rim.url) URL.revokeObjectURL(entry.rim.url);
        if (entry.core && entry.core.url) URL.revokeObjectURL(entry.core.url);
      }
      function warmHalo(day) {
        if (!document.startViewTransition || document.body.classList.contains('an-scene-lite')) return;
        if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        if (document.documentElement.classList.contains('an-theme-swap')) { setTimeout(function () { warmHalo(day); }, 400); return; }
        var size = haloSize();
        var px = Math.min(2048, Math.round(size * Math.min(window.devicePixelRatio || 1, 2)));
        var key = String(px);
        if (haloCache.key !== key) {
          dropHaloEntry(haloCache.day); dropHaloEntry(haloCache.night);
          haloCache.day = haloCache.night = null; haloCache.key = key;
        }
        var slot = day ? 'day' : 'night';
        if (haloCache[slot] || haloCache.pending) return;
        haloCache.pending = true;
        var sheets = haloSheets(day);
        bakeWheel(sheets.rim).then(function (rim) {
          return bakeWheel(sheets.core).then(function (core) {
            if (haloCache.key !== key) { URL.revokeObjectURL(rim.url); URL.revokeObjectURL(core.url); return; }
            haloCache[slot] = { rim: rim, core: core };
          }, function () { URL.revokeObjectURL(rim.url); });
        }).catch(function () { }).then(function () {
          haloCache.pending = false;
          var other = day ? 'night' : 'day';
          if (!haloCache[other] && haloCache.alsoOther) {
            var idle = window.requestIdleCallback || function (fn) { setTimeout(fn, 250); };
            idle(function () { warmHalo(!day); }, { timeout: 2500 });
          }
        });
      }
      function fillHalo(halo, day) {
        var entry = haloCache[day ? 'day' : 'night'];
        if (entry && entry.rim && entry.core) {
          var coreWrap = document.createElement('div');
          coreWrap.style.cssText = 'position:absolute;inset:0;view-transition-name:an-halo-core';
          coreWrap.appendChild(entry.core.img);
          halo.appendChild(entry.rim.img);
          halo.appendChild(coreWrap);
          return true;
        }
        halo.innerHTML = haloDrawing(day);
        return false;
      }
      window.addEventListener('load', function () {
        var idle = window.requestIdleCallback || function (fn) { setTimeout(fn, 500); };
        setTimeout(function () {
          haloCache.alsoOther = true;
          idle(function () { warmHalo(!document.body.classList.contains('an-day-mode')); }, { timeout: 2000 });
        }, 1600);
      });

      var activeSwap = null;
      // the drawing on the button turns as soon as its class changes
      function setIcon(goal) {
        var ic = document.getElementById('an-theme-icon-desktop');
        if (ic) {
          ic.className = ic.className.replace(/fa-sun|fa-moon/g, '').trim();
          ic.classList.add(goal ? 'fa-moon' : 'fa-sun');
        }
      }
      function applyTheme(goal) {
        document.body.classList.toggle('an-day-mode', !!goal);
        setIcon(goal);
      }
      function closeThemeMenu() {
        var menu = document.getElementById('an-ham-menu'), trigger = document.getElementById('an-ham-btn');
        if (menu && trigger && menu.classList.contains('show')) trigger.click();
        if (trigger) trigger.focus({ preventScroll: true });
      }
      function finishSwap(state, interrupted) {
        if (activeSwap !== state) return;
        activeSwap = null;
        clearTimeout(state.timer);
        if (state.knob) state.knob.cancel();
        if (state.swap && (interrupted || !state.applied)) state.swap.skipTransition();
        if (state.halo) state.halo.remove();
        // a finished animation would otherwise hold on to the pictures of the next switch
        state.rides.forEach(function (a) { a.cancel(); });
        document.documentElement.classList.remove('an-theme-swap');
        if (interrupted) { applyTheme(state.goal); snapSky(state.goal); }
      }
      function interruptSwap() { if (activeSwap) finishSwap(activeSwap, true); }
      // a phone also reports a resize when its address bar slides, which leaves the wave alone
      var swapWidth = innerWidth;
      window.addEventListener('resize', function () {
        if (isTouch && innerWidth === swapWidth) return;
        swapWidth = innerWidth; interruptSwap();
      });
      window.addEventListener('pagehide', interruptSwap);
      window.addEventListener('pageshow', interruptSwap);
      document.addEventListener('visibilitychange', function () { if (document.hidden) interruptSwap(); });
      if (reduceMotionQuery && reduceMotionQuery.addEventListener) reduceMotionQuery.addEventListener('change', interruptSwap);

      document.addEventListener('click', function (e) {
        var btn = e.target.closest('#an-theme-toggle-desktop,#an-theme-toggle-mobile');
        if (!btn) return;
        e.preventDefault(); e.stopImmediatePropagation();
        var blocker = document.getElementById('an-theme-blocker');
        if (blocker) blocker.remove();
        var root = document.documentElement, mobile = btn.id === 'an-theme-toggle-mobile';
        var goal = activeSwap ? 1 - activeSwap.goal : Number(!document.body.classList.contains('an-day-mode'));
        var calm = reduceMotionQuery && reduceMotionQuery.matches;
        // before the colours have changed a second press only turns the sun or the moon back; after that the page settles and fades to the other theme
        if (activeSwap) {
          if (activeSwap.applied) { interruptSwap(); applyTheme(goal); }
          else { orbGoal = orbDone = null; setIcon(goal); finishSwap(activeSwap, false); }
          if (mobile) closeThemeMenu();
          return;
        }
        if (!document.startViewTransition || calm || document.body.classList.contains('an-scene-lite') ||
            root.classList.contains('an-page-turn')) {
          applyTheme(goal);
          if (mobile) closeThemeMenu();
          return;
        }

        // the sun and the moon begin to turn into each other, and the new colours open as a circle from that place while they do
        var state = { goal: goal, rides: [] }, orb = celestialLayout(), x = orb.x, y = orb.y;
        activeSwap = state;
        var reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
        var size = haloSize();
        var halo = state.halo = document.createElement('div');
        halo.id = 'an-halo'; halo.setAttribute('aria-hidden', 'true');
        halo.style.left = x + 'px'; halo.style.top = y + 'px';
        halo.style.width = halo.style.height = size + 'px'; halo.style.margin = -size / 2 + 'px 0 0 ' + -size / 2 + 'px';

        function begin() {
          if (activeSwap !== state || state.swap) return;
          clearTimeout(state.timer);
          root.classList.add('an-theme-swap');
          try {
            state.swap = document.startViewTransition(function () {
              if (activeSwap !== state) return;
              state.applied = true;
              applyTheme(goal); snapSky(goal);
              fillHalo(halo, !!goal); document.body.appendChild(halo);
              // the first picture in the new colours is painted while the old page holds on screen
              renderNow();
            });
          } catch (err) { finishSwap(state, true); return; }
          state.swap.ready.then(function () {
            if (activeSwap !== state) return;
            burstGoal = goal; burstReach = reach; burstAt = performance.now();
            // the wave first fills the disc of the sun or the moon, quickly, and then rolls out over the page
            var steps = [], core = orb.R * .62 / reach;
            for (var i = 0; i <= 90; i++) {
              var out = waveEase(i / 90), left = Math.max(0, 1 - i / 10);
              steps.push(out + (1 - out) * core * (1 - left * left));
            }
            function ride(name, frames, ms) {
              var a = root.animate(frames, { duration: ms || SWAP_MS, fill: 'both', pseudoElement: '::view-transition-new(' + name + ')' });
              state.rides.push(a); return a;
            }
            ride('root', { clipPath: steps.map(function (s) { return 'circle(' + s * reach + 'px at ' + x + 'px ' + y + 'px)'; }) });
            // Hide both wheels before their last frame, including when Safari briefly returns to the live tree.
            var fade = SWAP_MS * .88;
            [['an-halo', -30, 1, 1], ['an-halo-core', 46, .93, goal ? .95 : .82]].forEach(function (w) {
              var full = reach * 2 / size * w[2];
              ride(w[0], { transform: steps.map(function (s) { return 'scale(' + s * full + ') rotate(' + w[1] * (1 - s) + 'deg)'; }) });
              ride(w[0], { opacity: [0, w[3], w[3], 0], offset: [0, .09, goal ? .66 : .56, 1] }, fade).onfinish = function () { halo.style.visibility = 'hidden'; };
            });
          }).catch(function () { finishSwap(state, true); });
          state.swap.finished.then(function () { finishSwap(state, false); }, function () { finishSwap(state, true); });
        }
        function change() {
          if (activeSwap !== state) return;
          orbGoal = goal; orbDone = begin; setIcon(goal);
          // a page that paints no frames still changes its colours
          state.timer = setTimeout(begin, 1200);
          renderNow();
        }
        if (mobile) {
          var knob = btn.querySelector('.an-knob');
          if (knob) state.knob = knob.animate({ transform: [getComputedStyle(knob).transform, goal ? 'translateX(0)' : 'translateX(100%)'] },
            { duration: 170, easing: 'ease-out', fill: 'both' });
          closeThemeMenu();
          // the sun or the moon stands under the menu, so it changes as the menu leaves
          state.timer = setTimeout(change, 110);
        } else change();
      }, true);
    })();
  });

  // the page title and the author name do not navigate when clicked
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.page__title, .author__name').forEach(function (el) {
      var anchor = el.closest('a');
      if (anchor) {
        anchor.addEventListener('click', function (e) { e.preventDefault(); });
        anchor.style.cursor = 'default';
      }
      el.style.cursor = 'default';
    });
  });

  // vignette, film grain and typewriter tagline
  document.addEventListener('DOMContentLoaded', function () {
    var vig = document.createElement('div'); vig.id = 'an-vignette'; document.body.appendChild(vig);
    var grain = document.createElement('div'); grain.id = 'an-grain'; document.body.appendChild(grain);

    // the tagline types itself once per visit, and every later page shows it at rest
    var bio = document.querySelector('.author__bio'), typed = false;
    try { typed = sessionStorage.getItem('an_bio') === '1'; sessionStorage.setItem('an_bio', '1'); } catch (e) { }
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) typed = true;
    if (bio && !typed) {
      var original = bio.textContent.trim();
      // the line keeps its full height while it is empty, so nothing below it moves
      bio.style.minHeight = bio.offsetHeight + 'px';
      bio.textContent = '';
      var cursor = document.createElement('span');
      cursor.className = 'author__bio-cursor'; cursor.textContent = '|';
      bio.appendChild(cursor);
      var i = 0;
      setTimeout(function () {
        var timer = setInterval(function () {
          if (i < original.length) {
            bio.insertBefore(document.createTextNode(original[i]), cursor); i++;
          } else {
            clearInterval(timer);
            setTimeout(function () {
              cursor.style.transition = 'opacity 0.5s'; cursor.style.opacity = '0';
              setTimeout(function () { cursor.remove(); }, 500);
            }, 2500);
          }
        }, 52);
      }, 1500);
    }
  });
