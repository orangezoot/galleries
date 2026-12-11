// videos.js — keeps the Google Drive players in the Watch section the right
// shape at small sizes.
//
// Drive's embedded player has a minimum size (about 320px wide, 300px tall).
// In a smaller iframe it does not shrink: a portrait video gets a black bar
// down the left, a landscape one is cropped. So each iframe is laid out at
// no less than data-min-width and scaled down to fit its frame.

(function () {
  'use strict';

  function fit(frame) {
    const iframe = frame.querySelector('iframe');
    const width = frame.clientWidth;
    const height = frame.clientHeight;
    if (!iframe || !width) return;
    const scale = Math.min(1, width / Number(frame.dataset.minWidth));
    iframe.style.width = `${width / scale}px`;
    iframe.style.height = `${height / scale}px`;
    iframe.style.transform = scale < 1 ? `scale(${scale})` : '';
  }

  const frames = document.querySelectorAll('.video-frame[data-min-width]');
  if (!frames.length || !('ResizeObserver' in window)) return;
  const observer = new ResizeObserver((entries) => {
    for (const entry of entries) fit(entry.target);
  });
  for (const frame of frames) {
    fit(frame);
    observer.observe(frame);
  }
})();
