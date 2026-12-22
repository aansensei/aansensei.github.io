(function (globalScope) {
  'use strict';

  var MAX_POINTS = 200;
  var MODELS = ['ridge', 'kernel', 'network'];
  var REVEAL_MS = 750;
  var MORPH_MS = 800;
  var LEAVE_MS = 900;
  // A change is worked out first, the result travels up, then the chart takes its new shape
  var CHARGE_MS = 620;
  var BEAM_DELAY = 180;
  var BEAM_MS = 450;
  var TRAIN_PULSE_MS = 650;
  var RUN_MS = 1400;
  var START_HINT = 'Click a map to add a point. Point at one to see how each model decides.';
  var TOUCH_HINT = 'Tap the map to add a point. Choose Probe and slide a finger to see how the model decides.';
  var PROBE_HINT = 'Ridge measures to its line, Kernel asks its neighbors, Network adds up 16 neurons.';
  // Epochs per second: slow while the shape is still forming so it can be watched, then quicker
  var EARLY_EPOCHS = 60;
  var EARLY_RATE = 30;
  var LATE_RATE = 150;
  // Extra contours drawn at these probabilities, with how strongly each one shows
  var LEVELS = [[0.1, 0.3], [0.25, 0.55], [0.75, 0.55], [0.9, 0.3]];
  var RELIEF_LEVELS = 14;
  var ECHO_EVERY = 110;
  var ECHO_LIFE = 1100;
  var SCORE_MS = 520;

  function init() {
    var root = document.getElementById('boundary-lab');
    if (!root || !globalScope.BoundaryLab) return;

    var math = globalScope.BoundaryLab.math;
    var fx = globalScope.BoundaryLab.fx;
    if (!math || !fx) return;

    var coarseQuery = window.matchMedia('(max-width: 899px), (pointer: coarse) and (max-height: 500px)');
    var motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    var state = {
      dataset: 'circle',
      lam: 0.01,
      selectedClass: 1,
      training: false,
      activeTab: 'ridge',
      touchMode: 'add',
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
      runStart: 0,
      reveal: null,
      morph: null,
      leaving: null,
      netAcc: 0,
      celebrated: false,
      explained: false,
      readAt: { x: 0.4, y: 0.3 },
      lossHistory: [],
      echoes: [],
      lastWork: 0,
      workTimer: null,
      beamTimer: null,
      chargeUntil: 0,
      lastPulse: 0,
      seedCounter: 1,
      fxState: fx.createState()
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
        lines: [],
        prevLines: [],
        contours: [],
        prevContours: [],
        wrong: [],
        ghostSegments: null,
        accEl: accEl,
        tabAccEl: root.querySelector('[data-tab-acc="' + name + '"]'),
        shownScore: 0,
        scoreRaf: 0,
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
      outlierBtn: root.querySelector('[data-action="outlier"]'),
      shakeBtn: root.querySelector('[data-action="shake"]'),
      relief: document.querySelector('[data-relief]'),
      hintText: root.querySelector('[data-hint]'),
      countText: root.querySelector('[data-count]'),
      netStats: root.querySelector('[data-net-stats]')
    };

    function readPalette(node) {
      var cs = window.getComputedStyle(node);
      var out = {};
      ['a', 'b', 'ink'].forEach(function (key) {
        out[key] = cs.getPropertyValue('--blab-' + key).trim();
        out[key + 'Rgb'] = fx.parseColor(out[key]);
      });
      return out;
    }

    // The back button names the page the visitor came from and returns to the same spot on it
    var back = root.querySelector('.blab-back');
    var from = document.referrer.indexOf(location.origin + '/') === 0 ? new URL(document.referrer).pathname : '';
    var places = { '/': 'Home', '/about/': 'About', '/experience/': 'Experience', '/projects/': 'Projects' };
    if (from && from !== location.pathname) {
      back.setAttribute('href', from);
      back.querySelector('[data-back-name]').textContent = 'Back to ' + (places[from] || 'the last page');
      back.addEventListener('click', function (e) {
        if (history.length < 2 || e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        history.back();
      });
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
        accent: palette.ink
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
      for (var i = 0; i < 3; i++) {
        var panel = panels[i];
        if (only !== undefined && i !== only) continue;
        if (state.isPhone && panel.section.getAttribute('data-active') === 'false') continue;
        var rect = panel.wrap.getBoundingClientRect();
        energy.fire(beamSource(panel, host), {
          x: rect.left - host.left + ((x + 1) * 0.5) * rect.width,
          y: rect.top - host.top + ((1 - y) * 0.5) * rect.height
        }, { color: palette.ink, small: small, duration: BEAM_MS });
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
        if (!state.dataset) return 'One straight line is not enough here.';
        if (state.dataset === 'circle') return 'A straight line cannot close around a ring.';
        if (state.dataset === 'xor') return 'A straight line cannot split opposite corners.';
        return 'A straight line cannot untangle a spiral.';
      }
      return 'Still searching for the shape.';
    }

    // The score rolls to its new value, except while training changes it every frame
    function showScore(panel, target) {
      window.cancelAnimationFrame(panel.scoreRaf);
      var from = panel.shownScore;
      var start = performance.now();
      function write(value) {
        panel.shownScore = value;
        panel.accEl.textContent = Math.round(value) + '%';
        if (panel.tabAccEl) panel.tabAccEl.textContent = Math.round(value) + '%';
      }
      if (from === target || state.training || state.reducedMotion || !state.tabVisible) {
        write(target);
        return;
      }
      panel.scoreRaf = window.requestAnimationFrame(function roll() {
        var t = math.clamp((performance.now() - start) / SCORE_MS, 0, 1);
        write(t === 1 ? target : from + (target - from) * (1 - Math.pow(1 - t, 3)));
        if (t < 1) panel.scoreRaf = window.requestAnimationFrame(roll);
      });
    }

    // How far each point's ring is drawn: full while the model is wrong there, easing away once it is right
    function easeMisses(panel, dt) {
      var step = state.reducedMotion ? 1 : dt * 4;
      var still = true;
      for (var i = 0; i < state.points.length; i++) {
        var p = state.points[i];
        if (p.miss === undefined) p.miss = [0, 0, 0];
        var goal = panel.wrong[i] ? 1 : 0;
        var gap = goal - p.miss[panel.idx];
        if (gap !== 0) {
          still = false;
          p.miss[panel.idx] += math.clamp(gap, -step, step);
        }
      }
      return still;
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
      panel.lines = fx.chain(panel.segments);
      panel.contours = LEVELS.map(function (l) {
        return { side: l[0] > 0.5, weight: l[1], segs: fx.extractContourSegments(grid, size, l[0]) };
      });
      colorizeField(panel);
      paintFieldToDisplay(panel);
    }

    // Each side is tinted with its class colour, stronger where the model is surer
    function colorizeField(panel) {
      var size = panel.gridSize;
      var grid = panel.grid;
      var img = panel.offCtx.createImageData(size, size);
      var data = img.data;
      var pxIdx = 0;
      for (var i = 0; i < size * size; i++) {
        var prob = grid[i];
        var blend = Math.pow(Math.abs(prob - 0.5) * 2, 0.7) * 0.3;
        var target = prob >= 0.5 ? palette.aRgb : palette.bRgb;
        for (var c = 0; c < 3; c++) data[pxIdx++] = Math.round(255 + (target[c] - 255) * blend);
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
      panel.prevLines = panel.lines;
      panel.prevContours = panel.contours;
    }

    // Call before the models are refitted, so the old answer can be kept on screen
    // Name a panel by its number when only that model changes
    function startReveal(x, y, only) {
      if (state.reducedMotion) return;
      var now = performance.now();
      // A change that has not landed yet keeps showing the answer from before it
      if (!(state.reveal && now < state.reveal.start)) {
        for (var i = 0; i < 3; i++) snapshotField(panels[i]);
      }
      state.reveal = { x: x, y: y, start: now + CHARGE_MS, landed: false, only: only };
      state.chargeUntil = now + CHARGE_MS;
      state.lastWork = 0;
      if (work) work.compute();
      window.clearTimeout(state.beamTimer);
      state.beamTimer = window.setTimeout(function () {
        fireEnergy(x, y, false, only);
      }, BEAM_DELAY);
    }

    function revealing(panel) {
      return state.reveal && (state.reveal.only === undefined || state.reveal.only === panel.idx);
    }

    function startMorph(from) {
      if (state.reducedMotion || !from.length) return;
      state.morph = { from: from, start: performance.now() };
    }

    function paintFieldToDisplay(panel) {
      var ctx = panel.fieldCtx;
      var w = panel.fieldCanvas.width;
      var h = panel.fieldCanvas.height;
      if (w === 0 || h === 0) return;
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.clearRect(0, 0, w, h);
      if (revealing(panel)) {
        // The new answer spreads outward from where the data changed
        var c = revealCircle(w, h);
        ctx.drawImage(panel.prevCanvas, 0, 0, w, h);
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
        ctx.clip();
      }
      ctx.drawImage(panel.offCanvas, 0, 0, w, h);
      ctx.restore();
    }

    function updateReadouts() {
      var pts = state.points;
      var n = pts.length;
      els.countText.textContent = n + ' / ' + MAX_POINTS + ' points';

      var accs = panels.map(function (panel) {
        var right = 0;
        var wrong = pts.map(function (p) {
          var miss = (predictModel(panel.name, p.x, p.y) > 0.5 ? 1 : 0) !== p.label;
          if (!miss) right += 1;
          return miss;
        });
        panel.nextWrong = wrong;
        return n === 0 ? 0 : right / n;
      });
      state.netAcc = accs[2];
      // Scores wait for the energy to reach the charts
      var waiting = state.reveal && !state.reveal.landed;
      for (var i = 0; i < 3 && !waiting; i++) {
        panels[i].wrong = panels[i].nextWrong;
        showScore(panels[i], Math.round(accs[i] * 100));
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
      drawRelief();
    }

    function drawFxLayer(now) {
      if (state.probe.active) {
        state.readAt = { x: state.probe.x, y: state.probe.y };
      }
      syncWork();
      var ghostAlpha = 0;
      if (state.fxState.ghostUntil > now) {
        ghostAlpha = Math.min(1, (state.fxState.ghostUntil - now) / 1200);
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
        var ptScale = isThumb ? 0.6 : 1;

        if (panel.ghostSegments && ghostAlpha) fx.drawGhost(ctx, panel.ghostSegments, w, h, palette, ghostAlpha);
        if (i === 2 && state.echoes.length && !state.reveal) {
          fx.drawEchoes(ctx, state.echoes, w, h, palette, now, ECHO_LIFE);
        }
        if (revealing(panel)) {
          var c = revealCircle(w, h);
          // The old border stays outside the circle while the new one is drawn along its length
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, w, h);
          ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
          ctx.clip('evenodd');
          fx.drawContours(ctx, panel.prevContours, w, h, palette);
          fx.drawBorder(ctx, panel.prevLines, w, h, palette, 1);
          ctx.restore();
          if (c.t > 0) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
            ctx.clip();
            fx.drawContours(ctx, panel.contours, w, h, palette);
            fx.drawBorder(ctx, panel.lines, w, h, palette, fx.ease(c.t));
            ctx.restore();
            fx.drawWave(ctx, c.x, c.y, c.r, c.t, palette);
          }
        } else {
          fx.drawContours(ctx, panel.contours, w, h, palette);
          fx.drawBorder(ctx, panel.lines, w, h, palette, 1);
          if (i === 2 && !state.reducedMotion && (state.training || state.runStart)) {
            fx.drawRunner(ctx, panel.lines, w, h, palette, ((now - state.runStart) / RUN_MS) % 1);
          }
        }

        fx.drawMarks(ctx, state.fxState, w, h, palette);
        drawPoints(ctx, panel, w, h, now, ptScale);
        drawLeaving(ctx, w, h, now, ptScale);
        if (!isThumb) fx.drawAxes(ctx, w, h, palette);

        if (!isThumb && state.points.length) {
          var at = state.probe.active ? state.probe : state.readAt;
          var px = ((at.x + 1) * 0.5) * w;
          var py = ((1 - at.y) * 0.5) * h;
          if (state.probe.active) {
            if (!state.explained) {
              state.explained = true;
              setHint(PROBE_HINT);
            }
            fx.drawProbe(ctx, panel.name, reasonFor(panel.name), px, py,
              predictModel(panel.name, at.x, at.y), w, h, palette, state.probe.aboveFinger);
          } else if (work && work.box.open) {
            fx.drawReading(ctx, px, py, palette);
          }
        }

        ctx.restore();
      }
    }

    // A faint relief of the Kernel answer behind the page title, redrawn when the data changes
    function drawRelief() {
      var canvas = els.relief;
      if (!canvas || !canvas.clientWidth) return;
      var size = 44;
      var grid = new Float32Array(size * size);
      for (var i = 0; i < grid.length; i++) {
        var x = -1.25 + 2.5 * ((i % size) / (size - 1));
        var y = 1.25 - 2.5 * (Math.floor(i / size) / (size - 1));
        grid[i] = state.points.length ? (math.kernelScore(state.kernelModel, x, y) + 2) / 4 : 0;
      }
      var side = canvas.clientWidth;
      canvas.width = canvas.height = side;
      var ctx = canvas.getContext('2d');
      ctx.strokeStyle = palette.ink;
      ctx.lineWidth = 1;
      for (var l = 0; l < RELIEF_LEVELS; l++) {
        var level = 0.24 + (0.52 * l) / (RELIEF_LEVELS - 1);
        fx.strokeSegments(ctx, fx.extractContourSegments(grid, size, level), side, side);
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
    function drawPoints(ctx, panel, w, h, now, ptScale) {
      var t = state.morph ? math.clamp((now - state.morph.start) / MORPH_MS, 0, 1) : 1;
      var e = t * t * (3 - 2 * t);
      for (var i = 0; i < state.points.length; i++) {
        var pt = state.points[i];
        var x = pt.x;
        var y = pt.y;
        if (t < 1) {
          var from = state.morph.from[i % state.morph.from.length];
          x = from.x + (pt.x - from.x) * e;
          y = from.y + (pt.y - from.y) * e;
        }
        var px = ((x + 1) * 0.5) * w;
        var py = ((1 - y) * 0.5) * h;
        fx.drawPoint(ctx, px, py, pt.label, palette, ptScale);
        if (pt.miss && pt.miss[panel.idx] > 0) fx.drawMiss(ctx, px, py, pt.miss[panel.idx], ptScale, palette);
      }
    }

    // Cleared points shrink away, the ones in the middle first
    function drawLeaving(ctx, w, h, now, ptScale) {
      if (!state.leaving) return;
      var t = (now - state.leaving.start) / LEAVE_MS;
      state.leaving.points.forEach(function (p) {
        var left = 1 - math.clamp(t * 2 - Math.hypot(p.x, p.y) * 0.8, 0, 1);
        if (left > 0) fx.drawPoint(ctx, ((p.x + 1) * 0.5) * w, ((1 - p.y) * 0.5) * h, p.label, palette, ptScale * left);
      });
    }

    function moving() {
      var f = state.fxState;
      return state.reveal || state.morph || state.leaving || state.runStart || f.pin || f.ghostUntil ||
        state.echoes.length > 0 || !state.missesStill || f.rings.length > 0 || f.links.length > 0;
    }

    // A map at rest is not redrawn at all
    function needsAnimationLoop() {
      return state.tabVisible && state.visibleInViewport && (state.training || moving());
    }

    function ensureLoop() {
      if (state.rafId === null && needsAnimationLoop()) {
        state.lastFrameTime = performance.now();
        state.rafId = window.requestAnimationFrame(frame);
      }
    }


    function stopLoop() {
      if (state.rafId !== null) {
        window.cancelAnimationFrame(state.rafId);
        state.rafId = null;
      }
    }

    function frame(now) {
      state.rafId = null;
      if (!state.tabVisible || !state.visibleInViewport) return;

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
          if (!state.reducedMotion && !(state.echoes.length && now - state.echoes[state.echoes.length - 1].born < ECHO_EVERY)) {
            state.echoes.push({ segs: panels[2].segments, born: now });
          }
          computeField(panels[2]);
          updateReadouts();
          if (!state.reveal && now - state.lastPulse > TRAIN_PULSE_MS) {
            state.lastPulse = now;
            fireEnergy(state.readAt.x, state.readAt.y, true, 2);
          }
          if (!state.celebrated && state.netAcc >= 0.95 && !state.reducedMotion) {
            state.celebrated = true;
            setHint('The network has found the border. Pause it, or shake the data and watch it adapt.');
          }
        }
      }

      if (state.reveal && !state.reveal.landed && performance.now() >= state.reveal.start) {
        state.reveal.landed = true;
        updateReadouts();
      }
      if (state.reveal) {
        if (performance.now() - state.reveal.start >= REVEAL_MS) state.reveal = null;
        for (var i = 0; i < 3; i++) paintFieldToDisplay(panels[i]);
      }
      if (state.morph && now - state.morph.start >= MORPH_MS) state.morph = null;
      if (state.leaving && now - state.leaving.start >= LEAVE_MS) state.leaving = null;
      while (state.echoes.length && now - state.echoes[0].born >= ECHO_LIFE) state.echoes.shift();
      state.missesStill = true;
      for (var m = 0; m < 3; m++) {
        if (!easeMisses(panels[m], dt)) state.missesStill = false;
      }
      if (state.runStart && !state.training && now - state.runStart >= RUN_MS) state.runStart = 0;
      fx.tick(state.fxState, dt);
      drawFxLayer(now);

      if (state.rafId === null && needsAnimationLoop()) {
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
      drawRelief();
    }

    function setHint(msg) {
      els.hintText.textContent = msg;
    }

    function addPoint(x, y, label, isDraw) {
      var cx = math.clamp(x, -1, 1);
      var cy = math.clamp(y, -1, 1);
      if (state.points.length >= MAX_POINTS) {
        setHint('Point limit reached (200). Clear points to add more.');
        return false;
      }
      state.points.push({ x: cx, y: cy, label: label });
      state.readAt = { x: cx, y: cy };
      // Drawing answers at once, a single point sets off the full sequence
      if (!isDraw) startReveal(cx, cy);
      if (!state.reducedMotion) {
        fx.addRing(state.fxState, cx, cy, label);
        if (!isDraw) fx.addLinks(state.fxState, cx, cy, state.points, label);
      }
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
      state.echoes = [];
      state.lossHistory = [];
      state.celebrated = false;
      clearMarks();
      var rng = nextRng();
      state.points = math.makeDataset(kind, rng, 90);
      state.net = new math.NeuralNet(nextRng(), { lam: state.lam, points: state.points });
      syncDatasetButtons();
      refitAnalyticModels();
      setHint(window.matchMedia('(hover: hover)').matches ? START_HINT : TOUCH_HINT);
      drawFxLayer(performance.now());
      ensureLoop();
    }

    function clearMarks() {
      state.fxState.rings.length = 0;
      state.fxState.links.length = 0;
      state.fxState.pin = null;
      state.fxState.ghostUntil = 0;
      state.runStart = 0;
      for (var i = 0; i < 3; i++) panels[i].ghostSegments = null;
    }

    function resetNetwork() {
      startReveal(0, 0, 2);
      state.echoes = [];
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
          points: state.points
        };
        startReveal(0, 0);
      }
      state.morph = null;
      state.dataset = null;
      state.echoes = [];
      state.celebrated = false;
      state.lossHistory = [];
      clearMarks();
      state.points = [];
      state.net = new math.NeuralNet(nextRng(), { lam: state.lam, points: state.points });
      syncDatasetButtons();
      refitAnalyticModels();
      setHint('The map is empty. Choose a class and place your own points.');
      drawFxLayer(performance.now());
      ensureLoop();
    }

    function toggleTrain() {
      if (state.points.length === 0) {
        setHint('Add points before training the network.');
        return;
      }
      state.training = !state.training;
      // The light on the border finishes its lap after a pause
      state.runStart = state.reducedMotion ? 0 : performance.now();
      syncTrainButton();
      ensureLoop();
      drawFxLayer(performance.now());
    }

    // One point with the wrong label, to see which model starts chasing it
    function addOutlier() {
      if (state.fxState.pin) return;
      var outlier = math.makeOutlier(state.points, nextRng());
      function land() {
        if (!addPoint(outlier.x, outlier.y, outlier.label, false)) return;
        setHint('One point now carries the wrong label. Raise \u03bb and see which model stops chasing it.');
      }
      if (state.reducedMotion) {
        land();
        return;
      }
      fx.dropPin(state.fxState, outlier, land);
      ensureLoop();
    }

    // Moves every point a little and keeps the old borders in view for comparison
    function shakeData() {
      if (state.points.length === 0) {
        setHint('Add points first, then shake them.');
        return;
      }
      var before = state.points;
      for (var i = 0; i < 3; i++) panels[i].ghostSegments = panels[i].segments;
      state.points = math.jitterPoints(state.points, nextRng(), 0.05);
      startReveal(-1, 0);
      startMorph(before);
      refitAnalyticModels();
      state.fxState.ghostUntil = performance.now() + 4200;
      setHint('Every point moved a little. The dashed line is the old border: did yours move a lot?');
      drawFxLayer(performance.now());
      ensureLoop();
    }

    function setActiveTab(name) {
      if (MODELS.indexOf(name) === -1) return;
      state.activeTab = name;
      root.setAttribute('data-tab', name);
      for (var i = 0; i < els.tabButtons.length; i++) {
        var btn = els.tabButtons[i];
        var on = btn.getAttribute('data-tab') === name;
        btn.setAttribute('aria-selected', on ? 'true' : 'false');
        btn.tabIndex = on ? 0 : -1;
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
      els.trainBtn.textContent = state.training ? 'Pause training' : 'Train network';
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
            addPoint(pos.x, pos.y, drawClass, true);
            return;
          }
        } else {
          if (e.button === 2) {
            e.preventDefault();
            addPoint(pos.x, pos.y, 1 - state.selectedClass, false);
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
          addPoint(pos.x, pos.y, drawClass, false);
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
              lastDrawX = pos.x;
              lastDrawY = pos.y;
              addPoint(pos.x, pos.y, drawClass, true);
            }
          }
          return;
        }

        if (dragging && activePointer === e.pointerId) {
          if (lastDrawX === null || Math.hypot(pos.x - lastDrawX, pos.y - lastDrawY) >= 0.09) {
            lastDrawX = pos.x;
            lastDrawY = pos.y;
            addPoint(pos.x, pos.y, drawClass, true);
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
        // A cancelled touch became a scroll, so only a finished tap adds a point
        if (e.type === 'pointerup' && isTouch && state.touchMode === 'add') {
          var elapsed = performance.now() - startTime;
          var dist = Math.max(movedDist, Math.hypot(e.clientX - startClientX, e.clientY - startClientY));
          if (dist < 10 && elapsed <= 400) {
            var pos = pointerToData(e, wrap);
            addPoint(pos.x, pos.y, state.selectedClass, false);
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
          addPoint(px, py, state.selectedClass, false);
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
      els.tabButtons[tb].addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        stepTab(e.key === 'ArrowRight' ? 1 : -1);
        root.querySelector('[data-tab="' + state.activeTab + '"]').focus();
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

    function showLambda() {
      var text = math.formatLambda(state.lam);
      els.lambdaVal.textContent = text;
      els.lambdaSlider.setAttribute('aria-valuetext', text);
      els.lambdaSlider.style.setProperty('--fill', (els.lambdaSlider.value * 100).toFixed(1) + '%');
    }

    els.lambdaSlider.value = String(math.lambdaToSlider(state.lam));
    showLambda();
    // Dragging can fire many times per frame; the models are fitted once for each frame
    var lambdaRaf = 0;
    els.lambdaSlider.addEventListener('input', function () {
      state.lam = math.sliderToLambda(parseFloat(this.value));
      showLambda();
      if (lambdaRaf) return;
      lambdaRaf = window.requestAnimationFrame(function () {
        lambdaRaf = 0;
        refitAnalyticModels();
        drawFxLayer(performance.now());
        ensureLoop();
      });
    });

    els.trainBtn.addEventListener('click', toggleTrain);
    els.resetBtn.addEventListener('click', resetNetwork);
    els.clearBtn.addEventListener('click', clearPoints);
    els.outlierBtn.addEventListener('click', addOutlier);
    els.shakeBtn.addEventListener('click', shakeData);

    document.addEventListener('keydown', function (e) {
      var target = e.target;
      if (target) {
        var tag = target.tagName;
        // The slider keeps its own keys, every other shortcut still works from it
        if (target === els.lambdaSlider ? e.key.indexOf('Arrow') === 0 : tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || target.isContentEditable) {
          return;
        }
        if ((tag === 'BUTTON' || tag === 'SUMMARY' || tag === 'A') && (e.key === ' ' || e.key === 'Enter')) {
          return;
        }
      }
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;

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
      } else if (e.key === 'o' || e.key === 'O') {
        addOutlier();
      } else if (e.key === 's' || e.key === 'S') {
        shakeData();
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
        state.visibleInViewport = entries[entries.length - 1].isIntersecting;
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

    function onLayoutMediaChange() {
      state.isPhone = coarseQuery.matches;
      for (var i = 0; i < 3; i++) computeField(panels[i]);
      resizeAll();
    }

    function onMotionMediaChange() {
      state.reducedMotion = motionQuery.matches;
      if (state.reducedMotion) {
        clearMarks();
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
    resizeAll();
    // Numbers painted on the charts are repainted once their typeface has arrived
    if (document.fonts && document.fonts.load) {
      Promise.all(['11px', '600 13px'].map(function (size) {
        return document.fonts.load(size + ' "STIX Two Text"');
      })).then(function () {
        drawFxLayer(performance.now());
      }, function () {});
    }

    globalScope.BoundaryLab.ui = {
      getState: function () {
        return {
          dataset: state.dataset,
          lam: state.lam,
          selectedClass: state.selectedClass,
          training: state.training,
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
