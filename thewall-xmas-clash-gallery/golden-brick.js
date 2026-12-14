// golden-brick.js: the Golden Brick clip. It loops muted; with reduced
// motion it holds on its last frame (the crowned brick) instead.

(() => {
  const video = document.querySelector('.golden-video');
  if (!video) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  const sync = () => {
    if (reduced.matches) {
      video.pause();
      const toEnd = () => { video.currentTime = Math.max(0, video.duration - 0.05); };
      video.readyState >= 1 ? toEnd() : video.addEventListener('loadedmetadata', toEnd, { once: true });
    } else {
      video.play().catch(() => {});
    }
  };
  sync();
  reduced.addEventListener('change', sync);
})();
