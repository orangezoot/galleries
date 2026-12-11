// gallery.js — Tez4Venezuela · #Tez4Venezuela · Teia

const TEZTOK_MAIN    = 'https://teztok-full.teia.art/v1/graphql';
const TEZTOK_PREVIEW = 'https://teztok.teia.rocks/v1/graphql';
const IMGPROXY       = 'https://imgproxy.teia.rocks';
const FA2            = 'KT1RJ6PbjHpwc3M5rw5s2Nbmefwbuwbdxton';
const TAGS           = ['Tez4Venezuela', '#Tez4Venezuela', 'tez4venezuela', '#tez4venezuela'];
const PAGE_SIZE      = 30;

const ORDER_BY = {
  minted_at:    [{ minted_at: 'desc_nulls_last' }],
  sales_count:  [{ sales_count: 'desc_nulls_last' }],
  sales_volume: [{ sales_volume: 'desc_nulls_last' }],
};

let displayedTokens = [];
let hasMore         = false;
let currentOffset   = 0;
let isLoading       = false;
let currentSort     = 'minted_at';
let lightboxIndex   = 0;
let previewMap      = {};  // fa2_address/token_id → preview_uri, fetched once

// ── GraphQL queries ───────────────────────────────

const QUERY_MAIN = `
  query GetTez4VenezuelaTokens(
    $tags: [String!]!
    $limit: Int!
    $offset: Int!
    $order_by: [tokens_order_by!]!
  ) {
    tokens(
      where: {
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
      holdings_aggregate { aggregate { count } }
      listings(where: { status: { _eq: "active" }, amount_left: { _gt: 0 } }) {
        type
        seller_address
        amount_left
      }
    }
  }
`;

// Fetched once from teztok.teia.rocks which has teia_meta
const QUERY_PREVIEW = `
  query GetTez4VenezuelaPreviews($tags: [String!]!) {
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

function ipfsToHttp(uri, isTeia = true) {
  if (!uri) return null;
  const hash = uri.replace('ipfs://', '');
  return isTeia
    ? `https://cache.teia.rocks/ipfs/${hash}`
    : `https://ipfs.io/ipfs/${hash}`;
}

function isTeia(token) {
  return token.fa2_address === FA2;
}

function getPreviewImage(token) {
  const key = `${token.fa2_address}/${token.token_id}`;
  const previewUri = previewMap[key];
  if (previewUri) return IMGPROXY + previewUri;
  const thumb = (token.thumbnail_uri && token.thumbnail_uri !== token.artifact_uri)
    ? token.thumbnail_uri : null;
  return ipfsToHttp(thumb || token.display_uri, isTeia(token));
}

function getFullImage(token) {
  const uri = (isVideo(token) && token.artifact_uri) ? token.artifact_uri : token.display_uri;
  return ipfsToHttp(uri, isTeia(token));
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
  return t.editions - (t.burned_editions || 0) > 0;
}

function hasPrimaryObjktListing(token) {
  return (token.listings || []).some(l =>
    l.seller_address === token.artist_address &&
    l.type && l.type.startsWith('OBJKT')
  );
}

function getTokenLink(token) {
  if (hasPrimaryObjktListing(token) || token.fa2_address !== FA2)
    return `https://objkt.com/tokens/${token.fa2_address}/${token.token_id}`;
  return `https://teia.art/objkt/${token.token_id}`;
}

function getArtistDisplay(token) {
  const addr = token.artist_address;
  if (!addr) return '';
  return `${addr.slice(0, 5)}…${addr.slice(-5)}`;
}

function formatXtz(mutez) {
  if (!mutez) return null;
  const xtz = mutez / 1_000_000;
  return xtz % 1 === 0 ? `${xtz} XTZ` : `${xtz.toFixed(2)} XTZ`;
}

function getCollectors(token) {
  return token.holdings_aggregate?.aggregate?.count ?? null;
}

function updateInfoBar() {
  const el = document.getElementById('info-bar');
  const n = displayedTokens.length;
  if (n === 0) { el.textContent = 'No works yet'; return; }
  el.textContent = `${n}${hasMore ? '+' : ''} work${n !== 1 ? 's' : ''}`;
}

// ── Rendering ─────────────────────────────────────

function buildGalleryItem(token, idx) {
  const item = document.createElement('div');
  item.className = 'gallery-item';

  const media = document.createElement('img');
  media.src = getPreviewImage(token) || '';
  media.alt = token.name || 'Untitled';
  media.loading = 'lazy';
  media.onerror = () => { media.style.display = 'none'; };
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
  titleEl.textContent = token.name || 'Untitled';
  const artistEl = document.createElement('span');
  artistEl.className = 'overlay-artist';
  artistEl.textContent = getArtistDisplay(token);
  overlay.appendChild(titleEl);
  overlay.appendChild(artistEl);
  item.appendChild(overlay);

  item.addEventListener('click', () => openLightbox(idx));
  return item;
}

function renderGallery() {
  const gallery = document.getElementById('gallery');
  gallery.innerHTML = '';
  displayedTokens.forEach((t, i) => gallery.appendChild(buildGalleryItem(t, i)));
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
  if (isVideo(token)) {
    const vid = document.createElement('video');
    vid.src = fullSrc || '';
    vid.controls = true;
    vid.playsInline = true;
    vid.preload = 'auto';
    const poster = getPreviewImage(token);
    if (poster) vid.poster = poster;
    mediaEl.appendChild(vid);
  } else {
    const a = document.createElement('a');
    a.href = getTokenLink(token);
    a.target = '_blank';
    a.rel = 'noopener';
    const img = document.createElement('img');
    img.src = fullSrc || '';
    img.alt = token.name || 'Untitled';
    a.appendChild(img);
    mediaEl.appendChild(a);
  }

  const onObjkt    = !isTeia(token) || hasPrimaryObjktListing(token);
  const collectors = getCollectors(token);
  const volume     = formatXtz(token.sales_volume);
  const statsParts = [];
  if (collectors !== null) statsParts.push(`${collectors} collector${collectors !== 1 ? 's' : ''}`);
  if (volume)              statsParts.push(volume);

  caption.innerHTML = `
    <strong class="lb-title">${token.name || 'Untitled'}</strong>
    <span class="lb-artist">${getArtistDisplay(token)}</span>
    ${statsParts.length ? `<span class="lb-stats">${statsParts.join(' · ')}</span>` : ''}
    <a class="lb-link" href="${getTokenLink(token)}" target="_blank" rel="noopener">View on ${onObjkt ? 'objkt.com' : 'Teia'} ↗</a>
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

// ── API ───────────────────────────────────────────

async function gql(endpoint, query, variables) {
  const r = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  return r.json();
}

async function fetchPage(offset) {
  const res = await gql(TEZTOK_MAIN, QUERY_MAIN, {
    tags: TAGS,
    limit: PAGE_SIZE + 1,
    offset,
    order_by: ORDER_BY[currentSort],
  });
  if (res.errors && res.errors.length) throw new Error(res.errors[0].message);
  const raw = res.data.tokens;
  return { tokens: raw.slice(0, PAGE_SIZE).filter(filterToken), more: raw.length > PAGE_SIZE };
}

async function fetchAndRender() {
  if (isLoading) return;
  isLoading = true;
  displayedTokens = [];
  hasMore = false;
  currentOffset = 0;

  const infoBar = document.getElementById('info-bar');
  infoBar.textContent = 'Loading…';

  try {
    // Fetch page 1 and preview map in parallel
    const [pageResult, previewRes] = await Promise.all([
      fetchPage(0),
      gql(TEZTOK_PREVIEW, QUERY_PREVIEW, { tags: TAGS }),
    ]);

    // Build preview map once — reused by all subsequent pages
    previewMap = {};
    if (previewRes.data) {
      for (const t of previewRes.data.tokens) {
        if (t.teia_meta && t.teia_meta.preview_uri) {
          previewMap[`${t.fa2_address}/${t.token_id}`] = t.teia_meta.preview_uri;
        }
      }
    }

    displayedTokens = pageResult.tokens;
    hasMore         = pageResult.more;
    currentOffset   = PAGE_SIZE;

    const emptyState = document.getElementById('empty-state');
    if (emptyState) emptyState.style.display = displayedTokens.length === 0 ? 'block' : 'none';

    updateInfoBar();
    renderGallery();
  } catch (err) {
    console.error(err);
    infoBar.textContent = `⚠ Error: ${err.message}`;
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
  sel.value = currentSort;
  sel.addEventListener('change', e => { currentSort = e.target.value; fetchAndRender(); });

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
});
