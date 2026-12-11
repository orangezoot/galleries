// photos.js — event photo carousel with a full-screen lightbox.
//
// To add pictures: make three WebP copies in assets/photos/,
// NAME-1920.webp, NAME-1024.webp and NAME-400.webp (longest side in pixels;
// the 400 one is the thumbnail in the strip under the carousel), and add NAME
// to PHOTOS in the order they should hang. Each entry is a name, or
// { name, alt } to describe the picture for screen readers.
//
// Loaded before paint.js so the section's height is settled before the page
// garden is laid out. While PHOTOS is empty the section stays hidden.

(function () {
  'use strict';

  const DIR = 'assets/photos/';
  const DEFAULT_ALT = 'Sip & Paint at Cafe One, Bodija';

  const PHOTOS = [
    '_DSC6370-2', '_DSC6383', '_DSC6386', '_DSC6388-2', '_DSC6390',
    '_DSC6400', '_DSC6410', '_DSC6435-2',
    '_DSC6443-2', '_DSC6455-2', '_DSC6531-2', '_DSC6542-2', '_DSC6543-2',
    '_DSC6545-2', '_DSC6550-2', '_DSC6555-2', '_DSC6566', '_DSC6568',
    '_DSC6596', '_DSC6600', '_DSC6731', '_DSC6736', '_DSC6753',
    '_DSC6776', '_DSC6781', '_DSC6787', '_DSC6801', '_DSC6802',
    '_DSC6803', '_DSC6820', '_DSC6821', '_DSC6829', '_DSC6848',
    '_DSC6855',
  ].map((entry) => (typeof entry === 'string' ? { name: entry } : entry));

  const section = document.getElementById('photos');
  if (!section || !PHOTOS.length) return;

  const total = PHOTOS.length;
  const large = (photo) => `${DIR}${photo.name}-1920.webp`;
  const small = (photo) => `${DIR}${photo.name}-1024.webp`;
  const thumb = (photo) => `${DIR}${photo.name}-400.webp`;
  const altOf = (photo, index) => photo.alt || `${DEFAULT_ALT}, photo ${index + 1} of ${total}`;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // --- Carousel ---------------------------------------------------------
  const track = section.querySelector('.carousel-track');
  const prev = section.querySelector('.carousel-prev');
  const next = section.querySelector('.carousel-next');
  const count = section.querySelector('.carousel-count');
  let slide = 0;

  PHOTOS.forEach((photo, index) => {
    const item = document.createElement('li');
    item.className = 'carousel-slide';
    item.setAttribute('aria-roledescription', 'slide');
    item.setAttribute('aria-label', `${index + 1} of ${total}`);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'carousel-open';
    button.setAttribute('aria-label', `View photo ${index + 1} of ${total} full screen`);
    const img = document.createElement('img');
    img.src = large(photo);
    img.srcset = `${small(photo)} 1024w, ${large(photo)} 1920w`;
    img.sizes = '(max-width: 1240px) 100vw, 1100px';
    img.alt = altOf(photo, index);
    img.decoding = 'async';
    // The first slide is on screen at load; the rest wait until near view.
    if (index > 0) img.loading = 'lazy';
    button.append(img);
    button.addEventListener('click', () => openLightbox(index));
    item.append(button);
    track.append(item);
  });

  // --- Thumbnail strip --------------------------------------------------
  // Shows a few photos at a time and follows the carousel. Only the current
  // thumbnail is in the tab order; the arrow keys move between them.
  const strip = section.querySelector('.carousel-thumbs');
  const thumbs = PHOTOS.map((photo, index) => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'carousel-thumb';
    button.tabIndex = -1;
    button.setAttribute('aria-label', `Show photo ${index + 1} of ${total}`);
    const img = document.createElement('img');
    img.src = thumb(photo);
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    button.append(img);
    button.addEventListener('click', () => goTo(index));
    item.append(button);
    strip.append(item);
    return button;
  });

  strip.addEventListener('keydown', (event) => {
    const keys = { ArrowLeft: slide - 1, ArrowRight: slide + 1, Home: 0, End: total - 1 };
    if (!(event.key in keys)) return;
    event.preventDefault();
    const target = Math.max(0, Math.min(total - 1, keys[event.key]));
    goTo(target);
    thumbs[target].focus({ preventScroll: true });
  });

  let marked = -1;
  function markThumb() {
    if (marked === slide) return;
    if (marked >= 0) {
      thumbs[marked].removeAttribute('aria-current');
      thumbs[marked].tabIndex = -1;
    }
    marked = slide;
    const active = thumbs[slide];
    active.setAttribute('aria-current', 'true');
    active.tabIndex = 0;
    // Centre the current thumbnail in the strip (the strip only, never the page).
    const item = active.parentElement;
    strip.scrollTo({
      left: item.offsetLeft - (strip.clientWidth - item.offsetWidth) / 2,
      behavior: reducedMotion.matches ? 'auto' : 'smooth',
    });
  }

  function goTo(index) {
    const target = Math.max(0, Math.min(total - 1, index));
    track.scrollTo({
      left: target * track.clientWidth,
      behavior: reducedMotion.matches ? 'auto' : 'smooth',
    });
  }

  function update() {
    const width = track.clientWidth;
    if (!width) return;
    slide = Math.round(track.scrollLeft / width);
    count.textContent = `${slide + 1} / ${total}`;
    prev.disabled = slide === 0;
    next.disabled = slide === total - 1;
    markThumb();
  }

  prev.addEventListener('click', () => goTo(slide - 1));
  next.addEventListener('click', () => goTo(slide + 1));
  track.addEventListener('keydown', (event) => {
    if (event.target !== track) return;
    if (event.key === 'ArrowLeft') { event.preventDefault(); goTo(slide - 1); }
    if (event.key === 'ArrowRight') { event.preventDefault(); goTo(slide + 1); }
    if (event.key === 'Home') { event.preventDefault(); goTo(0); }
    if (event.key === 'End') { event.preventDefault(); goTo(total - 1); }
  });

  let frame = 0;
  track.addEventListener('scroll', () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(update);
  }, { passive: true });
  // Keep the current slide in place when the width changes.
  if ('ResizeObserver' in window) {
    new ResizeObserver(() => {
      track.scrollLeft = slide * track.clientWidth;
      update();
    }).observe(track);
  }

  // --- Lightbox ---------------------------------------------------------
  const box = section.querySelector('.lightbox');
  const big = box.querySelector('.lightbox-img');
  const counter = box.querySelector('.lightbox-count');
  let current = 0;

  function show(index) {
    current = (index + total) % total;
    big.src = large(PHOTOS[current]);
    big.alt = altOf(PHOTOS[current], current);
    counter.textContent = `${current + 1} / ${total}`;
  }

  function openLightbox(index) {
    show(index);
    box.showModal();
  }

  // On close, leave the carousel on the photo last seen full screen.
  box.addEventListener('close', () => {
    if (current !== slide) {
      track.scrollLeft = current * track.clientWidth;
      update();
    }
  });

  box.querySelector('.lightbox-prev').addEventListener('click', () => show(current - 1));
  box.querySelector('.lightbox-next').addEventListener('click', () => show(current + 1));
  box.querySelector('.lightbox-close').addEventListener('click', () => box.close());
  // A click on the backdrop (the dialog itself, not its contents) closes.
  box.addEventListener('click', (event) => {
    if (event.target === box) box.close();
  });
  box.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') show(current - 1);
    if (event.key === 'ArrowRight') show(current + 1);
  });

  if (total < 2) {
    for (const el of [prev, next, count, strip, box.querySelector('.lightbox-prev'),
      box.querySelector('.lightbox-next'), counter]) el.hidden = true;
  }

  section.hidden = false;
  for (const link of document.querySelectorAll('[data-photos-link]')) link.hidden = false;
  update();
})();
