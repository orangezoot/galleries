// glitch.js — #26POV. The poster's glitched frame, drawn once: RGB streaks
// smeared in from the left and right edges and pixel noise along the top and
// bottom. Seeded, so a resize redraws the same pattern.

(() => {
  const COLORS = ['#ff3b5c', '#ff2bd6', '#3b5bff', '#2de2e6', '#8a5cff', '#f4f4ef', '#c8ff3d'];
  // New layout every page load; fixed for the life of the page so resizes keep it.
  const SEED = (Math.random() * 2 ** 32) >>> 0;

  const hero = document.querySelector('.hero');
  const canvas = hero && hero.querySelector('canvas.glitch');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  let w = 0;
  let h = 0;
  let seed = SEED;

  // mulberry32
  function random() {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  const rand = (min, max) => min + random() * (max - min);
  const pick = () => COLORS[(random() * COLORS.length) | 0];

  function streak(x, y, len, height, fromRight) {
    ctx.globalAlpha = rand(0.45, 1);
    ctx.fillStyle = pick();
    ctx.fillRect(fromRight ? w - x - len : x, y, len, height);
  }

  // A column of horizontal streaks down one edge, densest at the very edge.
  function edge(fromRight, depth) {
    for (let y = 0; y < h; y += rand(2, 9)) {
      if (random() < 0.25) continue;
      const long = random() < 0.05 ? rand(2, 5) : 1;
      const len = depth * Math.pow(random(), 1.6) * long;
      streak(0, y, Math.max(2, len), rand(1, 7) | 0, fromRight);

      // A detached chip a little further in, like the poster's broken pixels.
      if (random() < 0.12) {
        streak(len + rand(4, depth * 0.6), y, rand(3, 14), rand(2, 6), fromRight);
      }
    }
  }

  // Fine pixel noise along the top or bottom edge.
  function rim(atBottom, depth) {
    const count = w / 6;
    for (let i = 0; i < count; i += 1) {
      const d = depth * Math.pow(random(), 2.2);
      const size = rand(1, 4);
      ctx.globalAlpha = rand(0.3, 0.9);
      ctx.fillStyle = pick();
      ctx.fillRect(rand(0, w), atBottom ? h - d - size : d, size * rand(1, 4), size);
    }
  }

  function draw() {
    const dpr = window.devicePixelRatio || 1;
    w = hero.clientWidth;
    h = hero.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    seed = SEED;
    const depth = Math.min(Math.max(w * 0.07, 32), 120);
    edge(false, depth);
    edge(true, depth);
    rim(false, depth * 0.3);
    rim(true, depth * 0.3);
    ctx.globalAlpha = 1;
  }

  new ResizeObserver(draw).observe(hero);
})();
