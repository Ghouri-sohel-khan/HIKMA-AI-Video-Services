const menuButton = document.querySelector('.menu-toggle');
const nav = document.querySelector('.nav-links');
menuButton?.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  menuButton.setAttribute('aria-expanded', String(open));
});
nav?.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
  nav.classList.remove('open');
  menuButton.setAttribute('aria-expanded', 'false');
}));

const filters = [...document.querySelectorAll('.filter')];
const cards = [...document.querySelectorAll('.work-card')];

function updateGallerySlots() {
  const visibleCards = cards.filter((card) => !card.classList.contains('is-hidden'));
  const isSolo = visibleCards.length === 1;
  visibleCards.forEach((card, index) => {
    card.dataset.slot = String((index % 6) + 1);
    if (isSolo) card.dataset.solo = 'true';
    else delete card.dataset.solo;
  });
}

function applyFilter(activeButton, revealVisible = false) {
  const filter = activeButton?.dataset.filter || 'all';
  filters.forEach((item) => {
    const isActive = item === activeButton;
    item.classList.toggle('active', isActive);
    item.setAttribute('aria-pressed', String(isActive));
  });
  cards.forEach((card) => {
    const categories = (card.dataset.category || '').split(/\s+/).filter(Boolean);
    const hidden = filter !== 'all' && !categories.includes(filter);
    card.classList.toggle('is-hidden', hidden);
    if (revealVisible && !hidden) card.classList.add('in-view');
  });
  updateGallerySlots();
}

filters.forEach((button) => button.addEventListener('click', () => applyFilter(button, true)));
applyFilter(filters.find((button) => button.classList.contains('active')) || filters[0]);

function tagPosterOrientation(img) {
  if (!img.naturalWidth || !img.naturalHeight) return;
  const poster = img.closest('.poster');
  if (!poster) return;
  if (img.naturalHeight > img.naturalWidth) poster.dataset.orientation = 'portrait';
  else if (img.naturalWidth === img.naturalHeight) poster.dataset.orientation = 'square';
  else poster.dataset.orientation = 'landscape';
}

document.querySelectorAll('.poster img').forEach((img) => {
  if (img.complete) tagPosterOrientation(img);
  img.addEventListener('load', () => tagPosterOrientation(img));
});

const dialog = document.querySelector('.preview-dialog');
const dialogImage = dialog.querySelector('.dialog-image');
const dialogVideo = dialog.querySelector('.dialog-video');
const dialogTitle = dialog.querySelector('#dialog-title');
const dialogWhatsapp = dialog.querySelector('.dialog-whatsapp');
const dialogLoading = dialog.querySelector('.dialog-loading');
const dialogError = dialog.querySelector('.dialog-error');
const dialogRetry = dialog.querySelector('.dialog-retry');
const WA_BASE = 'https://wa.me/919177777312';
const DEFAULT_WA_HREF = `${WA_BASE}?text=${encodeURIComponent('Hi HIKMA AI Video Services, I want to discuss a video project.')}`;
let lastTrigger = null;
let currentVideoSrc = '';

function setLoading(active) {
  dialogLoading.hidden = !active;
}

function setError(active) {
  dialogError.hidden = !active;
  dialogImage.classList.toggle('has-error', active);
}

function updateModalWhatsapp(title, category) {
  if (!dialogWhatsapp) return;
  const msg = category
    ? `Hi, I'm interested in a video similar to "${title}" (${category}) from your portfolio.`
    : `Hi, I'm interested in a video similar to "${title}" from your portfolio.`;
  dialogWhatsapp.href = `${WA_BASE}?text=${encodeURIComponent(msg)}`;
}

function loadModalVideo(src, thumb) {
  setError(false);
  setLoading(true);
  dialogVideo.pause();
  if (thumb) dialogVideo.poster = thumb;
  else dialogVideo.removeAttribute('poster');
  currentVideoSrc = src;
  dialogVideo.src = src;
  dialogVideo.load();
  dialogVideo.play().catch(() => {});
}

document.querySelectorAll('.poster[data-video]').forEach((poster) => poster.addEventListener('click', () => {
  const title = poster.dataset.title || '';
  const category = poster.closest('.work-card')?.querySelector('.work-meta p')?.textContent?.trim() || '';
  lastTrigger = poster;
  dialogTitle.textContent = title;
  updateModalWhatsapp(title, category);
  dialog.showModal();
  dialog.scrollTop = 0;
  loadModalVideo(poster.dataset.video, poster.querySelector('img')?.getAttribute('src') || '');
}));

dialogVideo.addEventListener('loadstart', () => {
  if (dialog.open && dialogVideo.getAttribute('src')) {
    setError(false);
    setLoading(true);
  }
});
dialogVideo.addEventListener('waiting', () => {
  if (dialog.open && dialogVideo.getAttribute('src')) setLoading(true);
});
['loadeddata', 'canplay', 'playing'].forEach((evt) => {
  dialogVideo.addEventListener(evt, () => setLoading(false));
});
dialogVideo.addEventListener('error', () => {
  if (!dialog.open || !dialogVideo.getAttribute('src')) return;
  setLoading(false);
  setError(true);
});

dialogRetry.addEventListener('click', () => {
  if (!currentVideoSrc) return;
  loadModalVideo(currentVideoSrc, dialogVideo.getAttribute('poster') || '');
});

dialog.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', (event) => {
  if (event.target !== dialog) return;
  if (event.detail > 0) {
    const rect = dialog.getBoundingClientRect();
    const inside =
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom;
    if (inside) return;
  }
  dialog.close();
});
dialog.addEventListener('close', () => {
  dialogVideo.pause();
  if (dialogVideo.readyState > 0) dialogVideo.currentTime = 0;
  dialogVideo.removeAttribute('src');
  dialogVideo.removeAttribute('poster');
  dialogVideo.load();
  currentVideoSrc = '';
  if (dialogWhatsapp) dialogWhatsapp.href = DEFAULT_WA_HREF;
  setLoading(false);
  setError(false);
  if (lastTrigger && typeof lastTrigger.focus === 'function') lastTrigger.focus();
  lastTrigger = null;
});

const items = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add('in-view');
      observer.unobserve(entry.target);
    }
  }), { threshold: 0.12 });
  items.forEach((item) => observer.observe(item));
} else items.forEach((item) => item.classList.add('in-view'));

document.querySelector('#year').textContent = new Date().getFullYear();
