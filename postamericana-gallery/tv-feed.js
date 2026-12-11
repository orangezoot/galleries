// tv-feed.js — #PostAmericana: Circus Maximus. Feeds the TV with the
// #PostAmericana mints, so the first thing a visitor sees is the work that
// has already come in. Channels run in the gallery's order: the opening
// work first, then forward in time. It takes the works gallery.js has
// already loaded and moderated, so the TV never shows a work the gallery
// would hide. Reuses gallery.js helpers (image sources, titles), so load it
// after.

(() => {
  function toChannel(token) {
    const channel = {
      sources: previewSources(token),
      alt: `${title(token)} by ${artistName(token)}`,
      title: title(token),
      artist: artistName(token),
      href: `https://teia.art/objkt/${token.token_id}`,
      number: String(token.token_id), // shown as the channel number
    };
    if (isVideo(token)) channel.videos = ipfsSources(token.artifact_uri);
    return channel;
  }

  // gallery.js announces its works once they are loaded, moderated and put
  // in order.
  document.addEventListener('gallery:tokens', (e) => {
    const tvs = document.querySelectorAll('[data-tv]');
    // With nothing to show, the TV keeps its colour channels.
    if (!tvs.length || !e.detail.length) return;
    const channels = e.detail.map(toChannel);
    tvs.forEach((tv) => tv.dispatchEvent(new CustomEvent('tv:channels', { detail: channels })));
  });
})();
