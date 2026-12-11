// gallery.js — VIB3OLOGY: the works minted on Teia with #clubUM or #Vibeology.
// Fetching goes through tag-review.js (window.TeiaTags), which asks for every
// spelling: "clubum" and "#clubum" are different tags on chain, and so are
// "vibeology" and "#vibeology". Add ?review to the URL for the owner's lists.

(() => {
  const BASES = ['clubUM', 'Vibeology'];
  const LABEL = 'VIB3OLOGY';
  const PAGE_SIZE = 30;
  const IMGPROXY = 'https://imgproxy.teia.rocks';
  const OBJKT_CDN = 'https://assets.objkt.media/file/assets-003';
  const GATEWAYS = [
    'https://cache.teia.rocks/ipfs/',
    'https://gateway.pinata.cloud/ipfs/',
    'https://ipfs.io/ipfs/',
  ];
  const LISTS = 'https://lists.teia.art';

  // Same thumbnail order as the other studio sites: Teia's resized preview,
  // then objkt's CDN thumb, then the full display image from IPFS gateways.
  function thumbSources(token) {
    const preview = token.teia_meta && token.teia_meta.preview_uri;
    const display = token.display_uri ? token.display_uri.replace('ipfs://', '') : '';
    return [
      ...(preview ? [IMGPROXY + preview] : []),
      `${OBJKT_CDN}/${token.fa2_address}/${token.token_id}/thumb400`,
      ...(display ? GATEWAYS.map((g) => g + display) : []),
    ];
  }

  function loadImage(img, sources, onFail) {
    let i = 0;
    img.onerror = () => {
      i += 1;
      if (i < sources.length) img.src = sources[i];
      else onFail();
    };
    img.src = sources[0] || '';
  }

  function title(token) {
    return token.name || 'Untitled';
  }

  function artistName(token) {
    const name = token.artist_profile && token.artist_profile.name;
    if (name) return name;
    const addr = token.artist_address;
    return addr ? `${addr.slice(0, 5)}…${addr.slice(-5)}` : 'Unknown artist';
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

  // The same safety rules as the sibling galleries, but returning why a token
  // is hidden (null = shown) so the review panel can say so.
  function hiddenReason(token, rules) {
    const meta = token.teia_meta || {};
    const hazards = (meta.accessibility && meta.accessibility.hazards) || [];
    const id = Number(token.token_id);
    if (token.editions - (token.burned_editions || 0) <= 0) return 'all editions burned';
    if (rules.wallets.has(token.artist_address)) return 'restricted or under-review wallet';
    if (rules.nsfw.has(id)) return 'nsfw (Teia list)';
    if (rules.photosensitive.has(id)) return 'photosensitive (Teia list)';
    if (meta.content_rating === 'mature') return 'mature (artist rating)';
    if (hazards.includes('flashing')) return 'flashing (artist hazard)';
    return null;
  }

  function tile(token) {
    const li = document.createElement('li');
    const link = document.createElement('a');
    link.className = 'works-tile';
    link.href = `https://teia.art/objkt/${token.token_id}`;
    link.target = '_blank';
    link.rel = 'noopener';
    link.setAttribute('aria-label', `${title(token)} by ${artistName(token)} (on Teia, opens in a new tab)`);

    const thumb = document.createElement('span');
    thumb.className = 'works-thumb';
    const img = document.createElement('img');
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    // Every source failed: leave the speckled empty square, the caption
    // still says what the work is.
    loadImage(img, thumbSources(token), () => {
      img.remove();
      thumb.classList.add('is-missing');
    });
    thumb.append(img);

    const cap = document.createElement('span');
    cap.className = 'works-cap';
    const name = document.createElement('span');
    name.className = 'works-name';
    name.textContent = title(token);
    const artist = document.createElement('span');
    artist.className = 'works-artist';
    artist.textContent = artistName(token);
    cap.append(name, artist);

    link.append(thumb, cap);
    li.append(link);
    return li;
  }

  // Nine blank CAPTCHA squares for loading / empty / error. Decorative only:
  // the status line carries the message.
  function blanks(grid) {
    grid.classList.add('is-blank');
    grid.setAttribute('aria-hidden', 'true');
    grid.replaceChildren(...Array.from({ length: 9 }, () => {
      const li = document.createElement('li');
      li.className = 'works-blank';
      return li;
    }));
  }

  function plural(n, noun) {
    return `${n} ${noun}${n === 1 ? '' : 's'}`;
  }

  document.addEventListener('DOMContentLoaded', async () => {
    const box = document.getElementById('works');
    const grid = document.getElementById('works-grid');
    const status = document.getElementById('works-status');
    const more = document.getElementById('works-more');
    if (!box || !grid || !status || !more) return;

    blanks(grid);
    status.textContent = 'Loading images…';

    const review = (tokens, excluded) => {
      if (window.TeiaTags) window.TeiaTags.mountReview({ bases: BASES, tokens, excluded, label: LABEL });
    };

    if (!window.TeiaTags) {
      status.textContent = '✗ Images could not load. Refresh the page to try again.';
      box.classList.add('is-error');
      return;
    }

    let fetched;
    let rules;
    try {
      fetched = await window.TeiaTags.fetchTokens({ bases: BASES });
    } catch (err) {
      console.error('VIB3OLOGY gallery: token fetch failed', err);
      status.textContent = '✗ Images could not load. Refresh the page to try again.';
      box.classList.add('is-error');
      review([], []);
      return;
    }
    try {
      rules = await loadModeration();
    } catch (err) {
      // Fail closed: without the moderation lists nothing is shown, but the
      // review panel still lists what was fetched and why it is hidden.
      console.error('VIB3OLOGY gallery: moderation lists failed', err);
      status.textContent = '✗ Images could not load. Refresh the page to try again.';
      box.classList.add('is-error');
      review([], fetched.map((token) => ({ token, reason: 'moderation lists unavailable' })));
      return;
    }

    // A piece tagged with both spellings (or both hashtags) is one token;
    // the indexer returns it once, this guards the page against repeats anyway.
    const seen = new Set();
    const shown = [];
    const excluded = [];
    for (const token of fetched) {
      const key = `${token.fa2_address}:${token.token_id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const reason = hiddenReason(token, rules);
      if (reason) excluded.push({ token, reason });
      else shown.push(token);
    }

    if (!shown.length) {
      status.textContent = 'No images found. Nothing tagged yet: mint yours on Teia with #clubUM or #Vibeology and it lands here.';
      box.classList.add('is-empty');
      review([], excluded);
      return;
    }

    const artists = new Set(shown.map((t) => t.artist_address).filter(Boolean)).size;
    status.textContent = `✓ ${plural(shown.length, 'work')} by ${plural(artists, 'artist')}`;
    grid.classList.remove('is-blank');
    grid.removeAttribute('aria-hidden');

    let count = 0;
    const showMore = () => {
      const next = shown.slice(count, count + PAGE_SIZE);
      grid.append(...next.map(tile));
      count += next.length;
      more.hidden = count >= shown.length;
    };
    grid.replaceChildren();
    showMore();
    more.addEventListener('click', () => {
      const first = count;
      showMore();
      // Keep keyboard users where the new images start.
      const link = grid.children[first] && grid.children[first].querySelector('a');
      if (link) link.focus();
    });

    review(shown, excluded);
  });
})();
