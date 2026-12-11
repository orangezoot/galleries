// vines.js — pothos (money plant) vines, grown fresh on every page load.
//
// Any element with data-vines="page | hug | frame | corner | sprig | drape |
// garland" gets an SVG overlay of stems, heart-shaped leaves and curling
// tendrils. Each work in #gallery gets a few leaves of its own, drawn when
// it scrolls into view. The paper, the torn edges and the op art behind [data-opart]
// are rolled per load too.
// Everything is seeded: add ?seed=123 to the URL to pin one.

(function () {
  'use strict';

  // ---- Leaf artwork, in a unit box: stalk at 0,0, tip at 0,1.14 ----

  const LEAF = 'M0 0C-.18-.2-.56-.14-.54.26C-.52.6-.2.8 0 1.14C.2.8.52.6.54.26C.56-.14.18-.2 0 0Z';
  const GLOSS = 'M0 0C.18-.2.56-.14.54.26C.52.6.2.8 0 1.14Z';
  const RIB = 'M0 .03Q.04 .6 0 1.1';
  const VEINS = 'M0 .2Q-.24 .24-.4 .42M.01 .2Q.25 .24.41 .42M.01 .46Q-.18 .52-.3 .7M.02 .46Q.2 .52.31 .7';
  const SPLASHES = [
    'M-.1 .14Q-.38 .18-.43 .46Q-.26 .28-.1 .14Z',
    'M.12 .4Q.35 .45.36 .68Q.2 .56.12 .4Z',
    'M-.08 .6Q-.25 .68-.2 .88Q-.1 .76-.08 .6Z',
    'M.1 .07Q.34 0 .45 .22Q.26 .13.1 .07Z',
    'M-.06 .34Q-.3 .44-.34 .64Q-.16 .5-.06 .34Z',
  ];
  // The last one is the young, lime leaf used near growing tips.
  const LEAVES = [
    { fill: '#2f7d32', edge: '#1d5524', splash: [0, 1] },
    { fill: '#3f9338', edge: '#24632a', splash: [2, 3] },
    { fill: '#37883a', edge: '#1f5a26', splash: [] },
    { fill: '#56a544', edge: '#2c6e2c', splash: [0, 1, 2, 3, 4] },
    { fill: '#a3d155', edge: '#5f9632', splash: [] },
  ];
  const YOUNG = LEAVES.length - 1;

  function defs() {
    const leaves = LEAVES.map((leaf, i) => {
      const splash = leaf.splash.map((n) => SPLASHES[n]).join('');
      return (
        `<g id="vl-${i}">` +
        `<path d="${LEAF}" fill="${leaf.fill}" stroke="${leaf.edge}" stroke-width=".04" stroke-linejoin="round"/>` +
        `<path d="${GLOSS}" fill="#fff" opacity=".14"/>` +
        (splash ? `<path d="${splash}" fill="#eef5c0" opacity=".8"/>` : '') +
        `<path d="${VEINS}" fill="none" stroke="${leaf.edge}" stroke-width=".018" opacity=".55"/>` +
        `<path d="${RIB}" fill="none" stroke="#d6eaa2" stroke-width=".035" stroke-linecap="round"/>` +
        '</g>'
      );
    });
    return `<defs><path id="vl-s" d="${LEAF}"/>${leaves.join('')}</defs>`;
  }

  // ---- Maths ----

  function mulberry32(a) {
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const f = (n) => +n.toFixed(1);
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

  // Adds in-between points pushed sideways, so a straight leg meanders.
  function wobble(pts, rng, gap, amp) {
    const out = [pts[0]];
    for (let i = 1; i < pts.length; i += 1) {
      const a = pts[i - 1];
      const b = pts[i];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const len = Math.hypot(dx, dy) || 1;
      const extra = Math.floor(len / gap);
      for (let j = 1; j <= extra; j += 1) {
        const t = j / (extra + 1);
        const off = (rng() * 2 - 1) * amp;
        out.push([a[0] + dx * t - (dy / len) * off, a[1] + dy * t + (dx / len) * off]);
      }
      out.push(b);
    }
    return out;
  }

  function catmull(p0, p1, p2, p3, t) {
    return (
      0.5 *
      (2 * p1 +
        (p2 - p0) * t +
        (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t +
        (3 * p1 - p0 - 3 * p2 + p3) * t * t * t)
    );
  }

  // The same Catmull-Rom curve twice: as a path for drawing, and as a
  // polyline with running length for placing leaves along it.
  function curve(pts) {
    const n = pts.length;
    const line = [{ x: pts[0][0], y: pts[0][1], s: 0 }];
    let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
    for (let i = 0; i < n - 1; i += 1) {
      const p0 = pts[Math.max(i - 1, 0)];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[Math.min(i + 2, n - 1)];
      d +=
        `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ` +
        `${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ` +
        `${f(p2[0])} ${f(p2[1])}`;
      const steps = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 4));
      for (let j = 1; j <= steps; j += 1) {
        const t = j / steps;
        const x = catmull(p0[0], p1[0], p2[0], p3[0], t);
        const y = catmull(p0[1], p1[1], p2[1], p3[1], t);
        const prev = line[line.length - 1];
        line.push({ x, y, s: prev.s + Math.hypot(x - prev.x, y - prev.y) });
      }
    }
    return { d, line, length: line[line.length - 1].s };
  }

  // Point and unit tangent at distance s along a polyline.
  function at(line, s) {
    let lo = 1;
    let hi = line.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (line[mid].s < s) lo = mid + 1;
      else hi = mid;
    }
    const a = line[lo - 1];
    const b = line[lo];
    const span = b.s - a.s || 1;
    const t = clamp((s - a.s) / span, 0, 1);
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      tx: (b.x - a.x) / span,
      ty: (b.y - a.y) / span,
    };
  }

  // A tendril: a spiral that tightens as it goes.
  function tendril(x, y, angle, radius, rng) {
    const turn = rng() < 0.5 ? 0.5 : -0.5;
    const steps = 22 + Math.floor(rng() * 8);
    let d = `M${f(x)} ${f(y)}`;
    for (let i = 0; i < steps; i += 1) {
      const step = radius * (1 - (i / steps) * 0.9) * 0.5;
      angle += turn;
      x += Math.cos(angle) * step;
      y += Math.sin(angle) * step;
      d += `L${f(x)} ${f(y)}`;
    }
    return d;
  }

  // ---- One strand: stem, leaves, tendrils ----

  // Which way is out of a w by h box, from the edge nearest to p.
  function awayFrom([w, h], p) {
    const edges = [
      [p.y, 0, -1.2],
      [h - p.y, 0, 1.2],
      [p.x, -1.2, 0],
      [w - p.x, 1.2, 0],
    ];
    const nearest = edges.reduce((a, b) => (Math.abs(b[0]) < Math.abs(a[0]) ? b : a));
    return [nearest[1], nearest[2]];
  }

  function grow(strand, size, rng, out) {
    // `fixed` strands already meander, and have branches pinned to their points.
    const pts = strand.fixed ? strand.pts : wobble(strand.pts, rng, size * 1.9, size * 0.3);
    const { d, line, length } = curve(pts);
    const delay = strand.delay || 0;
    const time = clamp(length / 380, 0.6, 2.6);
    const scale = strand.leaf || 1;

    out.stems.push(
      `<path class="vine-stem" pathLength="1" d="${d}" stroke-width="${f(size * 0.085 * scale)}" ` +
        `style="--d:${f(delay)}s;--t:${f(time)}s"/>`
    );
    out.shadows.push(`<path d="${d}" fill="none" stroke="#000" stroke-width="${f(size * 0.085 * scale)}"/>`);

    let fine = '';
    let s = size * 0.4;
    let side = rng() < 0.5 ? 1 : -1;
    while (s < length - size * 0.1) {
      const p = at(line, s);
      // 0 at the growing tip, 1 on mature stem.
      const age = Math.min(1, (length - s) / (size * 4.5));
      const leaf = size * scale * (0.48 + 0.52 * age) * (0.78 + rng() * 0.42);
      // Out to one side, a little forward, and hanging down (or, round a
      // card, leaning away from it).
      const lean = strand.away ? awayFrom(strand.away, p) : [0, 0.6];
      let dx = -p.ty * side * 0.9 + p.tx * 0.4 + lean[0];
      let dy = p.tx * side * 0.9 + p.ty * 0.4 + lean[1];
      const len = Math.hypot(dx, dy) || 1;
      dx /= len;
      dy /= len;
      const stalk = leaf * (0.16 + rng() * 0.26);
      const bx = p.x + dx * stalk;
      const by = p.y + dy * stalk;
      const turn = (Math.atan2(dy, dx) * 180) / Math.PI - 90 + (rng() - 0.5) * 34;
      const kind = age < 0.4 ? YOUNG : Math.floor(rng() * YOUNG);
      const flip = rng() < 0.5 ? -1 : 1;
      const place = `translate(${f(bx)} ${f(by)}) rotate(${f(turn)}) scale(${f(flip * leaf)} ${f(leaf)})`;
      const style =
        `--d:${f(delay + (s / length) * time)}s;` +
        `--t:${f(3.4 + rng() * 3)}s;--p:${f(-rng() * 6)}s`;

      fine += `M${f(p.x)} ${f(p.y)}L${f(bx)} ${f(by)}`;
      out.leaves.push(`<g transform="${place}"><use class="vine-leaf" href="#vl-${kind}" style="${style}"/></g>`);
      out.shadows.push(`<g transform="${place}"><use class="vine-leaf" href="#vl-s" style="${style}"/></g>`);

      s += size * scale * (0.46 + rng() * 0.5) * (strand.sparse || 1);
      side = -side;
    }

    const tip = at(line, length);
    fine += tendril(tip.x, tip.y, Math.atan2(tip.ty, tip.tx), size * 0.34, rng);
    for (let n = Math.floor(length / (size * 9)); n > 0; n -= 1) {
      const p = at(line, length * (0.15 + rng() * 0.7));
      const out90 = Math.atan2(p.ty, p.tx) + (rng() < 0.5 ? 1.2 : -1.2);
      fine += tendril(p.x, p.y, out90, size * (0.28 + rng() * 0.2), rng);
    }
    out.stems.push(
      `<path class="vine-fine" d="${fine}" stroke-width="${f(Math.max(1, size * 0.04))}" ` +
        `style="--d:${f(delay + time * 0.5)}s"/>`
    );
  }

  // ---- Where the strands go, per host box ----

  // A top runner plus strands hanging off it.
  function hanging(w, rng, size, hangs) {
    const strands = [
      {
        pts: [
          [-30, 4 + rng() * 8],
          [w * 0.25, 4 + rng() * 14],
          [w * 0.5, rng() * 8],
          [w * 0.75, 4 + rng() * 14],
          [w + 30, 2 + rng() * 8],
        ],
        leaf: 0.9,
      },
    ];
    hangs.forEach(([x, len, leaf]) => {
      const drift = () => (rng() - 0.5) * size;
      strands.push({
        pts: [
          [x, 5],
          [x + drift(), len * 0.35],
          [x + drift(), len * 0.7],
          [x + drift(), len],
        ],
        leaf,
        delay: 0.3 + (x / w) * 1.6,
      });
    });
    return strands;
  }

  function shortHangs(w, rng, min, max) {
    const hangs = [];
    const count = Math.max(2, Math.round(w / 240));
    for (let i = 0; i < count; i += 1) {
      hangs.push([w * (0.1 + (0.8 * (i + rng())) / count), min + rng() * (max - min), 0.75]);
    }
    return hangs;
  }

  const LAYOUTS = {
    // Across the top of the page and down both edges, as a run of short
    // branching clumps with bare stretches between them. `gaps` are the
    // vertical spans to leave alone (sections with side vines of their own).
    page(w, h, rng, gaps = []) {
      const wide = w >= 700;
      const size = wide ? 30 : 18;
      const sparse = wide ? 1.15 : 1.5;
      const inset = wide ? clamp((w - 1120) / 5, 10, 60) : 1;
      const longest = wide ? 400 : 240;
      const strands = hanging(w, rng, size, []);
      strands[0].sparse = sparse;
      // A side stem off `node`: out to one side (dir 1 is into the page)
      // and down, sometimes with a smaller one off itself.
      const sprout = (node, dir, len, depth) => {
        const reach = len * (0.35 + rng() * 0.3) * dir;
        const pts = [
          node,
          [node[0] + reach * 0.6, node[1] + len * 0.35],
          [node[0] + reach, node[1] + len * 0.75],
          [node[0] + reach * (0.8 + rng() * 0.3), node[1] + len],
        ];
        strands.push({ pts, sparse, leaf: depth ? 0.65 : 0.8, delay: 0.7 + depth * 0.4 });
        if (!depth && rng() < (wide ? 0.6 : 0.3)) sprout(pts[2], rng() < 0.5 ? dir : -dir, len * 0.55, 1);
      };
      let from = 0;
      [...gaps, [h, h]].forEach(([stop, resume]) => {
        const floor = stop - size * 2;
        [inset, w - inset].forEach((x) => {
          const inward = x < w / 2 ? 1 : -1;
          let y = from;
          for (;;) {
            const end = y + longest * (0.5 + rng() * 0.5);
            if (end > floor) break;
            // From the top runner, or in from off the page.
            const pts = [y ? [x - inward * (inset + size), y] : [x, 6]];
            const nodes = Math.max(2, Math.round((end - y) / 80));
            for (let i = 1; i <= nodes; i += 1) pts.push([x + (rng() - 0.5) * size, y + ((end - y) * i) / nodes]);
            strands.push({ pts, fixed: true, sparse, delay: 0.3 });
            for (let n = (wide ? 2 : 1) + Math.floor(rng() * 2); n > 0; n -= 1) {
              const node = pts[1 + Math.floor(rng() * (nodes - 1))];
              const len = Math.min(longest * (0.25 + rng() * 0.25), floor - node[1]);
              if (len > size * 2) sprout(node, rng() < 0.75 ? inward : -inward, len, 0);
            }
            y = end + longest * (0.5 + rng() * 0.9);
          }
        });
        from = resume;
      });
      return { size, strands };
    },

    // Hugs a card: wraps round one corner (two opposite ones on a wide
    // card), just outside the edge, with the leaves leaning away from it.
    hug(w, h, rng) {
      const size = clamp(Math.min(w, h) * 0.12, 15, 24);
      const out = size * 0.3;
      const first = Math.floor(rng() * 4);
      const corners = w < 420 ? [first] : [first, 3 - first];
      const strands = corners.map((corner, i) => {
        const sx = corner % 2 ? -1 : 1;
        const sy = corner < 2 ? 1 : -1;
        const cx = sx > 0 ? 0 : w;
        const cy = sy > 0 ? 0 : h;
        const along = Math.min(w * (0.25 + rng() * 0.3), 240);
        const down = Math.min(h * (0.35 + rng() * 0.4), 200);
        const pts = [
          [cx + sx * along, cy - sy * out],
          [cx + sx * along * 0.5, cy - sy * out * 1.4],
          [cx - sx * out, cy - sy * out],
          [cx - sx * out * 1.4, cy + sy * down * 0.5],
          [cx - sx * out, cy + sy * down],
        ];
        if (rng() < 0.5) pts.reverse();
        return { pts, away: [w, h], delay: i * 0.4 };
      });
      return { size, strands };
    },

    // Round one work in the gallery: short cuttings tucked round two or
    // three of its corners, one arm along each edge.
    tile(w, h, rng) {
      const size = clamp(w * 0.08, 10, 16);
      const out = size * 0.35;
      const corners = [0, 1, 2, 3];
      for (let drop = rng() < 0.3 ? 1 : 2; drop > 0; drop -= 1) corners.splice(Math.floor(rng() * corners.length), 1);
      const strands = corners.map((corner, i) => {
        const sx = corner % 2 ? -1 : 1;
        const sy = corner < 2 ? 1 : -1;
        const cx = sx > 0 ? 0 : w;
        const cy = sy > 0 ? 0 : h;
        const along = w * (0.06 + rng() * 0.28);
        const down = h * (0.06 + rng() * 0.28);
        const pts = [
          [cx + sx * along, cy - sy * out],
          [cx + sx * along * 0.5, cy - sy * out * 1.4],
          [cx - sx * out, cy - sy * out],
          [cx - sx * out * 1.4, cy + sy * down * 0.5],
          [cx - sx * out, cy + sy * down],
        ];
        if (rng() < 0.5) pts.reverse();
        return { pts, fixed: true, away: [w, h], sparse: 1.8, delay: i * 0.25 };
      });
      return { size, strands };
    },

    // Wraps a picture: over the top with a short trail down each side, and
    // round the bottom-right corner.
    frame(w, h) {
      const o = Math.min(w * 0.07, 28);
      return {
        size: clamp(w * 0.085, 22, 38),
        strands: [
          {
            pts: [
              [-o * 1.2, h * 0.2],
              [-o * 0.6, h * 0.07],
              [w * 0.12, -o * 0.5],
              [w * 0.5, o * 0.3],
              [w * 0.9, -o * 0.4],
              [w + o * 0.5, h * 0.1],
              [w + o * 0.2, h * 0.3],
            ],
          },
          {
            pts: [
              [w + o * 0.9, h * 0.86],
              [w + o * 0.3, h - o * 0.2],
              [w * 0.74, h + o * 0.5],
              [w * 0.45, h + o * 0.1],
            ],
            delay: 0.5,
          },
        ],
      };
    },

    // Grows behind a picture, peeking out round its top-right and
    // bottom-left corners (the overlay sits under the image).
    corner(w, h) {
      const size = clamp(w * 0.075, 20, 32);
      return {
        size,
        strands: [
          {
            pts: [
              [w * 0.42, -size * 0.2],
              [w * 0.74, -size * 0.5],
              [w + size * 0.25, -size * 0.3],
              [w + size * 0.45, h * 0.3],
              [w + size * 0.25, h * 0.64],
            ],
          },
          {
            pts: [
              [-size * 0.4, h * 0.42],
              [-size * 0.3, h * 0.8],
              [-size * 0.15, h + size * 0.25],
              [w * 0.3, h + size * 0.4],
            ],
            delay: 0.6,
          },
        ],
      };
    },

    // A cutting tucked behind the top-right corner of a card.
    sprig(w, h) {
      const drop = Math.min(h * 0.7, 170);
      return {
        size: 22,
        strands: [
          {
            pts: [
              [w + 12, -16],
              [w - 6, 8],
              [w + 5, drop * 0.5],
              [w - 5, drop],
            ],
          },
          {
            pts: [
              [w + 12, -16],
              [w * 0.82, -5],
              [w * 0.62, 6],
            ],
            leaf: 0.85,
            delay: 0.3,
          },
        ],
      };
    },

    // Over the top of a section, with long strands down both sides.
    drape(w, h, rng) {
      const wide = w >= 700;
      const size = wide ? 32 : 22;
      // Side strands stay in the section's side padding, clear of the text.
      const x = wide ? clamp(w / 2 - 610, 12, 56) : 3;
      const long = wide ? Math.min(h * 0.72, 620) : Math.min(h * 0.2, 150);
      const hangs = shortHangs(w, rng, wide ? 50 : 26, wide ? 120 : 58);
      hangs.push([x, long, 1], [w - x, long * (0.45 + rng() * 0.3), 1]);
      return { size, strands: hanging(w, rng, size, hangs) };
    },

    // Along a top edge, with short strands hanging off it.
    garland(w, h, rng) {
      const wide = w >= 700;
      const size = wide ? 28 : 20;
      return { size, strands: hanging(w, rng, size, shortHangs(w, rng, wide ? 30 : 22, wide ? 86 : 52)) };
    },
  };

  // ---- Paper: grain, cloudy mottling and stray fibres, as a seamless tile ----

  // Mottling and fibres are drawn again one tile over in every direction,
  // so whatever runs off one edge comes back in on the opposite one.
  function paper(seed) {
    const T = 900;
    const rng = mulberry32(seed ^ 0x51ed270b);
    let clouds = '';
    for (let i = 0; i < 16; i += 1) {
      const fill = rng() < 0.7 ? 'd' : 'l';
      clouds +=
        `<circle cx='${f(rng() * T)}' cy='${f(rng() * T)}' r='${f(110 + rng() * 190)}' ` +
        `fill='url(#${fill})' opacity='${(0.05 + rng() * 0.08).toFixed(2)}'/>`;
    }
    let fibres = '';
    for (let i = 0; i < 150; i += 1) {
      const a = rng() * Math.PI * 2;
      const len = 4 + rng() * 15;
      const bend = (rng() - 0.5) * 9;
      fibres +=
        `M${f(rng() * T)} ${f(rng() * T)}q${f((Math.cos(a) * len) / 2 + bend)} ${f((Math.sin(a) * len) / 2 - bend)} ` +
        `${f(Math.cos(a) * len)} ${f(Math.sin(a) * len)}`;
    }
    let wrapped = '';
    [-T, 0, T].forEach((x) => {
      [-T, 0, T].forEach((y) => {
        if (x || y) wrapped += `<use href='#t' x='${x}' y='${y}'/>`;
      });
    });
    return (
      `<svg xmlns='http://www.w3.org/2000/svg' width='${T}' height='${T}'>` +
      "<radialGradient id='d'><stop stop-color='#7a6238'/><stop offset='1' stop-color='#7a6238' stop-opacity='0'/></radialGradient>" +
      "<radialGradient id='l'><stop stop-color='#fff'/><stop offset='1' stop-color='#fff' stop-opacity='0'/></radialGradient>" +
      `<filter id='g' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='${(0.7 + rng() * 0.25).toFixed(2)}' numOctaves='2' seed='${Math.floor(rng() * 9999)}' stitchTiles='stitch'/>` +
      "<feColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .07 0 0 0 0'/></filter>" +
      `<g id='t'>${clouds}<path d='${fibres}' fill='none' stroke='#6b5330' stroke-opacity='.2' stroke-width='.7' stroke-linecap='round'/></g>` +
      `${wrapped}<rect width='${T}' height='${T}' filter='url(#g)'/>` +
      '</svg>'
    );
  }

  // ---- Op art for the Fountain section: white line patterns on black ----

  // One pattern in a square of side s centred on cx, cy.
  function pattern(kind, cx, cy, s, colour, rng) {
    const pitch = 8 + rng() * 6;
    let d = '';
    if (kind === 'squares') {
      for (let o = pitch / 4; o < 50 - pitch / 4; o += pitch) d += `M${f(o)} ${f(o)}h${f(100 - 2 * o)}v${f(100 - 2 * o)}h${f(2 * o - 100)}z`;
    } else if (kind === 'steps') {
      // nested three-step staircases
      for (let o = -100; o < 100; o += pitch) {
        d += `M${f(-o)} ${f(100 - o)}`;
        [[33.3, 100], [33.3, 66.7], [66.7, 66.7], [66.7, 33.3], [100, 33.3], [100, 0]].forEach(([x, y]) => {
          d += `L${f(x - o)} ${f(y - o)}`;
        });
      }
    } else if (kind === 'stripes') {
      for (let o = -100; o < 100; o += pitch) d += `M${f(o)} 0l100 100`;
    } else {
      // ripples, with a drop falling into them
      for (let r = pitch; r < 50 - pitch / 4; r += pitch) d += `M${f(50 - r)} 50a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0`;
      d += 'M50 41c2.6 3.4 4 5.4 4 7.4a4 4 0 0 1-8 0c0-2 1.4-4 4-7.4z';
    }
    const turn = kind === 'ripples' ? 0 : Math.floor(rng() * 4) * 90;
    return (
      `<svg x="${f(cx - s / 2)}" y="${f(cy - s / 2)}" width="${f(s)}" height="${f(s)}" viewBox="0 0 100 100">` +
      `<path d="${d}" transform="rotate(${turn} 50 50)" fill="none" stroke="${colour}" stroke-width="${f(pitch / 2)}"/></svg>`
    );
  }

  // A ribbon: a bundle of parallel grey lines that crosses the section in
  // straight runs joined by 90° turns, like a maze path. It always moves
  // forward along one axis and jogs sideways on the other, so it never
  // crosses itself.
  function ribbon(w, h, rng) {
    const narrow = w < 700;
    const lines = 4 + Math.floor(rng() * (narrow ? 2 : 4));
    const pitch = narrow ? 6 + rng() * 3 : 8 + rng() * 6;
    const width = lines * pitch;
    // Heading down the section, or across it. Points are [along, across].
    const down = narrow || rng() < 0.4;
    const span = down ? h : w;
    const room = down ? w : h;
    let along = -width;
    let across = room * (0.15 + rng() * 0.7);
    const walk = [[along, across]];
    while (along < span + width) {
      along += width * 1.5 + rng() * (narrow ? 160 : 320);
      walk.push([along, across]);
      if (along >= span + width) break;
      // Jog to somewhere else on the section, far enough to fit the turn.
      let to = across < room / 2 ? room - width : width;
      for (let tries = 0; tries < 6; tries += 1) {
        const spot = width + rng() * (room - width * 2);
        if (Math.abs(spot - across) >= width * 1.5) {
          to = spot;
          break;
        }
      }
      across = to;
      walk.push([along, across]);
    }
    const pts = walk.map(([a, c]) => (down ? [c, a] : [a, c]));
    // Each line is the walk shifted sideways; at a corner the shift is the
    // sum of the two runs' normals, which keeps the bundle parallel.
    const normal = (a, b) => {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
    };
    let d = '';
    for (let k = 0; k < lines; k += 1) {
      const shift = (k - (lines - 1) / 2) * pitch;
      pts.forEach((p, i) => {
        const before = i ? normal(pts[i - 1], p) : [0, 0];
        const after = i < pts.length - 1 ? normal(p, pts[i + 1]) : [0, 0];
        d += `${i ? 'L' : 'M'}${f(p[0] + (before[0] + after[0]) * shift)} ${f(p[1] + (before[1] + after[1]) * shift)}`;
      });
    }
    const grey = Math.round(58 + rng() * 26);
    return `<path d="${d}" fill="none" stroke="rgb(${grey},${grey},${grey})" stroke-width="${f(pitch / 2)}"/>`;
  }

  // Back to front: one or two ribbons, then a few large solid-grey
  // concentric squares, then bold
  // white blocks half-hidden off the side edges (they stay inside the side
  // padding, `pad`, clear of the text).
  function opart(w, h, pad, seed) {
    const rng = mulberry32(seed ^ 0x2545f491);
    const kinds = ['squares', 'steps', 'stripes', 'ripples'];
    const pick = () => kinds[Math.floor(rng() * kinds.length)];
    let out = ribbon(w, h, rng);
    if (w >= 700) out += ribbon(w, h, rng);
    for (let n = Math.max(2, Math.round((w * h) / 420000)); n > 0; n -= 1) {
      const s = Math.min(w * 0.8, 200 + rng() * 260);
      const grey = Math.round(52 + rng() * 22);
      out += pattern('squares', rng() * w, rng() * h, s, `rgb(${grey},${grey},${grey})`, rng);
    }
    [0, w].forEach((x) => {
      for (let y = 40 + rng() * 160; y < h - 60; y += 190 + rng() * 240) {
        const s = clamp(pad * 1.7, 44, 190) * (0.7 + rng() * 0.4);
        out += pattern(pick(), x, y, s, '#f7f7f5', rng);
      }
    });
    return out;
  }

  // Inner markup of one overlay, for a host box of w by h pixels.
  function render(type, w, h, seed, gaps) {
    const rng = mulberry32(seed);
    const { size, strands } = LAYOUTS[type](w, h, rng, gaps);
    const out = { stems: [], leaves: [], shadows: [] };
    strands.forEach((strand) => grow(strand, size, rng, out));
    return (
      `<g class="vine-shadow" transform="translate(${f(size * 0.07)} ${f(size * 0.13)})">${out.shadows.join('')}</g>` +
      `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${out.stems.join('')}</g>` +
      out.leaves.join('')
    );
  }

  if (typeof module === 'object') module.exports = { render, defs, paper, opart };
  if (typeof document === 'undefined') return;

  // ---- Page wiring ----

  const NS = 'http://www.w3.org/2000/svg';

  function newSvg(className) {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', className);
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    return svg;
  }

  // Vertical spans of the page that bring their own side vines.
  function ownVines(host) {
    const top = host.getBoundingClientRect().top;
    return [...host.querySelectorAll('[data-vines="drape"]')].map((el) => {
      const box = el.getBoundingClientRect();
      return [box.top - top, box.bottom - top];
    });
  }

  // Calls draw(w, h, regrown) when the host first has a size, and again
  // whenever that size changes.
  function watch(host, draw) {
    let width = 0;
    let height = 0;
    let timer;
    const check = () => {
      const w = host.offsetWidth;
      const h = host.offsetHeight;
      if (!w || !h || (Math.abs(w - width) < 2 && Math.abs(h - height) < 2)) return;
      draw(w, h, width > 0);
      width = w;
      height = h;
    };
    new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(check, width ? 200 : 0);
    }).observe(host);
  }

  function plant(host, seed, visible) {
    const type = host.dataset.vines;
    if (!LAYOUTS[type]) return;
    const svg = newSvg('vine-svg');
    host.appendChild(svg);
    watch(host, (w, h, regrown) => {
      // Regrown after a resize: skip the growing-in animation.
      if (regrown) svg.classList.add('is-regrown');
      svg.innerHTML = render(type, w, h, seed, type === 'page' ? ownVines(host) : []);
    });
    visible.observe(host);
  }

  // Leaves round each work in the gallery. The masonry keeps each work's
  // own shape, so each is drawn once in a box TILE units wide and as tall
  // as the work's proportions, the first time it comes on screen with its
  // image loaded; it then scales with the work. gallery.js rebuilds the
  // columns to show more works or on a column change: a work keeps its
  // leaves (its index in data-index, same seed), already grown.
  const TILE = 160;

  function tiles(gallery, seed) {
    let shown = 0;
    let grown = 0;
    const grow = (card) => {
      // Leaves go round the print, not its caption slip.
      const target = card.querySelector('.gallery-item') || card;
      if (target.querySelector(':scope > .vine-svg')) return;
      const w = target.clientWidth;
      const h = target.clientHeight;
      if (!w || !h) return;
      const place = Number(card.dataset.index) || 0;
      const tall = Math.round((TILE * h) / w);
      const svg = newSvg(place < grown ? 'vine-svg is-regrown is-live' : 'vine-svg is-live');
      svg.setAttribute('viewBox', `0 0 ${TILE} ${tall}`);
      svg.innerHTML = render('tile', TILE, tall, seed + (place + 1) * 104729);
      target.appendChild(svg);
    };
    const visible = new IntersectionObserver((entries) => {
      entries.forEach(({ target: card, isIntersecting }) => {
        const svg = card.querySelector('.gallery-item > .vine-svg');
        if (svg) {
          svg.classList.toggle('is-live', isIntersecting);
          return;
        }
        if (!isIntersecting) return;
        const img = card.querySelector('img');
        if (img && !img.complete) img.addEventListener('load', () => grow(card), { once: true });
        else grow(card);
      });
    });
    const sync = (records) => {
      records.forEach((record) => record.removedNodes.forEach((node) => {
        node.querySelectorAll?.('.gallery-card').forEach((card) => visible.unobserve(card));
      }));
      const cards = gallery.querySelectorAll('.gallery-card');
      cards.forEach((card) => visible.observe(card));
      // Whatever was there before this rebuild has had its turn to grow.
      grown = shown;
      shown = cards.length;
    };
    new MutationObserver(sync).observe(gallery, { childList: true });
    sync([]);
  }

  function paint(host, seed) {
    const svg = newSvg('opart');
    host.appendChild(svg);
    watch(host, (w, h) => {
      svg.innerHTML = opart(w, h, parseFloat(getComputedStyle(host).paddingLeft), seed);
    });
  }

  function init() {
    const pinned = Number(new URLSearchParams(location.search).get('seed'));
    const seed = pinned || Math.floor(Math.random() * 1e9);

    document.body.style.backgroundImage = `url("data:image/svg+xml,${encodeURIComponent(paper(seed))}")`;
    document.querySelectorAll('#torn feTurbulence').forEach((noise) => noise.setAttribute('seed', seed % 9973));

    document.querySelectorAll('[data-opart]').forEach((host) => paint(host, seed));

    const hosts = document.querySelectorAll('[data-vines]');
    if (!hosts.length) return;

    const sheet = newSvg('defs');
    sheet.setAttribute('width', '0');
    sheet.setAttribute('height', '0');
    sheet.innerHTML = defs();
    document.body.appendChild(sheet);

    // Vines only grow and sway while their host is on screen.
    const visible = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const svg = entry.target.querySelector(':scope > .vine-svg');
        if (svg) svg.classList.toggle('is-live', entry.isIntersecting);
      });
    });

    hosts.forEach((host, i) => plant(host, seed + i * 7919, visible));

    const gallery = document.getElementById('gallery');
    if (gallery) tiles(gallery, seed);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
