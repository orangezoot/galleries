// gallery.js — Tezos Pride 2026 · #TezosPride2026 · Teia

const GALLERY_MODE = document.body.dataset.galleryMode || 'opencall';

const TEZTOK_MAIN = 'https://teztok.teia.rocks/v1/graphql';
const IMGPROXY    = 'https://imgproxy.teia.rocks';
const TAGS        = ['TezosPride2026', '#TezosPride2026', 'tezospride2026', '#tezospride2026'];
const PAGE_SIZE   = 30;

const EXCLUDED_TOKEN_IDS = new Set([]);

// Populate after curation / judging is complete
const CURATED_TOKEN_IDS   = [
  '880764', // ferdoropeza
  '881370', // Poyo Gashti
  '881389', // moranicol
  '881382', // guruguruhyena
  '881351', // libbycreates
  '881415', // Marziye
  '881549', // maral
  '881359', // My3y3
  '881086', // Betty
  '881396', // Vedika
  '881243', // Para
  '881110', // SHA
  '881016', // Qartsi
  '880871', // Visceral glitch
  '880887', // Marcos
  '881186', // StudioTVAEB
  '881238', // Rated Dental Tuner
  '880781', // Kamelia
  '880856', // Manely
];
const JURIED_TOKEN_IDS    = [
  '880799', // Daniel Oropeza / ferdoropeza
  '880818', // p.i.x.e.l.l.a.r.e.
  '880995', // Cinthia Ponce
  '881262', // amorvobiscum
  '881280', // StrokeDriven
  '881298', // Pandu / printilun
  '881368', // Arielll Presti
  '881372', // Pouya Gashti
  '881387', // denzo
];
const ALL_SELECTED_IDS    = new Set([...CURATED_TOKEN_IDS, ...JURIED_TOKEN_IDS]);

// Metadata overrides keyed by token_id — populate as works are minted
const META = {
  '880764': { artist: 'ferdoropeza' },
  '881370': { artist: 'Poyo Gashti' },
  '881389': { artist: 'moranicol' },
  '881382': { artist: 'guruguruhyena' },
  '881351': { artist: 'libbycreates' },
  '881415': { artist: 'Marziye' },
  '881549': { artist: 'maral' },
  '881359': { artist: 'My3y3' },
  '881086': { artist: 'Betty' },
  '881396': { artist: 'Vedika' },
  '881243': { artist: 'Para' },
  '881110': { artist: 'SHA' },
  '881016': { artist: 'Qartsi' },
  '880871': { artist: 'Visceral glitch' },
  '880887': { artist: 'Marcos' },
  '881186': { artist: 'StudioTVAEB' },
  '881238': { artist: 'Rated Dental Tuner' },
  '880781': { artist: 'Kamelia' },
  '880856': { artist: 'Manely' },
};

const ORDER_BY = {
  running_order: [{ minted_at: 'desc_nulls_last' }], // server order ignored; sorted client-side
  minted_at:     [{ minted_at: 'desc_nulls_last' }],
  sales_count:   [{ sales_count: 'desc_nulls_last' }],
  sales_volume:  [{ sales_volume: 'desc_nulls_last' }],
};

let displayedTokens   = [];
let allSelectedTokens = [];
let hasMore           = false;
let currentOffset     = 0;
let isLoading         = false;
let currentSort       = GALLERY_MODE === 'opencall' ? 'minted_at' : 'running_order';
let lightboxIndex     = 0;
let totalVolume       = null;
let totalCollectors   = null;
let totalArtists      = null;

// ── GraphQL queries ───────────────────────────────

// Open call: paginated, tag-filtered
const QUERY_MAIN = `
  query GetTezosPride2026Tokens(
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
      teia_meta { preview_uri }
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

// Curated / community: fetch a specific list of token IDs all at once
const QUERY_SELECTED = `
  query GetSelectedTokens($ids: [String!]!) {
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
      teia_meta { preview_uri }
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
  query GetTezosPride2026Stats($tags: [String!]!) {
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
  if (token.teia_meta && token.teia_meta.preview_uri) {
    return IMGPROXY + token.teia_meta.preview_uri;
  }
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

// Client-side sort used only for curated/juried (fixed token lists)
function sortSelected(tokens) {
  const order = GALLERY_MODE === 'curated' ? CURATED_TOKEN_IDS : JURIED_TOKEN_IDS;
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
    if (GALLERY_MODE === 'opencall') {
      const { tokens, more } = await fetchPage(0);
      displayedTokens = tokens;
      hasMore         = more;
      currentOffset   = PAGE_SIZE;
    } else {
      const ids = GALLERY_MODE === 'curated' ? CURATED_TOKEN_IDS : JURIED_TOKEN_IDS;
      if (ids.length > 0) {
        const res = await gql(QUERY_SELECTED, { ids });
        if (res.errors && res.errors.length) throw new Error(res.errors[0].message);
        allSelectedTokens = res.data.tokens.filter(filterCurated);
        displayedTokens   = sortSelected(allSelectedTokens);
      }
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
  // Sort select: remove "Order" option for open call (no predefined running order)
  if (GALLERY_MODE === 'opencall') {
    const roOpt = document.querySelector('#sort-select option[value="running_order"]');
    if (roOpt) roOpt.remove();
  }
  const sel = document.getElementById('sort-select');
  if (sel) sel.value = currentSort;

  sel.addEventListener('change', e => {
    currentSort = e.target.value;
    if (GALLERY_MODE !== 'opencall') {
      displayedTokens = sortSelected(allSelectedTokens);
      renderGallery();
    } else {
      fetchAndRender();
    }
  });

  // Lightbox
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
