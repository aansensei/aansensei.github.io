// Two decorations around the pointer: pixel glitter that falls behind it, and petals that open when it reaches a link.
// The pointer itself is a picture set in cursor.css and does not need this file.
(function () {
  if (!window.matchMedia || !matchMedia('(pointer: fine)').matches || !matchMedia('(hover: hover)').matches) return;

  function start() {
    var body = document.body, still = matchMedia('(prefers-reduced-motion: reduce)');
    // the canvas is on the page only while something is falling
    var dust = document.createElement('canvas'); dust.id = 'an-dust';
    var dx = dust.getContext('2d');
    if (!dx) return;
    var narrow = matchMedia('(max-width: 768px)');
    // one canvas pixel covers PX screen pixels, so every grain sits on the same square grid
    var PX = 3, grains = [], raf = 0, last = 0, lastX = null, lastY = null, owed = 0;
    var NIGHT = ['#f0c84a', '#faeab1', '#ffffff'], DAY = ['#0a7490', '#17a6c8', '#3cc4de'];

    function shed(x, y) {
      var colors = body.classList.contains('an-day-mode') ? DAY : NIGHT;
      grains.push({
        x: x + (Math.random() - .5) * 14, y: y + (Math.random() - .5) * 14,
        vx: (Math.random() - .5) * 24, vy: 14 + Math.random() * 26,
        color: colors[Math.floor(Math.random() * colors.length)],
        star: Math.random() < .45, age: 0, life: 700 + Math.random() * 600
      });
    }

    function fit() {
      dust.width = Math.ceil(window.innerWidth / PX); dust.height = Math.ceil(window.innerHeight / PX);
      dust.style.width = dust.width * PX + 'px'; dust.style.height = dust.height * PX + 'px';
    }

    function fall(now) {
      var dt = Math.min(50, now - last); last = now;
      dx.clearRect(0, 0, dust.width, dust.height);
      grains = grains.filter(function (g) { return (g.age += dt) < g.life; });
      if (!grains.length) { raf = 0; dust.remove(); return; }
      grains.forEach(function (g) {
        g.x += g.vx * dt / 1000; g.y += g.vy * dt / 1000;
        var k = g.age / g.life, x = Math.floor(g.x / PX), y = Math.floor(g.y / PX);
        dx.fillStyle = g.color;
        dx.globalAlpha = k < .7 ? 1 : .5;
        // a star opens from a dot into a plus and closes again, the other grains stay a single pixel
        var arm = g.star && k > .15 && k < .7 ? 1 : 0;
        dx.fillRect(x - arm, y, 1 + arm * 2, 1);
        if (arm) { dx.fillRect(x, y - 1, 1, 1); dx.fillRect(x, y + 1, 1, 1); }
      });
      raf = requestAnimationFrame(fall);
    }

    // grains are laid by distance travelled, so a fast sweep and a slow one leave the same even trail
    document.addEventListener('mousemove', function (ev) {
      var x = ev.clientX, y = ev.clientY, px = lastX, py = lastY;
      lastX = x; lastY = y;
      if (px === null || narrow.matches || still.matches) return;
      var way = Math.hypot(x - px, y - py), lite = body.classList.contains('an-scene-lite');
      if (way > 400) return;
      var gap = lite ? 26 : 13, most = lite ? 40 : 90;
      owed += way;
      for (var at = way - owed + gap; owed >= gap; owed -= gap, at += gap) {
        if (grains.length < most) shed(px + (x - px) * at / way, py + (y - py) * at / way);
      }
      if (grains.length && !raf) { fit(); body.appendChild(dust); last = performance.now(); raf = requestAnimationFrame(fall); }
    }, { passive: true });
    window.addEventListener('resize', function () { if (raf) fit(); });

    // reaching a link opens a ring of petals around the flower of the pointer, which drifts outward and is gone in under a second
    var LINKS = 'a,button,[role="button"],[onclick],label,select,summary,.tech-tag,.home-project-card,.hpc-hit,.song-card,.book-container,.gh-canvas';
    var ring = document.createElement('div'), petals = '', on = null, shown = 0, open = [];
    ring.id = 'an-bloom'; ring.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < 8; i++) petals += '<i style="rotate:' + i * 45 + 'deg"><svg viewBox="-6 -14 12 15"><path d="M0 0C-5-3.5-5.8-8.5-3-12.2-1.9-13.5-.6-13 0-11.7.6-13 1.9-13.5 3-12.2 5.8-8.5 5-3.5 0 0z"/></svg></i>';
    ring.innerHTML = '<b></b>' + petals;

    function bloom(x, y) {
      open.forEach(function (a) { a.cancel(); });
      // the heart of the flower sits this far from the exact point of the picture
      ring.style.transform = 'translate(' + (x + 17) + 'px,' + (y + 17) + 'px)';
      body.appendChild(ring);
      open = Array.prototype.map.call(ring.querySelectorAll('svg'), function (petal, n) {
        return petal.animate([
          { transform: 'translateY(-4px) scale(.2)', opacity: 0 },
          { transform: 'translateY(-17px) scale(1)', opacity: 1, offset: .38 },
          { transform: 'translateY(-21px) scale(.95) rotate(8deg)', opacity: .9, offset: .62 },
          { transform: 'translateY(-34px) scale(.45) rotate(40deg)', opacity: 0 }
        ], { duration: 760, delay: n * 14, easing: 'cubic-bezier(.2,.8,.4,1)', fill: 'both' });
      });
      open.push(ring.firstChild.animate([{ transform: 'scale(.3)', opacity: .9 }, { transform: 'scale(1)', opacity: 0 }], { duration: 620, easing: 'ease-out', fill: 'both' }));
      var latest = open[open.length - 2];
      latest.onfinish = function () { if (open.indexOf(latest) > -1) ring.remove(); };
    }

    document.addEventListener('pointerover', function (ev) {
      var link = ev.pointerType === 'mouse' && ev.target.closest ? ev.target.closest(LINKS) : null;
      if (link === on) return;
      on = link;
      if (!link || !ring.animate || narrow.matches || still.matches || performance.now() - shown < 160) return;
      shown = performance.now();
      bloom(ev.clientX, ev.clientY);
    }, { passive: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
