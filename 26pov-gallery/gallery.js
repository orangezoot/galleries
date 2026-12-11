// gallery.js — #26POV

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
// One base list. tag-review.js expands it to every spelling the indexer may
// hold ("26pov" and "#26pov" are different tags on chain).
const TAG_BASES = ['26POV'];
const TAGS = TeiaTags.variants(TAG_BASES);
const PAGE_SIZE = 30;

const QUERY = `
  query Get26PovTokens($tags: [String!]!) {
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
// under-review wallet: kept off the page. Returns why, or null if allowed,
// so the ?review panel can list what was hidden.
function exclusionReason(token, { wallets, nsfw, photosensitive }) {
  const meta = token.teia_meta || {};
  const hazards = (meta.accessibility && meta.accessibility.hazards) || [];
  const id = Number(token.token_id);
  if (token.editions - (token.burned_editions || 0) <= 0) return 'burned';
  if (wallets.has(token.artist_address)) return 'restricted wallet';
  if (nsfw.has(id)) return 'nsfw list';
  if (photosensitive.has(id)) return 'photosensitive list';
  if (meta.content_rating === 'mature') return 'mature (artist flag)';
  if (hazards.includes('flashing')) return 'flashing (artist flag)';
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
    body: JSON.stringify({ query: QUERY, variables: { tags: TAGS } }),
  });
  const { data, errors } = await res.json();
  if (errors) throw new Error(errors[0].message);
  return data.tokens;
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

  const excluded = [];
  try {
    const [fetched, rules] = await Promise.all([loadTokens(), loadModeration()]);
    tokens = fetched.filter((token) => {
      const reason = exclusionReason(token, rules);
      if (reason) excluded.push({ token, reason });
      return !reason;
    });
  } catch (err) {
    console.error(err);
    els.infoBar.textContent = 'Works could not load. Refresh the page to try again.';
    return;
  }

  const artists = new Set(tokens.map((t) => t.artist_address).filter(Boolean)).size;
  els.infoBar.textContent = tokens.length
    ? `${count(tokens.length, 'work')} by ${count(artists, 'artist')}`
    : '';
  els.empty.hidden = tokens.length > 0;
  displayedCount = Math.min(PAGE_SIZE, tokens.length);
  renderGallery();

  // Owner's tag review: no-op unless the URL has ?review.
  TeiaTags.mountReview({ bases: TAG_BASES, tokens, excluded, label: '#26POV' });
});
