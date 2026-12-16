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
const dialogVideo = dialog.querySelector('.dialog-video');
const dialogTitle = dialog.querySelector('#dialog-title');
document.querySelectorAll('.poster[data-video]').forEach((poster) => poster.addEventListener('click', () => {
  const thumb = poster.querySelector('img')?.getAttribute('src') || '';
  dialogVideo.pause();
  if (thumb) dialogVideo.poster = thumb;
  else dialogVideo.removeAttribute('poster');
  dialogVideo.src = poster.dataset.video;
  dialogTitle.textContent = poster.dataset.title;
  dialogVideo.load();
  dialog.showModal();
  dialog.scrollTop = 0;
  dialogVideo.play().catch(() => {});
}));
dialog.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', (event) => {
  if (event.target === dialog) dialog.close();
});
dialog.addEventListener('close', () => {
  dialogVideo.pause();
  dialogVideo.removeAttribute('src');
  dialogVideo.removeAttribute('poster');
  dialogVideo.load();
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
