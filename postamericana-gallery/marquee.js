// marquee.js — #PostAmericana: Circus Maximus. The TV's "Title ◆ Artist"
// as a circus marquee above the set: every letter is lit bulbs on a 5 x 7 dot-matrix
// grid (no font), drawn on a canvas inside a bulb-studded red frame. Each new
// title scrolls in from the right and keeps stepping left, one bulb column at
// a time. It follows the TV through tv.js's `tv:tuned` event (detail =
// channel, or null for no picture). The same bulb board also lights any
// element marked data-bulbs (the event stats), scrolling the same way.

(() => {
  const COLS = 80; // bulbs across; the board is 7 bulbs tall plus one above and below
  const ROWS = 9;
  const STEP_MS = 60; // one column per step when scrolling
  const GAP = 8; // blank columns between loops
  const IDLE_TEXT = 'Tuning in';

  // 5 x 7 glyphs, rows top to bottom, 1 = lit.
  const GLYPHS = {
    'A': '01110100011000111111100011000110001', 'B': '11110100011000111110100011000111110', 'C': '01110100011000010000100001000101110', 'D': '11100100101000110001100011001011100',
    'E': '11111100001000011110100001000011111', 'F': '11111100001000011110100001000010000', 'G': '01110100011000010111100011000101111', 'H': '10001100011000111111100011000110001',
    'I': '01110001000010000100001000010001110', 'J': '00111000100001000010000101001001100', 'K': '10001100101010011000101001001010001', 'L': '10000100001000010000100001000011111',
    'M': '10001110111010110101100011000110001', 'N': '10001100011100110101100111000110001', 'O': '01110100011000110001100011000101110', 'P': '11110100011000111110100001000010000',
    'Q': '01110100011000110001101011001001101', 'R': '11110100011000111110101001001010001', 'S': '01111100001000001110000010000111110', 'T': '11111001000010000100001000010000100',
    'U': '10001100011000110001100011000101110', 'V': '10001100011000110001100010101000100', 'W': '10001100011000110101101011010101010', 'X': '10001100010101000100010101000110001',
    'Y': '10001100011000101010001000010000100', 'Z': '11111000010001000100010001000011111', '0': '01110100011001110101110011000101110', '1': '00100011000010000100001000010001110',
    '2': '01110100010000100010001000100011111', '3': '11111000100010000010000011000101110', '4': '00010001100101010010111110001000010', '5': '11111100001111000001000011000101110',
    '6': '00110010001000011110100011000101110', '7': '11111000010001000100010000100001000', '8': '01110100011000101110100011000101110', '9': '01110100011000101111000010001001100',
    '.': '00000000000000000000000000110001100', ',': '00000000000000000000011000010001000', '!': '00100001000010000100001000000000100', '?': '01110100010000100010001000000000100',
    "'": '01100001000100000000000000000000000', '"': '01010010100101000000000000000000000', '-': '00000000000000011111000000000000000', ':': '00000011000110000000011000110000000',
    ';': '00000011000110000000011000010001000', '&': '01100100101010001000101011001001101', '(': '00010001000100001000010000010000010', ')': '01000001000001000010000100010001000',
    '/': '00000000010001000100010001000000000', '#': '01010010101111101010111110101001010', '+': '00000001000010011111001000010000000', '*': '00000001001010101110101010010000000',
    '=': '00000000001111100000111110000000000', '$': '00100011111010001110001011111000100', '%': '11000110010001000100010001001100011', '@': '01110100010000101101101011010101110',
    '_': '00000000000000000000000000000011111', '<': '00010001000100010000010000010000010', '>': '01000001000001000001000100010001000', '\u25c6': '00000001000111011111011100010000000',
  };

  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Text to bulb columns (7 bits each). Accents are stripped, letters
  // uppercased, and anything without a glyph is dropped.
  function columns(text) {
    const clean = text.normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[–—]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
      .toUpperCase();
    const cols = [];
    for (const ch of clean) {
      if (ch === ' ') {
        cols.push(0, 0, 0);
        continue;
      }
      const glyph = GLYPHS[ch];
      if (!glyph) continue;
      for (let c = 0; c < 5; c += 1) {
        let bits = 0;
        for (let r = 0; r < 7; r += 1) if (glyph[r * 5 + c] === '1') bits |= 1 << r;
        cols.push(bits);
      }
      cols.push(0);
    }
    if (cols.length) cols.pop();
    return cols;
  }

  // A lit bulb (with glow, drawn larger than its cell) or a dark one.
  function bulb(size, lit) {
    const c = document.createElement('canvas');
    c.width = c.height = Math.max(1, Math.ceil(size));
    const ctx = c.getContext('2d');
    const r = size / 2;
    const g = ctx.createRadialGradient(r, r, 0, r, r, r);
    if (lit) {
      g.addColorStop(0, '#fffbe6');
      g.addColorStop(0.3, '#ffd36b');
      g.addColorStop(0.62, 'rgba(240, 138, 28, 0.5)');
      g.addColorStop(1, 'rgba(240, 138, 28, 0)');
    } else {
      g.addColorStop(0, '#4a3523');
      g.addColorStop(0.4, '#2c2016');
      g.addColorStop(0.46, 'rgba(23, 18, 13, 0)');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    return c;
  }

  // A bulb board on a canvas: `cols` x ROWS bulbs, lit wherever bitsAt(col)
  // has the row's bit set. Redraws itself on resize.
  function makeBoard(canvas, cols, bitsAt) {
    const ctx = canvas.getContext('2d');
    let sprites = null;
    let pitch = 0;

    function draw() {
      if (!sprites) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const glow = (sprites.on.width - pitch) / 2;
      for (let c = 0; c < cols; c += 1) {
        const bits = bitsAt(c);
        for (let r = 0; r < ROWS; r += 1) {
          const row = r - 1;
          const x = c * pitch;
          const y = r * pitch;
          if (row >= 0 && row < 7 && bits & (1 << row)) ctx.drawImage(sprites.on, x - glow, y - glow);
          else ctx.drawImage(sprites.off, x, y);
        }
      }
    }

    new ResizeObserver(() => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      pitch = canvas.width / cols;
      sprites = { on: bulb(pitch * 1.7, true), off: bulb(pitch, false) };
      draw();
    }).observe(canvas);
    return draw;
  }

  // The TV's marquee: scrolls each channel's title and artist.
  function mountMarquee(tv) {
    const board = document.createElement('a');
    board.className = 'tv-marquee neon-sign';
    board.target = '_blank';
    board.rel = 'noopener';
    const label = document.createElement('span');
    label.className = 'sr-only';
    const canvas = document.createElement('canvas');
    canvas.className = 'bulb-text';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.aspectRatio = `${COLS} / ${ROWS}`;
    board.append(canvas, label);
    tv.before(board);

    let text = [];
    let offset = 0;
    let timer = 0;

    const scrolling = () => !still && text.length > 0;

    const draw = makeBoard(canvas, COLS, (col) => {
      if (!scrolling()) {
        const start = Math.floor((COLS - Math.min(text.length, COLS)) / 2);
        return text[col - start] || 0;
      }
      const loop = text.length + GAP;
      return text[(((col + offset) % loop) + loop) % loop] || 0;
    });

    function show(message, href) {
      text = columns(message);
      if (still && text.length > COLS) text = columns(`${message.slice(0, Math.floor(COLS / 6) - 3)}...`);
      offset = -COLS; // scroll in from the right
      label.textContent = href ? `${message}, view on Teia` : message;
      if (href) board.href = href;
      else board.removeAttribute('href');
      clearInterval(timer);
      // A work's title holds the TV on its channel until it has scrolled all
      // the way through (tv.js waits for `marquee:done` when this is 'busy').
      const done = () => {
        tv.dataset.marquee = 'done';
        tv.dispatchEvent(new CustomEvent('marquee:done'));
      };
      if (scrolling()) {
        const pass = COLS + text.length;
        let stepped = 0;
        if (href) tv.dataset.marquee = 'busy';
        timer = setInterval(() => {
          if (document.hidden) return;
          offset += 1;
          stepped += 1;
          if (href && stepped === pass) done();
          draw();
        }, STEP_MS);
      } else {
        done();
      }
      draw();
    }

    let current = '';
    function tune(ch) {
      const message = ch && (ch.title || ch.artist)
        ? [ch.title, ch.artist].filter(Boolean).join(' ◆ ')
        : IDLE_TEXT;
      if (message === current) return;
      current = message;
      show(message, (ch && ch.href) || '');
    }

    tv.addEventListener('tv:tuned', (e) => tune(e.detail));
    tune(null);
  }

  // Sign boards: an element with data-bulbs shows its text in bulbs,
  // scrolling left in a loop like the TV marquee (still and centred under
  // reduced motion). Signs in one data-bulb-group share a board width
  // (data-bulb-cols, or fitted to the longest text), so their bulbs match.
  const SIGN_MIN_COLS = 30;

  function mountSigns(group) {
    const signs = [...group.querySelectorAll('[data-bulbs]')];
    const texts = signs.map((el) => columns(el.dataset.bulbs || el.textContent));
    const cols = Number(group.dataset.bulbCols) || Math.max(SIGN_MIN_COLS, ...texts.map((t) => t.length + 4));
    signs.forEach((el, i) => {
      const text = texts[i];
      const message = el.dataset.bulbs || el.textContent;
      const label = document.createElement('span');
      label.className = 'sr-only';
      label.textContent = message;
      const canvas = document.createElement('canvas');
      canvas.className = 'bulb-text';
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.aspectRatio = `${cols} / ${ROWS}`;
      el.replaceChildren(canvas, label);

      const start = Math.floor((cols - text.length) / 2);
      const loop = text.length + GAP + Math.floor(cols / 2);
      let offset = -cols + i * 7; // staggered so the signs don't scroll in step
      const draw = makeBoard(canvas, cols, (col) => {
        if (still) return text[col - start] || 0;
        return text[(((col + offset) % loop) + loop) % loop] || 0;
      });
      if (still) return;
      setInterval(() => {
        if (document.hidden) return;
        offset += 1;
        draw();
      }, STEP_MS);
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-tv]').forEach(mountMarquee);
    document.querySelectorAll('[data-bulb-group]').forEach(mountSigns);
  });
})();
