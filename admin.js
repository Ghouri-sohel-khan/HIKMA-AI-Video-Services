import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import {
  CATEGORIES,
  CLOUDINARY_CLOUD_NAME,
  CLOUDINARY_UPLOAD_PRESET,
  DEFAULT_WHATSAPP_NUMBER,
  STATIC_VIDEOS,
  firebaseConfig,
} from './firebase-config.js';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const authView = document.getElementById('auth-view');
const dashboardView = document.getElementById('dashboard-view');
const userEmailEl = document.getElementById('user-email');
const logoutBtn = document.getElementById('logout-btn');
const loginForm = document.getElementById('login-form');
const loginEmail = document.getElementById('login-email');
const loginPassword = document.getElementById('login-password');
const loginError = document.getElementById('login-error');
const loginSubmit = document.getElementById('login-submit');

const tabButtons = [...document.querySelectorAll('.tab[role="tab"]')];
const tabPanels = [...document.querySelectorAll('.tab-panel[role="tabpanel"]')];

const uploadForm = document.getElementById('upload-form');
const upTitle = document.getElementById('up-title');
const upCategory = document.getElementById('up-category');
const upSubtitle = document.getElementById('up-subtitle');
const upDuration = document.getElementById('up-duration');
const upOrientation = document.getElementById('up-orientation');
const upVideo = document.getElementById('up-video');
const upPoster = document.getElementById('up-poster');
const uploadProgressWrap = document.getElementById('upload-progress-wrap');
const uploadStatusText = document.getElementById('upload-status-text');
const uploadPercent = document.getElementById('upload-percent');
const uploadProgressbar = document.getElementById('upload-progressbar');
const uploadProgressFill = document.getElementById('upload-progress-fill');
const uploadError = document.getElementById('upload-error');
const uploadSubmit = document.getElementById('upload-submit');

const dynamicList = document.getElementById('dynamic-list');
const dynamicCountPill = document.getElementById('dynamic-count-pill');
const staticList = document.getElementById('static-list');
const staticSearch = document.getElementById('static-search');
const deletedCountEl = document.getElementById('deleted-count');
const deletedStaticList = document.getElementById('deleted-static-list');

const settingsForm = document.getElementById('settings-form');
const settingWa = document.getElementById('setting-wa');
const waPreviewText = document.getElementById('wa-preview-text');
const settingsError = document.getElementById('settings-error');
const settingsSubmit = document.getElementById('settings-submit');

const statDynamic = document.getElementById('stat-dynamic');
const statStatic = document.getElementById('stat-static');
const statWa = document.getElementById('stat-wa');
const toastEl = document.getElementById('toast');

let dynamicVideos = [];
let hiddenStaticVideos = [];
let deletedStaticVideos = [];
let staticVideoOverrides = {};
let currentWaNumber = DEFAULT_WHATSAPP_NUMBER;
let toastTimer = null;

function showToast(message, isError = false) {
  clearTimeout(toastTimer);
  toastEl.textContent = message;
  toastEl.classList.toggle('is-error', isError);
  toastEl.hidden = false;
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, 3600);
}

function formatDisplayNumber(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '+91 9177777312';
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+91 ${digits.slice(2)}`;
  }
  return `+${digits}`;
}

function formatDuration(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  const mm = String(Math.floor(total / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function buildCloudinaryPosterUrl(videoSecureUrl) {
  return videoSecureUrl
    .replace('/video/upload/', '/video/upload/so_1.5,f_auto,q_auto/')
    .replace(/\.[a-z0-9]+(\?.*)?$/i, '.jpg');
}

function populateCategories(selectEl, selectedKey = 'avatar') {
  selectEl.replaceChildren();
  CATEGORIES.forEach((cat) => {
    const opt = document.createElement('option');
    opt.value = cat.key;
    opt.textContent = `${cat.shelfTitle} (${cat.key})`;
    opt.selected = cat.key === selectedKey;
    selectEl.appendChild(opt);
  });
}

populateCategories(upCategory, 'avatar');

function switchTab(tabKey) {
  tabButtons.forEach((btn) => {
    const active = btn.dataset.tab === tabKey;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  tabPanels.forEach((panel) => {
    panel.hidden = panel.id !== `panel-${tabKey}`;
  });
}

tabButtons.forEach((btn) => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));

function updateStats() {
  const visibleDynamic = dynamicVideos.filter((v) => v.visible !== false).length;
  statDynamic.textContent = `${visibleDynamic} / ${dynamicVideos.length}`;
  const hiddenSet = new Set(hiddenStaticVideos);
  const deletedSet = new Set(deletedStaticVideos);
  const activeStatic = STATIC_VIDEOS.filter((v) => !deletedSet.has(v.id));
  const visibleStatic = activeStatic.filter((v) => !hiddenSet.has(v.id)).length;
  statStatic.textContent = `${visibleStatic} / ${activeStatic.length}`;
  statWa.textContent = formatDisplayNumber(currentWaNumber);
}

function setProgress(percent, label) {
  const pct = Math.max(0, Math.min(100, Math.round(percent)));
  uploadProgressWrap.hidden = false;
  uploadStatusText.textContent = label;
  uploadPercent.textContent = `${pct}%`;
  uploadProgressbar.setAttribute('aria-valuenow', String(pct));
  uploadProgressFill.style.width = `${pct}%`;
}

function uploadToCloudinary(file, resourceType, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/${resourceType}/upload`);
    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable && typeof onProgress === 'function') {
        onProgress((event.loaded / event.total) * 100);
      }
    });
    xhr.addEventListener('load', () => {
      try {
        const data = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300 && data.secure_url) {
          resolve(data);
        } else {
          reject(new Error(data.error?.message || `Cloudinary upload failed (${xhr.status})`));
        }
      } catch (err) {
        reject(new Error('Invalid response from Cloudinary'));
      }
    });
    xhr.addEventListener('error', () => reject(new Error('Network error while uploading to Cloudinary')));
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
    xhr.send(formData);
  });
}

// Auto-detect orientation & duration when user chooses a local video file
upVideo.addEventListener('change', () => {
  const file = upVideo.files?.[0];
  if (!file) return;
  const probe = document.createElement('video');
  probe.preload = 'metadata';
  const objUrl = URL.createObjectURL(file);
  probe.onloadedmetadata = () => {
    if (probe.videoWidth && probe.videoHeight) {
      if (probe.videoHeight > probe.videoWidth) upOrientation.value = 'vertical';
      else if (probe.videoWidth > probe.videoHeight) upOrientation.value = 'horizontal';
      else upOrientation.value = 'square';
    }
    if (!upDuration.value.trim() && Number.isFinite(probe.duration) && probe.duration > 0) {
      upDuration.value = formatDuration(probe.duration);
    }
    URL.revokeObjectURL(objUrl);
  };
  probe.onerror = () => URL.revokeObjectURL(objUrl);
  probe.src = objUrl;
});

function renderDynamicVideos() {
  dynamicCountPill.textContent = `${dynamicVideos.length} video${dynamicVideos.length === 1 ? '' : 's'}`;
  dynamicList.replaceChildren();

  if (dynamicVideos.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = 'No dynamic videos uploaded yet. Use Tab 1 ("Upload New Video") to add your first video.';
    dynamicList.appendChild(empty);
    updateStats();
    return;
  }

  dynamicVideos.forEach((video) => {
    const isVisible = video.visible !== false;
    const row = document.createElement('article');
    row.className = `video-row${isVisible ? '' : ' is-hidden-item'}`;

    const thumb = document.createElement('img');
    thumb.className = 'row-thumb';
    thumb.src = video.posterUrl || '';
    thumb.alt = video.title || 'Video thumbnail';
    thumb.loading = 'lazy';

    const info = document.createElement('div');
    info.className = 'row-info';

    const titleEl = document.createElement('h3');
    titleEl.className = 'row-title';
    titleEl.textContent = video.title || 'Untitled';

    const badges = document.createElement('div');
    badges.className = 'row-badges';

    const catObj = CATEGORIES.find((c) => c.key === video.category);
    const catBadge = document.createElement('span');
    catBadge.className = 'badge';
    catBadge.textContent = catObj ? catObj.shelfTitle : (video.category || 'Uncategorized');

    const oriBadge = document.createElement('span');
    oriBadge.className = 'badge';
    oriBadge.textContent = video.orientation || 'vertical';

    const visBadge = document.createElement('span');
    visBadge.className = `badge ${isVisible ? 'badge-vis' : 'badge-hid'}`;
    visBadge.textContent = isVisible ? 'Visible' : 'Hidden';

    badges.append(catBadge, oriBadge, visBadge);
    if (video.duration) {
      const durBadge = document.createElement('span');
      durBadge.className = 'badge';
      durBadge.textContent = video.duration;
      badges.appendChild(durBadge);
    }

    const sub = document.createElement('p');
    sub.className = 'row-sub';
    sub.textContent = video.subtitle || (catObj ? catObj.defaultSubtitle : '');

    info.append(titleEl, badges, sub);

    const actions = document.createElement('div');
    actions.className = 'row-actions';

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = `btn btn-sm ${isVisible ? 'btn-warn' : 'btn-outline'}`;
    toggleBtn.textContent = isVisible ? 'Hide' : 'Show';
    toggleBtn.addEventListener('click', async () => {
      toggleBtn.disabled = true;
      try {
        await updateDoc(doc(db, 'videos', video.id), { visible: !isVisible });
        video.visible = !isVisible;
        renderDynamicVideos();
        showToast(isVisible ? `"${video.title}" hidden from live site.` : `"${video.title}" is now visible.`);
      } catch (err) {
        toggleBtn.disabled = false;
        showToast(err.message || 'Failed to update visibility.', true);
      }
    });

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn btn-sm btn-outline';
    editBtn.textContent = 'Edit';

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-sm btn-danger';
    delBtn.textContent = 'Delete';

    actions.append(toggleBtn, editBtn, delBtn);
    row.append(thumb, info, actions);

    // Inline Edit Panel
    const editBox = document.createElement('form');
    editBox.className = 'edit-box';
    editBox.hidden = true;

    const eTitleWrap = document.createElement('label');
    eTitleWrap.className = 'field';
    eTitleWrap.innerHTML = '<span>Title</span>';
    const eTitle = document.createElement('input');
    eTitle.type = 'text';
    eTitle.required = true;
    eTitle.value = video.title || '';
    eTitleWrap.appendChild(eTitle);

    const eCatWrap = document.createElement('label');
    eCatWrap.className = 'field';
    eCatWrap.innerHTML = '<span>Category</span>';
    const eCat = document.createElement('select');
    populateCategories(eCat, video.category || 'avatar');
    eCatWrap.appendChild(eCat);

    const eSubWrap = document.createElement('label');
    eSubWrap.className = 'field';
    eSubWrap.innerHTML = '<span>Subtitle</span>';
    const eSub = document.createElement('input');
    eSub.type = 'text';
    eSub.value = video.subtitle || '';
    eSubWrap.appendChild(eSub);

    const eActions = document.createElement('div');
    eActions.className = 'edit-actions';
    const saveEditBtn = document.createElement('button');
    saveEditBtn.type = 'submit';
    saveEditBtn.className = 'btn btn-sm btn-primary';
    saveEditBtn.textContent = 'Save changes';
    const cancelEditBtn = document.createElement('button');
    cancelEditBtn.type = 'button';
    cancelEditBtn.className = 'btn btn-sm btn-outline';
    cancelEditBtn.textContent = 'Cancel';
    eActions.append(saveEditBtn, cancelEditBtn);
    editBox.append(eTitleWrap, eCatWrap, eSubWrap, eActions);
    row.appendChild(editBox);

    editBtn.addEventListener('click', () => {
      editBox.hidden = !editBox.hidden;
    });
    cancelEditBtn.addEventListener('click', () => {
      editBox.hidden = true;
    });
    editBox.addEventListener('submit', async (e) => {
      e.preventDefault();
      const newTitle = eTitle.value.trim();
      if (!newTitle) return;
      saveEditBtn.disabled = true;
      try {
        const updates = {
          title: newTitle,
          category: eCat.value,
          subtitle: eSub.value.trim(),
        };
        await updateDoc(doc(db, 'videos', video.id), updates);
        Object.assign(video, updates);
        renderDynamicVideos();
        showToast(`Updated "${newTitle}".`);
      } catch (err) {
        saveEditBtn.disabled = false;
        showToast(err.message || 'Failed to save changes.', true);
      }
    });

    // Inline Delete Confirmation
    let confirmStep = false;
    let confirmReset = null;
    delBtn.addEventListener('click', async () => {
      if (!confirmStep) {
        confirmStep = true;
        delBtn.textContent = 'Confirm delete?';
        confirmReset = setTimeout(() => {
          confirmStep = false;
          delBtn.textContent = 'Delete';
        }, 4000);
        return;
      }
      clearTimeout(confirmReset);
      delBtn.disabled = true;
      try {
        await deleteDoc(doc(db, 'videos', video.id));
        dynamicVideos = dynamicVideos.filter((item) => item.id !== video.id);
        renderDynamicVideos();
        showToast(`Deleted "${video.title}" from Firestore.`);
      } catch (err) {
        confirmStep = false;
        delBtn.disabled = false;
        delBtn.textContent = 'Delete';
        showToast(err.message || 'Delete failed.', true);
      }
    });

    dynamicList.appendChild(row);
  });

  updateStats();
}

function getEffectiveStatic(item) {
  const ov = staticVideoOverrides[item.id];
  if (!ov) {
    return { ...item, isOverridden: false };
  }
  return {
    ...item,
    title: (ov.title || '').trim() || item.title,
    subtitle: ov.subtitle !== undefined ? ov.subtitle : item.subtitle,
    category: ov.category || item.category,
    isOverridden: true,
  };
}

function renderDeletedStaticVideos() {
  const deletedSet = new Set(deletedStaticVideos);
  const deletedItems = STATIC_VIDEOS.filter((item) => deletedSet.has(item.id));
  deletedCountEl.textContent = String(deletedItems.length);
  deletedStaticList.replaceChildren();

  if (deletedItems.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = 'No deleted static videos.';
    deletedStaticList.appendChild(empty);
    updateStats();
    return;
  }

  deletedItems.forEach((rawItem) => {
    const item = getEffectiveStatic(rawItem);
    const row = document.createElement('article');
    row.className = 'video-row is-hidden-item';

    const thumb = document.createElement('img');
    thumb.className = 'row-thumb';
    thumb.src = item.posterUrl;
    thumb.alt = item.title;
    thumb.loading = 'lazy';

    const info = document.createElement('div');
    info.className = 'row-info';

    const titleEl = document.createElement('h3');
    titleEl.className = 'row-title';
    titleEl.textContent = item.title;

    const badges = document.createElement('div');
    badges.className = 'row-badges';
    const catObj = CATEGORIES.find((c) => c.key === item.category);
    const catBadge = document.createElement('span');
    catBadge.className = 'badge';
    catBadge.textContent = catObj ? catObj.shelfTitle : item.category;
    const delBadge = document.createElement('span');
    delBadge.className = 'badge badge-hid';
    delBadge.textContent = 'Deleted';
    badges.append(catBadge, delBadge);

    const sub = document.createElement('p');
    sub.className = 'row-sub';
    sub.textContent = `${item.subtitle} · ${item.id}`;
    info.append(titleEl, badges, sub);

    const actions = document.createElement('div');
    actions.className = 'row-actions';
    const restoreBtn = document.createElement('button');
    restoreBtn.type = 'button';
    restoreBtn.className = 'btn btn-sm btn-outline';
    restoreBtn.textContent = 'Restore';
    restoreBtn.addEventListener('click', async () => {
      restoreBtn.disabled = true;
      const nextDeleted = deletedStaticVideos.filter((id) => id !== item.id);
      try {
        await setDoc(
          doc(db, 'settings', 'site'),
          { deletedStaticVideos: nextDeleted, updatedAt: serverTimestamp() },
          { merge: true }
        );
        deletedStaticVideos = nextDeleted;
        renderStaticVideos();
        renderDeletedStaticVideos();
        showToast(`Restored "${item.title}" to Existing Static Videos.`);
      } catch (err) {
        restoreBtn.disabled = false;
        showToast(err.message || 'Failed to restore static video.', true);
      }
    });

    actions.appendChild(restoreBtn);
    row.append(thumb, info, actions);
    deletedStaticList.appendChild(row);
  });

  updateStats();
}

function renderStaticVideos() {
  const term = staticSearch.value.trim().toLowerCase();
  const hiddenSet = new Set(hiddenStaticVideos);
  const deletedSet = new Set(deletedStaticVideos);
  staticList.replaceChildren();

  const filtered = STATIC_VIDEOS
    .filter((item) => !deletedSet.has(item.id))
    .map(getEffectiveStatic)
    .filter((item) => {
      if (!term) return true;
      return (
        item.title.toLowerCase().includes(term) ||
        item.category.toLowerCase().includes(term) ||
        (item.subtitle || '').toLowerCase().includes(term) ||
        item.id.toLowerCase().includes(term)
      );
    });

  if (filtered.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = 'No static videos match your search.';
    staticList.appendChild(empty);
    updateStats();
    return;
  }

  filtered.forEach((item) => {
    const rawItem = STATIC_VIDEOS.find((v) => v.id === item.id) || item;
    const isHidden = hiddenSet.has(item.id);
    const row = document.createElement('article');
    row.className = `video-row${isHidden ? ' is-hidden-item' : ''}`;
    row.dataset.staticId = item.id;

    const thumb = document.createElement('img');
    thumb.className = 'row-thumb';
    thumb.src = item.posterUrl;
    thumb.alt = item.title;
    thumb.loading = 'lazy';

    const info = document.createElement('div');
    info.className = 'row-info';

    const titleEl = document.createElement('h3');
    titleEl.className = 'row-title';
    titleEl.textContent = item.title;

    const badges = document.createElement('div');
    badges.className = 'row-badges';

    const catObj = CATEGORIES.find((c) => c.key === item.category);
    const catBadge = document.createElement('span');
    catBadge.className = 'badge';
    catBadge.textContent = catObj ? catObj.shelfTitle : item.category;

    const visBadge = document.createElement('span');
    visBadge.className = `badge ${isHidden ? 'badge-hid' : 'badge-vis'}`;
    visBadge.textContent = isHidden ? 'Hidden' : 'Visible';

    badges.append(catBadge, visBadge);
    if (item.isOverridden) {
      const editBadge = document.createElement('span');
      editBadge.className = 'badge badge-edit';
      editBadge.textContent = 'Edited';
      badges.appendChild(editBadge);
    }

    const sub = document.createElement('p');
    sub.className = 'row-sub';
    sub.textContent = `${item.subtitle} · ${item.id}`;

    info.append(titleEl, badges, sub);

    const actions = document.createElement('div');
    actions.className = 'row-actions';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn btn-sm btn-outline';
    editBtn.textContent = 'Edit / Rename';

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = `btn btn-sm ${isHidden ? 'btn-outline' : 'btn-warn'}`;
    toggleBtn.textContent = isHidden ? 'Restore' : 'Hide';
    toggleBtn.addEventListener('click', async () => {
      toggleBtn.disabled = true;
      const nextHidden = isHidden
        ? hiddenStaticVideos.filter((id) => id !== item.id)
        : [...new Set([...hiddenStaticVideos, item.id])];
      try {
        await setDoc(
          doc(db, 'settings', 'site'),
          { hiddenStaticVideos: nextHidden, updatedAt: serverTimestamp() },
          { merge: true }
        );
        hiddenStaticVideos = nextHidden;
        renderStaticVideos();
        showToast(isHidden ? `Restored "${item.title}" to live site.` : `Hid "${item.title}" from live site.`);
      } catch (err) {
        toggleBtn.disabled = false;
        showToast(err.message || 'Failed to update hidden list.', true);
      }
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-sm btn-danger';
    delBtn.textContent = 'Delete';

    actions.append(editBtn, toggleBtn, delBtn);
    row.append(thumb, info, actions);

    // Inline Edit / Rename Form
    const editBox = document.createElement('form');
    editBox.className = 'edit-box';
    editBox.hidden = true;

    const eTitleWrap = document.createElement('label');
    eTitleWrap.className = 'field';
    eTitleWrap.innerHTML = '<span>Title</span>';
    const eTitle = document.createElement('input');
    eTitle.type = 'text';
    eTitle.required = true;
    eTitle.value = item.title;
    eTitleWrap.appendChild(eTitle);

    const eCatWrap = document.createElement('label');
    eCatWrap.className = 'field';
    eCatWrap.innerHTML = '<span>Category</span>';
    const eCat = document.createElement('select');
    populateCategories(eCat, item.category);
    eCatWrap.appendChild(eCat);

    const eSubWrap = document.createElement('label');
    eSubWrap.className = 'field';
    eSubWrap.innerHTML = '<span>Subtitle</span>';
    const eSub = document.createElement('input');
    eSub.type = 'text';
    eSub.value = item.subtitle || '';
    eSubWrap.appendChild(eSub);

    const eActions = document.createElement('div');
    eActions.className = 'edit-actions';
    const saveEditBtn = document.createElement('button');
    saveEditBtn.type = 'submit';
    saveEditBtn.className = 'btn btn-sm btn-primary';
    saveEditBtn.textContent = 'Save';
    const resetEditBtn = document.createElement('button');
    resetEditBtn.type = 'button';
    resetEditBtn.className = 'btn btn-sm btn-warn';
    resetEditBtn.textContent = 'Reset to Default';
    const cancelEditBtn = document.createElement('button');
    cancelEditBtn.type = 'button';
    cancelEditBtn.className = 'btn btn-sm btn-outline';
    cancelEditBtn.textContent = 'Cancel';
    eActions.append(saveEditBtn, resetEditBtn, cancelEditBtn);
    editBox.append(eTitleWrap, eCatWrap, eSubWrap, eActions);
    row.appendChild(editBox);

    editBtn.addEventListener('click', () => {
      editBox.hidden = !editBox.hidden;
    });
    cancelEditBtn.addEventListener('click', () => {
      eTitle.value = item.title;
      populateCategories(eCat, item.category);
      eSub.value = item.subtitle || '';
      editBox.hidden = true;
    });

    editBox.addEventListener('submit', async (e) => {
      e.preventDefault();
      const newTitle = eTitle.value.trim();
      if (!newTitle) return;
      saveEditBtn.disabled = true;
      const nextOverrides = {
        ...staticVideoOverrides,
        [item.id]: {
          title: newTitle,
          subtitle: eSub.value.trim(),
          category: eCat.value,
        },
      };
      try {
        await setDoc(
          doc(db, 'settings', 'site'),
          { staticVideoOverrides: nextOverrides, updatedAt: serverTimestamp() },
          { mergeFields: ['staticVideoOverrides', 'updatedAt'] }
        );
        staticVideoOverrides = nextOverrides;
        renderStaticVideos();
        renderDeletedStaticVideos();
        showToast(`Saved changes for "${newTitle}".`);
      } catch (err) {
        saveEditBtn.disabled = false;
        showToast(err.message || 'Failed to save static video changes.', true);
      }
    });

    resetEditBtn.addEventListener('click', async () => {
      resetEditBtn.disabled = true;
      const nextOverrides = { ...staticVideoOverrides };
      delete nextOverrides[item.id];
      try {
        await setDoc(
          doc(db, 'settings', 'site'),
          { staticVideoOverrides: nextOverrides, updatedAt: serverTimestamp() },
          { mergeFields: ['staticVideoOverrides', 'updatedAt'] }
        );
        staticVideoOverrides = nextOverrides;
        renderStaticVideos();
        renderDeletedStaticVideos();
        showToast(`Reset "${rawItem.title}" to default.`);
      } catch (err) {
        resetEditBtn.disabled = false;
        showToast(err.message || 'Failed to reset static video.', true);
      }
    });

    // 2-Step Inline Delete Confirmation
    let confirmStep = false;
    let confirmReset = null;
    delBtn.addEventListener('click', async () => {
      if (!confirmStep) {
        confirmStep = true;
        delBtn.textContent = 'Confirm Delete?';
        confirmReset = setTimeout(() => {
          confirmStep = false;
          delBtn.textContent = 'Delete';
        }, 4000);
        return;
      }
      clearTimeout(confirmReset);
      delBtn.disabled = true;
      const nextDeleted = [...new Set([...deletedStaticVideos, item.id])];
      try {
        await setDoc(
          doc(db, 'settings', 'site'),
          { deletedStaticVideos: nextDeleted, updatedAt: serverTimestamp() },
          { merge: true }
        );
        deletedStaticVideos = nextDeleted;
        renderStaticVideos();
        renderDeletedStaticVideos();
        showToast(`Deleted "${item.title}" from the live site.`);
      } catch (err) {
        confirmStep = false;
        delBtn.disabled = false;
        delBtn.textContent = 'Delete';
        showToast(err.message || 'Failed to delete static video.', true);
      }
    });

    staticList.appendChild(row);
  });

  updateStats();
}

staticSearch.addEventListener('input', renderStaticVideos);

function updateWaPreview() {
  const digits = settingWa.value.replace(/\D/g, '') || DEFAULT_WHATSAPP_NUMBER;
  waPreviewText.textContent = `https://wa.me/${digits}  (${formatDisplayNumber(digits)})`;
}

settingWa.addEventListener('input', updateWaPreview);

async function loadDashboardData() {
  try {
    const [videosSnap, siteSnap] = await Promise.all([
      getDocs(query(collection(db, 'videos'), orderBy('createdAt', 'desc'))),
      getDoc(doc(db, 'settings', 'site')),
    ]);

    dynamicVideos = videosSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

    if (siteSnap.exists()) {
      const data = siteSnap.data();
      hiddenStaticVideos = Array.isArray(data.hiddenStaticVideos) ? data.hiddenStaticVideos : [];
      deletedStaticVideos = Array.isArray(data.deletedStaticVideos) ? data.deletedStaticVideos : [];
      staticVideoOverrides = (data.staticVideoOverrides && typeof data.staticVideoOverrides === 'object') ? data.staticVideoOverrides : {};
      currentWaNumber = (data.whatsappNumber && String(data.whatsappNumber).replace(/\D/g, '')) || DEFAULT_WHATSAPP_NUMBER;
    } else {
      hiddenStaticVideos = [];
      deletedStaticVideos = [];
      staticVideoOverrides = {};
      currentWaNumber = DEFAULT_WHATSAPP_NUMBER;
    }

    settingWa.value = currentWaNumber;
    updateWaPreview();
    renderDynamicVideos();
    renderStaticVideos();
    renderDeletedStaticVideos();
  } catch (err) {
    showToast(err.message || 'Failed to load data from Firestore.', true);
  }
}

uploadForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  uploadError.hidden = true;

  const title = upTitle.value.trim();
  const category = upCategory.value;
  const subtitle = upSubtitle.value.trim();
  const orientation = upOrientation.value;
  const videoFile = upVideo.files?.[0];
  const posterFile = upPoster.files?.[0];

  if (!title) {
    uploadError.textContent = 'Please enter a video title.';
    uploadError.hidden = false;
    return;
  }
  if (!videoFile) {
    uploadError.textContent = 'Please choose a video file (.mp4, .mov, or .webm).';
    uploadError.hidden = false;
    return;
  }

  uploadSubmit.disabled = true;
  setProgress(0, 'Uploading video to Cloudinary…');

  try {
    const videoRes = await uploadToCloudinary(videoFile, 'video', (pct) => {
      setProgress(pct * (posterFile ? 0.8 : 0.92), 'Uploading video to Cloudinary…');
    });

    let posterUrl = buildCloudinaryPosterUrl(videoRes.secure_url);
    if (posterFile) {
      setProgress(82, 'Uploading custom poster image…');
      const posterRes = await uploadToCloudinary(posterFile, 'image', (pct) => {
        setProgress(82 + pct * 0.12, 'Uploading custom poster image…');
      });
      posterUrl = posterRes.secure_url;
    }

    const duration = upDuration.value.trim() || (videoRes.duration ? formatDuration(videoRes.duration) : '');

    setProgress(96, 'Publishing metadata to Firestore…');
    const docData = {
      title,
      category,
      subtitle,
      duration,
      orientation,
      videoUrl: videoRes.secure_url,
      posterUrl,
      visible: true,
      createdAt: serverTimestamp(),
    };
    const docRef = await addDoc(collection(db, 'videos'), docData);
    setProgress(100, 'Upload complete!');

    dynamicVideos.unshift({ id: docRef.id, ...docData });
    renderDynamicVideos();
    uploadForm.reset();
    populateCategories(upCategory, 'avatar');
    upOrientation.value = 'vertical';
    showToast(`Published "${title}" to the live portfolio!`);
    setTimeout(() => {
      uploadProgressWrap.hidden = true;
    }, 1500);
  } catch (err) {
    uploadError.textContent = err.message || 'Upload failed. Please check your Cloudinary preset and connection.';
    uploadError.hidden = false;
    uploadProgressWrap.hidden = true;
  } finally {
    uploadSubmit.disabled = false;
  }
});

settingsForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  settingsError.hidden = true;
  const digits = settingWa.value.replace(/\D/g, '');
  if (digits.length < 10) {
    settingsError.textContent = 'Please enter a valid WhatsApp number including country code (minimum 10 digits, e.g., 919177777312).';
    settingsError.hidden = false;
    return;
  }
  settingsSubmit.disabled = true;
  try {
    await setDoc(
      doc(db, 'settings', 'site'),
      { whatsappNumber: digits, updatedAt: serverTimestamp() },
      { merge: true }
    );
    currentWaNumber = digits;
    settingWa.value = digits;
    updateWaPreview();
    updateStats();
    showToast(`Saved WhatsApp number (${formatDisplayNumber(digits)}).`);
  } catch (err) {
    settingsError.textContent = err.message || 'Failed to save settings.';
    settingsError.hidden = false;
  } finally {
    settingsSubmit.disabled = false;
  }
});

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  loginError.hidden = true;
  const email = loginEmail.value.trim();
  const password = loginPassword.value;
  if (!email || !password) {
    loginError.textContent = 'Please enter both email and password.';
    loginError.hidden = false;
    return;
  }
  loginSubmit.disabled = true;
  try {
    await signInWithEmailAndPassword(auth, email, password);
    loginForm.reset();
  } catch (err) {
    loginError.textContent = 'Invalid email or password. Please try again.';
    loginError.hidden = false;
  } finally {
    loginSubmit.disabled = false;
  }
});

logoutBtn.addEventListener('click', () => signOut(auth));

onAuthStateChanged(auth, (user) => {
  if (user) {
    authView.hidden = true;
    dashboardView.hidden = false;
    userEmailEl.textContent = user.email || 'Admin';
    userEmailEl.hidden = false;
    logoutBtn.hidden = false;
    loadDashboardData();
  } else {
    dashboardView.hidden = true;
    authView.hidden = false;
    userEmailEl.hidden = true;
    logoutBtn.hidden = true;
  }
});
