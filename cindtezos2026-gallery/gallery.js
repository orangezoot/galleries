// gallery.js — CINDTezos 2026 · #CINDTezos2026 · Teia

const GALLERY_MODE = document.body.dataset.galleryMode || 'opencall';

const TEZTOK_MAIN = 'https://teztok.teia.rocks/v1/graphql';
const IMGPROXY    = 'https://imgproxy.teia.rocks';
const TAGS        = ['CINDTezos2026', '#CINDTezos2026', 'CINDtezos2026', '#CINDtezos2026', 'cindtezos2026', '#cindtezos2026'];
const PAGE_SIZE   = 30;

const EXCLUDED_TOKEN_IDS = new Set([]);

const CURATED_TOKEN_IDS   = [
  '881514',
  '881580',
  '881718',
  '881729',
  '881737',
  '881759',
  '881888',
  '882100',
  '882164',
  '882167',
];
const JURIED_TOKEN_IDS    = [
  '881514',
  '881580',
  '881759',
  '881888',
  '882164',
  '882167',
  '882193',
  '882230',
];
const OPENCALL_TOKEN_IDS  = [
  '881514',
  '881580',
  '881718',
  '881729',
  '881737',
  '881759',
  '881888',
  '881903',
  '882044',
  '882100',
  '882114',
  '882164',
  '882167',
  '882193',
  '882230',
];

// Metadata overrides keyed by token_id — populate as works are minted
const META = {
  // 'XXXXXX': { artist: 'Artist Name', title: 'Work Title', bio: '...' },
};

const ORDER_BY = {
  running_order: [{ minted_at: 'desc_nulls_last' }],
  minted_at:     [{ minted_at: 'desc_nulls_last' }],
  sales_count:   [{ sales_count: 'desc_nulls_last' }],
  sales_volume:  [{ sales_volume: 'desc_nulls_last' }],
};

let displayedTokens   = [];
let allSelectedTokens = [];
let hasMore           = false;
let currentOffset     = 0;
let isLoading         = false;
let currentSort       = 'running_order';
let lightboxIndex     = 0;
let totalVolume       = null;
let totalCollectors   = null;
let totalArtists      = null;

// ── GraphQL queries ───────────────────────────────

const QUERY_MAIN = `
  query GetCINDTezos2026Tokens(
    $tags: [String!]!
    $limit: Int!
    $offset: Int!
    $order_by: [tokens_order_by!]!
  ) {
    tokens(
      where: {
        fa2_address: { _eq: "KT1RJ6PbjHpwc3M5rw5s2Nbmefwbuwbdxton" }
        tags: { tag: { _in: $tags } }
        display_uri: { _is_null: false }
      }
      order_by: $order_by
      limit: $limit
      offset: $offset
    ) {
      fa2_address
      token_id
      platform
      editions
      burned_editions
      sales_count
      sales_volume
      artist_address
      artifact_uri
      display_uri
      thumbnail_uri
      name
      mime_type
      minted_at
      tags { tag }
      holdings_aggregate { aggregate { count } }
      listings(where: { status: { _eq: "active" }, amount_left: { _gt: 0 } }) {
        type
        seller_address
        amount_left
      }
    }
  }
`;

const QUERY_SELECTED = `
  query GetCINDTezos2026SelectedTokens($ids: [String!]!) {
    tokens(
      where: {
        fa2_address: { _eq: "KT1RJ6PbjHpwc3M5rw5s2Nbmefwbuwbdxton" }
        token_id: { _in: $ids }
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
      artifact_uri
      display_uri
      thumbnail_uri
      name
      mime_type
      minted_at
      tags { tag }
      holdings_aggregate { aggregate { count } }
      listings(where: { status: { _eq: "active" }, amount_left: { _gt: 0 } }) {
        type
        seller_address
        amount_left
      }
    }
  }
`;

const QUERY_STATS = `
  query GetCINDTezos2026Stats($tags: [String!]!) {
    tokens_aggregate(
      where: {
        fa2_address: { _eq: "KT1RJ6PbjHpwc3M5rw5s2Nbmefwbuwbdxton" }
        tags: { tag: { _in: $tags } }
        display_uri: { _is_null: false }
      }
    ) {
      aggregate {
        sum { sales_volume }
        count(columns: artist_address, distinct: true)
      }
    }
    holdings_aggregate(
      where: {
        fa2_address: { _eq: "KT1RJ6PbjHpwc3M5rw5s2Nbmefwbuwbdxton" }
        token: { tags: { tag: { _in: $tags } } }
        amount: { _gt: 0 }
      }
    ) {
      aggregate { count(columns: holder_address, distinct: true) }
    }
  }
`;

// ── Helpers ───────────────────────────────────────

function ipfsToHttp(uri) {
  if (!uri) return null;
  return 'https://cache.teia.rocks/ipfs/' + uri.replace('ipfs://', '');
}

function getPreviewImage(token) {
  const thumb = (token.thumbnail_uri && token.thumbnail_uri !== token.artifact_uri)
    ? token.thumbnail_uri : null;
  return ipfsToHttp(thumb || token.display_uri);
}

function getFullImage(token) {
  const uri = (isVideo(token) && token.artifact_uri) ? token.artifact_uri : token.display_uri;
  return ipfsToHttp(uri);
}

function hasPrimaryObjktListing(token) {
  return (token.listings || []).some(l =>
    l.seller_address === token.artist_address &&
    l.type && l.type.startsWith('OBJKT')
  );
}

function getTokenLink(token) {
  if (hasPrimaryObjktListing(token))
    return `https://objkt.com/tokens/KT1RJ6PbjHpwc3M5rw5s2Nbmefwbuwbdxton/${token.token_id}`;
  return `https://teia.art/objkt/${token.token_id}`;
}

function getArtistName(token) {
  const m = META[token.token_id];
  if (m && m.artist) return m.artist;
  const addr = token.artist_address;
  if (!addr) return '';
  return `${addr.slice(0, 5)}…${addr.slice(-5)}`;
}

function getTitle(token) {
  const m = META[token.token_id];
  return (m && m.title) || token.name || 'Untitled';
}

function formatXtz(mutez) {
  if (!mutez) return null;
  const xtz = mutez / 1_000_000;
  return xtz % 1 === 0 ? `${xtz} XTZ` : `${xtz.toFixed(2)} XTZ`;
}

function getCollectors(token) {
  return token.holdings_aggregate?.aggregate?.count ?? null;
}

function isVideo(token) {
  return (token.mime_type || '').startsWith('video/');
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

function filterToken(t) {
  if (RESTRICTED_ADDRS.has(t.artist_address)) return false;
  return !EXCLUDED_TOKEN_IDS.has(t.token_id) && t.editions - (t.burned_editions || 0) > 0;
}

function filterCurated(t) {
  if (RESTRICTED_ADDRS.has(t.artist_address)) return false;
  return !EXCLUDED_TOKEN_IDS.has(t.token_id);
}

function sortSelected(tokens) {
  const order = GALLERY_MODE === 'curated'  ? CURATED_TOKEN_IDS
              : GALLERY_MODE === 'juried'    ? JURIED_TOKEN_IDS
              :                               OPENCALL_TOKEN_IDS;
  if (currentSort === 'running_order' && order.length > 0) {
    return [...tokens].sort((a, b) => {
      const ai = order.indexOf(a.token_id);
      const bi = order.indexOf(b.token_id);
      return (ai === -1 ? 9999 : ai) - (bi === -1 ? 9999 : bi);
    });
  }
  if (currentSort === 'sales_count')  return [...tokens].sort((a, b) => (b.sales_count  || 0) - (a.sales_count  || 0));
  if (currentSort === 'sales_volume') return [...tokens].sort((a, b) => (b.sales_volume || 0) - (a.sales_volume || 0));
  return [...tokens].sort((a, b) => new Date(b.minted_at) - new Date(a.minted_at));
}

function updateInfoBar() {
  const infoBar = document.getElementById('info-bar');
  const n = displayedTokens.length;
  if (n === 0) { infoBar.textContent = 'No works yet'; return; }
  const suffix = (GALLERY_MODE === 'opencall' && hasMore) ? '+' : '';
  infoBar.textContent = `${n}${suffix} work${n !== 1 ? 's' : ''}`;
}

async function fetchStats() {
  try {
    const res = await gql(QUERY_STATS, { tags: TAGS });
    if (res.errors && res.errors.length) return;
    totalVolume     = res.data.tokens_aggregate?.aggregate?.sum?.sales_volume ?? null;
    totalArtists    = res.data.tokens_aggregate?.aggregate?.count ?? null;
    totalCollectors = res.data.holdings_aggregate?.aggregate?.count ?? null;

    const artEl = document.getElementById('stat-artists');
    const colEl = document.getElementById('stat-collectors');
    const volEl = document.getElementById('stat-volume');
    if (totalArtists !== null && artEl) {
      document.getElementById('stat-artists-val').textContent =
        `${totalArtists} artist${totalArtists !== 1 ? 's' : ''}`;
      artEl.style.display = '';
    }
    if (totalCollectors !== null && colEl) {
      document.getElementById('stat-collectors-val').textContent =
        `${totalCollectors} unique wallet${totalCollectors !== 1 ? 's' : ''}`;
      colEl.style.display = '';
    }
    if (totalVolume !== null && volEl) {
      document.getElementById('stat-volume-val').textContent = formatXtz(totalVolume);
      volEl.style.display = '';
    }
  } catch (_) {}
}

// ── Gallery rendering ─────────────────────────────

function buildGalleryItem(token, idx) {
  const item = document.createElement('div');
  item.className = 'gallery-item';
  item.dataset.index = idx;

  if (token.platform && token.platform !== 'HEN') {
    const badge = document.createElement('span');
    badge.className = `platform-badge platform-${token.platform}`;
    badge.textContent = token.platform;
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
  gallery.innerHTML = '';
  displayedTokens.forEach((token, idx) => gallery.appendChild(buildGalleryItem(token, idx)));
  document.getElementById('load-more').style.display = hasMore ? 'inline-block' : 'none';
}

// ── Lightbox ──────────────────────────────────────

function openLightbox(idx) {
  const token = displayedTokens[idx];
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
    const poster = getPreviewImage(token);
    if (poster) media.poster = poster;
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

  const bio        = (META[token.token_id] && META[token.token_id].bio) || '';
  const tokenUrl   = getTokenLink(token);
  const isObjkt    = hasPrimaryObjktListing(token);
  const collectors = getCollectors(token);
  const volume     = formatXtz(token.sales_volume);
  const statsParts = [];
  if (collectors !== null) statsParts.push(`${collectors} collector${collectors !== 1 ? 's' : ''}`);
  if (volume)              statsParts.push(volume);
  caption.innerHTML = `
    <strong class="lb-title">${getTitle(token)}</strong>
    <span class="lb-artist">${getArtistName(token)}</span>
    ${statsParts.length ? `<span class="lb-stats">${statsParts.join(' · ')}</span>` : ''}
    ${bio ? `<p class="lb-bio">${bio.replace(/\n/g, '<br>')}</p>` : ''}
    ${isObjkt ? `<p class="lb-objkt-warning">⚠ This work was swapped on objkt.com.</p>` : ''}
    <a class="lb-link" href="${tokenUrl}" target="_blank" rel="noopener">View on ${isObjkt ? 'objkt.com' : 'Teia'} ↗</a>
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
  const len = displayedTokens.length;
  if (!len) return;
  lightboxIndex = (lightboxIndex + dir + len) % len;
  openLightbox(lightboxIndex);
}

// ── API fetch ─────────────────────────────────────

async function gql(query, variables) {
  const r = await fetch(TEZTOK_MAIN, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  return r.json();
}

async function fetchPage(offset) {
  const res = await gql(QUERY_MAIN, {
    tags: TAGS,
    limit: PAGE_SIZE + 1,
    offset,
    order_by: ORDER_BY[currentSort],
  });
  if (res.errors && res.errors.length) throw new Error(res.errors[0].message);
  const raw = res.data.tokens;
  const more = raw.length > PAGE_SIZE;
  const tokens = raw.slice(0, PAGE_SIZE).filter(
    t => filterToken(t) && !ALL_SELECTED_IDS.has(t.token_id)
  );
  return { tokens, more };
}

async function fetchAndRender() {
  if (isLoading) return;
  isLoading = true;

  displayedTokens   = [];
  allSelectedTokens = [];
  hasMore           = false;
  currentOffset     = 0;

  const infoBar = document.getElementById('info-bar');
  infoBar.textContent = 'Loading…';

  try {
    const ids = GALLERY_MODE === 'curated'  ? CURATED_TOKEN_IDS
               : GALLERY_MODE === 'juried'   ? JURIED_TOKEN_IDS
               :                              OPENCALL_TOKEN_IDS;
    if (ids.length > 0) {
      const res = await gql(QUERY_SELECTED, { ids });
      if (res.errors && res.errors.length) throw new Error(res.errors[0].message);
      allSelectedTokens = res.data.tokens.filter(filterCurated);
      displayedTokens   = sortSelected(allSelectedTokens);
    }

    const emptyState = document.getElementById('empty-state');
    if (emptyState) emptyState.style.display = displayedTokens.length === 0 ? 'block' : 'none';

    updateInfoBar();
    renderGallery();

  } catch (err) {
    console.error(err);
    infoBar.textContent = `⚠️ Error loading works: ${err.message}`;
  } finally {
    isLoading = false;
  }
}

async function loadMoreTokens() {
  if (isLoading || !hasMore) return;
  isLoading = true;

  const btn = document.getElementById('load-more');
  btn.disabled = true;
  btn.textContent = 'Loading…';

  try {
    const { tokens, more } = await fetchPage(currentOffset);
    displayedTokens = [...displayedTokens, ...tokens];
    hasMore         = more;
    currentOffset  += PAGE_SIZE;

    updateInfoBar();
    renderGallery();

  } catch (err) {
    console.error(err);
  } finally {
    isLoading = false;
    btn.disabled = false;
    btn.textContent = 'Load more';
  }
}

// ── Init ──────────────────────────────────────────

document.addEventListener('DOMContentLoaded', async () => {
  const sel = document.getElementById('sort-select');
  if (sel) sel.value = currentSort;

  sel.addEventListener('change', e => {
    currentSort = e.target.value;
    displayedTokens = sortSelected(allSelectedTokens);
    renderGallery();
  });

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
  lb.addEventListener('touchend',   e => {
    const dx = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(dx) > 50) navigateLightbox(dx < 0 ? 1 : -1);
  }, { passive: true });

  document.getElementById('load-more').addEventListener('click', loadMoreTokens);

  await loadRestricted();
  fetchAndRender();
  fetchStats();
});
