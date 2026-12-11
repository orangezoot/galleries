// neon.js — #PostAmericana: Circus Maximus. The lights of every `.neon-sign`
// (the TV's marquee board and the stat cards), on a canvas layered under the
// sign's content: a row of incandescent bulbs chasing around the rim in three
// phases (lit, cooling, dark) like a theatre marquee, and a hot-pink neon tube
// with mounting clips and electrode caps just inside them. Each sign's tube
// glows up smoothly when it first scrolls into view, then hums along with the odd
// stutter, on its own timing so the signs don't blink in step. Nothing
// animates while a sign is off-screen or the tab is hidden, or under reduced
// motion.

(() => {
  const CHASE_MS = 450; // one chase step: ~2 steps/s, an unhurried theatre chase
  const BULB_GAP = 2.1; // bulb spacing, in bulb diameters...
  const PITCH_MIN = 16; // ...kept within these CSS px
  const PITCH_MAX = 26;
  const TUBE = { core: '#ffe3f6', body: '#ff5fd2', glow: '#ff2bd6' };
  const STRIKE_MS = 1300; // power-on: bulbs come up around the rim, tube strikes
  const DROPOUT_MIN_S = 9; // rare neon stutters, this far apart on average
  const DROPOUT_MAX_S = 24;

  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // An incandescent bulb in its socket, pre-rendered larger than the bulb so
  // the halo fits. `heat` is 1 lit, 0.5 cooling, 0 dark.
  function bulbSprite(d, heat) {
    const size = Math.ceil(d * 2.6);
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    const x = size / 2;
    const r = d / 2;
    if (heat > 0) {
      const halo = ctx.createRadialGradient(x, x, r * 0.3, x, x, size / 2);
      halo.addColorStop(0, `rgba(255, 211, 107, ${0.9 * heat})`);
      halo.addColorStop(0.35, `rgba(240, 138, 28, ${0.45 * heat})`);
      halo.addColorStop(1, 'rgba(240, 138, 28, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, size, size);
    }
    // Socket: an ink ring with a dull brass lip.
    ctx.beginPath();
    ctx.arc(x, x, r * 1.22, 0, Math.PI * 2);
    ctx.fillStyle = '#17120d';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, x, r * 1.08, 0, Math.PI * 2);
    ctx.fillStyle = heat ? '#8a6a2a' : '#4a3a1c';
    ctx.fill();
    // Glass.
    const glass = ctx.createRadialGradient(x - r * 0.3, x - r * 0.35, 0, x, x, r);
    if (heat >= 1) {
      glass.addColorStop(0, '#fffdf2');
      glass.addColorStop(0.45, '#fff0b8');
      glass.addColorStop(1, '#ffb33c');
    } else if (heat > 0) {
      glass.addColorStop(0, '#ffd9a0');
      glass.addColorStop(0.5, '#e8923a');
      glass.addColorStop(1, '#8a4418');
    } else {
      glass.addColorStop(0, '#5a4430');
      glass.addColorStop(0.5, '#33251a');
      glass.addColorStop(1, '#1f1610');
    }
    ctx.beginPath();
    ctx.arc(x, x, r, 0, Math.PI * 2);
    ctx.fillStyle = glass;
    ctx.fill();
    // A glint on the glass.
    ctx.beginPath();
    ctx.ellipse(x - r * 0.33, x - r * 0.38, r * 0.22, r * 0.14, -0.6, 0, Math.PI * 2);
    ctx.fillStyle = heat >= 1 ? 'rgba(255, 255, 255, 0.95)' : 'rgba(255, 244, 214, 0.35)';
    ctx.fill();
    return c;
  }

  // The neon tube: an open rounded rectangle whose two ends meet at the
  // bottom centre and disappear into electrode caps, with mounting clips
  // along the straights. Pre-rendered once per size, with all its glow.
  function tubeSprite(w, h, inset, radius, thick) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    const l = inset;
    const t = inset;
    const r = w - inset;
    const b = h - inset;
    const gap = thick * 3.2;
    const mid = w / 2;

    function path() {
      ctx.beginPath();
      ctx.moveTo(mid + gap / 2, b);
      ctx.arcTo(r, b, r, t, radius);
      ctx.arcTo(r, t, l, t, radius);
      ctx.arcTo(l, t, l, b, radius);
      ctx.arcTo(l, b, mid, b, radius);
      ctx.lineTo(mid - gap / 2, b);
    }

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Wide soft glow onto the board, then tighter bright glow.
    path();
    ctx.strokeStyle = TUBE.glow;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = thick * 3;
    ctx.shadowColor = TUBE.glow;
    ctx.shadowBlur = thick * 7;
    ctx.stroke();
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = thick * 1.3;
    ctx.shadowBlur = thick * 2.5;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    // Glass body and the hot core.
    ctx.strokeStyle = TUBE.body;
    ctx.lineWidth = thick;
    ctx.stroke();
    ctx.strokeStyle = TUBE.core;
    ctx.lineWidth = thick * 0.45;
    ctx.stroke();

    // Mounting clips: small ink straps across the tube, at the quarter points
    // of the straights (skipping the ends, where the caps sit).
    ctx.fillStyle = '#17120d';
    const strap = (x, y, vertical) => {
      const along = thick * 0.9;
      const across = thick * 2.2;
      ctx.beginPath();
      if (vertical) ctx.roundRect(x - across / 2, y - along / 2, across, along, along / 2);
      else ctx.roundRect(x - along / 2, y - across / 2, along, across, along / 2);
      ctx.fill();
    };
    for (const f of [0.25, 0.5, 0.75]) strap(l + (r - l) * f, t, false);
    for (const f of [0.25, 0.75]) strap(l + (r - l) * f, b, false);
    strap(l, (t + b) / 2, true);
    strap(r, (t + b) / 2, true);

    // Electrode caps where the tube ends dive into the board.
    const cap = (x) => {
      ctx.beginPath();
      ctx.roundRect(x - thick * 0.9, b - thick * 1.1, thick * 1.8, thick * 2.2, thick * 0.5);
      ctx.fillStyle = '#17120d';
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(x - thick * 0.55, b - thick * 0.8, thick * 1.1, thick * 1.6, thick * 0.3);
      ctx.fillStyle = '#3a3230';
      ctx.fill();
    };
    cap(mid + gap / 2 + thick * 0.4);
    cap(mid - gap / 2 - thick * 0.4);
    return c;
  }

  // Bulb centres evenly spaced around a rectangle, corners included, with a
  // count divisible by three so the chase loops seamlessly.
  function ring(l, t, r, b, spacing) {
    let nx = Math.max(2, Math.round((r - l) / spacing));
    let ny = Math.max(1, Math.round((b - t) / spacing));
    while ((2 * (nx + ny)) % 3) nx += 1;
    const pts = [];
    for (let i = 0; i < nx; i += 1) pts.push([l + ((r - l) * i) / nx, t]);
    for (let i = 0; i < ny; i += 1) pts.push([r, t + ((b - t) * i) / ny]);
    for (let i = 0; i < nx; i += 1) pts.push([r - ((r - l) * i) / nx, b]);
    for (let i = 0; i < ny; i += 1) pts.push([l, b - ((b - t) * i) / ny]);
    return pts;
  }

  // A neon stutter: tube alpha over time, as [duration ms, alpha] steps.
  function stutter() {
    const seq = [];
    const n = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i += 1) {
      seq.push([30 + Math.random() * 60, 0.1 + Math.random() * 0.3]);
      seq.push([40 + Math.random() * 90, 0.75 + Math.random() * 0.25]);
    }
    seq.push([0, 1]);
    return seq;
  }

  // The power-on: a smooth glow-up (no flicker), 16 eased steps over ~0.5s.
  const STRIKE = Array.from({ length: 16 }, (_, i) => {
    const t = (i + 1) / 16;
    return [32, t * t * (3 - 2 * t)];
  }).concat([[0, 1]]);

  function mount(board, index) {
    const canvas = document.createElement('canvas');
    canvas.className = 'neon-lights';
    canvas.setAttribute('aria-hidden', 'true');
    board.prepend(canvas);
    const ctx = canvas.getContext('2d');
    // This sign's own timing: chase phase, hum phase and power-on delay.
    const phase = Math.floor(Math.random() * 3);
    const humAt = Math.random() * 600;
    const delay = index * 140;

    let bulbs = []; // centres
    let sprites = null;
    let tube = null;
    let dpr = 1;
    let step = 0;
    let lit = Infinity; // bulbs powered so far (power-on)
    let alpha = 1; // tube
    let seq = null; // running [ms, alpha] steps, and when the current one ends
    let seqAt = 0;
    let nextDropout = 0;
    let struck = still; // has the power-on happened
    let onScreen = false;
    let raf = 0;
    let lastStep = 0;

    function draw() {
      if (!sprites) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (tube && alpha > 0) {
        ctx.globalAlpha = alpha;
        ctx.drawImage(tube, 0, 0);
        ctx.globalAlpha = 1;
      }
      const half = sprites.on.width / 2;
      for (let i = 0; i < bulbs.length; i += 1) {
        const [x, y] = bulbs[i];
        let s = sprites.off;
        if (i < lit) {
          const ph = still ? 0 : (i + step + phase) % 3;
          s = ph === 0 ? sprites.on : ph === 1 ? sprites.warm : sprites.off;
        }
        ctx.drawImage(s, x - half, y - half);
      }
    }

    function size() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = board.clientWidth;
      const h = board.clientHeight;
      if (!w || !h) return;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      const rim = (parseFloat(getComputedStyle(board).paddingLeft) || 30) * dpr;
      const d = rim * 0.4; // bulb diameter
      const row = rim * 0.44; // bulb row, from the edge
      const pitch = Math.min(Math.max(d * BULB_GAP, PITCH_MIN * dpr), PITCH_MAX * dpr);
      bulbs = ring(row, row, canvas.width - row, canvas.height - row, pitch);
      sprites = { on: bulbSprite(d, 1), warm: bulbSprite(d, 0.5), off: bulbSprite(d, 0) };
      const thick = Math.max(2.5 * dpr, rim * 0.14);
      tube = tubeSprite(canvas.width, canvas.height, rim * 0.84, rim * 0.2, thick);
      draw();
    }

    // Walk a [ms, alpha] sequence; returns true while it runs.
    function runSeq(now) {
      if (!seq) return false;
      while (seq.length && now >= seqAt) {
        const [ms, a] = seq.shift();
        alpha = a;
        seqAt = now + ms;
      }
      if (!seq.length) seq = null;
      return true;
    }

    const running = () => !still && onScreen && !document.hidden;

    function tick(now) {
      raf = 0;
      let dirty = false;
      if (!struck) {
        // Bulbs power up around the rim (already chasing), then the tube strikes.
        const p = Math.min(1, Math.max(0, now - delay - lastStep) / STRIKE_MS);
        lit = Math.floor(p * bulbs.length);
        step = Math.floor(now / CHASE_MS) % 3;
        if (p >= 0.45 && !seq && alpha === 0) {
          seq = STRIKE.slice();
          seqAt = now;
        }
        runSeq(now);
        if (p >= 1 && !seq) {
          struck = true;
          lit = Infinity;
          alpha = 1;
          lastStep = now;
          nextDropout = now + (DROPOUT_MIN_S + Math.random() * (DROPOUT_MAX_S - DROPOUT_MIN_S)) * 1000;
        }
        dirty = true;
      } else {
        if (now - lastStep >= CHASE_MS) {
          lastStep = now;
          step = (step + 1) % 3;
          dirty = true;
        }
        if (seq) dirty = runSeq(now) || dirty;
        else if (now >= nextDropout) {
          seq = stutter();
          seqAt = now;
          nextDropout = now + (DROPOUT_MIN_S + Math.random() * (DROPOUT_MAX_S - DROPOUT_MIN_S)) * 1000;
        } else {
          // Faint hum shimmer, refreshed with the chase.
          const hum = 0.965 + 0.035 * Math.sin((now + humAt) / 90);
          if (dirty) alpha = hum;
        }
      }
      if (dirty) draw();
      if (running()) raf = requestAnimationFrame(tick);
    }

    function wake() {
      if (!raf && running()) {
        lastStep = performance.now();
        if (!struck) {
          lit = 0;
          alpha = 0;
        }
        raf = requestAnimationFrame(tick);
      }
    }

    new ResizeObserver(size).observe(board);
    new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      wake();
    }).observe(board);
    document.addEventListener('visibilitychange', wake);
  }

  document.addEventListener('DOMContentLoaded', () => {
    // marquee.js mounts on DOMContentLoaded too and is loaded first, so the
    // TV's board exists by now.
    document.querySelectorAll('.neon-sign').forEach(mount);
  });
})();
