// gallery.js — #CrossPollination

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
// The wallet behind the event's collab contracts: the same works as its
// Collabs tab on Teia.
const HOST = 'tz1LpGGTVx9yNZx2yJzT26gyKknuKogBUZ4k';
const PAGE_SIZE = 30;

const QUERY = `
  query GetCollabTokens($address: String!) {
    teia_shareholders(
      where: {
        shareholder_address: { _eq: $address }
        holder_type: { _eq: "core_participant" }
      }
    ) {
      split_contract {
        shareholders(where: { holder_type: { _eq: "core_participant" } }) {
          shareholder_address
        }
        created_tokens(where: { editions: { _gt: "0" } }) {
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
          sales_volume
          holdings(where: { amount: { _gt: "0" } }) { holder_address }
          teia_meta { preview_uri content_rating accessibility is_signed }
        }
      }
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

// Collab profiles are named after the artist with a "_CP" suffix.
function artistName(token) {
  const name = token.artist_profile && token.artist_profile.name;
  if (name) return name.replace(/[_-]CP$/, '');
  const addr = token.artist_address;
  if (!addr) return 'Unknown artist';
  return `${addr.slice(0, 5)}…${addr.slice(-5)}`;
}

function title(token) {
  return token.name || 'Untitled';
}

// Same defaults as the Teia profile: every collaborator has signed, and
// nothing flagged by the artist, by Teia moderation, or from a restricted wallet.
function isAllowed(token, { wallets, nsfw, photosensitive }) {
  const meta = token.teia_meta || {};
  const hazards = (meta.accessibility && meta.accessibility.hazards) || [];
  return (
    meta.is_signed &&
    token.display_uri &&
    token.editions - (token.burned_editions || 0) > 0 &&
    !wallets.has(token.artist_address) &&
    !nsfw.has(Number(token.token_id)) &&
    !photosensitive.has(Number(token.token_id)) &&
    meta.content_rating !== 'mature' &&
    !hazards.includes('flashing')
  );
}

// Hover (or keyboard focus) plays the work muted over its still, as the Teia
// artist cards do. The video only exists while hovered, so at most one
// decodes at a time.
function addHoverPlay(item, token, overlay) {
  let video = null;
  const start = () => {
    if (video) return;
    video = document.createElement('video');
    video.className = 'hover-live';
    video.src = ipfsSources(token.artifact_uri)[0] || '';
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.autoplay = true;
    item.insertBefore(video, overlay);
  };
  const stop = () => {
    if (!video) return;
    video.pause();
    video.removeAttribute('src');
    video.load();
    video.remove();
    video = null;
  };
  item.addEventListener('mouseenter', start);
  item.addEventListener('mouseleave', stop);
  item.addEventListener('focus', start);
  item.addEventListener('blur', stop);
  item.addEventListener('click', stop);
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

  if (isVideo(token)) addHoverPlay(item, token, overlay);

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

async function loadCollabs() {
  const res = await fetch(TEZTOK, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: QUERY, variables: { address: HOST } }),
  });
  const { data, errors } = await res.json();
  if (errors) throw new Error(errors[0].message);
  // each token keeps the artists of its collab, for the collector count
  return data.teia_shareholders
    .flatMap((s) => {
      const creators = s.split_contract.shareholders.map((h) => h.shareholder_address);
      return s.split_contract.created_tokens.map((t) => ({ ...t, creators }));
    })
    .filter((t) => t.fa2_address === FA2);
}

function formatXtz(mutez) {
  const xtz = mutez / 1_000_000;
  return `${xtz.toLocaleString('en-US', { maximumFractionDigits: xtz < 100 ? 2 : 0 })} XTZ`;
}

// Same counting as collectors.html: artists are the collabs' core participants without the event
// wallet; collectors are tz wallets holding a shown work, not counting the artists of that collab.
function renderStats(shown) {
  const artists = new Set();
  const collectors = new Set();
  let volume = 0;
  for (const token of shown) {
    token.creators.forEach((a) => { if (a !== HOST) artists.add(a); });
    volume += Number(token.sales_volume || 0);
    for (const { holder_address: addr } of token.holdings) {
      if (addr && addr.startsWith('tz') && addr !== token.artist_address && !token.creators.includes(addr)) {
        collectors.add(addr);
      }
    }
  }
  document.getElementById('stat-artists').textContent = artists.size;
  document.getElementById('stat-collectors').textContent = collectors.size;
  document.getElementById('stat-volume').textContent = formatXtz(volume);
  document.getElementById('live-stats').hidden = false;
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

  try {
    const [fetched, rules] = await Promise.all([loadCollabs(), loadModeration()]);
    tokens = fetched
      .filter((t) => isAllowed(t, rules))
      .sort((a, b) => new Date(b.minted_at) - new Date(a.minted_at));
  } catch (err) {
    console.error(err);
    els.infoBar.textContent = 'Works could not load. Refresh the page to try again.';
    return;
  }

  els.infoBar.textContent = tokens.length ? count(tokens.length, 'Work') : '';
  if (tokens.length) renderStats(tokens);
  els.empty.hidden = tokens.length > 0;
  displayedCount = Math.min(PAGE_SIZE, tokens.length);
  renderGallery();
});
