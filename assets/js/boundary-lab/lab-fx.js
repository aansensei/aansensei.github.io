(function (globalScope) {
  'use strict';

  // Everything painted on the maps: territories, borders, points and survey marks
  var FONT = '"STIX Two Text", Georgia, serif';

  function parseColor(str) {
    var hex = str.trim().slice(1);
    return [0, 2, 4].map(function (i) {
      return parseInt(hex.slice(i, i + 2), 16);
    });
  }

  function rgba(rgb, a) {
    return 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + a.toFixed(3) + ')';
  }

  function toPx(x, y, w, h) {
    return { x: ((x + 1) * 0.5) * w, y: ((1 - y) * 0.5) * h };
  }

  function ease(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function createState() {
    return { rings: [], links: [], pin: null, ghostUntil: 0 };
  }

  // Line pieces where the grid crosses one level, one half unless another is given
  function extractContourSegments(grid, size, at) {
    var level = at || 0.5;
    var segs = [];
    var step = 1 / (size - 1);
    for (var gy = 0; gy < size - 1; gy++) {
      var row0 = gy * size;
      var row1 = (gy + 1) * size;
      for (var gx = 0; gx < size - 1; gx++) {
        var v0 = grid[row0 + gx];
        var v1 = grid[row0 + gx + 1];
        var v2 = grid[row1 + gx + 1];
        var v3 = grid[row1 + gx];
        var c0 = v0 >= level;
        var c1 = v1 >= level;
        var c2 = v2 >= level;
        var c3 = v3 >= level;
        if (c0 === c1 && c1 === c2 && c2 === c3) continue;

        var x0 = gx * step;
        var y0 = gy * step;
        var pts = [];
        if (c0 !== c1) pts.push(x0 + ((level - v0) / (v1 - v0)) * step, y0);
        if (c1 !== c2) pts.push(x0 + step, y0 + ((level - v1) / (v2 - v1)) * step);
        if (c2 !== c3) pts.push(x0 + ((level - v3) / (v2 - v3)) * step, y0 + step);
        if (c3 !== c0) pts.push(x0, y0 + ((level - v0) / (v3 - v0)) * step);
        for (var i = 0; i + 3 < pts.length; i += 4) {
          segs.push(pts[i], pts[i + 1], pts[i + 2], pts[i + 3]);
        }
      }
    }
    return segs;
  }

  // Joins the loose pieces into long lines, so a border can be drawn from one end to the other
  function chain(segs) {
    var count = segs.length / 4;
    var ends = {};
    var used = new Uint8Array(count);
    var lines = [];

    function key(x, y) {
      return Math.round(x * 1e5) + ',' + Math.round(y * 1e5);
    }

    for (var i = 0; i < count; i++) {
      for (var e = 0; e < 4; e += 2) {
        var k = key(segs[i * 4 + e], segs[i * 4 + e + 1]);
        (ends[k] = ends[k] || []).push(i);
      }
    }

    function follow(line) {
      for (;;) {
        var x = line[line.length - 2];
        var y = line[line.length - 1];
        var here = key(x, y);
        var next = -1;
        var near = ends[here];
        for (var n = 0; n < near.length; n++) if (!used[near[n]]) next = near[n];
        if (next < 0) return;
        used[next] = 1;
        var from = next * 4;
        var flip = key(segs[from], segs[from + 1]) !== here;
        line.push(segs[from + (flip ? 0 : 2)], segs[from + (flip ? 1 : 3)]);
      }
    }

    for (var s = 0; s < count; s++) {
      if (used[s]) continue;
      used[s] = 1;
      var back = [segs[s * 4 + 2], segs[s * 4 + 3], segs[s * 4], segs[s * 4 + 1]];
      follow(back);
      var line = [];
      for (var b = back.length - 2; b >= 0; b -= 2) line.push(back[b], back[b + 1]);
      follow(line);
      var length = 0;
      for (var p = 2; p < line.length; p += 2) {
        length += Math.hypot(line[p] - line[p - 2], line[p + 1] - line[p - 1]);
      }
      lines.push({ pts: line, length: length });
    }
    return lines;
  }

  function traceLine(ctx, line, w, h) {
    ctx.beginPath();
    ctx.moveTo(line.pts[0] * w, line.pts[1] * h);
    for (var i = 2; i < line.pts.length; i += 2) ctx.lineTo(line.pts[i] * w, line.pts[i + 1] * h);
  }

  function strokeSegments(ctx, segs, w, h) {
    ctx.beginPath();
    for (var i = 0; i < segs.length; i += 4) {
      ctx.moveTo(segs[i] * w, segs[i + 1] * h);
      ctx.lineTo(segs[i + 2] * w, segs[i + 3] * h);
    }
    ctx.stroke();
  }

  // Thin lines on both sides of the border, one for each step of confidence
  function drawContours(ctx, contours, w, h, palette) {
    ctx.save();
    ctx.lineWidth = 1;
    for (var i = 0; i < contours.length; i++) {
      ctx.strokeStyle = rgba(contours[i].side ? palette.aRgb : palette.bRgb, contours[i].weight);
      strokeSegments(ctx, contours[i].segs, w, h);
    }
    ctx.restore();
  }

  // The border itself. Progress below one draws only the first part of its length
  function drawBorder(ctx, lines, w, h, palette, progress) {
    ctx.save();
    ctx.lineJoin = 'round';
    for (var pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass ? palette.ink : 'rgba(255,255,255,.9)';
      ctx.lineWidth = pass ? 2 : 5;
      for (var i = 0; i < lines.length; i++) {
        var length = lines[i].length * w;
        if (progress < 1) ctx.setLineDash([length * progress, length + 10]);
        traceLine(ctx, lines[i], w, h);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // A light section that runs along the border
  function drawRunner(ctx, lines, w, h, palette, at) {
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    for (var i = 0; i < lines.length; i++) {
      var length = lines[i].length * w;
      var part = Math.min(46, length * 0.3);
      ctx.setLineDash([part, length]);
      ctx.lineDashOffset = part - at * (length + part);
      traceLine(ctx, lines[i], w, h);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Where the border stood a moment ago
  function drawEchoes(ctx, echoes, w, h, palette, now, life) {
    ctx.save();
    ctx.lineWidth = 1;
    for (var i = 0; i < echoes.length; i++) {
      var left = 1 - (now - echoes[i].born) / life;
      if (left <= 0) continue;
      ctx.strokeStyle = rgba(palette.inkRgb, 0.5 * left * left);
      strokeSegments(ctx, echoes[i].segs, w, h);
    }
    ctx.restore();
  }

  function drawGhost(ctx, segs, w, h, palette, alpha) {
    ctx.save();
    ctx.strokeStyle = rgba(palette.inkRgb, 0.6 * alpha);
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 4]);
    strokeSegments(ctx, segs, w, h);
    ctx.restore();
  }

  // Class A is a diamond and class B a circle, so the two differ without their colours
  function drawPoint(ctx, px, py, label, palette, scale) {
    var r = (label === 1 ? 5.4 : 4.3) * scale;
    ctx.beginPath();
    if (label === 1) {
      ctx.moveTo(px, py - r);
      ctx.lineTo(px + r, py);
      ctx.lineTo(px, py + r);
      ctx.lineTo(px - r, py);
      ctx.closePath();
    } else {
      ctx.arc(px, py, r, 0, Math.PI * 2);
    }
    ctx.fillStyle = label === 1 ? palette.a : palette.b;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  // A ring around a point the model gets wrong; it closes in and vanishes once the point is right
  function drawMiss(ctx, px, py, amount, scale, palette) {
    ctx.strokeStyle = rgba(palette.inkRgb, 0.62 * amount);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(px, py, (5.5 + 3 * amount) * scale, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Coordinates along the lower and left edge
  function drawAxes(ctx, w, h, palette) {
    ctx.save();
    ctx.font = '11.5px ' + FONT;
    ctx.strokeStyle = 'rgba(255,255,255,.85)';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    // One small mark every quarter unit, on all four sides
    ctx.fillStyle = rgba(palette.inkRgb, 0.55);
    for (var i = 1; i < 8; i++) {
      var long = i % 2 ? 4 : 7;
      var x = Math.round((i / 8) * w);
      var y = Math.round((i / 8) * h);
      ctx.fillRect(x, 0, 1, long);
      ctx.fillRect(x, h - long, 1, long);
      ctx.fillRect(0, y, long, 1);
      ctx.fillRect(w - long, y, long, 1);
    }
    ctx.fillStyle = palette.ink;
    [-0.5, 0, 0.5].forEach(function (v) {
      var name = v === 0 ? '0' : (v < 0 ? '\u2212' : '') + Math.abs(v).toFixed(1);
      var at = toPx(v, v, w, h);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.strokeText(name, at.x, h - 12);
      ctx.fillText(name, at.x, h - 12);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.strokeText(name, 12, at.y);
      ctx.fillText(name, 12, at.y);
    });
    ctx.restore();
  }

  function addRing(fxState, x, y, label) {
    fxState.rings.push({ x: x, y: y, label: label, age: 0, maxAge: 0.55 });
    if (fxState.rings.length > 40) fxState.rings.shift();
  }

  // Ties a new point to its three nearest neighbours of the same class
  function addLinks(fxState, x, y, points, label) {
    var near = [];
    for (var i = 0; i < points.length; i++) {
      var p = points[i];
      var d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
      if (p.label === label && d > 1e-6) near.push({ x: p.x, y: p.y, d: d });
    }
    near.sort(function (a, b) {
      return a.d - b.d;
    });
    fxState.links.push({ x: x, y: y, label: label, targets: near.slice(0, 3), age: 0, maxAge: 1.1 });
    if (fxState.links.length > 6) fxState.links.shift();
  }

  function dropPin(fxState, target, onLand) {
    fxState.pin = { x: target.x, y: target.y, label: target.label, age: 0, maxAge: 0.5, onLand: onLand };
  }

  function tick(fxState, dt) {
    [fxState.rings, fxState.links].forEach(function (list) {
      for (var i = list.length - 1; i >= 0; i--) {
        list[i].age += dt;
        if (list[i].age >= list[i].maxAge) list.splice(i, 1);
      }
    });
    if (fxState.pin) {
      fxState.pin.age += dt;
      if (fxState.pin.age >= fxState.pin.maxAge) {
        var land = fxState.pin.onLand;
        fxState.pin = null;
        land();
      }
    }
  }

  function drawMarks(ctx, fxState, w, h, palette) {
    var i, at;
    ctx.save();
    for (i = 0; i < fxState.links.length; i++) {
      var link = fxState.links[i];
      var t = link.age / link.maxAge;
      var grow = ease(Math.min(1, t / 0.4));
      var rgb = link.label === 1 ? palette.aRgb : palette.bRgb;
      at = toPx(link.x, link.y, w, h);
      ctx.strokeStyle = rgba(rgb, t < 0.6 ? 0.8 : 2 * (1 - t));
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (var j = 0; j < link.targets.length; j++) {
        var to = toPx(link.targets[j].x, link.targets[j].y, w, h);
        ctx.moveTo(at.x, at.y);
        ctx.lineTo(at.x + (to.x - at.x) * grow, at.y + (to.y - at.y) * grow);
      }
      ctx.stroke();
    }
    for (i = 0; i < fxState.rings.length; i++) {
      var ring = fxState.rings[i];
      var u = ring.age / ring.maxAge;
      at = toPx(ring.x, ring.y, w, h);
      ctx.strokeStyle = rgba(ring.label === 1 ? palette.aRgb : palette.bRgb, 1 - u);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(at.x, at.y, 5 + 17 * ease(u), 0, Math.PI * 2);
      ctx.stroke();
    }
    // An outlier is sighted first: hairlines cross and a circle closes in on its place
    if (fxState.pin) {
      var v = ease(fxState.pin.age / fxState.pin.maxAge);
      at = toPx(fxState.pin.x, fxState.pin.y, w, h);
      ctx.strokeStyle = rgba(palette.inkRgb, 0.35 + 0.5 * v);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, at.y);
      ctx.lineTo(w, at.y);
      ctx.moveTo(at.x, 0);
      ctx.lineTo(at.x, h);
      ctx.stroke();
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(at.x, at.y, 7 + (1 - v) * w * 0.4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawWave(ctx, cx, cy, radius, t, palette) {
    ctx.save();
    ctx.strokeStyle = rgba(palette.inkRgb, 0.45 * (1 - t));
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // The place whose numbers are written out below the maps
  function drawReading(ctx, px, py, palette) {
    ctx.save();
    ctx.strokeStyle = palette.ink;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
      ctx.moveTo(px + d[0] * 5, py + d[1] * 5);
      ctx.lineTo(px + d[0] * 11, py + d[1] * 11);
    });
    ctx.stroke();
    ctx.restore();
  }

  // Shows how each model reaches its answer at the probed place
  function drawReason(ctx, kind, reason, px, py, w, h, palette) {
    ctx.save();
    var i, strongest, share, rgb;
    if (kind === 'ridge' && reason) {
      var foot = toPx(reason.x, reason.y, w, h);
      ctx.strokeStyle = palette.ink;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([2, 4]);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(foot.x, foot.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = palette.ink;
      ctx.beginPath();
      ctx.arc(foot.x, foot.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'kernel' && reason.length) {
      strongest = Math.abs(reason[0].vote) || 1;
      for (i = 0; i < reason.length; i++) {
        var voter = toPx(reason[i].x, reason[i].y, w, h);
        share = Math.abs(reason[i].vote) / strongest;
        rgb = reason[i].vote >= 0 ? palette.aRgb : palette.bRgb;
        ctx.strokeStyle = rgba(rgb, 0.35 + 0.6 * share);
        ctx.lineWidth = 0.8 + 2 * share;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(voter.x, voter.y);
        ctx.stroke();
      }
    } else if (kind === 'network') {
      strongest = 1e-6;
      for (i = 0; i < reason.length; i++) strongest = Math.max(strongest, Math.abs(reason[i]));
      for (i = 0; i < reason.length; i++) {
        var a = (i / reason.length) * Math.PI * 2 - Math.PI / 2;
        share = Math.abs(reason[i]) / strongest;
        rgb = reason[i] >= 0 ? palette.aRgb : palette.bRgb;
        ctx.strokeStyle = rgba(rgb, 0.95);
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(px + Math.cos(a) * 15, py + Math.sin(a) * 15);
        ctx.lineTo(px + Math.cos(a) * (17 + 17 * share), py + Math.sin(a) * (17 + 17 * share));
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawProbe(ctx, kind, reason, px, py, prob, w, h, palette, aboveFinger) {
    ctx.save();
    ctx.strokeStyle = rgba(palette.inkRgb, 0.4);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(w, py);
    ctx.moveTo(px, 0);
    ctx.lineTo(px, h);
    ctx.stroke();
    ctx.restore();
    if (reason) drawReason(ctx, kind, reason, px, py, w, h, palette);

    var text = Math.round(prob * 100) + '% A';
    ctx.save();
    ctx.font = '600 14px ' + FONT;
    var boxW = Math.ceil(ctx.measureText(text).width) + 14;
    var boxH = 24;
    var by = py - (aboveFinger ? 84 : 66);
    if (by < 4) by = py + 42;
    var bx = Math.min(w - boxW - 4, Math.max(4, px - boxW / 2));
    ctx.fillStyle = palette.ink;
    ctx.fillRect(bx, by, boxW, boxH);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, bx + boxW / 2, by + boxH / 2 + 1);
    ctx.restore();
  }

  globalScope.BoundaryLab = globalScope.BoundaryLab || {};
  globalScope.BoundaryLab.fx = {
    parseColor: parseColor,
    rgba: rgba,
    ease: ease,
    createState: createState,
    extractContourSegments: extractContourSegments,
    chain: chain,
    strokeSegments: strokeSegments,
    drawContours: drawContours,
    drawBorder: drawBorder,
    drawRunner: drawRunner,
    drawEchoes: drawEchoes,
    drawGhost: drawGhost,
    drawPoint: drawPoint,
    drawMiss: drawMiss,
    drawAxes: drawAxes,
    addRing: addRing,
    addLinks: addLinks,
    dropPin: dropPin,
    tick: tick,
    drawMarks: drawMarks,
    drawWave: drawWave,
    drawReading: drawReading,
    drawProbe: drawProbe
  };
})(window);
