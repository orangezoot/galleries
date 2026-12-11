// gallery.js — #PostAmericana: Circus Maximus

const TEZTOK = 'https://teztok.teia.rocks/v1/graphql';
const IMGPROXY = 'https://imgproxy.teia.rocks';
const OBJKT_CDN = 'https://assets.objkt.media/file/assets-003';
const GATEWAYS = [
  'https://cache.teia.rocks/ipfs/',
  'https://gateway.pinata.cloud/ipfs/',
  'https://ipfs.io/ipfs/',
];
const LISTS = 'https://lists.teia.art';
const FA2 = 'KT1RJ6PbjHpwc3M5rw5s2Nbmefwbuwbdxton';
// The hashtag, without the #. Artists mint it as "postamericana" or as
// "#postamericana" (two different tags on chain); TeiaTags.variants asks
// for every spelling so both kinds of piece show up.
const TAG_BASES = ['PostAmericana'];
const TAGS = TeiaTags.variants(TAG_BASES);
// The tag predates the event, so only count works minted in the hashtag
// window, November 20 to December 9 (UTC), inclusive.
const MINT_START = '2026-11-20T00:00:00Z';
const MINT_END = '2026-12-10T00:00:00Z';
const PAGE_SIZE = 30;
// The gallery reads forward in time, oldest mint first. This work opens it
// whatever its mint time (today it is also the earliest mint in the window).
const FIRST_TOKEN_ID = '887006';

const QUERY = `
  query GetPostAmericanaTokens($tags: [String!]!, $since: timestamptz!, $until: timestamptz!) {
    tokens(
      where: {
        fa2_address: { _eq: "${FA2}" }
        tags: { tag: { _in: $tags } }
        minted_at: { _gte: $since, _lt: $until }
        editions: { _neq: 0 }
        metadata_status: { _eq: "processed" }
        display_uri: { _is_null: false }
      }
      order_by: { minted_at: asc_nulls_last }
      limit: 2000
    ) {
      fa2_address
      token_id
      name
      mime_type
      editions
      burned_editions
      artist_address
      artist_profile { name }
      artifact_uri
      display_uri
      minted_at
      tags { tag }
      teia_meta { preview_uri content_rating accessibility }
      holdings(where: { amount: { _gt: "0" } }) { holder_address }
    }
  }
`;

// Every sale of these works, primary and secondary.
const SALES_QUERY = `
  query GetPostAmericanaSales($ids: [String!]!, $limit: Int!, $offset: Int!) {
    events(
      where: {
        implements: { _eq: "SALE" }
        fa2_address: { _eq: "${FA2}" }
        token_id: { _in: $ids }
      }
      order_by: { id: asc }
      limit: $limit
      offset: $offset
    ) {
      token_id
      buyer_address
      currency
    }
  }
`;

const els = {};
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

// Flagged by the artist, by Teia moderation, or from a restricted or
// under-review wallet: kept off the page. Returns why a work is kept off
// (shown in the ?review panel), or null when it can be shown.
function exclusionReason(token, { wallets, nsfw, photosensitive }) {
  const meta = token.teia_meta || {};
  const hazards = (meta.accessibility && meta.accessibility.hazards) || [];
  const id = Number(token.token_id);
  if (token.editions - (token.burned_editions || 0) <= 0) return 'burned';
  if (wallets.has(token.artist_address)) return 'restricted or under-review wallet';
  if (nsfw.has(id)) return 'nsfw list';
  if (photosensitive.has(id)) return 'photosensitive list';
  if (meta.content_rating === 'mature') return 'mature rating';
  if (hazards.includes('flashing')) return 'flashing hazard';
  return null;
}


function buildItem(token, idx) {
  const item = document.createElement('button');
  item.type = 'button';
  item.className = 'gallery-item';
  item.setAttribute('aria-label', `${title(token)} by ${artistName(token)}, OBJKT ${token.token_id}`);
  item.setAttribute('aria-haspopup', 'dialog');

  const img = document.createElement('img');
  img.alt = '';
  img.loading = 'lazy';
  loadImage(img, previewSources(token), () => {
    img.remove();
    item.classList.add('no-image');
  });
  item.appendChild(img);

  // Hover chrome: OBJKT number top left, an "open" badge top right that
  // signals the dialog. The whole card is the button, so both are visual only.
  const number = document.createElement('span');
  number.className = 'card-badge card-number';
  number.setAttribute('aria-hidden', 'true');
  number.textContent = `#${String(token.token_id).padStart(6, '0')}`;
  const open = document.createElement('span');
  open.className = 'card-badge card-open';
  open.setAttribute('aria-hidden', 'true');
  open.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" focusable="false"><path fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="square" d="M14 4h6v6M20 4l-8 8M4 10V4h6M4 14v6h6M20 14v6h-6"/></svg>';
  item.append(number, open);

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
  els.lbLink.href = `https://teia.art/objkt/${token.token_id}`;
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

async function loadTokens() {
  const res = await fetch(TEZTOK, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: QUERY, variables: { tags: TAGS, since: MINT_START, until: MINT_END } }),
  });
  const { data, errors } = await res.json();
  if (errors) throw new Error(errors[0].message);
  return data.tokens;
}

async function loadSales(ids) {
  const sales = [];
  const limit = 1000;
  for (let offset = 0; ; offset += limit) {
    const res = await fetch(TEZTOK, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: SALES_QUERY, variables: { ids, limit, offset } }),
    });
    const { data, errors } = await res.json();
    if (errors) throw new Error(errors[0].message);
    sales.push(...data.events);
    if (data.events.length < limit) return sales;
  }
}

// Collectors, counted as on the #CrossPollination volume page: every wallet
// (tz address, not a contract) that holds one of the works now or bought one
// in XTZ, primary or secondary, leaving out the work's own artist.
async function countCollectors(list) {
  const artistOf = new Map(list.map((t) => [String(t.token_id), t.artist_address]));
  const wallets = new Set();
  const add = (addr, id) => {
    if (addr && addr.startsWith('tz') && addr !== artistOf.get(String(id))) wallets.add(addr);
  };
  for (const t of list) {
    for (const h of t.holdings || []) add(h.holder_address, t.token_id);
  }
  const isTez = (c) => !c || c === 'tez' || c === 'otez';
  const sales = await loadSales([...artistOf.keys()]);
  for (const sale of sales) {
    if (isTez(sale.currency)) add(sale.buyer_address, sale.token_id);
  }
  return wallets.size;
}

function count(n, noun) {
  return `${n} ${noun}${n === 1 ? '' : 's'}`;
}

document.addEventListener('DOMContentLoaded', async () => {
  els.gallery = document.getElementById('gallery');
  els.infoBar = document.getElementById('info-bar');
  els.empty = document.getElementById('empty-state');
  els.loadMore = document.getElementById('load-more');
  els.lightbox = document.getElementById('lightbox');
  els.closeBtn = document.getElementById('close-btn');
  els.lbMedia = document.getElementById('lightbox-media');
  els.lbTitle = document.getElementById('lb-title');
  els.lbArtist = document.getElementById('lb-artist');
  els.lbLink = document.getElementById('lb-link');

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

  // The title's dots run until the works arrive (or fail). Then the work
  // count sits beside the title as a single number; the status line stays
  // for screen readers and only shows on screen for an error.
  const doneLoading = () => {
    document.getElementById('works-title').classList.remove('is-loading');
  };

  // Works fetched but kept off the page, with why. Only the ?review panel
  // reads this; the public page just shows `tokens`.
  const excluded = [];
  try {
    const [fetched, rules] = await Promise.all([loadTokens(), loadModeration()]);
    tokens = [];
    for (const t of fetched) {
      const reason = exclusionReason(t, rules);
      if (reason) excluded.push({ token: t, reason });
      else tokens.push(t);
    }
    // Stable sort: only the opening work moves, the rest stay oldest first.
    tokens.sort((a, b) => (String(b.token_id) === FIRST_TOKEN_ID) - (String(a.token_id) === FIRST_TOKEN_ID));
  } catch (err) {
    console.error(err);
    doneLoading();
    els.infoBar.classList.remove('sr-only');
    els.infoBar.textContent = 'Works could not load. Refresh the page to try again.';
    return;
  }
  doneLoading();

  document.getElementById('stat-works').textContent = tokens.length;
  document.getElementById('works-stats').hidden = tokens.length === 0;
  els.infoBar.textContent = count(tokens.length, 'work');
  // Collectors come from a second query, so the gallery doesn't wait on it.
  if (tokens.length) {
    countCollectors(tokens)
      .then((n) => {
        document.getElementById('stat-collectors').textContent = n;
        els.infoBar.textContent = `${count(tokens.length, 'work')}, ${count(n, 'collector')}`;
      })
      .catch((err) => {
        console.error(err);
        document.getElementById('stat-collectors').textContent = '–';
      });
  }
  els.empty.hidden = tokens.length > 0;
  displayedCount = Math.min(PAGE_SIZE, tokens.length);
  renderGallery();
  // The TV picks its channels from these works (tv-feed.js).
  document.dispatchEvent(new CustomEvent('gallery:tokens', { detail: tokens }));

  // ?review only: the owner's list of which works carry #postamericana and
  // which postamericana. No-op on the public page.
  const review = { bases: TAG_BASES, tokens, excluded, label: '#PostAmericana: Circus Maximus' };
  TeiaTags.mountReview(review);
  if (TeiaTags.isReview()) {
    // Works tagged before or after the mint window are never fetched for the
    // public page. List them too, so the reviewer can see what the window
    // leaves out. Runs after the gallery, so it never delays it.
    Promise.all([
      TeiaTags.fetchTokens({ bases: TAG_BASES, until: MINT_START }),
      TeiaTags.fetchTokens({ bases: TAG_BASES, since: MINT_END }),
    ])
      .then(([before, after]) => {
        const outside = [...before, ...after].map((token) => ({ token, reason: 'minted outside event window' }));
        TeiaTags.mountReview({ ...review, excluded: [...excluded, ...outside] });
      })
      .catch((err) => console.error(err));
  }
});
