// gallery.js — Cycles · NFC Lisbon 2026 · Teia

const TEZTOK_MAIN = 'https://teztok-full.teia.art/v1/graphql';
const TEZTOK_PREVIEW = 'https://teztok.teia.rocks/v1/graphql';
const IMGPROXY = 'https://imgproxy.teia.rocks';
const TAGS = ['CyclesNFCLisbon', '#CyclesNFCLisbon', 'cyclesnfclisbon', '#cyclesnfclisbon'];
const PAGE_SIZE = 30;

const GALLERY_MODE = document.body.dataset.galleryMode || 'curated';

// ── Token lists ───────────────────────────────────

// 5 artists selected for the main curated exhibition (global positions: 2, 4, 11, 12, 20)
const CURATED_TOKEN_IDS = [
  '880156', //  2  Melhillo
  '880088', //  4  marcelo moura
  '879869', // 11  Ed Marola
  '880144', // 12  Plektani Art / paraxenod
  '880322', // 20  Tan-Tan
];

// 15 works chosen by the Teia community — in global running order (1, 3, 5–10, 13–19)
const SALON_TOKEN_IDS = [
  '879783', //  1  Muriel Lherm
  '880115', //  3  Pandu/Printilun
  '880034', //  5  Tamas Antal
  '879983', //  6  mitsiparis
  '879930', //  7  Gellefin
  '879816', //  8  Rangga Purnama Aji
  '880126', //  9  connectedoom
  '879770', // 10  UDntKnwWhoWeAre
  '880145', // 13  georg_eckmayr
  '880099', // 14  Slava 3ngl
  '879948', // 15  ZEROREZERO
  '879823', // 16  TOCA ME
  '879885', // 17  Motus Art
  '880043', // 18  Noranora
  '879864', // 19  Man-Kha27
];

// All curated + salon — used to exclude from open call
const ALL_SELECTED_IDS = new Set([...CURATED_TOKEN_IDS, ...SALON_TOKEN_IDS]);

// Tokens to hide from all tabs (duplicate mints, etc.)
const EXCLUDED_TOKEN_IDS = new Set([
  '880000', // Heartbeat — duplicate of 880005 (same artist, minted 22 min earlier)
]);

// Token IDs for works tagged gif / animation / glitch / video
const PHOTOSENSITIVE_TOKEN_IDS = new Set([
  '880156', // Melhillo            — gif
  '879816', // Rangga Purnama Aji  — video
  '879823', // TOCA ME             — video
  '879930', // Gellefin            — gif, glitch
  '879948', // ZEROREZERO          — video
  '880034', // Tamas Antal         — gif, glitch
  '880088', // marcelo moura       — gif
  '880099', // Slava 3ngl          — animation, gif
  '880126', // connectedoom        — gif
  '880144', // Plektani Art        — animation, video
  '879770', // UDntKnwWhoWeAre     — gif
  '880046', // manually flagged
  '879801', // manually flagged
  '879792', // manually flagged
]);

// ── Artist / title metadata ───────────────────────

const CURATED = {
  // Curated selection
  '880156': { artist: 'Melhillo' },
  '879869': { artist: 'Ed Marola' },
  '880144': { artist: 'Plektani Art' },
  '880322': { artist: 'Tan-Tan' },
  '880088': { artist: 'marcelo moura' },
  // Salon
  '879783': {
    artist: 'Muriel Lherm',
    title: 'Endless Return',
    bio: 'Muriel Lherm is a French-British AI artist based in London. Her work explores memory, identity, and emotion through generative images and moving visuals. She has exhibited internationally, including NFT Paris, NFT Rome, NFT Lisbon, and Ai4 Conferences in Las Vegas. Her work has been featured at Beeple Studios and selected for major digital art programs and public screenings. In 2026, she was accepted as an artist on SuperRare, marking a key milestone in her practice.',
  },
  '880115': {
    artist: 'Pandu/Printilun',
    title: 'reset',
    bio: 'Digital artist creating storytelling illustrations inspired by memories, everyday objects, quiet moments. I collage emotions through doodles, architecture, floral, and nostalgic details.',
  },
  '880034': {
    artist: 'Tamas Antal',
    title: 'We-Are-Octo-Cycles',
    bio: 'I am a painter and experimental visual artist working between digital and traditional media. My practice combines abstract and impressionistic approaches to explore atmosphere, perception, and emotional states. I am interested in the experience of flow, both in the creative process and in solving conceptual problems. Recently, I have been drawn to the visual language of glitch aesthetics and pixel art, exploring the relationship between digital errors, fragmentation, and contemporary image culture. Alongside painting, I sometimes create audio materials for my artworks.',
  },
  '879983': {
    artist: 'mitsiparis',
    title: 'Kinetic World Ornaments',
    bio: 'I am a visual artist, practicing painting, art jewelry, video art, NFT creator. THE ETHNIC ORNAMENTS — the pictorial scripts that connects humanity from prehistoric times to the present day — are my main inspiration in various artistic medias.',
  },
  '879930': {
    artist: 'Gellefin',
    title: 'You will not dig!',
    bio: 'I am visual artist. Finished Faculty of Fine Arts, section — painting. Working in different techniques from traditional painting like oil on canvas to contemporary like digital art or video, generative art, glitch art.',
  },
  '879816': {
    artist: 'Rangga Purnama Aji',
    title: 'Soul Rehydration',
    bio: 'Rangga Purnama Aji is an Indonesian artist, composer, live coder, and digital-video artist. Deeply involved in music and visuals through experimental and live coding practices, he creates artworks ranging from generative visuals/video art, sound art, live-coding visuals/music, and electronic/acoustic music composition. His visual style leans towards abstract, glitch, and arbitrary forms, inspired by abstract expressionism, cyber-sigilism, and cyber-organic aesthetic, with the Hydra live-coding visual library as the main visual tool.',
  },
  '880126': {
    artist: 'connectedoom',
    title: 'ZYKLEN',
    bio: '18:22 Uhr\n\nArt: GIF-Bild\nGröße: 1.670.478 Byte\nOrt: Macintosh HD — Benutzer:innen — computeraccount — Schreibtisch\n\nErstellt: Donnerstag, 14. Mai 2026 um 17:42\nGeändert: Donnerstag, 14. Mai 2026 um 17:42\n\nZuletzt geöffnet: Donnerstag, 14. Mai 2026 um 18:08\nAbmessungen: 700 × 700\nFarbraum: RGB\nFarbprofil: sRGB IEC61966-2.1\n\nAlpha-Kanal: Nein',
  },
  '879770': {
    artist: 'UDntKnwWhoWeAre',
    title: 'Earth Calls',
    bio: 'UDNTKNWWHOWEARE is an experimental audiovisual project from Brazil\'s underground, centered on improvisation, collective creation, and raw expression. Blending heavy, psychedelic soundscapes with immersive visuals, it dissolves boundaries between music, performance, and atmosphere. With no fixed structure, the project operates as a fluid, intuitive organism shaped by collaboration and spontaneity. Rooted in years of artistic exploration, it channels the unseen, creating intense live experiences that prioritize feeling over form, and presence over perfection.',
  },
  '880145': {
    artist: 'georg_eckmayr',
    title: 'untitled_conglomerate_0.512640',
    bio: 'The Viennese Georg Eckmayr is an artist, researcher and lecturer. He studied digital art at the class of Peter Weibel under whose supervision he also completed and defended his doctoral thesis on digital images. He specialises in moving imagery, films and installations in space or in form of coded structures. He also uses sculptural approaches, scientific methods, documentary and journalism to produce a body of work, coming full circle despite its multi-formity.',
  },
  '880099': {
    artist: 'Slava 3ngl',
    title: 'Div1ded',
    bio: 'Creator | Visual Director | Animation / media artist | Creative visionary. Slava is a digital artist who explores the fusion of storytelling and dynamic visuals, crafting creative GIFs, animations, and glitch-inspired works infused with surrealism and looping narratives that always end where they begin.',
  },
  '879948': {
    artist: 'ZEROREZERO',
    title: 'Again',
    bio: 'Artist | Photographer | Designer | NFT Artist | AI Artist | 35+ years professional artist, 5+ years Web3 Artist.',
  },
  '879823': {
    artist: 'TOCA ME',
    title: 'again and again',
    bio: 'TOCA ME is a Munich-based artist collective with a background in graphic design and over two decades of experience in the creative industry. In their work, they combine analog and digital techniques, using photography, illustration, collage, and typography.',
  },
  '879885': {
    artist: 'Motus Art',
    title: 'Resurgency',
    bio: 'Motus Art (aka. Owen McAteer) is a multidisciplinary digital artist from Ireland, based in Madrid. With a minimalist style, his work focuses on movement and flow to discover the hidden beauty in numbers.',
  },
  '880043': {
    artist: 'Noranora',
    title: 'Neutral Drift: Cycle',
    bio: 'Noranora explores rule-based systems through digital environments and the web. Their practice constructs systems where artificial or human entities interact, allowing emergent patterns, behaviors, and forms to arise beyond the logic of their parts. They are interested in the moment a system begins to feel alive, when order, chaos, and meaning emerge through participation and interaction.',
  },
  '879864': {
    artist: 'Man-Kha27',
    title: 'Renovo',
    bio: 'Art creator using AI tools. Objkt — Zeroone — NFTNYC2025. PikaCPP. Sovreign Gallery Artist.',
  },
};

let allTokens = [];
let displayedCount = 0;
let currentSort = GALLERY_MODE === 'opencall' ? 'minted_at' : 'running_order';
let lightboxIndex = 0;

// ── GraphQL queries ───────────────────────────────

const PS_TAGS = new Set(['gif', 'animation', 'animated', 'glitch', 'video', 'videoart']);

const QUERY_MAIN = `
  query GetCyclesTokens($tags: [String!]!) {
    tokens(
      where: {
        tags: { tag: { _in: $tags } }
        display_uri: { _is_null: false }
      }
      order_by: { minted_at: desc_nulls_last }
      limit: 1000
    ) {
      fa2_address
      token_id
      platform
      editions
      burned_editions
      sales_count
      sales_volume
      artist_address
      artist_profile { twitter alias }
      artifact_uri
      display_uri
      thumbnail_uri
      fx_collection_thumbnail_uri
      name
      mime_type
      minted_at
      price
      tags { tag }
    }
    stats: tokens_aggregate(
      where: {
        tags: { tag: { _in: $tags } }
        display_uri: { _is_null: false }
      }
    ) {
      aggregate {
        count
        artists_count: count(distinct: true, columns: artist_address)
        sum { sales_count sales_volume }
      }
    }
  }
`;

// Fallback: fetch specific token IDs directly (for tokens lacking the CyclesNFCLisbon tag)
const QUERY_DIRECT = `
  query GetDirectTokens($ids: [String!]!) {
    tokens(
      where: {
        token_id: { _in: $ids }
        platform: { _eq: "HEN" }
        display_uri: { _is_null: false }
      }
    ) {
      fa2_address
      token_id
      platform
      editions
      burned_editions
      sales_count
      sales_volume
      artist_address
      artist_profile { twitter alias }
      artifact_uri
      display_uri
      thumbnail_uri
      fx_collection_thumbnail_uri
      name
      mime_type
      minted_at
      price
      tags { tag }
    }
  }
`;

const QUERY_PREVIEW = `
  query GetPreviewUris($tags: [String!]!) {
    tokens(
      where: {
        tags: { tag: { _in: $tags } }
        display_uri: { _is_null: false }
      }
      limit: 1000
    ) {
      token_id
      fa2_address
      teia_meta { preview_uri }
    }
  }
`;

// ── Helpers ───────────────────────────────────────

function ipfsToHttp(uri, platform) {
  if (!uri) return null;
  const hash = uri.replace('ipfs://', '');
  if (platform === 'FXHASH') return `https://gateway.fxhash.xyz/ipfs/${hash}`;
  return `https://cache.teia.rocks/ipfs/${hash}`;
}

function getPreviewImage(token) {
  if (token.teia_meta && token.teia_meta.preview_uri) {
    return IMGPROXY + token.teia_meta.preview_uri;
  }
  let uri;
  if (token.platform === 'HEN' || token.platform === 'OBJKT') {
    uri = token.display_uri;
  } else if (
    token.platform === 'FXHASH' &&
    token.thumbnail_uri === 'ipfs://QmbvEAn7FLMeYBDroYwBP8qWc3d3VVWbk19tTB83LCMB5S' &&
    token.fx_collection_thumbnail_uri
  ) {
    uri = token.fx_collection_thumbnail_uri;
  } else {
    uri = token.thumbnail_uri || token.display_uri;
  }
  return ipfsToHttp(uri, token.platform);
}

function getFullImage(token) {
  const uri = (isVideo(token) && token.artifact_uri) ? token.artifact_uri : token.display_uri;
  if (!uri) return null;
  const hash = uri.replace('ipfs://', '');
  if (token.platform === 'FXHASH') return `https://gateway.fxhash.xyz/ipfs/${hash}`;
  return `https://cache.teia.rocks/ipfs/${hash}`;
}

function getTokenLink(token) {
  switch (token.platform) {
    case 'HEN':
      return `https://teia.art/objkt/${token.token_id}`;
    case 'FXHASH':
      if (token.fa2_address === 'KT1EfsNuqwLAWDd3o4pvfUx1CAh5GMdTrRvr') {
        return `https://www.fxhash.xyz/gentk/FX1-${token.token_id}`;
      }
      return `https://www.fxhash.xyz/gentk/${token.token_id}`;
    case 'VERSUM':
      return `https://versum.xyz/token/versum/${token.token_id}`;
    case 'TYPED':
      return `https://typed.art/${token.token_id}`;
    case '8BIDOU':
      if (token.fa2_address === 'KT1MxDwChiDwd6WBVs24g1NjERUoK622ZEFp') return `https://www.8bidou.com/listing/?id=${token.token_id}`;
      if (token.fa2_address === 'KT1TR1ErEQPTdtaJ7hbvKTJSa1tsGnHGZTpf') return `https://ui.8bidou.com/item_g/?id=${token.token_id}`;
      if (token.fa2_address === 'KT1VikAWA8wQHLZgHoAGL7Z9kCjgbCEnvWA3') return `https://www.8bidou.com/r_item/?id=${token.token_id}`;
      return `https://objkt.com/asset/${token.fa2_address}/${token.token_id}`;
    default:
      return `https://objkt.com/asset/${token.fa2_address}/${token.token_id}`;
  }
}

function getArtistName(token) {
  const c = CURATED[token.token_id];
  if (c && c.artist) return c.artist;
  const p = token.artist_profile;
  if (p && p.twitter) return `@${p.twitter}`;
  if (p && p.alias) return p.alias;
  const addr = token.artist_address;
  if (!addr) return '';
  return `${addr.slice(0, 5)}…${addr.slice(-5)}`;
}

function getTitle(token) {
  const c = CURATED[token.token_id];
  return (c && c.title) || token.name || 'Untitled';
}

function getPlatformLabel(platform) {
  return platform === 'HEN' ? 'TEIA' : (platform || '');
}

function isVideo(token) {
  return (token.mime_type || '').startsWith('video/');
}

function isPhotosensitive(token) {
  if (PHOTOSENSITIVE_TOKEN_IDS.has(token.token_id)) return true;
  return (token.tags || []).some(t => PS_TAGS.has((t.tag || '').toLowerCase()));
}

function getRunningOrder() {
  if (GALLERY_MODE === 'curated') return CURATED_TOKEN_IDS;
  if (GALLERY_MODE === 'salon') return SALON_TOKEN_IDS;
  return [];
}

function sortTokens(tokens) {
  const sorted = [...tokens];
  if (currentSort === 'running_order') {
    const order = getRunningOrder();
    if (order.length > 0) {
      sorted.sort((a, b) => {
        const ai = order.indexOf(a.token_id);
        const bi = order.indexOf(b.token_id);
        return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
      });
    } else {
      sorted.sort((a, b) => new Date(b.minted_at) - new Date(a.minted_at));
    }
  } else if (currentSort === 'minted_at') {
    sorted.sort((a, b) => new Date(b.minted_at) - new Date(a.minted_at));
  } else if (currentSort === 'sales_count') {
    sorted.sort((a, b) => (b.sales_count || 0) - (a.sales_count || 0));
  } else if (currentSort === 'sales_volume') {
    sorted.sort((a, b) => (b.sales_volume || 0) - (a.sales_volume || 0));
  }
  return sorted;
}

// ── Gallery rendering ─────────────────────────────

function buildGalleryItem(token, idx) {
  const item = document.createElement('div');
  item.className = 'gallery-item';
  item.dataset.index = idx;

  if (isPhotosensitive(token)) {
    item.classList.add('photosensitive');
  }

  const platform = getPlatformLabel(token.platform);
  if (platform) {
    const badge = document.createElement('span');
    badge.className = `platform-badge platform-${token.platform}`;
    badge.textContent = platform;
    item.appendChild(badge);
  }

  const media = document.createElement('img');
  media.src = getPreviewImage(token) || '';
  media.alt = token.name || 'Untitled';
  media.loading = 'lazy';
  media.onerror = () => { media.style.display = 'none'; item.classList.add('no-image'); };
  item.appendChild(media);

  if (isVideo(token)) {
    const play = document.createElement('span');
    play.className = 'play-badge';
    play.textContent = '▶';
    item.appendChild(play);
  }

  const overlay = document.createElement('div');
  overlay.className = 'overlay';
  const titleEl = document.createElement('span');
  titleEl.className = 'overlay-title';
  titleEl.textContent = getTitle(token);
  const artistEl = document.createElement('span');
  artistEl.className = 'overlay-artist';
  artistEl.textContent = getArtistName(token);
  overlay.appendChild(titleEl);
  overlay.appendChild(artistEl);
  item.appendChild(overlay);

  item.addEventListener('click', () => openLightbox(idx));
  return item;
}

function renderGallery() {
  const gallery = document.getElementById('gallery');
  const sorted = sortTokens(allTokens);
  const visible = sorted.slice(0, displayedCount);

  gallery.innerHTML = '';
  visible.forEach((token, idx) => gallery.appendChild(buildGalleryItem(token, idx)));

  document.getElementById('load-more').style.display =
    displayedCount < allTokens.length ? 'inline-block' : 'none';
}

// ── Lightbox ──────────────────────────────────────

function openLightbox(idx) {
  const sorted = sortTokens(allTokens);
  const token = sorted[idx];
  if (!token) return;
  lightboxIndex = idx;

  const mediaEl = document.getElementById('lightbox-media');
  const caption = document.getElementById('lightbox-caption');

  mediaEl.innerHTML = '';

  const fullSrc = getFullImage(token);
  let media;
  if (isVideo(token)) {
    media = document.createElement('video');
    media.src = fullSrc || '';
    media.controls = true;
    media.playsInline = true;
    media.preload = 'auto';
    const posterSrc = getPreviewImage(token);
    if (posterSrc) media.poster = posterSrc;
  } else {
    const a = document.createElement('a');
    a.href = getTokenLink(token);
    a.target = '_blank';
    a.rel = 'noopener';
    media = document.createElement('img');
    media.src = fullSrc || '';
    media.alt = getTitle(token);
    a.appendChild(media);
    mediaEl.appendChild(a);
    media = null;
  }
  if (media) mediaEl.appendChild(media);

  const artist = getArtistName(token);
  const title = getTitle(token);
  const bio = (CURATED[token.token_id] && CURATED[token.token_id].bio) || '';
  const tokenUrl = getTokenLink(token);
  caption.innerHTML = `
    <strong class="lb-title">${title}</strong>
    <span class="lb-artist">${artist}</span>
    ${bio ? `<p class="lb-bio">${bio.replace(/\n/g, '<br>')}</p>` : ''}
    <a class="lb-link" href="${tokenUrl}" target="_blank" rel="noopener">View on Teia ↗</a>
  `;

  document.getElementById('lightbox').classList.add('active');
  document.body.style.overflow = 'hidden';
}

function closeLightbox() {
  document.getElementById('lightbox').classList.remove('active');
  document.body.style.overflow = '';
  document.getElementById('lightbox-media').innerHTML = '';
}

function navigateLightbox(dir) {
  const len = Math.min(displayedCount, sortTokens(allTokens).length);
  if (!len) return;
  lightboxIndex = (lightboxIndex + dir + len) % len;
  openLightbox(lightboxIndex);
}

// ── Stats ─────────────────────────────────────────

function renderStats(agg) {
  const statsEl = document.getElementById('stats');
  if (!statsEl) return;
  statsEl.innerHTML = `
    <div class="stat">
      <span class="stat-label">Works</span>
      <span class="stat-value">${agg.count || 0}</span>
    </div>
    <div class="stat">
      <span class="stat-label">Artists</span>
      <span class="stat-value">${agg.artists_count || 0}</span>
    </div>
  `;
}

// ── API fetch ─────────────────────────────────────

async function gql(endpoint, query, variables = { tags: TAGS }) {
  const r = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  return r.json();
}

const RESTRICTED_ADDRS = new Set();

async function loadRestricted() {
  try {
    const [r1, r2] = await Promise.all([
      fetch('https://lists.teia.art/restricted.json').then(r => r.json()),
      fetch('https://lists.teia.art/under_review.json').then(r => r.json()),
    ]);
    [...r1, ...r2].forEach(addr => RESTRICTED_ADDRS.add(addr));
  } catch (_) {}
}

async function fetchAndRender() {
  const infoBar = document.getElementById('info-bar');
  infoBar.textContent = 'Loading…';

  try {
    const [mainRes, previewRes] = await Promise.all([
      gql(TEZTOK_MAIN, QUERY_MAIN),
      gql(TEZTOK_PREVIEW, QUERY_PREVIEW),
    ]);

    if (mainRes.errors && mainRes.errors.length) throw new Error(mainRes.errors[0].message);

    // Some selected tokens may lack the CyclesNFCLisbon tag — fetch them directly
    const returnedIds = new Set(mainRes.data.tokens.map(t => t.token_id));
    const missingIds = [...ALL_SELECTED_IDS].filter(id => !returnedIds.has(id));
    if (missingIds.length > 0) {
      const directRes = await gql(TEZTOK_MAIN, QUERY_DIRECT, { ids: missingIds });
      if (directRes.data && directRes.data.tokens) {
        mainRes.data.tokens.push(...directRes.data.tokens);
      }
    }

    const previewMap = {};
    if (previewRes.data) {
      for (const t of previewRes.data.tokens) {
        previewMap[`${t.fa2_address}/${t.token_id}`] = t.teia_meta && t.teia_meta.preview_uri;
      }
    }

    // Filter based on active tab, always dropping excluded duplicates
    const filtered = mainRes.data.tokens.filter(t => {
      if (EXCLUDED_TOKEN_IDS.has(t.token_id)) return false;
      if (RESTRICTED_ADDRS.has(t.artist_address)) return false;
      if (GALLERY_MODE === 'curated') return CURATED_TOKEN_IDS.includes(t.token_id);
      if (GALLERY_MODE === 'salon')   return SALON_TOKEN_IDS.includes(t.token_id);
      if (t.editions - (t.burned_editions || 0) <= 0) return false; // opencall only
      return !ALL_SELECTED_IDS.has(t.token_id);
    });

    allTokens = filtered.map(t => ({
      ...t,
      teia_meta: { preview_uri: previewMap[`${t.fa2_address}/${t.token_id}`] || null },
    }));

    displayedCount = Math.min(PAGE_SIZE, allTokens.length);

    const worksCount   = allTokens.length;
    const artistsCount = new Set(allTokens.map(t => t.artist_address)).size;
    infoBar.textContent = `${worksCount} work${worksCount !== 1 ? 's' : ''} · ${artistsCount} artist${artistsCount !== 1 ? 's' : ''}`;

    renderStats({ count: worksCount, artists_count: artistsCount });
    renderGallery();

    // Show photosensitivity toggle only when current set contains flagged works
    const psToggle = document.getElementById('ps-toggle');
    if (psToggle) {
      const hasPsTokens = allTokens.some(isPhotosensitive);
      psToggle.style.display = hasPsTokens ? 'inline-flex' : 'none';
    }
  } catch (err) {
    console.error(err);
    infoBar.textContent = `⚠️ Error loading works: ${err.message}`;
  }
}

// ── Init ──────────────────────────────────────────

document.addEventListener('DOMContentLoaded', async () => {
  // Photosensitivity toggle — restore persisted preference
  const psToggle = document.getElementById('ps-toggle');
  if (psToggle) {
    if (localStorage.getItem('ps-visible') === '1') {
      document.body.classList.add('ps-visible');
      psToggle.classList.add('active');
    }
    psToggle.addEventListener('click', () => {
      const visible = document.body.classList.toggle('ps-visible');
      psToggle.classList.toggle('active', visible);
      localStorage.setItem('ps-visible', visible ? '1' : '0');
    });
  }

  // Curated tab has 5 items in fixed order — no sort UI needed
  if (GALLERY_MODE === 'curated') {
    const sortCtrl = document.querySelector('.sort-control');
    if (sortCtrl) sortCtrl.style.display = 'none';
  }

  // Open call has no predefined running order — remove that option
  if (GALLERY_MODE === 'opencall') {
    const roOpt = document.querySelector('#sort-select option[value="running_order"]');
    if (roOpt) roOpt.remove();
    const sel = document.getElementById('sort-select');
    if (sel) sel.value = 'minted_at';
  }

  // Lightbox controls
  document.getElementById('lightbox').addEventListener('click', e => {
    if (e.target === document.getElementById('lightbox')) closeLightbox();
  });
  document.getElementById('close-btn').addEventListener('click', closeLightbox);
  document.getElementById('prev-btn').addEventListener('click', e => { e.stopPropagation(); navigateLightbox(-1); });
  document.getElementById('next-btn').addEventListener('click', e => { e.stopPropagation(); navigateLightbox(1); });

  document.addEventListener('keydown', e => {
    if (!document.getElementById('lightbox').classList.contains('active')) return;
    if (e.key === 'ArrowLeft')  navigateLightbox(-1);
    if (e.key === 'ArrowRight') navigateLightbox(1);
    if (e.key === 'Escape')     closeLightbox();
  });

  let touchStartX = 0;
  const lb = document.getElementById('lightbox');
  lb.addEventListener('touchstart', e => { touchStartX = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(dx) > 50) navigateLightbox(dx < 0 ? 1 : -1);
  }, { passive: true });

  document.getElementById('load-more').addEventListener('click', () => {
    displayedCount = Math.min(displayedCount + PAGE_SIZE, allTokens.length);
    renderGallery();
  });

  document.getElementById('sort-select').addEventListener('change', e => {
    currentSort = e.target.value;
    renderGallery();
  });

  await loadRestricted();
  fetchAndRender();
});
