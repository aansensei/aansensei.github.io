(function (globalScope) {
  'use strict';

  var MAX_POINTS = 200;
  var MODELS = ['ridge', 'kernel', 'network'];
  var FADE_MS = 320;
  var AMBIENT_MS = 40;
  var REVEAL_MS = 750;
  var MORPH_MS = 800;
  var LEAVE_MS = 900;
  // A change is worked out first, the result travels up, then the chart takes its new shape
  var CHARGE_MS = 620;
  var BEAM_DELAY = 180;
  var BEAM_MS = 450;
  var TRAIN_PULSE_MS = 650;
  var PROBE_HINT = 'Ridge measures to its line, Kernel asks its neighbors, Network lights its 16 neurons.';
  // Epochs per second: slow while the shape is still forming so it can be watched, then quicker
  var EARLY_EPOCHS = 60;
  var EARLY_RATE = 30;
  var LATE_RATE = 150;

  function init() {
    var root = document.getElementById('boundary-lab');
    if (!root || !globalScope.BoundaryLab) return;

    var math = globalScope.BoundaryLab.math;
    var fx = globalScope.BoundaryLab.fx;
    if (!math || !fx) return;

    var coarseQuery = window.matchMedia('(max-width: 899px), (pointer: coarse)');
    var motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    var state = {
      dataset: 'circle',
      lam: 0.01,
      selectedClass: 1,
      training: false,
      activeTab: 'ridge',
      touchMode: 'add',
      theme: document.body.classList.contains('an-day-mode') ? 'day' : 'night',
      isPhone: coarseQuery.matches,
      reducedMotion: motionQuery.matches,
      points: [],
      ridgeModel: null,
      kernelModel: null,
      net: null,
      probe: { active: false, x: 0, y: 0, aboveFinger: false },
      visibleInViewport: true,
      tabVisible: !document.hidden,
      stepDebt: 0,
      rafId: null,
      lastFrameTime: 0,
      fadeStart: 0,
      reveal: null,
      morph: null,
      leaving: null,
      netAcc: 0,
      celebrated: false,
      explained: false,
      readAt: { x: 0.4, y: 0.3 },
      lossHistory: [],
      lastWork: 0,
      workTimer: null,
      beamTimer: null,
      chargeUntil: 0,
      lastPulse: 0,
      seedCounter: 1,
      fxState: fx.createState(coarseQuery.matches ? 24 : 60)
    };

    var palette = readPalette(root);

    var panels = MODELS.map(function (name, idx) {
      var section = root.querySelector('.blab-panel[data-model="' + name + '"]');
      var wrap = section.querySelector('[data-canvas-wrap]');
      var fieldCanvas = section.querySelector('[data-field]');
      var fxCanvas = section.querySelector('[data-fx]');
      var accEl = section.querySelector('[data-acc]');
      var verdictEl = section.querySelector('[data-verdict]');
      var offCanvas = document.createElement('canvas');
      var gridSize = state.isPhone ? 40 : 56;
      offCanvas.width = gridSize;
      offCanvas.height = gridSize;
      return {
        name: name,
        idx: idx,
        section: section,
        wrap: wrap,
        fieldCanvas: fieldCanvas,
        fieldCtx: fieldCanvas.getContext('2d'),
        fxCanvas: fxCanvas,
        fxCtx: fxCanvas.getContext('2d'),
        offCanvas: offCanvas,
        offCtx: offCanvas.getContext('2d'),
        prevCanvas: document.createElement('canvas'),
        gridSize: gridSize,
        grid: new Float32Array(gridSize * gridSize),
        segments: [],
        ghostSegments: null,
        accEl: accEl,
        verdictEl: verdictEl,
        cssW: 200,
        cssH: 200
      };
    });

    var els = {
      tabs: root.querySelector('.blab-tabs'),
      tabButtons: root.querySelectorAll('[data-tab]'),
      datasetButtons: root.querySelectorAll('[data-dataset]'),
      classButtons: root.querySelectorAll('[data-class]'),
      modeButtons: root.querySelectorAll('[data-mode-btn]'),
      lambdaSlider: root.querySelector('#blab-lambda'),
      lambdaVal: root.querySelector('[data-lambda-val]'),
      trainBtn: root.querySelector('[data-action="train"]'),
      resetBtn: root.querySelector('[data-action="reset"]'),
      clearBtn: root.querySelector('[data-action="clear"]'),
      toolBtn: root.querySelector('[data-action="tool"]'),
      hintText: root.querySelector('[data-hint]'),
      countText: root.querySelector('[data-count]'),
      netStats: root.querySelector('[data-net-stats]')
    };

    function readPalette(node) {
      var cs = window.getComputedStyle(node);
      var aStr = cs.getPropertyValue('--blab-a').trim() || '#f0c84a';
      var bStr = cs.getPropertyValue('--blab-b').trim() || '#9c85e6';
      var accentStr = cs.getPropertyValue('--blab-accent').trim() || '#f0c84a';
      var lineStr = cs.getPropertyValue('--blab-line').trim() || 'rgba(201,162,39,0.28)';
      var textStr = cs.getPropertyValue('--blab-text').trim() || '#f8f4ec';
      return {
        aStr: aStr,
        bStr: bStr,
        accentStr: accentStr,
        lineStr: lineStr,
        textStr: textStr,
        aRgb: fx.parseColor(aStr, [240, 200, 74]),
        bRgb: fx.parseColor(bStr, [156, 133, 230]),
        accentRgb: fx.parseColor(accentStr, [240, 200, 74])
      };
    }

    // The back link names the page the visitor came from
    var back = root.querySelector('.blab-back');
    var from = document.referrer.indexOf(location.origin) === 0 ? new URL(document.referrer).pathname : '';
    var places = { '/': 'Home', '/experience/': 'Experience' };
    if (back && places[from]) {
      back.setAttribute('href', from);
      back.textContent = 'Back to ' + places[from];
    }

    var work = globalScope.BoundaryLab.work && globalScope.BoundaryLab.work.create(root);

    // The numbers follow the probe, at most ten times a second
    function syncWork() {
      if (!work || !work.box.open || !state.net) return;
      var now = performance.now();
      var computing = state.chargeUntil - now > CHARGE_MS - 360;
      if (now - state.lastWork < (computing ? 45 : 100)) {
        if (!state.workTimer) {
          state.workTimer = window.setTimeout(function () {
            state.workTimer = null;
            syncWork();
          }, 110);
        }
        return;
      }
      state.lastWork = now;
      var x = state.readAt.x;
      var y = state.readAt.y;
      if (!state.points.length) {
        work.render({ count: 0 });
        return;
      }
      work.render({
        scramble: computing,
        count: state.points.length,
        at: state.readAt,
        ridge: {
          weights: state.ridgeModel.w,
          score: math.ridgeScore(state.ridgeModel, x, y),
          prob: math.predictRidge(state.ridgeModel, x, y)
        },
        kernel: {
          votes: math.kernelVotes(state.kernelModel, x, y, 4),
          score: math.kernelScore(state.kernelModel, x, y),
          prob: math.predictKernel(state.kernelModel, x, y)
        },
        network: {
          voices: state.net.voices(x, y),
          bias: state.net.B[2][0],
          prob: state.net.predict(x, y),
          epoch: state.net.epoch,
          loss: state.net.loss
        },
        history: state.lossHistory,
        accent: palette.accentStr
      });
    }

    var energy = globalScope.BoundaryLab.work && !state.reducedMotion
      ? globalScope.BoundaryLab.work.createEnergy(root.querySelector('.blab-workspace'))
      : null;

    // Where a model's working sits, or the folded bar when it is closed
    function beamSource(panel, host) {
      var column = work.box.open && work.box.querySelector('[data-work="' + panel.name + '"]');
      var shown = column && column.offsetParent;
      var rect = (shown ? column : work.box.querySelector('summary')).getBoundingClientRect();
      return { x: rect.left + rect.width / 2 - host.left, y: rect.top - host.top + 4 };
    }

    function fireEnergy(x, y, small, only) {
      if (!energy || !work || state.reducedMotion) return;
      var host = root.querySelector('.blab-workspace').getBoundingClientRect();
      var isDay = state.theme === 'day';
      for (var i = 0; i < 3; i++) {
        var panel = panels[i];
        if (only !== undefined && i !== only) continue;
        if (state.isPhone && panel.section.getAttribute('data-active') === 'false') continue;
        var rect = panel.wrap.getBoundingClientRect();
        energy.fire(beamSource(panel, host), {
          x: rect.left - host.left + ((x + 1) * 0.5) * rect.width,
          y: rect.top - host.top + ((1 - y) * 0.5) * rect.height
        }, {
          color: palette.accentStr,
          spark: [palette.aStr, palette.bStr, palette.accentStr],
          isDay: isDay,
          small: small,
          duration: BEAM_MS
        });
      }
    }

    function keepLoss() {
      var history = state.lossHistory;
      history.push(state.net.loss);
      if (history.length > 240) {
        state.lossHistory = history.filter(function (v, i) {
          return i % 2 === 0 || i === history.length - 1;
        });
      }
    }

    function nextRng() {
      state.seedCounter += 1;
      return math.createRng(state.seedCounter * 1013 + 7);
    }

    function verdictFor(modelName, acc, count) {
      if (count === 0) return 'Add points to hear its answer.';
      if (modelName === 'network' && state.net.epoch === 0 && acc < 0.7) {
        return 'Press Train to let the network listen.';
      }
      if (acc >= 0.95) return 'This one reads the shape.';
      if (acc >= 0.7) {
        return modelName === 'ridge'
          ? 'Mostly linear, with a few points left behind.'
          : 'Close, though a few corners still slip.';
      }
      if (modelName === 'ridge') {
        if (state.dataset === 'circle') return 'A straight line cannot close around a ring.';
        if (state.dataset === 'xor') return 'A straight line cannot split opposite corners.';
        return 'A straight line cannot untangle a spiral.';
      }
      return 'Still searching for the shape.';
    }

    function predictModel(modelName, x, y) {
      // With nothing to learn from, no model leans either way
      if (!state.points.length) return 0.5;
      if (modelName === 'ridge') return math.predictRidge(state.ridgeModel, x, y);
      if (modelName === 'kernel') return math.predictKernel(state.kernelModel, x, y);
      return state.net ? state.net.predict(x, y) : 0.5;
    }

    function computeField(panel) {
      var size = state.isPhone ? 40 : 56;
      if (panel.gridSize !== size) {
        panel.gridSize = size;
        panel.offCanvas.width = size;
        panel.offCanvas.height = size;
        panel.grid = new Float32Array(size * size);
      }

      var grid = panel.grid;
      var inv = 1 / (size - 1);
      var gx, gy, idx = 0;
      for (gy = 0; gy < size; gy++) {
        var y = 1 - 2 * gy * inv;
        for (gx = 0; gx < size; gx++) {
          grid[idx++] = predictModel(panel.name, -1 + 2 * gx * inv, y);
        }
      }

      panel.segments = fx.extractContourSegments(grid, size);
      colorizeField(panel);
      paintFieldToDisplay(panel);
    }

    // The probability grid is the same in both themes, only its colours differ
    function colorizeField(panel) {
      var size = panel.gridSize;
      var grid = panel.grid;
      var img = panel.offCtx.createImageData(size, size);
      var data = img.data;
      var isDay = state.theme === 'day';
      var baseR = isDay ? 250 : 8;
      var baseG = isDay ? 252 : 6;
      var baseB = isDay ? 253 : 28;
      var maxAlpha = isDay ? 0.34 : 0.4;

      var pxIdx = 0;
      for (var i = 0; i < size * size; i++) {
        var prob = grid[i];
        var blend = Math.pow(Math.abs(prob - 0.5) * 2, 0.85) * maxAlpha;
        var target = prob >= 0.5 ? palette.aRgb : palette.bRgb;
        data[pxIdx++] = Math.round(baseR + (target[0] - baseR) * blend);
        data[pxIdx++] = Math.round(baseG + (target[1] - baseG) * blend);
        data[pxIdx++] = Math.round(baseB + (target[2] - baseB) * blend);
        data[pxIdx++] = 255;
      }
      panel.offCtx.putImageData(img, 0, 0);
    }

    function revealCircle(w, h) {
      var t = math.clamp((performance.now() - state.reveal.start) / REVEAL_MS, 0, 1);
      var x = ((state.reveal.x + 1) * 0.5) * w;
      var y = ((1 - state.reveal.y) * 0.5) * h;
      var far = Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
      return { x: x, y: y, r: far * (1 - (1 - t) * (1 - t)), t: t };
    }

    function snapshotField(panel) {
      panel.prevCanvas.width = panel.offCanvas.width;
      panel.prevCanvas.height = panel.offCanvas.height;
      panel.prevCanvas.getContext('2d').drawImage(panel.offCanvas, 0, 0);
      panel.prevSegments = panel.segments;
    }

    // Call before the models are refitted, so the old answer can be kept on screen
    function startReveal(x, y) {
      if (state.reducedMotion) return;
      var now = performance.now();
      // A change that has not landed yet keeps showing the answer from before it
      if (!(state.reveal && now < state.reveal.start)) {
        for (var i = 0; i < 3; i++) snapshotField(panels[i]);
      }
      state.fadeStart = 0;
      state.reveal = { x: x, y: y, start: now + CHARGE_MS, landed: false };
      state.chargeUntil = now + CHARGE_MS;
      state.lastWork = 0;
      if (work) work.compute();
      window.clearTimeout(state.beamTimer);
      state.beamTimer = window.setTimeout(function () {
        fireEnergy(x, y, false);
      }, BEAM_DELAY);
    }

    function startMorph(from) {
      if (state.reducedMotion || !from.length) return;
      state.morph = { from: from, start: performance.now() };
    }

    function pulse(el) {
      if (state.training || state.reducedMotion || !el.animate) return;
      el.animate([{ transform: 'scale(1.35)' }, { transform: 'scale(1)' }],
        { duration: 480, easing: 'cubic-bezier(.22, 1, .36, 1)' });
    }

    function paintFieldToDisplay(panel) {
      var ctx = panel.fieldCtx;
      var w = panel.fieldCanvas.width;
      var h = panel.fieldCanvas.height;
      if (w === 0 || h === 0) return;
      var mix = state.fadeStart ? math.clamp((performance.now() - state.fadeStart) / FADE_MS, 0, 1) : 1;
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.clearRect(0, 0, w, h);
      if (state.reveal) {
        // The new answer spreads outward from where the data changed
        var c = revealCircle(w, h);
        ctx.drawImage(panel.prevCanvas, 0, 0, w, h);
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
        ctx.clip();
      } else if (mix < 1) {
        ctx.drawImage(panel.prevCanvas, 0, 0, w, h);
        ctx.globalAlpha = mix;
      }
      ctx.drawImage(panel.offCanvas, 0, 0, w, h);
      ctx.restore();
    }

    function updateReadouts() {
      var pts = state.points;
      var n = pts.length;
      els.countText.textContent = n + ' / ' + MAX_POINTS + ' points';

      var rAcc = math.accuracy(pts, function (x, y) {
        return math.predictRidge(state.ridgeModel, x, y);
      });
      var kAcc = math.accuracy(pts, function (x, y) {
        return math.predictKernel(state.kernelModel, x, y);
      });
      var nAcc = math.accuracy(pts, function (x, y) {
        return state.net.predict(x, y);
      });

      var accs = [rAcc, kAcc, nAcc];
      state.netAcc = n === 0 ? 0 : nAcc;
      // Scores wait for the energy to reach the charts
      var waiting = state.reveal && !state.reveal.landed;
      for (var i = 0; i < 3 && !waiting; i++) {
        var pct = n === 0 ? 0 : Math.round(accs[i] * 100);
        if (panels[i].accEl.textContent !== pct + '%') {
          panels[i].accEl.textContent = pct + '%';
          pulse(panels[i].accEl);
        }
        panels[i].verdictEl.textContent = verdictFor(panels[i].name, accs[i], n);
      }

      els.netStats.textContent =
        'epoch ' + state.net.epoch + ', loss ' + state.net.loss.toFixed(3);
    }

    function refitAnalyticModels() {
      state.ridgeModel = math.fitRidge(state.points, state.lam);
      state.kernelModel = math.fitKernel(state.points, state.lam, 0.2);
      state.net.setData(state.points);
      state.net.setLambda(state.lam);
      computeField(panels[0]);
      computeField(panels[1]);
      computeField(panels[2]);
      updateReadouts();
    }

    function drawFxLayer(now) {
      if (state.probe.active) {
        state.readAt = { x: state.probe.x, y: state.probe.y };
      }
      syncWork();
      var pack = fx.getPack(state.theme);
      var ghostAlpha = 0;
      if (state.fxState.ghostUntil > now) {
        ghostAlpha = Math.min(1, (state.fxState.ghostUntil - now) / 2000);
      } else if (state.fxState.ghostUntil > 0) {
        state.fxState.ghostUntil = 0;
        for (var g = 0; g < 3; g++) panels[g].ghostSegments = null;
      }

      for (var i = 0; i < 3; i++) {
        var panel = panels[i];
        var ctx = panel.fxCtx;
        var w = panel.cssW;
        var h = panel.cssH;
        if (w <= 0 || h <= 0) continue;

        var dpr = Math.min(window.devicePixelRatio || 1, 2);
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);

        var isThumb = state.isPhone && panel.section.getAttribute('data-active') === 'false';
        var ptScale = isThumb ? 0.65 : 1;

        var isDay = state.theme === 'day';
        var boundaryOpts = {
          isNetwork: panel.name === 'network',
          training: state.training,
          reducedMotion: state.reducedMotion,
          ghostSegments: panel.ghostSegments,
          ghostAlpha: ghostAlpha
        };
        if (state.reveal) {
          var c = revealCircle(w, h);
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, w, h);
          ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
          ctx.clip('evenodd');
          pack.drawBoundary(ctx, panel.prevSegments, w, h, palette, now, boundaryOpts);
          ctx.restore();
          ctx.save();
          ctx.beginPath();
          ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
          ctx.clip();
          pack.drawBoundary(ctx, panel.segments, w, h, palette, now, boundaryOpts);
          ctx.restore();
          if (c.t > 0) fx.drawWave(ctx, c.x, c.y, c.r, c.t, palette, isDay);
        } else {
          pack.drawBoundary(ctx, panel.segments, w, h, palette, now, boundaryOpts);
        }

        if (!state.reducedMotion) {
          fx.drawLinks(ctx, state.fxState, w, h, palette, isDay);
        }
        drawPoints(ctx, pack, w, h, now, ptScale, isDay);
        drawLeaving(ctx, pack, w, h, now, ptScale, isDay);

        if (!state.reducedMotion) {
          pack.drawOverlay(ctx, state.fxState, i, w, h, palette);
        }

        if (!state.probe.active && !isThumb && work && work.box.open && state.points.length) {
          ctx.save();
          ctx.strokeStyle = palette.accentStr;
          ctx.lineWidth = 1.4;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.arc(((state.readAt.x + 1) * 0.5) * w, ((1 - state.readAt.y) * 0.5) * h, 8, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        if (state.probe.active && !isThumb) {
          var prx = ((state.probe.x + 1) * 0.5) * w;
          var pry = ((1 - state.probe.y) * 0.5) * h;
          var prob = predictModel(panel.name, state.probe.x, state.probe.y);
          var reason = state.points.length ? reasonFor(panel.name) : null;
          if (reason && !state.explained) {
            state.explained = true;
            setHint(PROBE_HINT);
          }
          pack.drawProbe(ctx, prx, pry, prob, w, h, palette, now, {
            fieldCanvas: panel.fieldCanvas,
            aboveFinger: state.probe.aboveFinger,
            paintReason: reason && function () {
              fx.drawReason(ctx, panel.name, reason, prx, pry, w, h, palette, now, isDay);
            }
          });
        }

        ctx.restore();
      }
    }

    function reasonFor(name) {
      var x = state.probe.x;
      var y = state.probe.y;
      if (name === 'ridge') return math.ridgeFoot(state.ridgeModel, x, y);
      if (name === 'kernel') return math.kernelVotes(state.kernelModel, x, y, 6);
      return state.net.voices(x, y);
    }

    // Points glide from their old places when the data set changes
    function drawPoints(ctx, pack, w, h, now, ptScale, isDay) {
      var t = state.morph ? math.clamp((now - state.morph.start) / MORPH_MS, 0, 1) : 1;
      var e = t * t * (3 - 2 * t);
      var swirl = Math.sin(Math.PI * t) * 0.16;
      for (var i = 0; i < state.points.length; i++) {
        var pt = state.points[i];
        var x = pt.x;
        var y = pt.y;
        var from = null;
        if (t < 1) {
          from = state.morph.from[i % state.morph.from.length];
          x = from.x + (pt.x - from.x) * e - (pt.y - from.y) * swirl;
          y = from.y + (pt.y - from.y) * e + (pt.x - from.x) * swirl;
        }
        var px = ((x + 1) * 0.5) * w;
        var py = ((1 - y) * 0.5) * h;
        if (from && !isDay) {
          var tail = Math.sin(Math.PI * t) * 0.22;
          ctx.strokeStyle = pt.label === 1 ? palette.aStr : palette.bStr;
          ctx.globalAlpha = 0.45;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px - (pt.x - from.x) * tail * w * 0.5, py + (pt.y - from.y) * tail * h * 0.5);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        pack.drawPoint(ctx, px, py, pt.label, palette, now, {
          scale: ptScale * fx.getSproutScale(state.fxState, pt.x, pt.y, isDay),
          phase: i * 1.17 + (from && isDay ? t * 6 : 0),
          reducedMotion: state.reducedMotion
        });
      }
    }

    // Cleared points leave as meteors at night and blow away by day
    function drawLeaving(ctx, pack, w, h, now, ptScale, isDay) {
      if (!state.leaving) return;
      var t = math.clamp((now - state.leaving.start) / LEAVE_MS, 0, 1);
      var list = state.leaving.points;
      ctx.save();
      for (var i = 0; i < list.length; i++) {
        var p = list[i];
        var x = p.x + p.vx * t * t;
        var y = p.y + p.vy * t * t + (isDay ? Math.sin(t * 9 + i) * 0.05 * t : 0);
        var px = ((x + 1) * 0.5) * w;
        var py = ((1 - y) * 0.5) * h;
        ctx.globalAlpha = 1 - t;
        if (!isDay) {
          ctx.strokeStyle = p.label === 1 ? palette.aStr : palette.bStr;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px - p.vx * t * w * 0.14, py + p.vy * t * h * 0.14);
          ctx.stroke();
        }
        pack.drawPoint(ctx, px, py, p.label, palette, now, {
          scale: ptScale * (1 - 0.5 * t),
          phase: i + (isDay ? t * 14 : 0),
          reducedMotion: false
        });
      }
      ctx.restore();
    }

    function moving() {
      var f = state.fxState;
      return state.fadeStart || state.reveal || state.morph || state.leaving || f.comet ||
        f.particles.length > 0 || f.trails.length > 0 || f.sprouts.length > 0 || f.links.length > 0;
    }

    function needsAnimationLoop() {
      if (!state.tabVisible || !state.visibleInViewport) return false;
      if (state.training || moving()) return true;
      if (state.fxState.ghostUntil > performance.now()) return true;
      if (!state.reducedMotion && state.points.length > 0) return true;
      return false;
    }

    function ensureLoop() {
      if (state.rafId === null && needsAnimationLoop()) {
        if (state.waitId) clearTimeout(state.waitId);
        else state.lastFrameTime = performance.now();
        state.waitId = 0;
        state.rafId = window.requestAnimationFrame(frame);
      }
    }

    // Between two ambient frames the loop sleeps until shortly before the next one is due
    function waitForAmbientFrame(ms) {
      state.waitId = setTimeout(function () {
        state.waitId = 0;
        state.rafId = window.requestAnimationFrame(frame);
      }, ms);
    }

    function stopLoop() {
      if (state.waitId) clearTimeout(state.waitId);
      state.waitId = 0;
      if (state.rafId !== null) {
        window.cancelAnimationFrame(state.rafId);
        state.rafId = null;
      }
    }

    function frame(now) {
      state.rafId = null;
      if (!state.tabVisible || !state.visibleInViewport) return;

      // Twinkling and swaying alone need far fewer frames than training or effects
      var busy = state.training || moving() || state.fxState.ghostUntil > now;
      if (!busy && now - state.lastFrameTime < AMBIENT_MS) {
        var rest = AMBIENT_MS - 8 - (now - state.lastFrameTime);
        if (rest > 4) waitForAmbientFrame(rest);
        else state.rafId = window.requestAnimationFrame(frame);
        return;
      }

      var dt = Math.min(0.05, Math.max(0.001, (now - state.lastFrameTime) / 1000));
      state.lastFrameTime = now;

      if (state.training && state.points.length > 0) {
        state.stepDebt += dt * (state.net.epoch < EARLY_EPOCHS ? EARLY_RATE : LATE_RATE);
        var t0 = performance.now();
        var stepped = false;
        while (state.stepDebt >= 1) {
          state.net.step(1);
          state.stepDebt -= 1;
          stepped = true;
          if (performance.now() - t0 >= 5.5) {
            state.stepDebt = 0;
          }
        }
        if (stepped) {
          keepLoss();
          computeField(panels[2]);
          updateReadouts();
          if (!state.reveal && now - state.lastPulse > TRAIN_PULSE_MS) {
            state.lastPulse = now;
            fireEnergy(state.readAt.x, state.readAt.y, true, 2);
          }
          if (!state.celebrated && state.netAcc >= 0.95 && !state.reducedMotion) {
            state.celebrated = true;
            fx.celebrate(state.fxState, panels[2].segments, 2, palette, state.theme === 'day');
            var acc = panels[2].accEl;
            if (acc.animate) {
              acc.animate([{ transform: 'scale(1.6)' }, { transform: 'scale(1)' }],
                { duration: 700, easing: 'cubic-bezier(.22, 1, .36, 1)' });
            }
          }
        }
      }

      if (state.reveal && !state.reveal.landed && performance.now() >= state.reveal.start) {
        state.reveal.landed = true;
        updateReadouts();
      }
      if (state.fadeStart || state.reveal) {
        if (state.fadeStart && now - state.fadeStart >= FADE_MS) state.fadeStart = 0;
        if (state.reveal && performance.now() - state.reveal.start >= REVEAL_MS) state.reveal = null;
        for (var i = 0; i < 3; i++) paintFieldToDisplay(panels[i]);
      }
      if (state.morph && now - state.morph.start >= MORPH_MS) state.morph = null;
      if (state.leaving && now - state.leaving.start >= LEAVE_MS) state.leaving = null;
      fx.tickShared(state.fxState, dt);

      var pack = fx.getPack(state.theme);
      pack.tick(state.fxState, dt, { reducedMotion: state.reducedMotion });
      drawFxLayer(now);

      if (needsAnimationLoop()) {
        state.rafId = window.requestAnimationFrame(frame);
      }
    }

    function resizePanel(panel) {
      var rect = panel.wrap.getBoundingClientRect();
      var w = Math.max(1, Math.round(rect.width));
      var h = Math.max(1, Math.round(rect.height));
      if (w === panel.cssW && h === panel.cssH && panel.fieldCanvas.width > 0) return;
      panel.cssW = w;
      panel.cssH = h;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      panel.fieldCanvas.width = Math.round(w * dpr);
      panel.fieldCanvas.height = Math.round(h * dpr);
      panel.fxCanvas.width = Math.round(w * dpr);
      panel.fxCanvas.height = Math.round(h * dpr);
      paintFieldToDisplay(panel);
    }

    function resizeAll() {
      for (var i = 0; i < 3; i++) resizePanel(panels[i]);
      drawFxLayer(performance.now());
    }

    function setHint(msg) {
      els.hintText.textContent = msg;
    }

    function addPoint(x, y, label, panelIdx, isDraw, prevX, prevY) {
      var cx = math.clamp(x, -1, 1);
      var cy = math.clamp(y, -1, 1);
      if (state.points.length >= MAX_POINTS) {
        setHint('Point limit reached (200). Clear points to add more.');
        return false;
      }
      state.points.push({ x: cx, y: cy, label: label });
      state.readAt = { x: cx, y: cy };
      var pack = fx.getPack(state.theme);
      var fxOpts = { reducedMotion: state.reducedMotion, isPhone: state.isPhone };
      if (isDraw) {
        pack.onDraw(state.fxState, panelIdx, cx, cy, prevX, prevY, label, palette, fxOpts);
      } else {
        pack.onAdd(state.fxState, panelIdx, cx, cy, label, palette, fxOpts);
        startReveal(cx, cy);
        fx.addLinks(state.fxState, cx, cy, state.points, label);
      }
      if (!state.reducedMotion) fx.addSprout(state.fxState, cx, cy);
      refitAnalyticModels();
      drawFxLayer(performance.now());
      ensureLoop();
      return true;
    }

    function loadDataset(kind) {
      state.dataset = kind;
      state.training = false;
      syncTrainButton();
      var before = state.points.slice();
      startReveal(0, 0);
      startMorph(before);
      state.leaving = null;
      state.lossHistory = [];
      state.celebrated = false;
      state.fxState.links.length = 0;
      var rng = nextRng();
      state.points = math.makeDataset(kind, rng, 90);
      state.net = new math.NeuralNet(nextRng(), { lam: state.lam, points: state.points });
      state.fxState.particles.length = 0;
      state.fxState.trails.length = 0;
      state.fxState.sprouts.length = 0;
      state.fxState.comet = null;
      state.fxState.ghostUntil = 0;
      for (var i = 0; i < 3; i++) panels[i].ghostSegments = null;
      syncDatasetButtons();
      refitAnalyticModels();
      setHint('Point anywhere to compare all three listeners at one location.');
      drawFxLayer(performance.now());
      ensureLoop();
    }

    function resetNetwork() {
      startReveal(0, 0);
      state.celebrated = false;
      state.lossHistory = [];
      state.net = new math.NeuralNet(nextRng(), { lam: state.lam, points: state.points });
      computeField(panels[2]);
      updateReadouts();
      drawFxLayer(performance.now());
      ensureLoop();
    }

    function clearPoints() {
      state.training = false;
      syncTrainButton();
      if (!state.reducedMotion && state.points.length) {
        state.leaving = {
          start: performance.now(),
          points: state.points.map(function (p) {
            var night = state.theme === 'night';
            return {
              x: p.x,
              y: p.y,
              label: p.label,
              vx: night ? p.x * 1.2 + 0.5 : 1.6 + Math.random(),
              vy: night ? p.y * 1.2 + 0.3 : (Math.random() - 0.3) * 0.8
            };
          })
        };
        startReveal(0, 0);
      }
      state.morph = null;
      state.celebrated = false;
      state.lossHistory = [];
      state.fxState.links.length = 0;
      state.points = [];
      state.net = new math.NeuralNet(nextRng(), { lam: state.lam, points: state.points });
      state.fxState.particles.length = 0;
      state.fxState.trails.length = 0;
      state.fxState.sprouts.length = 0;
      state.fxState.ghostUntil = 0;
      for (var i = 0; i < 3; i++) panels[i].ghostSegments = null;
      refitAnalyticModels();
      setHint('Canvas cleared. Click or tap to place new points.');
      drawFxLayer(performance.now());
    }

    function toggleTrain() {
      if (state.points.length === 0) {
        setHint('Add points before training the network.');
        return;
      }
      state.training = !state.training;
      syncTrainButton();
      ensureLoop();
      drawFxLayer(performance.now());
    }

    function runThemeTool() {
      var pack = fx.getPack(state.theme);
      var toolOpts = { reducedMotion: state.reducedMotion, isPhone: state.isPhone };
      if (state.theme === 'night') {
        var outlier = math.makeOutlier(state.points, nextRng());
        pack.runTool(state.fxState, {
          previewTarget: function () {
            return outlier;
          },
          applyData: function () {
            if (state.points.length >= MAX_POINTS) state.points.shift();
            state.points.push(outlier);
            pack.onAdd(state.fxState, -1, outlier.x, outlier.y, outlier.label, palette, toolOpts);
            startReveal(outlier.x, outlier.y);
            if (!state.reducedMotion) {
              fx.addSprout(state.fxState, outlier.x, outlier.y);
              fx.addLinks(state.fxState, outlier.x, outlier.y, state.points, outlier.label);
            }
            refitAnalyticModels();
            setHint(pack.toolHint);
            drawFxLayer(performance.now());
          }
        }, palette, toolOpts);
      } else {
        pack.runTool(state.fxState, {
          captureGhost: function () {
            for (var i = 0; i < 3; i++) {
              panels[i].ghostSegments = panels[i].segments.slice();
            }
          },
          applyData: function () {
            if (state.points.length === 0) {
              setHint('Add points first, then send a breeze across them.');
              return;
            }
            var before = state.points;
            state.points = math.jitterPoints(state.points, nextRng(), 0.05);
            startReveal(-1, 0);
            startMorph(before);
            refitAnalyticModels();
            setHint(pack.toolHint);
            drawFxLayer(performance.now());
          }
        }, palette, toolOpts);
      }
      ensureLoop();
    }

    function setActiveTab(name) {
      if (MODELS.indexOf(name) === -1) return;
      state.activeTab = name;
      root.setAttribute('data-tab', name);
      for (var i = 0; i < els.tabButtons.length; i++) {
        var btn = els.tabButtons[i];
        btn.setAttribute('aria-selected', btn.getAttribute('data-tab') === name ? 'true' : 'false');
      }
      for (var j = 0; j < panels.length; j++) {
        panels[j].section.setAttribute('data-active', panels[j].name === name ? 'true' : 'false');
      }
      window.requestAnimationFrame(resizeAll);
    }

    function stepTab(delta) {
      var idx = MODELS.indexOf(state.activeTab);
      var next = (idx + delta + MODELS.length) % MODELS.length;
      setActiveTab(MODELS[next]);
    }

    function setTouchMode(mode) {
      state.touchMode = mode;
      root.setAttribute('data-mode', mode);
      for (var i = 0; i < els.modeButtons.length; i++) {
        var btn = els.modeButtons[i];
        btn.setAttribute('aria-pressed', btn.getAttribute('data-mode-btn') === mode ? 'true' : 'false');
      }
      if (mode !== 'probe' && state.probe.aboveFinger) {
        state.probe.active = false;
        drawFxLayer(performance.now());
      }
    }

    function syncTrainButton() {
      els.trainBtn.textContent = state.training ? 'Pause' : 'Train';
      els.trainBtn.setAttribute('aria-pressed', state.training ? 'true' : 'false');
    }

    function syncDatasetButtons() {
      for (var i = 0; i < els.datasetButtons.length; i++) {
        var b = els.datasetButtons[i];
        b.setAttribute('aria-pressed', b.getAttribute('data-dataset') === state.dataset ? 'true' : 'false');
      }
    }

    function syncClassButtons() {
      for (var i = 0; i < els.classButtons.length; i++) {
        var b = els.classButtons[i];
        b.setAttribute('aria-pressed', Number(b.getAttribute('data-class')) === state.selectedClass ? 'true' : 'false');
      }
    }

    function syncThemeUI(animate) {
      var nextTheme = document.body.classList.contains('an-day-mode') ? 'day' : 'night';
      state.theme = nextTheme;
      palette = readPalette(root);
      var pack = fx.getPack(state.theme);
      els.toolBtn.textContent = pack.toolLabel;
      state.fxState.particles.length = 0;
      state.fxState.trails.length = 0;
      state.fxState.sprouts.length = 0;
      state.fxState.comet = null;
      state.fxState.links.length = 0;
      window.clearTimeout(state.beamTimer);
      if (energy) energy.clear();
      state.chargeUntil = 0;
      state.reveal = null;
      state.morph = null;
      state.leaving = null;
      updateReadouts();

      var fade = animate && !state.reducedMotion;
      state.fadeStart = fade ? performance.now() : 0;
      for (var i = 0; i < 3; i++) {
        var panel = panels[i];
        if (fade) {
          panel.prevCanvas.width = panel.offCanvas.width;
          panel.prevCanvas.height = panel.offCanvas.height;
          panel.prevCanvas.getContext('2d').drawImage(panel.offCanvas, 0, 0);
        }
        colorizeField(panel);
        paintFieldToDisplay(panel);
      }
      drawFxLayer(performance.now());
      ensureLoop();
    }

    function pointerToData(e, wrap) {
      var rect = wrap.getBoundingClientRect();
      var nx = (e.clientX - rect.left) / (rect.width || 1);
      var ny = (e.clientY - rect.top) / (rect.height || 1);
      return {
        x: math.clamp(nx * 2 - 1, -1, 1),
        y: math.clamp(1 - ny * 2, -1, 1)
      };
    }

    function bindPanelPointer(panel) {
      var wrap = panel.wrap;
      var activePointer = null;
      var startClientX = 0;
      var startClientY = 0;
      var startTime = 0;
      var movedDist = 0;
      var dragging = false;
      var drawClass = 1;
      var lastDrawX = null;
      var lastDrawY = null;

      wrap.addEventListener('contextmenu', function (e) {
        e.preventDefault();
      });

      panel.section.addEventListener('click', function () {
        if (state.isPhone && panel.section.getAttribute('data-active') === 'false') {
          setActiveTab(panel.name);
        }
      });

      wrap.addEventListener('pointerdown', function (e) {
        if (state.isPhone && panel.section.getAttribute('data-active') === 'false') return;
        var isTouch = e.pointerType === 'touch' || state.isPhone;
        var pos = pointerToData(e, wrap);

        if (isTouch) {
          if (state.touchMode === 'add') {
            activePointer = e.pointerId;
            startClientX = e.clientX;
            startClientY = e.clientY;
            startTime = performance.now();
            movedDist = 0;
            return;
          }
          if (state.touchMode === 'probe') {
            activePointer = e.pointerId;
            if (wrap.setPointerCapture) wrap.setPointerCapture(e.pointerId);
            state.probe.active = true;
            state.probe.x = pos.x;
            state.probe.y = pos.y;
            state.probe.aboveFinger = true;
            drawFxLayer(performance.now());
            return;
          }
          if (state.touchMode === 'draw') {
            activePointer = e.pointerId;
            dragging = true;
            drawClass = state.selectedClass;
            if (wrap.setPointerCapture) wrap.setPointerCapture(e.pointerId);
            lastDrawX = pos.x;
            lastDrawY = pos.y;
            addPoint(pos.x, pos.y, drawClass, panel.idx, true, null, null);
            return;
          }
        } else {
          if (e.button === 2) {
            e.preventDefault();
            addPoint(pos.x, pos.y, 1 - state.selectedClass, panel.idx, false);
            return;
          }
          if (e.button !== 0) return;
          activePointer = e.pointerId;
          startClientX = e.clientX;
          startClientY = e.clientY;
          movedDist = 0;
          dragging = true;
          drawClass = state.selectedClass;
          lastDrawX = pos.x;
          lastDrawY = pos.y;
          if (wrap.setPointerCapture) wrap.setPointerCapture(e.pointerId);
          addPoint(pos.x, pos.y, drawClass, panel.idx, false);
        }
      });

      wrap.addEventListener('pointermove', function (e) {
        if (state.isPhone && panel.section.getAttribute('data-active') === 'false') return;
        var isTouch = e.pointerType === 'touch' || state.isPhone;
        var pos = pointerToData(e, wrap);

        if (isTouch) {
          if (activePointer !== e.pointerId) return;
          if (state.touchMode === 'add') {
            var ddx = e.clientX - startClientX;
            var ddy = e.clientY - startClientY;
            movedDist = Math.max(movedDist, Math.hypot(ddx, ddy));
            return;
          }
          if (state.touchMode === 'probe') {
            state.probe.active = true;
            state.probe.x = pos.x;
            state.probe.y = pos.y;
            state.probe.aboveFinger = true;
            drawFxLayer(performance.now());
            return;
          }
          if (state.touchMode === 'draw' && dragging) {
            if (lastDrawX === null || Math.hypot(pos.x - lastDrawX, pos.y - lastDrawY) >= 0.1) {
              var pxPrev = lastDrawX;
              var pyPrev = lastDrawY;
              lastDrawX = pos.x;
              lastDrawY = pos.y;
              addPoint(pos.x, pos.y, drawClass, panel.idx, true, pxPrev, pyPrev);
            }
          }
          return;
        }

        if (dragging && activePointer === e.pointerId) {
          if (lastDrawX === null || Math.hypot(pos.x - lastDrawX, pos.y - lastDrawY) >= 0.09) {
            var prevX = lastDrawX;
            var prevY = lastDrawY;
            lastDrawX = pos.x;
            lastDrawY = pos.y;
            addPoint(pos.x, pos.y, drawClass, panel.idx, true, prevX, prevY);
          }
        }

        state.probe.active = true;
        state.probe.x = pos.x;
        state.probe.y = pos.y;
        state.probe.aboveFinger = false;
        drawFxLayer(performance.now());
      });

      function endPointer(e) {
        if (activePointer !== e.pointerId) return;
        var isTouch = e.pointerType === 'touch' || state.isPhone;
        if (isTouch && state.touchMode === 'add') {
          var elapsed = performance.now() - startTime;
          var dist = Math.max(movedDist, Math.hypot(e.clientX - startClientX, e.clientY - startClientY));
          if (dist < 10 && elapsed <= 400) {
            var pos = pointerToData(e, wrap);
            addPoint(pos.x, pos.y, state.selectedClass, panel.idx, false);
          }
        }
        activePointer = null;
        dragging = false;
        lastDrawX = null;
        lastDrawY = null;
      }

      wrap.addEventListener('pointerup', endPointer);
      wrap.addEventListener('pointercancel', endPointer);

      wrap.addEventListener('pointerleave', function (e) {
        if (e.pointerType === 'mouse' && !wrap.matches(':focus-visible')) {
          state.probe.active = false;
          drawFxLayer(performance.now());
        }
      });

      wrap.addEventListener('keydown', function (e) {
        var step = 0.08;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault();
          if (!state.probe.active) {
            state.probe.active = true;
            state.probe.x = 0;
            state.probe.y = 0;
          }
          if (e.key === 'ArrowLeft') state.probe.x = math.clamp(state.probe.x - step, -1, 1);
          if (e.key === 'ArrowRight') state.probe.x = math.clamp(state.probe.x + step, -1, 1);
          if (e.key === 'ArrowUp') state.probe.y = math.clamp(state.probe.y + step, -1, 1);
          if (e.key === 'ArrowDown') state.probe.y = math.clamp(state.probe.y - step, -1, 1);
          state.probe.aboveFinger = false;
          drawFxLayer(performance.now());
        } else if (e.key === 'Enter') {
          e.preventDefault();
          var px = state.probe.active ? state.probe.x : 0;
          var py = state.probe.active ? state.probe.y : 0;
          addPoint(px, py, state.selectedClass, panel.idx, false);
        }
      });
    }

    function bindSwipeSurface(el) {
      var sx = 0;
      var sy = 0;
      var tracking = false;
      el.addEventListener('pointerdown', function (e) {
        if (!state.isPhone) return;
        if (el.getAttribute('data-active') === 'true' && e.target && e.target.closest && e.target.closest('.blab-canvas-wrap')) {
          return;
        }
        tracking = true;
        sx = e.clientX;
        sy = e.clientY;
      });
      el.addEventListener('pointerup', function (e) {
        if (!tracking) return;
        tracking = false;
        var dx = e.clientX - sx;
        var dy = e.clientY - sy;
        if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          stepTab(dx < 0 ? 1 : -1);
        }
      });
      el.addEventListener('pointercancel', function () {
        tracking = false;
      });
    }

    for (var p = 0; p < panels.length; p++) {
      bindPanelPointer(panels[p]);
      bindSwipeSurface(panels[p].section);
    }
    bindSwipeSurface(els.tabs);

    for (var tb = 0; tb < els.tabButtons.length; tb++) {
      els.tabButtons[tb].addEventListener('click', function () {
        setActiveTab(this.getAttribute('data-tab'));
      });
    }

    for (var db = 0; db < els.datasetButtons.length; db++) {
      els.datasetButtons[db].addEventListener('click', function () {
        loadDataset(this.getAttribute('data-dataset'));
      });
    }

    for (var cb = 0; cb < els.classButtons.length; cb++) {
      els.classButtons[cb].addEventListener('click', function () {
        state.selectedClass = Number(this.getAttribute('data-class'));
        syncClassButtons();
      });
    }

    for (var mb = 0; mb < els.modeButtons.length; mb++) {
      els.modeButtons[mb].addEventListener('click', function () {
        setTouchMode(this.getAttribute('data-mode-btn'));
      });
    }

    els.lambdaSlider.value = String(math.lambdaToSlider(state.lam));
    els.lambdaVal.textContent = math.formatLambda(state.lam);
    els.lambdaSlider.addEventListener('input', function () {
      state.lam = math.sliderToLambda(parseFloat(this.value));
      els.lambdaVal.textContent = math.formatLambda(state.lam);
      refitAnalyticModels();
      drawFxLayer(performance.now());
    });

    els.trainBtn.addEventListener('click', toggleTrain);
    els.resetBtn.addEventListener('click', resetNetwork);
    els.clearBtn.addEventListener('click', clearPoints);
    els.toolBtn.addEventListener('click', runThemeTool);

    document.addEventListener('keydown', function (e) {
      var target = e.target;
      if (target) {
        var tag = target.tagName;
        if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || target.isContentEditable) {
          return;
        }
        if (tag === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) {
          return;
        }
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === ' ') {
        e.preventDefault();
        toggleTrain();
      } else if (e.key === 'r' || e.key === 'R') {
        resetNetwork();
      } else if (e.key === 'c' || e.key === 'C') {
        clearPoints();
      } else if (e.key === '1') {
        loadDataset('circle');
      } else if (e.key === '2') {
        loadDataset('xor');
      } else if (e.key === '3') {
        loadDataset('spiral');
      } else if (e.key === 'b' || e.key === 'B') {
        runThemeTool();
      }
    });

    if (typeof ResizeObserver !== 'undefined') {
      var ro = new ResizeObserver(function () {
        resizeAll();
      });
      for (var r = 0; r < panels.length; r++) {
        ro.observe(panels[r].wrap);
      }
    } else {
      window.addEventListener('resize', resizeAll);
    }

    if (typeof IntersectionObserver !== 'undefined') {
      var io = new IntersectionObserver(function (entries) {
        if (!entries || entries.length === 0) return;
        state.visibleInViewport = entries[0].isIntersecting;
        if (state.visibleInViewport) {
          ensureLoop();
        } else {
          stopLoop();
        }
      }, { threshold: 0.05 });
      io.observe(root);
    }

    document.addEventListener('visibilitychange', function () {
      state.tabVisible = !document.hidden;
      if (state.tabVisible) {
        ensureLoop();
      } else {
        stopLoop();
      }
    });

    var themeObserver = new MutationObserver(function () {
      var isDayNow = document.body.classList.contains('an-day-mode');
      var nextTheme = isDayNow ? 'day' : 'night';
      if (nextTheme !== state.theme) {
        syncThemeUI(true);
      }
    });
    themeObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });

    function onLayoutMediaChange() {
      state.isPhone = coarseQuery.matches;
      state.fxState.maxParticles = state.isPhone ? 24 : 60;
      for (var i = 0; i < 3; i++) computeField(panels[i]);
      resizeAll();
    }

    function onMotionMediaChange() {
      state.reducedMotion = motionQuery.matches;
      if (state.reducedMotion) {
        state.fxState.particles.length = 0;
        state.fxState.trails.length = 0;
        state.fxState.sprouts.length = 0;
      }
      drawFxLayer(performance.now());
      if (!needsAnimationLoop()) stopLoop();
      else ensureLoop();
    }

    if (coarseQuery.addEventListener) coarseQuery.addEventListener('change', onLayoutMediaChange);
    if (motionQuery.addEventListener) motionQuery.addEventListener('change', onMotionMediaChange);

    if (work) {
      // Phones start with the numbers folded away so the buttons stay close to the panel
      work.box.open = !state.isPhone;
      work.box.addEventListener('toggle', function () {
        state.lastWork = 0;
        drawFxLayer(performance.now());
      });
    }

    setTouchMode('add');
    setActiveTab('ridge');
    loadDataset('circle');
    syncThemeUI(false);
    resizeAll();

    globalScope.BoundaryLab.ui = {
      getState: function () {
        return {
          dataset: state.dataset,
          lam: state.lam,
          selectedClass: state.selectedClass,
          training: state.training,
          theme: state.theme,
          touchMode: state.touchMode,
          activeTab: state.activeTab,
          pointCount: state.points.length,
          epoch: state.net ? state.net.epoch : 0,
          probe: state.probe
        };
      }
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof window !== 'undefined' ? window : null);
