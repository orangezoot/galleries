// captcha.js — VIB3OLOGY: a playable CAPTCHA, redrawn on every load.
// ?seed=123 pins a drawing; ⟳ draws a new one.

(() => {
  const WORD = 'VIB3OLOGY';
  const ANSWER = 'vib3ology';
  // Wednesday, December 9, 2026, 19:00 CET (UTC+1).
  const SPACE = new Date('2026-12-09T18:00:00Z');
  const param = new URLSearchParams(window.location.search).get('seed');
  let seed = param ? Number(param) || 1 : Math.floor(Math.random() * 1e9);
  // Easter egg: whatever is typed in the answer box leaks into the picture.
  let typed = '';

  function rng(s) {
    let t = s >>> 0;
    return () => {
      t += 0x6d2b79f5;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pick(r, list) {
    return list[Math.floor(r() * list.length)];
  }

  // Grey speckle over the whole box, like a scanned, over-compressed image.
  function speckle(ctx, w, h, r) {
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = r();
      if (n < 0.34) {
        const v = 150 + Math.floor(r() * 90);
        d[i] = d[i + 1] = d[i + 2] = v;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  // Square patches of halftone dots.
  function halftones(ctx, w, h, r) {
    const n = 6 + Math.floor(r() * 5);
    for (let k = 0; k < n; k += 1) {
      const x = r() * w;
      const y = r() * h;
      const size = 40 + r() * 60;
      const step = 5 + Math.floor(r() * 3);
      ctx.fillStyle = `rgb(120 128 140 / ${0.35 + r() * 0.3})`;
      for (let dx = 0; dx < size; dx += step) {
        for (let dy = 0; dy < size; dy += step) {
          const fade = 1 - Math.hypot(dx - size / 2, dy - size / 2) / (size * 0.7);
          if (fade > 0) ctx.fillRect(x + dx, y + dy, 2.2 * fade + 0.6, 2.2 * fade + 0.6);
        }
      }
    }
  }

  // Big pale ghost shapes behind everything: letters of the word, or once
  // someone starts typing, the letters they've typed.
  function ghosts(ctx, w, h, r) {
    const chars = typed ? [...typed.replace(/\s+/g, '')].slice(-12) : null;
    ctx.save();
    ctx.filter = 'blur(6px)';
    ctx.fillStyle = 'rgb(170 176 186 / 0.45)';
    ctx.textBaseline = 'middle';
    const count = chars ? chars.length : 3;
    const size = h * (chars ? Math.max(0.3, 0.7 - count * 0.03) : 0.7);
    ctx.font = `700 ${size}px "Special Elite", serif`;
    for (let i = 0; i < count; i += 1) {
      const c = chars ? chars[i] : pick(r, WORD.split(''));
      ctx.fillText(c, r() * w * 0.9, h * (0.25 + r() * 0.5));
    }
    ctx.restore();
  }

  // The typed text again, small and crooked, tucked along the top or bottom
  // edge where the word isn't, as if the box half-remembers it.
  function echo(ctx, w, h, r) {
    if (!typed.trim()) return;
    const text = typed.trim().slice(-24);
    ctx.save();
    ctx.font = `400 ${h * 0.09}px "Special Elite", "Courier New", serif`;
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText(text).width;
    const x = 12 + r() * Math.max(0, w - tw - 24);
    const y = r() < 0.5 ? h * (0.08 + r() * 0.06) : h * (0.86 + r() * 0.06);
    ctx.translate(x, y);
    ctx.rotate((r() - 0.5) * 0.12);
    ctx.fillStyle = pick(r, ['rgb(20 60 40 / 0.8)', 'rgb(26 58 138 / 0.75)', 'rgb(17 17 17 / 0.7)']);
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  // Thin scribbled curves across the box.
  function scribbles(ctx, w, h, r) {
    const colors = ['#1a3a8a', '#1f7a3a', '#111111', '#6a8ab0', '#2a9a6a'];
    const n = 16 + Math.floor(r() * 8);
    for (let i = 0; i < n; i += 1) {
      ctx.beginPath();
      ctx.moveTo(r() * w, r() * h);
      ctx.bezierCurveTo(r() * w, r() * h, r() * w, r() * h, r() * w, r() * h);
      ctx.strokeStyle = pick(r, colors);
      ctx.globalAlpha = 0.5 + r() * 0.5;
      ctx.lineWidth = 0.8 + r() * 1.4;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // The word: each letter knocked about a little, the whole line waved,
  // then broken up into dark ink with green specks and gaps.
  function word(ctx, w, h, r) {
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const o = off.getContext('2d');
    const size = h * 0.42;
    o.font = `400 ${size}px "Special Elite", "Courier New", serif`;
    o.textBaseline = 'middle';
    o.fillStyle = '#000';
    const widths = WORD.split('').map((c) => o.measureText(c).width * 1.02);
    const total = widths.reduce((a, b) => a + b, 0);
    const squeeze = Math.min(1, (w * 0.92) / total);
    let x = (w - total * squeeze) / 2;
    WORD.split('').forEach((c, i) => {
      o.save();
      o.translate(x + (widths[i] * squeeze) / 2, h * 0.5 + (r() - 0.5) * h * 0.08);
      o.rotate((r() - 0.5) * 0.18);
      o.scale(squeeze * (0.92 + r() * 0.16), 1.15 + r() * 0.15);
      o.fillText(c, -widths[i] / 2, 0);
      o.restore();
      x += widths[i] * squeeze;
    });

    const img = o.getImageData(0, 0, w, h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 40) continue;
      const n = r();
      if (n < 0.1) {
        d[i + 3] = 0;
      } else if (n < 0.24) {
        d[i] = 40; d[i + 1] = 170; d[i + 2] = 120;
      } else {
        const v = Math.floor(r() * 40);
        d[i] = 10 + v * 0.3; d[i + 1] = 30 + v; d[i + 2] = 24 + v * 0.6;
      }
    }
    o.putImageData(img, 0, 0);

    // Wave: draw in thin vertical slices, each nudged up or down.
    const amp = h * (0.02 + r() * 0.025);
    const freq = 0.006 + r() * 0.006;
    const phase = r() * Math.PI * 2;
    for (let sx = 0; sx < w; sx += 2) {
      const dy = Math.sin(sx * freq + phase) * amp;
      ctx.drawImage(off, sx, 0, 2, h, sx, dy, 2, h);
    }
  }

  function draw(canvas) {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const { width: w, height: h } = canvas;
    const r = rng(seed);
    ctx.fillStyle = '#f1f1f1';
    ctx.fillRect(0, 0, w, h);
    ghosts(ctx, w, h, r);
    speckle(ctx, w, h, r);
    halftones(ctx, w, h, r);
    scribbles(ctx, w, h, r);
    word(ctx, w, h, r);
    // A few scribbles over the letters too, as the real thing does.
    scribbles(ctx, w, h, rng(seed + 1));
    echo(ctx, w, h, rng(seed + 2));
  }

  // Final form: typed right, the CAPTCHA stops pretending. The word comes
  // apart into red, green and blue (the poster's three "Any"s), waving out
  // of step on a dark phosphor screen with scanlines and glowing scribbles.
  // Runs until the answer stops matching.
  const RGB = ['#ff2a2a', '#22ff55', '#3a4bff'];

  function finalForm(canvas, still) {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const { width: w, height: h } = canvas;
    const r = rng(seed);

    // The clean word, once per colour, drawn off screen.
    const layers = RGB.map((color) => {
      const off = document.createElement('canvas');
      off.width = w;
      off.height = h;
      const o = off.getContext('2d');
      o.font = `400 ${h * 0.42}px "Special Elite", "Courier New", serif`;
      o.textAlign = 'center';
      o.textBaseline = 'middle';
      const width = o.measureText(WORD).width;
      const squeeze = Math.min(1, (w * 0.9) / width);
      o.translate(w / 2, h / 2);
      o.scale(squeeze, 1.2);
      o.shadowColor = color;
      o.shadowBlur = 18;
      o.fillStyle = color;
      o.fillText(WORD, 0, 0);
      return off;
    });

    const curves = Array.from({ length: 10 }, () => [r() * w, r() * h, r() * w, r() * h, r() * w, r() * h, r() * w, r() * h, r() * Math.PI * 2]);
    let frame = 0;
    let stopped = false;

    function paint(time) {
      // Slowed right down: everything moves at a fifth of real time.
      const t = time / 5;
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#050807';
      ctx.fillRect(0, 0, w, h);

      // Phosphor speckle.
      ctx.fillStyle = 'rgb(34 255 85 / 0.18)';
      for (let i = 0; i < 900; i += 1) {
        const n = (Math.sin(i * 12.9898 + t * 0.002) * 43758.5453) % 1;
        const m = (Math.sin(i * 78.233 + t * 0.0013) * 12345.678) % 1;
        ctx.fillRect(Math.abs(n) * w, Math.abs(m) * h, 1.5, 1.5);
      }

      // Glowing scribbles, drifting.
      ctx.lineWidth = 1.4;
      ctx.shadowBlur = 8;
      curves.forEach((c, i) => {
        const d = Math.sin(t * 0.0008 + c[8]) * 30;
        ctx.strokeStyle = RGB[i % 3];
        ctx.shadowColor = RGB[i % 3];
        ctx.globalAlpha = 0.35;
        ctx.beginPath();
        ctx.moveTo(c[0], c[1] + d);
        ctx.bezierCurveTo(c[2], c[3] - d, c[4], c[5] + d, c[6], c[7] - d);
        ctx.stroke();
      });
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;

      // The word, three colours added together, each waving on its own beat.
      ctx.globalCompositeOperation = 'lighter';
      layers.forEach((layer, k) => {
        const amp = h * 0.035;
        const phase = t * 0.003 + k * 2.1;
        const shift = Math.sin(t * 0.002 + k) * 6;
        for (let sx = 0; sx < w; sx += 4) {
          const dy = Math.sin(sx * 0.012 + phase) * amp;
          ctx.drawImage(layer, sx, 0, 4, h, sx + shift, dy, 4, h);
        }
      });
      ctx.globalCompositeOperation = 'source-over';

      // Scanlines.
      ctx.fillStyle = 'rgb(0 0 0 / 0.28)';
      for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 2);

      if (!still && !stopped) frame = requestAnimationFrame(paint);
    }

    paint(performance.now());
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
    };
  }

  function localTime(el) {
    try {
      const fmt = new Intl.DateTimeFormat(undefined, {
        weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
      });
      el.textContent = `In your time zone: ${fmt.format(SPACE)}`;
    } catch (err) {
      el.textContent = '';
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('captcha-art');
    const form = document.getElementById('captcha');
    const input = document.getElementById('captcha-answer');
    const status = document.getElementById('captcha-status');
    const help = document.getElementById('captcha-help');
    const helpText = document.getElementById('captcha-help-text');
    const next = document.getElementById('captcha-next');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Draw once the typewriter face is in, so the letters aren't a fallback.
    const ready = document.fonts && document.fonts.load
      ? document.fonts.load('48px "Special Elite"').catch(() => {})
      : Promise.resolve();
    ready.then(() => draw(canvas));

    // Every keystroke draws a fresh one, as if the box can't settle on it.
    // One redraw per frame, however fast the typing.
    let pendingDraw = 0;
    let stopFinal = null;
    const matches = () => input.value.trim().toLowerCase().replace(/\s+/g, '') === ANSWER;

    function enterFinal() {
      if (stopFinal) return;
      document.documentElement.classList.add('vibed');
      form.classList.add('is-pass');
      status.classList.remove('is-fail');
      status.classList.add('is-pass');
      status.textContent = '✓ HUMAN check: vibe detected.';
      next.hidden = false;
      stopFinal = finalForm(canvas, still);
    }

    function leaveFinal() {
      if (!stopFinal) return;
      stopFinal();
      stopFinal = null;
      document.documentElement.classList.remove('vibed');
      next.hidden = true;
      form.classList.remove('is-pass');
      status.classList.remove('is-pass');
      status.textContent = '';
    }

    input.addEventListener('input', () => {
      seed = Math.floor(Math.random() * 1e9);
      typed = input.value;
      cancelAnimationFrame(pendingDraw);
      if (matches()) {
        enterFinal();
        return;
      }
      leaveFinal();
      pendingDraw = requestAnimationFrame(() => draw(canvas));
    });

    document.getElementById('captcha-new').addEventListener('click', () => {
      seed = Math.floor(Math.random() * 1e9);
      if (stopFinal) {
        stopFinal();
        stopFinal = finalForm(canvas, still);
      } else {
        draw(canvas);
      }
    });

    document.getElementById('captcha-say').addEventListener('click', () => {
      if (!('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      // Spelled out, one character at a time, like a real audio CAPTCHA:
      // V, I, B, three, O, L, O, G, Y.
      // Lowercase, so voices don't announce "capital" before each letter.
      [...ANSWER].forEach((c) => {
        const say = new SpeechSynthesisUtterance(c === '3' ? 'three' : c);
        say.rate = 0.8;
        window.speechSynthesis.speak(say);
      });
    });

    help.addEventListener('click', () => {
      const open = helpText.hidden;
      helpText.hidden = !open;
      help.setAttribute('aria-expanded', String(open));
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const given = input.value.trim().toLowerCase().replace(/\s+/g, '');
      status.classList.remove('is-fail');
      if (given === ANSWER) {
        enterFinal();
        status.classList.add('is-pass');
        setTimeout(() => {
          document.getElementById('open-call').scrollIntoView({ behavior: still ? 'auto' : 'smooth' });
        }, 900);
      } else {
        // Like the real thing: wrong answer, new picture.
        status.textContent = '✗ Not quite. Try again.';
        status.classList.add('is-fail');
        seed = Math.floor(Math.random() * 1e9);
        draw(canvas);
      }
    });

    localTime(document.getElementById('space-local'));
  });
})();
