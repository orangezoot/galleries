// backgrounds.js — #PostAmericana: Circus Maximus. New backgrounds on every
// page load, drawn once (no animation).
// - Hero and yellow sections: a canvas sunburst whose centre sits off-canvas
//   beyond a random edge, with halftone dots laid along the rays (bold in the
//   darker ones, faint in the lighter ones), growing with distance. The hero
//   also gets the poster's white speed lines. The CSS --sunburst in
//   gallery.css stays underneath as the fallback.
// - Red bands: random halftone dots via --red-dots.

(() => {
  const YELLOW = '#f9c22e';
  const RAY_LIGHTS = ['#fcd75e', '#fbcf4a', '#ffe08a', '#fdc94a'];
  const DOT_COLORS = ['rgba(240, 138, 28, 0.45)', 'rgba(240, 138, 28, 0.32)', 'rgba(215, 38, 30, 0.24)'];
  const FAINT_DOTS = 'rgba(240, 138, 28, 0.1)';

  const rand = (min, max) => min + Math.random() * (max - min);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const round = (n) => Math.round(n * 10) / 10;

  // One random design per section, in proportions of its size so a resize
  // redraws the same burst.
  function design(streaks) {
    const along = rand(0, 1);
    const out = rand(0.1, 0.4);
    const [x, y] = pick([[-out, along], [1 + out, along], [along, -out], [along, 1 + out]]);
    const rays = 2 * Math.round(rand(18, 45));
    // The poster's white speed lines run down the middle of the rays: most of
    // the lighter ones, plus thinner ones in some darker ones. Narrower than
    // the ray, starting part-way out.
    const lines = [];
    if (streaks) {
      for (let i = 0; i < rays; i += 1) {
        const light = i % 2 === 1;
        if (Math.random() < (light ? 0.9 : 0.35)) {
          lines.push({
            ray: i,
            width: light ? rand(0.15, 0.35) : rand(0.08, 0.18),
            start: rand(0.3, 0.8),
            alpha: rand(0.65, 0.95),
          });
        }
      }
    }
    return {
      x,
      y,
      rays,
      from: rand(0, Math.PI * 2),
      light: pick(RAY_LIGHTS),
      dotColor: pick(DOT_COLORS),
      spacing: rand(16, 28),
      dotSize: rand(0.14, 0.24),
      glow: rand(0.25, 0.45),
      lines,
    };
  }

  function draw(canvas, d) {
    const el = canvas.parentElement;
    const w = el.clientWidth;
    const h = el.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = d.x * w;
    const cy = d.y * h;
    const step = (Math.PI * 2) / d.rays;
    const far = Math.max(...[[0, 0], [w, 0], [0, h], [w, h]].map(([px, py]) => Math.hypot(px - cx, py - cy)));
    const near = Math.hypot(Math.max(0, -cx, cx - w), Math.max(0, -cy, cy - h));

    // Rays: alternate wedges in the lighter yellow.
    ctx.fillStyle = YELLOW;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = d.light;
    for (let i = 1; i < d.rays; i += 2) {
      const a = d.from + i * step;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, far + 10, a, a + step);
      ctx.closePath();
      ctx.fill();
    }

    // Soft glow spilling in from the burst centre.
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, near + (far - near) * d.glow);
    glow.addColorStop(0, 'rgba(255, 244, 214, 0.5)');
    glow.addColorStop(1, 'rgba(255, 244, 214, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Halftone dots following the rays: rings every `spacing`, as many dots
    // across each ray as fit, growing from the near edge to the far one. Bold
    // in the darker rays, barely there in the lighter ones.
    const dots = (first, color) => {
      ctx.fillStyle = color;
      for (let r = Math.max(near, d.spacing); r < far; r += d.spacing) {
        const t = (r - near) / Math.max(1, far - near);
        const radius = d.spacing * d.dotSize * (0.6 + 0.8 * t);
        const across = Math.max(1, Math.round((r * step) / d.spacing));
        for (let i = first; i < d.rays; i += 2) {
          for (let j = 0; j < across; j += 1) {
            const a = d.from + i * step + ((j + 0.5) * step) / across;
            const x = cx + r * Math.cos(a);
            const y = cy + r * Math.sin(a);
            if (x < -radius || y < -radius || x > w + radius || y > h + radius) continue;
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    };
    dots(0, d.dotColor);
    dots(1, FAINT_DOTS);

    // White speed lines, each centred in its light ray. Off-canvas ones clip.
    for (const line of d.lines) {
      const a = d.from + (line.ray + 0.5) * step;
      const half = (step * line.width) / 2;
      const r0 = near + (far - near) * line.start;
      ctx.fillStyle = `rgba(255, 255, 255, ${line.alpha})`;
      ctx.beginPath();
      ctx.moveTo(cx + r0 * Math.cos(a), cy + r0 * Math.sin(a));
      ctx.arc(cx, cy, far + 10, a - half, a + half);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Darker dots for the red bands.
  function redDots() {
    const dot = Math.round(rand(14, 30));
    const radius = Math.round(rand(20, 34));
    const alpha = round(rand(0.12, 0.26));
    return `radial-gradient(circle, rgba(0, 0, 0, ${alpha}) ${radius}%, transparent ${radius + 2}%) ${Math.round(rand(0, dot))}px ${Math.round(rand(0, dot))}px / ${dot}px ${dot}px, var(--red)`;
  }

  document.querySelectorAll('.hero, .section:not(.section--red)').forEach((el) => {
    const canvas = document.createElement('canvas');
    canvas.className = 'sunburst';
    canvas.setAttribute('aria-hidden', 'true');
    el.prepend(canvas);
    const d = design(el.classList.contains('hero'));
    new ResizeObserver(() => draw(canvas, d)).observe(el);
  });
  document.querySelectorAll('.section--red').forEach((el) => {
    el.style.setProperty('--red-dots', redDots());
  });
})();
