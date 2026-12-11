// wall.js — THE WALL: X-Mas Clash. The page background is a wall being
// painted: a few invisible painters each place one pixel at a time until a
// Christmas sprite is finished, then move on to a free spot. Old
// sprites fade so the wall never fills up. Decoration only: the page reads
// the same without it.

(() => {
  const canvas = document.querySelector('.wall-bg');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  const CELL = 12; // one wall pixel, two of the page's --px
  // Capitals are the poster's flat colours; lowercase letters are the shade
  // of the same hue, used by the detailed sprites for light and shadow.
  const COLORS = {
    R: '#e3202b', r: '#a3121c', G: '#2fd32b', D: '#1a8f2a', Y: '#ffe030', W: '#f6f4ff',
    O: '#f26a1b', B: '#8a4a1c', N: '#5a2f12', T: '#c98a4b', P: '#ff5fb7', C: '#49d6ff',
    E: '#3b6cff', e: '#9cc3ff', V: '#8a4dff', S: '#ffc9a0', s: '#e89c6c',
    L: '#c9c7dd', A: '#8d8aa8', K: '#0c0926',
  };

  // '.' is an empty pixel; letters are COLORS keys.
  // Quick doodles: a few dozen pixels each.
  const SIMPLE = [
    ['....Y....', '....G....', '...GGG...', '...GRG...', '..GGGGG..', '..GYGGG..', '.GGGGGGG.', '.GGGRGGG.', 'GGGGGGGGG', '....B....', '....B....'], // tree
    ['..Y...Y..', '.Y.Y.Y.Y.', '..YYYYY..', 'RRRRYRRRR', 'RRRRYRRRR', 'YYYYYYYYY', 'RRRRYRRRR', 'RRRRYRRRR', 'RRRRYRRRR'], // gift
    ['.RWWR.', 'RW..WR', 'WR..RW', '....WR', '....RW', '....WR', '....RW', '....WR', '....RW', '....WR'], // candy cane
    ['....Y....', '....Y....', '...YYY...', 'YYYYYYYYY', '.YYYYYYY.', '..YYYYY..', '..YYYYY..', '.YYY.YYY.', '.Y.....Y.'], // star
    ['.PP...PP.', 'PPPP.PPPP', 'PPPPPPPPP', 'PPPPPPPPP', '.PPPPPPP.', '..PPPPP..', '...PPP...', '....P....'], // heart
    ['O...O...O', 'OO.OOO.OO', 'OOOOOOOOO', 'OYOOYOOYO', 'OOOOOOOOO'], // crown
    ['C..C..C', '.C.C.C.', '..CCC..', 'CCCCCCC', '..CCC..', '.C.C.C.', 'C..C..C'], // snowflake
    ['......W..', '....RRW..', '...RRRR..', '..RRRRRR.', '..RRRRRR.', '.RRRRRRR.', 'WWWWWWWWW', 'WWWWWWWWW'], // santa hat
    ['OOOBOOOO', 'OOOBOOOO', 'BBBBBBBB', 'OBOOOOBO', 'OBOOOOBO'], // bricks
    ['.DDD.DDD.', 'DGGGDGGGD', 'DGGGGGGGD', '.DGGRGGD.', '..DGRGD..', '.DGGRGGD.', 'DGGGGGGGD', 'DGGGDGGGD', '.DDD.DDD.'], // bow
  ];

  // Finished pieces: shaded, 150 to 200 pixels, the kind a painter spends
  // real time on.
  const DETAILED = [
    [ // Santa
      '.....RRRRRR.....',
      '....RRRRRRRR.WW.',
      '...RRRRRRRRRRWW.',
      '...RRRRRRRRRrW..',
      '..WWWWWWWWWWWW..',
      '..WWWWWWWWWWWW..',
      '..SSSSSSSSSSSS..',
      '..SSKKSSSSKKSS..',
      '..SSKKSSSSKKSS..',
      '..SPSSSssSSSPS..',
      '..WWWSSssSSWWW..',
      '..WWWWWRRWWWWW..',
      '..WWWWWWWWWWWW..',
      '...WWWWWWWWWW...',
      '....WWWWWWWW....',
      '......WWWW......',
    ],
    [ // snowman
      '....VVVVVV....',
      '....VVVVVV....',
      '....YYYYYY....',
      '..VVVVVVVVVV..',
      '...WWWWWWWW...',
      '...WKWWWWKW...',
      '...WWWOOWWW...',
      '...WKWWWWKW...',
      '...WWKKKKWW...',
      '..RRRRRRRRRR..',
      '.WWWWWWWWRRWW.',
      'WWWWWKWWWRRWWW',
      'WWWWWWWWWWWWWW',
      'WWWWWKWWWWWWWW',
      '.WWWWWWWWWWWW.',
      '..LLLLLLLLLL..',
    ],
    [ // decorated tree, lit from the left
      '.......Y.......',
      '......YYY......',
      '.......Y.......',
      '......GGD......',
      '.....GGGDD.....',
      '....GGRGGDD....',
      '.....GGGDD.....',
      '....GGGGDDD....',
      '...GGYGGGDDD...',
      '..GGGGGGCDDDD..',
      '....GGGGDDD....',
      '...GGGGGDDDD...',
      '..GGPGGGGDDYD..',
      '.GGGGGGRGDDDDD.',
      'GGGGGGGGGDDDDDD',
      '......BBN......',
      '......BBN......',
      '.....RRRRR.....',
    ],
    [ // reindeer
      '.N..N......N..N.',
      '.N..N......N..N.',
      '.NNNN......NNNN.',
      '...NN......NN...',
      '...NN......NN...',
      '.TT.BBBBBBBB.TT.',
      '.TTBBBBBBBBBBTT.',
      '...BBBBBBBBBB...',
      '...BWKBBBBWKB...',
      '...BKKBBBBKKB...',
      '...BBBBBBBBBB...',
      '....BTTTTTTB....',
      '....TTTRRTTT....',
      '....TTRRRRTT....',
      '....TTTRRTTT....',
      '.....TTTTTT.....',
    ],
    [ // wrapped gift
      '...YY....YY...',
      '..YYYY..YYYY..',
      '..YY.YYYY.YY..',
      '...YYYYYYYY...',
      'RRRRRRYYrrrrrr',
      'RRRRRRYYrrrrrr',
      'YYYYYYYYYYYYYY',
      '.RRRRRYYrrrrr.',
      '.RRPRRYYrrrrr.',
      '.RRRRRYYrrrrr.',
      '.RRRRRYYrrrrr.',
      '.RRRRRYYrrrrr.',
      '.RRRRRYYrrrrr.',
      '.rrrrrYYrrrrr.',
    ],
    [ // spray can
      '....LL....',
      '...LLLL...',
      '...AAAA...',
      '..LLLLLL..',
      '.CCCCCCEE.',
      '.CCCCCCEE.',
      '.CWCCCCEE.',
      '.CWCCCCEE.',
      '.YYYYYYYY.',
      '.YYPPPPYY.',
      '.YYPPPPYY.',
      '.YYYYYYYY.',
      '.CWCCCCEE.',
      '.CCCCCCEE.',
      '.CCCCCCEE.',
      '.CCCCCCEE.',
      '..AAAAAA..',
    ],
    [ // gingerbread
      '....TTTTTT....',
      '...TTTTTTTT...',
      '...TKTTTTKT...',
      '...TTTTTTTT...',
      '...TTWWWWTT...',
      '....TTTTTT....',
      '.TT.TTTTTT.TT.',
      'TTTTTTRTTTTTTT',
      'WTTTTTTTTTTTTW',
      '.TT.TTGTTT.TT.',
      '....TTTTTT....',
      '....TTRTTT....',
      '...TTTTTTTT...',
      '...TTT..TTT...',
      '..WTTT..TTTW..',
      '..TTT....TTT..',
    ],
    [ // bauble
      '.....AA.....',
      '....YYYY....',
      '....YYYY....',
      '...EEEEEE...',
      '..EEeeEEEE..',
      '.EEeeEEEEEV.',
      '.EEeEEEEEEV.',
      'WWWWWWWWWWWW',
      'EYEEYEEYEEYV',
      'WWWWWWWWWWWW',
      '.EEEEEEEEVV.',
      '.EEEEEEEEVV.',
      '..EEEEEEVV..',
      '...EEEEVV...',
      '.....VV.....',
    ],
    [ // penguin in a scarf
      '....EEEE....',
      '...EEEEEE...',
      '..EEWWWWEE..',
      '..EWKWWKWE..',
      '..EWWOOWWE..',
      '..EEWWWWEE..',
      '.RRRRRRRRRR.',
      '.EEWWWWWWRR.',
      'EEEWWWWWWREE',
      'EEEWWWWWWEEE',
      'EEEWWWWWWEEE',
      '.EEWWWWWWEE.',
      '..EEWWWWEE..',
      '..OOO..OOO..',
    ],
  ];

  // Deal each set like a shuffled deck, so the wall shows every sprite
  // before any repeats (plain random picks gave five baubles in a row).
  function deck(set) {
    let cards = [];
    return () => {
      if (!cards.length) cards = set.slice().sort(() => Math.random() - 0.5);
      return cards.pop();
    };
  }
  const nextDetailed = deck(DETAILED);
  const nextSimple = deck(SIMPLE);

  // Mostly finished pieces, with the odd quick doodle between them.
  function pickSprite() {
    return Math.random() < 0.7 ? nextDetailed() : nextSimple();
  }

  let width = 0;
  let height = 0;
  let pieces = []; // sprites on the wall, oldest first
  let painters = [];
  let frame = 0;

  // The order a person would paint in: one colour at a time, each colour
  // top to bottom, so shapes appear in passes instead of scanlines.
  function strokes(rows) {
    const out = [];
    rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') out.push({ x, y, ch }); }));
    const firstSeen = [...new Set(out.map((p) => p.ch))];
    return out.sort((a, b) => firstSeen.indexOf(a.ch) - firstSeen.indexOf(b.ch) || a.y - b.y || a.x - b.x);
  }

  function overlaps(a, b) {
    return a.x < b.x + b.w + 1 && b.x < a.x + a.w + 1 && a.y < b.y + b.h + 1 && b.y < a.y + a.h + 1;
  }

  // A new sprite on a free patch of wall (40 tries, then anywhere).
  function newPiece() {
    const rows = pickSprite();
    const piece = { w: rows[0].length, h: rows.length, pixels: strokes(rows), placed: 0, alpha: 1, fading: false };
    const cols = Math.max(1, Math.floor(width / CELL) - piece.w);
    const lines = Math.max(1, Math.floor(height / CELL) - piece.h);
    for (let tries = 0; tries < 40; tries += 1) {
      piece.x = Math.floor(Math.random() * cols);
      piece.y = Math.floor(Math.random() * lines);
      if (!pieces.some((other) => overlaps(piece, other))) break;
    }
    pieces.push(piece);
    return piece;
  }

  function newPainter(now) {
    return { piece: newPiece(), next: now + Math.random() * 1500, cursor: null };
  }

  // How many sprites the wall holds before the oldest starts to fade.
  function capacity() {
    return Math.max(5, Math.round((width * height) / 85000));
  }

  function step(now, dt) {
    for (const painter of painters) {
      if (now < painter.next) continue;
      const piece = painter.piece;
      if (piece.placed < piece.pixels.length) {
        painter.cursor = piece.pixels[piece.placed];
        piece.placed += 1;
        // Mostly a steady hand, now and then a pause to think.
        painter.next = now + 70 + Math.random() * 110 + (Math.random() < 0.06 ? 500 : 0);
      } else {
        painter.cursor = null;
        painter.piece = newPiece();
        painter.next = now + 900 + Math.random() * 1600; // step back, pick a new spot
      }
    }
    const done = pieces.filter((p) => !p.fading && p.placed === p.pixels.length);
    if (pieces.length > capacity() && done.length) done[0].fading = true;
    for (const piece of pieces) {
      if (piece.fading) piece.alpha -= dt / 2.5;
    }
    pieces = pieces.filter((p) => p.alpha > 0);
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    for (const piece of pieces) {
      ctx.globalAlpha = Math.max(0, piece.alpha);
      for (let i = 0; i < piece.placed; i += 1) {
        const p = piece.pixels[i];
        ctx.fillStyle = COLORS[p.ch];
        // 1px short each way leaves a mortar line between pixels.
        ctx.fillRect((piece.x + p.x) * CELL, (piece.y + p.y) * CELL, CELL - 1, CELL - 1);
      }
    }
    // The painter's cursor: a bright frame on the pixel just placed.
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    for (const painter of painters) {
      if (!painter.cursor) continue;
      ctx.strokeRect((painter.piece.x + painter.cursor.x) * CELL - 1, (painter.piece.y + painter.cursor.y) * CELL - 1, CELL + 1, CELL + 1);
    }
  }

  let last = 0;
  function tick(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    step(now, dt);
    draw();
    frame = requestAnimationFrame(tick);
  }

  function reset() {
    cancelAnimationFrame(frame);
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
    pieces = [];
    painters = [];
    if (reduced.matches) {
      // Reduced motion: a finished wall, nothing moving.
      for (let i = 0; i < capacity(); i += 1) {
        const piece = newPiece();
        piece.placed = piece.pixels.length;
      }
      draw();
      return;
    }
    // Start with part of the wall already painted, so it is never blank.
    for (let i = 0; i < Math.floor(capacity() / 2); i += 1) {
      const piece = newPiece();
      piece.placed = piece.pixels.length;
    }
    const now = performance.now();
    const count = Math.max(2, Math.min(6, Math.round(width / 300)));
    for (let i = 0; i < count; i += 1) painters.push(newPainter(now));
    last = now;
    frame = requestAnimationFrame(tick);
  }

  // Phone browsers fire resize when the address bar hides; only a change in
  // width means the wall really has a new shape.
  window.addEventListener('resize', () => { if (window.innerWidth !== width) reset(); });
  reduced.addEventListener('change', reset);
  // Stop painting while the tab is hidden.
  document.addEventListener('visibilitychange', () => {
    cancelAnimationFrame(frame);
    if (!document.hidden && !reduced.matches) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  });

  reset();
})();
