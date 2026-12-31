
    // ============================
    // INITIAL A/L ICT SYLLABUS DATA
    // ============================
    const DEFAULT_PAPERS = [];

    const LESSON_MAPS = [];

    const DEFAULT_NOTES = [];

    const QUIZ_QUESTIONS = [];

    // ============================
    // STATE & LOCAL STORAGE
    // ============================
    const STORAGE_KEY = 'al_ict_study_hub_state_v2';
    let clockIntervalId = null;
    let dashboardClockIntervalId = null;

    // Pending upload buffers for modals
    const pendingPaperUpload = { pdfUrl: '', pdfName: '', imageData: '', imageName: '' };
    const pendingMapUpload = { pdfUrl: '', pdfName: '', imageData: '', imageName: '' };
    const pendingNoteUpload = { pdfUrl: '', pdfName: '', imageData: '', imageName: '' };
    let activeMediaBlobUrl = null;
    let htmlFileHandle = null;

    function loadEmbeddedData() {
      const d = window.LMS_DATA || {};
      return {
        papers: Array.isArray(d.papers) ? d.papers : [],
        maps: Array.isArray(d.maps) ? d.maps : [],
        notes: Array.isArray(d.notes) ? d.notes : []
      };
    }

    function syncEmbeddedDataNode() {
      const el = document.getElementById('embedded-lms-data');
      if (!el) return;
      const payload = JSON.stringify({
        papers: state.customPapers,
        maps: state.customMaps,
        notes: state.customNotes
      }).replace(/<\/script/gi, '<\\/script');
      el.textContent = payload;
    }

    function mergeById(embeddedList, localList) {
      const map = new Map();
      (embeddedList || []).forEach(item => { if (item && item.id) map.set(item.id, item); });
      (localList || []).forEach(item => { if (item && item.id && !map.has(item.id)) map.set(item.id, item); });
      return Array.from(map.values());
    }

    function loadSavedState() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) return JSON.parse(raw);
      } catch (e) {}
      return {};
    }

    function saveState() {
      syncEmbeddedDataNode();
      const fullPayload = {
        theme: state.theme,
        lang: state.lang,
        tipsSeen: state.tipsSeen,
        userName: state.userName,
        isAdmin: state.isAdmin,
        completedPapers: state.completedPapers,
        masteredTopics: state.masteredTopics,
        bookmarkedNotes: state.bookmarkedNotes,
        savedItems: state.savedItems,
        customPapers: state.customPapers,
        customMaps: state.customMaps,
        customNotes: state.customNotes,
        bestQuizScore: state.bestQuizScore
      };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(fullPayload));
      } catch (e) {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify({
            theme: state.theme,
            lang: state.lang,
            tipsSeen: state.tipsSeen,
            userName: state.userName,
            isAdmin: state.isAdmin,
            completedPapers: state.completedPapers,
            masteredTopics: state.masteredTopics,
            bookmarkedNotes: state.bookmarkedNotes,
            savedItems: state.savedItems,
            bestQuizScore: state.bestQuizScore
          }));
        } catch (err) {}
      }
    }

    const embedded = loadEmbeddedData();
    const saved = loadSavedState();

    const state = {
      theme: saved.theme === 'light' ? 'light' : 'dark',
      lang: saved.lang === 'si' ? 'si' : 'en',
      tipsSeen: saved.tipsSeen === true,
      userName: typeof saved.userName === 'string' ? saved.userName : '',
      isAdmin: saved.userName === 'admin00911' && saved.isAdmin === true,
      activeTab: 'home',
      searchQuery: '',
      paperYear: 'All',
      paperMedium: 'All',
      paperStatus: 'All',
      mapUnitFilter: 'All',
      activeMapId: '',
      activeNodeId: '',
      noteCategory: 'All',
      bookmarksOnly: false,
      completedPapers: Array.isArray(saved.completedPapers) ? saved.completedPapers : [],
      masteredTopics: Array.isArray(saved.masteredTopics) ? saved.masteredTopics : [],
      bookmarkedNotes: Array.isArray(saved.bookmarkedNotes) ? saved.bookmarkedNotes : [],
      savedItems: Array.isArray(saved.savedItems) ? saved.savedItems : [],
      customPapers: mergeById(embedded.papers, saved.customPapers),
      customMaps: mergeById(embedded.maps, saved.customMaps),
      customNotes: mergeById(embedded.notes, saved.customNotes),
      bestQuizScore: typeof saved.bestQuizScore === 'number' ? saved.bestQuizScore : null,
      quiz: {
        questions: [],
        index: 0,
        score: 0,
        answered: false
      }
    };

    function getAllPapers() {
      return [...state.customPapers, ...DEFAULT_PAPERS];
    }

    function getAllMaps() {
      return [...state.customMaps, ...LESSON_MAPS];
    }

    function getAllNotes() {
      return [...state.customNotes, ...DEFAULT_NOTES];
    }

    function escapeHtml(str) {
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    // ============================
    // TIME-BASED GREETING & CLOCK
    // ============================
    function updateDashboardClock() {
      const now = new Date();
      const timeWithSec = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const parts = timeWithSec.split(' ');
      const mainTime = parts[0] || timeWithSec;
      const period = parts[1] || (now.getHours() >= 12 ? 'PM' : 'AM');
      const dateStr = now.toLocaleDateString(state.lang === 'si' ? 'si-LK' : undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

      const dashTimeEl = document.getElementById('dashboardClockTime');
      if (dashTimeEl) dashTimeEl.textContent = mainTime;
      const dashPeriodEl = document.getElementById('dashboardClockPeriod');
      if (dashPeriodEl) dashPeriodEl.textContent = period;
      const dashDateEl = document.getElementById('dashboardClockDate');
      if (dashDateEl) dashDateEl.textContent = dateStr;

      // Rotate real analog clock hands
      const sec = now.getSeconds();
      const min = now.getMinutes() + sec / 60;
      const hr = (now.getHours() % 12) + min / 60;
      const secHand = document.getElementById('clockSecHand');
      const minHand = document.getElementById('clockMinHand');
      const hourHand = document.getElementById('clockHourHand');
      if (secHand) secHand.setAttribute('transform', `rotate(${sec * 6} 32 32)`);
      if (minHand) minHand.setAttribute('transform', `rotate(${min * 6} 32 32)`);
      if (hourHand) hourHand.setAttribute('transform', `rotate(${hr * 30} 32 32)`);
    }

    function updateTimeGreeting() {
      const now = new Date();
      const hour = now.getHours();
      let greeting = 'Good Night';
      let iconName = 'moon';

      const isSi = state.lang === 'si';
      if (hour >= 5 && hour < 12) {
        greeting = isSi ? 'සුභ උදෑසනක්' : 'Good Morning';
        iconName = 'sunrise';
      } else if (hour >= 12 && hour < 17) {
        greeting = isSi ? 'සුභ දහවලක්' : 'Good Afternoon';
        iconName = 'sun';
      } else if (hour >= 17 && hour < 21) {
        greeting = isSi ? 'සුභ සැන්දෑවක්' : 'Good Evening';
        iconName = 'sunset';
      } else {
        greeting = isSi ? 'සුභ රාත්‍රියක්' : 'Good Night';
        iconName = 'moon';
      }

      const displayName = state.userName && state.userName.trim() ? state.userName.trim() : (isSi ? 'ශිෂ්‍යයා' : 'Student');

      const heroGreeting = document.getElementById('heroPersonalGreeting');
      if (heroGreeting) {
        heroGreeting.innerHTML = `
          <i data-lucide="${iconName}" class="w-5 h-5 shrink-0"></i>
          <span id="greetingText">${escapeHtml(greeting)}, ${escapeHtml(displayName)}</span>
        `;
      }
      if (heroGreeting && state.isAdmin) {
        heroGreeting.innerHTML += `
          <span class="ml-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-300 border border-amber-400/40 inline-flex items-center gap-1">
            <i data-lucide="shield-check" class="w-3 h-3"></i>Admin Mode
          </span>
        `;
      }
      const drawerName = document.getElementById('drawerUserName');
      if (drawerName) {
        drawerName.textContent = displayName;
      }
      const drawerRole = document.getElementById('drawerUserRole');
      if (drawerRole) {
        drawerRole.textContent = state.isAdmin ? 'Admin Mode' : 'Student';
      }

      lucide.createIcons();
    }

    function updateAdminUI() {
      const adminOnlyIds = [
        'openAddPaperModalBtn',
        'openAddMapModalBtn',
        'openAddNoteModalBtn',
        'heroUploadBtn',
        'heroSaveHtmlBtn',
        'headerSaveHtmlBtn',
        'drawerSaveHtmlBtn'
      ];
      adminOnlyIds.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.toggle('hidden', !state.isAdmin);
      });
      if (!state.isAdmin) {
        ['addPaperModal', 'addMapModal', 'addNoteModal'].forEach(mId => {
          const modal = document.getElementById(mId);
          if (modal) modal.classList.add('hidden');
        });
      }
    }

    function syncNameModalAdminState() {
      const input = document.getElementById('userNameInput');
      const notice = document.getElementById('adminModeNotice');
      const pwdWrap = document.getElementById('adminPasswordWrap');
      const pwdInput = document.getElementById('adminPasswordInput');
      const errEl = document.getElementById('nameFormError');
      if (!input || !notice || !pwdWrap || !pwdInput) return;

      const isAdminTrigger = input.value.trim() === 'admin00911';
      notice.classList.toggle('hidden', !isAdminTrigger);
      pwdWrap.classList.toggle('hidden', !isAdminTrigger);
      pwdInput.required = isAdminTrigger;
      if (!isAdminTrigger) {
        pwdInput.value = '';
      }
      if (errEl) {
        errEl.textContent = '';
        errEl.classList.add('hidden');
      }
      lucide.createIcons();
    }

    function openMobileDrawer() {
      document.getElementById('mobileDrawerBackdrop').classList.remove('hidden');
      document.getElementById('mobileDrawer').classList.add('drawer-open');
    }

    function closeMobileDrawer() {
      document.getElementById('mobileDrawer').classList.remove('drawer-open');
      document.getElementById('mobileDrawerBackdrop').classList.add('hidden');
    }

    function openNameModal() {
      const input = document.getElementById('userNameInput');
      const pwdInput = document.getElementById('adminPasswordInput');
      input.value = state.userName || '';
      if (pwdInput) pwdInput.value = '';
      syncNameModalAdminState();
      document.getElementById('nameModal').classList.remove('hidden');
      setTimeout(() => input.focus(), 80);
    }

    // ============================
    // FILE UPLOAD HELPERS (IMAGE & PDF)
    // ============================
    function readImageCompressed(file, callback) {
      const reader = new FileReader();
      reader.onload = e => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 1200;
          let w = img.width;
          let h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w > h) {
              h = Math.round((h * maxDim) / w);
              w = maxDim;
            } else {
              w = Math.round((w * maxDim) / h);
              h = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          try {
            callback(canvas.toDataURL('image/jpeg', 0.82));
          } catch (err) {
            callback(e.target.result);
          }
        };
        img.onerror = () => callback(e.target.result);
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    }

    function readPdfFile(file, callback) {
      const reader = new FileReader();
      reader.onload = e => callback(e.target.result, file.name);
      reader.readAsDataURL(file);
    }

    function dataUrlToBlobUrl(dataUrl) {
      if (!dataUrl || !dataUrl.startsWith('data:')) return dataUrl;
      try {
        const parts = dataUrl.split(',');
        const mimeMatch = parts[0].match(/:(.*?);/);
        const mime = mimeMatch ? mimeMatch[1] : 'application/pdf';
        const bin = atob(parts[1]);
        const arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        return URL.createObjectURL(new Blob([arr], { type: mime }));
      } catch (e) {
        return dataUrl;
      }
    }

    function triggerFileDownload(src, filename) {
      const blobUrl = dataUrlToBlobUrl(src);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename || 'document.pdf';
      document.body.appendChild(a);
      a.click();
      a.remove();
      if (blobUrl !== src) {
        setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
      }
    }

    let pendingHtmlSaveCount = 0;
    let activePdfRenderToken = 0;
    let activePdfDoc = null;
    let activePdfScale = 1;
    let activePdfSrc = '';

    function updateSaveHtmlBadge() {
      ['headerSaveBadge', 'drawerSaveBadge'].forEach(id => {
        const badge = document.getElementById(id);
        if (!badge) return;
        if (pendingHtmlSaveCount > 0) {
          badge.textContent = String(pendingHtmlSaveCount);
          badge.classList.remove('hidden');
        } else {
          badge.textContent = '0';
          badge.classList.add('hidden');
        }
      });
    }

    function markPendingHtmlSave() {
      pendingHtmlSaveCount += 1;
      updateSaveHtmlBadge();
    }

    function dataUrlToUint8Array(dataUrl) {
      const parts = dataUrl.split(',');
      const bin = atob(parts[1] || '');
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      return arr;
    }

    function cleanupActivePdfViewer() {
      activePdfRenderToken += 1;
      if (activePdfDoc && typeof activePdfDoc.destroy === 'function') {
        try { activePdfDoc.destroy(); } catch (e) {}
      }
      activePdfDoc = null;
    }

    function buildCleanHtmlSnapshot() {
      syncEmbeddedDataNode();
      const clone = document.documentElement.cloneNode(true);
      ['nameModal', 'addPaperModal', 'addMapModal', 'addNoteModal', 'mediaViewerModal', 'paperDetailModal', 'quizModal', 'pdfActionModal', 'tipsModal', 'feedbackModal'].forEach(id => {
        const m = clone.querySelector('#' + id);
        if (m) m.classList.add('hidden');
      });
      ['papersGrid', 'notesGrid', 'mapUnitSelector', 'mapBranchGrid', 'studentSavedGrid', 'mediaViewerBody', 'toastContainer'].forEach(id => {
        const el = clone.querySelector('#' + id);
        if (el) el.innerHTML = '';
      });
      ['headerSaveBadge', 'drawerSaveBadge'].forEach(id => {
        const b = clone.querySelector('#' + id);
        if (b) {
          b.textContent = '0';
          b.classList.add('hidden');
        }
      });
      return '<!DOCTYPE html>\n' + clone.outerHTML;
    }

    async function saveUpdatedHtmlFile() {
      const payload = JSON.stringify({ papers: state.customPapers, maps: state.customMaps, notes: state.customNotes });
      const url = URL.createObjectURL(new Blob(['window.LMS_DATA = ' + payload + ';\n'], { type: 'text/javascript' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'data.js';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      pendingHtmlSaveCount = 0;
      updateSaveHtmlBadge();
      showToast('data.js saved. Upload it to the data folder on GitHub.', 'success');
    }

    async function renderPdfPagesIntoContainer(pdfDoc, pagesWrap, statusEl, zoomLabelEl, token) {
      pagesWrap.innerHTML = '';
      const total = pdfDoc.numPages;
      if (statusEl) statusEl.textContent = `${total} ${total === 1 ? 'page' : 'pages'}`;
      if (zoomLabelEl) zoomLabelEl.textContent = `${Math.round(activePdfScale * 100)}%`;

      const availableWidth = Math.max(260, (pagesWrap.clientWidth || window.innerWidth - 48) - 16);
      const dpr = Math.min(window.devicePixelRatio || 1, 2.25);

      for (let pageNum = 1; pageNum <= total; pageNum++) {
        if (token !== activePdfRenderToken) return;
        const page = await pdfDoc.getPage(pageNum);
        if (token !== activePdfRenderToken) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const fitScale = Math.min(2.2, availableWidth / baseViewport.width);
        const renderScale = fitScale * activePdfScale;
        const viewport = page.getViewport({ scale: renderScale });

        const card = document.createElement('div');
        card.className = 'w-full flex flex-col items-center gap-1.5';

        const pageFrame = document.createElement('div');
        pageFrame.className = 'bg-white rounded-xl shadow-lg overflow-hidden border border-white/20 max-w-full';

        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;
        canvas.className = 'block max-w-full h-auto';

        const ctx = canvas.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        pageFrame.appendChild(canvas);
        card.appendChild(pageFrame);

        const badge = document.createElement('div');
        badge.className = 'text-[11px] font-semibold t-muted pb-1';
        badge.textContent = `Page ${pageNum} of ${total}`;
        card.appendChild(badge);

        pagesWrap.appendChild(card);

        await page.render({ canvasContext: ctx, viewport }).promise;
      }
    }

    async function loadPdfIntoViewer(src, viewSrc, body) {
      cleanupActivePdfViewer();
      const token = activePdfRenderToken;
      activePdfScale = 1;
      activePdfSrc = src;

      body.className = 'p-2.5 sm:p-4 overflow-auto flex-1 flex flex-col items-center bg-black/25 gap-3';
      body.innerHTML = `
        <div class="sticky top-0 z-10 w-full max-w-3xl glass-sub rounded-2xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 backdrop-blur-md">
          <span id="pdfPageStatus" class="text-xs font-semibold t-primary">Loading PDF...</span>
          <div class="flex items-center gap-1.5">
            <button id="pdfZoomOutBtn" type="button" class="px-2.5 py-1 rounded-full liquid-btn-ghost text-xs font-bold" aria-label="Zoom out">-</button>
            <span id="pdfZoomLabel" class="text-xs font-semibold t-secondary min-w-[3rem] text-center">100%</span>
            <button id="pdfZoomInBtn" type="button" class="px-2.5 py-1 rounded-full liquid-btn-ghost text-xs font-bold" aria-label="Zoom in">+</button>
            <button id="pdfZoomFitBtn" type="button" class="px-2.5 py-1 rounded-full liquid-btn-ghost text-xs font-semibold">Fit</button>
          </div>
        </div>
        <div id="pdfPagesWrap" class="w-full max-w-3xl flex flex-col items-center gap-3 pb-4">
          <div class="py-12 text-center text-sm t-secondary">Rendering PDF pages for mobile &amp; desktop...</div>
        </div>
      `;

      const statusEl = document.getElementById('pdfPageStatus');
      const zoomLabelEl = document.getElementById('pdfZoomLabel');
      const pagesWrap = document.getElementById('pdfPagesWrap');

      const showFallback = () => {
        if (token !== activePdfRenderToken) return;
        const isExternal = !src.startsWith('data:');
        body.innerHTML = `
          <div class="w-full flex flex-col items-center gap-3">
            ${isExternal ? `<a href="${escapeHtml(src)}" target="_blank" rel="noopener noreferrer" class="px-4 py-2 rounded-full liquid-btn text-xs font-semibold">Open External PDF in New Tab</a>` : ''}
            <object data="${escapeHtml(viewSrc)}" type="application/pdf" class="w-full h-[70vh] rounded-2xl border b-divider bg-white">
              <iframe src="${escapeHtml(viewSrc)}" class="w-full h-[70vh] rounded-2xl border b-divider bg-white" title="PDF Preview"></iframe>
            </object>
          </div>
        `;
      };

      if (!window.pdfjsLib) {
        showFallback();
        return;
      }

      try {
        if (window.pdfjsLib.GlobalWorkerOptions) {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        }
        const useDisableWorker = window.location.protocol === 'file:';
        const docInit = src.startsWith('data:')
          ? { data: dataUrlToUint8Array(src), disableWorker: useDisableWorker }
          : { url: src, disableWorker: useDisableWorker };

        let pdfDoc;
        try {
          pdfDoc = await window.pdfjsLib.getDocument(docInit).promise;
        } catch (workerErr) {
          const retryInit = src.startsWith('data:')
            ? { data: dataUrlToUint8Array(src), disableWorker: true }
            : { url: src, disableWorker: true };
          pdfDoc = await window.pdfjsLib.getDocument(retryInit).promise;
        }

        if (token !== activePdfRenderToken) {
          try { pdfDoc.destroy(); } catch (e) {}
          return;
        }

        activePdfDoc = pdfDoc;
        await renderPdfPagesIntoContainer(pdfDoc, pagesWrap, statusEl, zoomLabelEl, token);

        const reRender = () => {
          if (!activePdfDoc || token !== activePdfRenderToken) return;
          renderPdfPagesIntoContainer(activePdfDoc, pagesWrap, statusEl, zoomLabelEl, token);
        };
        document.getElementById('pdfZoomOutBtn').addEventListener('click', () => {
          activePdfScale = Math.max(0.6, +(activePdfScale - 0.2).toFixed(2));
          reRender();
        });
        document.getElementById('pdfZoomInBtn').addEventListener('click', () => {
          activePdfScale = Math.min(2.4, +(activePdfScale + 0.2).toFixed(2));
          reRender();
        });
        document.getElementById('pdfZoomFitBtn').addEventListener('click', () => {
          activePdfScale = 1;
          reRender();
        });
      } catch (err) {
        showFallback();
      }
    }

    let isMediaFullscreen = false;

    function syncMediaFullscreenUi() {
      const modal = document.getElementById('mediaViewerModal');
      const btn = document.getElementById('mediaFullscreenBtn');
      if (!modal || !btn) return;
      modal.classList.toggle('is-media-fullscreen', isMediaFullscreen);
      btn.innerHTML = isMediaFullscreen
        ? '<i data-lucide="minimize-2" class="w-3.5 h-3.5"></i><span id="mediaFullscreenLabel">Exit Full</span>'
        : '<i data-lucide="maximize-2" class="w-3.5 h-3.5"></i><span id="mediaFullscreenLabel">Full Screen</span>';
      lucide.createIcons();
    }

    function setMediaFullscreen(enabled) {
      isMediaFullscreen = !!enabled;
      const modal = document.getElementById('mediaViewerModal');
      if (!modal) return;
      if (isMediaFullscreen) {
        if (modal.requestFullscreen) {
          try { modal.requestFullscreen().catch(() => {}); } catch (e) {}
        } else if (modal.webkitRequestFullscreen) {
          try { modal.webkitRequestFullscreen(); } catch (e) {}
        }
      } else {
        const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
        if (fsEl) {
          if (document.exitFullscreen) {
            try { document.exitFullscreen().catch(() => {}); } catch (e) {}
          } else if (document.webkitExitFullscreen) {
            try { document.webkitExitFullscreen(); } catch (e) {}
          }
        }
      }
      syncMediaFullscreenUi();
      if (activePdfDoc) {
        const token = activePdfRenderToken;
        setTimeout(() => {
          const pagesWrap = document.getElementById('pdfPagesWrap');
          const statusEl = document.getElementById('pdfPageStatus');
          const zoomLabelEl = document.getElementById('pdfZoomLabel');
          if (activePdfDoc && pagesWrap && token === activePdfRenderToken) {
            renderPdfPagesIntoContainer(activePdfDoc, pagesWrap, statusEl, zoomLabelEl, token);
          }
        }, 120);
      }
    }

    function openMediaViewer(title, src, type) {
      cleanupActivePdfViewer();
      setMediaFullscreen(false);
      if (activeMediaBlobUrl) {
        URL.revokeObjectURL(activeMediaBlobUrl);
        activeMediaBlobUrl = null;
      }
      const viewSrc = type === 'pdf' ? dataUrlToBlobUrl(src) : src;
      if (viewSrc !== src) activeMediaBlobUrl = viewSrc;

      document.getElementById('mediaViewerTitle').textContent = title || 'File Preview';
      const dl = document.getElementById('mediaDownloadLink');
      dl.href = viewSrc;
      dl.setAttribute('download', title || (type === 'pdf' ? 'document.pdf' : 'image.jpg'));

      const body = document.getElementById('mediaViewerBody');
      document.getElementById('mediaViewerModal').classList.remove('hidden');
      syncMediaFullscreenUi();

      if (type === 'pdf') {
        loadPdfIntoViewer(src, viewSrc, body);
      } else {
        body.className = 'p-4 overflow-auto flex-1 flex items-center justify-center bg-black/20';
        body.innerHTML = `<img src="${escapeHtml(viewSrc)}" alt="${escapeHtml(title)}" class="max-w-full max-h-[80vh] rounded-2xl object-contain shadow-xl" />`;
      }
    }

    // ============================
    // THEME SWITCHER (DARK / WHITE)
    // ============================
    function applyTheme(themeName, notify = false) {
      state.theme = themeName === 'light' ? 'light' : 'dark';
      document.body.classList.toggle('theme-light', state.theme === 'light');
      document.querySelectorAll('.theme-pill').forEach(btn => {
        const active = btn.dataset.theme === state.theme;
        btn.classList.toggle('theme-pill-active', active);
        btn.classList.toggle('t-secondary', !active);
      });
      saveState();
      if (notify) {
        showToast(state.theme === 'light' ? 'Switched to White Liquid Glass theme' : 'Switched to Dark Liquid Glass theme');
      }
    }

    // ============================
    // TOAST NOTIFICATION
    // ============================
    function showToast(message, type = 'info') {
      const container = document.getElementById('toastContainer');
      const el = document.createElement('div');
      const tint = type === 'success'
        ? 'bg-emerald-600/90 border-emerald-300/50 text-white'
        : type === 'warn'
        ? 'bg-amber-600/90 border-amber-300/50 text-white'
        : 'bg-slate-900/90 border-white/25 text-white';
      el.className = `toast-enter pointer-events-auto px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold shadow-2xl backdrop-blur-xl border flex items-center gap-2 ${tint}`;
      el.textContent = message;
      container.appendChild(el);
      setTimeout(() => {
        el.style.opacity = '0';
        el.style.transition = 'opacity 0.25s ease';
        setTimeout(() => el.remove(), 260);
      }, 2400);
    }

    // ============================
    // NAVIGATION & GLOBAL SEARCH
    // ============================
    function switchTab(tabName) {
      state.activeTab = tabName;
      ['home', 'papers', 'maps', 'notes'].forEach(t => {
        const sec = document.getElementById(`section-${t}`);
        if (sec) sec.classList.toggle('hidden', t !== tabName);
      });
      document.querySelectorAll('.nav-tab').forEach(btn => {
        const isActive = btn.dataset.tab === tabName;
        btn.classList.toggle('tab-active', isActive);
        btn.classList.toggle('t-secondary', !isActive);
      });
      closeMobileDrawer();
      renderCurrentView();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function setSearchQuery(q) {
      state.searchQuery = String(q || '').trim().toLowerCase();
      renderAll();
    }

    function isItemSaved(kind, id) {
      if (kind === 'note' && state.bookmarkedNotes.includes(id)) return true;
      return state.savedItems.some(x => x.kind === kind && x.id === id);
    }

    function toggleSavedItem(kind, id) {
      if (kind === 'note') {
        if (state.bookmarkedNotes.includes(id)) {
          state.bookmarkedNotes = state.bookmarkedNotes.filter(x => x !== id);
          state.savedItems = state.savedItems.filter(x => !(x.kind === 'note' && x.id === id));
          showToast('Removed from Dashboard saved items');
        } else {
          state.bookmarkedNotes.push(id);
          showToast('Saved to Dashboard!', 'success');
        }
      } else {
        const exists = state.savedItems.some(x => x.kind === kind && x.id === id);
        if (exists) {
          state.savedItems = state.savedItems.filter(x => !(x.kind === kind && x.id === id));
          showToast('Removed from Dashboard saved items');
        } else {
          state.savedItems.push({ kind, id });
          showToast('Saved to Dashboard!', 'success');
        }
      }
      saveState();
      renderAll();
    }

    // ============================
    // RENDER DASHBOARD
    // ============================
    function renderDashboard() {
      const allPapers = getAllPapers();
      const allMaps = getAllMaps();
      const allNotes = getAllNotes();
      document.getElementById('catPapersBadge').textContent = `${allPapers.length} Paper${allPapers.length === 1 ? '' : 's'}`;
      document.getElementById('catMapsBadge').textContent = `${allMaps.length} Map${allMaps.length === 1 ? '' : 's'}`;
      document.getElementById('catShortNotesBadge').textContent = `${allNotes.length} Note${allNotes.length === 1 ? '' : 's'}`;
      document.getElementById('statQuizBest').textContent = 'Coming Soon';

      // Collect all saved items (Papers, Lesson Maps, Short Notes)
      const savedEntries = [];
      allPapers.forEach(p => {
        if (isItemSaved('paper', p.id)) {
          savedEntries.push({
            kind: 'paper',
            id: p.id,
            badge: 'Past Paper',
            title: p.title,
            sub: `${p.year} • ${p.medium}`,
            pdfData: p.pdfData || '',
            pdfName: p.pdfName || (p.title + '.pdf'),
            imageData: p.imageData || '',
            imageName: p.imageName || p.title
          });
        }
      });
      allMaps.forEach(m => {
        if (isItemSaved('map', m.id)) {
          savedEntries.push({
            kind: 'map',
            id: m.id,
            badge: 'Lesson Map',
            title: m.unit,
            sub: m.subtitle || 'Lesson Map',
            pdfData: m.pdfData || '',
            pdfName: m.pdfName || (m.unit + '.pdf'),
            imageData: m.imageData || '',
            imageName: m.imageName || m.unit
          });
        }
      });
      allNotes.forEach(n => {
        if (isItemSaved('note', n.id)) {
          savedEntries.push({
            kind: 'note',
            id: n.id,
            badge: 'Short Note',
            title: n.title,
            sub: 'Short Note',
            pdfData: n.pdfData || '',
            pdfName: n.pdfName || (n.title + '.pdf'),
            imageData: n.imageData || '',
            imageName: n.imageName || n.title
          });
        }
      });

      document.getElementById('catNotesBadge').textContent = `${savedEntries.length} Saved`;
      const countEl = document.getElementById('dashboardSavedCount');
      if (countEl) countEl.textContent = `${savedEntries.length} Saved`;

      const savedGrid = document.getElementById('studentSavedGrid');
      if (!savedGrid) return;

      if (!savedEntries.length) {
        savedGrid.innerHTML = `
          <div class="col-span-full rounded-2xl glass-sub p-5 text-center text-xs t-muted">
            No files or notes saved yet. Click the <strong class="t-primary">Save</strong> / bookmark icon on any Past Paper, Lesson Map, or Short Note to keep it here in your Dashboard.
          </div>
        `;
        return;
      }

      savedGrid.innerHTML = savedEntries.map(item => `
        <div class="glass-card rounded-2xl p-4 flex flex-col justify-between gap-3">
          <div>
            <div class="flex items-center justify-between gap-2">
              <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold glass-accent-chip">${escapeHtml(item.badge)}</span>
              <button type="button" data-unsave-kind="${item.kind}" data-unsave-id="${item.id}" class="p-1.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-400 hover:bg-rose-500/20 hover:text-rose-400 hover:border-rose-400/40 transition" title="Remove from Dashboard">
                <i data-lucide="bookmark-minus" class="w-3.5 h-3.5"></i>
              </button>
            </div>
            <h3 class="font-bold t-primary text-sm mt-2 line-clamp-1">${escapeHtml(item.title)}</h3>
            <p class="text-[11px] t-muted mt-0.5 line-clamp-1">${escapeHtml(item.sub)}</p>
          </div>
          ${item.imageData ? `
            <button type="button" data-dash-thumb="${item.kind}:${item.id}" class="block w-full overflow-hidden rounded-xl border b-divider group relative">
              <img src="${escapeHtml(item.imageData)}" alt="${escapeHtml(item.title)}" class="w-full h-28 object-cover group-hover:scale-105 transition duration-300" />
              ${item.pdfData ? `<span class="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-slate-950/75 text-white text-[10px] font-bold border border-white/25 flex items-center gap-1"><i data-lucide="file-text" class="w-3 h-3"></i>PDF</span>` : ''}
            </button>
          ` : item.pdfData ? `
            <button type="button" data-dash-thumb="${item.kind}:${item.id}" class="w-full px-3 py-2.5 rounded-xl glass-sub hover:border-sky-400/45 transition flex items-center justify-center gap-2 text-xs font-semibold t-primary">
              <i data-lucide="file-text" class="w-4 h-4 text-rose-400"></i>
              <span class="truncate">${escapeHtml(item.pdfName)}</span>
            </button>
          ` : `
            <button type="button" data-dash-open-tab="${item.kind}:${item.id}" class="w-full px-3 py-1.5 rounded-full liquid-btn-ghost text-xs font-semibold flex items-center justify-center gap-1 transition">
              <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
              Open
            </button>
          `}
        </div>
      `).join('');

      savedGrid.querySelectorAll('[data-unsave-id]').forEach(btn => {
        btn.addEventListener('click', () => {
          toggleSavedItem(btn.dataset.unsaveKind, btn.dataset.unsaveId);
        });
      });

      savedGrid.querySelectorAll('[data-dash-thumb]').forEach(btn => {
        btn.addEventListener('click', () => {
          const [kind, id] = btn.dataset.dashThumb.split(':');
          const found = savedEntries.find(x => x.kind === kind && x.id === id);
          if (!found) return;
          if (found.pdfData) {
            openPdfActionModal(found.title, found.pdfName, found.pdfData, found.imageData);
          } else if (found.imageData) {
            openMediaViewer(found.imageName, found.imageData, 'image');
          }
        });
      });

      savedGrid.querySelectorAll('[data-dash-open-tab]').forEach(btn => {
        btn.addEventListener('click', () => {
          const [kind, id] = btn.dataset.dashOpenTab.split(':');
          if (kind === 'paper') switchTab('papers');
          else if (kind === 'map') { state.activeMapId = id; switchTab('maps'); }
          else switchTab('notes');
        });
      });

      lucide.createIcons();
    }

    // ============================
    // RENDER PAST PAPERS
    // ============================
    function renderPapers() {
      const allPapers = getAllPapers();
      const filtered = allPapers
        .filter(p => {
          if (state.paperYear !== 'All' && String(p.year) !== state.paperYear) return false;
          if (state.paperMedium !== 'All' && p.medium !== state.paperMedium) return false;
          if (state.searchQuery) {
            const hay = `${p.title} ${p.year} ${p.medium} ${p.topics.join(' ')}`.toLowerCase();
            if (!hay.includes(state.searchQuery)) return false;
          }
          return true;
        })
        .sort((a, b) => (Number(a.year) || 0) - (Number(b.year) || 0));

      document.getElementById('paperCountLabel').textContent = `${filtered.length} paper${filtered.length === 1 ? '' : 's'} found`;
      const grid = document.getElementById('papersGrid');

      if (!filtered.length) {
        grid.innerHTML = `
          <div class="col-span-full glass-panel rounded-3xl p-10 text-center">
            <p class="t-primary font-semibold">No past papers match your filters.</p>
            <p class="text-xs t-muted mt-1">${state.isAdmin ? 'Try resetting the year/medium filter or add a new paper.' : 'Try resetting the year or medium filter.'}</p>
          </div>
        `;
        return;
      }

      grid.innerHTML = filtered.map(p => {
        return `
          <article class="glass-card rounded-3xl p-5 flex flex-col justify-between">
            <div>
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="px-2.5 py-0.5 rounded-full text-xs font-bold glass-accent-chip">A/L</span>
                  <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold glass-chip">${escapeHtml(p.year)}</span>
                  <span class="px-2.5 py-0.5 rounded-full text-xs font-medium glass-chip">${escapeHtml(p.medium)}</span>
                  ${p.pdfData ? '<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/20 text-rose-400 border border-rose-400/30">PDF</span>' : ''}
                  ${p.imageData ? '<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-400/30">IMG</span>' : ''}
                </div>
                <div class="flex items-center gap-1">
                  <button type="button" data-save-paper="${p.id}" class="p-1.5 rounded-full border transition ${isItemSaved('paper', p.id) ? 'bg-amber-500/20 border-amber-400/50 text-amber-400' : 'b-divider t-muted hover:text-amber-400'}" title="Save to Dashboard">
                    <i data-lucide="bookmark" class="w-4 h-4"></i>
                  </button>
                  ${p.custom && state.isAdmin ? `<button type="button" data-delete-paper="${p.id}" class="p-1.5 rounded-full border b-divider t-muted hover:text-rose-500 transition" title="Delete Custom Paper"><i data-lucide="trash-2" class="w-4 h-4"></i></button>` : ''}
                </div>
              </div>

              <h3 class="font-bold t-primary mt-3 text-base">${escapeHtml(p.title)}</h3>
              <div class="text-xs t-muted mt-1">${p.parts.map(escapeHtml).join(' • ')}</div>

              ${p.imageData ? `
                <button type="button" data-paper-thumb="${p.id}" class="mt-3 block w-full overflow-hidden rounded-2xl border b-divider group relative text-left">
                  <img src="${escapeHtml(p.imageData)}" alt="${escapeHtml(p.title)}" class="w-full h-40 object-cover group-hover:scale-105 transition duration-300" />
                  ${p.pdfData ? `
                    <div class="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-transparent flex items-center justify-between gap-2">
                      <span class="text-[11px] font-semibold text-white truncate">${escapeHtml(p.pdfName || p.title + '.pdf')}</span>
                      <span class="px-2 py-0.5 rounded-full bg-rose-500/90 text-white text-[10px] font-bold shrink-0">${state.lang === 'si' ? 'PDF විවෘත / බාගන්න' : 'Click for PDF'}</span>
                    </div>
                  ` : ''}
                </button>
              ` : p.pdfData ? `
                <button type="button" data-paper-thumb="${p.id}" class="mt-3 w-full rounded-2xl glass-sub hover:border-violet-400/50 p-4 flex items-center gap-3 group transition text-left">
                  <div class="w-12 h-12 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition">
                    <i data-lucide="file-text" class="w-6 h-6"></i>
                  </div>
                  <div class="min-w-0 flex-1">
                    <div class="text-xs font-bold t-primary truncate">${escapeHtml(p.pdfName || p.title + '.pdf')}</div>
                    <div class="text-[11px] t-muted mt-0.5">${state.lang === 'si' ? 'විවෘත කිරීමට හෝ බාගැනීමට ක්ලික් කරන්න' : 'Click to Open or Download PDF'}</div>
                  </div>
                </button>
              ` : ''}

              <div class="flex flex-wrap gap-1.5 mt-3">
                ${p.topics.map(t => `<span class="px-2.5 py-0.5 rounded-full glass-chip text-[11px] font-medium">${escapeHtml(t)}</span>`).join('')}
              </div>
            </div>

            ${p.url ? `
              <div class="mt-4 pt-3.5 border-t b-divider flex flex-wrap items-center gap-2">
                <a href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer" class="w-full px-3 py-2 rounded-full glass-accent-chip text-xs font-semibold text-center transition">Open External Link ↗</a>
              </div>
            ` : ''}
          </article>
        `;
      }).join('');

      grid.querySelectorAll('[data-delete-paper]').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.deletePaper;
          state.customPapers = state.customPapers.filter(x => x.id !== id);
          state.completedPapers = state.completedPapers.filter(x => x !== id);
          saveState();
          showToast('Custom paper deleted');
          renderPapers();
          renderDashboard();
        });
      });

      grid.querySelectorAll('[data-save-paper]').forEach(btn => {
        btn.addEventListener('click', () => toggleSavedItem('paper', btn.dataset.savePaper));
      });

      grid.querySelectorAll('[data-paper-thumb]').forEach(btn => {
        btn.addEventListener('click', () => {
          const p = allPapers.find(x => x.id === btn.dataset.paperThumb);
          if (!p) return;
          if (p.pdfData) {
            openPdfActionModal(p.title, p.pdfName || p.title + '.pdf', p.pdfData, p.imageData || '');
          } else if (p.imageData) {
            openMediaViewer(p.imageName || p.title, p.imageData, 'image');
          }
        });
      });

      grid.querySelectorAll('[data-paper-detail]').forEach(btn => {
        btn.addEventListener('click', () => openPaperDetail(btn.dataset.paperDetail));
      });

      grid.querySelectorAll('[data-paper-quiz]').forEach(btn => {
        btn.addEventListener('click', () => startQuiz());
      });

      lucide.createIcons();
    }

    function openPaperDetail(paperId) {
      const paper = getAllPapers().find(p => p.id === paperId);
      if (!paper) return;
      document.getElementById('paperDetailTitle').textContent = paper.title;
      document.getElementById('paperDetailBody').innerHTML = `
        <div class="flex flex-wrap gap-2">
          <span class="px-3 py-1 rounded-full glass-accent-chip text-xs font-bold">A/L ICT</span>
          <span class="px-3 py-1 rounded-full glass-chip text-xs font-semibold">Year: ${escapeHtml(paper.year)}</span>
          <span class="px-3 py-1 rounded-full glass-chip text-xs font-semibold">${escapeHtml(paper.medium)} Medium</span>
        </div>
        <div>
          <h4 class="text-xs font-bold uppercase tracking-wider t-accent mb-2">Key Exam &amp; Marking Scheme Highlights</h4>
          <ul class="list-disc pl-5 space-y-2 text-sm t-secondary">
            ${(paper.highlights || ['Custom added paper — review your attached files and key topics.']).map(h => `<li>${escapeHtml(h)}</li>`).join('')}
          </ul>
        </div>
        <div class="p-3.5 rounded-2xl glass-sub text-xs t-secondary">
          <strong class="t-primary">Tip:</strong> After solving Paper I (MCQs), time yourself for 2 hours on Paper II and check each sub-topic in the <strong class="t-accent">Lesson Maps</strong> tab.
        </div>
      `;
      document.getElementById('paperDetailModal').classList.remove('hidden');
    }

    // ============================
    // RENDER LESSON MAPS
    // ============================
    function openMapDetail(mapId) {
      const m = getAllMaps().find(x => x.id === mapId);
      if (!m) return;
      document.getElementById('paperDetailTitle').textContent = m.unit;
      document.getElementById('paperDetailBody').innerHTML = `
        <div class="flex flex-wrap gap-2">
          <span class="px-3 py-1 rounded-full glass-accent-chip text-xs font-bold">${escapeHtml(m.grade || 'A/L ICT')}</span>
          <span class="px-3 py-1 rounded-full glass-chip text-xs font-semibold">Lesson Map</span>
          ${m.pdfData ? '<span class="px-3 py-1 rounded-full text-xs font-bold bg-rose-500/20 text-rose-400 border border-rose-400/30">PDF Attached</span>' : ''}
        </div>
        ${m.subtitle ? `<p class="text-sm t-secondary">${escapeHtml(m.subtitle)}</p>` : ''}
        <div>
          <h4 class="text-xs font-bold uppercase tracking-wider t-accent mb-2">Topics &amp; Key Points</h4>
          <ul class="list-disc pl-5 space-y-2 text-sm t-secondary">
            ${(m.nodes || []).map(n => `<li><strong class="t-primary">${escapeHtml(n.title)}</strong>${n.tip ? ` — ${escapeHtml(n.tip)}` : ''}</li>`).join('')}
          </ul>
        </div>
      `;
      document.getElementById('paperDetailModal').classList.remove('hidden');
    }

    function renderLessonMaps() {
      const allMaps = getAllMaps();
      const filterEl = document.getElementById('mapUnitFilter');
      if (filterEl) {
        const units = Array.from(new Set(allMaps.map(m => m.unit).filter(Boolean)));
        const currentVal = state.mapUnitFilter || 'All';
        filterEl.innerHTML = `<option value="All">All Units</option>` +
          units.map(u => `<option value="${escapeHtml(u)}">${escapeHtml(u)}</option>`).join('');
        filterEl.value = units.includes(currentVal) ? currentVal : 'All';
        state.mapUnitFilter = filterEl.value;
      }

      const filtered = allMaps.filter(m => {
        if (state.mapUnitFilter && state.mapUnitFilter !== 'All' && m.unit !== state.mapUnitFilter) return false;
        if (state.searchQuery) {
          const hay = `${m.unit} ${m.subtitle || ''} ${(m.nodes || []).map(n => n.title).join(' ')}`.toLowerCase();
          if (!hay.includes(state.searchQuery)) return false;
        }
        return true;
      });

      const countEl = document.getElementById('mapCountLabel');
      if (countEl) countEl.textContent = `${filtered.length} map${filtered.length === 1 ? '' : 's'} found`;

      const grid = document.getElementById('mapsGrid');
      if (!grid) return;

      if (!filtered.length) {
        grid.innerHTML = `
          <div class="col-span-full glass-panel rounded-3xl p-10 text-center">
            <p class="t-primary font-semibold">No lesson maps found.</p>
            <p class="text-xs t-muted mt-1">${state.isAdmin ? 'Click "+ Add Lesson Map" to add a lesson map.' : 'Lesson maps added by Admin will appear here.'}</p>
          </div>
        `;
        return;
      }

      grid.innerHTML = filtered.map(m => {
        const topics = (m.nodes || []).map(n => n.title).filter(Boolean);
        return `
          <article class="glass-card rounded-3xl p-5 flex flex-col justify-between">
            <div>
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="px-2.5 py-0.5 rounded-full text-xs font-bold glass-accent-chip">A/L</span>
                  <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold glass-chip">Lesson Map</span>
                  ${m.pdfData ? '<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/20 text-rose-400 border border-rose-400/30">PDF</span>' : ''}
                </div>
                <div class="flex items-center gap-1">
                  <button type="button" data-save-map="${m.id}" class="p-1.5 rounded-full border transition ${isItemSaved('map', m.id) ? 'bg-amber-500/20 border-amber-400/50 text-amber-400' : 'b-divider t-muted hover:text-amber-400'}" title="Save to Dashboard">
                    <i data-lucide="bookmark" class="w-4 h-4"></i>
                  </button>
                  ${state.isAdmin ? `<button type="button" data-delete-map="${m.id}" class="p-1.5 rounded-full border b-divider t-muted hover:text-rose-500 transition" title="Delete Lesson Map"><i data-lucide="trash-2" class="w-4 h-4"></i></button>` : ''}
                </div>
              </div>

              <h3 class="font-bold t-primary mt-3 text-base">${escapeHtml(m.unit)}</h3>
              <div class="text-xs t-muted mt-1">${escapeHtml(m.subtitle || 'A/L ICT Lesson Map')}</div>

              ${m.imageData ? `
                <button type="button" data-map-thumb="${m.id}" class="mt-3 block w-full overflow-hidden rounded-2xl border b-divider group relative text-left">
                  <img src="${escapeHtml(m.imageData)}" alt="${escapeHtml(m.unit)}" class="w-full h-40 object-cover group-hover:scale-105 transition duration-300" />
                  ${m.pdfData ? `
                    <div class="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-transparent flex items-center justify-between gap-2">
                      <span class="text-[11px] font-semibold text-white truncate">${escapeHtml(m.pdfName || m.unit + '.pdf')}</span>
                      <span class="px-2 py-0.5 rounded-full bg-emerald-500/90 text-white text-[10px] font-bold shrink-0">${state.lang === 'si' ? 'PDF විවෘත / බාගන්න' : 'Click for PDF'}</span>
                    </div>
                  ` : ''}
                </button>
              ` : m.pdfData ? `
                <button type="button" data-map-thumb="${m.id}" class="mt-3 w-full rounded-2xl glass-sub hover:border-emerald-400/50 p-4 flex items-center gap-3 group transition text-left">
                  <div class="w-12 h-12 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition">
                    <i data-lucide="file-text" class="w-6 h-6"></i>
                  </div>
                  <div class="min-w-0 flex-1">
                    <div class="text-xs font-bold t-primary truncate">${escapeHtml(m.pdfName || m.unit + '.pdf')}</div>
                    <div class="text-[11px] t-muted mt-0.5">${state.lang === 'si' ? 'විවෘත කිරීමට හෝ බාගැනීමට ක්ලික් කරන්න' : 'Click to Open or Download PDF'}</div>
                  </div>
                </button>
              ` : ''}

              ${topics.length ? `
                <div class="flex flex-wrap gap-1.5 mt-3">
                  ${topics.map(t => `<span class="px-2.5 py-0.5 rounded-full glass-chip text-[11px] font-medium">${escapeHtml(t)}</span>`).join('')}
                </div>
              ` : ''}
            </div>

            ${!m.pdfData ? `
              <div class="mt-4 pt-3.5 border-t b-divider flex flex-wrap items-center gap-2">
                <button type="button" data-map-detail="${m.id}" class="w-full px-3 py-2 rounded-full glass-accent-chip text-xs font-semibold text-center transition">${state.lang === 'si' ? 'මාතෘකා සහ උපදෙස් බලන්න' : 'View Topics &amp; Tips'}</button>
              </div>
            ` : ''}
          </article>
        `;
      }).join('');

      grid.querySelectorAll('[data-delete-map]').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.deleteMap;
          state.customMaps = state.customMaps.filter(m => m.id !== id);
          saveState();
          showToast('Lesson map deleted');
          renderLessonMaps();
          renderDashboard();
        });
      });

      grid.querySelectorAll('[data-save-map]').forEach(btn => {
        btn.addEventListener('click', () => toggleSavedItem('map', btn.dataset.saveMap));
      });

      grid.querySelectorAll('[data-map-thumb]').forEach(btn => {
        btn.addEventListener('click', () => {
          const m = allMaps.find(x => x.id === btn.dataset.mapThumb);
          if (!m) return;
          if (m.pdfData) {
            openPdfActionModal(m.unit, m.pdfName || m.unit + '.pdf', m.pdfData, m.imageData || '');
          } else if (m.imageData) {
            openMediaViewer(m.imageName || m.unit, m.imageData, 'image');
          }
        });
      });

      grid.querySelectorAll('[data-map-detail]').forEach(btn => {
        btn.addEventListener('click', () => openMapDetail(btn.dataset.mapDetail));
      });

      lucide.createIcons();
    }

    // ============================
    // RENDER SHORT NOTES
    // ============================
    function renderNotes() {
      const allNotes = getAllNotes();

      const bmBtn = document.getElementById('filterBookmarkedNotesBtn');
      if (bmBtn) {
        bmBtn.classList.toggle('ring-2', state.bookmarksOnly);
        bmBtn.classList.toggle('ring-amber-400', state.bookmarksOnly);
      }

      const filtered = allNotes.filter(n => {
        if (state.bookmarksOnly && !state.bookmarkedNotes.includes(n.id)) return false;
        if (state.searchQuery) {
          const hay = `${n.title} ${(n.points || []).join(' ')} ${n.code || ''}`.toLowerCase();
          if (!hay.includes(state.searchQuery)) return false;
        }
        return true;
      });

      const countEl = document.getElementById('noteCountLabel');
      if (countEl) countEl.textContent = `${filtered.length} note${filtered.length === 1 ? '' : 's'} found`;

      const grid = document.getElementById('notesGrid');
      if (!filtered.length) {
        grid.innerHTML = `
          <div class="col-span-full glass-panel rounded-3xl p-10 text-center">
            <p class="t-primary font-semibold">No notes match your current filter.</p>
            <p class="text-xs t-muted mt-1">${state.isAdmin ? 'Clear filters or click "+ Add Note / PDF / Image" to add study material.' : 'Clear filters or browse notes added by Admin.'}</p>
          </div>
        `;
        return;
      }

      grid.innerHTML = filtered.map(n => {
        const isBookmarked = state.bookmarkedNotes.includes(n.id);
        return `
          <article class="glass-card rounded-3xl p-5 flex flex-col justify-between">
            <div>
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="px-2.5 py-0.5 rounded-full text-xs font-bold glass-accent-chip">A/L</span>
                  <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold glass-chip">Short Note</span>
                  ${n.pdfData ? '<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/20 text-rose-400 border border-rose-400/30">PDF</span>' : ''}
                  ${n.imageData ? '<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-400/30">IMG</span>' : ''}
                </div>
                <div class="flex items-center gap-1 shrink-0">
                  <button type="button" data-bookmark-note="${n.id}" class="p-1.5 rounded-full border transition ${isBookmarked ? 'bg-amber-500/20 border-amber-400/50 text-amber-400' : 'b-divider t-muted hover:text-amber-400'}" title="Save to Dashboard">
                    <i data-lucide="bookmark" class="w-4 h-4"></i>
                  </button>
                  <button type="button" data-copy-note="${n.id}" class="p-1.5 rounded-full border b-divider t-muted hover:t-accent transition" title="Copy Note">
                    <i data-lucide="copy" class="w-4 h-4"></i>
                  </button>
                  ${n.custom && state.isAdmin ? `<button type="button" data-delete-note="${n.id}" class="p-1.5 rounded-full border b-divider t-muted hover:text-rose-500 transition" title="Delete Custom Note"><i data-lucide="trash-2" class="w-4 h-4"></i></button>` : ''}
                </div>
              </div>

              <h3 class="font-bold t-primary mt-3 text-base">${escapeHtml(n.title)}</h3>

              ${n.imageData ? `
                <button type="button" data-note-thumb="${n.id}" class="mt-3 block w-full overflow-hidden rounded-2xl border b-divider group relative text-left">
                  <img src="${escapeHtml(n.imageData)}" alt="${escapeHtml(n.title)}" class="w-full h-40 object-cover group-hover:scale-105 transition duration-300" />
                  ${n.pdfData ? `
                    <div class="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-transparent flex items-center justify-between gap-2">
                      <span class="text-[11px] font-semibold text-white truncate">${escapeHtml(n.pdfName || n.title + '.pdf')}</span>
                      <span class="px-2 py-0.5 rounded-full bg-amber-500/90 text-white text-[10px] font-bold shrink-0">${state.lang === 'si' ? 'PDF විවෘත / බාගන්න' : 'Click for PDF'}</span>
                    </div>
                  ` : ''}
                </button>
              ` : n.pdfData ? `
                <button type="button" data-note-thumb="${n.id}" class="mt-3 w-full rounded-2xl glass-sub hover:border-amber-400/50 p-4 flex items-center gap-3 group transition text-left">
                  <div class="w-12 h-12 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition">
                    <i data-lucide="file-text" class="w-6 h-6"></i>
                  </div>
                  <div class="min-w-0 flex-1">
                    <div class="text-xs font-bold t-primary truncate">${escapeHtml(n.pdfName || n.title + '.pdf')}</div>
                    <div class="text-[11px] t-muted mt-0.5">${state.lang === 'si' ? 'විවෘත කිරීමට හෝ බාගැනීමට ක්ලික් කරන්න' : 'Click to Open or Download PDF'}</div>
                  </div>
                </button>
              ` : ''}

              ${n.points && n.points.length ? `
                <ul class="list-disc pl-5 mt-3 space-y-1 text-xs sm:text-sm t-secondary">
                  ${n.points.map(pt => `<li>${escapeHtml(pt)}</li>`).join('')}
                </ul>
              ` : ''}

              ${n.code ? `<pre class="code-block mt-3">${escapeHtml(n.code)}</pre>` : ''}
            </div>
          </article>
        `;
      }).join('');

      grid.querySelectorAll('[data-bookmark-note]').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.bookmarkNote;
          if (state.bookmarkedNotes.includes(id)) {
            state.bookmarkedNotes = state.bookmarkedNotes.filter(x => x !== id);
            showToast('Bookmark removed');
          } else {
            state.bookmarkedNotes.push(id);
            showToast('Note bookmarked!', 'success');
          }
          saveState();
          renderNotes();
          renderDashboard();
        });
      });

      grid.querySelectorAll('[data-copy-note]').forEach(btn => {
        btn.addEventListener('click', () => {
          const note = allNotes.find(x => x.id === btn.dataset.copyNote);
          if (!note) return;
          const text = `${note.title} (A/L ICT)\n\n${(note.points || []).map(p => '- ' + p).join('\n')}${note.code ? '\n\n' + note.code : ''}`;
          copyTextFallback(text);
          showToast('Note copied to clipboard!', 'success');
        });
      });

      grid.querySelectorAll('[data-delete-note]').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.deleteNote;
          state.customNotes = state.customNotes.filter(x => x.id !== id);
          state.bookmarkedNotes = state.bookmarkedNotes.filter(x => x !== id);
          saveState();
          showToast('Custom note deleted');
          renderNotes();
          renderDashboard();
        });
      });

      grid.querySelectorAll('[data-note-thumb]').forEach(btn => {
        btn.addEventListener('click', () => {
          const n = allNotes.find(x => x.id === btn.dataset.noteThumb);
          if (!n) return;
          if (n.pdfData) {
            openPdfActionModal(n.title, n.pdfName || n.title + '.pdf', n.pdfData, n.imageData || '');
          } else if (n.imageData) {
            openMediaViewer(n.imageName || n.title, n.imageData, 'image');
          }
        });
      });

      lucide.createIcons();
    }

    function copyTextFallback(text) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).catch(() => legacyCopy(text));
      } else {
        legacyCopy(text);
      }
    }

    function legacyCopy(text) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (e) {}
      ta.remove();
    }

    // ============================
    // INTERACTIVE MCQ QUIZ
    // ============================
    function startQuiz() {
      document.getElementById('quizModalTitle').textContent = 'Quick MCQ Quiz';
      document.getElementById('quizProgressText').textContent = 'Status: Coming Soon';
      document.getElementById('quizFooter').classList.add('hidden');
      const body = document.getElementById('quizBody');
      body.innerHTML = `
        <div class="text-center py-8 px-4 space-y-4">
          <div class="w-16 h-16 rounded-2xl mx-auto flex items-center justify-center bg-amber-500/20 border border-amber-400/40 text-amber-400">
            <i data-lucide="clock" class="w-8 h-8"></i>
          </div>
          <h3 class="text-2xl font-extrabold t-primary">Coming Soon</h3>
          <p class="text-sm t-secondary max-w-sm mx-auto">
            Quick MCQ Quiz is currently being prepared and will be available soon.
          </p>
          <div class="pt-2">
            <button type="button" id="comingSoonCloseBtn" class="px-5 py-2.5 rounded-full liquid-btn text-sm font-semibold">
              Close
            </button>
          </div>
        </div>
      `;
      document.getElementById('comingSoonCloseBtn').addEventListener('click', () => {
        document.getElementById('quizModal').classList.add('hidden');
      });
      document.getElementById('quizModal').classList.remove('hidden');
      lucide.createIcons();
    }


    // ============================
    // BILINGUAL (ENGLISH / SINHALA)
    // ============================
    const TRANSLATIONS = {
      en: {
        welcomeBack: 'Welcome back',
        changeName: 'Change Name',
        liveClock: 'Live Clock',
        uploadThumbnail: 'Upload Thumbnail Image',
        uploadPdfFile: 'Upload PDF File',
        pdfActionHint: 'Choose whether to open and read this PDF here or download it to your device.',
        openPdf: 'Open PDF',
        downloadPdf: 'Download PDF',
        tipsTitle: 'Quick Tips for New Users',
        tipsSubtitle: 'Learn how to get the most out of Learn ICT Hub',
        skipBtn: 'Skip',
        skipTips: 'Skip Tips',
        getStarted: "Got it, Let's Start →",
        tip1Title: 'Color-Themed Study Tabs',
        tip1Desc: 'Use Past Papers, Lesson Maps, and Short Notes tabs to browse materials organized by section.',
        tip2Title: 'Click Thumbnails to Open or Download PDFs',
        tip2Desc: 'Tap any thumbnail card to view the PDF right inside the site or download it for offline study.',
        tip3Title: 'Save Items to Your Dashboard',
        tip3Desc: 'Click the bookmark icon on any paper, map, or note to pin it in your Dashboard for fast access.',
        tip4Title: 'Dark / White Mode & Sinhala / English',
        tip4Desc: 'Switch themes (Dark/White) or language (EN / සිං) anytime from the top navigation bar.',
        feedbackTab: 'Feedback',
        feedbackTitle: 'Send Feedback',
        feedbackNameLabel: 'Your Name',
        feedbackTypeLabel: 'Feedback Category',
        feedbackMsgLabel: 'Your Message',
        copyEmail: 'Copy Email',
        cancelBtn: 'Cancel',
        sendFeedbackBtn: 'Send Feedback'
      },
      si: {
        welcomeBack: 'සාදරයෙන් පිළිගනිමු',
        changeName: 'නම වෙනස් කරන්න',
        liveClock: 'සජීවී ඔරලෝසුව',
        uploadThumbnail: 'Thumbnail රූපය එක් කරන්න',
        uploadPdfFile: 'PDF ගොනුව එක් කරන්න',
        pdfActionHint: 'මෙම PDF ගොනුව මෙහිදීම විවෘත කර කියවීමට හෝ ඔබගේ උපාංගයට බාගැනීමට තෝරන්න.',
        openPdf: 'PDF විවෘත කරන්න',
        downloadPdf: 'PDF බාගන්න',
        tipsTitle: 'නව පරිශීලකයන් සඳහා උපදෙස්',
        tipsSubtitle: 'Learn ICT Hub නිවැරදිව භාවිතා කරන ආකාරය',
        skipBtn: 'මඟ හරින්න',
        skipTips: 'උපදෙස් මඟ හරින්න',
        getStarted: 'හරි, ආරම්භ කරමු →',
        tip1Title: 'වෙන් වූ වර්ණ තේමා සහිත අංශ',
        tip1Desc: 'Past Papers, Lesson Maps සහ Short Notes ටැබ් හරහා ඔබට අවශ්‍ය පාඩම් පහසුවෙන් සොයාගන්න.',
        tip2Title: 'Thumbnail මත ක්ලික් කර PDF විවෘත / බාගන්න',
        tip2Desc: 'ඕනෑම thumbnail කාඩ්පතක් ක්ලික් කිරීමෙන් PDF ගොනුව විවෘත කිරීමට හෝ බාගැනීමට හැක.',
        tip3Title: 'Dashboard වෙත සුරකින්න',
        tip3Desc: 'ඕනෑම paper, map හෝ note එකක bookmark අයිකනය ඔබා Dashboard හි සුරකින්න.',
        tip4Title: 'Dark / White සහ සිංහල / English මාරු කරන්න',
        tip4Desc: 'ඉහළ තීරුවෙන් ඕනෑම වේලාවක වර්ණ තේමාව සහ භාෂාව වෙනස් කළ හැක.',
        feedbackTab: 'ප්‍රතිචාර',
        feedbackTitle: 'ප්‍රතිචාර යවන්න',
        feedbackNameLabel: 'ඔබේ නම',
        feedbackTypeLabel: 'ප්‍රතිචාර වර්ගය',
        feedbackMsgLabel: 'ඔබේ පණිවිඩය',
        copyEmail: 'Email පිටපත් කරන්න',
        cancelBtn: 'අවලංගු කරන්න',
        sendFeedbackBtn: 'ප්‍රතිචාරය යවන්න'
      }
    };

    function applyLanguage(lang, notify = false) {
      state.lang = lang === 'si' ? 'si' : 'en';
      document.documentElement.lang = state.lang === 'si' ? 'si' : 'en';
      const dict = TRANSLATIONS[state.lang] || TRANSLATIONS.en;

      document.querySelectorAll('.lang-pill').forEach(btn => {
        const active = btn.dataset.lang === state.lang;
        btn.classList.toggle('theme-pill-active', active);
        btn.classList.toggle('t-secondary', !active);
      });

      document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.dataset.i18n;
        if (dict[key]) el.textContent = dict[key];
      });

      // Nav tabs
      const tabLabels = state.lang === 'si'
        ? { home: 'මුල් පිටුව', papers: 'පසුගිය ප්‍රශ්න පත්‍ර', maps: 'පාඩම් සිතියම්', notes: 'කෙටි සටහන්' }
        : { home: 'Dashboard', papers: 'Past Papers', maps: 'Lesson Maps', notes: 'Short Notes' };
      document.querySelectorAll('.nav-tab').forEach(btn => {
        const span = btn.querySelector('span');
        if (span && tabLabels[btn.dataset.tab]) span.textContent = tabLabels[btn.dataset.tab];
      });

      // Theme buttons
      const darkSpan = document.querySelector('#themeDarkBtn span');
      const lightSpan = document.querySelector('#themeLightBtn span');
      if (darkSpan) darkSpan.textContent = state.lang === 'si' ? 'අඳුරු' : 'Dark';
      if (lightSpan) lightSpan.textContent = state.lang === 'si' ? 'සුදු' : 'White';

      // Name input placeholder
      const nameInput = document.getElementById('userNameInput');
      if (nameInput) nameInput.placeholder = state.lang === 'si' ? 'ඔබේ නම ඇතුළත් කරන්න' : 'Enter your name';

      updateTimeGreeting();
      updateDashboardClock();
      saveState();
      renderAll();
      if (notify) {
        showToast(state.lang === 'si' ? 'භාෂාව සිංහලට මාරු කරන ලදී' : 'Language switched to English', 'success');
      }
    }

    // ============================
    // PDF ACTION MODAL (THUMBNAIL CLICK -> OPEN OR DOWNLOAD)
    // ============================
    let activePdfAction = null;

    function openPdfActionModal(title, pdfName, pdfData, imageData) {
      activePdfAction = { title, pdfName, pdfData, imageData };
      const titleEl = document.getElementById('pdfActionTitle');
      const thumbWrap = document.getElementById('pdfActionThumbWrap');
      const thumbImg = document.getElementById('pdfActionThumbImg');
      const defWrap = document.getElementById('pdfActionDefaultPreview');
      const fileNameEl = document.getElementById('pdfActionFileName');

      if (titleEl) titleEl.textContent = title || pdfName || 'PDF Document';
      if (imageData && thumbWrap && thumbImg) {
        thumbImg.src = imageData;
        thumbWrap.classList.remove('hidden');
        if (defWrap) defWrap.classList.add('hidden');
      } else {
        if (thumbWrap) thumbWrap.classList.add('hidden');
        if (defWrap) defWrap.classList.remove('hidden');
        if (fileNameEl) fileNameEl.textContent = pdfName || 'document.pdf';
      }
      document.getElementById('pdfActionModal').classList.remove('hidden');
      lucide.createIcons();
    }

    function openTipsModal() {
      const m = document.getElementById('tipsModal');
      if (m) m.classList.remove('hidden');
      lucide.createIcons();
    }

    function closeTipsModal() {
      state.tipsSeen = true;
      saveState();
      const m = document.getElementById('tipsModal');
      if (m) m.classList.add('hidden');
    }

    // ============================
    // RENDER ORCHESTRATION
    // ============================
    function renderCurrentView() {
      if (state.activeTab === 'home') renderDashboard();
      if (state.activeTab === 'papers') renderPapers();
      if (state.activeTab === 'maps') renderLessonMaps();
      if (state.activeTab === 'notes') renderNotes();
    }

    function renderAll() {
      renderDashboard();
      renderPapers();
      renderLessonMaps();
      renderNotes();
    }

    function resetPendingPaper() {
      pendingPaperUpload.pdfUrl = '';
      pendingPaperUpload.pdfName = '';
      pendingPaperUpload.imageData = '';
      pendingPaperUpload.imageName = '';
      document.getElementById('paperPdfStatus').textContent = 'No PDF selected';
      document.getElementById('paperImgStatus').textContent = 'No thumbnail selected';
      const wrap = document.getElementById('paperImgPreviewWrap');
      const img = document.getElementById('paperImgPreview');
      if (wrap) wrap.classList.add('hidden');
      if (img) img.src = '';
    }

    function resetPendingMap() {
      pendingMapUpload.pdfUrl = '';
      pendingMapUpload.pdfName = '';
      pendingMapUpload.imageData = '';
      pendingMapUpload.imageName = '';
      const st = document.getElementById('mapPdfStatus');
      if (st) st.textContent = 'No PDF selected';
      const imgSt = document.getElementById('mapImgStatus');
      if (imgSt) imgSt.textContent = 'No thumbnail selected';
      const wrap = document.getElementById('mapImgPreviewWrap');
      const img = document.getElementById('mapImgPreview');
      if (wrap) wrap.classList.add('hidden');
      if (img) img.src = '';
    }

    function resetPendingNote() {
      pendingNoteUpload.pdfUrl = '';
      pendingNoteUpload.pdfName = '';
      pendingNoteUpload.imageData = '';
      pendingNoteUpload.imageName = '';
      document.getElementById('notePdfStatus').textContent = 'No PDF selected';
      document.getElementById('noteImgStatus').textContent = 'No image selected';
      document.getElementById('noteImgPreviewWrap').classList.add('hidden');
      document.getElementById('noteImgPreview').src = '';
    }

    // ============================
    // EVENT LISTENERS
    // ============================
    document.addEventListener('DOMContentLoaded', () => {
      // Apply saved theme & language, then start time-based greeting
      applyTheme(state.theme, false);
      applyLanguage(state.lang, false);
      updateTimeGreeting();
      updateAdminUI();
      updateDashboardClock();
      if (clockIntervalId) clearInterval(clockIntervalId);
      clockIntervalId = setInterval(updateTimeGreeting, 30000);
      if (dashboardClockIntervalId) clearInterval(dashboardClockIntervalId);
      dashboardClockIntervalId = setInterval(updateDashboardClock, 1000);

      // Prompt for user name on first visit if not set
      if (!state.userName) {
        openNameModal();
      }

      // Mobile Side Drawer Controls
      document.getElementById('mobileMenuBtn').addEventListener('click', openMobileDrawer);
      document.getElementById('closeMobileDrawerBtn').addEventListener('click', closeMobileDrawer);
      document.getElementById('mobileDrawerBackdrop').addEventListener('click', closeMobileDrawer);

      // User Name Modal Controls
      document.getElementById('editUserNameBtn').addEventListener('click', openNameModal);
      document.getElementById('drawerEditNameBtn').addEventListener('click', () => {
        closeMobileDrawer();
        openNameModal();
      });
      document.getElementById('userNameInput').addEventListener('input', () => {
        syncNameModalAdminState();
      });
      document.getElementById('nameForm').addEventListener('submit', e => {
        e.preventDefault();
        const val = document.getElementById('userNameInput').value.trim();
        const errEl = document.getElementById('nameFormError');
        if (!val) {
          if (errEl) {
            errEl.textContent = 'Please enter your name to continue.';
            errEl.classList.remove('hidden');
          }
          document.getElementById('userNameInput').focus();
          return;
        }

        if (val === 'admin00911') {
          const pwdInput = document.getElementById('adminPasswordInput');
          const pwd = pwdInput ? pwdInput.value : '';
          if (pwd !== 'dev0011') {
            if (errEl) {
              errEl.textContent = 'Incorrect Admin Password. Please enter the valid password to sign in.';
              errEl.classList.remove('hidden');
            }
            if (pwdInput) {
              pwdInput.value = '';
              pwdInput.focus();
            }
            return;
          }
          state.userName = val;
          state.isAdmin = true;
        } else {
          state.userName = val;
          state.isAdmin = false;
        }

        if (errEl) {
          errEl.textContent = '';
          errEl.classList.add('hidden');
        }
        saveState();
        document.getElementById('nameModal').classList.add('hidden');
        updateTimeGreeting();
        updateAdminUI();
        renderAll();
        showToast(state.isAdmin ? 'Signed in to Admin Mode!' : `Welcome back, ${val}!`, 'success');
        if (!state.isAdmin && !state.tipsSeen) {
          setTimeout(() => openTipsModal(), 250);
        }
      });

      // Language Switcher
      document.getElementById('langEnBtn').addEventListener('click', () => applyLanguage('en', true));
      document.getElementById('langSiBtn').addEventListener('click', () => applyLanguage('si', true));

      // Onboarding Tips Modal Controls
      document.getElementById('skipTipsTopBtn').addEventListener('click', closeTipsModal);
      document.getElementById('skipTipsBtn').addEventListener('click', closeTipsModal);
      document.getElementById('finishTipsBtn').addEventListener('click', closeTipsModal);

      // PDF Action Modal Controls
      document.getElementById('closePdfActionBtn').addEventListener('click', () => {
        document.getElementById('pdfActionModal').classList.add('hidden');
      });
      document.getElementById('pdfActionOpenBtn').addEventListener('click', () => {
        if (!activePdfAction) return;
        document.getElementById('pdfActionModal').classList.add('hidden');
        openMediaViewer(activePdfAction.pdfName, activePdfAction.pdfData, 'pdf');
      });
      document.getElementById('pdfActionDownloadBtn').addEventListener('click', () => {
        if (!activePdfAction) return;
        triggerFileDownload(activePdfAction.pdfData, activePdfAction.pdfName);
        document.getElementById('pdfActionModal').classList.add('hidden');
      });

      // Side Feedback Modal Controls
      const openFeedbackModal = () => {
        const nameEl = document.getElementById('feedbackNameInput');
        if (nameEl && !nameEl.value && state.userName && state.userName !== 'admin00911') {
          nameEl.value = state.userName;
        }
        document.getElementById('feedbackModal').classList.remove('hidden');
        lucide.createIcons();
      };
      const closeFeedbackModal = () => {
        document.getElementById('feedbackModal').classList.add('hidden');
      };
      document.getElementById('sideFeedbackBtn').addEventListener('click', openFeedbackModal);
      document.getElementById('closeFeedbackBtn').addEventListener('click', closeFeedbackModal);
      document.getElementById('cancelFeedbackBtn').addEventListener('click', closeFeedbackModal);
      document.getElementById('copyFeedbackEmailBtn').addEventListener('click', () => {
        copyTextFallback('gimhanbhashitha77@gmail.com');
        showToast(state.lang === 'si' ? 'ඊමේල් ලිපිනය පිටපත් කරන ලදී!' : 'Copied gimhanbhashitha77@gmail.com!', 'success');
      });
      document.getElementById('feedbackForm').addEventListener('submit', e => {
        e.preventDefault();
        const sender = document.getElementById('feedbackNameInput').value.trim() || 'Student';
        const category = document.getElementById('feedbackTypeSelect').value;
        const msg = document.getElementById('feedbackMsgInput').value.trim();
        if (!msg) return;
        const subject = encodeURIComponent(`[Learn ICT Hub] ${category} from ${sender}`);
        const body = encodeURIComponent(`Name: ${sender}
Category: ${category}

Message:
${msg}`);
        const mailtoUrl = `mailto:gimhanbhashitha77@gmail.com?subject=${subject}&body=${body}`;
        const a = document.createElement('a');
        a.href = mailtoUrl;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        a.remove();
        e.target.reset();
        closeFeedbackModal();
        showToast(state.lang === 'si' ? 'ප්‍රතිචාර ඊමේල් පණිවිඩය සකසන ලදී!' : 'Opening email to gimhanbhashitha77@gmail.com...', 'success');
      });

      // Theme Switcher
      document.getElementById('themeDarkBtn').addEventListener('click', () => applyTheme('dark', true));
      document.getElementById('themeLightBtn').addEventListener('click', () => applyTheme('light', true));

      // Navigation Tabs
      document.querySelectorAll('.nav-tab').forEach(btn => {
        btn.addEventListener('click', () => switchTab(btn.dataset.tab));
      });
      document.getElementById('brandHomeBtn').addEventListener('click', () => switchTab('home'));

      // Hero & Dashboard Quick Links
      document.getElementById('catPastPapersBtn').addEventListener('click', () => switchTab('papers'));
      document.getElementById('catLessonMapsBtn').addEventListener('click', () => switchTab('maps'));
      document.getElementById('catQuickQuizBtn').addEventListener('click', () => startQuiz());
      document.getElementById('catShortNotesBtn').addEventListener('click', () => {
        state.bookmarksOnly = false;
        switchTab('notes');
      });
      document.getElementById('catSavedNotesBtn').addEventListener('click', () => {
        state.bookmarksOnly = true;
        switchTab('notes');
      });
      document.getElementById('heroPapersBtn').addEventListener('click', () => switchTab('papers'));
      document.getElementById('heroMapsBtn').addEventListener('click', () => switchTab('maps'));
      document.getElementById('heroUploadBtn').addEventListener('click', () => {
        if (!state.isAdmin) {
          showToast('Only Admin Mode users can upload PDFs', 'warn');
          return;
        }
        document.getElementById('addNoteModal').classList.remove('hidden');
      });
      document.getElementById('heroSaveHtmlBtn').addEventListener('click', () => {
        if (!state.isAdmin) return;
        saveUpdatedHtmlFile(false);
      });
      document.getElementById('headerSaveHtmlBtn').addEventListener('click', () => {
        if (!state.isAdmin) return;
        saveUpdatedHtmlFile(false);
      });
      document.getElementById('drawerSaveHtmlBtn').addEventListener('click', () => {
        if (!state.isAdmin) return;
        closeMobileDrawer();
        saveUpdatedHtmlFile(false);
      });
      document.getElementById('heroQuizBtn').addEventListener('click', () => startQuiz());

      // Past Paper Filters
      document.getElementById('paperYearFilter').addEventListener('change', e => { state.paperYear = e.target.value; renderPapers(); });
      document.getElementById('paperMediumFilter').addEventListener('change', e => { state.paperMedium = e.target.value; renderPapers(); });
      // Lesson Map Unit Filter
      const mapUnitFilterEl = document.getElementById('mapUnitFilter');
      if (mapUnitFilterEl) {
        mapUnitFilterEl.addEventListener('change', e => {
          state.mapUnitFilter = e.target.value;
          renderLessonMaps();
        });
      }

      // Notes Bookmark Filter
      document.getElementById('filterBookmarkedNotesBtn').addEventListener('click', () => {
        state.bookmarksOnly = !state.bookmarksOnly;
        renderNotes();
      });

      // Quiz Modal Controls
      document.getElementById('closeQuizModalBtn').addEventListener('click', () => {
        document.getElementById('quizModal').classList.add('hidden');
      });
      document.getElementById('quizNextBtn').addEventListener('click', () => {
        document.getElementById('quizModal').classList.add('hidden');
      });

      // Paper Detail Modal
      document.getElementById('closePaperDetailBtn').addEventListener('click', () => {
        document.getElementById('paperDetailModal').classList.add('hidden');
      });

      // Media Viewer Modal
      document.getElementById('mediaFullscreenBtn').addEventListener('click', () => {
        setMediaFullscreen(!isMediaFullscreen);
      });
      document.addEventListener('fullscreenchange', () => {
        const fsEl = document.fullscreenElement;
        const modal = document.getElementById('mediaViewerModal');
        if (!fsEl && isMediaFullscreen && modal && !modal.classList.contains('hidden')) {
          isMediaFullscreen = false;
          syncMediaFullscreenUi();
        }
      });
      document.getElementById('closeMediaViewerBtn').addEventListener('click', () => {
        setMediaFullscreen(false);
        cleanupActivePdfViewer();
        document.getElementById('mediaViewerModal').classList.add('hidden');
        document.getElementById('mediaViewerBody').innerHTML = '';
        if (activeMediaBlobUrl) {
          URL.revokeObjectURL(activeMediaBlobUrl);
          activeMediaBlobUrl = null;
        }
      });

      // Paper File Inputs
      document.getElementById('newPaperPdfFile').addEventListener('change', e => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        readPdfFile(file, (url, name) => {
          pendingPaperUpload.pdfUrl = url;
          pendingPaperUpload.pdfName = name;
          document.getElementById('paperPdfStatus').textContent = `Ready: ${name}`;
        });
      });

      document.getElementById('newPaperImgFile').addEventListener('change', e => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        readImageCompressed(file, dataUrl => {
          pendingPaperUpload.imageData = dataUrl;
          pendingPaperUpload.imageName = file.name;
          document.getElementById('paperImgStatus').textContent = `Ready: ${file.name}`;
          const wrap = document.getElementById('paperImgPreviewWrap');
          const img = document.getElementById('paperImgPreview');
          if (img) img.src = dataUrl;
          if (wrap) wrap.classList.remove('hidden');
        });
      });

      // Add Paper Modal
      const closeAddPaper = () => {
        document.getElementById('addPaperModal').classList.add('hidden');
        resetPendingPaper();
      };
      document.getElementById('openAddPaperModalBtn').addEventListener('click', () => {
        if (!state.isAdmin) {
          showToast('Only Admin Mode users can add Past Paper PDFs', 'warn');
          return;
        }
        document.getElementById('addPaperModal').classList.remove('hidden');
      });
      document.getElementById('closeAddPaperBtn').addEventListener('click', closeAddPaper);
      document.getElementById('cancelAddPaperBtn').addEventListener('click', closeAddPaper);
      document.getElementById('addPaperForm').addEventListener('submit', e => {
        e.preventDefault();
        if (!state.isAdmin) {
          showToast('Only Admin Mode users can add Past Paper PDFs', 'warn');
          closeAddPaper();
          return;
        }
        const title = document.getElementById('newPaperTitle').value.trim();
        const year = document.getElementById('newPaperYear').value.trim();
        const medium = document.getElementById('newPaperMedium').value;
        const topicsRaw = document.getElementById('newPaperTopics').value.trim();
        const textNotes = document.getElementById('newPaperText').value.trim();
        const url = document.getElementById('newPaperUrl').value.trim();
        if (!title) return;

        const highlights = textNotes
          ? textNotes.split('\n').map(s => s.trim()).filter(Boolean)
          : ['Added by you for personal A/L ICT exam practice.'];

        const newPaper = {
          id: 'p-custom-' + Date.now(),
          title,
          year,
          medium,
          parts: ['Custom A/L Paper'],
          topics: topicsRaw ? topicsRaw.split(',').map(s => s.trim()).filter(Boolean) : ['A/L ICT'],
          highlights,
          url,
          pdfData: pendingPaperUpload.pdfUrl,
          pdfName: pendingPaperUpload.pdfName,
          imageData: pendingPaperUpload.imageData,
          imageName: pendingPaperUpload.imageName,
          custom: true
        };
        state.customPapers.unshift(newPaper);
        saveState();
        e.target.reset();
        closeAddPaper();
        markPendingHtmlSave();
        showToast('Past paper added! Add more PDFs or click "Save HTML" when finished.', 'success');
        switchTab('papers');
        renderDashboard();
      });

      // Note File Inputs
      document.getElementById('newNoteImgFile').addEventListener('change', e => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        readImageCompressed(file, dataUrl => {
          pendingNoteUpload.imageData = dataUrl;
          pendingNoteUpload.imageName = file.name;
          document.getElementById('noteImgStatus').textContent = `Ready: ${file.name}`;
          document.getElementById('noteImgPreview').src = dataUrl;
          document.getElementById('noteImgPreviewWrap').classList.remove('hidden');
        });
      });

      document.getElementById('newNotePdfFile').addEventListener('change', e => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        readPdfFile(file, (url, name) => {
          pendingNoteUpload.pdfUrl = url;
          pendingNoteUpload.pdfName = name;
          document.getElementById('notePdfStatus').textContent = `Ready: ${name}`;
        });
      });

      // Lesson Map PDF Input & Bar Actions
      document.getElementById('newMapPdfFile').addEventListener('change', e => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        readPdfFile(file, (url, name) => {
          pendingMapUpload.pdfUrl = url;
          pendingMapUpload.pdfName = name;
          document.getElementById('mapPdfStatus').textContent = `Ready: ${name}`;
        });
      });

      const mapImgInput = document.getElementById('newMapImgFile');
      if (mapImgInput) {
        mapImgInput.addEventListener('change', e => {
          const file = e.target.files && e.target.files[0];
          if (!file) return;
          readImageCompressed(file, dataUrl => {
            pendingMapUpload.imageData = dataUrl;
            pendingMapUpload.imageName = file.name;
            const st = document.getElementById('mapImgStatus');
            if (st) st.textContent = `Ready: ${file.name}`;
            const wrap = document.getElementById('mapImgPreviewWrap');
            const img = document.getElementById('mapImgPreview');
            if (img) img.src = dataUrl;
            if (wrap) wrap.classList.remove('hidden');
          });
        });
      }

      // Add Lesson Map Modal (Admin only)
      const closeAddMap = () => {
        document.getElementById('addMapModal').classList.add('hidden');
        resetPendingMap();
      };
      document.getElementById('openAddMapModalBtn').addEventListener('click', () => {
        if (!state.isAdmin) {
          showToast('Only Admin Mode users can add Lesson Maps', 'warn');
          return;
        }
        document.getElementById('addMapModal').classList.remove('hidden');
      });
      document.getElementById('closeAddMapBtn').addEventListener('click', closeAddMap);
      document.getElementById('cancelAddMapBtn').addEventListener('click', closeAddMap);
      document.getElementById('addMapForm').addEventListener('submit', e => {
        e.preventDefault();
        if (!state.isAdmin) {
          showToast('Only Admin Mode users can add Lesson Maps', 'warn');
          closeAddMap();
          return;
        }
        const unit = document.getElementById('newMapTitle').value.trim();
        const subtitle = document.getElementById('newMapSubtitle').value.trim() || 'Custom A/L ICT Unit';
        const topicsRaw = document.getElementById('newMapTopics').value.trim();
        const tip = document.getElementById('newMapTip').value.trim() || 'Review this topic and practice related past paper questions.';
        if (!unit || !topicsRaw) return;

        const lines = topicsRaw.split('\n').map(x => x.trim()).filter(Boolean);
        const mapId = 'map-custom-' + Date.now();
        const nodes = lines.map((title, i) => ({
          id: `${mapId}-n-${i}`,
          title,
          tag: 'Topic',
          summary: `${title} — ${unit}`,
          points: [title],
          tip
        }));
        const newMap = {
          id: mapId,
          unit,
          grade: 'A/L ICT',
          subtitle,
          noteCategory: 'All',
          pdfData: pendingMapUpload.pdfUrl,
          pdfName: pendingMapUpload.pdfName,
          imageData: pendingMapUpload.imageData,
          imageName: pendingMapUpload.imageName,
          nodes
        };
        state.customMaps.unshift(newMap);
        state.activeMapId = mapId;
        state.activeNodeId = nodes[0].id;
        saveState();
        e.target.reset();
        closeAddMap();
        markPendingHtmlSave();
        showToast('Lesson map added! Add more PDFs or click "Save HTML" when finished.', 'success');
        renderLessonMaps();
        renderDashboard();
      });

      // Add Note Modal (Admin only)
      const closeAddNote = () => {
        document.getElementById('addNoteModal').classList.add('hidden');
        resetPendingNote();
      };
      document.getElementById('openAddNoteModalBtn').addEventListener('click', () => {
        if (!state.isAdmin) {
          showToast('Only Admin Mode users can add Notes & PDFs', 'warn');
          return;
        }
        document.getElementById('addNoteModal').classList.remove('hidden');
      });
      document.getElementById('closeAddNoteBtn').addEventListener('click', closeAddNote);
      document.getElementById('cancelAddNoteBtn').addEventListener('click', closeAddNote);
      document.getElementById('addNoteForm').addEventListener('submit', e => {
        e.preventDefault();
        if (!state.isAdmin) {
          showToast('Only Admin Mode users can add Notes & PDFs', 'warn');
          closeAddNote();
          return;
        }
        const title = document.getElementById('newNoteTitle').value.trim();
        const content = document.getElementById('newNoteContent').value.trim();
        const code = document.getElementById('newNoteCode').value.trim();
        if (!title) return;

        if (!content && !pendingNoteUpload.imageData && !pendingNoteUpload.pdfUrl && !code) {
          showToast('Please add text, an image, or a PDF file', 'warn');
          return;
        }

        const newNote = {
          id: 'n-custom-' + Date.now(),
          title,
          points: content ? content.split('\n').map(s => s.trim()).filter(Boolean) : [],
          code,
          imageData: pendingNoteUpload.imageData,
          imageName: pendingNoteUpload.imageName,
          pdfData: pendingNoteUpload.pdfUrl,
          pdfName: pendingNoteUpload.pdfName,
          custom: true
        };
        state.customNotes.unshift(newNote);
        saveState();
        e.target.reset();
        closeAddNote();
        markPendingHtmlSave();
        showToast('Note / File added! Add more PDFs or click "Save HTML" when finished.', 'success');
        switchTab('notes');
        renderDashboard();
      });

      // Scroll Reveal Animations (Mobile & Desktop)
      let scrollObserver = null;
      const revealInViewport = () => {
        const vh = window.innerHeight || document.documentElement.clientHeight;
        document.querySelectorAll('.scroll-reveal:not(.is-visible)').forEach(el => {
          const rect = el.getBoundingClientRect();
          if (rect.top < vh - 16 && rect.bottom > 0) {
            el.classList.add('is-visible');
            setTimeout(() => { el.style.transitionDelay = ''; }, 700);
            if (scrollObserver) scrollObserver.unobserve(el);
          }
        });
      };

      const setupScrollObserver = () => {
        if (scrollObserver) scrollObserver.disconnect();
        if (!('IntersectionObserver' in window)) {
          document.querySelectorAll('.scroll-reveal').forEach(el => el.classList.add('is-visible'));
          return;
        }
        const isMobile = window.matchMedia('(max-width: 767px)').matches;
        scrollObserver = new IntersectionObserver((entries, obs) => {
          entries.forEach(entry => {
            if (entry.isIntersecting) {
              const el = entry.target;
              el.classList.add('is-visible');
              setTimeout(() => { el.style.transitionDelay = ''; }, 700);
              obs.unobserve(el);
            }
          });
        }, {
          threshold: isMobile ? 0.05 : 0.06,
          rootMargin: isMobile ? '0px 0px -32px 0px' : '0px 0px -20px 0px'
        });
      };

      let scrollRevealRaf = null;
      window.addEventListener('scroll', () => {
        if (scrollRevealRaf) return;
        scrollRevealRaf = requestAnimationFrame(() => {
          scrollRevealRaf = null;
          revealInViewport();
        });
      }, { passive: true });

      const observeScrollAnimations = () => {
        if (!scrollObserver) setupScrollObserver();
        const targets = document.querySelectorAll(
          'main section:not(.hidden) > div, main section:not(.hidden) .glass-card, main section:not(.hidden) .glass-panel, footer'
        );
        let staggerIdx = 0;
        targets.forEach(el => {
          if (el.closest('[id$="Modal"]')) return;
          if (!el.classList.contains('scroll-reveal')) {
            el.classList.add('scroll-reveal');
            el.style.transitionDelay = `${(staggerIdx % 6) * 55}ms`;
            staggerIdx++;
          }
          if (!el.classList.contains('is-visible')) {
            if (scrollObserver) {
              scrollObserver.observe(el);
            } else {
              el.classList.add('is-visible');
            }
          }
        });
        requestAnimationFrame(revealInViewport);
      };

      const origSwitchTab = switchTab;
      switchTab = function(tabName) {
        origSwitchTab(tabName);
        requestAnimationFrame(() => observeScrollAnimations());
      };

      ['papersGrid', 'notesGrid', 'mapsGrid'].forEach(gridId => {
        const grid = document.getElementById(gridId);
        if (grid && 'MutationObserver' in window) {
          new MutationObserver(() => {
            requestAnimationFrame(() => observeScrollAnimations());
          }).observe(grid, { childList: true });
        }
      });

      // Initial Render
      renderAll();
      lucide.createIcons();
      observeScrollAnimations();
    });
  