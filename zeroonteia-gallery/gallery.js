// gallery.js — #ZEROonTeia

const TEZTOK = 'https://teztok.teia.rocks/v1/graphql';
const IMGPROXY = 'https://imgproxy.teia.rocks';
// Objkt's CDN has every platform's thumbnails. Public gateways rate-limit, so
// they only supply full-size images, with the thumbnail as the last resort.
const OBJKT_CDN = 'https://assets.objkt.media/file/assets-003';
// Teia's cache only holds Teia works; other platforms fall through.
const GATEWAYS = [
  'https://cache.teia.rocks/ipfs/',
  'https://gateway.pinata.cloud/ipfs/',
  'https://ipfs.io/ipfs/',
];
const LISTS = 'https://lists.teia.art';
const FA2 = 'KT1RJ6PbjHpwc3M5rw5s2Nbmefwbuwbdxton';
// The event hashtag, written once. Artists mint it as "zeroonteia" or
// "#zeroonteia" (two different tags on chain); TeiaTags asks for every spelling.
const TAG_BASES = ['ZEROonTeia'];
const TAGS = TeiaTags.variants(TAG_BASES);
const PAGE_SIZE = 30;

const ZERO_WALLET = 'tz1YFc8W2R7xz1sX5mA4yF52rAypn6bM2do1';
// zerosart.xyz's API sends no CORS headers, so read the wallet it reports on
// straight from the chain. Newest acquisitions first, matching its collection.
const TZKT_HOLDINGS = `https://api.tzkt.io/v1/tokens/balances?account=${ZERO_WALLET}&balance.gt=0&token.standard=fa2&limit=1000&sort.desc=lastLevel&select=token`;

const TAB_TITLES = { curated: 'Curated by ZERO', 'open-call': 'Open call' };

const QUERY = `
  query GetZeroTokens($tags: [String!]!) {
    tokens(
      where: {
        fa2_address: { _eq: "${FA2}" }
        tags: { tag: { _in: $tags } }
        editions: { _neq: 0 }
        metadata_status: { _eq: "processed" }
        display_uri: { _is_null: false }
      }
      order_by: { minted_at: desc_nulls_last }
      limit: 2000
    ) {
      fa2_address
      token_id
      name
      mime_type
      editions
      burned_editions
      sales_count
      sales_volume
      artist_address
      artist_profile { name }
      artifact_uri
      display_uri
      minted_at
      tags { tag }
      teia_meta { preview_uri content_rating accessibility }
    }
  }
`;

const QUERY_NAMES = `
  query GetArtistNames($addresses: [String!]!) {
    teia_users(where: { user_address: { _in: $addresses } }) {
      user_address
      name
    }
  }
`;

const els = {};
const lists = { curated: null, 'open-call': null };
const failed = {};
let tokens = [];
let displayedCount = 0;
let lightboxIndex = 0;
let lastFocused = null;

function ipfsSources(uri) {
  if (!uri) return [];
  return GATEWAYS.map((gateway) => gateway + uri.replace('ipfs://', ''));
}

function objktThumb(token) {
  return `${OBJKT_CDN}/${token.fa2_address}/${token.token_id}/thumb400`;
}

function previewSources(token) {
  const preview = token.teia_meta && token.teia_meta.preview_uri;
  return [
    ...(preview ? [IMGPROXY + preview] : []),
    objktThumb(token),
    ...ipfsSources(token.display_uri),
  ];
}

function loadImage(img, sources, onFail) {
  let index = 0;
  img.onerror = () => {
    index += 1;
    if (index < sources.length) img.src = sources[index];
    else onFail();
  };
  img.src = sources[0] || '';
}

function isVideo(token) {
  return (token.mime_type || '').startsWith('video/');
}

function artistName(token) {
  const name = token.artist_profile && token.artist_profile.name;
  if (name) return name;
  const addr = token.artist_address;
  if (!addr) return 'Unknown artist';
  return `${addr.slice(0, 5)}…${addr.slice(-5)}`;
}

function title(token) {
  return token.name || 'Untitled';
}

function sortTokens(sortBy) {
  const num = (t) => Number(t[sortBy]) || 0;
  tokens.sort((a, b) =>
    sortBy === 'minted_at'
      ? new Date(b.minted_at) - new Date(a.minted_at)
      : num(b) - num(a)
  );
}

// Guideline breaches stay off the page: flagged by the artist, by Teia
// moderation, or from a restricted or under-review wallet. Returns why a work
// is hidden (shown in the ?review panel), or null when it may be shown.
function hiddenReason(token, { wallets, nsfw, photosensitive }) {
  const meta = token.teia_meta || {};
  const hazards = (meta.accessibility && meta.accessibility.hazards) || [];
  const onTeia = token.fa2_address === FA2;
  if (token.editions - (token.burned_editions || 0) <= 0) return 'burned';
  if (wallets.has(token.artist_address)) return 'restricted or under-review wallet';
  if (onTeia && nsfw.has(Number(token.token_id))) return 'nsfw list';
  if (onTeia && photosensitive.has(Number(token.token_id))) return 'photosensitive list';
  if (meta.content_rating === 'mature') return 'mature rating';
  if (hazards.includes('flashing')) return 'flashing hazard';
  return null;
}

function buildItem(token, idx) {
  const item = document.createElement('button');
  item.type = 'button';
  item.className = 'gallery-item';
  item.setAttribute('aria-label', `${title(token)} by ${artistName(token)}`);

  const img = document.createElement('img');
  img.alt = '';
  img.loading = 'lazy';
  loadImage(img, previewSources(token), () => {
    img.remove();
    item.classList.add('no-image');
  });
  item.appendChild(img);

  const overlay = document.createElement('span');
  overlay.className = 'overlay';
  const name = document.createElement('span');
  name.className = 'overlay-title';
  name.textContent = title(token);
  const artist = document.createElement('span');
  artist.textContent = artistName(token);
  overlay.append(name, artist);
  item.appendChild(overlay);

  item.addEventListener('click', () => openLightbox(idx));
  return item;
}

function renderGallery() {
  els.gallery.replaceChildren(
    ...tokens.slice(0, displayedCount).map(buildItem)
  );
  els.loadMore.hidden = displayedCount >= tokens.length;
}

function showToken(idx) {
  const token = tokens[idx];
  lightboxIndex = idx;

  let media;
  if (isVideo(token)) {
    media = document.createElement('video');
    media.src = ipfsSources(token.artifact_uri)[0] || '';
    media.poster = previewSources(token)[0] || '';
    media.controls = true;
    media.playsInline = true;
  } else {
    media = document.createElement('img');
    media.alt = title(token);
    loadImage(media, [...ipfsSources(token.display_uri), objktThumb(token)], () => {});
  }
  els.lbMedia.replaceChildren(media);
  els.lbTitle.textContent = title(token);
  els.lbArtist.textContent = artistName(token);
  const onTeia = token.fa2_address === FA2;
  els.lbLink.href = onTeia
    ? `https://teia.art/objkt/${token.token_id}`
    : `https://objkt.com/asset/${token.fa2_address}/${token.token_id}`;
  els.lbLink.textContent = onTeia ? 'View on Teia ↗' : 'View on objkt ↗';
}

function openLightbox(idx) {
  lastFocused = document.activeElement;
  showToken(idx);
  els.lightbox.hidden = false;
  document.body.style.overflow = 'hidden';
  els.closeBtn.focus();
}

function closeLightbox() {
  els.lightbox.hidden = true;
  document.body.style.overflow = '';
  els.lbMedia.replaceChildren();
  if (lastFocused) lastFocused.focus();
}

function navigate(dir) {
  const len = Math.min(displayedCount, tokens.length);
  showToken((lightboxIndex + dir + len) % len);
}

async function fetchList(name) {
  const res = await fetch(`${LISTS}/${name}.json`);
  if (!res.ok) throw new Error(`${name} list returned ${res.status}`);
  return res.json();
}

async function graphql(query, variables) {
  const res = await fetch(TEZTOK, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  const { data, errors } = await res.json();
  if (errors) throw new Error(errors[0].message);
  return data;
}

async function loadModeration() {
  const [restricted, underReview, nsfw, photosensitive] = await Promise.all(
    ['restricted', 'under_review', 'nsfw', 'photosensitive'].map(fetchList)
  );
  return {
    wallets: new Set([...restricted, ...underReview]),
    nsfw: new Set(nsfw),
    photosensitive: new Set(photosensitive),
  };
}

async function loadOpenCall() {
  return (await graphql(QUERY, { tags: TAGS })).tokens;
}

// Shape a TzKT holding like an indexer token, so both tabs render the same way.
function fromHolding(token, names) {
  const meta = token.metadata || {};
  const artist = (meta.creators || [])[0];
  const artifact = (meta.formats || []).find((f) => f.uri === meta.artifactUri);
  return {
    fa2_address: token.contract.address,
    token_id: token.tokenId,
    name: meta.name,
    mime_type: artifact && artifact.mimeType,
    editions: 1,
    artist_address: artist,
    artist_profile: { name: names[artist] },
    artifact_uri: meta.artifactUri,
    display_uri: meta.displayUri || meta.image || meta.thumbnailUri,
    teia_meta: { content_rating: meta.contentRating, accessibility: meta.accessibility },
  };
}

async function loadCurated() {
  const res = await fetch(TZKT_HOLDINGS);
  if (!res.ok) throw new Error(`TzKT returned ${res.status}`);
  // The wallet also holds fungible tokens; artworks have 0 decimals.
  const holdings = (await res.json())
    .filter((t) => t.metadata && t.metadata.decimals === '0');

  const addresses = [...new Set(holdings.flatMap((t) => t.metadata.creators || []))];
  const { teia_users: users } = await graphql(QUERY_NAMES, { addresses });
  const names = Object.fromEntries(users.map((u) => [u.user_address, u.name]));
  return holdings.map((t) => fromHolding(t, names)).filter((t) => t.display_uri);
}

function count(n, noun) {
  return `${n} ${noun}${n === 1 ? '' : 's'}`;
}

function activeTab() {
  const hash = location.hash.slice(1);
  if (TAB_TITLES[hash]) return hash;
  return 'curated';
}

function showTab() {
  const tab = activeTab();
  els.worksTitle.textContent = TAB_TITLES[tab];
  els.tabs.forEach((link) => {
    if (link.hash === `#${tab}`) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  });
  els.sortControl.hidden = tab === 'curated';

  const list = lists[tab];
  if (!list) {
    els.infoBar.textContent = failed[tab]
      ? 'Works could not load. Refresh the page to try again.'
      : 'Loading works';
    els.empty.hidden = true;
    tokens = [];
    displayedCount = 0;
    renderGallery();
    return;
  }

  tokens = [...list];
  if (tab === 'open-call') sortTokens(els.sort.value);

  const artists = new Set(tokens.map((t) => t.artist_address).filter(Boolean)).size;
  els.infoBar.textContent = tokens.length
    ? `${count(tokens.length, 'work')} by ${count(artists, 'artist')}`
    : '';
  els.empty.hidden = tokens.length > 0;
  els.empty.querySelectorAll('[data-empty]').forEach((p) => {
    p.hidden = p.dataset.empty !== tab;
  });
  displayedCount = Math.min(PAGE_SIZE, tokens.length);
  renderGallery();
}

document.addEventListener('DOMContentLoaded', async () => {
  els.gallery = document.getElementById('gallery');
  els.infoBar = document.getElementById('info-bar');
  els.empty = document.getElementById('empty-state');
  els.loadMore = document.getElementById('load-more');
  els.sort = document.getElementById('sort-select');
  els.sortControl = document.getElementById('sort-control');
  els.lightbox = document.getElementById('lightbox');
  els.closeBtn = document.getElementById('close-btn');
  els.lbMedia = document.getElementById('lightbox-media');
  els.lbTitle = document.getElementById('lb-title');
  els.lbArtist = document.getElementById('lb-artist');
  els.lbLink = document.getElementById('lb-link');
  els.works = document.getElementById('works');
  els.worksTitle = document.getElementById('works-title');
  els.tabs = document.querySelectorAll('.tabs a');

  els.closeBtn.addEventListener('click', closeLightbox);
  document.getElementById('prev-btn').addEventListener('click', () => navigate(-1));
  document.getElementById('next-btn').addEventListener('click', () => navigate(1));
  els.lightbox.addEventListener('click', (e) => {
    if (e.target === els.lightbox) closeLightbox();
  });
  document.addEventListener('keydown', (e) => {
    if (els.lightbox.hidden) return;
    if (e.key === 'ArrowLeft') navigate(-1);
    if (e.key === 'ArrowRight') navigate(1);
    if (e.key === 'Escape') closeLightbox();
  });

  els.loadMore.addEventListener('click', () => {
    displayedCount = Math.min(displayedCount + PAGE_SIZE, tokens.length);
    renderGallery();
  });
  els.sort.addEventListener('change', () => {
    sortTokens(els.sort.value);
    renderGallery();
  });

  els.tabs.forEach((link) => {
    link.addEventListener('click', () => els.works.scrollIntoView());
  });
  window.addEventListener('hashchange', showTab);
  showTab();

  // Tabs only switch the gallery, so show them once it fills half the screen.
  const tabsNav = document.querySelector('.tabs');
  new IntersectionObserver(([entry]) => {
    tabsNav.classList.toggle('is-hidden', !entry.isIntersecting);
  }, { rootMargin: '0px 0px -50% 0px' }).observe(els.works);

  const moderation = loadModeration();
  const load = async (tab, fetchTokens) => {
    try {
      const [fetched, rules] = await Promise.all([fetchTokens(), moderation]);
      const shown = [];
      const excluded = [];
      for (const token of fetched) {
        const reason = hiddenReason(token, rules);
        if (reason) excluded.push({ token, reason });
        else shown.push(token);
      }
      lists[tab] = shown;
      // The review panel covers the hashtag only, so it reads the open call,
      // never the curated wallet. Both tabs load at start, whichever is shown.
      if (tab === 'open-call') {
        TeiaTags.mountReview({ bases: TAG_BASES, tokens: shown, excluded, label: '#ZEROonTeia open call' });
      }
    } catch (err) {
      console.error(err);
      failed[tab] = true;
    }
    if (activeTab() === tab) showTab();
  };
  await Promise.all([load('curated', loadCurated), load('open-call', loadOpenCall)]);

  // Jump to the gallery for shared links only; reloads keep the reader's place.
  const [nav] = performance.getEntriesByType('navigation');
  if (location.hash && nav?.type === 'navigate') els.works.scrollIntoView();
});
