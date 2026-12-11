// gallery.js

const gallery = document.getElementById('gallery');
const lightbox = document.getElementById('lightbox');
const lightboxLink = document.getElementById('lightboxLink');
const caption = document.getElementById('caption');
const closeBtn = document.getElementById('closeBtn');
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');

let works = [];
let displayedWorks = []; // visible subset (valid then invalid)
let currentIndex = 0;

// Detect which gallery page we're on
let sectionFilter = null;
let selectionFilter = null; // new: distinguishes selected vs accepted

//if (window.location.pathname.includes('gallery1')) {
//  sectionFilter = 'curated';
//} else if (window.location.pathname.includes('gallery2')) {
//  sectionFilter = 'opencall';
//}
const path = window.location.pathname.toLowerCase();

if (path.includes('index.html') || path.endsWith('/') || path.includes('gallery1')) {
  sectionFilter = 'curated';
} else if (path.includes('gallery2')) {
  sectionFilter = 'opencall';
  selectionFilter = 'yes'; // selected only
} else if (path.includes('gallery3')) {
  sectionFilter = 'opencall';
  selectionFilter = 'no'; // accepted only
}

// Info bar (non-fixed, will be inserted before #gallery)
const infoBar = document.createElement('div');
infoBar.id = 'infoBar';
infoBar.style.width = '100%';
infoBar.style.background = '#999';
infoBar.style.color = '#fff';
infoBar.style.padding = '2px';
infoBar.style.zIndex = '9999';
infoBar.style.textAlign = 'center';
infoBar.style.fontFamily = 'Open Sans, sans-serif';
infoBar.style.fontSize = '14px';
infoBar.textContent = 'Loading works.json...';

let infoText = '';
if (sectionFilter === 'curated') infoText = 'Curated works';
else if (sectionFilter === 'opencall' && selectionFilter === 'yes') infoText = 'Open Call — Selected works';
else if (sectionFilter === 'opencall' && selectionFilter === 'no') infoText = 'Salon';
else infoText = 'All works';

const galleryEl = document.getElementById('gallery');
if (galleryEl && galleryEl.parentNode) {
  galleryEl.parentNode.insertBefore(infoBar, galleryEl);
} else {
  document.body.appendChild(infoBar);
}

async function fetchWorks() {
  try {
    const headResp = await fetch('works.json', { method: 'HEAD' });
    const lastModified = headResp.headers.get('Last-Modified') || Date.now();
    const resp = await fetch(`works.json?v=${encodeURIComponent(lastModified)}`);
    works = await resp.json();
    buildGallery();
  } catch (err) {
    console.error(err);
    infoBar.textContent = `⚠️ Error loading works.json: ${err}`;
  }
}

function buildGallery() {
  gallery.innerHTML = '';
  displayedWorks = [];

  // --- Filter works by section ---
  let filtered = works.filter(work => {
    if (!sectionFilter) return true;
    return String(work.section || '').toLowerCase() === sectionFilter;
  });

  // --- Further filter opencall by selected field ---
  if (sectionFilter === 'opencall' && selectionFilter) {
    filtered = filtered.filter(work => {
      const sel = String(work.selected || '').toLowerCase();
      return sel === selectionFilter;
    });
  }

    // --- Exclude invalid works (valid = 'no') ---
  filtered = filtered.filter(work => {
    return String(work.valid || '').toLowerCase() !== 'no';
  });

  // --- Randomize order on each load ---
  filtered.sort(() => Math.random() - 0.5);

  displayedWorks = filtered;

  // --- Info bar with count ---
  const countText = ` (${filtered.length} works)`;
  infoBar.innerHTML = infoText + countText;

  // --- Build gallery ---
  displayedWorks.forEach((work, idx) => {
    const wrapper = document.createElement('div');
    wrapper.className = 'gallery-item';
    wrapper.dataset.index = idx;

    // media
    let media;
    if (String(work.type).startsWith("video")) {
      media = document.createElement('video');
      media.src = work.thumb;
      media.muted = true;
      media.autoplay = true;
      media.loop = true;
      media.playsInline = true;
    } else if (String(work.type).startsWith("model")) {
      media = document.createElement('model-viewer');
      media.src = work.full;
      media.alt = work.title || `3D Model ${idx + 1}`;
      media.cameraControls = true;
      media.autoRotate = true;
      media.disableZoom = false;
      media.style.width = "100%";
      media.style.height = "100%";
    } else {
      media = document.createElement('img');
      media.src = work.thumb;
      media.alt = work.title || `Artwork ${idx + 1}`;
    }

    const overlay = document.createElement('div');
    overlay.className = 'overlay';
    overlay.innerHTML = `<strong>${work.title || 'Untitled'}</strong><br>${work.artist || ''}`;

    wrapper.appendChild(media);
    wrapper.appendChild(overlay);

    if (String(work.photosensitive || '').toLowerCase() === 'yes') {
      wrapper.classList.add('photosensitive');
    }

    wrapper.addEventListener('click', () => showItem(idx));
    gallery.appendChild(wrapper);
  });

  console.log(`Gallery built: ${displayedWorks.length} items`);
}

// showItem expects an index into displayedWorks
function showItem(index) {
  if (!Array.isArray(displayedWorks) || displayedWorks.length === 0) return;
  const work = displayedWorks[index];
  if (!work) return;

  // clear existing lightbox content and set link
  lightboxLink.href = work.link || '#';
  lightboxLink.innerHTML = '';

  if (String(work.type).startsWith("video")) {
    const vid = document.createElement('video');
    vid.src = work.full;
    vid.controls = true;
    vid.autoplay = true;
    vid.playsInline = true;
    lightboxLink.appendChild(vid);
  } else if (String(work.type).startsWith("model")) {
    const viewer = document.createElement('model-viewer');
    viewer.src = work.full;
    viewer.alt = work.title || '3D Model';
    viewer.cameraControls = true;
    viewer.autoRotate = true;
    viewer.style.width = "80vw";
    viewer.style.height = "80vh";
    lightboxLink.appendChild(viewer);
  } else {
    const img = document.createElement('img');
    img.src = work.full;
    lightboxLink.appendChild(img);
  }

  caption.innerHTML = `<strong>${work.title || 'Untitled'}</strong> ${work.artist || ''}`;
  lightbox.classList.add('active');
  currentIndex = index;
}

// navigation uses displayedWorks length
prevBtn.addEventListener('click', e => {
  e.stopPropagation();
  if (!displayedWorks.length) return;
  const nextIndex = (currentIndex - 1 + displayedWorks.length) % displayedWorks.length;
  showItem(nextIndex);
});
nextBtn.addEventListener('click', e => {
  e.stopPropagation();
  if (!displayedWorks.length) return;
  const nextIndex = (currentIndex + 1) % displayedWorks.length;
  showItem(nextIndex);
});

closeBtn.addEventListener('click', () => lightbox.classList.remove('active'));
lightbox.addEventListener('click', e => { if (e.target === lightbox) lightbox.classList.remove('active'); });
document.addEventListener('keydown', e => {
  if (!lightbox.classList.contains('active')) return;
  if (e.key === 'ArrowLeft') prevBtn.click();
  if (e.key === 'ArrowRight') nextBtn.click();
  if (e.key === 'Escape') closeBtn.click();
});

fetchWorks();
