// gallery.js — #TeiaAfrica pieces minted on Teia.
//
// Both spellings of the tag ("teiaafrica" and "#teiaafrica") are fetched via
// the shared tag-review.js (window.TeiaTags), merged by the indexer into one
// list, and filtered with the same safety rules as the other studio sites
// (reference: 26pov-gallery-new/gallery.js).

(function () {
  'use strict';

  const BASES = ['TeiaAfrica'];
  const LABEL = 'Teia Africa';
  const IMGPROXY = 'https://imgproxy.teia.rocks';
  const OBJKT_CDN = 'https://assets.objkt.media/file/assets-003';
  const GATEWAYS = [
    'https://cache.teia.rocks/ipfs/',
    'https://gateway.pinata.cloud/ipfs/',
    'https://ipfs.io/ipfs/',
  ];
  const LISTS = 'https://lists.teia.art';

  function ipfsSources(uri) {
    if (!uri) return [];
    return GATEWAYS.map((gateway) => gateway + uri.replace('ipfs://', ''));
  }

  // Small preview first, then larger fallbacks, so one slow or missing
  // host never leaves a blank frame.
  function previewSources(token) {
    const preview = token.teia_meta && token.teia_meta.preview_uri;
    return [
      ...(preview ? [IMGPROXY + preview] : []),
      `${OBJKT_CDN}/${token.fa2_address}/${token.token_id}/thumb400`,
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
      restricted: new Set(restricted),
      underReview: new Set(underReview),
      nsfw: new Set(nsfw),
      photosensitive: new Set(photosensitive),
    };
  }

  // Same rules as the sibling sites, but returns WHY a token is hidden so
  // the owner's review panel can show it. null means the token is shown.
  function exclusionReason(token, rules) {
    const meta = token.teia_meta || {};
    const hazards = (meta.accessibility && meta.accessibility.hazards) || [];
    const id = Number(token.token_id);
    if (token.editions - (token.burned_editions || 0) <= 0) return 'fully burned';
    if (rules.restricted.has(token.artist_address)) return 'restricted wallet';
    if (rules.underReview.has(token.artist_address)) return 'wallet under review';
    if (rules.nsfw.has(id)) return 'nsfw list';
    if (meta.content_rating === 'mature') return 'mature rating';
    if (rules.photosensitive.has(id)) return 'photosensitive list';
    if (hazards.includes('flashing')) return 'flashing hazard';
    return null;
  }

  function buildItem(token) {
    const item = document.createElement('li');
    item.className = 'tag-gallery-item';

    const link = document.createElement('a');
    link.className = 'tag-gallery-link';
    link.href = `https://teia.art/objkt/${encodeURIComponent(token.token_id)}`;
    link.target = '_blank';
    link.rel = 'noopener';
    link.setAttribute('aria-label', `${title(token)} by ${artistName(token)} (opens Teia in a new tab)`);

    const frame = document.createElement('span');
    frame.className = 'tag-gallery-frame';
    const img = document.createElement('img');
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    loadImage(img, previewSources(token), () => {
      img.remove();
      frame.classList.add('no-image');
    });
    frame.append(img);

    const caption = document.createElement('span');
    caption.className = 'tag-gallery-caption';
    const name = document.createElement('span');
    name.className = 'tag-gallery-title';
    name.textContent = title(token);
    const artist = document.createElement('span');
    artist.className = 'tag-gallery-artist';
    artist.textContent = artistName(token);
    caption.append(name, artist);

    link.append(frame, caption);
    item.append(link);
    return item;
  }

  function count(n, noun) {
    return `${n} ${noun}${n === 1 ? '' : 's'}`;
  }

  async function init() {
    const root = document.getElementById('tag-gallery');
    if (!root) return;
    const grid = root.querySelector('.tag-gallery-grid');
    const status = root.querySelector('.tag-gallery-status');
    const review = (tokens, excluded) =>
      window.TeiaTags.mountReview({ bases: BASES, tokens, excluded, label: LABEL });

    if (!window.TeiaTags) {
      status.textContent = 'The gallery could not load. Refresh the page to try again.';
      return;
    }

    let fetched;
    let rules;
    try {
      [fetched, rules] = await Promise.all([
        window.TeiaTags.fetchTokens({ bases: BASES }),
        loadModeration(),
      ]);
    } catch (err) {
      console.error('gallery', err);
      root.setAttribute('aria-busy', 'false');
      status.textContent = 'The gallery could not load. Refresh the page to try again.';
      review([], []);
      return;
    }

    const shown = [];
    const excluded = [];
    for (const token of fetched) {
      const reason = exclusionReason(token, rules);
      if (reason) excluded.push({ token, reason });
      else shown.push(token);
    }

    root.setAttribute('aria-busy', 'false');
    if (shown.length) {
      const artists = new Set(shown.map((t) => t.artist_address).filter(Boolean)).size;
      status.textContent = `${count(shown.length, 'work')} by ${count(artists, 'artist')}`;
      grid.replaceChildren(...shown.map(buildItem));
      grid.hidden = false;
    } else {
      status.textContent = 'No works yet. Mint yours with #TeiaAfrica and it will hang here.';
    }
    review(shown, excluded);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
