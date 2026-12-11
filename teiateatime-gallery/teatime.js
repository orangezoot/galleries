// teatime.js — Teia Teatime: starry sky, falling petals, and the
// #TeiaTeatime26 works from Teia. ?seed=123 pins the sky and petals.

(() => {
  const TEZTOK = 'https://teztok.teia.rocks/v1/graphql';
  const IMGPROXY = 'https://imgproxy.teia.rocks';
  const OBJKT_CDN = 'https://assets.objkt.media/file/assets-003';
  const IPFS = 'https://cache.teia.rocks/ipfs/';
  const LISTS = 'https://lists.teia.art';
  const FA2 = 'KT1RJ6PbjHpwc3M5rw5s2Nbmefwbuwbdxton';
  // The event hashtag, written without the #. On chain "#teiateatime26" and
  // "teiateatime26" are two different tags, and artists used both, so we ask
  // for every spelling. Teia's own tag page (teia.art/tags/%23teiateatime26)
  // only lists the # spelling, so this gallery can show more than it does.
  const BASES = ['TeiaTeatime26'];
  const TAGS = TeiaTags.variants(BASES);
  // Only works minted for this year's teatime.
  const SINCE = '2026-11-01T00:00:00Z';
  const PETALS = ['#f4a3c0', '#e4577e', '#ffffff', '#f7c6d3', '#c76bd6', '#ff8fa3', '#fbe3ea'];

  const param = new URLSearchParams(window.location.search).get('seed');
  const seed = param ? Number(param) || 1 : Math.floor(Math.random() * 1e9);

  function rng(s) {
    let t = s >>> 0;
    return () => {
      t += 0x6d2b79f5;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  // A field of stars, a few of them twinkling. CSS does the twinkle, so
  // there's no script running once it's drawn.
  function sky(host, r) {
    const n = 140;
    const frag = document.createDocumentFragment();
    for (let i = 0; i < n; i += 1) {
      const star = document.createElement('span');
      const size = r() < 0.9 ? 1 + r() * 1.5 : 2.5 + r() * 1.5;
      star.className = 'star';
      star.style.cssText = `left:${(r() * 100).toFixed(2)}%;top:${(r() * 100).toFixed(2)}%;width:${size}px;height:${size}px;`
        + `--o:${(0.35 + r() * 0.6).toFixed(2)};--t:${(3 + r() * 5).toFixed(1)}s;--d:${(-r() * 8).toFixed(1)}s;`;
      if (r() < 0.7) star.style.animation = 'none';
      frag.append(star);
    }
    host.append(frag);
  }

  // Petals drifting down through the hero, as if the bouquet in the cup
  // is shedding. Each one a different size, colour, speed and sway.
  function petals(host, r) {
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 18; i += 1) {
      const p = document.createElement('span');
      const size = 10 + r() * 16;
      p.className = 'petal';
      p.style.cssText = `left:${(r() * 100).toFixed(1)}%;width:${size.toFixed(0)}px;height:${(size * 0.7).toFixed(0)}px;`
        + `background:${PETALS[Math.floor(r() * PETALS.length)]};`
        + `--t:${(10 + r() * 12).toFixed(1)}s;--d:${(-r() * 22).toFixed(1)}s;`
        + `--drift:${((r() - 0.5) * 220).toFixed(0)}px;--spin:${((r() < 0.5 ? -1 : 1) * (280 + r() * 500)).toFixed(0)}deg;`;
      frag.append(p);
    }
    host.append(frag);
  }

  const QUERY = `
    query Teatime($tags: [String!]!, $since: timestamptz!) {
      tokens(
        where: {
          fa2_address: { _eq: "${FA2}" }
          tags: { tag: { _in: $tags } }
          minted_at: { _gte: $since }
          editions: { _neq: 0 }
          metadata_status: { _eq: "processed" }
        }
        order_by: { minted_at: desc_nulls_last }
        limit: 500
      ) {
        fa2_address
        token_id
        name
        editions
        burned_editions
        artist_address
        artist_profile { name }
        display_uri
        minted_at
        tags { tag }
        teia_meta { preview_uri content_rating accessibility }
      }
    }`;

  async function list(name) {
    const res = await fetch(`${LISTS}/${name}.json`);
    if (!res.ok) throw new Error(`${name} list returned ${res.status}`);
    return res.json();
  }

  // Kept off the page: restricted or under-review wallets, works flagged
  // NSFW or photosensitive, mature content and flashing hazards. Returns
  // both what we show and what we held back (with why) for ?review.
  async function works() {
    const [res, restricted, review, nsfw, photo] = await Promise.all([
      fetch(TEZTOK, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: QUERY, variables: { tags: TAGS, since: SINCE } }),
      }).then((r) => r.json()),
      list('restricted'), list('under_review'), list('nsfw'), list('photosensitive'),
    ]);
    if (res.errors) throw new Error(res.errors[0].message);
    const restrictedSet = new Set(restricted);
    const reviewSet = new Set(review);
    const nsfwSet = new Set(nsfw);
    const photoSet = new Set(photo);
    // Same checks as before, in the same order; the first one that fails
    // names the reason. null means the work is shown.
    const why = (t) => {
      const meta = t.teia_meta || {};
      const hazards = (meta.accessibility && meta.accessibility.hazards) || [];
      if (!(t.editions - (t.burned_editions || 0) > 0)) return 'burned';
      if (restrictedSet.has(t.artist_address)) return 'restricted wallet';
      if (reviewSet.has(t.artist_address)) return 'wallet under review';
      if (nsfwSet.has(Number(t.token_id))) return 'nsfw list';
      if (photoSet.has(Number(t.token_id))) return 'photosensitive list';
      if (meta.content_rating === 'mature') return 'mature';
      if (hazards.includes('flashing')) return 'flashing';
      return null;
    };
    const shown = [];
    const excluded = [];
    for (const t of res.data.tokens) {
      const reason = why(t);
      if (reason) excluded.push({ token: t, reason });
      else shown.push(t);
    }
    return { shown, excluded };
  }

  function artist(t) {
    const name = t.artist_profile && t.artist_profile.name;
    if (name) return name;
    const a = t.artist_address || '';
    return a ? `${a.slice(0, 5)}…${a.slice(-5)}` : 'Unknown artist';
  }

  function card(t) {
    const li = document.createElement('li');
    li.className = 'work';
    const a = document.createElement('a');
    a.href = `https://teia.art/objkt/${t.token_id}`;
    a.target = '_blank';
    a.rel = 'noopener';
    const img = document.createElement('img');
    img.alt = '';
    img.loading = 'lazy';
    const preview = t.teia_meta && t.teia_meta.preview_uri;
    const sources = [
      ...(preview ? [IMGPROXY + preview] : []),
      `${OBJKT_CDN}/${t.fa2_address}/${t.token_id}/thumb400`,
      ...(t.display_uri ? [IPFS + t.display_uri.replace('ipfs://', '')] : []),
    ];
    let i = 0;
    img.onerror = () => {
      i += 1;
      if (i < sources.length) img.src = sources[i];
      else img.removeAttribute('src');
    };
    img.src = sources[0] || '';
    const caption = document.createElement('span');
    caption.className = 'work-caption';
    const title = document.createElement('span');
    title.className = 'work-title';
    title.textContent = t.name || 'Untitled';
    const by = document.createElement('span');
    by.className = 'work-artist';
    by.textContent = artist(t);
    caption.append(title, by);
    const label = document.createElement('span');
    label.className = 'visually-hidden';
    label.textContent = ' (on Teia, opens in a new tab)';
    a.append(img, caption, label);
    li.append(a);
    return li;
  }

  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

  document.addEventListener('DOMContentLoaded', async () => {
    const r = rng(seed);
    sky(document.querySelector('.sky'), r);
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      petals(document.querySelector('.petals'), r);
    }

    // Clips play only while on screen (muted, looping), so a page full of
    // video doesn't run the fans. With reduced motion they wait for a click.
    const clips = document.querySelectorAll('video[data-autoplay]');
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      clips.forEach((v) => { v.controls = true; });
    } else if ('IntersectionObserver' in window) {
      const watch = new IntersectionObserver((entries) => {
        entries.forEach(({ target, isIntersecting }) => {
          if (isIntersecting) target.play().catch(() => { target.controls = true; });
          else target.pause();
        });
      }, { threshold: 0.35 });
      clips.forEach((v) => watch.observe(v));
    }

    const info = document.getElementById('info-bar');
    const gallery = document.getElementById('gallery');
    try {
      const { shown: tokens, excluded } = await works();
      const artists = new Set(tokens.map((t) => t.artist_address)).size;
      info.textContent = tokens.length ? `${plural(tokens.length, 'work')} by ${plural(artists, 'artist')}` : '';
      document.getElementById('empty').hidden = tokens.length > 0;
      gallery.replaceChildren(...tokens.map(card));
      // Owner's check of # vs no-# tagging; does nothing without ?review.
      TeiaTags.mountReview({ bases: BASES, tokens, excluded, label: 'Teia Teatime' });
    } catch (err) {
      console.error(err);
      info.textContent = 'Works could not load. Refresh the page to try again.';
    }
  });
})();
