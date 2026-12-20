(function (globalScope) {
  'use strict';

  // Writes out the arithmetic behind the three answers at one location
  function num(v) {
    var s = Math.abs(v).toFixed(2);
    return (v < 0 && s !== '0.00' ? '\u2212' : '') + s;
  }

  // While a new answer is being worked out, the digits spin before they settle
  var scrambling = false;

  function set(el, text) {
    var shown = scrambling ? text.replace(/\d/g, function () {
      return String(Math.floor(Math.random() * 10));
    }) : text;
    if (el.textContent !== shown) el.textContent = shown;
  }

  function percent(p) {
    return Math.round(p * 100) + '%';
  }

  function create(root) {
    var box = root.querySelector('.blab-work');
    if (!box) return null;

    function one(sel) {
      return box.querySelector(sel);
    }

    var at = one('[data-work-at]');
    var empty = one('[data-work-empty]');
    var grid = one('[data-work-grid]');
    var rows = box.querySelectorAll('[data-k-row]');
    var bars = box.querySelectorAll('[data-n-bars] i');
    var loss = one('[data-n-loss]');

    function drawLoss(history, color) {
      var w = loss.clientWidth;
      var h = loss.clientHeight;
      if (!w || !h) return;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (loss.width !== Math.round(w * dpr) || loss.height !== Math.round(h * dpr)) {
        loss.width = Math.round(w * dpr);
        loss.height = Math.round(h * dpr);
      }
      var g = loss.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      g.strokeStyle = color;
      g.fillStyle = color;
      g.lineWidth = 1.6;
      var top = 0.001;
      var i;
      for (i = 0; i < history.length; i++) top = Math.max(top, history[i]);
      g.globalAlpha = 0.3;
      g.fillRect(0, h - 1, w, 1);
      g.globalAlpha = 1;
      if (history.length < 2) return;
      g.beginPath();
      for (i = 0; i < history.length; i++) {
        var x = (i / (history.length - 1)) * (w - 4) + 2;
        var y = h - 3 - (history[i] / top) * (h - 6);
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
      g.beginPath();
      g.arc(w - 2, h - 3 - (history[history.length - 1] / top) * (h - 6), 2.5, 0, Math.PI * 2);
      g.fill();
    }

    function render(d) {
      scrambling = !!d.scramble;
      var none = !d.count;
      empty.hidden = !none;
      grid.hidden = none;
      if (none) {
        set(at, '');
        return;
      }
      var x = d.at.x;
      var y = d.at.y;
      var i;
      set(at, 'at x = ' + num(x) + ', y = ' + num(y));

      var w = d.ridge.weights;
      set(one('[data-r-sub]'), '= (' + num(w[0]) + ')(' + num(x) + ') + (' + num(w[1]) + ')(' + num(y) + ') + (' + num(w[2]) + ')');
      set(one('[data-r-sum]'), num(d.ridge.score));
      set(one('[data-r-p]'), percent(d.ridge.prob));

      var shown = 0;
      for (i = 0; i < rows.length; i++) {
        var v = d.kernel.votes[i];
        var cells = rows[i].children;
        rows[i].hidden = !v;
        if (!v) continue;
        shown += v.vote;
        set(cells[0], num(v.alpha));
        set(cells[1], num(v.k));
        set(cells[2], (v.vote >= 0 ? '+' : '') + num(v.vote));
        cells[2].setAttribute('data-side', v.vote >= 0 ? 'a' : 'b');
      }
      var others = d.count - d.kernel.votes.length;
      set(one('[data-k-rest]'), others > 0 ? 'other ' + others + ' points: ' + num(d.kernel.score - shown) : '');
      set(one('[data-k-sum]'), num(d.kernel.score));
      set(one('[data-k-p]'), percent(d.kernel.prob));

      var voices = d.network.voices;
      var strongest = 1e-6;
      var total = 0;
      for (i = 0; i < voices.length; i++) {
        strongest = Math.max(strongest, Math.abs(voices[i]));
        total += voices[i];
      }
      for (i = 0; i < bars.length; i++) {
        bars[i].style.setProperty('--h', (Math.abs(voices[i]) / strongest).toFixed(3));
        bars[i].setAttribute('data-side', voices[i] >= 0 ? 'a' : 'b');
      }
      set(one('[data-n-sum]'), 'z = ' + num(total) + ' + (' + num(d.network.bias) + ') = ' + num(total + d.network.bias));
      set(one('[data-n-p]'), percent(d.network.prob));
      set(one('[data-n-train]'), 'loss ' + d.network.loss.toFixed(3) + ' after ' + d.network.epoch + ' epochs');
      drawLoss(d.history, d.accent);
    }

    // Restarts the line by line lighting of the working
    function compute() {
      box.classList.remove('is-computing');
      void box.offsetWidth;
      box.classList.add('is-computing');
    }

    return { box: box, render: render, compute: compute };
  }

  var SVG = 'http://www.w3.org/2000/svg';

  function shape(name, attrs, parent) {
    var el = document.createElementNS(SVG, name);
    for (var key in attrs) el.setAttribute(key, attrs[key]);
    parent.appendChild(el);
    return el;
  }

  // Streams of light that carry a result from the working up into a chart
  function createEnergy(host) {
    if (!host || !host.animate) return null;
    var layer = shape('svg', { 'class': 'blab-energy', 'aria-hidden': 'true' }, host);

    function play(el, frames, options) {
      var run = el.animate(frames, options);
      run.onfinish = function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      };
    }

    // from and to are points inside the host, in pixels
    function fire(from, to, opts) {
      var rise = (from.y - to.y) * 0.55;
      var d = 'M' + from.x + ' ' + from.y + 'C' + from.x + ' ' + (from.y - rise) + ' ' +
        to.x + ' ' + (to.y + rise) + ' ' + to.x + ' ' + to.y;
      var duration = opts.duration;
      var guide = shape('path', { d: d, 'class': 'blab-energy-guide' }, layer);
      var length = guide.getTotalLength();
      var tail = opts.small ? 34 : 90;

      [[tail, opts.small ? 4 : 10, 0.3], [tail * 0.55, opts.small ? 1.6 : 3, 1]].forEach(function (s) {
        var stream = shape('path', { d: d, 'class': 'blab-energy-stream' }, layer);
        stream.style.stroke = opts.color;
        stream.style.strokeWidth = s[1];
        stream.style.opacity = s[2];
        stream.style.strokeDasharray = s[0] + ' ' + (length + tail * 2);
        play(stream, [
          { strokeDashoffset: s[0] },
          { strokeDashoffset: s[0] - (length + tail) }
        ], { duration: duration, easing: 'cubic-bezier(.45, .05, .35, 1)', fill: 'both' });
      });

      play(guide, [{ opacity: 0 }, { opacity: 0.35 }, { opacity: 0 }], { duration: duration * 1.2 });
      if (opts.small) return;

      // sparks at night and petals by day ride along the stream
      for (var n = 0; n < 4; n++) {
        var rider = opts.isDay
          ? shape('ellipse', { rx: 2.6, ry: 5.5 }, layer)
          : shape('path', { d: 'M0 -6L1.6 -1.6L6 0L1.6 1.6L0 6L-1.6 1.6L-6 0L-1.6 -1.6Z' }, layer);
        rider.style.fill = opts.spark[n % opts.spark.length];
        var frames = [];
        for (var i = 0; i <= 10; i++) {
          var p = guide.getPointAtLength((i / 10) * length);
          var sway = Math.sin((i / 10) * Math.PI * 2 + n * 1.7) * (6 + n * 3) * Math.sin((i / 10) * Math.PI);
          frames.push({
            transform: 'translate(' + (p.x + sway) + 'px,' + p.y + 'px) rotate(' + (i * (opts.isDay ? 54 : 20) + n * 40) + 'deg)',
            opacity: i === 0 || i === 10 ? 0 : 1
          });
        }
        play(rider, frames, { duration: duration, delay: n * 45, fill: 'both' });
      }

      var burst = shape('circle', { cx: to.x, cy: to.y, r: 14, 'class': 'blab-energy-burst' }, layer);
      burst.style.stroke = opts.color;
      burst.style.transformOrigin = to.x + 'px ' + to.y + 'px';
      play(burst, [
        { transform: 'scale(.2)', opacity: 1 },
        { transform: 'scale(2.4)', opacity: 0 }
      ], { duration: 380, delay: duration * 0.9, fill: 'both' });
    }

    function clear() {
      while (layer.firstChild) layer.removeChild(layer.firstChild);
    }

    return { fire: fire, clear: clear };
  }

  if (globalScope) {
    globalScope.BoundaryLab = globalScope.BoundaryLab || {};
    globalScope.BoundaryLab.work = { create: create, createEnergy: createEnergy };
  }
})(typeof window !== 'undefined' ? window : null);
