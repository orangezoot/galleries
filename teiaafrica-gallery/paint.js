// paint.js — generated brush strokes for Teia Africa: Sip & Paint.
// Each load paints new strokes; ?seed=123 pins a layout. Strokes paint in
// one after another, like a brush dragging across, when scrolled into view.

(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const INK = '#0d0d12';
  const DEEP = '#1a2a9e';
  const BLUE = '#2b3fe6';
  const LIME = '#8ed34a';
  const LILAC = '#8a7cf0';
  const SKY = '#6f9bff';
  const param = new URLSearchParams(window.location.search).get('seed');
  const baseSeed = param ? Number(param) || 1 : Math.floor(Math.random() * 1e9);
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  // ?nogl paints the page garden as SVG instead of through the shader.
  const NO_GL = new URLSearchParams(window.location.search).has('nogl');
  const shaderRequested = new URLSearchParams(window.location.search).has('shader') && !NO_GL;
  let uid = 0;

  function rng(seed) {
    let t = seed >>> 0;
    return () => {
      t += 0x6d2b79f5;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  function el(name, attrs) {
    const node = document.createElementNS(NS, name);
    for (const key in attrs) node.setAttribute(key, attrs[key]);
    return node;
  }

  function pick(r, list) {
    return list[Math.floor(r() * list.length)];
  }

  function deg(rad) {
    return (rad * 180 / Math.PI).toFixed(2);
  }

  // Shared filters: #brush roughens stroke edges like a loaded brush,
  // #petal only lightly, so one-stroke petals keep their smooth acrylic edge.
  function addFilters() {
    const svg = el('svg', { width: 0, height: 0, 'aria-hidden': 'true' });
    svg.style.position = 'absolute';
    [['brush', 14], ['petal', 3]].forEach(([id, scale]) => {
      const filter = el('filter', { id, x: '-10%', y: '-30%', width: '120%', height: '160%' });
      filter.append(
        el('feTurbulence', { type: 'fractalNoise', baseFrequency: '0.035 0.12', numOctaves: 3, seed: baseSeed % 1000, result: 'noise' }),
        el('feDisplacementMap', { in: 'SourceGraphic', in2: 'noise', scale, xChannelSelector: 'R', yChannelSelector: 'G' })
      );
      svg.append(filter);
    });
    // #paint: a whole flower at once, with rough edges and the specks of
    // bare canvas a dry brush leaves behind.
    const paintFilter = el('filter', { id: 'paint', x: '-10%', y: '-10%', width: '120%', height: '120%' });
    paintFilter.append(
      el('feTurbulence', { type: 'fractalNoise', baseFrequency: '0.04 0.09', numOctaves: 2, seed: (baseSeed + 7) % 1000, result: 'warp' }),
      el('feDisplacementMap', { in: 'SourceGraphic', in2: 'warp', scale: 6, xChannelSelector: 'R', yChannelSelector: 'G', result: 'rough' }),
      el('feTurbulence', { type: 'fractalNoise', baseFrequency: '0.75', numOctaves: 2, seed: (baseSeed + 13) % 1000, result: 'grain' }),
      el('feColorMatrix', { in: 'grain', type: 'matrix', values: '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -2.2 0 0 0 1.75', result: 'dry' }),
      el('feComposite', { in: 'rough', in2: 'dry', operator: 'in' })
    );
    svg.append(paintFilter);

    // #wash: watercolour. Wobbly wet edges, pigment pooled darker in a thin
    // rim where the wash dried, and a little granulation.
    const wash = el('filter', { id: 'wash', x: '-20%', y: '-20%', width: '140%', height: '140%' });
    wash.append(
      el('feTurbulence', { type: 'fractalNoise', baseFrequency: '0.025', numOctaves: 3, seed: (baseSeed + 21) % 1000, result: 'wet' }),
      el('feDisplacementMap', { in: 'SourceGraphic', in2: 'wet', scale: 16, xChannelSelector: 'R', yChannelSelector: 'G', result: 'shape' }),
      el('feMorphology', { in: 'shape', operator: 'erode', radius: 2.2, result: 'inner' }),
      el('feComposite', { in: 'shape', in2: 'inner', operator: 'out', result: 'edge' }),
      el('feGaussianBlur', { in: 'edge', stdDeviation: 0.7, result: 'soft' }),
      el('feTurbulence', { type: 'fractalNoise', baseFrequency: '0.7', numOctaves: 1, seed: (baseSeed + 5) % 1000, result: 'grain' }),
      el('feColorMatrix', { in: 'grain', type: 'matrix', values: '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -0.6 0 0 0 1.2', result: 'granules' }),
      el('feGaussianBlur', { in: 'shape', stdDeviation: 1.1, result: 'wetShape' }),
      el('feComposite', { in: 'wetShape', in2: 'granules', operator: 'in', result: 'body' })
    );
    const pool = el('feComponentTransfer', { in: 'soft', result: 'rim' });
    ['R', 'G', 'B'].forEach((c) => pool.append(el(`feFunc${c}`, { type: 'linear', slope: 0.55 })));
    pool.append(el('feFuncA', { type: 'linear', slope: 1.6 }));
    const merge = el('feMerge', {});
    merge.append(el('feMergeNode', { in: 'body' }), el('feMergeNode', { in: 'rim' }));
    wash.append(pool, merge);
    svg.append(wash);
    document.body.prepend(svg);
  }

  // Everything is drawn along +x from its start, then turned into place, so
  // a clip rect growing along x wipes it in like a brush dragging across.
  function placed(x, y, angle, defs, wipe, animate) {
    const body = el('g', { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${deg(angle)})` });
    const id = `wipe-${(uid += 1)}`;
    const rect = el('rect', {
      x: wipe.x,
      y: wipe.y,
      width: animate ? 0 : wipe.width,
      height: wipe.height,
    });
    const clip = el('clipPath', { id });
    clip.append(rect);
    defs.append(clip);
    body.setAttribute('clip-path', `url(#${id})`);
    let anim = null;
    if (animate) {
      anim = el('animate', {
        attributeName: 'width',
        from: 0,
        to: wipe.width.toFixed(1),
        dur: `${wipe.dur}ms`,
        begin: 'indefinite',
        fill: 'freeze',
        calcMode: 'spline',
        keyTimes: '0;1',
        keySplines: '0.35 0 0.2 1',
      });
      rect.append(anim);
    }
    return { body, anim };
  }

  // A brush stroke: a tapered ribbon along a gentle curve, plus dry
  // bristle streaks in a lighter or darker tone.
  function stroke(r, defs, animate, { x, y, len, width, angle, color, filter = 'brush' }) {
    const g = el('g', { class: 'stroke', filter: `url(#${filter})` });
    const bend = (r() - 0.5) * width * 1.2;
    const { body, anim } = placed(x, y, angle, defs, {
      x: -width,
      y: -width - Math.abs(bend) - 4,
      width: len + width * 2,
      height: width * 2 + Math.abs(bend) * 2 + 8,
      dur: 700,
    }, animate);
    const steps = 24;
    const top = [];
    const bottom = [];
    const centre = [];
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const cx = len * t;
      const cy = Math.sin(t * Math.PI) * bend;
      // Full width early, thinning out where the brush runs dry.
      const w = (width / 2) * (t < 0.08 ? 0.6 + t * 5 : 1 - Math.pow(t, 3) * 0.55) * (0.9 + r() * 0.2);
      centre.push([cx, cy]);
      top.push(`${cx.toFixed(1)},${(cy - w).toFixed(1)}`);
      bottom.push(`${cx.toFixed(1)},${(cy + w).toFixed(1)}`);
    }
    body.append(el('polygon', { points: [...top, ...bottom.reverse()].join(' '), fill: color }));

    const bristles = 4 + Math.floor(r() * 5);
    for (let b = 0; b < bristles; b += 1) {
      const shift = (r() - 0.5) * width * 0.9;
      const start = Math.floor(r() * 6);
      const d = centre
        .slice(start)
        .map(([cx, cy], i) => `${i ? 'L' : 'M'}${cx.toFixed(1)} ${(cy + shift).toFixed(1)}`)
        .join('');
      body.append(el('path', {
        d,
        fill: 'none',
        stroke: r() < 0.5 ? '#ffffff' : INK,
        'stroke-opacity': (0.12 + r() * 0.2).toFixed(2),
        'stroke-width': (1 + r() * 3).toFixed(1),
        'stroke-linecap': 'round',
        'stroke-dasharray': `${Math.floor(20 + r() * 120)} ${Math.floor(4 + r() * 30)}`,
      }));
    }
    g.append(body);
    return { node: g, anim };
  }

  // A one-stroke petal: a double-loaded brush pressed down at the base and
  // pulled out to a comma tip. One edge carries the first colour, the other
  // the second, blended through white, with the brush hairs leaving nested
  // ridges that follow the petal's shape.
  function petalPath(len, w, curl) {
    const c = curl * w;
    return `M0 0C${(len * 0.3).toFixed(1)} ${(-w + c).toFixed(1)} ${(len * 0.82).toFixed(1)} ${(-w * 1.05 + c).toFixed(1)} ${len.toFixed(1)} ${(-w * 0.15 + c).toFixed(1)}`
      + `Q${(len * 1.04).toFixed(1)} ${(w * 0.15 + c).toFixed(1)} ${(len * 0.9).toFixed(1)} ${(w * 0.35 + c * 0.6).toFixed(1)}`
      + `C${(len * 0.65).toFixed(1)} ${(w * 0.85).toFixed(1)} ${(len * 0.3).toFixed(1)} ${(w * 0.55).toFixed(1)} 0 0Z`;
  }

  function petal(r, defs, animate, { x, y, len, width, angle, colors, filter = 'petal', ridges: ridgeCount, curl: curlSpan = 0.8, streaks = 0, bend, flat }) {
    const g = el('g', { class: 'stroke' });
    if (filter) g.setAttribute('filter', `url(#${filter})`);
    const { body, anim } = placed(x, y, angle, defs, {
      x: -width,
      y: -width * 2,
      width: len * 1.15 + width,
      height: width * 4,
      dur: 420,
    }, animate);
    const curl = bend ?? (r() - 0.5) * curlSpan;
    // Flat: one solid fill, for the garden shader's height map.
    if (flat) {
      body.append(el('path', { d: petalPath(len, width / 2, curl), fill: flat }));
      g.append(body);
      return { node: g, anim };
    }
    const [a, b] = colors;
    const id = `load-${(uid += 1)}`;
    const grad = el('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 });
    const mid = (0.35 + r() * 0.3).toFixed(2);
    grad.append(
      el('stop', { offset: 0, 'stop-color': a }),
      el('stop', { offset: mid, 'stop-color': '#ffffff', 'stop-opacity': 0.92 }),
      el('stop', { offset: 1, 'stop-color': b })
    );
    defs.append(grad);
    body.append(el('path', { d: petalPath(len, width / 2, curl), fill: `url(#${id})` }));

    const ridges = ridgeCount ?? 4 + Math.floor(r() * 4);
    for (let k = 1; k <= ridges; k += 1) {
      const s = 1 - k / (ridges + 1);
      body.append(el('path', {
        d: petalPath(len * (0.35 + s * 0.65), (width / 2) * s, curl * s),
        fill: 'none',
        stroke: k % 2 ? '#ffffff' : pick(r, [a, b, INK]),
        'stroke-opacity': (0.25 + r() * 0.35).toFixed(2),
        'stroke-width': (0.6 + r() * 1.2).toFixed(1),
      }));
    }

    // Bristle streaks dragged from the base out towards the tip.
    for (let k = 0; k < streaks; k += 1) {
      const off = (r() - 0.5) * width * 0.8;
      const c = curl * width * 0.5;
      body.append(el('path', {
        d: `M${(len * 0.04).toFixed(1)} ${(off * 0.3).toFixed(1)}Q${(len * 0.5).toFixed(1)} ${(off + c * 0.6).toFixed(1)} ${(len * (0.75 + r() * 0.2)).toFixed(1)} ${(off * 0.4 + c * 0.4).toFixed(1)}`,
        fill: 'none',
        stroke: r() < 0.55 ? '#ffffff' : pick(r, [a, b, INK]),
        'stroke-opacity': (0.2 + r() * 0.3).toFixed(2),
        'stroke-width': (0.6 + r() * 1.6).toFixed(1),
        'stroke-linecap': 'round',
        'stroke-dasharray': `${Math.floor(8 + r() * 40)} ${Math.floor(2 + r() * 8)}`,
      }));
    }
    g.append(body);
    return { node: g, anim };
  }

  // A curved stem: a tapered S-curve, shaded across like a double-loaded
  // brush. No ridges or streaks; it gets its texture from the paint pass.
  function stem(r, defs, animate, { x, y, len, width, angle, colors, sway, flat }) {
    const g = el('g', { class: 'stroke' });
    const { body, anim } = placed(x, y, angle, defs, {
      x: -width,
      y: -Math.abs(sway) * 1.5 - width * 2,
      width: len + width * 2,
      height: Math.abs(sway) * 3 + width * 4,
      dur: 600,
    }, animate);
    const at = (t) => {
      const u = 1 - t;
      return [
        3 * u * u * t * len * 0.33 + 3 * u * t * t * len * 0.66 + t * t * t * len,
        3 * u * u * t * sway - 3 * u * t * t * sway * 0.8,
      ];
    };
    const top = [];
    const bottom = [];
    const steps = 20;
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const [px, py] = at(t);
      const [qx, qy] = at(Math.min(1, t + 0.01));
      const [ox, oy] = at(Math.max(0, t - 0.01));
      const dl = Math.hypot(qx - ox, qy - oy) || 1;
      const nx = -(qy - oy) / dl;
      const ny = (qx - ox) / dl;
      const half = (width / 2) * (1 - t * 0.55);
      top.push(`${(px + nx * half).toFixed(1)},${(py + ny * half).toFixed(1)}`);
      bottom.push(`${(px - nx * half).toFixed(1)},${(py - ny * half).toFixed(1)}`);
    }
    const points = [...top, ...bottom.reverse()].join(' ');
    if (flat) {
      body.append(el('polygon', { points, fill: flat }));
    } else {
      const id = `load-${(uid += 1)}`;
      const grad = el('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 });
      grad.append(
        el('stop', { offset: 0, 'stop-color': colors[0] }),
        el('stop', { offset: 0.5, 'stop-color': colors[1] }),
        el('stop', { offset: 1, 'stop-color': colors[0] })
      );
      defs.append(grad);
      body.append(el('polygon', { points, fill: `url(#${id})` }));
    }
    g.append(body);
    return { node: g, anim, end: at(1) };
  }

  // A blob: a soft closed shape with a wobbly outline, for watercolour
  // washes and poppy petals. Drawn around its own centre, wiped in across.
  function washPath(r, rx, ry) {
    const n = 9;
    const pts = [];
    for (let i = 0; i < n; i += 1) {
      const a = (Math.PI * 2 * i) / n;
      const k = 0.82 + r() * 0.28;
      pts.push([Math.cos(a) * rx * k, Math.sin(a) * ry * k]);
    }
    // Closed Catmull-Rom curve through the points.
    let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < n; i += 1) {
      const p0 = pts[(i - 1 + n) % n];
      const p1 = pts[i];
      const p2 = pts[(i + 1) % n];
      const p3 = pts[(i + 2) % n];
      d += `C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)} ${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} `
        + `${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)} ${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} `
        + `${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
    }
    return d;
  }

  function blob(r, defs, animate, { x, y, rx, ry, angle = 0, color, opacity = 0.6, outline, filter = 'wash' }) {
    const g = el('g', { class: 'stroke' });
    if (filter) g.setAttribute('filter', `url(#${filter})`);
    const { body, anim } = placed(x, y, angle, defs, {
      x: -rx * 1.4,
      y: -ry * 1.4,
      width: rx * 2.8,
      height: ry * 2.8,
      dur: 650,
    }, animate);
    const d = washPath(r, rx, ry);
    body.append(el('path', outline
      ? { d: `${d}Z`, fill: 'none', stroke: outline, 'stroke-width': 1.4, 'stroke-opacity': opacity }
      : { d: `${d}Z`, fill: color, 'fill-opacity': opacity }));
    g.append(body);
    return { node: g, anim };
  }

  const DRAW = { stroke, petal, stem, blob };

  // Double-loaded pairs from the poster palette. Each flower steps to a
  // different pair, so no two flowers in a row share colours.
  const LOADS = [
    [BLUE, LILAC],
    [DEEP, SKY],
    [LIME, BLUE],
    [LILAC, DEEP],
    [SKY, LILAC],
    [LIME, LILAC],
    [DEEP, LIME],
    [BLUE, SKY],
  ];
  let loadAt = 0;

  function nextLoad(r) {
    loadAt += 1 + Math.floor(r() * (LOADS.length - 1));
    return LOADS[loadAt % LOADS.length];
  }

  // A bloom: a full circle of petals from one point, back ring first, the
  // way a one-stroke flower is painted. `size` is the outer petal length;
  // petals never reach past 1.15 × size from the centre.
  function bloom(r, cx, cy, size, out, extra = {}) {
    const load = nextLoad(r);
    const start = r() * Math.PI * 2;
    [1, 0.68].forEach((ring, ri) => {
      const count = Math.round(16 * ring + r() * 5);
      for (let i = 0; i < count; i += 1) {
        out.push({
          kind: 'petal',
          x: cx,
          y: cy,
          len: size * ring * (0.85 + r() * 0.15),
          width: size * ring * (0.22 + r() * 0.1),
          angle: start + (Math.PI * 2 * i) / count + (r() - 0.5) * 0.12 + ri * 0.15,
          colors: ri ? [load[1], load[0]] : load,
          ...extra,
        });
      }
    });
  }

  // A sprig: a curved stem dotted with comma leaves on alternating sides.
  function sprig(r, x, y, len, angle, out, extra = {}) {
    const load = r() < 0.4 ? [LIME, '#4f9a2a'] : nextLoad(r);
    const leaves = 4 + Math.floor(r() * 4);
    out.push({ kind: 'stroke', x, y, len, width: Math.max(4, len * 0.03), angle, color: load[0], filter: 'petal' });
    for (let i = 0; i < leaves; i += 1) {
      const t = 0.2 + (i / leaves) * 0.8;
      const side = i % 2 ? 1 : -1;
      const size = len * (0.32 - t * 0.14);
      out.push({
        kind: 'petal',
        x: x + Math.cos(angle) * len * t,
        y: y + Math.sin(angle) * len * t,
        len: size,
        width: size * 0.42,
        angle: angle + side * (0.55 + r() * 0.35),
        colors: side > 0 ? load : [load[1], load[0]],
        ...extra,
      });
    }
  }

  // Layouts: where strokes go for each data-strokes container, in the
  // order they get painted.
  const LAYOUTS = {
    flower(r, w, h, host) {
      const marks = [];
      const head = HEADS[host.dataset.flower] || HEADS.daisy;
      const size = Math.min(w, h);
      const x = w / 2;
      const y = h * 0.36;
      stems(r, x, y, size * 0.18, marks, r() < 0.5 ? 1 : -1);
      head(r, x, y, size * 0.29, nextLoad(r), marks);
      return marks;
    },
    // Each canvas gets one of six paintings at random, unless the element
    // (data-style="watercolor") or the address (?style=watercolor) picks one.
    canvas(r, w, h, host) {
      const styles = { oneStroke, meadow, zinnias, vase, lilacs, watercolor };
      const requested = host.dataset.style || new URLSearchParams(window.location.search).get('style');
      const random = pick(r, Object.keys(styles));
      const style = Object.hasOwn(styles, requested) ? requested : random;
      paintGround(host, style, r);
      return styles[style](r, w, h);
    },
    // Flowers down both sides of the page, behind everything, each one a
    // full circle kept inside the page width.
    garden: null,
    bouquet,
  };

  // A one-stroke painting on a dark canvas: sprigs first, then a bloom
  // painted over them, sometimes a second smaller one. Blooms sit fully
  // inside the canvas.
  function oneStroke(r, w, h) {
      const out = [];
      const size = Math.min(w, h);
      const cx = w * (0.44 + r() * 0.12);
      const cy = h * (0.46 + r() * 0.08);
      const sprigs = 1 + Math.floor(r() * 3);
      for (let i = 0; i < sprigs; i += 1) {
        const a = -Math.PI / 2 + (r() - 0.5) * 2.2;
        sprig(r, cx, cy, size * (0.4 + r() * 0.2), a, out);
      }
      bloom(r, cx, cy, size * (0.28 + r() * 0.06), out);
      if (r() < 0.5) {
        const small = size * 0.12;
        const reach = small * 1.2;
        const left = r() < 0.5;
        bloom(r, left ? reach + 6 : w - reach - 6, reach + 6 + r() * (h - reach * 2 - 12), small, out);
      }
      return out;
  }

  // Flower heads. Each type paints its petals around (x, y) and keeps
  // within 1.25 × rad of it, so a head placed rad × 1.25 from an edge is
  // never cut off.
  const CENTRES = [['#c99a3c', '#7a5a1e'], ['#e2bd62', '#c99a3c'], ['#f0a03a', '#e2602a']];

  // A tidy heart: two small rosettes of dabs, the upper one smaller, so
  // the middle reads as layered rather than a pile.
  function centre(r, x, y, rad, out, colors = pick(r, CENTRES), n = 5, tilt = 1) {
    const from = out.length;
    rings(r, x, y, rad, colors, out, [[0.26, n + 1, 0.5], [0.15, n - 1, 0.6]], { tilt, curl: 0.3, ridges: 1 });
    for (let i = from; i < out.length; i += 1) out[i].layer = 4;
  }

  // rings: [scale, petals, width ratio]; tilt squashes the head into a
  // side view, so the flower faces up rather than out.
  function rings(r, x, y, rad, load, out, spec, { tilt = 1, curl = 0.8, ridges = 2, lift = 0 } = {}) {
    const start = r() * Math.PI * 2;
    spec.forEach(([scale, count, ratio], ri) => {
      const row = [];
      const n = Math.round(count + r() * 3);
      const step = (Math.PI * 2) / n;
      for (let i = 0; i < n; i += 1) {
        // Evenly spaced, each ring in the gaps of the one before.
        const a = start + step * (i + ri * 0.5) + (r() - 0.5) * step * 0.3;
        const squash = Math.hypot(Math.cos(a), Math.sin(a) * tilt);
        const len = rad * scale * (0.9 + r() * 0.15) * squash;
        row.push({
          layer: Math.sin(a) < 0 ? 2 : 3,
          kind: 'petal',
          x,
          y: y - lift * rad * ri,
          len,
          width: Math.max(2, rad * scale * ratio * (0.6 + squash * 0.4)),
          angle: Math.atan2(Math.sin(a) * tilt, Math.cos(a)),
          colors: ri % 2 ? [load[1], load[0]] : load,
          ridges,
          // Small inner petals curl less, so they cup instead of twisting.
          curl: curl * Math.min(1, scale + 0.2),
          filter: null,
        });
      }
      row.sort((a, b) => Math.sin(a.angle) - Math.sin(b.angle));
      out.push(...row);
    });
  }

  const HEADS = {
    // Open wild rose, with five cupped petals around an ochre pollen head.
    oilRose(r, x, y, rad, load, out) {
      const turn = r() * Math.PI * 2;
      const petals = [];
      for (let i = 0; i < 5; i += 1) {
        const a = turn + i * Math.PI * 2 / 5 + (r() - 0.5) * 0.16;
        const rear = Math.sin(a) < 0;
        petals.push({
          kind: 'petal', oil: true, x, y, angle: Math.atan2(Math.sin(a) * 0.82, Math.cos(a)),
          len: rad * (0.9 + r() * 0.14) * (rear ? 0.86 : 1),
          width: rad * (0.71 + r() * 0.12), layer: rear ? 2 : 3,
          colors: rear ? ['#a44a60', '#eda0aa'] : ['#c97782', '#f8c6be'],
          filter: null,
        });
      }
      petals.sort((a, b) => Math.sin(a.angle) - Math.sin(b.angle));
      out.push(...petals);
      centre(r, x, y, rad * 0.9, out, ['#c18423', '#f8ca43'], 7, 0.76);
      for (let i = 0; i < 12; i += 1) {
        const a = r() * Math.PI * 2;
        const reach = Math.sqrt(r()) * rad * 0.16;
        out.push({ kind: 'petal', x: x + Math.cos(a) * reach, y: y + Math.sin(a) * reach * 0.76,
          angle: a, len: rad * 0.065, width: rad * 0.045, layer: 4,
          colors: pick(r, [['#82501d', '#b77c17'], ['#ffd660', '#e8ac20']]), filter: null });
      }
    },
    // Ruffled peony: broad curled petals in three rings.
    ruffle(r, x, y, rad, load, out) {
      rings(r, x, y, rad, load, out, [[1, 10, 0.65], [0.72, 8, 0.6], [0.46, 6, 0.55]], { curl: 1.6 });
      centre(r, x, y, rad, out);
    },
    // Daisy: one ring of long thin petals around a big disc.
    daisy(r, x, y, rad, load, out) {
      rings(r, x, y, rad, load, out, [[1, 20, 0.2]], { curl: 0.3, ridges: 1 });
      centre(r, x, y, rad * 1.5, out, pick(r, CENTRES), 8);
    },
    // Zinnia: stacked tiers of short broad petals, seen from the side.
    zinnia(r, x, y, rad, load, out) {
      rings(r, x, y, rad, load, out, [[1, 14, 0.45], [0.75, 11, 0.45], [0.5, 8, 0.45]], { tilt: 0.45, lift: 0.12 });
      centre(r, x, y - rad * 0.3, rad * 0.8, out, ['#f7c843', '#e2a21f'], 5, 0.45);
    },
    // Dahlia: many narrow pointed petals packed in four rings.
    dahlia(r, x, y, rad, load, out) {
      rings(r, x, y, rad, load, out, [[1, 18, 0.3], [0.8, 15, 0.3], [0.6, 12, 0.3], [0.4, 9, 0.3]], { curl: 0.4 });
      centre(r, x, y, rad * 0.9, out, ['#e2602a', '#f0a03a'], 6);
    },
    // One-stroke bloom: double-loaded commas in three rings, with a small
    // heart in the same colours.
    bloom(r, x, y, rad, load, out) {
      rings(r, x, y, rad, load, out, [[1, 16, 0.27], [0.68, 11, 0.27], [0.4, 7, 0.3]], { ridges: 5 });
      centre(r, x, y, rad * 0.7, out, [load[1], load[0]]);
    },
  };

  // Small opaque underpaintings show through the gaps between flower strokes.
  // Each palette runs from sunlit paper through the middle tone to the shade.
  const grounds = {
    oneStroke: ['#65505e', '#333543', '#172526', '#a68a78'],
    meadow: ['#bfd4cf', '#689bb7', '#425e77', '#d7dfce'],
    zinnias: ['#f4e9cc', '#c2d0b5', '#8ca59a', '#fcf3d6'],
    vase: ['#f5c8b7', '#ce8f9e', '#985e77', '#f3ba99'],
    lilacs: ['#c9d480', '#749762', '#244e50', '#dbe09c'],
    watercolor: ['#f9f0dc', '#e8e5cd', '#b7c6ac', '#ac99b8'],
  };

  function paintGround(host, style, r) {
    // Consume the same seed on resize, including when reusing the image.
    const seed = Math.floor(r() * 0xffffffff);
    const key = style + '-' + seed;
    if (host.dataset.paintGround === key) return;
    const tile = document.createElement('canvas');
    tile.width = 384;
    tile.height = 288;
    const ctx = tile.getContext('2d');
    if (!ctx) return;
    const rand = rng(seed);
    const colors = grounds[style];
    const light = ctx.createLinearGradient(72, 0, 250, tile.height);
    colors.slice(0, 3).forEach((color, i) => light.addColorStop(i / 2, color));
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, tile.width, tile.height);

    // Broken sweeps of pigment catch the light along a common brush direction.
    // The poppy ground uses dilute pools with a soft edge on warm paper.
    const wet = style === 'watercolor';
    const slant = (rand() - 0.5) * 0.8;
    for (let i = 0; i < 85; i += 1) {
      ctx.save();
      ctx.translate(rand() * 464 - 40, rand() * 348 - 30);
      ctx.rotate(slant + (rand() - 0.5) * 0.6);
      const span = 16 + rand() * 78;
      const rise = (rand() - 0.5) * 16;
      const color = pick(rand, colors);
      if (wet) {
        ctx.scale(span, span * (0.24 + rand() * 0.52));
        const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        pool.addColorStop(0, color);
        pool.addColorStop(0.7, color + 'bb');
        pool.addColorStop(1, color + '00');
        ctx.globalAlpha = 0.33;
        ctx.fillStyle = pool;
        ctx.fillRect(-1, -1, 2, 2);
      } else {
        ctx.strokeStyle = color;
        ctx.lineCap = 'round';
        for (let j = 0; j < 11; j += 1) {
          const offset = rand() * 14;
          ctx.globalAlpha = 0.07 + rand() * 0.15;
          ctx.lineWidth = 0.6 + rand() * 3;
          ctx.beginPath();
          ctx.moveTo(rand() * 12, offset);
          ctx.quadraticCurveTo(span * 0.5, rise + offset, span * (0.7 + rand() * 0.3), offset + rise);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    host.style.backgroundImage = 'url(' + tile.toDataURL() + ')';
    host.style.backgroundSize = '100% 100%';
    host.dataset.paintGround = key;
  }

  function leaf(r, x, y, size, angle, colors, out) {
    out.push({ kind: 'petal', x, y, len: size, width: size * 0.34, angle, colors, ridges: 2, filter: null });
  }

  // A field of flowers on tall stems: background, stems and leaves, then
  // heads from back to front.
  function field(r, w, h, { stems, greens, type, loads, count, sizes, buds = 0 }) {
    const out = [];
    const size = Math.min(w, h);
    const heads = [];
    const n = count[0] + Math.floor(r() * (count[1] - count[0] + 1));
    for (let i = 0; i < n; i += 1) {
      const rad = size * (sizes[0] + r() * (sizes[1] - sizes[0]));
      const reach = rad * 1.25;
      heads.push({ rad, x: reach + r() * (w - reach * 2), y: reach + r() * Math.max(1, h * 0.62 - reach) });
    }
    for (let i = 0; i < buds; i += 1) {
      const rad = size * 0.035;
      heads.push({ rad, bud: true, x: rad * 2 + r() * (w - rad * 4), y: h * (0.15 + r() * 0.45) });
    }
    heads.sort((a, b) => a.y - b.y);

    heads.forEach((head) => {
      const lean = (r() - 0.5) * w * 0.12;
      out.push({
        x: head.x + lean,
        y: h + 10,
        len: Math.hypot(lean, h + 10 - head.y),
        width: Math.max(3, head.rad * (head.bud ? 0.3 : 0.12)),
        angle: Math.atan2(head.y - (h + 10), -lean),
        color: pick(r, stems),
        filter: 'petal',
      });
      if (!head.bud && r() < 0.7) {
        const t = 0.35 + r() * 0.35;
        leaf(r, head.x + lean * t, head.y + (h + 10 - head.y) * t, head.rad * (1.1 + r() * 0.7), -Math.PI / 2 + (r() < 0.5 ? -0.8 : 0.8), greens, out);
      }
    });

    heads.forEach((head) => {
      const load = pick(r, loads);
      if (head.bud) {
        leaf(r, head.x, head.y + head.rad, head.rad * 1.6, -Math.PI / 2, [greens[0], load[0]], out);
      } else {
        HEADS[type](r, head.x, head.y, head.rad, load, out);
      }
    });
    return out;
  }

  // White ruffled flowers against streaky blue.
  function meadow(r, w, h) {
    return field(r, w, h, {
      stems: ['#1d3a2a', '#2c5238', '#173022', DEEP],
      greens: ['#1d3a2a', '#3f6e4a'],
      type: 'ruffle',
      loads: [['#ffffff', '#efe0b8'], ['#fbf7ee', '#d8d2ea'], ['#ffffff', '#c9d7ee'], ['#f6ecd2', '#ffffff']],
      count: [5, 8],
      sizes: [0.08, 0.15],
    });
  }

  // Red, orange and yellow zinnias on a pale ground, with buds.
  function zinnias(r, w, h) {
    return field(r, w, h, {
      stems: ['#6f8f3a', '#5a7a2e', '#88a64a'],
      greens: ['#4f7a2e', '#9cbd5a'],
      type: 'zinnia',
      loads: [['#e2471f', '#f0832a'], ['#f39a2b', '#f7c843'], ['#c8321a', '#e85a2a'], ['#f5b43a', '#fbe07a']],
      count: [4, 6],
      sizes: [0.1, 0.18],
      buds: 2,
    });
  }

  // White-and-pink dahlias with leafy stems against a rose ground.
  function vase(r, w, h) {
    const out = [];
    const size = Math.min(w, h);
    const center = w * (0.42 + r() * 0.16);
    const heads = [];
    const n = 2 + Math.floor(r() * 2);
    for (let i = 0; i < n; i += 1) {
      const rad = size * (0.18 + r() * 0.08);
      const reach = rad * 1.25;
      heads.push({
        rad,
        x: Math.min(w - reach, Math.max(reach, center + (i - (n - 1) / 2) * rad * 1.5 + (r() - 0.5) * rad * 0.4)),
        y: Math.max(reach, h * (0.22 + r() * 0.18)),
      });
    }
    heads.forEach((head, index) => {
      const baseX = center + (index - (n - 1) / 2) * size * 0.13;
      const baseY = h + size * 0.04;
      const dx = head.x - baseX;
      const dy = head.y - baseY;
      const len = Math.hypot(dx, dy);
      const sway = head.rad * (index % 2 ? 0.4 : -0.4);
      const greens = pick(r, FOLIAGE);
      out.push({ kind: 'stem', x: baseX, y: baseY, len, width: size * 0.018,
        angle: Math.atan2(dy, dx), colors: greens, sway });
      for (let i = 0; i < 6; i += 1) {
        const t = 0.12 + i * 0.125 + r() * 0.035;
        const bend = 3 * t * (1 - t) * ((1 - t) - 0.8 * t) * sway;
        const x = baseX + dx * t - dy / len * bend;
        const y = baseY + dy * t + dx / len * bend;
        const side = (i + index) % 2 ? 1 : -1;
        const angle = -Math.PI / 2 + side * (0.85 + r() * 0.45);
        leaf(r, x, y, head.rad * (1.3 - 0.55 * t + r() * 0.2), angle, greens, out);
      }
    });
    const loads = [['#ffffff', '#f7c6d3'], ['#fff4ee', '#f39ab0'], ['#ffffff', '#f6b98f']];
    heads.forEach((head) => HEADS.dahlia(r, head.x, head.y, head.rad, pick(r, loads), out));
    return out;
  }

  // Lilac clusters: small four-petal florets heaped into cones on dark
  // branches, over a ground that fades from lime at the top to deep teal.
  function lilacs(r, w, h) {
    const out = [];
    const size = Math.min(w, h);
    const clusters = [];
    const n = 2 + Math.floor(r() * 2);
    for (let i = 0; i < n; i += 1) {
      const rx = size * (0.25 + r() * 0.06);
      const ry = rx * 1.35;
      clusters.push({
        rx,
        ry,
        x: w * (0.17 + 0.66 * i / (n - 1)) + (r() - 0.5) * rx * 0.35,
        y: h * (0.38 + r() * 0.24),
      });
    }
    const leafTones = [['#174c40', '#4e8254'], ['#286448', '#85a958'], ['#355d39', '#729348']];
    clusters.forEach((c) => {
      const baseX = w * (0.7 + r() * 0.3);
      const baseY = h + c.rx * 0.1;
      const dx = c.x - baseX;
      const dy = c.y - baseY;
      out.push({
        kind: 'stem', x: baseX, y: baseY, len: Math.hypot(dx, dy),
        width: c.rx * 0.08, angle: Math.atan2(dy, dx),
        colors: ['#3a2a2e', '#655048'], sway: dx * 0.1,
      });
      // Opposite leaves grow in pairs below the flower head.
      for (let pair = 0; pair < 3; pair += 1) {
        const t = 0.25 + pair * 0.28;
        const lx = c.x - dx * t;
        const ly = c.y - dy * t;
        for (const side of [-1, 1]) {
          const angle = -Math.PI / 2 + side * (0.85 + r() * 0.55);
          const len = c.rx * (0.85 + r() * 0.5);
          out.push({ kind: 'petal', x: lx, y: ly, len, width: len * 0.56, angle, colors: pick(r, leafTones), curl: 0.32, ridges: 1, filter: null });
        }
      }
    });
    // Shadow florets first, highlights last, so the clusters read as round.
    const florets = [];
    clusters.forEach((c) => {
      // Overlapping violet shadows bind the small flowers into a single panicle.
      for (let lobe = 0; lobe < 4; lobe += 1) {
        const t = lobe / 3;
        out.push({ kind: 'blob', x: c.x + (r() - 0.5) * c.rx * 0.12, y: c.y + (t - 0.5) * c.ry * 1.25,
          rx: c.rx * (0.28 + 0.33 * Math.sin(t * 2.2)), ry: c.ry * 0.32, color: '#613966', opacity: 0.85, filter: null });
      }
      const count = 64;
      const spin = r() * Math.PI * 2;
      for (let i = 0; i < count; i += 1) {
        const a = spin + i * Math.PI * (3 - Math.sqrt(5)) + (r() - 0.5) * 0.14;
        const d = Math.sqrt((i + r()) / count);
        const fy = c.y + Math.sin(a) * d * c.ry;
        // Narrower towards the top: a cone, not an egg.
        const taper = 0.55 + 0.45 * ((fy - (c.y - c.ry)) / (c.ry * 2));
        florets.push({ x: c.x + Math.cos(a) * d * c.rx * taper, y: fy, light: r() + (1 - d) * 0.3 - (fy - c.y) / c.ry * 0.15, f: c.rx * (0.15 + r() * 0.06) });
      }
    });
    const tones = [['#4a1f66', '#7a3a96'], ['#7a3a96', '#a95cc0'], [LILAC, '#c47fd6'], ['#d79be0', '#ffffff']];
    florets.sort((a, b) => a.light - b.light);
    florets.forEach((fl, i) => {
      const tone = tones[Math.min(tones.length - 1, Math.floor((i / florets.length) * tones.length))];
      const spin = r() * Math.PI;
      for (let p = 0; p < 4; p += 1) {
        out.push({ kind: 'petal', x: fl.x, y: fl.y, len: fl.f, width: fl.f * 0.9, angle: spin + p * Math.PI / 2, colors: tone, ridges: 0, filter: null });
      }
    });
    return out;
  }

  // Watercolour poppies: wet blooms of green, olive and violet washed over
  // cream paper, then orange poppies in translucent layers with pooled
  // edges, dark centres ringed in gold, and fine veins.
  function watercolor(r, w, h) {
    const out = [];
    const size = Math.min(w, h);
    const oranges = ['#f7a531', '#f58b1f', '#fbbf4a', '#f07a1a', '#f9b23c'];
    const heads = 2 + Math.floor(r() * 3);
    for (let i = 0; i < heads; i += 1) {
      const rad = Math.min(size * (0.2 + r() * 0.08), w / (heads * 1.9));
      const reach = rad * 1.15;
      const cx = reach + ((i + 0.5) / heads) * (w - reach * 2) + (r() - 0.5) * rad * 0.4;
      const cy = Math.min(h - reach, Math.max(reach, h * (0.35 + r() * 0.3)));
      const start = r() * Math.PI * 2;
      const petals = 5;
      for (let k = 0; k < petals; k += 1) {
        const a = start + (Math.PI * 2 * k) / petals + (r() - 0.5) * 0.3;
        out.push({
          kind: 'blob', wet: true,
          x: cx + Math.cos(a) * rad * 0.48,
          y: cy + Math.sin(a) * rad * 0.48,
          rx: rad * (0.52 + r() * 0.1),
          ry: rad * (0.46 + r() * 0.1),
          angle: a,
          color: pick(r, oranges),
          opacity: 0.68 + r() * 0.2,
        });
        // Wet-in-wet: a paler bloom dropped into each petal.
        out.push({
          kind: 'blob', wet: true,
          x: cx + Math.cos(a) * rad * 0.42,
          y: cy + Math.sin(a) * rad * 0.42,
          rx: rad * 0.28,
          ry: rad * 0.24,
          angle: a,
          color: '#fcd27a',
          opacity: 0.45,
        });
        // A fine vein follows the fold from the throat into the outer petal.
        out.push({
          kind: 'blob',
          x: cx + Math.cos(a) * rad * 0.46,
          y: cy + Math.sin(a) * rad * 0.46,
          rx: rad * 0.29, ry: rad * 0.018, angle: a,
          color: '#b75c2d', opacity: 0.36, filter: null,
        });
      }
      out.push({ kind: 'blob', x: cx, y: cy, rx: rad * 0.17, ry: rad * 0.17, color: '#d9a441', opacity: 0.95, filter: null });
      out.push({ kind: 'blob', x: cx, y: cy, rx: rad * 0.11, ry: rad * 0.11, color: '#5a2a0e', opacity: 0.95, filter: null });
    }
    return out;
  }

  // Flower heads down both sides of the page, behind everything, with no
  // straight strokes: every head type, each in its own poster-palette
  // colours, kept inside the page.
  const FOLIAGE = [['#2f6b3a', '#7ac04a'], ['#1f4d3a', '#5aa83f'], ['#3f8f3a', LIME], ['#24563f', '#8ec63f']];

  // Leaves fanned out evenly from under a flower head, painted before it
  // so they sit behind: a short back row first, then longer leaves over
  // its gaps. tilt squashes the fan to match a side-view head.
  function foliage(r, x, y, rad, out, tilt = 1) {
    const greens = pick(r, FOLIAGE);
    const n = 5 + Math.floor(r() * 2);
    const step = (Math.PI * 2) / n;
    const start = r() * Math.PI * 2;
    [[1.15, 0.15, 0.3, 0.5], [1.35, 0.2, 0.36, 0]].forEach(([min, span, ratio, shift], row) => {
      for (let i = 0; i < n; i += 1) {
        const a = start + step * (i + shift) + (r() - 0.5) * step * 0.25;
        const len = rad * (min + r() * span) * Math.hypot(Math.cos(a), Math.sin(a) * tilt);
        out.push({
          kind: 'petal',
          x,
          y,
          len,
          width: len * ratio,
          angle: Math.atan2(Math.sin(a) * tilt, Math.cos(a)),
          colors: row ? greens : [greens[1], greens[0]],
          curl: 0.3,
        });
      }
    });
  }

  // A curved stem hanging down from under a flower, with a leaf or two
  // growing from it. The first leaf is on the side facing the page centre
  // (inward: 1 on the left side, -1 on the right) so it isn't cut off.
  function stems(r, x, y, rad, out, inward) {
    const greens = pick(r, FOLIAGE);
    const len = rad * (2.4 + r() * 1.1);
    const angle = Math.PI / 2 + (r() - 0.5) * 0.5;
    const sway = (r() < 0.5 ? -1 : 1) * rad * (0.25 + r() * 0.3);
    out.push({ kind: 'stem', x, y, len, width: Math.max(5, rad * 0.14), angle, colors: greens, sway });
    // The same curve stem() draws, so leaves start right on it.
    const on = (t) => {
      const u = 1 - t;
      const px = 3 * u * u * t * len * 0.33 + 3 * u * t * t * len * 0.66 + t * t * t * len;
      const py = 3 * u * u * t * sway - 3 * u * t * t * sway * 0.8;
      return [x + px * Math.cos(angle) - py * Math.sin(angle), y + px * Math.sin(angle) + py * Math.cos(angle)];
    };
    const leaves = r() < 0.75 ? 1 + (r() < 0.4 ? 1 : 0) : 0;
    for (let i = 0; i < leaves; i += 1) {
      const t = 0.5 + i * 0.14 + r() * 0.08;
      const [lx, ly] = on(t);
      const [bx, by] = on(t - 0.05);
      const leafLen = rad * (i ? 0.6 : 0.75 + r() * 0.2);
      out.push({
        kind: 'petal',
        x: lx,
        y: ly,
        len: leafLen,
        width: leafLen * 0.36,
        // Up along the stem, then out to one side.
        angle: Math.atan2(by - ly, bx - lx) + (i ? -1 : 1) * inward * (0.65 + r() * 0.25),
        colors: [greens[1], greens[0]],
        curl: 0.3,
      });
    }
  }

  const gardenLoads = [...LOADS,
    ['#a42653', '#ff897e'], ['#df612c', '#ffbe50'], ['#9b326e', '#fa98bb'],
    ['#007f83', '#71dfc3'], ['#62439e', '#dca6ee'], ['#b27616', '#ffe895'],
  ];

  LAYOUTS.garden = function garden(r, w, h, host) {
    const out = [];
    // Areas the flowers stay out of, relative to the garden.
    const base = host.getBoundingClientRect();
    const keepOut = [...host.querySelectorAll('[data-garden-avoid], .hero-poster, .canvas-painting, .pillar h3, .pillar p, .card, .map, .tagline, .tagline-canvas, .section-title, .section--tag .section-lead')].map((node) => {
      const b = node.getBoundingClientRect();
      return { x0: b.left - base.left, y0: b.top - base.top, x1: b.right - base.left, y1: b.bottom - base.top };
    });
    const blocked = (x, y, rad) => keepOut.some((k) => {
      const dx = Math.max(k.x0 - x, 0, x - k.x1);
      const dy = Math.max(k.y0 - y, 0, y - k.y1);
      return dx * dx + dy * dy < rad * rad;
    });
    const size = Math.max(64, Math.min(170, w * 0.11));
    const types = Object.keys(HEADS);
    const planted = [];
    const target = Math.ceil(h / 180);
    let type = Math.floor(r() * types.length);
    // Sample the whole background. Favor open gaps between existing flowers,
    // allowing smaller blooms to occupy narrow spaces beside the content.
    for (let slot = 0; slot < target; slot += 1) {
      let best;
      let bestGap = -Infinity;
      for (let attempt = 0; attempt < 96; attempt += 1) {
        const rad = size * (w < 600 ? 0.22 + r() * 0.72 : 0.28 + r() * 0.67);
        const reach = rad * 1.7;
        if (2 * reach > w || 5.2 * rad > h) continue;
        const x = r() * w;
        const y = reach + r() * (h - reach - 3.5 * rad);
        if (blocked(x, y, rad * 1.3)) continue;
        let gap = Math.hypot(w, h);
        for (const flower of planted) {
          gap = Math.min(gap, Math.hypot(x - flower.x, y - flower.y) - 1.5 * (flower.rad + rad));
        }
        if (gap >= 0 && gap > bestGap) {
          bestGap = gap;
          best = { x, y, rad };
        }
      }
      if (!best) continue;
      planted.push(best);
    }
    let palette = [];
    planted.sort((a, b) => a.y - b.y);
    // Reserve a well-sized bloom for the rose even on sparse mobile layouts.
    const visibleBlooms = planted.filter(({ x, rad }) => x >= rad * 1.2 && x <= w - rad * 1.2);
    const candidates = visibleBlooms.length ? visibleBlooms : planted;
    const rose = candidates.reduce((best, spot) => !best || spot.rad > best.rad ? spot : best, null);
    for (const spot of planted) {
      const { x, y, rad } = spot;
      type = (type + 1 + Math.floor(r() * (types.length - 1))) % types.length;
      if (spot === rose) type = types.indexOf('oilRose');
      const from = out.length;
      stems(r, x, y, rad, out, x < w / 2 ? 1 : -1);
      // The zinnia is seen from the side, so its leaves are squashed too.
      const leafStart = out.length;
      foliage(r, x, y, rad, out, types[type] === 'zinnia' ? 0.6 : 1);
      const headStart = out.length;
      if (!palette.length) palette = gardenLoads.slice();
      const [load] = palette.splice(Math.floor(r() * palette.length), 1);
      HEADS[types[type]](r, x, y, rad, load, out);
      for (let i = from; i < out.length; i += 1) {
        out[i].layer = i < leafStart ? 0 : i < headStart ? 1 : (out[i].layer ?? 2);
      }
      // Flat petals, no ridge lines: the paint texture comes from the
      // shader (or, without WebGL, one #paint filter over the flower).
      for (let i = from; i < out.length; i += 1) {
        out[i].group = from;
        out[i].ridges = 0;
        // Broad, loaded strokes rather than thin commas.
        if (out[i].kind === 'petal') out[i].width *= 1.4;
      }
    }
    // The shader uses contiguous flower groups for its depth textures.
    if (!shaderRequested && !NO_GL) out.sort((a, b) => a.layer - b.layer);
    return out;
  };

  // A canvas covered edge to edge in garden flowers: staggered rows of
  // every head type, leaves first so they sit behind the heads.
  function bouquet(r, w, h) {
    const out = [];
    const types = Object.keys(HEADS);
    const rad = Math.max(22, Math.min(46, h * 0.2));
    const step = rad * 2.1;
    let palette = [];
    let type = Math.floor(r() * types.length);
    const spots = [];
    for (let row = 0, y = rad * 0.6; y < h + rad; row += 1, y += step * 0.8) {
      for (let x = (row % 2) * step / 2; x < w + rad; x += step) {
        spots.push([x + (r() - 0.5) * rad * 0.6, y + (r() - 0.5) * rad * 0.6]);
      }
    }
    // Shuffled, so flowers paint in at random spots rather than row by row.
    for (let i = spots.length - 1; i > 0; i -= 1) {
      const j = Math.floor(r() * (i + 1));
      [spots[i], spots[j]] = [spots[j], spots[i]];
    }
    for (const [fx, fy] of spots) {
      const scale = 0.8 + r() * 0.4;
      type = (type + 1 + Math.floor(r() * (types.length - 1))) % types.length;
      const from = out.length;
      foliage(r, fx, fy, rad * scale, out, types[type] === 'zinnia' ? 0.6 : 1);
      for (let i = from; i < out.length; i += 1) out[i].layer = 0;
      if (!palette.length) palette = gardenLoads.slice();
      const [load] = palette.splice(Math.floor(r() * palette.length), 1);
      const headStart = out.length;
      HEADS[types[type]](r, fx, fy, rad * scale, load, out);
      for (let i = headStart; i < out.length; i += 1) out[i].layer = 2 + (out[i].layer ?? 2);
    }
    return out.sort((a, b) => a.layer - b.layer);
  }

  // Each host paints in once per load; resizes repaint it finished.
  const played = new WeakSet();
  const pending = new WeakMap();
  const sizes = new WeakMap();
  // Hosts that have scrolled into view, so a repaint that isn't ready
  // until later still starts painting.
  const inView = new WeakSet();
  // When each garden started painting in, so a repaint mid-way carries on.
  const starts = new WeakMap();

  // Garden shader. The garden's flowers are drawn once as flat SVG, then a
  // WebGL pass turns them into oil paint: Kuwahara clumping, mottled
  // splotches with white pooling, impasto lighting and dry ragged edges. A second, cheap pass paints each flower
  // in, sweeping round its circle. Without WebGL the SVG garden is used.
  const VERT = `
    attribute vec2 a_pos;
    varying vec2 v_uv;
    void main() {
      v_uv = a_pos * 0.5 + 0.5;
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }`;

  const NOISE = `
    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }
    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
    }`;

  const PAINT_FRAG = `
    precision highp float;
    uniform sampler2D u_img;
    uniform vec2 u_res;
    uniform float u_seed;
    uniform float u_scale;
    uniform vec4 u_flowers[32];
    uniform int u_count;
    uniform sampler2D u_depth;
    varying vec2 v_uv;
    ${NOISE}

    // Inner shadows from the height map: a spot is shaded when a higher
    // petal lies close by, most of all on the side the light comes from
    // (top left), so every petal sits in the shadow of the ones over it.
    float shadowAt(vec2 uv) {
      float d0 = texture2D(u_depth, uv).r;
      vec2 px = u_scale / u_res;
      vec2 light = normalize(vec2(-0.55, 0.65));
      float sh = 0.0;
      for (int i = 0; i < 12; i++) {
        float a = float(i) * 0.5236;
        vec2 dir = vec2(cos(a), sin(a));
        float w = 0.35 + 0.65 * max(0.0, dot(dir, light));
        for (int k = 1; k <= 3; k++) {
          float rad = float(k) * float(k) * 1.6 + 1.5;
          float dd = texture2D(u_depth, uv + dir * px * rad).r - d0;
          sh += smoothstep(0.004, 0.05, dd) * w * (1.0 - rad / 18.0);
        }
      }
      return clamp(sh / 5.0, 0.0, 1.0);
    }

    // Lit rims: the edge of a petal that faces the light, where it rises
    // over the petal beneath.
    float rimAt(vec2 uv) {
      vec2 px = u_scale / u_res;
      vec2 light = normalize(vec2(-0.55, 0.65));
      float d0 = texture2D(u_depth, uv).r;
      float below = texture2D(u_depth, uv + light * px * 3.0).r;
      return smoothstep(0.004, 0.05, d0 - below);
    }

    // Brush direction: outward from the nearest flower centre, the way
    // petals and leaves are pulled from the middle.
    vec2 brushDir(vec2 pb) {
      vec2 best = vec2(1.0, 0.0);
      float bestD = 1e9;
      for (int i = 0; i < 32; i++) {
        if (i >= u_count) break;
        vec2 d = pb - u_flowers[i].xy;
        float l = dot(d, d);
        if (l < bestD) {
          bestD = l;
          best = d;
        }
      }
      return length(best) > 0.5 ? normalize(best) : vec2(1.0, 0.0);
    }

    // Kuwahara: the flattest of four neighbourhoods wins, which clumps
    // colour into strokes the way a loaded brush lays it down.
    vec4 kuwahara(vec2 uv) {
      vec2 px = 1.0 / u_res;
      vec4 best = texture2D(u_img, uv);
      float bestVar = 1e9;
      for (int q = 0; q < 4; q++) {
        vec2 dir = vec2(q == 0 || q == 2 ? -1.0 : 1.0, q < 2 ? -1.0 : 1.0);
        vec4 sum = vec4(0.0);
        float sum2 = 0.0;
        for (int x = 0; x <= 4; x++) {
          for (int y = 0; y <= 4; y++) {
            vec4 c = texture2D(u_img, uv + dir * vec2(float(x), float(y)) * px * u_scale * 1.8);
            float l = dot(c.rgb, vec3(0.299, 0.587, 0.114)) + c.a * 0.5;
            sum += c;
            sum2 += l * l;
          }
        }
        vec4 mean = sum / 25.0;
        float ml = dot(mean.rgb, vec3(0.299, 0.587, 0.114)) + mean.a * 0.5;
        float v = sum2 / 25.0 - ml * ml;
        if (v < bestVar) {
          bestVar = v;
          best = mean;
        }
      }
      return best;
    }

    // Soft copy of the paint: two rings of taps, so edges get a ramp the
    // dry brush can break up, and colour to fill the frayed hairs with.
    vec4 soft(vec2 uv, float radius) {
      vec2 px = radius * u_scale / u_res;
      vec4 sum = texture2D(u_img, uv) * 2.0;
      for (int i = 0; i < 12; i++) {
        float a = float(i) * 0.5236;
        vec2 d = vec2(cos(a), sin(a));
        sum += texture2D(u_img, uv + d * px * 0.5);
        sum += texture2D(u_img, uv + d * px);
      }
      return sum / 26.0;
    }

    // Splotches: soft, uneven blobs of paint at a few sizes.
    float splotch(vec2 p) {
      return noise(p * 0.025 + u_seed) * 0.5
        + noise(p * 0.06 - u_seed) * 0.32
        + noise(p * 0.14 + 7.0) * 0.18;
    }

    // Canvas weave height: raised thread bumps, alternating across and
    // down, so thin paint catches on the tops and skips the gaps.
    float weave(vec2 p) {
      vec2 cell = floor(p / 5.0);
      vec2 f = fract(p / 5.0) - 0.5;
      if (mod(cell.x + cell.y, 2.0) > 0.5) f = f.yx;
      return clamp(1.0 - f.x * f.x * 3.0 - f.y * f.y * 9.0, 0.0, 1.0);
    }

    void main() {
      vec2 p = v_uv * u_res / u_scale;
      // Most of the page is empty: bail out before the expensive passes.
      vec4 s = soft(v_uv, 7.0);
      if (s.a < 0.004) {
        gl_FragColor = vec4(0.0);
        return;
      }
      vec4 c = kuwahara(v_uv);

      // Bristle hairs: long thin streaks along the brush direction, which
      // fray the stroke ends and streak the paint inside.
      vec2 pb = vec2(v_uv.x, 1.0 - v_uv.y) * u_res;
      vec2 n = brushDir(pb);
      vec2 q = vec2(dot(p, n), dot(p, vec2(-n.y, n.x)));
      float hair = noise(vec2(q.x * 0.035, q.y * 0.55) + u_seed) * 0.7 + noise(vec2(q.x * 0.08, q.y * 1.3)) * 0.3;

      float h0 = splotch(p);
      float wv = weave(p);

      // Coverage: the soft ramp, broken by bristle hairs, the weave and the
      // splotches. Solid inside, frayed and dry at the edge.
      float cover = s.a + (hair - 0.5) * 0.75 + (wv - 0.5) * 0.08 + (h0 - 0.5) * 0.2;
      float a = smoothstep(0.42, 0.62, cover);
      a = max(a, smoothstep(0.9, 0.98, s.a) * smoothstep(0.5, 0.9, c.a));
      if (a < 0.004) {
        gl_FragColor = vec4(0.0);
        return;
      }

      // Colour from the clumped paint inside, from the soft copy out in the
      // hairs where the clumped copy has none.
      vec3 rgb = c.a > 0.3 ? c.rgb / c.a : s.rgb / max(s.a, 0.004);

      // Mottled colour: darker and lighter blotches, with white paint
      // pooling in the thickest ones, like a double-loaded brush.
      rgb *= 0.82 + h0 * 0.36;
      rgb = mix(rgb, vec3(1.0), smoothstep(0.62, 0.82, h0) * 0.35);
      // Impasto: the blobs stand up a little, lit from the top left.
      float hx = splotch(p + vec2(2.0, 0.0));
      float hy = splotch(p + vec2(0.0, 2.0));
      vec3 nn = normalize(vec3((h0 - hx) * 6.0, (h0 - hy) * 6.0, 1.0));
      rgb *= 0.92 + dot(nn, normalize(vec3(-0.5, -0.6, 0.65))) * 0.1;
      // Inner shadows under overlapping petals, cooler and deeper than the
      // paint, a lit rim on top edges, and depth towards each centre.
      float sh = shadowAt(v_uv);
      rgb = mix(rgb, rgb * vec3(0.5, 0.42, 0.55), sh * 0.6);
      rgb += rimAt(v_uv) * 0.1 * (1.0 - sh);
      float centreDist = 1e9;
      float centreSize = 1.0;
      for (int i = 0; i < 32; i++) {
        if (i >= u_count) break;
        float l = length(pb - u_flowers[i].xy);
        if (l < centreDist) {
          centreDist = l;
          centreSize = u_flowers[i].z;
        }
      }
      rgb *= mix(0.62, 1.0, smoothstep(0.0, centreSize * 0.12, centreDist));

      // A hint of the weave through the paint.
      rgb *= 0.97 + wv * 0.05;
      // Brush streaks: lighter and darker hairs through the whole stroke,
      // stronger where the paint thins at the edge.
      float thin = 1.0 - smoothstep(0.6, 0.95, s.a);
      rgb *= 0.93 + hair * 0.14;
      rgb = mix(rgb, rgb * 1.12 + 0.05, thin * hair * 0.5);

      gl_FragColor = vec4(clamp(rgb, 0.0, 1.0) * a, a);
    }`;

  const REVEAL_FRAG = `
    precision highp float;
    uniform sampler2D u_paint;
    uniform vec2 u_res;
    uniform float u_time;
    uniform float u_dur;
    uniform vec4 u_flowers[32];
    uniform int u_count;
    varying vec2 v_uv;
    ${NOISE}

    void main() {
      vec2 p = vec2(v_uv.x, 1.0 - v_uv.y) * u_res;
      float mask = 0.0;
      for (int i = 0; i < 32; i++) {
        if (i >= u_count) break;
        vec4 f = u_flowers[i];
        vec2 d = p - f.xy;
        float dist = length(d);
        if (dist > f.z) continue;
        // The brush goes round the flower from a random start, the centre
        // filling in as it goes.
        float ang = fract((atan(d.y, d.x) + 3.14159) / 6.28318 + hash(vec2(float(i), 1.0)));
        float prog = smoothstep(0.0, 1.0, (u_time - f.w) / u_dur) * 1.15;
        float front = ang * (0.6 + 0.4 * dist / f.z) + (noise(p * 0.08) - 0.5) * 0.08;
        mask = max(mask, smoothstep(front, front + 0.06, prog));
      }
      gl_FragColor = texture2D(u_paint, v_uv) * mask;
    }`;

  const GARDEN_STEP = 380;
  const GARDEN_DUR = 1400;

  function compile(gl, vert, frag) {
    const prog = gl.createProgram();
    [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]].forEach(([type, src]) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
      gl.attachShader(prog, sh);
    });
    gl.bindAttribLocation(prog, 0, 'a_pos');
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    return prog;
  }

  function texture(gl, w, h, source) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (source) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    return tex;
  }

  // Returns false when WebGL can't be used, so the caller paints SVG.
  function paintGarden(host, r, width, height, animate) {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true });
    if (!gl) return false;
    const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    // 0.6: the paint is soft anyway, and it keeps the GPU (and laptop) cool.
    const scale = Math.min(0.6, maxTex / height, maxTex / width, Math.sqrt(16e6 / (width * height)));
    const bw = Math.floor(width * scale);
    const bh = Math.floor(height * scale);
    let paintProg;
    let revealProg;
    try {
      paintProg = compile(gl, VERT, PAINT_FRAG);
      revealProg = compile(gl, VERT, REVEAL_FRAG);
    } catch (err) {
      console.warn(err);
      return false;
    }

    // The flat flowers, drawn once, finished, with no SVG filters.
    const specs = LAYOUTS.garden(r, width, height, host);
    const flowers = [];
    specs.forEach((s) => {
      s.filter = null;
      let f = flowers[flowers.length - 1];
      if (!f || f.group !== s.group) {
        f = { group: s.group, x: s.x, y: s.y, rad: 0 };
        flowers.push(f);
      }
      f.rad = Math.max(f.rad, Math.hypot(s.x - f.x, s.y - f.y) + s.len * 1.2);
    });
    const svg = el('svg', { width: bw, height: bh, viewBox: `0 0 ${width.toFixed(0)} ${height.toFixed(0)}` });
    const defs = el('defs', {});
    svg.append(defs);
    // Fix each petal's curl up front so the height map matches exactly.
    specs.forEach((s) => {
      if (s.kind === 'petal') s.bend = (r() - 0.5) * (s.curl ?? 0.8);
    });
    specs.forEach((s) => svg.append(DRAW[s.kind || 'stroke'](r, defs, false, s).node));

    // Height map: the same shapes in grey, each one lighter than the ones
    // painted before it within its flower, so the shader knows which petal
    // lies over which and can shade under the overlaps.
    const sizesByGroup = new Map();
    specs.forEach((s) => sizesByGroup.set(s.group, (sizesByGroup.get(s.group) || 0) + 1));
    const depthSvg = el('svg', { width: bw, height: bh, viewBox: `0 0 ${width.toFixed(0)} ${height.toFixed(0)}` });
    const depthDefs = el('defs', {});
    depthSvg.append(depthDefs, el('rect', { width: '100%', height: '100%', fill: '#000' }));
    let seen = 0;
    let lastGroup = null;
    specs.forEach((s) => {
      if (s.group !== lastGroup) {
        seen = 0;
        lastGroup = s.group;
      }
      const n = sizesByGroup.get(s.group);
      const v = Math.round(40 + (215 * seen) / Math.max(1, n - 1));
      seen += 1;
      depthSvg.append(DRAW[s.kind || 'stroke'](r, depthDefs, false, { ...s, flat: `rgb(${v},${v},${v})` }).node);
    });

    canvas.className = 'strokes';
    // Fixed pixel size, so the page growing a little doesn't stretch it.
    canvas.style.height = `${height}px`;
    canvas.setAttribute('aria-hidden', 'true');
    canvas.width = bw;
    canvas.height = bh;
    // The old garden stays up until this one has drawn, so a repaint
    // never flashes blank.
    function swapIn() {
      const old = host.querySelector(':scope > .strokes');
      if (old === canvas) return;
      if (old) {
        // Free the previous shader's context before replacing it.
        old.dataset.retired = '';
        const prev = old.getContext && old.getContext('webgl');
        const lose = prev && prev.getExtension('WEBGL_lose_context');
        if (lose) lose.loseContext();
        old.replaceWith(canvas);
      } else {
        host.prepend(canvas);
      }
    }

    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const uniform = (prog, name) => gl.getUniformLocation(prog, name);
    const flowerData = new Float32Array(32 * 4);
    flowers.slice(0, 32).forEach((f, i) => {
      flowerData.set([f.x * scale, f.y * scale, f.rad * scale, i * GARDEN_STEP], i * 4);
    });

    // Not played yet: wait for play(). Played: carry on from when it
    // started (a repaint mid-animation keeps painting). Reduced motion:
    // show it finished.
    let start = null;
    if (!animate) start = !still.matches && starts.has(host) ? starts.get(host) : -Infinity;
    const state = { start, ready: false, frame: 0 };
    let painted;

    function draw(now) {
      if (!state.ready) return;
      const t = state.start === -Infinity ? 1e9 : state.start === null ? -1 : now - state.start;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, bw, bh);
      gl.useProgram(revealProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, painted);
      gl.uniform1i(uniform(revealProg, 'u_paint'), 0);
      gl.uniform2f(uniform(revealProg, 'u_res'), bw, bh);
      gl.uniform1f(uniform(revealProg, 'u_time'), t);
      gl.uniform1f(uniform(revealProg, 'u_dur'), GARDEN_DUR);
      gl.uniform4fv(uniform(revealProg, 'u_flowers'), flowerData);
      gl.uniform1i(uniform(revealProg, 'u_count'), Math.min(32, flowers.length));
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      const end = Math.min(32, flowers.length) * GARDEN_STEP + GARDEN_DUR;
      if (t >= 0 && t < end) state.frame = requestAnimationFrame(draw);
    }

    state.play = () => {
      state.start = performance.now();
      starts.set(host, state.start);
      cancelAnimationFrame(state.frame);
      state.frame = requestAnimationFrame(draw);
    };

    const img = new Image();
    const depthImg = new Image();
    let loaded = 0;
    const fallback = () => {
      host.dataset.noGl = '';
      paint(host, [...document.querySelectorAll('[data-strokes]')].indexOf(host));
      if (played.has(host)) pending.delete(host);
    };
    img.onload = depthImg.onload = () => {
      loaded += 1;
      if (loaded < 2) return;
      try {
        render();
      } catch (err) {
        // Some browsers refuse SVG images as WebGL textures.
        console.warn(err);
        fallback();
      }
    };
    img.onerror = depthImg.onerror = fallback;
    canvas.addEventListener('webglcontextlost', (event) => {
      if ('retired' in canvas.dataset) return;
      event.preventDefault();
      console.warn('garden: WebGL context lost, using SVG');
      fallback();
    });

    function render() {
      // Flat flowers into a texture, then the paint pass into a second one.
      const flat = document.createElement('canvas');
      flat.width = bw;
      flat.height = bh;
      flat.getContext('2d').drawImage(img, 0, 0, bw, bh);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      const src = texture(gl, bw, bh, flat);
      const depthCanvas = document.createElement('canvas');
      depthCanvas.width = bw;
      depthCanvas.height = bh;
      depthCanvas.getContext('2d').drawImage(depthImg, 0, 0, bw, bh);
      const depth = texture(gl, bw, bh, depthCanvas);
      painted = texture(gl, bw, bh, null);
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, painted, 0);
      gl.viewport(0, 0, bw, bh);
      gl.useProgram(paintProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, src);
      gl.uniform1i(uniform(paintProg, 'u_img'), 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, depth);
      gl.uniform1i(uniform(paintProg, 'u_depth'), 1);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform2f(uniform(paintProg, 'u_res'), bw, bh);
      gl.uniform1f(uniform(paintProg, 'u_seed'), (baseSeed % 997) * 0.37);
      gl.uniform1f(uniform(paintProg, 'u_scale'), scale);
      gl.uniform4fv(uniform(paintProg, 'u_flowers'), flowerData);
      gl.uniform1i(uniform(paintProg, 'u_count'), Math.min(32, flowers.length));
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      // Paint in horizontal bands, a few per frame: one full-page draw of
      // this shader can run long enough for the GPU watchdog to kill the
      // context, which leaves the garden blank.
      const BAND = 160;
      let row = 0;
      const bands = () => {
        if (gl.isContextLost()) return;
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        gl.viewport(0, 0, bw, bh);
        gl.useProgram(paintProg);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, depth);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, src);
        gl.enable(gl.SCISSOR_TEST);
        for (let k = 0; k < 3 && row < bh; k += 1) {
          gl.scissor(0, row, bw, Math.min(BAND, bh - row));
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          row += BAND;
        }
        gl.disable(gl.SCISSOR_TEST);
        gl.flush();
        if (row < bh) {
          requestAnimationFrame(bands);
          return;
        }
        state.ready = true;
        // On the page first, then draw: a frame drawn while the canvas is
        // off the page can be dropped, leaving it blank.
        swapIn();
        draw(performance.now());
      };
      bands();
    }
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
    depthImg.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(depthSvg))}`;

    if (animate) {
      pending.set(host, state);
      if (inView.has(host)) play(host);
    }
    else pending.delete(host);
    return true;
  }

  // Make a small library of pigment impressions once. Broad, feathered
  // pools break up the colour and fine broken lines follow the brush pull.
  const impressions = [];
  function pigmentImpressions() {
    if (impressions.length) return impressions;
    const r = rng(baseSeed + 231);
    for (let stamp = 0; stamp < 6; stamp += 1) {
      const tile = document.createElement('canvas');
      tile.width = 192;
      tile.height = 80;
      const ink = tile.getContext('2d');
      for (let i = 0; i < 85; i += 1) {
        const x = r() * tile.width;
        const y = r() * tile.height;
        const radius = 2 + r() * 16;
        const tone = r() < 0.47 ? '255,242,213' : '44,24,49';
        ink.save();
        ink.translate(x, y);
        ink.scale(1 + r() * 1.4, 0.55 + r() * 0.65);
        const pool = ink.createRadialGradient(0, 0, 0, 0, 0, radius);
        pool.addColorStop(0, `rgba(${tone},0.48)`);
        pool.addColorStop(0.55, `rgba(${tone},0.31)`);
        pool.addColorStop(1, `rgba(${tone},0)`);
        ink.fillStyle = pool;
        ink.fillRect(-radius, -radius, 2 * radius, 2 * radius);
        ink.restore();
      }
      for (let i = 0; i < 110; i += 1) {
        ink.fillStyle = r() < 0.6 ? 'rgba(255,246,223,0.45)' : 'rgba(55,32,41,0.3)';
        ink.fillRect(r() * tile.width, r() * tile.height, 1 + r() * 22, 0.5 + r());
      }
      impressions.push(tile);
    }
    return impressions;
  }

  // Width at first contact, pressure at mid-stroke, and separation at lift.
  const brushTips = [
    { heel: 0.08, belly: 1, lift: 0.13, scatter: 0.09, coverage: 1.3, hook: 0 },
    { heel: 0.52, belly: 0.88, lift: 0.52, scatter: 0.12, coverage: 1.48, hook: 0 },
    { heel: 0.16, belly: 1.12, lift: 0.76, scatter: 0.28, coverage: 0.92, hook: 0.08 },
    { heel: 0.29, belly: 0.84, lift: 0.04, scatter: 0.06, coverage: 1.24, hook: 0.65 },
  ];

  // Accumulate pigment directly into a bounded bitmap. Each mark is drawn
  // once, so revealing a new petal costs the same anywhere on the page.
  function dab(ctx, s, r, from = 0, to = 1) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle || 0);
    if (from > 0 || to < 1) {
      const left = s.kind === 'blob' ? -s.rx : -s.width - 4;
      const right = s.kind === 'blob' ? s.rx : s.len * 1.1 + s.width + 4;
      const reach = s.ry || (s.width + Math.abs(s.sway || 0) + 5);
      ctx.beginPath();
      ctx.rect(left + from * (right - left), -reach, (to - from) * (right - left), reach * 2);
      ctx.clip();
    }
    if (s.oil) {
      // Opaque rose underpaint, then curved filbert strokes that turn from
      // the warm throat towards the irregular, pale rim of the petal.
      ctx.scale(s.len / 100, s.width / 100);
      const contour = new Path2D('M0 0 C10 -18 41 -50 73 -47 C91 -47 102 -32 96 -14 Q91 -6 98 2 C105 22 90 45 70 45 C43 46 15 19 0 0Z');
      ctx.fillStyle = s.colors[0];
      ctx.fill(contour);
      ctx.clip(contour);
      for (let j = 0; j < 16; j += 1) {
        const lane = (j + 0.5) / 16 - 0.5;
        const end = 95 - 55 * lane * lane + 4 * r();
        const tip = 100 * lane;
        ctx.strokeStyle = pick(r, [s.colors[1], s.colors[1], '#f2b1ac', '#d38c99']);
        ctx.lineWidth = 6 + r() * 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(4 + r() * 12, lane * 11);
        ctx.bezierCurveTo(39, tip * 0.78 - 5, 75, tip * 1.16, end, tip);
        ctx.stroke();
      }
      ctx.strokeStyle = '#ffe1cc';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(71, -42);
      ctx.quadraticCurveTo(91, -43, 94, -22);
      ctx.stroke();
      ctx.globalAlpha = 0.36;
      ctx.drawImage(pick(r, pigmentImpressions()), 0, -50, 100, 100);
    } else if (s.wet) {
      ctx.scale(s.rx / 100, s.ry / 100);
      const contour = new Path2D(washPath(r, 90, 90) + 'Z');
      const tint = ctx.createRadialGradient(-28, -12, 7, 4, 0, 100);
      tint.addColorStop(0, s.color + '55');
      tint.addColorStop(0.65, s.color + 'be');
      tint.addColorStop(1, s.color);
      ctx.globalAlpha = s.opacity;
      ctx.fillStyle = tint;
      ctx.fill(contour);
      ctx.clip(contour);
      ctx.lineWidth = 5.5;
      ctx.globalAlpha *= 0.48;
      ctx.strokeStyle = s.color;
      ctx.stroke(contour);
      ctx.globalAlpha *= 0.6;
      ctx.drawImage(pick(r, pigmentImpressions()), -100, -100, 200, 200);
    } else if (s.kind === 'blob') {
      ctx.globalAlpha = s.opacity ?? 0.6;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, s.rx, s.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.clip();
      ctx.globalAlpha *= 0.22;
      ctx.drawImage(pick(r, pigmentImpressions()), -s.rx, -s.ry, s.rx * 2, s.ry * 2);
    } else if (s.kind === 'stem') {
      ctx.strokeStyle = s.colors[0];
      ctx.lineWidth = s.width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(s.len / 3, s.sway, s.len * 2 / 3, -s.sway * 0.8, s.len, 0);
      ctx.stroke();
    } else {
      const half = s.width / 2;
      const curl = (r() - 0.5) * (s.curl ?? 0.8);
      const path = new Path2D(petalPath(s.len, half, curl));
      if (s.kind === 'petal') {
        // Source-atop keeps the shadow on existing pigment. Offset in page
        // coordinates so petals facing different ways share one light source.
        const offset = Math.min(3, half * 0.16);
        const cos = Math.cos(s.angle || 0);
        const sin = Math.sin(s.angle || 0);
        ctx.save();
        ctx.translate(offset * (cos + sin), offset * (cos - sin));
        ctx.globalCompositeOperation = 'source-atop';
        ctx.fillStyle = 'rgba(47, 32, 49, 0.34)';
        ctx.fill(path);
        ctx.restore();
      }
      // A split-loaded flat brush. The bristles spread under pressure,
      // carry one of the two pigments, then lift at slightly different tips.
      const colors = s.colors || [s.color, s.color];
      const lanes = 22;
      const brush = pick(r, brushTips);
      const hook = brush.hook * (r() < 0.5 ? -1 : 1);
      const split = 0.38 + r() * 0.24;
      for (let j = 0; j < lanes; j += 1) {
        const u = (j + 0.5) / lanes;
        const edge = 2 * u - 1;
        const end = s.len * (1 - r() * brush.scatter - 0.09 * edge * edge);
        const tip = half * (curl + hook + edge * brush.lift);
        const mid = half * (edge * brush.belly + curl * 0.65);
        const spread = half / lanes * (brush.coverage + (r() - 0.5) * 0.42);
        ctx.fillStyle = colors[u < split + (r() - 0.5) * 0.24 ? 0 : 1];
        ctx.globalAlpha = 0.78 + r() * 0.22;
        ctx.beginPath();
        ctx.moveTo(0, edge * half * brush.heel);
        ctx.bezierCurveTo(end * 0.20, mid - spread, end * 0.72, mid - spread, end, tip);
        ctx.bezierCurveTo(end * 0.72, mid + spread, end * 0.20, mid + spread, 0, edge * half * brush.heel);
        ctx.fill();
      }
      ctx.clip(path);
      ctx.globalAlpha = 0.17;
      ctx.globalCompositeOperation = 'source-atop';
      ctx.drawImage(pick(r, pigmentImpressions()), 0, -s.width, s.len * 1.05, s.width * 2);
    }
    ctx.restore();
  }

  const paintFrames = new WeakMap();
  function paintBitmap(host, layout, r, width, height, animate) {
    cancelAnimationFrame(paintFrames.get(host));
    const canvas = document.createElement('canvas');
    const scale = Math.min(window.devicePixelRatio || 1, 2, 8192 / width, 8192 / height, Math.sqrt(3000000 / (width * height)));
    canvas.width = Math.max(1, Math.floor(width * scale));
    canvas.height = Math.max(1, Math.floor(height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.className = 'strokes';
    canvas.setAttribute('aria-hidden', 'true');
    ctx.scale(canvas.width / width, canvas.height / height);
    const marks = layout(r, width, height, host);
    const old = host.querySelector(':scope > .strokes');
    if (old) old.replaceWith(canvas);
    else host.prepend(canvas);
    const groups = new Map();
    marks.forEach((mark, index) => {
      const key = mark.group ?? 0;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(index);
    });
    const started = performance.now();
    const tracks = Array.from(groups.values(), (indices, order) => {
      const weights = indices.map((i) => Math.min(162, Math.max(14, marks[i].len || marks[i].rx * 2)));
      const total = weights.reduce((sum, weight) => sum + weight, 0);
      const delay = 5000 * order / Math.max(1, groups.size - 1);
      return {
        indices, durations: weights.map((weight) => 5000 * weight / total),
        strokeStart: started + delay, cursor: 0, progress: 0,
      };
    });
    function render(now) {
      const deadline = performance.now() + 3;
      let unfinished = false;
      for (const track of tracks) {
        while (track.cursor < track.indices.length && performance.now() < deadline) {
          const duration = track.durations[track.cursor];
          const t = animate ? Math.max(0, Math.min(1, (now - track.strokeStart) / duration)) : 1;
          const next = t * t * (3 - 2 * t);
          if (next <= track.progress) break;
          const i = track.indices[track.cursor];
          dab(ctx, marks[i], rng(baseSeed + i * 7919 + 37), track.progress, next);
          track.progress = next;
          if (next < 1) break;
          track.strokeStart += duration;
          track.cursor += 1;
          track.progress = 0;
        }
        if (track.cursor < track.indices.length) unfinished = true;
      }
      if (unfinished) paintFrames.set(host, requestAnimationFrame(render));
    }
    render(performance.now());
  }

  function paint(host, index) {
    const layout = LAYOUTS[host.dataset.strokes];
    if (!layout) return;
    const { width, height } = host.getBoundingClientRect();
    if (!width || !height) return;
    sizes.set(host, [width, height]);
    const animate = !still.matches && !played.has(host);
    const r = rng(baseSeed + index * 7919);
    loadAt = Math.floor(r() * LOADS.length);
    if (!shaderRequested && !NO_GL) {
      played.add(host);
      paintBitmap(host, layout, r, width, height, animate);
      return;
    }
    if (host.dataset.strokes === 'garden' && !('noGl' in host.dataset) && !NO_GL && paintGarden(host, r, width, height, animate)) return;
    const svg = el('svg', {
      class: 'strokes',
      viewBox: `0 0 ${width.toFixed(0)} ${height.toFixed(0)}`,
      preserveAspectRatio: 'none',
      'aria-hidden': 'true',
      focusable: 'false',
    });
    const defs = el('defs', {});
    svg.append(defs);
    // Strokes that share a group (one flower) share one filter.
    const groups = new Map();
    const anims = layout(r, width, height, host).map((s) => {
      const { node, anim } = DRAW[s.kind || 'stroke'](r, defs, animate, s);
      if (s.group == null) {
        svg.append(node);
      } else {
        if (!groups.has(s.group)) {
          const g = el('g', { filter: 'url(#paint)' });
          groups.set(s.group, g);
          svg.append(g);
        }
        groups.get(s.group).append(node);
      }
      return anim;
    });
    const old = host.querySelector(':scope > .strokes');
    if (old) old.replaceWith(svg);
    else host.prepend(svg);
    if (animate) {
      pending.set(host, anims);
      if (inView.has(host)) play(host);
    }
    else pending.delete(host);
  }

  // Strokes start one after another, overlapping, so the piece builds up.
  function play(host) {
    const anims = pending.get(host);
    if (!anims || played.has(host)) return;
    played.add(host);
    if (anims.play) {
      anims.play();
      return;
    }
    // Busy paintings paint faster, so none takes much over six seconds.
    const gap = Math.min(55, 6000 / anims.length);
    anims.forEach((anim, i) => {
      setTimeout(() => anim.beginElement(), i * gap);
    });
  }

  // The page's canvas: a generated basket weave tile. Each crossing is a
  // raised thread bump, lit from the top left, alternating across and down,
  // with darker gaps between and a little jitter so it isn't machine-flat.
  // Bumps stay inside their cells, so the tile repeats without seams.
  function weave() {
    const CELL = 5;
    const TILE = 240;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const c = document.createElement('canvas');
    c.width = c.height = TILE * dpr;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const r = rng(baseSeed + 99);
    ctx.scale(dpr, dpr);
    ctx.fillStyle = '#d6ccb8';
    ctx.fillRect(0, 0, TILE, TILE);
    for (let i = 0; i < TILE / CELL; i += 1) {
      for (let j = 0; j < TILE / CELL; j += 1) {
        const across = (i + j) % 2 === 0;
        const tone = 236 + Math.floor((r() - 0.5) * 12);
        ctx.save();
        ctx.translate(i * CELL + CELL / 2 + (r() - 0.5) * 0.4, j * CELL + CELL / 2 + (r() - 0.5) * 0.4);
        if (!across) ctx.rotate(Math.PI / 2);
        const g = ctx.createLinearGradient(0, -CELL * 0.32, 0, CELL * 0.32);
        g.addColorStop(0, `rgb(${tone + 12}, ${tone + 10}, ${tone + 2})`);
        g.addColorStop(0.45, `rgb(${tone}, ${tone - 5}, ${tone - 16})`);
        g.addColorStop(1, `rgb(${tone - 34}, ${tone - 42}, ${tone - 58})`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(0, 0, CELL * (0.5 + r() * 0.04), CELL * (0.3 + r() * 0.04), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    document.documentElement.style.setProperty('--weave', `url(${c.toDataURL()})`);
  }

  document.addEventListener('DOMContentLoaded', () => {
    // The weave is decoration; never let it stop the flowers painting.
    try {
      weave();
    } catch (err) {
      console.warn('weave', err);
    }
    if (shaderRequested || NO_GL) addFilters();
    const hosts = [...document.querySelectorAll('[data-strokes]')];


    // The garden spans the whole page, so it starts as soon as any of it
    // shows; everything else waits until a quarter of it is in view.
    const watch = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const host = entry.target;
        if (!entry.isIntersecting) return;
        if (host.dataset.strokes !== 'garden' && entry.intersectionRatio < 0.25) return;
        inView.add(host);
        if (!sizes.has(host)) paint(host, hosts.indexOf(host));
        play(host);
        if (played.has(host)) watch.unobserve(host);
      });
    }, { threshold: [0, 0.25] });
    hosts.forEach((host) => watch.observe(host));

    // Repaint when a host changes size (window resize, the web font landing,
    // the map loading). Played hosts repaint finished.
    let timer;
    const resized = new Set();
    const observer = new ResizeObserver((entries) => {
      entries.forEach(({ target }) => {
        if (!sizes.has(target)) return;
        const [w0, h0] = sizes.get(target) || [0, 0];
        const { width, height } = target.getBoundingClientRect();
        // The garden only needs repainting when the page gets much taller
        // (it's drawn at a fixed height); everything else on any real change.
        const tall = target.dataset.strokes === 'garden' ? 240 : 40;
        if (Math.abs(width - w0) > 2 || Math.abs(height - h0) > tall) resized.add(target);
      });
      if (!resized.size) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        resized.forEach((host) => paint(host, hosts.indexOf(host)));
        resized.clear();
      }, 200);
    });
    hosts.forEach((host) => observer.observe(host));
  });
})();
