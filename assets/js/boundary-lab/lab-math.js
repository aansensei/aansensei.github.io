(function (globalScope) {
  'use strict';

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function createRng(seed) {
    var state = (seed >>> 0) || 1;
    var spare = null;

    function random() {
      state = (state + 0x6d2b79f5) >>> 0;
      var t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    function normal() {
      if (spare !== null) {
        var val = spare;
        spare = null;
        return val;
      }
      var u = 0;
      var v = 0;
      while (u <= 1e-12) u = random();
      while (v <= 1e-12) v = random();
      var mag = Math.sqrt(-2 * Math.log(u));
      var theta = 2 * Math.PI * v;
      spare = mag * Math.sin(theta);
      return mag * Math.cos(theta);
    }

    return { random: random, normal: normal };
  }

  function makeDataset(kind, rng, n) {
    var count = typeof n === 'number' ? n : 90;
    var gen = rng || createRng(1);
    var points = [];
    var i;
    var half = Math.floor(count / 2);

    if (kind === 'circle') {
      for (i = 0; i < count; i++) {
        var inner = i < half;
        var r = inner ? gen.random() * 0.42 : 0.62 + gen.random() * 0.3;
        var a = gen.random() * 2 * Math.PI;
        points.push({
          x: r * Math.cos(a),
          y: r * Math.sin(a),
          label: inner ? 1 : 0
        });
      }
      return points;
    }

    if (kind === 'xor') {
      for (i = 0; i < count; i++) {
        var x = gen.random() * 1.6 - 0.8;
        var y = gen.random() * 1.6 - 0.8;
        if (Math.abs(x) < 0.1 || Math.abs(y) < 0.1) continue;
        points.push({
          x: x,
          y: y,
          label: x * y > 0 ? 1 : 0
        });
      }
      return points;
    }

    for (var c = 0; c < 2; c++) {
      for (i = 0; i < half; i++) {
        var sr = (i / half) * 0.85;
        var t = 1.75 * (i / half) * 2 * Math.PI + (c ? Math.PI : 0);
        points.push({
          x: sr * Math.sin(t) + (gen.random() - 0.5) * 0.08,
          y: sr * Math.cos(t) + (gen.random() - 0.5) * 0.08,
          label: c
        });
      }
    }
    return points;
  }

  function makeOutlier(points, rng) {
    var gen = rng || createRng(Date.now() & 0xfffffff);
    if (!points || points.length === 0) {
      return {
        x: (gen.random() - 0.5) * 1.1,
        y: (gen.random() - 0.5) * 1.1,
        label: 1
      };
    }
    var idx = Math.floor(gen.random() * points.length);
    var anchor = points[idx];
    var ox = clamp(anchor.x + gen.normal() * 0.07, -0.88, 0.88);
    var oy = clamp(anchor.y + gen.normal() * 0.07, -0.88, 0.88);
    return {
      x: ox,
      y: oy,
      label: anchor.label === 1 ? 0 : 1
    };
  }

  function jitterPoints(points, rng, sigma) {
    var gen = rng || createRng(Date.now() & 0xfffffff);
    var sd = typeof sigma === 'number' ? sigma : 0.05;
    var out = new Array(points.length);
    for (var i = 0; i < points.length; i++) {
      var p = points[i];
      out[i] = {
        x: clamp(p.x + gen.normal() * sd, -1, 1),
        y: clamp(p.y + gen.normal() * sd, -1, 1),
        label: p.label
      };
    }
    return out;
  }

  function solveLinear(A, b, n) {
    var M = new Float64Array(A);
    var rhs = new Float64Array(b);
    var i, j, k;

    for (k = 0; k < n; k++) {
      var maxRow = k;
      var maxVal = Math.abs(M[k * n + k]);
      for (i = k + 1; i < n; i++) {
        var v = Math.abs(M[i * n + k]);
        if (v > maxVal) {
          maxVal = v;
          maxRow = i;
        }
      }

      if (maxRow !== k) {
        for (j = k; j < n; j++) {
          var tmp = M[k * n + j];
          M[k * n + j] = M[maxRow * n + j];
          M[maxRow * n + j] = tmp;
        }
        var btmp = rhs[k];
        rhs[k] = rhs[maxRow];
        rhs[maxRow] = btmp;
      }

      var pivot = M[k * n + k];
      if (Math.abs(pivot) < 1e-12) {
        pivot = pivot >= 0 ? 1e-12 : -1e-12;
      }

      for (i = k + 1; i < n; i++) {
        var factor = M[i * n + k] / pivot;
        if (factor === 0) continue;
        M[i * n + k] = 0;
        var rowI = i * n;
        var rowK = k * n;
        for (j = k + 1; j < n; j++) {
          M[rowI + j] -= factor * M[rowK + j];
        }
        rhs[i] -= factor * rhs[k];
      }
    }

    var x = new Float64Array(n);
    for (i = n - 1; i >= 0; i--) {
      var sum = rhs[i];
      var row = i * n;
      for (j = i + 1; j < n; j++) {
        sum -= M[row + j] * x[j];
      }
      var diag = M[row + i];
      x[i] = Math.abs(diag) < 1e-12 ? 0 : sum / diag;
    }
    return x;
  }

  function scoreToProb(s) {
    var z = clamp(3 * s, -20, 20);
    return 1 / (1 + Math.exp(-z));
  }

  function fitRidge(points, lam) {
    var n = points ? points.length : 0;
    if (n === 0) {
      return { w: new Float64Array(3), empty: true };
    }
    var reg = typeof lam === 'number' ? lam : 0.01;
    var A = new Float64Array(9);
    var b = new Float64Array(3);
    for (var i = 0; i < n; i++) {
      var p = points[i];
      var x = p.x;
      var y = p.y;
      var t = p.label === 1 ? 1 : -1;
      A[0] += x * x;
      A[1] += x * y;
      A[2] += x;
      A[4] += y * y;
      A[5] += y;
      A[8] += 1;
      b[0] += x * t;
      b[1] += y * t;
      b[2] += t;
    }
    A[3] = A[1];
    A[6] = A[2];
    A[7] = A[5];
    A[0] += reg;
    A[4] += reg;
    A[8] += reg;

    var w = solveLinear(A, b, 3);
    return { w: w, empty: false };
  }

  function ridgeScore(model, x, y) {
    if (!model || model.empty) return 0;
    var w = model.w;
    return w[0] * x + w[1] * y + w[2];
  }

  function predictRidge(model, x, y) {
    if (!model || model.empty) return 0.5;
    return scoreToProb(ridgeScore(model, x, y));
  }

  function fitKernel(points, lam, sigma) {
    var n = points ? points.length : 0;
    var s = typeof sigma === 'number' ? sigma : 0.2;
    var inv2s2 = 1 / (2 * s * s);
    if (n === 0) {
      return {
        xs: new Float64Array(0),
        ys: new Float64Array(0),
        alpha: new Float64Array(0),
        sigma: s,
        inv2s2: inv2s2,
        empty: true
      };
    }
    var reg = typeof lam === 'number' ? lam : 0.01;
    var xs = new Float64Array(n);
    var ys = new Float64Array(n);
    var t = new Float64Array(n);
    var i, j;
    for (i = 0; i < n; i++) {
      xs[i] = points[i].x;
      ys[i] = points[i].y;
      t[i] = points[i].label === 1 ? 1 : -1;
    }

    var K = new Float64Array(n * n);
    for (i = 0; i < n; i++) {
      K[i * n + i] = 1 + reg;
      var xi = xs[i];
      var yi = ys[i];
      for (j = i + 1; j < n; j++) {
        var dx = xi - xs[j];
        var dy = yi - ys[j];
        var kval = Math.exp(-(dx * dx + dy * dy) * inv2s2);
        K[i * n + j] = kval;
        K[j * n + i] = kval;
      }
    }

    var alpha = solveLinear(K, t, n);
    return {
      xs: xs,
      ys: ys,
      alpha: alpha,
      sigma: s,
      inv2s2: inv2s2,
      empty: false
    };
  }

  function kernelScore(model, x, y) {
    if (!model || model.empty) return 0;
    var xs = model.xs;
    var ys = model.ys;
    var alpha = model.alpha;
    var inv2s2 = model.inv2s2;
    var n = alpha.length;
    var sum = 0;
    for (var i = 0; i < n; i++) {
      var dx = x - xs[i];
      var dy = y - ys[i];
      sum += alpha[i] * Math.exp(-(dx * dx + dy * dy) * inv2s2);
    }
    return sum;
  }

  function predictKernel(model, x, y) {
    if (!model || model.empty) return 0.5;
    return scoreToProb(kernelScore(model, x, y));
  }

  // The closest spot on the ridge line, where its score is zero
  function ridgeFoot(model, x, y) {
    if (!model || model.empty) return null;
    var w = model.w;
    var norm = w[0] * w[0] + w[1] * w[1];
    if (norm < 1e-9) return null;
    var d = ridgeScore(model, x, y) / norm;
    return { x: x - w[0] * d, y: y - w[1] * d };
  }

  // The training points that weigh most in the kernel answer at one location
  function kernelVotes(model, x, y, limit) {
    if (!model || model.empty) return [];
    var votes = [];
    for (var i = 0; i < model.alpha.length; i++) {
      var dx = x - model.xs[i];
      var dy = y - model.ys[i];
      var k = Math.exp(-(dx * dx + dy * dy) * model.inv2s2);
      votes.push({ x: model.xs[i], y: model.ys[i], alpha: model.alpha[i], k: k, vote: model.alpha[i] * k });
    }
    votes.sort(function (a, b) {
      return Math.abs(b.vote) - Math.abs(a.vote);
    });
    return votes.slice(0, limit);
  }

  function NeuralNet(rng, opts) {
    var options = opts || {};
    this.lr = typeof options.lr === 'number' ? options.lr : 0.02;
    this.beta1 = 0.9;
    this.beta2 = 0.999;
    this.eps = 1e-8;
    this.lam = typeof options.lam === 'number' ? options.lam : 0.01;
    this.points = options.points || [];
    this.epoch = 0;
    this.loss = 0;

    this.sizes = [2, 16, 16, 1];
    this.W = [
      new Float64Array(2 * 16),
      new Float64Array(16 * 16),
      new Float64Array(16 * 1)
    ];
    this.B = [
      new Float64Array(16),
      new Float64Array(16),
      new Float64Array(1)
    ];

    this.gW = [
      new Float64Array(2 * 16),
      new Float64Array(16 * 16),
      new Float64Array(16 * 1)
    ];
    this.gB = [
      new Float64Array(16),
      new Float64Array(16),
      new Float64Array(1)
    ];

    this.mW = [
      new Float64Array(2 * 16),
      new Float64Array(16 * 16),
      new Float64Array(16 * 1)
    ];
    this.vW = [
      new Float64Array(2 * 16),
      new Float64Array(16 * 16),
      new Float64Array(16 * 1)
    ];
    this.mB = [
      new Float64Array(16),
      new Float64Array(16),
      new Float64Array(1)
    ];
    this.vB = [
      new Float64Array(16),
      new Float64Array(16),
      new Float64Array(1)
    ];

    this._a1 = new Float64Array(16);
    this._a2 = new Float64Array(16);
    this._d2 = new Float64Array(16);
    this._d1 = new Float64Array(16);

    this.reset(rng);
  }

  NeuralNet.prototype.reset = function (rng) {
    var gen = rng || createRng((Date.now() ^ (Math.random() * 0x7fffffff)) >>> 0);
    var i;

    for (i = 0; i < 32; i++) {
      this.W[0][i] = gen.normal() * 3;
    }
    for (i = 0; i < 16; i++) {
      this.B[0][i] = gen.random() * 4 - 2;
    }

    var s1 = Math.sqrt(2 / (16 + 16));
    for (i = 0; i < 256; i++) {
      this.W[1][i] = gen.normal() * s1;
    }
    this.B[1].fill(0);

    var s2 = Math.sqrt(2 / (16 + 1));
    for (i = 0; i < 16; i++) {
      this.W[2][i] = gen.normal() * s2;
    }
    this.B[2][0] = 0;

    for (var l = 0; l < 3; l++) {
      this.mW[l].fill(0);
      this.vW[l].fill(0);
      this.mB[l].fill(0);
      this.vB[l].fill(0);
    }

    this.epoch = 0;
    this.loss = this.computeLoss(this.points);
  };

  NeuralNet.prototype.setData = function (points) {
    this.points = points || [];
    this.loss = this.computeLoss(this.points);
  };

  NeuralNet.prototype.setLambda = function (lam) {
    this.lam = typeof lam === 'number' ? lam : 0.01;
  };

  NeuralNet.prototype.predict = function (x, y) {
    var W0 = this.W[0];
    var B0 = this.B[0];
    var W1 = this.W[1];
    var B1 = this.B[1];
    var W2 = this.W[2];
    var a1 = this._a1;
    var j, k, sum;

    for (j = 0; j < 16; j++) {
      a1[j] = Math.tanh(x * W0[j] + y * W0[16 + j] + B0[j]);
    }

    var outZ = this.B[2][0];
    for (k = 0; k < 16; k++) {
      sum = B1[k];
      for (j = 0; j < 16; j++) {
        sum += a1[j] * W1[j * 16 + k];
      }
      outZ += Math.tanh(sum) * W2[k];
    }

    var z = clamp(outZ, -20, 20);
    return 1 / (1 + Math.exp(-z));
  };

  // What each of the 16 last hidden neurons adds to the output at one location
  NeuralNet.prototype.voices = function (x, y) {
    var W0 = this.W[0];
    var W1 = this.W[1];
    var a1 = this._a1;
    var out = new Array(16);
    var j, k, sum;
    for (j = 0; j < 16; j++) {
      a1[j] = Math.tanh(x * W0[j] + y * W0[16 + j] + this.B[0][j]);
    }
    for (k = 0; k < 16; k++) {
      sum = this.B[1][k];
      for (j = 0; j < 16; j++) {
        sum += a1[j] * W1[j * 16 + k];
      }
      out[k] = Math.tanh(sum) * this.W[2][k];
    }
    return out;
  };

  NeuralNet.prototype.computeLoss = function (points) {
    var pts = points || this.points;
    var n = pts.length;
    if (n === 0) return 0;
    var total = 0;
    for (var i = 0; i < n; i++) {
      var p = pts[i];
      var out = this.predict(p.x, p.y);
      var c = clamp(out, 1e-7, 1 - 1e-7);
      total -= p.label === 1 ? Math.log(c) : Math.log(1 - c);
    }
    return total / n;
  };

  NeuralNet.prototype.step = function (steps, pointsOverride, lamOverride) {
    var count = typeof steps === 'number' ? steps : 1;
    var pts = pointsOverride || this.points;
    var n = pts.length;
    if (n === 0 || count <= 0) {
      this.loss = 0;
      return this.loss;
    }
    var lam = typeof lamOverride === 'number' ? lamOverride : this.lam;
    var decay = lam / 100;
    var invN = 1 / n;

    var W0 = this.W[0];
    var W1 = this.W[1];
    var W2 = this.W[2];
    var B0 = this.B[0];
    var B1 = this.B[1];
    var B2 = this.B[2];

    var gW0 = this.gW[0];
    var gW1 = this.gW[1];
    var gW2 = this.gW[2];
    var gB0 = this.gB[0];
    var gB1 = this.gB[1];
    var gB2 = this.gB[2];

    var a1 = this._a1;
    var a2 = this._a2;
    var d2 = this._d2;
    var d1 = this._d1;

    var b1 = this.beta1;
    var b2 = this.beta2;
    var oneMinusB1 = 1 - b1;
    var oneMinusB2 = 1 - b2;
    var lr = this.lr;
    var eps = this.eps;

    var s, i, j, k, l, idx;

    for (s = 0; s < count; s++) {
      gW0.fill(0);
      gW1.fill(0);
      gW2.fill(0);
      gB0.fill(0);
      gB1.fill(0);
      gB2[0] = 0;

      var lossSum = 0;

      for (i = 0; i < n; i++) {
        var pt = pts[i];
        var px = pt.x;
        var py = pt.y;
        var pyLabel = pt.label;

        for (j = 0; j < 16; j++) {
          a1[j] = Math.tanh(px * W0[j] + py * W0[16 + j] + B0[j]);
        }

        var z3 = B2[0];
        for (k = 0; k < 16; k++) {
          var sum = B1[k];
          for (j = 0; j < 16; j++) {
            sum += a1[j] * W1[j * 16 + k];
          }
          var h2 = Math.tanh(sum);
          a2[k] = h2;
          z3 += h2 * W2[k];
        }

        var out = 1 / (1 + Math.exp(-clamp(z3, -20, 20)));
        var clipped = clamp(out, 1e-7, 1 - 1e-7);
        lossSum -= pyLabel === 1 ? Math.log(clipped) : Math.log(1 - clipped);

        var d3 = (out - pyLabel) * invN;
        gB2[0] += d3;
        for (k = 0; k < 16; k++) {
          gW2[k] += a2[k] * d3;
          d2[k] = d3 * W2[k] * (1 - a2[k] * a2[k]);
          gB1[k] += d2[k];
        }

        for (j = 0; j < 16; j++) {
          var aj = a1[j];
          var rowOffset = j * 16;
          var back = 0;
          for (k = 0; k < 16; k++) {
            var dk = d2[k];
            gW1[rowOffset + k] += aj * dk;
            back += dk * W1[rowOffset + k];
          }
          var dj = back * (1 - aj * aj);
          d1[j] = dj;
          gB0[j] += dj;
          gW0[j] += px * dj;
          gW0[16 + j] += py * dj;
        }
      }

      if (decay > 0) {
        for (i = 0; i < 32; i++) gW0[i] += decay * W0[i];
        for (i = 0; i < 256; i++) gW1[i] += decay * W1[i];
        for (i = 0; i < 16; i++) gW2[i] += decay * W2[i];
      }

      this.epoch += 1;
      var t = this.epoch;
      var bc1 = 1 - Math.pow(b1, t);
      var bc2 = 1 - Math.pow(b2, t);
      var stepScale = lr / bc1;
      var invBc2 = 1 / bc2;

      for (l = 0; l < 3; l++) {
        var Wl = this.W[l];
        var gWl = this.gW[l];
        var mWl = this.mW[l];
        var vWl = this.vW[l];
        for (idx = 0; idx < Wl.length; idx++) {
          var g = gWl[idx];
          var m = b1 * mWl[idx] + oneMinusB1 * g;
          var v = b2 * vWl[idx] + oneMinusB2 * g * g;
          mWl[idx] = m;
          vWl[idx] = v;
          Wl[idx] -= (stepScale * m) / (Math.sqrt(v * invBc2) + eps);
        }

        var Bl = this.B[l];
        var gBl = this.gB[l];
        var mBl = this.mB[l];
        var vBl = this.vB[l];
        for (idx = 0; idx < Bl.length; idx++) {
          var gb = gBl[idx];
          var mb = b1 * mBl[idx] + oneMinusB1 * gb;
          var vb = b2 * vBl[idx] + oneMinusB2 * gb * gb;
          mBl[idx] = mb;
          vBl[idx] = vb;
          Bl[idx] -= (stepScale * mb) / (Math.sqrt(vb * invBc2) + eps);
        }
      }

      this.loss = lossSum * invN;
    }

    return this.loss;
  };

  function accuracy(points, predictFn) {
    if (!points || points.length === 0) return 0;
    var correct = 0;
    for (var i = 0; i < points.length; i++) {
      var p = points[i];
      var pred = predictFn(p.x, p.y) > 0.5 ? 1 : 0;
      if (pred === p.label) correct += 1;
    }
    return correct / points.length;
  }

  function sliderToLambda(t) {
    var clamped = clamp(t, 0, 1);
    return Math.pow(10, -4 + 5 * clamped);
  }

  function lambdaToSlider(lam) {
    var clamped = clamp(lam, 0.0001, 10);
    return (Math.log10(clamped) + 4) / 5;
  }

  function formatLambda(lam) {
    if (lam >= 1) return lam.toFixed(2);
    if (lam >= 0.01) return lam.toFixed(3);
    return lam.toFixed(4);
  }

  var api = {
    clamp: clamp,
    createRng: createRng,
    makeDataset: makeDataset,
    makeOutlier: makeOutlier,
    jitterPoints: jitterPoints,
    solveLinear: solveLinear,
    scoreToProb: scoreToProb,
    fitRidge: fitRidge,
    ridgeScore: ridgeScore,
    predictRidge: predictRidge,
    fitKernel: fitKernel,
    ridgeFoot: ridgeFoot,
    kernelVotes: kernelVotes,
    kernelScore: kernelScore,
    predictKernel: predictKernel,
    NeuralNet: NeuralNet,
    accuracy: accuracy,
    sliderToLambda: sliderToLambda,
    lambdaToSlider: lambdaToSlider,
    formatLambda: formatLambda
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (globalScope) {
    globalScope.BoundaryLab = globalScope.BoundaryLab || {};
    globalScope.BoundaryLab.math = api;
  }
})(typeof window !== 'undefined' ? window : null);
