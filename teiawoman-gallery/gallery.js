// gallery.js — Teia Woman · #TeiaWoman · Teia

const TEZTOK_MAIN = 'https://teztok.teia.rocks/v1/graphql';
const IMGPROXY    = 'https://imgproxy.teia.rocks';
const TAGS        = ['teiawoman', '#teiawoman', 'TeiaWoman', '#TeiaWoman', 'Teiawoman', '#Teiawoman', '"teiawoman"', "'teiawoman'", '#teiawoman#woman#innerpower#femalepower'];
const PAGE_SIZE   = 30;

const GALLERY_MODE = document.body.dataset.galleryMode || 'opencall';

const INVITED_TOKEN_IDS  = ['882982','883135','883079','883128','882962','883097','882986','883041'];
const SELECTED_TOKEN_IDS = ['883025','882947','883148','883083','883120','883130','883186','883095','882772','883131','882679','882940','883125','882614','883153','883074','883149','883109','882662'];
const ALL_CURATED_IDS    = [...INVITED_TOKEN_IDS, ...SELECTED_TOKEN_IDS];
const INVITED_SET        = new Set(INVITED_TOKEN_IDS);
const SELECTED_SET       = new Set(SELECTED_TOKEN_IDS);

const META = {
  '883135': { artist: 'Nikolina Petolas',                    title: 'The Day the Sky Changed',                                        handle: 'https://x.com/NikolinaPetolas' },
  '882982': { artist: 'Gellefin',                            title: 'She',                                                            handle: 'https://x.com/_Gellefin' },
  '883128': { artist: 'Maja Maya Simić',                     title: 'Doubt',                                                          handle: 'https://x.com/Maya_Simic_' },
  '883079': { artist: 'Shoneec',                             title: 'She Shines',                                                     handle: 'https://x.com/shoneec' },
  '883097': { artist: 'Art by Nic',                          title: 'Digital Eden: The Serpent\'s Protocol',                          handle: null },
  '883041': { artist: 'MitsiParis',                          title: 'Elibelinde',                                                     handle: 'https://x.com/MitsiParis' },
  '882962': { artist: 'Gotza Gotza',                         title: 'The Guardian',                                                   handle: 'https://x.com/nic_niceguy' },
  '882986': { artist: 'ZEROREZERO',                          title: 'Dance through the future',                                       handle: 'https://x.com/ZerorezeroA' },
  '883025': { artist: 'Plektani Art · Christina Savvatianou', title: 'Somewhere else from where the heart wishes, trying to escape.', handle: 'https://x.com/paraxenod' },
  '883153': { artist: 'Kathonejo',                           title: 'Unravel',                                                        handle: 'https://x.com/kathonejo' },
  '883083': { artist: 'Orfhlaith Egan',                      title: 'Embers',                                                         handle: 'https://x.com/orlainberlin' },
  '882947': { artist: 'CobwebSaints',                        title: 'Women Fashion Their Own Future',                                 handle: 'https://x.com/UnitedSaints' },
  '882662': { artist: 'Arts of Chet',                        title: 'Rose Ruby : TRACE.',                                             handle: 'https://x.com/ArtsofChet' },
  '883186': { artist: 'UJM',                                 title: 'In(h)er Landscape',                                              handle: 'https://www.instagram.com/una_marko_suvajdzic/' },
  '883120': { artist: 'Bibereta',                            title: 'Rosie 2026',                                                     handle: 'https://x.com/bibereta' },
  '883125': { artist: 'DiVieM',                              title: 'Blue Eyes',                                                      handle: 'https://x.com/_DiVieM_' },
  '883095': { artist: 'Kate Adushkina',                      title: 'Honey, I\'m Not Part of the Interior',                          handle: 'https://x.com/Catherines_eyes' },
  '883148': { artist: 'DVHN',                                title: 'Ishtar from 2097',                                               handle: 'https://x.com/devahan' },
  '882679': { artist: 'Mary.stone.art',                      title: 'Beyond Every Name',                                              handle: 'https://x.com/marystoneart' },
  '882940': { artist: 'Dragan Mišković',                     title: 'Ayana',                                                          handle: 'https://x.com/DraganMikonhim' },
  '883109': { artist: 'cinziagabrielph',                     title: 'w o m a n',                                                      handle: 'https://x.com/CinziaGabrielPH' },
  '883131': { artist: 'Cvetic',                              title: 'Iris Play',                                                      handle: 'https://x.com/Cvetic_S' },
  '882614': { artist: 'Sandytoes2211',                       title: 'Her Own Sky',                                                    handle: 'https://x.com/Sandytoes2211' },
  '883130': { artist: 'Maryam Qaderi',                       title: 'Woman',                                                          handle: 'https://x.com/ghaderi_maryam' },
  '883149': { artist: 'Ayaz Yildiz',                         title: 'Star Flower',                                                    handle: 'https://x.com/AyazYildiz_' },
  '882772': { artist: 'Khatereh',                            title: 'On the verge of freedom',                                        handle: 'https://x.com/khatrhnm' },
  '883074': { artist: 'Jinous',                              title: 'She Mirrors She',                                                 handle: 'https://x.com/Jinous359784' },
};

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

// ── GraphQL queries ───────────────────────────────

const QUERY_MAIN = `
  query GetTeiaWomanTokens(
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
        minted_at: { _gte: "2026-07-24" }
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
      holdings_aggregate { aggregate { count } }
      listings(where: { status: { _eq: "active" }, amount_left: { _gt: 0 } }) {
        type
        seller_address
        amount_left
      }
    }
  }
`;

const QUERY_COUNT = `
  query GetTeiaWomanCount($tags: [String!]!) {
    tokens(
      where: {
        fa2_address: { _eq: "KT1RJ6PbjHpwc3M5rw5s2Nbmefwbuwbdxton" }
        tags: { tag: { _in: $tags } }
        display_uri: { _is_null: false }
        minted_at: { _gte: "2026-07-24" }
      }
      limit: 10000
    ) {
      editions
      burned_editions
    }
  }
`;

const QUERY_SELECTED = `
  query GetTeiaWomanSelected($ids: [String!]!) {
    tokens(
      where: {
        fa2_address: { _eq: "KT1RJ6PbjHpwc3M5rw5s2Nbmefwbuwbdxton" }
        token_id: { _in: $ids }
      }
      limit: 50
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
      holdings_aggregate { aggregate { count } }
      listings(where: { status: { _eq: "active" }, amount_left: { _gt: 0 } }) {
        type
        seller_address
        amount_left
      }
    }
  }
`;

// ── Helpers ───────────────────────────────────────

function ipfsToHttp(uri) {
  if (!uri) return null;
  return 'https://cache.teia.rocks/ipfs/' + uri.replace('ipfs://', '');
}

function getPreviewImage(token) {
  if (token.teia_meta && token.teia_meta.preview_uri)
    return IMGPROXY + token.teia_meta.preview_uri;
  const thumb = (token.thumbnail_uri && token.thumbnail_uri !== token.artifact_uri)
    ? token.thumbnail_uri : null;
  return ipfsToHttp(thumb || token.display_uri);
}

function getFullImage(token) {
  const uri = (isVideo(token) && token.artifact_uri) ? token.artifact_uri : token.display_uri;
  return ipfsToHttp(uri);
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
  return `https://teia.art/objkt/${token.token_id}`;
}

function getArtistDisplay(token) {
  const meta = META[token.token_id];
  if (meta) return meta.artist;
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

let totalCount = null;

function updateInfoBar() {
  const el = document.getElementById('info-bar');
  if (!el) return;
  const n = totalCount !== null ? totalCount : displayedTokens.length;
  if (n === 0) { el.textContent = 'No works yet'; return; }
  el.textContent = `${n} work${n !== 1 ? 's' : ''}`;
}

async function fetchCount() {
  try {
    const res = await gql(QUERY_COUNT, { tags: TAGS });
    if (res.errors && res.errors.length) return;
    totalCount = res.data.tokens.filter(t => t.editions - (t.burned_editions || 0) > 0).length;
    updateInfoBar();
  } catch (_) {}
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

function buildSectionHeader(label, count) {
  const el = document.createElement('div');
  el.className = 'curated-section-header';
  el.innerHTML = `<span class="curated-section-label">${label}</span><span class="curated-section-count">${count}</span>`;
  return el;
}

function renderGallery() {
  const gallery = document.getElementById('gallery');
  gallery.innerHTML = '';

  if (GALLERY_MODE === 'curated') {
    const invitedTokens  = displayedTokens.filter(t => INVITED_SET.has(t.token_id));
    const selectedTokens = displayedTokens.filter(t => SELECTED_SET.has(t.token_id));

    if (invitedTokens.length) {
      gallery.appendChild(buildSectionHeader('Invited Artists', invitedTokens.length));
      invitedTokens.forEach(t => {
        gallery.appendChild(buildGalleryItem(t, displayedTokens.indexOf(t)));
      });
    }

    if (selectedTokens.length) {
      gallery.appendChild(buildSectionHeader('Exhibition Selection', selectedTokens.length));
      selectedTokens.forEach(t => {
        gallery.appendChild(buildGalleryItem(t, displayedTokens.indexOf(t)));
      });
    }
  } else {
    displayedTokens.forEach((t, i) => gallery.appendChild(buildGalleryItem(t, i)));
  }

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

  const collectors = getCollectors(token);
  const volume     = formatXtz(token.sales_volume);
  const statsParts = [];
  if (collectors !== null) statsParts.push(`${collectors} collector${collectors !== 1 ? 's' : ''}`);
  if (volume)              statsParts.push(volume);
  const handle = META[token.token_id] && META[token.token_id].handle;
  const artistHtml = handle
    ? `<a class="lb-artist lb-artist-link" href="${handle}" target="_blank" rel="noopener">${getArtistDisplay(token)} ↗</a>`
    : `<span class="lb-artist">${getArtistDisplay(token)}</span>`;
  caption.innerHTML = `
    <strong class="lb-title">${token.name || 'Untitled'}</strong>
    ${artistHtml}
    ${statsParts.length ? `<span class="lb-stats">${statsParts.join(' · ')}</span>` : ''}
    <a class="lb-link" href="${getTokenLink(token)}" target="_blank" rel="noopener">View on Teia ↗</a>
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
  return { tokens: raw.slice(0, PAGE_SIZE).filter(filterToken), more: raw.length > PAGE_SIZE };
}

async function fetchAndRender() {
  if (isLoading) return;
  isLoading = true;
  displayedTokens = [];
  hasMore = false;
  currentOffset = 0;
  totalCount = null;

  document.getElementById('info-bar').textContent = 'Loading…';

  if (GALLERY_MODE === 'curated') {
    try {
      const res = await gql(QUERY_SELECTED, { ids: ALL_CURATED_IDS });
      if (res.errors && res.errors.length) throw new Error(res.errors[0].message);
      const tokenMap = new Map(res.data.tokens.map(t => [t.token_id, t]));
      displayedTokens = ALL_CURATED_IDS.map(id => tokenMap.get(id)).filter(Boolean);
      updateInfoBar();
      renderGallery();
    } catch (err) {
      console.error(err);
      document.getElementById('info-bar').textContent = `⚠ Error: ${err.message}`;
    } finally {
      isLoading = false;
    }
    return;
  }

  try {
    const { tokens, more } = await fetchPage(0);
    displayedTokens = tokens;
    hasMore         = more;
    currentOffset   = PAGE_SIZE;

    const emptyState = document.getElementById('empty-state');
    if (emptyState) emptyState.style.display = displayedTokens.length === 0 ? 'block' : 'none';

    updateInfoBar();
    renderGallery();
    fetchCount();
  } catch (err) {
    console.error(err);
    document.getElementById('info-bar').textContent = `⚠ Error: ${err.message}`;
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
  if (sel) {
    sel.value = currentSort;
    sel.addEventListener('change', e => { currentSort = e.target.value; fetchAndRender(); });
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
  lb.addEventListener('touchend',   e => {
    const dx = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(dx) > 50) navigateLightbox(dx < 0 ? 1 : -1);
  }, { passive: true });

  document.getElementById('load-more').addEventListener('click', loadMoreTokens);

  await loadRestricted();
  fetchAndRender();
});
