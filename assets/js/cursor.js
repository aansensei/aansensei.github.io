// Pixel glitter that falls behind the pointer, gold by night and cyan by day.
// It is decoration only: the pointer itself is a picture set in cursor.css and does not need this file.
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
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
