---
layout: single
title: "Boundary Lab"
permalink: /lab/boundary/
author_profile: false
description: "One set of points, three listeners: ridge regression, kernel ridge and a small neural network."
---

<link rel="stylesheet" href="{{ '/assets/css/boundary-lab.css' | relative_url }}?v=2">

<div class="blab" id="boundary-lab" data-mode="add">
<a class="blab-back" href="/about/">Back to About</a>
<p class="blab-intro">One set of points, three listeners, three different answers. Inspired by E C E 532 (Matrix Methods in Machine Learning), this page places ridge regression, an RBF kernel and a small neural network side by side on the same data.</p>
<div class="blab-workspace">
<div class="blab-tabs" role="tablist" aria-label="Model view">
<button type="button" class="blab-tab" role="tab" data-tab="ridge" aria-selected="true">Ridge</button>
<button type="button" class="blab-tab" role="tab" data-tab="kernel" aria-selected="false">Kernel</button>
<button type="button" class="blab-tab" role="tab" data-tab="network" aria-selected="false">Network</button>
</div>
<div class="blab-stage">
<section class="blab-panel" data-model="ridge" data-active="true" aria-label="Ridge regression panel">
<div class="blab-panel-head">
<h2 class="blab-panel-title">Ridge</h2>
<span class="blab-acc" data-acc="ridge">0%</span>
</div>
<div class="blab-canvas-wrap" data-canvas-wrap="ridge" tabindex="0" role="application" aria-label="Ridge decision boundary canvas. Use arrow keys to move the probe and Enter to add a point.">
<canvas class="blab-field" data-field="ridge"></canvas>
<canvas class="blab-fx" data-fx="ridge"></canvas>
</div>
<div class="blab-panel-foot">
<div class="blab-math">w = (X<sup>T</sup>X + &lambda;I)<sup>-1</sup> X<sup>T</sup>y</div>
<div class="blab-verdict" data-verdict="ridge">Add points to hear its answer.</div>
</div>
</section>
<section class="blab-panel" data-model="kernel" data-active="false" aria-label="Kernel ridge panel">
<div class="blab-panel-head">
<h2 class="blab-panel-title">Kernel</h2>
<span class="blab-acc" data-acc="kernel">0%</span>
</div>
<div class="blab-canvas-wrap" data-canvas-wrap="kernel" tabindex="0" role="application" aria-label="Kernel decision boundary canvas. Use arrow keys to move the probe and Enter to add a point.">
<canvas class="blab-field" data-field="kernel"></canvas>
<canvas class="blab-fx" data-fx="kernel"></canvas>
</div>
<div class="blab-panel-foot">
<div class="blab-math">&alpha; = (K + &lambda;I)<sup>-1</sup> y</div>
<div class="blab-verdict" data-verdict="kernel">Add points to hear its answer.</div>
</div>
</section>
<section class="blab-panel" data-model="network" data-active="false" aria-label="Neural network panel">
<div class="blab-panel-head">
<h2 class="blab-panel-title">Network</h2>
<span class="blab-acc" data-acc="network">0%</span>
</div>
<div class="blab-canvas-wrap" data-canvas-wrap="network" tabindex="0" role="application" aria-label="Neural network decision boundary canvas. Use arrow keys to move the probe and Enter to add a point.">
<canvas class="blab-field" data-field="network"></canvas>
<canvas class="blab-fx" data-fx="network"></canvas>
</div>
<div class="blab-panel-foot">
<div class="blab-math">gradient descent on cross entropy, <span data-net-stats>epoch 0, loss 0.000</span></div>
<div class="blab-verdict" data-verdict="network">Press Train to let the network listen.</div>
</div>
</section>
</div>
<div class="blab-hint-bar" aria-live="polite">
<span class="blab-hint-text" data-hint>Point anywhere to compare all three listeners at one location.</span>
<span class="blab-count" data-count>0 / 200 points</span>
</div>
<div class="blab-controls-wrap">
<div class="blab-controls">
<div class="blab-mode-bar" role="group" aria-label="Touch mode">
<button type="button" class="blab-btn" data-mode-btn="add" aria-pressed="true">Add</button>
<button type="button" class="blab-btn" data-mode-btn="draw" aria-pressed="false">Draw</button>
<button type="button" class="blab-btn" data-mode-btn="probe" aria-pressed="false">Probe</button>
</div>
<div class="blab-group blab-data" role="group" aria-label="Dataset">
<span class="blab-group-label">Data</span>
<button type="button" class="blab-btn" data-dataset="circle" aria-pressed="true">Circle</button>
<button type="button" class="blab-btn" data-dataset="xor" aria-pressed="false">XOR</button>
<button type="button" class="blab-btn" data-dataset="spiral" aria-pressed="false">Spiral</button>
</div>
<div class="blab-slider-group">
<label class="blab-group-label" for="blab-lambda">Lambda (&lambda;)</label>
<input class="blab-slider" id="blab-lambda" type="range" min="0" max="1" step="0.005" value="0.4" aria-label="Regularization lambda">
<span class="blab-lambda-val" data-lambda-val>0.010</span>
</div>
<div class="blab-group blab-class" role="group" aria-label="Point class">
<span class="blab-group-label">Class</span>
<button type="button" class="blab-btn" data-class="1" aria-pressed="true"><span class="blab-swatch blab-swatch-a" aria-hidden="true"></span>Class A</button>
<button type="button" class="blab-btn" data-class="0" aria-pressed="false"><span class="blab-swatch blab-swatch-b" aria-hidden="true"></span>Class B</button>
</div>
<div class="blab-group blab-actions" role="group" aria-label="Actions">
<button type="button" class="blab-btn blab-btn-primary" data-action="train" aria-pressed="false">Train</button>
<button type="button" class="blab-btn" data-action="reset">Reset network</button>
<button type="button" class="blab-btn" data-action="clear">Clear points</button>
<button type="button" class="blab-btn" data-action="tool">Shooting star</button>
</div>
</div>
</div>
<details class="blab-work" open>
<summary>The working <span class="blab-work-at" data-work-at></span></summary>
<div class="blab-work-empty" data-work-empty hidden>Add points to see the numbers.</div>
<div class="blab-work-grid" data-work-grid>
<div class="blab-work-col" data-work="ridge">
<div class="blab-work-title">Ridge: one weighted sum</div>
<div>s = w<sub>1</sub>x + w<sub>2</sub>y + b</div>
<div class="blab-work-nums" data-r-sub></div>
<div class="blab-work-nums">s = <b data-r-sum></b></div>
<div class="blab-work-result">P(A) = 1 / (1 + e<sup>&minus;3s</sup>) = <b data-r-p></b></div>
</div>
<div class="blab-work-col" data-work="kernel">
<div class="blab-work-title">Kernel: nearby points vote</div>
<div>s = &Sigma; &alpha;<sub>i</sub> k<sub>i</sub>, where k<sub>i</sub> = e<sup>&minus;d&sup2; / 2&sigma;&sup2;</sup></div>
<div class="blab-work-row blab-work-head"><span>&alpha;</span><span>k</span><span>&alpha; k</span></div>
<div class="blab-work-row" data-k-row><span></span><span></span><span></span></div>
<div class="blab-work-row" data-k-row><span></span><span></span><span></span></div>
<div class="blab-work-row" data-k-row><span></span><span></span><span></span></div>
<div class="blab-work-row" data-k-row><span></span><span></span><span></span></div>
<div class="blab-work-nums" data-k-rest></div>
<div class="blab-work-nums">s = <b data-k-sum></b></div>
<div class="blab-work-result">P(A) = 1 / (1 + e<sup>&minus;3s</sup>) = <b data-k-p></b></div>
</div>
<div class="blab-work-col" data-work="network">
<div class="blab-work-title">Network: 16 neurons add up</div>
<div>z = &Sigma; v<sub>k</sub> h<sub>k</sub> + c</div>
<div class="blab-work-bars" data-n-bars aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
<div class="blab-work-nums" data-n-sum></div>
<div class="blab-work-result">P(A) = 1 / (1 + e<sup>&minus;z</sup>) = <b data-n-p></b></div>
<canvas class="blab-work-loss" data-n-loss aria-hidden="true"></canvas>
<div class="blab-work-nums" data-n-train></div>
</div>
</div>
</details>
<details class="blab-shortcuts">
<summary>Keyboard shortcuts</summary>
<ul class="blab-shortcuts-list">
<li><kbd>Space</kbd> Train or pause</li>
<li><kbd>R</kbd> Reset network</li>
<li><kbd>C</kbd> Clear points</li>
<li><kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> Circle, XOR, Spiral</li>
<li><kbd>B</kbd> Run theme tool</li>
<li><kbd>Arrows</kbd> and <kbd>Enter</kbd> Move probe and add point on focused panel</li>
</ul>
</details>
</div>
</div>

<script defer src="{{ '/assets/js/boundary-lab/lab-math.js' | relative_url }}?v=2"></script>
<script defer src="{{ '/assets/js/boundary-lab/lab-fx.js' | relative_url }}?v=2"></script>
<script defer src="{{ '/assets/js/boundary-lab/lab-work.js' | relative_url }}?v=1"></script>
<script defer src="{{ '/assets/js/boundary-lab/lab-ui.js' | relative_url }}?v=3"></script>
