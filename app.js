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
const staticCards = [...workGrid.querySelectorAll('.work-card')];

staticCards.forEach((card) => {
  const rawVideo = card.querySelector('.poster[data-video]')?.dataset.video || '';
  const filePart = rawVideo.split('/').pop() || '';
  try {
    card.dataset.staticId = decodeURIComponent(filePart);
  } catch (_) {
    card.dataset.staticId = filePart;
  }
  card.dataset.staticRaw = rawVideo;
});

const SHELVES = [
  { key: 'avatar', title: 'AI Avatars', defaultSubtitle: 'AI avatar' },
  { key: 'cinematic', title: 'Cinematic', defaultSubtitle: 'Cinematic AI film' },
  { key: 'intro', title: 'Studio Intros', defaultSubtitle: 'Studio intro' },
  { key: 'animation', title: '3D & Animation', defaultSubtitle: '3D animation' },
  { key: 'marketing', title: 'Marketing & Ads', defaultSubtitle: 'Marketing' },
  { key: 'social', title: 'Social & Carousel', defaultSubtitle: 'Social · carousel' },
];

let allCards = [...staticCards];
let activeCards = [...staticCards];
let hiddenStaticSet = new Set();
let deletedStaticSet = new Set();

let activeWaDigits = '919177777312';
let waBase = `https://wa.me/${activeWaDigits}`;
let defaultWaHref = `${waBase}?text=${encodeURIComponent('Hi HIKMA AI Video Services, I want to discuss a video project.')}`;

const dialog = document.querySelector('.preview-dialog');
const dialogImage = dialog.querySelector('.dialog-image');
const dialogVideo = dialog.querySelector('.dialog-video');
const dialogTitle = dialog.querySelector('#dialog-title');
const dialogWhatsapp = dialog.querySelector('.dialog-whatsapp');
const dialogLoading = dialog.querySelector('.dialog-loading');
const dialogError = dialog.querySelector('.dialog-error');
const dialogRetry = dialog.querySelector('.dialog-retry');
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
  dialogWhatsapp.href = `${waBase}?text=${encodeURIComponent(msg)}`;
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

function attachCardListeners(card) {
  const poster = card.querySelector('.poster[data-video]');
  if (poster) {
    poster.addEventListener('click', () => {
      const title = poster.dataset.title || '';
      const category = card.querySelector('.work-meta p')?.textContent?.trim() || '';
      lastTrigger = poster;
      dialogTitle.textContent = title;
      updateModalWhatsapp(title, category);
      dialog.showModal();
      dialog.scrollTop = 0;
      loadModalVideo(poster.dataset.video, poster.querySelector('img')?.getAttribute('src') || '');
    });
  }
  const img = card.querySelector('.poster img');
  if (img) {
    if (img.complete) tagPosterOrientation(img);
    img.addEventListener('load', () => tagPosterOrientation(img));
  }
}

staticCards.forEach(attachCardListeners);

function updateShelfButtons(track, prevBtn, nextBtn) {
  const maxScroll = track.scrollWidth - track.clientWidth;
  const hasOverflow = maxScroll > 4;
  prevBtn.disabled = !hasOverflow || track.scrollLeft <= 2;
  nextBtn.disabled = !hasOverflow || track.scrollLeft >= maxScroll - 2;
}

const shelfRefs = SHELVES.map(({ key, title }) => {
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
  return { key, cards: [], shelf, countBadge, track, prevBtn, nextBtn };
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
    shelfRefs.forEach(({ cards: shelfCards, shelf, track }) => {
      shelf.hidden = shelfCards.length === 0;
      shelfCards.forEach((card) => {
        card.classList.remove('is-hidden');
        if (revealVisible) card.classList.add('in-view');
        track.appendChild(card);
      });
      track.scrollLeft = 0;
    });
    allCards.forEach((card) => {
      if (!activeCards.includes(card)) {
        card.classList.add('is-hidden');
        workGrid.appendChild(card);
      }
    });
    requestAnimationFrame(refreshAllShelfButtons);
  } else {
    shelvesContainer.hidden = true;
    workGrid.hidden = false;
    let portraitCount = 0;
    let visibleCount = 0;
    allCards.forEach((card) => {
      const isAllowed = activeCards.includes(card);
      const categories = (card.dataset.category || '').split(/\s+/).filter(Boolean);
      const hidden = !isAllowed || !categories.includes(filter);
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

function rebuildGalleryAndCounts() {
  activeCards = allCards.filter((card) => {
    const sid = card.dataset.staticId;
    const sraw = card.dataset.staticRaw;
    if (sid && (hiddenStaticSet.has(sid) || hiddenStaticSet.has(sraw) || deletedStaticSet.has(sid) || deletedStaticSet.has(sraw))) {
      return false;
    }
    return true;
  });

  const total = activeCards.length;
  const padTotal = String(total).padStart(2, '0');

  activeCards.forEach((card, idx) => {
    const num = String(idx + 1).padStart(2, '0');
    const kicker = card.querySelector('.poster-kicker');
    const workNum = card.querySelector('.work-number');
    if (kicker) kicker.textContent = `HIKMA VIDEO / ${num}`;
    if (workNum) workNum.textContent = `${num} / ${padTotal}`;
  });

  document.querySelectorAll('[data-total-count]').forEach((el) => {
    el.textContent = String(total);
  });

  filters.forEach((btn) => {
    const key = btn.dataset.filter;
    const span = btn.querySelector('span');
    if (!span) return;
    if (key === 'all') {
      span.textContent = padTotal;
    } else {
      const count = activeCards.filter((c) => (c.dataset.category || '').split(/\s+/).includes(key)).length;
      span.textContent = String(count).padStart(2, '0');
    }
  });

  shelfRefs.forEach((ref) => {
    ref.cards = activeCards.filter((card) => (card.dataset.category || '').split(/\s+/).includes(ref.key));
    ref.countBadge.textContent = String(ref.cards.length).padStart(2, '0');
  });

  const currentActive = filters.find((button) => button.classList.contains('active')) || filters[0];
  applyFilter(currentActive, true);
}

filters.forEach((button) => button.addEventListener('click', () => applyFilter(button, true)));
rebuildGalleryAndCounts();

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
  if (dialogWhatsapp) dialogWhatsapp.href = defaultWaHref;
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

function formatDisplayNumber(digits) {
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+91 ${digits.slice(2)}`;
  }
  return `+${digits}`;
}

function applyDynamicWhatsapp(rawNumber) {
  const digits = String(rawNumber || '').replace(/\D/g, '');
  if (digits.length < 10) return;

  activeWaDigits = digits;
  waBase = `https://wa.me/${digits}`;
  defaultWaHref = `${waBase}?text=${encodeURIComponent('Hi HIKMA AI Video Services, I want to discuss a video project.')}`;
  const formatted = formatDisplayNumber(digits);

  document.querySelectorAll('a[href*="wa.me/"]').forEach((link) => {
    const href = link.getAttribute('href') || '';
    const qIdx = href.indexOf('?');
    const queryPart = qIdx >= 0 ? href.slice(qIdx) : '';
    link.setAttribute('href', `${waBase}${queryPart}`);
  });

  document.querySelectorAll('a[href^="tel:"]').forEach((link) => {
    link.setAttribute('href', `tel:+${digits}`);
  });

  document.querySelectorAll('.contact-details a.whatsapp-link, [data-whatsapp-display]').forEach((el) => {
    el.textContent = `${formatted} ↗`;
  });

  if (dialog.open && lastTrigger) {
    const title = lastTrigger.dataset.title || '';
    const category = lastTrigger.closest('.work-card')?.querySelector('.work-meta p')?.textContent?.trim() || '';
    updateModalWhatsapp(title, category);
  }
}

function normalizeOrientation(raw) {
  if (raw === 'vertical' || raw === 'portrait') return 'portrait';
  if (raw === 'horizontal' || raw === 'landscape') return 'landscape';
  if (raw === 'square') return 'square';
  return 'portrait';
}

function createDynamicCardElement(video) {
  const orientation = normalizeOrientation(video.orientation);
  const categoryKey = video.category || 'avatar';
  const shelfMeta = SHELVES.find((s) => s.key === categoryKey);
  const subtitle = (video.subtitle || '').trim() || (shelfMeta ? shelfMeta.defaultSubtitle : categoryKey);
  const title = video.title || 'Untitled video';
  const duration = (video.duration || '').trim();

  const article = document.createElement('article');
  article.className = 'work-card reveal in-view';
  article.dataset.category = categoryKey;
  article.dataset.orientation = orientation;
  article.dataset.dynamicId = video.id || '';

  const btn = document.createElement('button');
  btn.className = 'poster';
  btn.dataset.orientation = orientation;
  btn.dataset.video = video.videoUrl || '';
  btn.dataset.title = title;
  if (duration) btn.dataset.duration = duration;
  btn.setAttribute('aria-label', `Play ${title}`);

  const img = document.createElement('img');
  img.src = video.posterUrl || '';
  img.alt = `Video thumbnail: ${title}`;
  img.loading = 'lazy';

  const kicker = document.createElement('span');
  kicker.className = 'poster-kicker';
  kicker.textContent = 'HIKMA VIDEO';

  const label = document.createElement('span');
  label.className = 'poster-label';
  label.textContent = 'PLAY FULL VIDEO';

  btn.append(img, kicker, label);

  if (duration) {
    const time = document.createElement('span');
    time.className = 'poster-time';
    time.textContent = duration;
    btn.appendChild(time);
  }

  const play = document.createElement('span');
  play.className = 'poster-play';
  play.setAttribute('aria-hidden', 'true');
  play.textContent = '▶';
  btn.appendChild(play);

  const meta = document.createElement('div');
  meta.className = 'work-meta';

  const textWrap = document.createElement('div');
  const h3 = document.createElement('h3');
  h3.textContent = title;
  const p = document.createElement('p');
  p.textContent = subtitle;
  textWrap.append(h3, p);

  const num = document.createElement('span');
  num.className = 'work-number';
  num.textContent = '01 / 29';

  meta.append(textWrap, num);
  article.append(btn, meta);

  attachCardListeners(article);
  return article;
}

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms)),
  ]);
}

async function syncFromFirebase() {
  try {
    const [{ firebaseConfig }, { initializeApp }, firestore] = await withTimeout(
      Promise.all([
        import('./firebase-config.js'),
        import('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js'),
        import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js'),
      ]),
      5000
    );

    const fbApp = initializeApp(firebaseConfig);
    const db = firestore.getFirestore(fbApp);

    const [siteResult, videosResult] = await withTimeout(
      Promise.allSettled([
        firestore.getDoc(firestore.doc(db, 'settings', 'site')),
        firestore.getDocs(
          firestore.query(
            firestore.collection(db, 'videos'),
            firestore.orderBy('createdAt', 'desc')
          )
        ),
      ]),
      6000
    );

    let needsRebuild = false;

    if (siteResult.status === 'fulfilled' && siteResult.value.exists()) {
      const siteData = siteResult.value.data();
      if (siteData.whatsappNumber) {
        applyDynamicWhatsapp(siteData.whatsappNumber);
      }
      if (Array.isArray(siteData.hiddenStaticVideos)) {
        hiddenStaticSet = new Set(siteData.hiddenStaticVideos.map(String));
        needsRebuild = true;
      }
      if (Array.isArray(siteData.deletedStaticVideos)) {
        deletedStaticSet = new Set(siteData.deletedStaticVideos.map(String));
        needsRebuild = true;
      }
      if (siteData.staticVideoOverrides && typeof siteData.staticVideoOverrides === 'object') {
        const overrides = siteData.staticVideoOverrides;
        staticCards.forEach((card) => {
          const ov = overrides[card.dataset.staticId] || overrides[card.dataset.staticRaw];
          if (!ov || typeof ov !== 'object') return;
          if (typeof ov.category === 'string' && ov.category.trim()) {
            card.dataset.category = ov.category.trim();
          }
          if (typeof ov.title === 'string' && ov.title.trim()) {
            const newTitle = ov.title.trim();
            const poster = card.querySelector('.poster');
            const h3 = card.querySelector('.work-meta h3');
            if (poster) {
              poster.dataset.title = newTitle;
              poster.setAttribute('aria-label', `Play ${newTitle}`);
            }
            if (h3) h3.textContent = newTitle;
          }
          if (typeof ov.subtitle === 'string') {
            const p = card.querySelector('.work-meta p');
            if (p) p.textContent = ov.subtitle;
          }
        });
        needsRebuild = true;
      }
    }

    if (videosResult.status === 'fulfilled') {
      const dynamicDocs = videosResult.value.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter((v) => v.visible !== false && v.videoUrl);

      if (dynamicDocs.length > 0) {
        const dynamicElements = dynamicDocs.map(createDynamicCardElement);
        allCards = [...dynamicElements, ...staticCards];
        needsRebuild = true;
      }
    }

    if (needsRebuild) {
      rebuildGalleryAndCounts();
    }
  } catch (_) {
    // Graceful fallback: static portfolio and default WhatsApp number stay active
  }
}

syncFromFirebase();
