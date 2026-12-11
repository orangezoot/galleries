// tv.js — #PostAmericana: Circus Maximus. Builds a retro CRT set inside every
// [data-tv] element and flips through its channels with a burst of static.
// The picture is drawn through a WebGL CRT shader (curvature, phosphor mask,
// scanlines, bloom, grain); channels whose media can't be read by WebGL fall
// back to a plain <img>/<video> behind an SVG lens filter.
//
// Channels come from data-channels (JSON array) or, after mount, from
//   el.dispatchEvent(new CustomEvent('tv:channels', { detail: [...] }))
// Each channel is one of
//   'poster.png'                                   an image URL
//   { color: '#d7261e' }                           any CSS background
//   { src: 'a.jpg' | sources: ['a.jpg', 'b.jpg'],  still, ordered fallbacks
//     video: 'a.mp4' | videos: ['a.mp4', 'b.mp4'], optional, autoplays muted
//     alt, title, artist, href }                   alt text and metadata
// The set powers on and shows snow until channels arrive; without any after
// NOSIGNAL_MS it falls back to colour test cards. data-interval overrides the
// auto-advance delay in ms. After every settled change the mount dispatches
// 'tv:tuned' with the channel object as detail (null for snow or colours).

(() => {
  const INTERVAL = 20000; // ms between automatic channel changes
  const STATIC_MS = 450; // snow + roll; the picture swaps halfway through
  const SETTLE_MS = 350; // flash and settle once the snow clears
  const LOAD_MAX = 1500; // snow lasts at most this long waiting for a picture
  const OSD_MS = 1500; // how long "CH 03" stays on screen
  const POWER_MS = 800; // power-on animation before anything can tune in
  const NOSIGNAL_MS = 8000; // snow this long without channels, then colours
  const NOISE_W = 80; // HTML noise canvas is tiny and scaled up by CSS
  const NOISE_H = 60;
  const LENS = 0.09; // SVG fallback barrel strength (0 = flat)
  const MAP_W = 128; // SVG fallback displacement map resolution
  const MAP_H = 96;
  const MAX_DPR = 2;

  // Shader intensities. Each is a u_<name> uniform.
  const CRT = {
    curvature: 0.08, // barrel amount: how much straight lines bow outward
    scanlines: 0.22, // darkness of every other CSS pixel row
    mask: 0.3, // aperture-grille RGB stripe strength
    aberration: 0.004, // horizontal RGB separation, in screen widths
    bloom: 0.3, // soft glow from a 4-tap blur
    vignette: 0.6, // corner darkening
    noise: 0.05, // film grain
    flicker: 0.03, // frame-to-frame brightness wobble
  };

  const SVG = 'http://www.w3.org/2000/svg';
  // Safari applies SVG filters to <video> unreliably; its fallback is flat.
  const SAFARI = /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent);

  const PLACEHOLDERS = [
    { color: 'radial-gradient(circle at 50% 40%, #ff5a4d, #d7261e 60%, #9e1610)' },
    { color: 'linear-gradient(160deg, #8eecf5, #3fd0e0 50%, #1e8f9c)' },
    { color: 'radial-gradient(circle at 60% 60%, #fcd75e, #f9c22e 55%, #c98f0a)' },
    { color: 'linear-gradient(20deg, #3b1a5c, #7b3fa0 55%, #c26bd6)' },
    { color: 'linear-gradient(180deg, #ffb347, #f08a1c 55%, #b85a08)' },
    // SMPTE-style colour bars.
    { color: 'linear-gradient(to right, #c0c0c0 0 14.3%, #c0c000 0 28.6%, #00c0c0 0 42.9%, #00c000 0 57.1%, #c000c0 0 71.4%, #c00000 0 85.7%, #0000c0 0)' },
  ];

  const VERT = `
    attribute vec2 a_pos;
    varying vec2 v_uv;
    void main() {
      v_uv = vec2(a_pos.x, -a_pos.y) * 0.5 + 0.5;
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }`;

  const FRAG = `
    precision mediump float;
    varying vec2 v_uv;
    uniform sampler2D u_tex;
    uniform vec2 u_res;        // canvas size in device px
    uniform vec2 u_tex_size;   // texture size in px, for cover fitting
    uniform float u_dpr, u_time, u_static, u_power, u_has_tex;
    uniform float u_curvature, u_scanlines, u_mask, u_aberration, u_bloom, u_vignette, u_noise, u_flicker;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

    // object-fit: cover
    vec2 cover(vec2 uv) {
      float ca = u_res.x / u_res.y, ta = u_tex_size.x / u_tex_size.y;
      vec2 s = ta > ca ? vec2(ca / ta, 1.0) : vec2(1.0, ta / ca);
      return (uv - 0.5) * s + 0.5;
    }

    vec3 picture(vec2 uv) {
      vec2 t = cover(uv);
      vec2 off = (uv - 0.5) * u_aberration;
      return vec3(texture2D(u_tex, t + off).r, texture2D(u_tex, t).g, texture2D(u_tex, t - off).b);
    }

    void main() {
      // Barrel curvature on the texture lookup only: samples are pulled toward
      // the centre, so straight lines bow outward while the picture still
      // fills the whole canvas. The visible edge is the HTML clip-path.
      vec2 c = v_uv * 2.0 - 1.0;
      c *= 1.0 - u_curvature * dot(c, c);
      vec2 uv = c * 0.5 + 0.5;
      float inRange = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);

      vec3 col = vec3(0.0);
      if (u_has_tex > 0.5 && inRange > 0.5) {
        col = picture(uv);
        vec2 px = 2.5 / u_res;
        vec3 glow = picture(uv + px) + picture(uv - px) + picture(uv + vec2(px.x, -px.y)) + picture(uv - vec2(px.x, -px.y));
        col += glow * 0.25 * u_bloom;
      }
      // Snow with a slow hum bar, for no signal.
      if (u_static > 0.0) {
        float n = hash(floor(gl_FragCoord.xy / (2.0 * u_dpr)) + floor(u_time * 60.0));
        float bar = 0.12 * sin(uv.y * 6.283 - u_time * 1.5);
        col = mix(col, vec3(n * 0.7 + 0.12 + bar), u_static);
      }
      // Aperture grille (3 device px), scanlines (2 CSS px), vignette.
      float m = mod(gl_FragCoord.x, 3.0);
      vec3 mask = vec3(step(m, 1.0), step(1.0, m) * step(m, 2.0), step(2.0, m));
      col *= mix(vec3(1.0), mask * 2.4, u_mask);
      col *= 1.0 - u_scanlines * (0.5 + 0.5 * sin(v_uv.y * u_res.y / u_dpr * 3.1416));
      // Vignette as gentle shading: corners and edges dim to ~65%, never to
      // black, so the visible border stays the screen opening's own edge.
      float v = clamp(pow(16.0 * v_uv.x * (1.0 - v_uv.x) * v_uv.y * (1.0 - v_uv.y), 0.25), 0.0, 1.0);
      col *= mix(1.0, v, 0.6 * u_vignette);
      // Grain and flicker.
      col += (hash(gl_FragCoord.xy + fract(u_time) * 100.0) - 0.5) * u_noise;
      col *= 1.0 - u_flicker * (hash(vec2(floor(u_time * 24.0))) - 0.5);
      // Power-on: a hot dot widens into a line, which fills the tube with a
      // little overshoot and a flash, then cools to normal brightness.
      float p = u_power;
      float w = smoothstep(0.0, 0.22, p);
      float h = smoothstep(0.22, 0.72, p);
      h *= 1.0 + 0.08 * sin(h * 3.1416);
      vec2 q = abs(uv - 0.5) * 2.0;
      float inside = step(q.x, w + 0.01) * step(q.y, h + 0.006);
      float hot = 1.0 + 4.0 * (1.0 - smoothstep(0.0, 0.8, p));
      float flash = 0.9 * exp(-pow((p - 0.62) * 10.0, 2.0));
      col = (col * hot + flash) * inside;
      gl_FragColor = vec4(col, 1.0);
    }`;

  const UNIFORMS = ['res', 'tex_size', 'dpr', 'time', 'static', 'power', 'has_tex', ...Object.keys(CRT)];

  // The cabinet, drawn in a 1000 x 890 viewBox after a late-60s portable set.
  // The screen (x86 y246 w566 h465 rx70) and the VHF dial (784,310 r58) are
  // mirrored by HTML layers in tv.css, placed in percentages of the same box.
  const VHF_NUMBERS = Array.from({ length: 12 }, (_, i) =>
    `<text class="tv-vhf-num" transform="rotate(${i * 30} 784 310)" x="784" y="270">${i + 2}</text>`).join('');
  const MINI_KNOBS = [['PULL ON/VOL', 318], ['PICTURE', 400], ['HUE', 568], ['COLOR', 653]].map(([label, y]) =>
    `<text x="910" y="${y - 22}">${label}</text><circle cx="910" cy="${y}" r="14" fill="url(#tv-g-knob)" stroke="#1d1813" stroke-width="3"/>`).join('');

  const CABINET = `
    <svg class="tv-svg" viewBox="0 0 1000 890" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="tv-g-chrome" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fafaf6"/><stop offset="0.6" stop-color="#a7a7a1"/><stop offset="1" stop-color="#e2e2dc"/></linearGradient>
        <linearGradient id="tv-g-chrome-h" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6e6e68"/><stop offset="0.45" stop-color="#f2f2ee"/><stop offset="1" stop-color="#7a7a74"/></linearGradient>
        <linearGradient id="tv-g-trim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6f6f2"/><stop offset="0.5" stop-color="#a3a39d"/><stop offset="1" stop-color="#dcdcd6"/></linearGradient>
        <linearGradient id="tv-g-bronze" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c99c70"/><stop offset="0.4" stop-color="#8e6243"/><stop offset="1" stop-color="#4a3021"/></linearGradient>
        <linearGradient id="tv-g-copper" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d4a97c"/><stop offset="0.35" stop-color="#b98a63"/><stop offset="0.85" stop-color="#7f573a"/><stop offset="1" stop-color="#a0734f"/></linearGradient>
        <linearGradient id="tv-g-silver" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f1efe8"/><stop offset="0.5" stop-color="#cfcbc0"/><stop offset="1" stop-color="#e9e6de"/></linearGradient>
        <radialGradient id="tv-g-knob" cx="0.4" cy="0.35" r="0.7"><stop offset="0" stop-color="#fff"/><stop offset="0.45" stop-color="#cfcfc8"/><stop offset="1" stop-color="#6f6f69"/></radialGradient>
        <radialGradient id="tv-g-knob-dark" cx="0.4" cy="0.35" r="0.7"><stop offset="0" stop-color="#4a403a"/><stop offset="0.7" stop-color="#1a1512"/></radialGradient>
        <pattern id="tv-p-brush" width="1" height="3" patternUnits="userSpaceOnUse"><rect width="1" height="1" fill="#fff" opacity="0.06"/></pattern>
        <pattern id="tv-p-slots" width="13" height="10" patternUnits="userSpaceOnUse"><rect width="7" height="10" fill="#080605"/><rect x="7" width="6" height="10" fill="#3b332c"/></pattern>
        <pattern id="tv-p-ribs" width="12" height="10" patternUnits="userSpaceOnUse"><rect width="6" height="10" fill="#0d0b09"/><rect x="6" width="6" height="10" fill="#2e2824"/></pattern>
      </defs>

      <!-- Antennas: bases behind the handle, each rod splaying outward (left
           one up-left, right one up-right). Thick lower section, thin upper
           section, red tip. -->
      <g transform="rotate(-55 440 190) translate(-120 0)">
        <rect x="552" y="70" width="16" height="125" rx="8" fill="url(#tv-g-chrome-h)"/>
        <rect x="555.5" y="-110" width="9" height="185" rx="4" fill="url(#tv-g-chrome-h)"/>
        <rect x="553" y="-112" width="14" height="24" rx="4" fill="#d7261e"/>
      </g>
      <g transform="rotate(58 570 190) translate(120 0)">
        <rect x="442" y="70" width="16" height="125" rx="8" fill="url(#tv-g-chrome-h)"/>
        <rect x="445.5" y="-110" width="9" height="185" rx="4" fill="url(#tv-g-chrome-h)"/>
        <rect x="443" y="-112" width="14" height="24" rx="4" fill="#d7261e"/>
      </g>

      <!-- Carry handle: an open chrome tube frame. Its bottom bar sits behind
           the cabinet. -->
      <rect x="310" y="122" width="440" height="70" rx="9" fill="none" stroke="rgba(0,0,0,0.45)" stroke-width="13"/>
      <rect x="310" y="122" width="440" height="70" rx="9" fill="none" stroke="url(#tv-g-chrome)" stroke-width="10"/>
      <rect x="310" y="122" width="440" height="70" rx="9" fill="none" stroke="#fff" stroke-width="2" opacity="0.6"/>
      <rect x="90" y="868" width="70" height="20" rx="3" fill="#15110e"/>
      <rect x="840" y="868" width="70" height="20" rx="3" fill="#15110e"/>
      <rect x="40" y="812" width="920" height="60" rx="4" fill="url(#tv-p-ribs)" stroke="#000"/>

      <!-- Cabinet: hard ink shadow, chrome trim with ink outline, bronze body. -->
      <rect x="20" y="180" width="970" height="650" fill="#17120d"/>
      <rect x="10" y="170" width="970" height="650" fill="url(#tv-g-trim)" stroke="#17120d" stroke-width="3"/>
      <rect x="24" y="184" width="942" height="622" fill="url(#tv-g-bronze)" stroke="#3a2a1e"/>
      <rect x="24" y="184" width="942" height="622" fill="url(#tv-p-brush)"/>
      <rect x="29" y="189" width="932" height="612" fill="none" stroke="rgba(0,0,0,0.35)" stroke-width="8"/>

      <!-- Bezel, dark lip, tube and name plate. -->
      <rect x="44" y="204" width="650" height="582" rx="25" fill="url(#tv-g-copper)" stroke="#2a1b12"/>
      <rect x="52" y="212" width="634" height="566" rx="20" fill="none" stroke="rgba(0,0,0,0.3)" stroke-width="6"/>
      <rect x="78" y="238" width="582" height="481" rx="76" fill="#2a1b12"/>
      <rect x="86" y="246" width="566" height="465" rx="70" fill="#0e0c0a"/>
      <rect x="304" y="727" width="130" height="30" rx="2" fill="#121010" stroke="#7a7a74"/>
      <text class="tv-name-text" x="369" y="749">CIRCUS</text>

      <!-- Tuning panel: VHF (the channel dial) over UHF. -->
      <rect x="709" y="204" width="150" height="308" fill="url(#tv-g-silver)" stroke="#6c6760"/>
      <text class="tv-tuner-label" x="784" y="232">VHF</text>
      <rect x="781" y="238" width="6" height="12" fill="#d7261e"/>
      <circle cx="784" cy="310" r="58" fill="#15110e"/>
      <circle cx="784" cy="310" r="33" fill="#3a322c"/>
      ${VHF_NUMBERS}
      <g class="tv-knob">
        <circle cx="784" cy="310" r="30" fill="url(#tv-g-knob-dark)" stroke="#000"/>
        <rect x="779" y="248" width="10" height="124" rx="4" fill="url(#tv-g-chrome-h)" stroke="rgba(0,0,0,0.6)"/>
      </g>
      <text class="tv-tuner-label" x="784" y="384">UHF</text>
      <rect x="781" y="390" width="6" height="18" fill="#d7261e"/>
      <circle cx="784" cy="458" r="46" fill="#15110e"/>
      <circle cx="784" cy="458" r="38" fill="none" stroke="#bdb8ae" stroke-width="10" stroke-dasharray="3 3"/>
      <circle cx="784" cy="458" r="22" fill="url(#tv-g-knob)" stroke="rgba(0,0,0,0.5)"/>

      <!-- Speaker grille with plates and pilot lights. -->
      <rect x="709" y="527" width="150" height="259" fill="#1b1613" stroke="#000"/>
      <rect x="730" y="535" width="108" height="20" rx="2" fill="#121010" stroke="#7a7a74"/>
      <text class="tv-plate-text" x="784" y="549">SOLID STATE</text>
      <rect x="717" y="562" width="134" height="178" fill="url(#tv-p-slots)" stroke="#000"/>
      <rect x="722" y="750" width="36" height="12" rx="6" fill="#f1b8c8"/>
      <rect x="766" y="750" width="36" height="12" rx="6" fill="#9be07a"/>
      <rect x="810" y="750" width="36" height="12" rx="6" fill="#8fd8ea"/>
      <rect x="740" y="766" width="88" height="18" rx="2" fill="#121010" stroke="#7a7a74"/>
      <text class="tv-plate-text" x="784" y="779">MAXIMUS</text>

      <!-- Far-right strip: lamp (lit by .is-on), small knobs, rocker, jacks. -->
      <rect x="874" y="204" width="72" height="582" fill="rgba(0,0,0,0.18)"/>
      <rect class="tv-lamp" x="890" y="215" width="40" height="20" rx="2" stroke="#1d1813" stroke-width="4"/>
      ${MINI_KNOBS}
      <text x="910" y="452">AUTO</text>
      <rect x="892" y="462" width="36" height="16" rx="3" fill="#1f1a16" stroke="#000"/>
      <text x="910" y="735">EARPHONE</text>
      <circle cx="897" cy="755" r="8" fill="#000" stroke="#bdbdb6" stroke-width="4"/>
      <circle cx="923" cy="755" r="8" fill="#000" stroke="#bdbdb6" stroke-width="4"/>
    </svg>`;

  const MARKUP = `
    <div class="tv-set">
      ${CABINET}
      <div class="tv-screen">
        <div class="tv-tube">
          <div class="tv-picture"></div>
          <canvas class="tv-gl" aria-hidden="true"></canvas>
          <div class="tv-blank"></div>
          <canvas class="tv-static" aria-hidden="true"></canvas>
        </div>
        <div class="tv-flash"></div>
        <div class="tv-poweron"></div>
        <div class="tv-glass"></div>
        <span class="tv-osd" aria-hidden="true"></span>
      </div>
      <button class="tv-dial" type="button" aria-label="Change channel"></button>
    </div>`;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function normalize(list) {
    if (!Array.isArray(list)) return [];
    return list.map((c) => {
      if (typeof c === 'string') c = { src: c };
      return {
        ...c,
        stills: c.sources || (c.src ? [c.src] : []),
        videos: c.videos || (c.video ? [c.video] : []),
      };
    });
  }

  function parseChannels(root) {
    try {
      return normalize(JSON.parse(root.dataset.channels || 'null'));
    } catch (err) {
      console.error('data-tv: data-channels is not valid JSON', err);
      return [];
    }
  }

  function hasMedia(channel) {
    return channel.stills.length > 0 || channel.videos.length > 0;
  }

  // Each URL is tried with CORS first (so WebGL may read it), then without.
  // Resolves { src, cors } for the first that loads.
  function firstLoadable(sources) {
    const attempts = sources.flatMap((src) => [[src, true], [src, false]]);
    return new Promise((resolve, reject) => {
      let i = 0;
      const next = () => {
        if (i >= attempts.length) return reject(new Error('no source loaded'));
        const [src, cors] = attempts[i++];
        const img = new Image();
        if (cors) img.crossOrigin = 'anonymous';
        img.onload = () => resolve({ src, cors });
        img.onerror = next;
        img.src = src;
      };
      next();
    });
  }

  // The working still for a channel, cached on the channel; null if none works.
  function loadStill(channel) {
    if (!channel.stillPromise) channel.stillPromise = firstLoadable(channel.stills).catch(() => null);
    return channel.stillPromise;
  }

  function makeImage(still, alt) {
    const img = document.createElement('img');
    if (still.cors) img.crossOrigin = 'anonymous';
    img.src = still.src;
    img.alt = alt || '';
    img.draggable = false;
    return img;
  }

  function makeVideo(channel, still) {
    const video = document.createElement('video');
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.autoplay = true;
    video.preload = 'auto';
    if (still) video.poster = still.src;
    if (channel.alt) video.setAttribute('aria-label', channel.alt);
    else video.setAttribute('aria-hidden', 'true');
    const attempts = channel.videos.flatMap((src) => [[src, true], [src, false]]);
    let i = 0;
    const load = () => {
      const [src, cors] = attempts[i];
      video.crossOrigin = cors ? 'anonymous' : null;
      video.dataset.cors = cors ? '1' : '';
      video.src = src;
    };
    video.addEventListener('error', () => {
      i += 1;
      if (i < attempts.length) {
        load();
        video.play().catch(() => {});
      } else if (!still) {
        video.dispatchEvent(new Event('tv:dead'));
      }
      // With a poster, a dead video just sits on its still.
    });
    load();
    return video;
  }

  // Builds the on-screen element for a channel once its still has loaded.
  // Resolves to null when nothing can be shown, so the caller skips it.
  async function prepare(channel) {
    if (!hasMedia(channel)) {
      const swatch = document.createElement('div');
      swatch.className = 'tv-swatch';
      swatch.style.background = channel.color || '#000';
      swatch.setAttribute('aria-hidden', 'true');
      return swatch;
    }
    const still = await loadStill(channel);
    if (channel.videos.length && !reduced.matches) return makeVideo(channel, still);
    return still ? makeImage(still, channel.alt) : null;
  }

  // WebGL CRT renderer on a canvas. Returns null when WebGL is unavailable.
  function makeCrt(canvas) {
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: false });
    if (!gl) return null;
    const uni = {};

    function init() {
      const compile = (type, src) => {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, src);
        gl.compileShader(shader);
        return shader;
      };
      const program = gl.createProgram();
      gl.attachShader(program, compile(gl.VERTEX_SHADER, VERT));
      gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        console.error('tv.js: CRT shader failed', gl.getProgramInfoLog(program));
        return false;
      }
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const pos = gl.getAttribLocation(program, 'a_pos');
      gl.enableVertexAttribArray(pos);
      gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      UNIFORMS.forEach((name) => { uni[name] = gl.getUniformLocation(program, `u_${name}`); });
      Object.keys(CRT).forEach((name) => gl.uniform1f(uni[name], CRT[name]));
      return true;
    }
    if (!init()) return null;

    return {
      restore: init,
      resize(w, h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      },
      // False when the element is cross-origin without CORS (tainted).
      upload(el, w, h) {
        try {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, el);
        } catch (err) {
          return false;
        }
        gl.uniform2f(uni.tex_size, w, h);
        return true;
      },
      draw(s) {
        gl.uniform2f(uni.res, canvas.width, canvas.height);
        gl.uniform1f(uni.dpr, s.dpr);
        gl.uniform1f(uni.time, s.time);
        gl.uniform1f(uni.static, s.hasTex ? 0 : 1);
        gl.uniform1f(uni.power, s.power);
        gl.uniform1f(uni.has_tex, s.hasTex);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      },
    };
  }

  // Displacement map for the SVG fallback lens: each pixel stores where to
  // sample from, pulled toward the centre by LENS * r², so edges bow outward.
  function lensMap(aspect) {
    const canvas = document.createElement('canvas');
    canvas.width = MAP_W;
    canvas.height = MAP_H;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(MAP_W, MAP_H);
    const d = img.data;
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        const nx = ((x + 0.5) / MAP_W) * 2 - 1;
        const ny = ((y + 0.5) / MAP_H) * 2 - 1;
        const r2 = nx * nx + ny * ny;
        const o = (y * MAP_W + x) * 4;
        d[o] = Math.round(255 * (0.5 - (r2 * nx) / 4));
        d[o + 1] = Math.round(255 * (0.5 - (r2 * ny * aspect) / 4));
        d[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return canvas.toDataURL();
  }

  // Inline SVG filter for the non-WebGL picture: a little bloom, then the
  // lens warp. Returns an update() to call whenever the target resizes.
  function makeWarp(root, target) {
    const id = `tv-crt-${Math.random().toString(36).slice(2, 8)}`;
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.position = 'absolute';
    svg.innerHTML = `
      <filter id="${id}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">
        <feImage result="map" preserveAspectRatio="none"/>
        <feGaussianBlur in="SourceGraphic" stdDeviation="2.5" result="blur"/>
        <feComponentTransfer in="blur" result="glow"><feFuncA type="linear" slope="0.4"/></feComponentTransfer>
        <feBlend in="SourceGraphic" in2="glow" mode="screen" result="bloom"/>
        <feDisplacementMap in="bloom" in2="map" xChannelSelector="R" yChannelSelector="G" scale="0"/>
      </filter>`;
    root.appendChild(svg);
    const image = svg.querySelector('feImage');
    const displace = svg.querySelector('feDisplacementMap');
    target.style.setProperty('--crt', `url(#${id})`);

    let aspect = 0;
    return function update() {
      const { width, height } = target.getBoundingClientRect();
      if (!width) return;
      const a = Math.round((height / width) * 100) / 100;
      if (a !== aspect) {
        aspect = a;
        const map = lensMap(a);
        image.setAttribute('href', map);
        image.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', map);
      }
      displace.setAttribute('scale', (2 * LENS * width).toFixed(1));
    };
  }

  // Greyscale snow on a low-res canvas for the HTML static layer.
  function makeNoise(canvas) {
    canvas.width = NOISE_W;
    canvas.height = NOISE_H;
    const ctx = canvas.getContext('2d');
    const frame = ctx.createImageData(NOISE_W, NOISE_H);
    const px = new Uint32Array(frame.data.buffer);
    let raf = 0;
    function once() {
      for (let i = 0; i < px.length; i++) {
        const v = (Math.random() * 255) | 0;
        px[i] = 0xff000000 | (v << 16) | (v << 8) | v;
      }
      ctx.putImageData(frame, 0, 0);
    }
    function loop() {
      once();
      raf = requestAnimationFrame(loop);
    }
    return {
      once,
      start() { if (!raf) loop(); },
      stop() { cancelAnimationFrame(raf); raf = 0; },
    };
  }

  function mount(root) {
    const interval = Number(root.dataset.interval) || INTERVAL;
    let channels = parseChannels(root);

    root.classList.add('tv');
    root.innerHTML = MARKUP;
    const screen = root.querySelector('.tv-screen');
    const tube = root.querySelector('.tv-tube');
    const pic = root.querySelector('.tv-picture');
    const glCanvas = root.querySelector('.tv-gl');
    const osd = root.querySelector('.tv-osd');
    const dial = root.querySelector('.tv-dial');
    const knob = root.querySelector('.tv-knob');
    const noise = makeNoise(root.querySelector('.tv-static'));
    const crt = makeCrt(glCanvas);

    let index = 0;
    let turns = 0;
    let step = 30;
    let busy = false;
    let visible = false;
    let pendingReset = false;
    let timer = 0;
    let osdTimer = 0;
    let fallbackTimer = 0;

    // WebGL state: the element being drawn, whether this channel may use GL,
    // and the render loop.
    let glEl = null;
    let glOk = true;
    let glLost = false;
    let glPoster = null;
    let videoDirty = true;
    let raf = 0;
    let lastDraw = 0;
    const t0 = performance.now();
    const state = { dpr: 1, time: 0, power: 0, hasTex: 0 };

    const glActive = () => !!crt && !glLost && glOk;
    const running = () => glActive() && visible && !document.hidden && !reduced.matches;
    const powerAt = (now) => (reduced.matches ? 1 : Math.min(1, (now - t0) / POWER_MS));

    function applyMode() {
      tube.classList.toggle('is-gl', glActive());
      if (running()) kick();
      else redraw();
    }

    // Puts the current frame in the texture: 'ok', 'wait' (media not ready,
    // show snow), 'none' (no picture) or 'tainted' (cross-origin without CORS).
    function uploadFrame() {
      if (!glEl) return 'none';
      let src = glEl;
      if (glEl.tagName === 'VIDEO') {
        if (glEl.readyState >= 2) {
          if (!videoDirty && state.hasTex) return 'ok';
          // Without requestVideoFrameCallback, upload every tick.
          videoDirty = !glEl.requestVideoFrameCallback;
        } else if (glPoster && glPoster.complete && glPoster.naturalWidth) {
          src = glPoster;
        } else {
          return 'wait';
        }
      } else {
        if (!glEl.complete || !glEl.naturalWidth) return 'wait';
        if (state.hasTex) return 'ok';
      }
      const w = src.videoWidth || src.naturalWidth;
      const h = src.videoHeight || src.naturalHeight;
      return crt.upload(src, w, h) ? 'ok' : 'tainted';
    }

    function render(now) {
      const result = uploadFrame();
      if (result === 'tainted') {
        // This channel falls back to the plain element.
        glOk = false;
        applyMode();
        return;
      }
      state.hasTex = result === 'ok' ? 1 : 0;
      state.time = (now - t0) / 1000;
      state.power = powerAt(now);
      crt.draw(state);
    }

    function tick(now) {
      raf = 0;
      if (!running()) return;
      const budget = glEl && glEl.tagName === 'VIDEO' ? 1000 / 60 : 1000 / 30;
      if (now - lastDraw >= budget - 2) {
        lastDraw = now;
        render(now);
      }
      raf = requestAnimationFrame(tick);
    }

    function kick() {
      if (!raf && running()) raf = requestAnimationFrame(tick);
    }

    // Reduced motion: one frame per state change instead of a loop.
    function redraw() {
      if (reduced.matches && glActive() && glCanvas.width) render(performance.now());
    }

    function setStep() {
      step = Math.max(360 / channels.length, 30);
    }

    function show(el, channel) {
      const old = pic.firstChild;
      if (old && old.tagName === 'VIDEO') {
        old.pause();
        old.removeAttribute('src');
        old.load();
      }
      pic.replaceChildren(el);
      tube.classList.toggle('is-flat', SAFARI && el.tagName === 'VIDEO');

      // WebGL draws the element when its media was fetched with CORS.
      glEl = null;
      glPoster = null;
      state.hasTex = 0;
      glOk = true;
      const still = channel && channel.still;
      if (el.tagName === 'IMG') {
        glOk = !!el.crossOrigin;
        glEl = el;
        if (reduced.matches) el.addEventListener('load', redraw, { once: true });
      } else if (el.tagName === 'VIDEO') {
        glOk = el.dataset.cors === '1';
        glEl = el;
        if (still && still.cors) glPoster = Object.assign(new Image(), { crossOrigin: 'anonymous', src: still.src });
        videoDirty = true;
        if (el.requestVideoFrameCallback) {
          const onFrame = () => {
            videoDirty = true;
            if (glEl === el) el.requestVideoFrameCallback(onFrame);
          };
          el.requestVideoFrameCallback(onFrame);
        }
        el.play().catch(() => {});
        el.addEventListener('tv:dead', () => { if (pic.contains(el)) change(); });
      } else {
        glOk = false; // colour swatch: plain CSS
      }
      applyMode();
    }

    // OBJKT number when the channel has one, else the zero-padded position.
    function flashOsd() {
      const number = channels[index].number || String(index + 1).padStart(channels.length > 99 ? 3 : 2, '0');
      osd.textContent = `CH ${number}`;
      osd.classList.add('is-on');
      clearTimeout(osdTimer);
      osdTimer = setTimeout(() => osd.classList.remove('is-on'), OSD_MS);
    }

    function emitTuned(channel) {
      root.dispatchEvent(new CustomEvent('tv:tuned', { detail: channel && hasMedia(channel) ? channel : null }));
    }

    function schedule() {
      clearTimeout(timer);
      if (busy || !channels.length || !visible || document.hidden || reduced.matches) return;
      const next = channels[(index + 1) % channels.length];
      if (hasMedia(next)) loadStill(next);
      timer = setTimeout(onTimer, interval);
    }

    // A channel stays up for the interval or one full marquee pass, whichever
    // is longer: marquee.js sets data-marquee="busy" while its text scrolls
    // and fires marquee:done when it has finished.
    function onTimer() {
      if (root.dataset.marquee === 'busy') {
        root.addEventListener('marquee:done', onTimer, { once: true });
        return;
      }
      if (!visible || document.hidden) return; // schedule() resumes on return
      change();
    }

    // Waits for power-on, runs the snow while the next picture loads (capped
    // at LOAD_MAX per channel, skipping ones that fail), then swaps and settles.
    async function change(target = (index + 1) % channels.length) {
      if (busy || !channels.length) return;
      busy = true;
      clearTimeout(timer);
      await powerDone;
      turns += 1;
      knob.style.setProperty('--angle', `${turns * step}deg`);
      const quick = reduced.matches;
      if (!quick) {
        root.classList.add('is-changing');
        noise.start();
      }
      const minSnow = wait(STATIC_MS / 2);

      let el = null;
      let tries = 0;
      while (!el && tries < channels.length) {
        el = await Promise.race([prepare(channels[target]).catch(() => null), wait(LOAD_MAX)]);
        if (!el) {
          target = (target + 1) % channels.length;
          tries += 1;
        }
      }

      if (el) {
        if (!quick) await minSnow;
        index = target;
        const channel = channels[index];
        channel.still = await loadStill(channel).catch(() => null);
        show(el, channel);
        root.classList.remove('is-nosignal');
        if (!quick) {
          await wait(STATIC_MS / 2);
          root.classList.replace('is-changing', 'is-settling');
          setTimeout(noise.stop, 200);
          flashOsd();
          await wait(SETTLE_MS);
          root.classList.remove('is-settling');
        } else {
          flashOsd();
        }
        emitTuned(channel);
      } else if (!quick) {
        root.classList.remove('is-changing');
        if (!root.classList.contains('is-nosignal')) noise.stop();
      }

      busy = false;
      if (pendingReset) {
        pendingReset = false;
        change(0);
      } else {
        schedule();
      }
    }

    // Power on: lamp lights, the tube warms up, then snow until channels come.
    root.classList.add('is-on');
    if (!crt) {
      root.classList.add('is-poweron', 'is-nosignal');
      if (reduced.matches) noise.once();
      else noise.start();
    }
    const powerDone = wait(reduced.matches ? 0 : POWER_MS).then(() => root.classList.add('is-powered'));
    emitTuned(null);
    applyMode();
    if (channels.length) {
      setStep();
      change(0);
    } else {
      fallbackTimer = setTimeout(() => {
        if (channels.length) return;
        channels = normalize(PLACEHOLDERS);
        setStep();
        change(0);
      }, NOSIGNAL_MS);
    }

    dial.addEventListener('click', () => change());
    screen.addEventListener('click', () => change());

    root.addEventListener('tv:channels', (e) => {
      const list = normalize(e.detail);
      if (!list.length) return;
      clearTimeout(fallbackTimer);
      channels = list;
      setStep();
      if (busy) pendingReset = true;
      else change(0);
    });

    glCanvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      glLost = true;
      applyMode();
    });
    glCanvas.addEventListener('webglcontextrestored', () => {
      glLost = !crt.restore();
      state.hasTex = 0;
      applyMode();
    });

    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      schedule();
      kick();
    }).observe(root);
    document.addEventListener('visibilitychange', () => {
      schedule();
      kick();
    });
    reduced.addEventListener('change', () => {
      schedule();
      applyMode();
    });

    if (crt) {
      new ResizeObserver(([entry]) => {
        const { width, height } = entry.contentRect;
        if (!width) return;
        state.dpr = Math.min(MAX_DPR, devicePixelRatio || 1);
        crt.resize(Math.round(width * state.dpr), Math.round(height * state.dpr));
        redraw();
      }).observe(glCanvas);
    }
    new ResizeObserver(makeWarp(root, pic)).observe(pic);
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-tv]').forEach(mount);
  });
})();
