(function (globalScope) {
  'use strict';

  function parseColor(str, fallback) {
    if (!str) return fallback;
    var s = str.trim();
    if (s.charAt(0) === '#') {
      var hex = s.slice(1);
      if (hex.length === 3) {
        hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
      }
      if (hex.length === 6) {
        return [
          parseInt(hex.slice(0, 2), 16),
          parseInt(hex.slice(2, 4), 16),
          parseInt(hex.slice(4, 6), 16)
        ];
      }
    }
    var m = s.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (m) {
      return [parseInt(m[1], 10), parseInt(m[2], 10), parseInt(m[3], 10)];
    }
    return fallback;
  }

  function rgba(rgb, a) {
    return 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + a.toFixed(3) + ')';
  }

  function toPx(x, y, w, h) {
    return {
      x: ((x + 1) * 0.5) * w,
      y: ((1 - y) * 0.5) * h
    };
  }

  function createState(maxParticles) {
    return {
      particles: [],
      trails: [],
      sprouts: [],
      links: [],
      comet: null,
      gust: null,
      ghostUntil: 0,
      maxParticles: maxParticles || 60
    };
  }

  function pushParticle(fxState, p) {
    var cap = fxState.maxParticles || 60;
    if (fxState.particles.length >= cap) {
      fxState.particles.shift();
    }
    fxState.particles.push(p);
  }

  function drawFourPointStar(ctx, x, y, outerR, innerR) {
    ctx.beginPath();
    for (var i = 0; i < 8; i++) {
      var r = i % 2 === 0 ? outerR : innerR;
      var angle = (i * Math.PI) / 4 - Math.PI / 2;
      var sx = x + Math.cos(angle) * r;
      var sy = y + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
  }

  function drawBlossom(ctx, x, y, petalCount, radius, rotation, fillColor, strokeColor) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.fillStyle = fillColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 0.9;
    for (var i = 0; i < petalCount; i++) {
      var a = (i * Math.PI * 2) / petalCount;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(0, -radius * 0.56, radius * 0.36, radius * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.24, 0, Math.PI * 2);
    ctx.fillStyle = '#fff9e6';
    ctx.fill();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 0.7;
    ctx.stroke();
    ctx.restore();
  }

  // Each star and blossom is painted once per colour, then stamped, so a frame stays cheap
  var SPRITE = 26;
  var sprites = {};

  function getSprite(key, paint) {
    if (!sprites[key]) {
      var canvas = document.createElement('canvas');
      canvas.width = SPRITE * 2;
      canvas.height = SPRITE * 2;
      var g = canvas.getContext('2d');
      g.setTransform(2, 0, 0, 2, SPRITE, SPRITE);
      paint(g);
      sprites[key] = canvas;
    }
    return sprites[key];
  }

  function paintStar(g, label, rgb) {
    var haloR = label === 1 ? 11 : 10;
    var grad = g.createRadialGradient(0, 0, 0, 0, 0, haloR);
    grad.addColorStop(0, rgba(rgb, 0.55));
    grad.addColorStop(0.5, rgba(rgb, 0.16));
    grad.addColorStop(1, rgba(rgb, 0));
    g.fillStyle = grad;
    g.beginPath();
    g.arc(0, 0, haloR, 0, Math.PI * 2);
    g.fill();

    if (label === 1) {
      drawFourPointStar(g, 0, 0, 6.2, 2.2);
      g.fillStyle = rgba(rgb, 0.96);
      g.fill();
      g.beginPath();
      g.arc(0, 0, 1.8, 0, Math.PI * 2);
      g.fillStyle = '#fffdf4';
      g.fill();
    } else {
      g.beginPath();
      g.arc(0, 0, 4.3, 0, Math.PI * 2);
      g.fillStyle = rgba(rgb, 0.95);
      g.fill();
      g.lineWidth = 1;
      g.strokeStyle = 'rgba(248, 244, 236, 0.55)';
      g.stroke();
      g.beginPath();
      g.arc(0, 0, 1.6, 0, Math.PI * 2);
      g.fillStyle = '#f4f8ff';
      g.fill();
    }
  }

  var lensCopy = null;

  // A round magnifying glass over everything already painted: field, boundary and points
  function drawLens(ctx, px, py, w, h, radius, field) {
    var zoom = 1.55;
    var span = radius * 2 / zoom;
    var copyPx = Math.ceil(span * 2);
    if (!lensCopy) lensCopy = document.createElement('canvas');
    if (lensCopy.width !== copyPx) {
      lensCopy.width = copyPx;
      lensCopy.height = copyPx;
    }
    var g = lensCopy.getContext('2d');
    g.clearRect(0, 0, copyPx, copyPx);
    var layers = [field, ctx.canvas];
    for (var i = 0; i < layers.length; i++) {
      var sx = layers[i].width / w;
      var sy = layers[i].height / h;
      g.drawImage(layers[i], (px - span / 2) * sx, (py - span / 2) * sy, span * sx, span * sy, 0, 0, copyPx, copyPx);
    }
    ctx.save();
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(lensCopy, px - radius, py - radius, radius * 2, radius * 2);
    var sheen = ctx.createRadialGradient(px - 8, py - 8, 2, px, py, radius);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.18)');
    sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(px - radius, py - radius, radius * 2, radius * 2);
    ctx.restore();
  }

  function drawProbeBadge(ctx, px, py, prob, w, h, palette, isDay, aboveFinger) {
    var pct = Math.round(prob * 100);
    var text = 'P(A) ' + pct + '%';
    ctx.save();
    ctx.font = '600 11px Cinzel, Georgia, serif';
    var metrics = ctx.measureText(text);
    var padX = 8;
    var boxW = Math.ceil(metrics.width + padX * 2);
    var boxH = 22;
    var bx = px - boxW / 2;
    var by = aboveFinger ? py - 84 : py - 68;
    if (by < 8) {
      by = py + 50;
    }
    if (bx < 8) bx = 8;
    if (bx + boxW > w - 8) bx = w - boxW - 8;

    ctx.fillStyle = isDay ? 'rgba(255, 255, 255, 0.94)' : 'rgba(10, 8, 32, 0.92)';
    ctx.strokeStyle = palette.lineStr;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(bx, by, boxW, boxH, 11) : ctx.rect(bx, by, boxW, boxH);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = palette.textStr;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, bx + boxW / 2, by + boxH / 2 + 0.5);
    ctx.restore();
  }

  function extractContourSegments(grid, size) {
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
        var c0 = v0 >= 0.5 ? 1 : 0;
        var c1 = v1 >= 0.5 ? 2 : 0;
        var c2 = v2 >= 0.5 ? 4 : 0;
        var c3 = v3 >= 0.5 ? 8 : 0;
        var code = c0 | c1 | c2 | c3;
        if (code === 0 || code === 15) continue;

        var x0 = gx * step;
        var y0 = gy * step;
        var pts = [];

        if (c0 !== (c1 >> 1)) {
          var tTop = (0.5 - v0) / (v1 - v0 || 1e-6);
          pts.push([x0 + tTop * step, y0]);
        }
        if ((c1 >> 1) !== (c2 >> 2)) {
          var tRight = (0.5 - v1) / (v2 - v1 || 1e-6);
          pts.push([x0 + step, y0 + tRight * step]);
        }
        if ((c2 >> 2) !== (c3 >> 3)) {
          var tBot = (0.5 - v3) / (v2 - v3 || 1e-6);
          pts.push([x0 + tBot * step, y0 + step]);
        }
        if ((c3 >> 3) !== c0) {
          var tLeft = (0.5 - v0) / (v3 - v0 || 1e-6);
          pts.push([x0, y0 + tLeft * step]);
        }

        if (pts.length >= 2) {
          segs.push(pts[0][0], pts[0][1], pts[1][0], pts[1][1]);
        }
        if (pts.length === 4) {
          segs.push(pts[2][0], pts[2][1], pts[3][0], pts[3][1]);
        }
      }
    }
    return segs;
  }

  function drawSegmentsPath(ctx, segs, w, h) {
    ctx.beginPath();
    for (var i = 0; i < segs.length; i += 4) {
      ctx.moveTo(segs[i] * w, segs[i + 1] * h);
      ctx.lineTo(segs[i + 2] * w, segs[i + 3] * h);
    }
    ctx.stroke();
  }

  var nightPack = {
    name: 'night',
    toolLabel: 'Shooting star',
    toolHint: 'An outlier landed. Raise \u03bb and see who stops chasing it.',

    onAdd: function (fxState, panelIdx, x, y, label, palette, opts) {
      if (opts && opts.reducedMotion) return;
      var count = opts && opts.isPhone ? 5 : 9;
      for (var i = 0; i < count; i++) {
        var angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        var speed = 0.25 + Math.random() * 0.45;
        pushParticle(fxState, {
          kind: 'spark',
          panelIdx: panelIdx,
          x: x,
          y: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.35,
          size: 1.5 + Math.random() * 1.6,
          rgb: palette.accentRgb
        });
      }
    },

    onDraw: function (fxState, panelIdx, x, y, prevX, prevY, label, palette, opts) {
      if (opts && opts.reducedMotion) return;
      if (typeof prevX === 'number' && typeof prevY === 'number') {
        fxState.trails.push({
          panelIdx: panelIdx,
          x1: prevX,
          y1: prevY,
          x2: x,
          y2: y,
          age: 0,
          maxAge: 1.0
        });
        if (fxState.trails.length > 48) fxState.trails.shift();
      }
      pushParticle(fxState, {
        kind: 'spark',
        panelIdx: panelIdx,
        x: x,
        y: y,
        vx: (Math.random() - 0.5) * 0.16,
        vy: (Math.random() - 0.5) * 0.16,
        life: 0,
        maxLife: 0.45,
        size: 1.6,
        rgb: label === 1 ? palette.aRgb : palette.bRgb
      });
    },

    drawPoint: function (ctx, px, py, label, palette, time, opts) {
      var scale = (opts && opts.scale) || 1;
      var phase = (opts && opts.phase) || 0;
      var reduced = opts && opts.reducedMotion;
      var twinkle = reduced ? 1 : 0.86 + 0.18 * Math.sin(time * 0.0028 + phase);
      var rgb = label === 1 ? palette.aRgb : palette.bRgb;
      var sprite = getSprite('star' + label + rgb.join(), function (g) {
        paintStar(g, label, rgb);
      });
      var size = SPRITE * scale * twinkle;
      ctx.drawImage(sprite, px - size / 2, py - size / 2, size, size);
    },

    drawBoundary: function (ctx, segs, w, h, palette, time, opts) {
      if (!segs || segs.length === 0) return;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = rgba(palette.accentRgb, 0.24);
      ctx.lineWidth = 4.5;
      drawSegmentsPath(ctx, segs, w, h);

      ctx.strokeStyle = 'rgba(248, 244, 236, 0.88)';
      ctx.lineWidth = 1.4;
      drawSegmentsPath(ctx, segs, w, h);

      if (opts && opts.isNetwork && opts.training && !opts.reducedMotion) {
        var segCount = segs.length / 4;
        if (segCount > 0) {
          var sparkCount = Math.min(5, Math.max(2, Math.floor(segCount / 14)));
          for (var s = 0; s < sparkCount; s++) {
            var frac = ((time * 0.00035 + s / sparkCount) % 1);
            var idx = Math.floor(frac * segCount) * 4;
            var sx = (segs[idx] + segs[idx + 2]) * 0.5 * w;
            var sy = (segs[idx + 1] + segs[idx + 3]) * 0.5 * h;
            var g = ctx.createRadialGradient(sx, sy, 0, sx, sy, 8);
            g.addColorStop(0, '#fff7d6');
            g.addColorStop(0.45, rgba(palette.accentRgb, 0.75));
            g.addColorStop(1, rgba(palette.accentRgb, 0));
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(sx, sy, 8, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();
    },

    drawProbe: function (ctx, px, py, prob, w, h, palette, time, opts) {
      ctx.save();
      var lanternR = 44;
      var glow = ctx.createRadialGradient(px, py, 2, px, py, lanternR);
      glow.addColorStop(0, 'rgba(255, 245, 200, 0.26)');
      glow.addColorStop(0.55, rgba(palette.accentRgb, 0.12));
      glow.addColorStop(1, rgba(palette.accentRgb, 0));
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(px, py, lanternR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(240, 200, 74, 0.52)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(w, py);
      ctx.moveTo(px, 0);
      ctx.lineTo(px, h);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 248, 220, 0.85)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(px, py, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      if (opts && opts.paintReason) opts.paintReason();
      drawProbeBadge(ctx, px, py, prob, w, h, palette, false, opts && opts.aboveFinger);
    },

    runTool: function (fxState, callbacks, palette, opts) {
      if (opts && opts.reducedMotion) {
        callbacks.applyData();
        return;
      }
      var target = callbacks.previewTarget ? callbacks.previewTarget() : { x: 0, y: 0 };
      fxState.comet = {
        elapsed: 0,
        duration: 0.65,
        applied: false,
        targetX: target.x,
        targetY: target.y,
        onArrive: callbacks.applyData
      };
    },

    tick: function (fxState, dt, opts) {
      var active = false;
      var i;
      for (i = fxState.particles.length - 1; i >= 0; i--) {
        var p = fxState.particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          fxState.particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.25, dt);
        p.vy *= Math.pow(0.25, dt);
        active = true;
      }
      for (i = fxState.trails.length - 1; i >= 0; i--) {
        var tr = fxState.trails[i];
        tr.age += dt;
        if (tr.age >= tr.maxAge) {
          fxState.trails.splice(i, 1);
          continue;
        }
        active = true;
      }
      if (fxState.comet) {
        var c = fxState.comet;
        c.elapsed += dt;
        if (!c.applied && c.elapsed >= c.duration * 0.72) {
          c.applied = true;
          if (c.onArrive) c.onArrive();
        }
        if (c.elapsed >= c.duration) {
          fxState.comet = null;
        } else {
          active = true;
        }
      }
      return active;
    },

    drawOverlay: function (ctx, fxState, panelIdx, w, h, palette) {
      var i;
      for (i = 0; i < fxState.trails.length; i++) {
        var tr = fxState.trails[i];
        if (tr.panelIdx !== -1 && tr.panelIdx !== panelIdx) continue;
        var a = Math.max(0, 1 - tr.age / tr.maxAge) * 0.55;
        var p1 = toPx(tr.x1, tr.y1, w, h);
        var p2 = toPx(tr.x2, tr.y2, w, h);
        ctx.strokeStyle = rgba(palette.accentRgb, a);
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }

      for (i = 0; i < fxState.particles.length; i++) {
        var p = fxState.particles[i];
        if (p.panelIdx !== -1 && p.panelIdx !== panelIdx) continue;
        var alpha = Math.max(0, 1 - p.life / p.maxLife);
        var pos = toPx(p.x, p.y, w, h);
        ctx.fillStyle = rgba(p.rgb, alpha);
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, p.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
        ctx.fill();
      }

      if (fxState.comet) {
        var c = fxState.comet;
        var t = Math.min(1, c.elapsed / c.duration);
        var endPt = toPx(c.targetX, c.targetY, w, h);
        var startX = -24;
        var startY = Math.max(12, endPt.y - 90);
        var curX = startX + (endPt.x - startX) * Math.min(1, t / 0.72);
        var curY = startY + (endPt.y - startY) * Math.min(1, t / 0.72);
        var fade = t > 0.72 ? Math.max(0, 1 - (t - 0.72) / 0.28) : 1;
        var tailX = curX - (endPt.x - startX) * 0.22;
        var tailY = curY - (endPt.y - startY) * 0.22;
        var grad = ctx.createLinearGradient(tailX, tailY, curX, curY);
        grad.addColorStop(0, rgba(palette.accentRgb, 0));
        grad.addColorStop(1, rgba(palette.accentRgb, 0.9 * fade));
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(curX, curY);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 252, 232,' + fade.toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(curX, curY, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  var dayPack = {
    name: 'day',
    toolLabel: 'Breeze',
    toolHint: 'The data moved a little. Did the answer move a lot?',

    onAdd: function (fxState, panelIdx, x, y, label, palette, opts) {
      if (opts && opts.reducedMotion) return;
      var count = opts && opts.isPhone ? 4 : 7;
      var rgb = label === 1 ? palette.aRgb : palette.bRgb;
      for (var i = 0; i < count; i++) {
        pushParticle(fxState, {
          kind: 'petal',
          panelIdx: panelIdx,
          x: x + (Math.random() - 0.5) * 0.04,
          y: y + (Math.random() - 0.5) * 0.04,
          vx: (Math.random() - 0.5) * 0.22,
          vy: -0.14 - Math.random() * 0.18,
          angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 3.5,
          life: 0,
          maxLife: 0.75 + Math.random() * 0.45,
          size: 3.2 + Math.random() * 1.8,
          rgb: rgb
        });
      }
    },

    onDraw: function (fxState, panelIdx, x, y, prevX, prevY, label, palette, opts) {
      if (opts && opts.reducedMotion) return;
      var rgb = label === 1 ? palette.aRgb : palette.bRgb;
      pushParticle(fxState, {
        kind: 'petal',
        panelIdx: panelIdx,
        x: x,
        y: y,
        vx: (Math.random() - 0.5) * 0.14,
        vy: -0.12 - Math.random() * 0.1,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 2.5,
        life: 0,
        maxLife: 0.6,
        size: 2.8,
        rgb: rgb
      });
    },

    drawPoint: function (ctx, px, py, label, palette, time, opts) {
      var scale = (opts && opts.scale) || 1;
      var phase = (opts && opts.phase) || 0;
      var reduced = opts && opts.reducedMotion;
      var sway = reduced ? 0 : Math.sin(time * 0.0022 + phase);
      var rgb = label === 1 ? palette.aRgb : palette.bRgb;
      var sprite = getSprite('blossom' + label + rgb.join(), function (g) {
        drawBlossom(g, 0, 0, label === 1 ? 4 : 5, label === 1 ? 6.2 : 5.9, 0, rgba(rgb, 0.9), 'rgba(255, 255, 255, 0.85)');
      });
      var size = SPRITE * scale;
      ctx.save();
      ctx.translate(px + sway * 0.9, py);
      ctx.rotate(sway * 0.16 + phase * 0.3);
      ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
      ctx.restore();
    },

    drawBoundary: function (ctx, segs, w, h, palette, time, opts) {
      if (opts && opts.ghostSegments && opts.ghostSegments.length > 0 && opts.ghostAlpha > 0) {
        ctx.save();
        ctx.strokeStyle = rgba(palette.accentRgb, 0.48 * opts.ghostAlpha);
        ctx.lineWidth = 1.4;
        ctx.setLineDash([5, 5]);
        drawSegmentsPath(ctx, opts.ghostSegments, w, h);
        ctx.restore();
      }
      if (!segs || segs.length === 0) return;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = rgba(palette.accentRgb, 0.22);
      ctx.lineWidth = 4.2;
      drawSegmentsPath(ctx, segs, w, h);

      ctx.strokeStyle = 'rgba(18, 56, 70, 0.84)';
      ctx.lineWidth = 1.5;
      drawSegmentsPath(ctx, segs, w, h);

      if (opts && opts.isNetwork && opts.training && !opts.reducedMotion) {
        var segCount = segs.length / 4;
        if (segCount > 0) {
          var rippleCount = Math.min(4, Math.max(2, Math.floor(segCount / 16)));
          for (var r = 0; r < rippleCount; r++) {
            var frac = ((time * 0.0003 + r / rippleCount) % 1);
            var idx = Math.floor(frac * segCount) * 4;
            var rx = (segs[idx] + segs[idx + 2]) * 0.5 * w;
            var ry = (segs[idx + 1] + segs[idx + 3]) * 0.5 * h;
            var pulse = ((time * 0.0018 + r * 0.35) % 1);
            ctx.strokeStyle = rgba(palette.accentRgb, (1 - pulse) * 0.65);
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(rx, ry, 2.5 + pulse * 8.5, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    },

    drawProbe: function (ctx, px, py, prob, w, h, palette, time, opts) {
      var lensR = 30;
      ctx.save();
      ctx.strokeStyle = rgba(palette.accentRgb, 0.42);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(w, py);
      ctx.moveTo(px, 0);
      ctx.lineTo(px, h);
      ctx.stroke();

      if (opts && opts.fieldCanvas) {
        drawLens(ctx, px, py, w, h, lensR, opts.fieldCanvas);
      }

      ctx.strokeStyle = palette.accentStr;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(px, py, lensR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(px, py, lensR - 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      if (opts && opts.paintReason) opts.paintReason();
      drawProbeBadge(ctx, px, py, prob, w, h, palette, true, opts && opts.aboveFinger);
    },

    runTool: function (fxState, callbacks, palette, opts) {
      fxState.ghostUntil = performance.now() + 2000;
      if (callbacks.captureGhost) callbacks.captureGhost();
      if (callbacks.applyData) callbacks.applyData();
      if (opts && opts.reducedMotion) return;

      var count = opts && opts.isPhone ? 10 : 18;
      for (var i = 0; i < count; i++) {
        var useA = i % 2 === 0;
        pushParticle(fxState, {
          kind: 'petal',
          panelIdx: -1,
          x: -1.1 - Math.random() * 0.4,
          y: (Math.random() - 0.5) * 1.8,
          vx: 1.4 + Math.random() * 0.9,
          vy: -0.18 + Math.random() * 0.36,
          angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 4,
          life: 0,
          maxLife: 1.2 + Math.random() * 0.5,
          size: 3.4 + Math.random() * 2.0,
          rgb: useA ? palette.aRgb : palette.bRgb
        });
      }
    },

    tick: function (fxState, dt, opts) {
      var active = false;
      var i;
      for (i = fxState.particles.length - 1; i >= 0; i--) {
        var p = fxState.particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          fxState.particles.splice(i, 1);
          continue;
        }
        p.x += (p.vx + Math.sin(p.life * 6 + p.angle) * 0.06) * dt;
        p.y += p.vy * dt;
        p.angle += p.spin * dt;
        active = true;
      }
      if (fxState.ghostUntil > performance.now()) {
        active = true;
      }
      return active;
    },

    drawOverlay: function (ctx, fxState, panelIdx, w, h) {
      for (var i = 0; i < fxState.particles.length; i++) {
        var p = fxState.particles[i];
        if (p.panelIdx !== -1 && p.panelIdx !== panelIdx) continue;
        var alpha = Math.max(0, 1 - p.life / p.maxLife) * 0.85;
        var pos = toPx(p.x, p.y, w, h);
        ctx.save();
        ctx.translate(pos.x, pos.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = rgba(p.rgb, alpha);
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 0.55, p.size, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  };

  function getPack(theme) {
    return theme === 'day' ? dayPack : nightPack;
  }

  // A new point drops in as a flare at night and blooms open by day
  function getSproutScale(fxState, x, y, isDay) {
    for (var i = 0; i < fxState.sprouts.length; i++) {
      var s = fxState.sprouts[i];
      var dx = s.x - x;
      var dy = s.y - y;
      if (dx * dx + dy * dy < 1e-4) {
        var t = Math.min(1, s.age / s.maxAge);
        if (isDay) {
          var u = t - 1;
          return Math.max(0.05, 1 + 2.7 * u * u * u + 1.7 * u * u);
        }
        return 1 + 2.2 * (1 - t) * (1 - t);
      }
    }
    return 1;
  }

  function addSprout(fxState, x, y) {
    fxState.sprouts.push({ x: x, y: y, age: 0, maxAge: 0.6 });
    if (fxState.sprouts.length > 40) fxState.sprouts.shift();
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
    fxState.links.push({ x: x, y: y, label: label, targets: near.slice(0, 3), age: 0, maxAge: 1.5 });
    if (fxState.links.length > 6) fxState.links.shift();
  }

  function tickShared(fxState, dt) {
    var lists = [fxState.sprouts, fxState.links];
    for (var l = 0; l < lists.length; l++) {
      for (var i = lists[l].length - 1; i >= 0; i--) {
        lists[l][i].age += dt;
        if (lists[l][i].age >= lists[l][i].maxAge) lists[l].splice(i, 1);
      }
    }
  }

  // Night draws a constellation, day grows a curling vine with a leaf
  function drawLinks(ctx, fxState, w, h, palette, isDay) {
    for (var i = 0; i < fxState.links.length; i++) {
      var link = fxState.links[i];
      var t = link.age / link.maxAge;
      var grow = Math.min(1, t / 0.38);
      var alpha = t < 0.62 ? 0.9 : 0.9 * (1 - (t - 0.62) / 0.38);
      var rgb = link.label === 1 ? palette.aRgb : palette.bRgb;
      var from = toPx(link.x, link.y, w, h);
      for (var j = 0; j < link.targets.length; j++) {
        var to = toPx(link.targets[j].x, link.targets[j].y, w, h);
        var bend = isDay ? (j % 2 ? -0.32 : 0.32) : 0;
        var cx = (from.x + to.x) / 2 - (to.y - from.y) * bend;
        var cy = (from.y + to.y) / 2 + (to.x - from.x) * bend;
        var steps = 14;
        var tipX = from.x;
        var tipY = from.y;
        ctx.strokeStyle = rgba(rgb, alpha);
        ctx.lineWidth = isDay ? 1.6 : 1.1;
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        for (var s = 1; s <= steps; s++) {
          var u = (s / steps) * grow;
          var v = 1 - u;
          tipX = v * v * from.x + 2 * v * u * cx + u * u * to.x;
          tipY = v * v * from.y + 2 * v * u * cy + u * u * to.y;
          ctx.lineTo(tipX, tipY);
        }
        ctx.stroke();

        if (isDay && grow > 0.55) {
          var mx = 0.25 * from.x + 0.5 * cx + 0.25 * to.x;
          var my = 0.25 * from.y + 0.5 * cy + 0.25 * to.y;
          ctx.fillStyle = rgba(rgb, alpha * 0.8);
          ctx.beginPath();
          ctx.ellipse(mx, my - 3, 2, 4.5, Math.atan2(to.y - from.y, to.x - from.x), 0, Math.PI * 2);
          ctx.fill();
        }
        if (!isDay) {
          if (grow < 1) {
            ctx.fillStyle = 'rgba(255, 250, 225,' + alpha.toFixed(3) + ')';
            ctx.beginPath();
            ctx.arc(tipX, tipY, 2.4, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.strokeStyle = rgba(palette.accentRgb, alpha * 0.7);
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(to.x, to.y, 7 + (t - 0.38) * 9, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }
    }
  }

  // The edge of the ripple that carries a new answer across a panel
  function drawWave(ctx, cx, cy, radius, t, palette, isDay) {
    var fade = 1 - t;
    ctx.save();
    ctx.strokeStyle = rgba(palette.accentRgb, 0.75 * fade);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = rgba(palette.accentRgb, 0.3 * fade);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.78, 0, Math.PI * 2);
    ctx.stroke();

    for (var i = 0; i < 10; i++) {
      var a = (i / 10) * Math.PI * 2 + t * (isDay ? 2.4 : 0.6);
      var x = cx + Math.cos(a) * radius;
      var y = cy + Math.sin(a) * radius;
      ctx.fillStyle = rgba(i % 2 ? palette.aRgb : palette.bRgb, 0.95 * fade);
      if (isDay) {
        ctx.beginPath();
        ctx.ellipse(x, y, 2.4, 5, a + t * 7, 0, Math.PI * 2);
        ctx.fill();
      } else {
        drawFourPointStar(ctx, x, y, 5.5 * fade + 1, 1.3);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Shows how each model reaches its answer at the probed location
  function drawReason(ctx, kind, reason, px, py, w, h, palette, time, isDay) {
    if (!reason) return;
    ctx.save();
    ctx.lineCap = 'round';
    var i, strongest, share, rgb;

    if (kind === 'ridge') {
      var foot = toPx(reason.x, reason.y, w, h);
      ctx.strokeStyle = rgba(palette.accentRgb, 0.95);
      ctx.lineWidth = 1.8;
      ctx.setLineDash([2, 5]);
      ctx.lineDashOffset = -time * 0.02;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(foot.x, foot.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(foot.x, foot.y, 4.5, 0, Math.PI * 2);
      ctx.stroke();
    } else if (kind === 'kernel' && reason.length) {
      strongest = Math.abs(reason[0].vote) || 1;
      for (i = 0; i < reason.length; i++) {
        var voter = toPx(reason[i].x, reason[i].y, w, h);
        share = Math.abs(reason[i].vote) / strongest;
        rgb = reason[i].vote >= 0 ? palette.aRgb : palette.bRgb;
        ctx.strokeStyle = rgba(rgb, 0.3 + 0.65 * share);
        ctx.lineWidth = 0.7 + 1.8 * share;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(voter.x, voter.y);
        ctx.stroke();
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(voter.x, voter.y, 6 + 4 * share, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (kind === 'network') {
      strongest = 1e-6;
      for (i = 0; i < reason.length; i++) strongest = Math.max(strongest, Math.abs(reason[i]));
      var ring = isDay ? 41 : 32;
      for (i = 0; i < reason.length; i++) {
        var a = (i / reason.length) * Math.PI * 2 + time * 0.0005;
        var x = px + Math.cos(a) * ring;
        var y = py + Math.sin(a) * ring;
        share = Math.abs(reason[i]) / strongest;
        rgb = reason[i] >= 0 ? palette.aRgb : palette.bRgb;
        ctx.strokeStyle = rgba(rgb, 0.45 * share);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.fillStyle = rgba(rgb, 0.3 + 0.7 * share);
        ctx.beginPath();
        ctx.arc(x, y, 1.6 + 3.4 * share, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Sparks or petals lift off the boundary the moment the network gets the shape
  function celebrate(fxState, segs, panelIdx, palette, isDay) {
    var count = Math.min(fxState.maxParticles, segs.length / 4);
    var stride = Math.max(1, Math.floor(segs.length / 4 / count));
    for (var i = 0; i < count; i++) {
      var k = i * stride * 4;
      pushParticle(fxState, {
        kind: isDay ? 'petal' : 'spark',
        panelIdx: panelIdx,
        x: (segs[k] + segs[k + 2]) - 1,
        y: 1 - (segs[k + 1] + segs[k + 3]),
        vx: (Math.random() - 0.5) * 0.3,
        vy: 0.12 + Math.random() * 0.3,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 4,
        life: 0,
        maxLife: 0.9 + Math.random() * 0.6,
        size: isDay ? 3.6 : 2.4,
        rgb: i % 3 === 0 ? palette.aRgb : palette.accentRgb
      });
    }
  }

  if (globalScope) {
    globalScope.BoundaryLab = globalScope.BoundaryLab || {};
    globalScope.BoundaryLab.fx = {
      parseColor: parseColor,
      createState: createState,
      extractContourSegments: extractContourSegments,
      getPack: getPack,
      getSproutScale: getSproutScale,
      addSprout: addSprout,
      addLinks: addLinks,
      tickShared: tickShared,
      drawLinks: drawLinks,
      drawWave: drawWave,
      drawReason: drawReason,
      celebrate: celebrate,
      packs: {
        night: nightPack,
        day: dayPack
      }
    };
  }
})(typeof window !== 'undefined' ? window : null);
