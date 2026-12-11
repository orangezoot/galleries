// gallery.js — BYOB mx TEIA · Mexico City 2026

const TEZTOK_MAIN = 'https://teztok-full.teia.art/v1/graphql';
const TEZTOK_PREVIEW = 'https://teztok.teia.rocks/v1/graphql';
const IMGPROXY = 'https://imgproxy.teia.rocks';
const TAGS = ['BYOBmxTEIA', '#BYOBmxTEIA', 'byobmxteia', '#byobmxteia'];
const PAGE_SIZE = 30;

const GALLERY_MODE = document.body.dataset.galleryMode || 'exhibition';

// ── Token lists ───────────────────────────────────

// Fill in Teia token IDs once artists mint their works for the event
const EXHIBITION_TOKEN_IDS = [
  // 'XXXXXX', // Andrés Azzolina
  // 'XXXXXX', // Berkanas666
  // 'XXXXXX', // Canek Zapata
  // 'XXXXXX', // Carmen Ixchel Maya
  // 'XXXXXX', // David V Nun
  // 'XXXXXX', // Helio Santos
  // 'XXXXXX', // Itzel Reyna
  // 'XXXXXX', // Javier Gutierrez
  // 'XXXXXX', // LVSTVCRV
  // 'XXXXXX', // Moxarra
  // 'XXXXXX', // Mr Monk
  // 'XXXXXX', // Neurocolor
  // 'XXXXXX', // Psychofuturist
  // 'XXXXXX', // Santiago Itzcoatl
];

const EXCLUDED_TOKEN_IDS = new Set([]);

const PHOTOSENSITIVE_TOKEN_IDS = new Set([]);

// ── Artist / title metadata ───────────────────────

const CURATED = {
  // Populate with token_id keys once minted, e.g.:
  // 'XXXXXX': { artist: 'Andrés Azzolina', bio: '...' },
};

let allTokens = [];
let displayedCount = 0;
let currentSort = 'running_order';
let lightboxIndex = 0;

// ── GraphQL queries ───────────────────────────────

const PS_TAGS = new Set(['gif', 'animation', 'animated', 'glitch', 'video', 'videoart']);

const QUERY_MAIN = `
  query GetBYOBTokens($tags: [String!]!) {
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

function sortTokens(tokens) {
  const sorted = [...tokens];
  if (currentSort === 'running_order') {
    if (EXHIBITION_TOKEN_IDS.length > 0) {
      sorted.sort((a, b) => {
        const ai = EXHIBITION_TOKEN_IDS.indexOf(a.token_id);
        const bi = EXHIBITION_TOKEN_IDS.indexOf(b.token_id);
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

    // Some tokens may lack the tag — fetch them directly by ID
    const returnedIds = new Set(mainRes.data.tokens.map(t => t.token_id));
    const missingIds = EXHIBITION_TOKEN_IDS.filter(id => !returnedIds.has(id));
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

    const filtered = mainRes.data.tokens.filter(t => !EXCLUDED_TOKEN_IDS.has(t.token_id) && !RESTRICTED_ADDRS.has(t.artist_address) && t.editions - (t.burned_editions || 0) > 0);

    allTokens = filtered.map(t => ({
      ...t,
      teia_meta: { preview_uri: previewMap[`${t.fa2_address}/${t.token_id}`] || null },
    }));

    displayedCount = Math.min(PAGE_SIZE, allTokens.length);

    const worksCount   = allTokens.length;
    const artistsCount = new Set(allTokens.map(t => t.artist_address)).size;
    infoBar.textContent = worksCount > 0
      ? `${worksCount} work${worksCount !== 1 ? 's' : ''} · ${artistsCount} artist${artistsCount !== 1 ? 's' : ''}`
      : 'No works yet';

    renderGallery();

    const emptyState = document.getElementById('empty-state');
    if (emptyState) emptyState.style.display = worksCount === 0 ? 'block' : 'none';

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
