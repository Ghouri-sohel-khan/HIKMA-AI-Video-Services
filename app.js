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
const shelvesContainer = document.querySelector('.work-shelves');
const workGrid = document.querySelector('.work-grid');
const cards = [...workGrid.querySelectorAll('.work-card')];

const SHELVES = [
  { key: 'avatar', title: 'AI Avatars' },
  { key: 'cinematic', title: 'Cinematic' },
  { key: 'intro', title: 'Studio Intros' },
  { key: 'animation', title: '3D & Animation' },
  { key: 'marketing', title: 'Marketing & Ads' },
  { key: 'social', title: 'Social & Carousel' },
];

function updateShelfButtons(track, prevBtn, nextBtn) {
  const maxScroll = track.scrollWidth - track.clientWidth;
  const hasOverflow = maxScroll > 4;
  prevBtn.disabled = !hasOverflow || track.scrollLeft <= 2;
  nextBtn.disabled = !hasOverflow || track.scrollLeft >= maxScroll - 2;
}

const shelfRefs = SHELVES.map(({ key, title }) => {
  const matching = cards.filter((card) => (card.dataset.category || '').split(/\s+/).includes(key));
  const shelf = document.createElement('section');
  shelf.className = 'shelf';
  shelf.dataset.shelf = key;

  const head = document.createElement('div');
  head.className = 'shelf-head';

  const titleWrap = document.createElement('div');
  titleWrap.className = 'shelf-title-wrap';
  const heading = document.createElement('h3');
  heading.className = 'shelf-title';
  heading.textContent = title;
  const countBadge = document.createElement('span');
  countBadge.className = 'shelf-count';
  countBadge.textContent = String(matching.length).padStart(2, '0');
  titleWrap.append(heading, countBadge);

  const controls = document.createElement('div');
  controls.className = 'shelf-controls';
  const prevBtn = document.createElement('button');
  prevBtn.className = 'shelf-btn shelf-prev';
  prevBtn.type = 'button';
  prevBtn.setAttribute('aria-label', `Scroll ${title} left`);
  prevBtn.textContent = '←';
  const nextBtn = document.createElement('button');
  nextBtn.className = 'shelf-btn shelf-next';
  nextBtn.type = 'button';
  nextBtn.setAttribute('aria-label', `Scroll ${title} right`);
  nextBtn.textContent = '→';
  controls.append(prevBtn, nextBtn);

  head.append(titleWrap, controls);

  const track = document.createElement('div');
  track.className = 'shelf-track';
  track.tabIndex = 0;
  track.setAttribute('role', 'region');
  track.setAttribute('aria-label', `${title} videos`);

  const stepScroll = (dir) => {
    const distance = Math.max(260, Math.round(track.clientWidth * 0.78));
    track.scrollBy({ left: dir * distance, behavior: 'smooth' });
  };
  prevBtn.addEventListener('click', () => stepScroll(-1));
  nextBtn.addEventListener('click', () => stepScroll(1));
  track.addEventListener('scroll', () => updateShelfButtons(track, prevBtn, nextBtn), { passive: true });

  shelf.append(head, track);
  shelvesContainer.appendChild(shelf);
  return { key, cards: matching, shelf, track, prevBtn, nextBtn };
});

function refreshAllShelfButtons() {
  shelfRefs.forEach(({ track, prevBtn, nextBtn }) => updateShelfButtons(track, prevBtn, nextBtn));
}

window.addEventListener('resize', refreshAllShelfButtons);

function applyFilter(activeButton, revealVisible = false) {
  const filter = activeButton?.dataset.filter || 'all';
  filters.forEach((item) => {
    const isActive = item === activeButton;
    item.classList.toggle('active', isActive);
    item.setAttribute('aria-pressed', String(isActive));
  });

  if (filter === 'all') {
    workGrid.hidden = true;
    delete workGrid.dataset.density;
    shelvesContainer.hidden = false;
    shelfRefs.forEach(({ cards: shelfCards, track }) => {
      shelfCards.forEach((card) => {
        card.classList.remove('is-hidden');
        if (revealVisible) card.classList.add('in-view');
        track.appendChild(card);
      });
      track.scrollLeft = 0;
    });
    requestAnimationFrame(refreshAllShelfButtons);
  } else {
    shelvesContainer.hidden = true;
    workGrid.hidden = false;
    let portraitCount = 0;
    let visibleCount = 0;
    cards.forEach((card) => {
      const categories = (card.dataset.category || '').split(/\s+/).filter(Boolean);
      const hidden = !categories.includes(filter);
      card.classList.toggle('is-hidden', hidden);
      if (!hidden) {
        visibleCount += 1;
        if (card.dataset.orientation === 'portrait') portraitCount += 1;
        if (revealVisible) card.classList.add('in-view');
      }
      workGrid.appendChild(card);
    });
    workGrid.dataset.density = portraitCount > visibleCount / 2 ? 'portrait' : 'landscape';
  }
}

filters.forEach((button) => button.addEventListener('click', () => applyFilter(button, true)));
applyFilter(filters.find((button) => button.classList.contains('active')) || filters[0]);

function tagPosterOrientation(img) {
  if (!img.naturalWidth || !img.naturalHeight) return;
  const poster = img.closest('.poster');
  const card = img.closest('.work-card');
  if (!poster) return;
  let orientation = 'landscape';
  if (img.naturalHeight > img.naturalWidth) orientation = 'portrait';
  else if (img.naturalWidth === img.naturalHeight) orientation = 'square';
  poster.dataset.orientation = orientation;
  if (card) card.dataset.orientation = orientation;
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
