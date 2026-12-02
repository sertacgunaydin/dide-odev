(() => {
  'use strict';

  /* =========================================================================
     SABİTLER VE VARSAYILANLAR
     ========================================================================= */
  const DEFAULTS = window.APP_DEFAULTS || {
    familyCode: '2026',
    parentPin: '1234',
    studentName: 'Dide Sare',
    parentName: 'Sertaç'
  };

  const DEFAULT_SUBJECTS = [
    'Matematik',
    'Türkçe',
    'Fen Bilimleri',
    'Sosyal Bilgiler',
    'İngilizce',
    'Din Kültürü',
    'Diğer'
  ];

  const SUBJECT_COLOR_MAP = {
    'Matematik': 'subj-mat',
    'Türkçe': 'subj-tur',
    'Fen Bilimleri': 'subj-fen',
    'Sosyal Bilgiler': 'subj-sos',
    'İngilizce': 'subj-ing',
    'Din Kültürü': 'subj-din',
    'Diğer': 'subj-dig'
  };

  const EXTRA_SUBJECT_CLASSES = ['subj-mat', 'subj-tur', 'subj-fen', 'subj-sos', 'subj-ing', 'subj-din'];

  const DEFAULT_SUBJECT_RESOURCES = {
    'Matematik': ['Ders Kitabı', 'Çalışma Defteri', 'Hız Yayınları Soru Bankası', 'Mozaik Soru Bankası'],
    'Türkçe': ['Ders Kitabı', 'Çalışma Defteri', 'Arı Yayınları Atölyem', 'Tudem Soru Bankası'],
    'Fen Bilimleri': ['Ders Kitabı', 'Çalışma Defteri', 'Hız Yayınları Soru Bankası', 'Fenomen Soru Bankası'],
    'Sosyal Bilgiler': ['Ders Kitabı', 'Çalışma Defteri', 'Okyanus Master'],
    'İngilizce': ['Ders Kitabı', 'Çalışma Defteri', 'Kelime Defteri'],
    'Din Kültürü': ['Ders Kitabı', 'Çalışma Defteri'],
    'Diğer': ['Ders Kitabı', 'Çalışma Defteri']
  };

  const DEFAULT_ROUTINES = [
    { id: 'r_bag', label: 'Yarının ders programına göre çantayı hazırladım' },
    { id: 'r_clothes', label: 'Kalemlik ve okul kıyafetlerimi hazırladım' },
    { id: 'r_read', label: '20 dakika kitap okudum' },
    { id: 'r_desk', label: 'Çalışma masamı topladım' },
    { id: 'r_screen', label: 'Telefon / tableti belirlenen yere bıraktım' },
    { id: 'r_sleep', label: 'Dişlerimi fırçaladım ve uyku hazırlığı yaptım' }
  ];

  const QUICK_PARENT_NOTES = [
    'Aferin kızım!',
    'Çok düzenli olmuş',
    'Kontrol edildi',
    'Birlikte tekrar bakalım'
  ];

  const DAY_SHORT_WEEKDAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum'];
  const DAY_FULL_TR = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
  const MONTH_SHORT_TR = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
  const MONTH_FULL_TR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

  const STORAGE_KEY_FAMILY = 'dide_sare_active_family_code';
  const CUSTOM_RESOURCE_VALUE = '__custom__';

  function cloneDefaultMeta() {
    const resCopy = {};
    Object.keys(DEFAULT_SUBJECT_RESOURCES).forEach((k) => {
      resCopy[k] = [...DEFAULT_SUBJECT_RESOURCES[k]];
    });
    return {
      parentPin: DEFAULTS.parentPin,
      subjects: [...DEFAULT_SUBJECTS],
      subjectResources: resCopy,
      routines: DEFAULT_ROUTINES.map((r) => ({ ...r }))
    };
  }

  function normalizeMeta(rawMeta) {
    const fallback = cloneDefaultMeta();
    if (!rawMeta || typeof rawMeta !== 'object') return fallback;

    const subjects = Array.isArray(rawMeta.subjects) && rawMeta.subjects.length
      ? Array.from(new Set(rawMeta.subjects.map((s) => String(s).trim()).filter(Boolean)))
      : fallback.subjects;

    const subjectResources = { ...fallback.subjectResources };
    if (rawMeta.subjectResources && typeof rawMeta.subjectResources === 'object') {
      Object.keys(rawMeta.subjectResources).forEach((subj) => {
        const arr = rawMeta.subjectResources[subj];
        if (Array.isArray(arr)) {
          subjectResources[subj] = Array.from(new Set(arr.map((x) => String(x).trim()).filter(Boolean)));
        }
      });
    }
    subjects.forEach((subj) => {
      if (!Array.isArray(subjectResources[subj])) {
        subjectResources[subj] = ['Ders Kitabı', 'Çalışma Defteri'];
      }
    });

    const routines = Array.isArray(rawMeta.routines) && rawMeta.routines.length
      ? rawMeta.routines
      : fallback.routines;

    return {
      parentPin: rawMeta.parentPin || DEFAULTS.parentPin,
      subjects,
      subjectResources,
      routines
    };
  }

  /* =========================================================================
     TARİH & HAFTA SONU BİRLEŞTİRME YARDIMCILARI
     ========================================================================= */
  function formatDateKey(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function parseDateKey(dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function addDays(dateObj, days) {
    const copy = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
    copy.setDate(copy.getDate() + days);
    return copy;
  }

  function getMondayOfWeek(dateObj) {
    const copy = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
    const day = copy.getDay(); // 0=Paz, 1=Pzt ... 6=Cmt
    const diff = day === 0 ? -6 : 1 - day;
    copy.setDate(copy.getDate() + diff);
    return copy;
  }

  function getTrDayIndex(dateObj) {
    const d = dateObj.getDay();
    return d === 0 ? 6 : d - 1;
  }

  /**
   * Hafta sonu (Cumartesi & Pazar) tek slot olduğu için Pazar tarihini
   * aynı hafta sonunun Cumartesi anahtarına normalize eder.
   */
  function normalizeToSlotDate(dateStr) {
    const d = parseDateKey(dateStr);
    if (d.getDay() === 0) {
      return formatDateKey(addDays(d, -1));
    }
    return dateStr;
  }

  function isWeekendSlot(slotDateStr) {
    const d = parseDateKey(slotDateStr);
    return d.getDay() === 6 || d.getDay() === 0;
  }

  function getSlotMatchingDates(slotDateStr) {
    const normalized = normalizeToSlotDate(slotDateStr);
    if (isWeekendSlot(normalized)) {
      const sat = parseDateKey(normalized);
      const sun = addDays(sat, 1);
      return [formatDateKey(sat), formatDateKey(sun)];
    }
    return [normalized];
  }

  function formatSlotFullTitleTr(slotDateStr) {
    const normalized = normalizeToSlotDate(slotDateStr);
    const d = parseDateKey(normalized);
    if (isWeekendSlot(normalized)) {
      const sun = addDays(d, 1);
      if (d.getMonth() === sun.getMonth()) {
        return `${d.getDate()}–${sun.getDate()} ${MONTH_FULL_TR[d.getMonth()]} Hafta Sonu`;
      }
      return `${d.getDate()} ${MONTH_SHORT_TR[d.getMonth()]} – ${sun.getDate()} ${MONTH_SHORT_TR[sun.getMonth()]} Hafta Sonu`;
    }
    const dayName = DAY_FULL_TR[getTrDayIndex(d)];
    return `${d.getDate()} ${MONTH_FULL_TR[d.getMonth()]} ${dayName}`;
  }

  function formatWeekRangeTr(mondayDate) {
    const sunday = addDays(mondayDate, 6);
    const sameMonth = mondayDate.getMonth() === sunday.getMonth();
    const sameYear = mondayDate.getFullYear() === sunday.getFullYear();

    if (sameMonth) {
      return `${mondayDate.getDate()} – ${sunday.getDate()} ${MONTH_FULL_TR[sunday.getMonth()]} ${sunday.getFullYear()}`;
    }
    if (sameYear) {
      return `${mondayDate.getDate()} ${MONTH_SHORT_TR[mondayDate.getMonth()]} – ${sunday.getDate()} ${MONTH_SHORT_TR[sunday.getMonth()]} ${sunday.getFullYear()}`;
    }
    return `${mondayDate.getDate()} ${MONTH_SHORT_TR[mondayDate.getMonth()]} ${mondayDate.getFullYear()} – ${sunday.getDate()} ${MONTH_SHORT_TR[sunday.getMonth()]} ${sunday.getFullYear()}`;
  }

  function getRelativeSlotTag(slotDateStr) {
    const normalized = normalizeToSlotDate(slotDateStr);
    const todaySlot = normalizeToSlotDate(formatDateKey(new Date()));
    const tomorrowSlot = normalizeToSlotDate(formatDateKey(addDays(new Date(), 1)));
    if (normalized === todaySlot) return isWeekendSlot(normalized) ? 'Bu Hafta Sonu' : 'Bugün';
    if (normalized === tomorrowSlot) return isWeekendSlot(normalized) ? 'Hafta Sonu' : 'Yarın';
    return '';
  }

  function generateId(prefix = 'hw') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* =========================================================================
     UYGULAMA DURUMU (STATE)
     ========================================================================= */
  const todayInitial = new Date();
  const state = {
    role: 'student',
    familyCode: localStorage.getItem(STORAGE_KEY_FAMILY) || DEFAULTS.familyCode,
    syncMode: 'local',
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    hasPendingWrites: false,
    selectedDate: normalizeToSlotDate(formatDateKey(todayInitial)),
    weekStartDate: getMondayOfWeek(todayInitial),
    homeworks: [],
    dailyRoutines: {},
    meta: cloneDefaultMeta(),
    openHomeworkIds: new Set(),
    manageSelectedSubject: 'Matematik',
    editingRoutineId: null,
    report: {
      scope: 'week', // 'week' | 'weekend' | 'date'
      weekStartDate: getMondayOfWeek(todayInitial),
      selectedDate: normalizeToSlotDate(formatDateKey(todayInitial))
    },
    pinBuffer: '',
    deferredInstallPrompt: null
  };

  let db = null;
  let unsubscribes = [];

  /* =========================================================================
     DOM REFERANSLARI
     ========================================================================= */
  const el = {
    metaThemeColor: document.getElementById('metaThemeColor'),
    syncDot: document.getElementById('syncDot'),
    syncStatusText: document.getElementById('syncStatusText'),
    openReportHeaderBtn: document.getElementById('openReportHeaderBtn'),
    installPwaBtn: document.getElementById('installPwaBtn'),
    openSettingsBtn: document.getElementById('openSettingsBtn'),
    openRoomModalBtn: document.getElementById('openRoomModalBtn'),

    // Ufak Oda Modalı
    roomModal: document.getElementById('roomModal'),
    quickRoomCodeInput: document.getElementById('quickRoomCodeInput'),
    saveQuickRoomCodeBtn: document.getElementById('saveQuickRoomCodeBtn'),

    studentRoleBtn: document.getElementById('studentRoleBtn'),
    parentRoleBtn: document.getElementById('parentRoleBtn'),
    parentBanner: document.getElementById('parentBanner'),
    openReportBannerBtn: document.getElementById('openReportBannerBtn'),
    exitParentModeBtn: document.getElementById('exitParentModeBtn'),

    prevWeekBtn: document.getElementById('prevWeekBtn'),
    nextWeekBtn: document.getElementById('nextWeekBtn'),
    goTodayBtn: document.getElementById('goTodayBtn'),
    weekRangeLabel: document.getElementById('weekRangeLabel'),
    weekGrid: document.getElementById('weekGrid'),

    selectedDayTitle: document.getElementById('selectedDayTitle'),
    selectedDayTag: document.getElementById('selectedDayTag'),
    metricHw: document.getElementById('metricHw'),
    metricBag: document.getElementById('metricBag'),
    metricRoutine: document.getElementById('metricRoutine'),
    openAddHwBtn: document.getElementById('openAddHwBtn'),
    fabAddHwBtn: document.getElementById('fabAddHwBtn'),

    hwCountLabel: document.getElementById('hwCountLabel'),
    homeworkList: document.getElementById('homeworkList'),

    routineProgressLabel: document.getElementById('routineProgressLabel'),
    routineProgressBar: document.getElementById('routineProgressBar'),
    routineList: document.getElementById('routineList'),
    manageRoutinesShortcutBtn: document.getElementById('manageRoutinesShortcutBtn'),

    // Ödev Modalı
    homeworkModal: document.getElementById('homeworkModal'),
    hwModalTitle: document.getElementById('hwModalTitle'),
    homeworkForm: document.getElementById('homeworkForm'),
    hwEditId: document.getElementById('hwEditId'),
    quickTodayBtn: document.getElementById('quickTodayBtn'),
    quickTomorrowBtn: document.getElementById('quickTomorrowBtn'),
    targetDateStrip: document.getElementById('targetDateStrip'),
    hwDateInput: document.getElementById('hwDateInput'),
    openCatalogFromFormBtn: document.getElementById('openCatalogFromFormBtn'),
    subjectChips: document.getElementById('subjectChips'),
    hwSubjectInput: document.getElementById('hwSubjectInput'),
    selectedSubjectResourceLabel: document.getElementById('selectedSubjectResourceLabel'),
    hwResourceSelect: document.getElementById('hwResourceSelect'),
    hwBookInput: document.getElementById('hwBookInput'),
    hwDetailsInput: document.getElementById('hwDetailsInput'),
    hwInBagInput: document.getElementById('hwInBagInput'),
    bagCheckBoxLabel: document.getElementById('bagCheckBoxLabel'),
    bagStatusPreview: document.getElementById('bagStatusPreview'),
    hwSubmitBtn: document.getElementById('hwSubmitBtn'),

    // PIN Modalı
    pinModal: document.getElementById('pinModal'),
    pinDots: document.getElementById('pinDots'),
    pinErrorMsg: document.getElementById('pinErrorMsg'),
    pinKeypad: document.getElementById('pinKeypad'),

    // Ayarlar Modalı
    settingsModal: document.getElementById('settingsModal'),
    manageResourceSubjectSelect: document.getElementById('manageResourceSubjectSelect'),
    newResourceNameInput: document.getElementById('newResourceNameInput'),
    addResourceToSubjectBtn: document.getElementById('addResourceToSubjectBtn'),
    subjectResourcesList: document.getElementById('subjectResourcesList'),
    newSubjectNameInput: document.getElementById('newSubjectNameInput'),
    addNewSubjectBtn: document.getElementById('addNewSubjectBtn'),
    manageSubjectsList: document.getElementById('manageSubjectsList'),

    familyCodeInput: document.getElementById('familyCodeInput'),
    saveFamilyCodeBtn: document.getElementById('saveFamilyCodeBtn'),
    syncInfoBox: document.getElementById('syncInfoBox'),
    parentPinLockedNotice: document.getElementById('parentPinLockedNotice'),
    parentPinControls: document.getElementById('parentPinControls'),
    newPinInput: document.getElementById('newPinInput'),
    saveNewPinBtn: document.getElementById('saveNewPinBtn'),
    routineManagerCard: document.getElementById('routineManagerCard'),
    newRoutineInput: document.getElementById('newRoutineInput'),
    addRoutineItemBtn: document.getElementById('addRoutineItemBtn'),
    manageRoutineList: document.getElementById('manageRoutineList'),

    // Rapor Modalı (Sadece Veli)
    reportModal: document.getElementById('reportModal'),
    reportWeekNav: document.getElementById('reportWeekNav'),
    reportPrevWeekBtn: document.getElementById('reportPrevWeekBtn'),
    reportNextWeekBtn: document.getElementById('reportNextWeekBtn'),
    reportWeekLabel: document.getElementById('reportWeekLabel'),
    reportDatePickerRow: document.getElementById('reportDatePickerRow'),
    reportDateInput: document.getElementById('reportDateInput'),
    reportDayQuickChips: document.getElementById('reportDayQuickChips'),
    reportPreviewContent: document.getElementById('reportPreviewContent'),
    downloadReportPngBtn: document.getElementById('downloadReportPngBtn'),

    toastContainer: document.getElementById('toastContainer')
  };

  /* =========================================================================
     TOAST BİLDİRİMİ
     ========================================================================= */
  function showToast(message, type = 'info') {
    const div = document.createElement('div');
    div.className = `toast ${type}`;
    div.textContent = message;
    el.toastContainer.appendChild(div);
    setTimeout(() => {
      div.style.opacity = '0';
      div.style.transition = 'opacity 0.2s ease';
      setTimeout(() => div.remove(), 220);
    }, 2400);
  }

  /* =========================================================================
     VERİ KATMANI (FIREBASE FIRESTORE + LOCALSTORAGE FALLBACK)
     ========================================================================= */
  function getLocalRoomKey(code = state.familyCode) {
    return `dide_sare_room_${code}`;
  }

  function readLocalRoom(code = state.familyCode) {
    try {
      const raw = localStorage.getItem(getLocalRoomKey(code));
      if (!raw) {
        return {
          homeworks: [],
          dailyRoutines: {},
          meta: cloneDefaultMeta()
        };
      }
      const parsed = JSON.parse(raw);
      return {
        homeworks: Array.isArray(parsed.homeworks) ? parsed.homeworks : [],
        dailyRoutines: parsed.dailyRoutines && typeof parsed.dailyRoutines === 'object' ? parsed.dailyRoutines : {},
        meta: normalizeMeta(parsed.meta)
      };
    } catch (err) {
      console.error('Yerel veri okunamadı:', err);
      return {
        homeworks: [],
        dailyRoutines: {},
        meta: cloneDefaultMeta()
      };
    }
  }

  function writeLocalRoom(code = state.familyCode) {
    try {
      const payload = {
        homeworks: state.homeworks,
        dailyRoutines: state.dailyRoutines,
        meta: state.meta,
        updatedAt: Date.now()
      };
      localStorage.setItem(getLocalRoomKey(code), JSON.stringify(payload));
    } catch (err) {
      console.error('Yerel veri kaydedilemedi:', err);
    }
  }

  function initFirebaseIfConfigured() {
    if (
      typeof window.isFirebaseConfigured === 'function' &&
      window.isFirebaseConfigured() &&
      window.firebase &&
      typeof window.firebase.firestore === 'function'
    ) {
      try {
        if (!window.firebase.apps.length) {
          window.firebase.initializeApp(window.FIREBASE_CONFIG);
        }
        db = window.firebase.firestore();
        db.enablePersistence({ synchronizeTabs: true }).catch(() => {});
        state.syncMode = 'firebase';
        return true;
      } catch (err) {
        console.warn('Firebase başlatılamadı, yerel moda geçiliyor:', err);
        db = null;
        state.syncMode = 'local';
        return false;
      }
    }
    db = null;
    state.syncMode = 'local';
    return false;
  }

  function clearFirestoreListeners() {
    unsubscribes.forEach((fn) => {
      try {
        if (typeof fn === 'function') fn();
      } catch (_) {}
    });
    unsubscribes = [];
  }

  function updateSyncStatusUI() {
    if (state.syncMode === 'firebase') {
      if (!state.isOnline) {
        el.syncDot.className = 'sync-dot local';
        el.syncStatusText.textContent = state.hasPendingWrites
          ? "Çevrimdışı · Wi-Fi'de gönderilecek"
          : 'Çevrimdışı Mod (Hazır)';
        el.syncInfoBox.innerHTML =
          "<strong>Çevrimdışı Mod:</strong> İnternet olmasa da ödev ve rutin girebilirsiniz. Telefon Wi-Fi'ye bağlandığı anda veriler otomatik olarak diğer telefona aktarılır.";
      } else if (state.hasPendingWrites) {
        el.syncDot.className = 'sync-dot local';
        el.syncStatusText.textContent = 'Senkronize ediliyor...';
        el.syncInfoBox.innerHTML =
          '<strong>Senkronize Ediliyor:</strong> Bekleyen veriler buluta aktarılıyor...';
      } else {
        el.syncDot.className = 'sync-dot online';
        el.syncStatusText.textContent = 'Bulut Senkron (Canlı)';
        el.syncInfoBox.innerHTML =
          "<strong>Firebase Firestore Aktif:</strong> İki telefon anlık senkronize olur; internet yokken girilen veriler Wi-Fi'ye bağlanınca otomatik aktarılır.";
      }
    } else {
      el.syncDot.className = 'sync-dot local';
      el.syncStatusText.textContent = 'Yerel Mod (Bu Cihaz)';
      el.syncInfoBox.innerHTML =
        '<strong>Yerel Mod (localStorage):</strong> Veriler şu an bu cihazda saklanıyor. İki telefon arası anlık senkronizasyon için <code>firebase-config.js</code> dosyasını doldurmanız yeterlidir.';
    }
  }

  function connectToFamilyRoom(newCode) {
    const cleanCode = String(newCode || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
    if (!cleanCode) {
      showToast('Geçerli bir Aile Kodu girin.', 'error');
      return;
    }

    clearFirestoreListeners();
    state.familyCode = cleanCode;
    localStorage.setItem(STORAGE_KEY_FAMILY, cleanCode);

    if (state.syncMode === 'firebase' && db) {
      const familyRef = db.collection('families').doc(cleanCode);

      const unsubMeta = familyRef.onSnapshot(
        (docSnap) => {
          if (docSnap.exists) {
            state.meta = normalizeMeta(docSnap.data());
          } else {
            state.meta = cloneDefaultMeta();
            familyRef.set(state.meta, { merge: true }).catch(() => {});
          }
          ensureValidManageSubject();
          renderAll();
        },
        (err) => {
          console.error('Firestore meta hatası:', err);
          fallbackToLocal('Firebase erişim hatası! Yerel moda geçildi.');
        }
      );

      const unsubHw = familyRef
        .collection('homeworks')
        .orderBy('createdAt', 'asc')
        .onSnapshot(
          { includeMetadataChanges: true },
          (snap) => {
            state.homeworks = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
            state.hasPendingWrites = Boolean(snap.metadata && snap.metadata.hasPendingWrites);
            updateSyncStatusUI();
            renderAll();
          },
          (err) => {
            console.error('Firestore ödev hatası:', err);
            fallbackToLocal('Firestore bağlantı hatası. Yerel moda geçildi.');
          }
        );

      const unsubRoutines = familyRef.collection('dailyRoutines').onSnapshot(
        { includeMetadataChanges: true },
        (snap) => {
          const map = {};
          snap.docs.forEach((doc) => {
            const data = doc.data() || {};
            map[doc.id] = data.checks || {};
          });
          state.dailyRoutines = map;
          if (snap.metadata && snap.metadata.hasPendingWrites) {
            state.hasPendingWrites = true;
            updateSyncStatusUI();
          }
          renderAll();
        },
        (err) => {
          console.error('Firestore rutin hatası:', err);
        }
      );

      unsubscribes.push(unsubMeta, unsubHw, unsubRoutines);
      updateSyncStatusUI();
      renderAll();
    } else {
      const localData = readLocalRoom(cleanCode);
      state.homeworks = localData.homeworks;
      state.dailyRoutines = localData.dailyRoutines;
      state.meta = localData.meta;
      ensureValidManageSubject();
      updateSyncStatusUI();
      renderAll();
    }
  }

  function fallbackToLocal(reason) {
    clearFirestoreListeners();
    state.syncMode = 'local';
    const localData = readLocalRoom(state.familyCode);
    state.homeworks = localData.homeworks;
    state.dailyRoutines = localData.dailyRoutines;
    state.meta = localData.meta;
    ensureValidManageSubject();
    updateSyncStatusUI();
    renderAll();
    if (reason) showToast(reason, 'error');
  }

  function ensureValidManageSubject() {
    if (!state.meta.subjects.includes(state.manageSelectedSubject)) {
      state.manageSelectedSubject = state.meta.subjects[0] || 'Matematik';
    }
  }

  /* =========================================================================
     CRUD İŞLEMLERİ (ÇEVRİMDIŞI ANLIK YAZMA + WI-FI'DE OTOMATİK SENKRON)
     ========================================================================= */
  function fireFirestoreWrite(promise) {
    if (!promise || typeof promise.catch !== 'function') return;
    promise.catch((err) => {
      console.error('Firestore yazma hatası:', err);
    });
  }

  async function saveMetaChanges(partialMeta) {
    state.meta = normalizeMeta({ ...state.meta, ...partialMeta });
    ensureValidManageSubject();
    if (state.syncMode === 'firebase' && db) {
      fireFirestoreWrite(db.collection('families').doc(state.familyCode).set(state.meta, { merge: true }));
      renderAll();
    } else {
      writeLocalRoom();
      renderAll();
    }
  }

  async function ensureResourceSavedForSubject(subjectName, resourceName) {
    const cleanSubj = String(subjectName || '').trim();
    const cleanRes = String(resourceName || '').trim();
    if (!cleanSubj || !cleanRes) return;

    const currentMap = { ...(state.meta.subjectResources || {}) };
    const list = Array.isArray(currentMap[cleanSubj]) ? [...currentMap[cleanSubj]] : [];
    const exists = list.some((r) => r.toLowerCase() === cleanRes.toLowerCase());
    if (!exists) {
      list.push(cleanRes);
      currentMap[cleanSubj] = list;
      await saveMetaChanges({ subjectResources: currentMap });
    }
  }

  async function upsertHomework(hw) {
    // Hafta sonu ise tekil Cumartesi anahtarıyla kaydet
    const normalizedHw = { ...hw, date: normalizeToSlotDate(hw.date) };

    await ensureResourceSavedForSubject(normalizedHw.subject, normalizedHw.book);

    if (state.syncMode === 'firebase' && db) {
      // Çevrimdışıyken UI'ı bekletmeden IndexedDB'ye anında yazar; Wi-Fi gelince buluta gönderir
      fireFirestoreWrite(
        db
          .collection('families')
          .doc(state.familyCode)
          .collection('homeworks')
          .doc(normalizedHw.id)
          .set(normalizedHw, { merge: true })
      );
    } else {
      const idx = state.homeworks.findIndex((item) => item.id === normalizedHw.id);
      if (idx >= 0) {
        state.homeworks[idx] = { ...state.homeworks[idx], ...normalizedHw };
      } else {
        state.homeworks.push(normalizedHw);
      }
      writeLocalRoom();
      renderAll();
    }
  }

  async function patchHomework(hwId, changes) {
    const existing = state.homeworks.find((h) => h.id === hwId);
    if (!existing) return;

    const payload = { ...changes, updatedAt: Date.now() };
    if (payload.date) {
      payload.date = normalizeToSlotDate(payload.date);
    }
    if (payload.subject && payload.book) {
      await ensureResourceSavedForSubject(payload.subject, payload.book);
    }

    if (state.syncMode === 'firebase' && db) {
      fireFirestoreWrite(
        db
          .collection('families')
          .doc(state.familyCode)
          .collection('homeworks')
          .doc(hwId)
          .update(payload)
      );
    } else {
      const idx = state.homeworks.findIndex((h) => h.id === hwId);
      if (idx >= 0) {
        state.homeworks[idx] = { ...state.homeworks[idx], ...payload };
        writeLocalRoom();
        renderAll();
      }
    }
  }

  async function removeHomework(hwId) {
    state.openHomeworkIds.delete(hwId);
    if (state.syncMode === 'firebase' && db) {
      fireFirestoreWrite(
        db
          .collection('families')
          .doc(state.familyCode)
          .collection('homeworks')
          .doc(hwId)
          .delete()
      );
    } else {
      state.homeworks = state.homeworks.filter((h) => h.id !== hwId);
      writeLocalRoom();
      renderAll();
    }
  }

  async function toggleRoutineCheck(slotDateStr, routineId) {
    const key = normalizeToSlotDate(slotDateStr);
    const currentDayChecks = { ...(state.dailyRoutines[key] || {}) };
    currentDayChecks[routineId] = !currentDayChecks[routineId];

    if (state.syncMode === 'firebase' && db) {
      fireFirestoreWrite(
        db
          .collection('families')
          .doc(state.familyCode)
          .collection('dailyRoutines')
          .doc(key)
          .set({ checks: currentDayChecks, updatedAt: Date.now() }, { merge: true })
      );
    } else {
      state.dailyRoutines[key] = currentDayChecks;
      writeLocalRoom();
      renderAll();
    }
  }

  /* =========================================================================
     ROL YÖNETİMİ VE PIN KONTROLÜ
     ========================================================================= */
  function setRole(newRole) {
    state.role = newRole;
    document.body.setAttribute('data-role', newRole);

    const isParent = newRole === 'parent';
    el.studentRoleBtn.classList.toggle('active', !isParent);
    el.studentRoleBtn.setAttribute('aria-selected', String(!isParent));
    el.parentRoleBtn.classList.toggle('active', isParent);
    el.parentRoleBtn.setAttribute('aria-selected', String(isParent));
    el.parentBanner.classList.toggle('hidden', !isParent);
    el.openReportHeaderBtn.classList.toggle('hidden', !isParent);
    el.openSettingsBtn.classList.toggle('hidden', !isParent);
    el.openCatalogFromFormBtn.classList.toggle('hidden', !isParent);
    el.manageRoutinesShortcutBtn.classList.toggle('hidden', !isParent);

    if (!isParent) {
      closeModal('reportModal');
      closeModal('settingsModal');
    }

    el.metaThemeColor.setAttribute('content', isParent ? '#131B2B' : '#EDAFB8');

    renderAll();
  }

  function openPinModal() {
    state.pinBuffer = '';
    updatePinDotsUI();
    el.pinErrorMsg.classList.add('hidden');
    openModal('pinModal');
  }

  function updatePinDotsUI() {
    const dots = el.pinDots.querySelectorAll('.pin-dot');
    dots.forEach((dot, idx) => {
      dot.classList.toggle('filled', idx < state.pinBuffer.length);
    });
  }

  function handlePinDigit(digit) {
    if (state.pinBuffer.length >= 4) return;
    el.pinErrorMsg.classList.add('hidden');
    state.pinBuffer += digit;
    updatePinDotsUI();

    if (state.pinBuffer.length === 4) {
      const expectedPin = String(state.meta.parentPin || DEFAULTS.parentPin);
      if (state.pinBuffer === expectedPin) {
        closeModal('pinModal');
        setRole('parent');
        showToast('Veli Kontrol Modu açıldı.', 'success');
      } else {
        el.pinErrorMsg.classList.remove('hidden');
        el.pinDots.classList.remove('shake');
        void el.pinDots.offsetWidth;
        el.pinDots.classList.add('shake');
        setTimeout(() => {
          state.pinBuffer = '';
          updatePinDotsUI();
        }, 360);
      }
    }
  }

  /* =========================================================================
     RENDER: HAFTALIK TAKVİM (PZT-CUM + TEK HAFTA SONU)
     ========================================================================= */
  function getSlotHomeworks(slotDateStr) {
    const matchingKeys = getSlotMatchingDates(slotDateStr);
    return state.homeworks
      .filter((h) => matchingKeys.includes(h.date))
      .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  }

  function getSlotSummary(slotDateStr) {
    const list = getSlotHomeworks(slotDateStr);
    const total = list.length;
    const approved = list.filter((h) => h.parentApproved).length;
    const doneWaiting = list.filter((h) => h.studentDone && !h.parentApproved).length;
    const pending = list.filter((h) => !h.studentDone && !h.parentApproved).length;
    const bagMissing = list.filter((h) => !h.inBag && !h.parentApproved).length;
    return { list, total, approved, doneWaiting, pending, bagMissing };
  }

  function renderCalendar() {
    const todaySlotKey = normalizeToSlotDate(formatDateKey(new Date()));
    el.weekRangeLabel.textContent = formatWeekRangeTr(state.weekStartDate);

    const currentWeekMonday = formatDateKey(getMondayOfWeek(new Date()));
    const shownWeekMonday = formatDateKey(state.weekStartDate);
    const isTodayFocused = currentWeekMonday === shownWeekMonday && state.selectedDate === todaySlotKey;
    el.goTodayBtn.classList.toggle('hidden', isTodayFocused);

    const slots = [];
    // Pazartesi - Cuma (5 gün)
    for (let i = 0; i < 5; i++) {
      const d = addDays(state.weekStartDate, i);
      slots.push({
        key: formatDateKey(d),
        label: DAY_SHORT_WEEKDAYS[i],
        numText: String(d.getDate()),
        isWeekend: false
      });
    }
    // Cumartesi + Pazar (Tek birleşik Hafta Sonu slotu)
    const sat = addDays(state.weekStartDate, 5);
    const sun = addDays(state.weekStartDate, 6);
    slots.push({
      key: formatDateKey(sat),
      label: 'H.Sonu',
      numText: `${sat.getDate()}–${sun.getDate()}`,
      isWeekend: true
    });

    el.weekGrid.innerHTML = slots
      .map((slot) => {
        const isToday = slot.key === todaySlotKey;
        const isSelected = slot.key === state.selectedDate;
        const summary = getSlotSummary(slot.key);

        let dotsHtml = '<div class="day-dots-row"></div>';
        let badgeHtml = '';

        if (summary.total > 0) {
          const dots = summary.list.slice(0, 4).map((hw) => {
            if (hw.parentApproved) return '<i class="day-dot approved"></i>';
            if (hw.studentDone) return '<i class="day-dot done"></i>';
            return '<i class="day-dot pending"></i>';
          });
          dotsHtml = `<div class="day-dots-row">${dots.join('')}</div>`;

          let badgeCls = 'status-pending';
          let badgeText = `0/${summary.total}`;
          if (summary.approved === summary.total) {
            badgeCls = 'status-approved';
            badgeText = `${summary.approved}/${summary.total}`;
          } else if (summary.doneWaiting > 0 || summary.approved > 0) {
            badgeCls = 'status-done';
            badgeText = `${summary.approved + summary.doneWaiting}/${summary.total}`;
          }
          badgeHtml = `<span class="day-count-badge ${badgeCls}">${badgeText}</span>`;
        }

        const bagFlagHtml = summary.bagMissing > 0
          ? '<span class="day-bag-flag" title="Çantaya konmamış ödev var"></span>'
          : '';

        return `
          <button
            type="button"
            class="day-cell ${slot.isWeekend ? 'is-weekend' : ''} ${isToday ? 'is-today' : ''} ${isSelected ? 'is-selected' : ''}"
            data-date="${slot.key}"
            aria-pressed="${isSelected}"
          >
            ${bagFlagHtml}
            <span class="day-name">${slot.label}</span>
            <span class="day-num">${slot.numText}</span>
            <div class="day-indicators">
              ${dotsHtml}
              ${badgeHtml}
            </div>
          </button>
        `;
      })
      .join('');
  }

  /* =========================================================================
     RENDER: SEÇİLİ GÜN ÖZETİ, AKORDİYON ÖDEV KARTLARI VE RUTİNLER
     ========================================================================= */
  function renderSelectedDayHeader() {
    el.selectedDayTitle.textContent = formatSlotFullTitleTr(state.selectedDate);
    const relTag = getRelativeSlotTag(state.selectedDate);
    if (relTag) {
      el.selectedDayTag.textContent = relTag;
      el.selectedDayTag.classList.remove('hidden');
    } else {
      el.selectedDayTag.classList.add('hidden');
    }

    const summary = getSlotSummary(state.selectedDate);
    const inBagCount = summary.list.filter((h) => h.inBag).length;
    const completedHwCount = summary.list.filter((h) => h.studentDone || h.parentApproved).length;

    const routines = state.meta.routines || DEFAULT_ROUTINES;
    const routineKey = normalizeToSlotDate(state.selectedDate);
    const dayChecks = state.dailyRoutines[routineKey] || {};
    const checkedRoutines = routines.filter((r) => Boolean(dayChecks[r.id])).length;

    el.metricHw.textContent = `Ödev: ${completedHwCount}/${summary.total}`;
    el.metricHw.className = `metric-chip ${summary.total > 0 && summary.approved === summary.total ? 'ok' : ''}`;

    el.metricBag.textContent = `Çanta: ${inBagCount}/${summary.total}`;
    el.metricBag.className = `metric-chip ${summary.bagMissing > 0 ? 'warn' : summary.total > 0 ? 'ok' : ''}`;

    el.metricRoutine.textContent = `Rutin: ${checkedRoutines}/${routines.length}`;
    el.metricRoutine.className = `metric-chip ${routines.length > 0 && checkedRoutines === routines.length ? 'ok' : ''}`;
  }

  function getSubjectClass(subjectName) {
    if (SUBJECT_COLOR_MAP[subjectName]) return SUBJECT_COLOR_MAP[subjectName];
    let hash = 0;
    for (let i = 0; i < subjectName.length; i++) {
      hash = (hash * 31 + subjectName.charCodeAt(i)) % EXTRA_SUBJECT_CLASSES.length;
    }
    return EXTRA_SUBJECT_CLASSES[Math.abs(hash)] || 'subj-dig';
  }

  function renderHomeworks() {
    const list = getSlotHomeworks(state.selectedDate);
    el.hwCountLabel.textContent = `${list.length} ödev`;

    if (list.length === 0) {
      el.homeworkList.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
              <rect x="3" y="4" width="18" height="18" rx="4" ry="4"></rect>
              <line x1="16" y1="2" x2="16" y2="6"></line>
              <line x1="8" y1="2" x2="8" y2="6"></line>
              <line x1="3" y1="10" x2="21" y2="10"></line>
            </svg>
          </div>
          <h4>Bu gün için kayıtlı ödev yok</h4>
          <p>Yeni bir ödev eklemek için aşağıdaki butona dokunabilirsin.</p>
          <button type="button" class="btn-primary" id="emptyAddHwBtn">+ Bu Güne Ödev Ekle</button>
        </div>
      `;
      const emptyBtn = document.getElementById('emptyAddHwBtn');
      if (emptyBtn) {
        emptyBtn.addEventListener('click', () => openHomeworkModal());
      }
      return;
    }

    const isParent = state.role === 'parent';

    el.homeworkList.innerHTML = list
      .map((hw) => {
        const isOpen = state.openHomeworkIds.has(hw.id);
        const statusCls = hw.parentApproved
          ? 'status-approved'
          : hw.studentDone
          ? 'status-done'
          : 'status-pending';

        const statusLabel = hw.parentApproved
          ? 'Veli Onaylı'
          : hw.studentDone
          ? 'Onay Bekliyor'
          : 'Bekliyor';

        const statusPillCls = hw.parentApproved
          ? 'approved'
          : hw.studentDone
          ? 'done'
          : 'pending';

        const canEditOrDelete = isParent || !hw.parentApproved;

        const miniBagHtml = hw.inBag
          ? '<span class="mini-bag-tag ready">Çantada</span>'
          : '<span class="mini-bag-tag missing">Çanta Eksik</span>';

        const bagStripHtml = hw.inBag
          ? `<div class="bag-alert-strip ready">
               <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><polyline points="20 6 9 17 4 12"></polyline></svg>
               <span>Çantada hazır</span>
             </div>`
          : `<div class="bag-alert-strip missing">
               <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
               <span>Çantada değil — okul çıkışında ekle!</span>
             </div>`;

        let parentNoteHtml = '';
        if (isParent) {
          const quickChips = QUICK_PARENT_NOTES.map(
            (n) => `<button type="button" class="quick-note-chip" data-action="quick-note" data-id="${hw.id}" data-note="${escapeHtml(n)}">${escapeHtml(n)}</button>`
          ).join('');
          parentNoteHtml = `
            <div class="parent-note-editor">
              <div class="quick-note-chips">${quickChips}</div>
              <div class="note-input-row">
                <input
                  type="text"
                  class="note-input"
                  id="noteInput_${hw.id}"
                  value="${escapeHtml(hw.parentNote || '')}"
                  placeholder="Veli geri bildirim / kontrol notu yaz..."
                  maxlength="160"
                />
                <button type="button" class="note-save-btn" data-action="save-note" data-id="${hw.id}">Kaydet</button>
              </div>
            </div>
          `;
        } else if (hw.parentNote && hw.parentNote.trim()) {
          parentNoteHtml = `
            <div class="parent-note-display">
              <strong>${escapeHtml(DEFAULTS.parentName)} (Veli Notu)</strong>
              <span>${escapeHtml(hw.parentNote)}</span>
            </div>
          `;
        }

        const actionsHtml = canEditOrDelete
          ? `
            <div class="hw-card-actions">
              <button type="button" class="card-icon-btn" data-action="edit-hw" data-id="${hw.id}" title="Düzenle" aria-label="Ödevi Düzenle">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <path d="M12 20h9"></path>
                  <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4Z"></path>
                </svg>
              </button>
              <button type="button" class="card-icon-btn danger" data-action="delete-hw" data-id="${hw.id}" title="Sil" aria-label="Ödevi Sil">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <polyline points="3 6 5 6 21 6"></polyline>
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
                  <path d="M10 11v6M14 11v6"></path>
                </svg>
              </button>
            </div>
          `
          : `
            <div class="hw-card-actions">
              <span class="card-icon-btn" title="Veli onaylı ödev silinemez">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <rect x="3" y="11" width="18" height="11" rx="2"></rect>
                  <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
                </svg>
              </span>
            </div>
          `;

        return `
          <article class="hw-card ${statusCls} ${isOpen ? 'is-open' : ''}">
            <button
              type="button"
              class="hw-accordion-header"
              data-action="toggle-hw-card"
              data-id="${hw.id}"
              aria-expanded="${isOpen}"
            >
              <div class="hw-header-left">
                <div class="hw-badges">
                  <span class="subject-badge ${getSubjectClass(hw.subject)}">${escapeHtml(hw.subject)}</span>
                  <span class="status-pill ${statusPillCls}">${statusLabel}</span>
                  ${miniBagHtml}
                </div>
                <h4 class="hw-header-title">${escapeHtml(hw.book)}</h4>
              </div>
              <span class="hw-header-chevron">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                  <polyline points="6 9 12 15 18 9"></polyline>
                </svg>
              </span>
            </button>

            <div class="hw-accordion-body">
              <div class="hw-detail-row">
                <p class="hw-details">${escapeHtml(hw.details)}</p>
                ${actionsHtml}
              </div>

              ${bagStripHtml}

              <div class="hw-stepper" role="group" aria-label="Ödev Durum Adımları">
                <button
                  type="button"
                  class="step-btn step-bag ${hw.inBag ? 'active' : 'warn'} ${!isParent && hw.parentApproved ? 'locked' : ''}"
                  data-action="toggle-bag"
                  data-id="${hw.id}"
                >
                  <span>1. Çantada</span>
                </button>
                <span class="step-arrow">›</span>
                <button
                  type="button"
                  class="step-btn step-done ${hw.studentDone ? 'active' : ''} ${!isParent && hw.parentApproved ? 'locked' : ''}"
                  data-action="toggle-done"
                  data-id="${hw.id}"
                >
                  <span>2. Yaptım</span>
                </button>
                <span class="step-arrow">›</span>
                <button
                  type="button"
                  class="step-btn step-approved ${hw.parentApproved ? 'active' : ''} ${!isParent ? 'locked' : ''}"
                  data-action="toggle-approve"
                  data-id="${hw.id}"
                >
                  <span>3. ${hw.parentApproved ? 'Onaylı' : 'Veli Onayı'}</span>
                </button>
              </div>

              ${parentNoteHtml}
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderRoutines() {
    const routines = state.meta.routines || DEFAULT_ROUTINES;
    const routineKey = normalizeToSlotDate(state.selectedDate);
    const dayChecks = state.dailyRoutines[routineKey] || {};
    const completed = routines.filter((r) => Boolean(dayChecks[r.id])).length;
    const pct = routines.length > 0 ? Math.round((completed / routines.length) * 100) : 0;

    el.routineProgressLabel.textContent = `${completed} / ${routines.length}`;
    el.routineProgressBar.style.width = `${pct}%`;

    el.routineList.innerHTML = routines
      .map((item) => {
        const isChecked = Boolean(dayChecks[item.id]);
        return `
          <button
            type="button"
            class="routine-item ${isChecked ? 'checked' : ''}"
            data-routine-id="${escapeHtml(item.id)}"
            aria-pressed="${isChecked}"
          >
            <span class="routine-checkbox">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                <polyline points="20 6 9 17 4 12"></polyline>
              </svg>
            </span>
            <span class="routine-label">${escapeHtml(item.label)}</span>
          </button>
        `;
      })
      .join('');
  }

  /* =========================================================================
     AYARLAR MODALI: DERS VE KAYNAK YÖNETİMİ
     ========================================================================= */
  function renderSettingsModalContent() {
    el.familyCodeInput.value = state.familyCode;
    updateSyncStatusUI();

    // 1. Dersler dropdown ve kaynaklar listesi
    ensureValidManageSubject();
    const subjects = state.meta.subjects || DEFAULT_SUBJECTS;

    el.manageResourceSubjectSelect.innerHTML = subjects
      .map(
        (s) => `<option value="${escapeHtml(s)}" ${s === state.manageSelectedSubject ? 'selected' : ''}>${escapeHtml(s)}</option>`
      )
      .join('');

    const resources = (state.meta.subjectResources && state.meta.subjectResources[state.manageSelectedSubject]) || [];
    if (resources.length === 0) {
      el.subjectResourcesList.innerHTML = '<span class="settings-desc">Bu ders için henüz kaynak eklenmedi.</span>';
    } else {
      el.subjectResourcesList.innerHTML = resources
        .map(
          (res) => `
            <span class="manage-tag-pill">
              <span>${escapeHtml(res)}</span>
              <button type="button" data-remove-resource="${escapeHtml(res)}" title="Kaynağı sil">✕</button>
            </span>
          `
        )
        .join('');
    }

    // 2. Ders listesi etiketleri
    el.manageSubjectsList.innerHTML = subjects
      .map(
        (subj) => `
          <span class="manage-tag-pill">
            <span>${escapeHtml(subj)}</span>
            <button type="button" data-remove-subject="${escapeHtml(subj)}" title="Dersi sil">✕</button>
          </span>
        `
      )
      .join('');

    // 3. Veli PIN kontrolü (PIN sadece Veli modunda değiştirilir)
    const isParent = state.role === 'parent';
    el.parentPinLockedNotice.classList.toggle('hidden', isParent);
    el.parentPinControls.classList.toggle('hidden', !isParent);

    // 4. Akşam rutinleri ekleme / düzenleme / silme listesi (her zaman erişilebilir)
    const routines = state.meta.routines || DEFAULT_ROUTINES;
    el.manageRoutineList.innerHTML = routines
      .map((r) => {
        if (state.editingRoutineId === r.id) {
          return `
            <li class="manage-routine-row">
              <input
                type="text"
                class="routine-edit-input"
                id="editRoutineInput_${escapeHtml(r.id)}"
                value="${escapeHtml(r.label)}"
                maxlength="80"
              />
              <div class="manage-routine-actions">
                <button type="button" class="routine-edit-save-btn" data-save-routine="${escapeHtml(r.id)}">Kaydet</button>
                <button type="button" class="routine-edit-cancel-btn" data-cancel-routine-edit="1">İptal</button>
              </div>
            </li>
          `;
        }
        return `
          <li class="manage-routine-row">
            <span class="manage-routine-row-text">${escapeHtml(r.label)}</span>
            <div class="manage-routine-actions">
              <button type="button" class="card-icon-btn" data-edit-routine="${escapeHtml(r.id)}" title="Rutini Düzenle" aria-label="Rutini Düzenle">✎</button>
              <button type="button" class="card-icon-btn danger" data-remove-routine="${escapeHtml(r.id)}" title="Rutini Sil" aria-label="Rutini Sil">✕</button>
            </div>
          </li>
        `;
      })
      .join('');
  }

  function openSettingsAccordion(targetAccId = null) {
    const all = el.settingsModal.querySelectorAll('.settings-accordion');
    all.forEach((acc) => {
      acc.classList.toggle('is-open', Boolean(targetAccId) && acc.id === targetAccId);
    });
  }

  function renderAll() {
    renderCalendar();
    renderSelectedDayHeader();
    renderHomeworks();
    renderRoutines();
    if (!el.settingsModal.classList.contains('hidden')) {
      renderSettingsModalContent();
    }
    if (!el.reportModal.classList.contains('hidden') && state.role === 'parent') {
      renderReportUI();
    }
  }

  /* =========================================================================
     ÖDEV EKLEME / DÜZENLEME MODALI (HAFTA SONU TEK SLOT + DERSE GÖRE KAYNAK)
     ========================================================================= */
  function buildTargetDateStrip(activeSlotDateStr, extraAllowedDate = null) {
    const today = new Date();
    const seen = new Set();
    const slotList = [];

    // Bugünden itibaren 7 gün ileri — hafta sonu tek slot olarak tekilleştirilir
    for (let offset = 0; offset <= 7; offset++) {
      const rawDate = addDays(today, offset);
      const slotKey = normalizeToSlotDate(formatDateKey(rawDate));
      if (!seen.has(slotKey)) {
        seen.add(slotKey);
        slotList.push(slotKey);
      }
    }

    if (extraAllowedDate) {
      const normExtra = normalizeToSlotDate(extraAllowedDate);
      if (!seen.has(normExtra)) {
        slotList.unshift(normExtra);
      }
    }

    const normActive = normalizeToSlotDate(activeSlotDateStr);
    const chosenSlot = slotList.includes(normActive) ? normActive : slotList[0];
    el.hwDateInput.value = chosenSlot;

    el.targetDateStrip.innerHTML = slotList
      .map((slotKey) => {
        const d = parseDateKey(slotKey);
        const weekend = isWeekendSlot(slotKey);
        let topText = DAY_SHORT_WEEKDAYS[getTrDayIndex(d)] || '';
        let bottomText = `${d.getDate()} ${MONTH_SHORT_TR[d.getMonth()]}`;

        if (weekend) {
          const sun = addDays(d, 1);
          topText = 'H.Sonu';
          bottomText = `${d.getDate()}–${sun.getDate()} ${MONTH_SHORT_TR[d.getMonth()]}`;
        }

        const active = slotKey === chosenSlot;
        return `
          <button type="button" class="date-choice-chip ${active ? 'active' : ''}" data-target-date="${slotKey}">
            <span>${topText}</span>
            <strong>${bottomText}</strong>
          </button>
        `;
      })
      .join('');

    updateQuickDateButtonsState(chosenSlot);
  }

  function updateQuickDateButtonsState(selectedSlotKey) {
    const todaySlot = normalizeToSlotDate(formatDateKey(new Date()));
    const tomorrowSlot = normalizeToSlotDate(formatDateKey(addDays(new Date(), 1)));
    el.quickTodayBtn.classList.toggle('active', selectedSlotKey === todaySlot);
    el.quickTomorrowBtn.classList.toggle('active', selectedSlotKey === tomorrowSlot);
  }

  function renderSubjectChips(activeSubject) {
    const subjects = state.meta.subjects || DEFAULT_SUBJECTS;
    const chosen = subjects.includes(activeSubject) ? activeSubject : subjects[0];
    el.hwSubjectInput.value = chosen;

    el.subjectChips.innerHTML = subjects
      .map(
        (subj) => `
          <button
            type="button"
            class="subject-chip ${subj === chosen ? 'active' : ''}"
            data-subject="${escapeHtml(subj)}"
          >
            ${escapeHtml(subj)}
          </button>
        `
      )
      .join('');

    return chosen;
  }

  function renderResourceDropdownForSubject(subjectName, preferredBook = '') {
    el.selectedSubjectResourceLabel.textContent = `${subjectName} kaynakları`;
    const resources = (state.meta.subjectResources && state.meta.subjectResources[subjectName]) || [];

    let optionsHtml = '';
    if (resources.length === 0) {
      optionsHtml = `<option value="${CUSTOM_RESOURCE_VALUE}" selected>+ Yeni kaynak adı yaz...</option>`;
    } else {
      optionsHtml = resources
        .map((r) => `<option value="${escapeHtml(r)}">${escapeHtml(r)}</option>`)
        .join('');
      optionsHtml += `<option value="${CUSTOM_RESOURCE_VALUE}">+ Başka / yeni bir kaynak yaz...</option>`;
    }

    el.hwResourceSelect.innerHTML = optionsHtml;

    if (preferredBook) {
      const exactMatch = resources.find((r) => r.toLowerCase() === preferredBook.toLowerCase());
      if (exactMatch) {
        el.hwResourceSelect.value = exactMatch;
        el.hwBookInput.value = exactMatch;
        el.hwBookInput.classList.add('hidden');
        el.hwBookInput.required = false;
      } else {
        el.hwResourceSelect.value = CUSTOM_RESOURCE_VALUE;
        el.hwBookInput.value = preferredBook;
        el.hwBookInput.classList.remove('hidden');
        el.hwBookInput.required = true;
      }
    } else if (resources.length > 0) {
      el.hwResourceSelect.value = resources[0];
      el.hwBookInput.value = resources[0];
      el.hwBookInput.classList.add('hidden');
      el.hwBookInput.required = false;
    } else {
      el.hwResourceSelect.value = CUSTOM_RESOURCE_VALUE;
      el.hwBookInput.value = '';
      el.hwBookInput.classList.remove('hidden');
      el.hwBookInput.required = true;
    }
  }

  function updateBagCheckboxPreview() {
    const checked = el.hwInBagInput.checked;
    el.bagCheckBoxLabel.classList.toggle('is-checked', checked);
    el.bagStatusPreview.textContent = checked ? 'Çantaya Kondu' : 'Çantada Değil';
  }

  function openHomeworkModal(editHw = null) {
    el.homeworkForm.reset();

    if (editHw) {
      el.hwModalTitle.textContent = 'Ödevi Düzenle';
      el.hwSubmitBtn.textContent = 'Değişiklikleri Kaydet';
      el.hwEditId.value = editHw.id;
      buildTargetDateStrip(editHw.date, editHw.date);
      const activeSubj = renderSubjectChips(editHw.subject);
      renderResourceDropdownForSubject(activeSubj, editHw.book || '');
      el.hwDetailsInput.value = editHw.details || '';
      el.hwInBagInput.checked = Boolean(editHw.inBag);
    } else {
      el.hwModalTitle.textContent = 'Yeni Ödev Ekle';
      el.hwSubmitBtn.textContent = 'Ödevi Kaydet';
      el.hwEditId.value = '';
      buildTargetDateStrip(state.selectedDate);
      const firstSubj = (state.meta.subjects && state.meta.subjects[0]) || 'Matematik';
      const activeSubj = renderSubjectChips(firstSubj);
      renderResourceDropdownForSubject(activeSubj, '');
      el.hwInBagInput.checked = false;
    }

    updateBagCheckboxPreview();
    openModal('homeworkModal');
  }

  /* =========================================================================
     MODAL AÇMA / KAPAMA
     ========================================================================= */
  function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    modal.classList.remove('hidden');
    modal.scrollTop = 0;
    const body = modal.querySelector('.modal-body');
    if (body) body.scrollTop = 0;
    document.body.style.overflow = 'hidden';
  }

  function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    modal.classList.add('hidden');
    const anyOpen = document.querySelector('.modal-backdrop:not(.hidden)');
    if (!anyOpen) {
      document.body.style.overflow = '';
    }
  }

  /* =========================================================================
     VELİ RAPORU (HAFTALIK / HAFTA SONU / TARİH SEÇİMİ + PNG RESİM İNDİRME)
     ========================================================================= */
  function openReportModal() {
    if (state.role !== 'parent') {
      showToast('Raporu yalnızca Veli Kontrol Modu (Sertaç) alabilir.', 'error');
      return;
    }
    state.report.scope = 'week';
    state.report.weekStartDate = new Date(
      state.weekStartDate.getFullYear(),
      state.weekStartDate.getMonth(),
      state.weekStartDate.getDate()
    );
    state.report.selectedDate = state.selectedDate;
    renderReportUI();
    openModal('reportModal');
  }

  function buildReportSlots() {
    const scope = state.report.scope;
    const monday = state.report.weekStartDate;

    if (scope === 'weekend') {
      const sat = addDays(monday, 5);
      const sun = addDays(monday, 6);
      const key = formatDateKey(sat);
      return {
        periodTitle: formatSlotFullTitleTr(key),
        periodTag: 'Hafta Sonu',
        fileSuffix: `haftasonu-${key}`,
        slots: [{ key, shortLabel: 'H.S.', fullLabel: formatSlotFullTitleTr(key), sat, sun }]
      };
    }

    if (scope === 'date') {
      const rawDate = state.report.selectedDate || formatDateKey(new Date());
      const slotKey = normalizeToSlotDate(rawDate);
      const isWk = isWeekendSlot(slotKey);
      return {
        periodTitle: formatSlotFullTitleTr(slotKey),
        periodTag: isWk ? 'Hafta Sonu' : 'Seçili Gün',
        fileSuffix: slotKey,
        slots: [{ key: slotKey, shortLabel: isWk ? 'H.S.' : DAY_SHORT_WEEKDAYS[getTrDayIndex(parseDateKey(slotKey))], fullLabel: formatSlotFullTitleTr(slotKey) }]
      };
    }

    // Tüm Hafta (Pzt - Paz; hafta sonu birleşik)
    const slots = [];
    for (let i = 0; i < 5; i++) {
      const d = addDays(monday, i);
      const key = formatDateKey(d);
      slots.push({
        key,
        shortLabel: DAY_SHORT_WEEKDAYS[i],
        fullLabel: formatSlotFullTitleTr(key)
      });
    }
    const satKey = formatDateKey(addDays(monday, 5));
    slots.push({
      key: satKey,
      shortLabel: 'H.S.',
      fullLabel: formatSlotFullTitleTr(satKey)
    });

    return {
      periodTitle: formatWeekRangeTr(monday),
      periodTag: 'Haftalık Rapor',
      fileSuffix: `hafta-${formatDateKey(monday)}`,
      slots
    };
  }

  function buildReportDataset() {
    const info = buildReportSlots();
    const routines = state.meta.routines || DEFAULT_ROUTINES;

    let totalHw = 0;
    let doneHw = 0;
    let approvedHw = 0;
    let pendingHw = 0;
    let routineDone = 0;
    const routineTotal = info.slots.length * routines.length;

    const slotDetails = info.slots.map((slot) => {
      const hws = getSlotHomeworks(slot.key);
      totalHw += hws.length;
      hws.forEach((h) => {
        if (h.parentApproved) {
          approvedHw += 1;
          doneHw += 1;
        } else if (h.studentDone) {
          doneHw += 1;
        } else {
          pendingHw += 1;
        }
      });

      const checks = state.dailyRoutines[slot.key] || {};
      const slotRoutineDone = routines.filter((r) => Boolean(checks[r.id])).length;
      routineDone += slotRoutineDone;

      return {
        ...slot,
        homeworks: hws,
        routineChecks: checks,
        routineDone: slotRoutineDone,
        routineTotal: routines.length
      };
    });

    const routinePct = routineTotal > 0 ? Math.round((routineDone / routineTotal) * 100) : 0;

    return {
      ...info,
      routines,
      slotDetails,
      stats: {
        totalHw,
        doneHw,
        approvedHw,
        pendingHw,
        routineDone,
        routineTotal,
        routinePct
      }
    };
  }

  function renderReportUI() {
    if (state.role !== 'parent') return;
    const scope = state.report.scope;

    // Sekme aktifliği
    el.reportModal.querySelectorAll('[data-report-scope]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.reportScope === scope);
    });

    el.reportWeekNav.classList.toggle('hidden', scope === 'date');
    el.reportDatePickerRow.classList.toggle('hidden', scope !== 'date');
    el.reportWeekLabel.textContent = formatWeekRangeTr(state.report.weekStartDate);
    el.reportDateInput.value = state.report.selectedDate;

    // Tarih seçimi için aktif haftanın hızlı gün çipleri
    if (scope === 'date') {
      const monday = state.report.weekStartDate;
      const chips = [];
      for (let i = 0; i < 5; i++) {
        const d = addDays(monday, i);
        const k = formatDateKey(d);
        chips.push({ key: k, label: `${DAY_SHORT_WEEKDAYS[i]} ${d.getDate()}` });
      }
      const sat = addDays(monday, 5);
      const sun = addDays(monday, 6);
      chips.push({ key: formatDateKey(sat), label: `H.Sonu ${sat.getDate()}–${sun.getDate()}` });

      const activeKey = normalizeToSlotDate(state.report.selectedDate);
      el.reportDayQuickChips.innerHTML = chips
        .map(
          (c) => `<button type="button" class="report-day-chip ${c.key === activeKey ? 'active' : ''}" data-report-quick-date="${c.key}">${c.label}</button>`
        )
        .join('');
    }

    const data = buildReportDataset();
    const todayFormatted = formatSlotFullTitleTr(formatDateKey(new Date()));

    // Ödev blokları
    const slotsWithOrAll = data.slotDetails.filter((s) => data.slotDetails.length === 1 || s.homeworks.length > 0);
    let hwHtml = '';
    if (data.stats.totalHw === 0) {
      hwHtml = '<p class="settings-desc" style="padding:8px 0;">Seçili dönemde kayıtlı ödev bulunmuyor.</p>';
    } else {
      hwHtml = slotsWithOrAll
        .map((slot) => {
          const rows = slot.homeworks
            .map((hw) => {
              const stCls = hw.parentApproved ? 'approved' : hw.studentDone ? 'done' : 'pending';
              const stTxt = hw.parentApproved ? 'Veli Onaylı ✓' : hw.studentDone ? 'Yaptı (Onay Bekliyor)' : 'Yapılmadı';
              const bagTxt = hw.inBag ? 'Çantada' : 'Çantada değil';
              const noteHtml = hw.parentNote
                ? `<div class="report-hw-note">Veli Notu: ${escapeHtml(hw.parentNote)}</div>`
                : '';
              return `
                <div class="report-hw-row">
                  <div class="report-hw-main">
                    <div class="report-hw-subj">${escapeHtml(hw.subject)} — ${escapeHtml(hw.book)}</div>
                    <div class="report-hw-desc">${escapeHtml(hw.details)} · <span>${bagTxt}</span></div>
                    ${noteHtml}
                  </div>
                  <span class="report-status-tag ${stCls}">${stTxt}</span>
                </div>
              `;
            })
            .join('');

          return `
            <div class="report-day-group">
              <div class="report-day-group-head">
                <span>${escapeHtml(slot.fullLabel)}</span>
                <span>${slot.homeworks.length} ödev</span>
              </div>
              ${rows}
            </div>
          `;
        })
        .join('');
    }

    // Akşam rutinleri tablosu
    let routineTableHtml = '';
    if (data.slotDetails.length === 1) {
      const onlySlot = data.slotDetails[0];
      const rows = data.routines
        .map((r) => {
          const ok = Boolean(onlySlot.routineChecks[r.id]);
          return `
            <tr>
              <td>${escapeHtml(r.label)}</td>
              <td class="${ok ? 'r-mark-ok' : 'r-mark-no'}">${ok ? '✓ Yapıldı' : '— Yapılmadı'}</td>
            </tr>
          `;
        })
        .join('');
      routineTableHtml = `
        <table class="report-routine-table">
          <thead>
            <tr><th>Akşam Rutini</th><th style="width:105px;">Durum</th></tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      `;
    } else {
      const headCols = data.slotDetails.map((s) => `<th>${escapeHtml(s.shortLabel)}</th>`).join('');
      const bodyRows = data.routines
        .map((r) => {
          const cells = data.slotDetails
            .map((s) => {
              const ok = Boolean(s.routineChecks[r.id]);
              return `<td class="${ok ? 'r-mark-ok' : 'r-mark-no'}">${ok ? '✓' : '·'}</td>`;
            })
            .join('');
          return `<tr><td>${escapeHtml(r.label)}</td>${cells}</tr>`;
        })
        .join('');
      routineTableHtml = `
        <table class="report-routine-table">
          <thead>
            <tr><th>Akşam Rutini</th>${headCols}</tr>
          </thead>
          <tbody>${bodyRows}</tbody>
        </table>
      `;
    }

    el.reportPreviewContent.innerHTML = `
      <div class="report-doc-header">
        <div>
          <h4>${escapeHtml(DEFAULTS.studentName)} — Ödev ve Rutin Raporu</h4>
          <p class="report-doc-sub">${escapeHtml(data.periodTitle)} · Hazırlanma: ${escapeHtml(todayFormatted)}</p>
        </div>
        <span class="report-period-badge">${escapeHtml(data.periodTag)}</span>
      </div>

      <div class="report-summary-grid">
        <div class="report-stat-box">
          <span class="report-stat-num">${data.stats.totalHw}</span>
          <span class="report-stat-lbl">Toplam Ödev</span>
        </div>
        <div class="report-stat-box ok">
          <span class="report-stat-num">${data.stats.doneHw}</span>
          <span class="report-stat-lbl">Yapılan</span>
        </div>
        <div class="report-stat-box ${data.stats.pendingHw > 0 ? 'warn' : ''}">
          <span class="report-stat-num">${data.stats.pendingHw}</span>
          <span class="report-stat-lbl">Yapılmayan</span>
        </div>
        <div class="report-stat-box ok">
          <span class="report-stat-num">%${data.stats.routinePct}</span>
          <span class="report-stat-lbl">Rutin (${data.stats.routineDone}/${data.stats.routineTotal})</span>
        </div>
      </div>

      <div>
        <h5 class="report-block-title">
          <span>Ödev Durumu</span>
          <span style="font-size:11.5px; color:var(--text-muted);">Onaylı: ${data.stats.approvedHw}/${data.stats.totalHw}</span>
        </h5>
        ${hwHtml}
      </div>

      <div>
        <h5 class="report-block-title">
          <span>Akşam Rutinleri</span>
          <span style="font-size:11.5px; color:var(--text-muted);">${data.stats.routineDone}/${data.stats.routineTotal}</span>
        </h5>
        ${routineTableHtml}
      </div>
    `;
  }

  /* Yüksek Çözünürlüklü Canvas PNG Rapor Çizici */
  function drawRoundedRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function wrapCanvasText(ctx, text, maxWidth) {
    const words = String(text || '').split(/\s+/);
    const lines = [];
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
    return lines.length ? lines : [''];
  }

  function exportReportAsPng() {
    if (state.role !== 'parent') {
      showToast('Raporu sadece Veli Kontrol Modu indirebilir.', 'error');
      return;
    }

    const data = buildReportDataset();
    // 9:16 Mobil Dikey Format (540x960 @2x => 1080x1920 Full HD)
    const W = 540;
    const MIN_H = 960;
    const OUTER_M = 14;
    const PAD = 30;
    const INNER = W - PAD * 2;
    const SCALE = 2;

    const measureCanvas = document.createElement('canvas');
    const mCtx = measureCanvas.getContext('2d');

    const activeSlots = data.slotDetails.filter((s) => data.slotDetails.length === 1 || s.homeworks.length > 0);
    const measuredGroups = activeSlots.map((slot) => {
      const rows = slot.homeworks.map((hw) => {
        const stTxt = hw.parentApproved ? 'Veli Onaylı ✓' : hw.studentDone ? 'Yaptı' : 'Yapılmadı';
        mCtx.font = '800 11.5px "Nunito", "Segoe UI", sans-serif';
        const pillW = mCtx.measureText(stTxt).width + 20;
        const titleMaxW = INNER - 28 - pillW - 10;

        mCtx.font = '800 14.5px "Nunito", "Segoe UI", sans-serif';
        const titleLines = wrapCanvasText(mCtx, `${hw.subject} — ${hw.book}`, Math.max(180, titleMaxW));

        mCtx.font = '600 13px "Nunito", "Segoe UI", sans-serif';
        const bagTxt = hw.inBag ? 'Çantada' : 'Çantada değil';
        const descLines = wrapCanvasText(mCtx, `${hw.details}  ·  ${bagTxt}`, INNER - 28);

        mCtx.font = 'italic 600 12px "Nunito", "Segoe UI", sans-serif';
        const noteLines = hw.parentNote
          ? wrapCanvasText(mCtx, `Veli Notu: ${hw.parentNote}`, INNER - 28)
          : [];

        const rowH =
          14 +
          titleLines.length * 19 +
          4 +
          descLines.length * 17 +
          (noteLines.length ? noteLines.length * 16 + 4 : 0) +
          12;

        return { hw, stTxt, pillW, titleLines, descLines, noteLines, rowH };
      });
      const groupH = 36 + (rows.length ? rows.reduce((acc, r) => acc + r.rowH, 0) : 44);
      return { slot, rows, groupH };
    });

    // Akşam rutinleri satır yüksekliklerini ölç (2 satıra kadar sığdır)
    const isSingleSlot = data.slotDetails.length === 1;
    const colAreaW = isSingleSlot ? 128 : 222;
    const colW = colAreaW / data.slotDetails.length;
    const labelAreaW = INNER - colAreaW;

    mCtx.font = '600 12.5px "Nunito", "Segoe UI", sans-serif';
    const measuredRoutines = data.routines.map((routine) => {
      const lines = wrapCanvasText(mCtx, routine.label, labelAreaW - 20).slice(0, 2);
      const rowH = Math.max(34, lines.length * 16 + 16);
      return { routine, lines, rowH };
    });

    // Toplam içerik yüksekliği hesabı
    let contentH = PAD;
    contentH += 104; // Başlık kartı
    contentH += 16;
    contentH += 152; // 2x2 Özet kutuları (70*2 + 12 gap)
    contentH += 24;
    contentH += 24; // "Ödev Durumu" başlığı
    if (data.stats.totalHw === 0) {
      contentH += 56;
    } else {
      measuredGroups.forEach((g) => {
        contentH += g.groupH + 10;
      });
    }
    contentH += 16;
    contentH += 24; // "Akşam Rutinleri" başlığı
    const routineTableH = 34 + measuredRoutines.reduce((acc, r) => acc + r.rowH, 0);
    contentH += routineTableH;
    contentH += 44; // Alt imza alanı
    contentH += PAD;

    const totalH = Math.max(MIN_H, Math.ceil(contentH));

    // Asıl yüksek çözünürlüklü 9:16 canvas
    const canvas = document.createElement('canvas');
    canvas.width = W * SCALE;
    canvas.height = totalH * SCALE;
    const ctx = canvas.getContext('2d');
    ctx.scale(SCALE, SCALE);

    // Arka plan (Veli Paleti #F1F7F6 / #CFEAE0 / #2F4A63 / #131B2B)
    ctx.fillStyle = '#F1F7F6';
    ctx.fillRect(0, 0, W, totalH);

    // Ana beyaz kart
    drawRoundedRect(ctx, OUTER_M, OUTER_M, W - OUTER_M * 2, totalH - OUTER_M * 2, 14);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#C5DDD5';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    let y = PAD;

    // Üst Başlık Kartı (Dikey Mobil Tasarım)
    drawRoundedRect(ctx, PAD, y, INNER, 102, 10);
    ctx.fillStyle = '#CFEAE0';
    ctx.fill();

    // Dönem rozeti (sol üst)
    ctx.font = '800 11.5px "Nunito", "Segoe UI", sans-serif';
    const tagW = ctx.measureText(data.periodTag).width + 22;
    drawRoundedRect(ctx, PAD + 16, y + 14, tagW, 24, 6);
    ctx.fillStyle = '#131B2B';
    ctx.fill();
    ctx.fillStyle = '#CFEAE0';
    ctx.textAlign = 'center';
    ctx.fillText(data.periodTag, PAD + 16 + tagW / 2, y + 30);

    // Hazırlanma tarihi (sağ üst)
    const createdStr = formatSlotFullTitleTr(formatDateKey(new Date()));
    ctx.textAlign = 'right';
    ctx.fillStyle = '#2F4A63';
    ctx.font = '700 11.5px "Nunito", "Segoe UI", sans-serif';
    ctx.fillText(createdStr, PAD + INNER - 16, y + 30);
    ctx.textAlign = 'left';

    // Başlık & dönem
    ctx.fillStyle = '#131B2B';
    ctx.font = '800 20px "Nunito", "Segoe UI", sans-serif';
    ctx.fillText(`${DEFAULTS.studentName} — Ödev & Rutin`, PAD + 16, y + 64);

    ctx.fillStyle = '#2F4A63';
    ctx.font = '700 13.5px "Nunito", "Segoe UI", sans-serif';
    ctx.fillText(data.periodTitle, PAD + 16, y + 86);

    y += 118;

    // 2x2 Özet Kutuları (Telefonda çok net ve ferah)
    const statsCards = [
      { num: String(data.stats.totalHw), lbl: 'Toplam Ödev', bg: '#FAF6F3', bd: '#DEDBD2', numCol: '#4A5759' },
      { num: String(data.stats.doneHw), lbl: `Yapılan (Onaylı: ${data.stats.approvedHw})`, bg: '#E9F9EF', bd: '#7AD19D', numCol: '#1E874B' },
      { num: String(data.stats.pendingHw), lbl: 'Yapılmayan', bg: data.stats.pendingHw > 0 ? '#FFEDF0' : '#FAF6F3', bd: data.stats.pendingHw > 0 ? '#F5A3AE' : '#DEDBD2', numCol: data.stats.pendingHw > 0 ? '#D94152' : '#4A5759' },
      { num: `%${data.stats.routinePct}`, lbl: `Akşam Rutini (${data.stats.routineDone}/${data.stats.routineTotal})`, bg: '#FFF8DB', bd: '#F2CE63', numCol: '#B87B00' }
    ];
    const gap = 10;
    const cardW = (INNER - gap) / 2;
    const cardH = 68;
    statsCards.forEach((sc, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cx = PAD + col * (cardW + gap);
      const cy = y + row * (cardH + gap);

      drawRoundedRect(ctx, cx, cy, cardW, cardH, 13);
      ctx.fillStyle = sc.bg;
      ctx.fill();
      ctx.strokeStyle = sc.bd;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = sc.numCol;
      ctx.font = '800 24px "Nunito", "Segoe UI", sans-serif';
      ctx.fillText(sc.num, cx + cardW / 2, cy + 34);

      ctx.fillStyle = '#5D6A6C';
      ctx.font = '700 12px "Nunito", "Segoe UI", sans-serif';
      ctx.fillText(sc.lbl, cx + cardW / 2, cy + 54);
    });
    ctx.textAlign = 'left';

    y += cardH * 2 + gap + 24;

    // Ödev Durumu Başlık
    ctx.fillStyle = '#4A5759';
    ctx.font = '800 16px "Nunito", "Segoe UI", sans-serif';
    ctx.fillText('Ödev Durumu', PAD, y);
    y += 12;

    if (data.stats.totalHw === 0) {
      drawRoundedRect(ctx, PAD, y, INNER, 48, 12);
      ctx.fillStyle = '#FAF6F3';
      ctx.fill();
      ctx.fillStyle = '#849092';
      ctx.font = '600 13.5px "Nunito", "Segoe UI", sans-serif';
      ctx.fillText('Seçili dönemde kayıtlı ödev bulunmuyor.', PAD + 14, y + 29);
      y += 58;
    } else {
      measuredGroups.forEach((g) => {
        drawRoundedRect(ctx, PAD, y, INNER, g.groupH, 12);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = '#DEDBD2';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Gün başlık bandı
        drawRoundedRect(ctx, PAD, y, INNER, 34, 12);
        ctx.fillStyle = '#F4F2EC';
        ctx.fill();
        ctx.fillRect(PAD, y + 22, INNER, 12);

        ctx.fillStyle = '#4A5759';
        ctx.font = '800 13.5px "Nunito", "Segoe UI", sans-serif';
        ctx.fillText(g.slot.fullLabel, PAD + 14, y + 22);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#849092';
        ctx.font = '700 12px "Nunito", "Segoe UI", sans-serif';
        ctx.fillText(`${g.slot.homeworks.length} ödev`, PAD + INNER - 14, y + 22);
        ctx.textAlign = 'left';

        let ry = y + 34;
        g.rows.forEach((row, rIdx) => {
          if (rIdx > 0) {
            ctx.beginPath();
            ctx.moveTo(PAD + 12, ry);
            ctx.lineTo(PAD + INNER - 12, ry);
            ctx.strokeStyle = '#EFECE6';
            ctx.lineWidth = 1;
            ctx.stroke();
          }

          // Durum rozeti sağ üstte (Kırmızı -> Sarı -> Yeşil)
          const hw = row.hw;
          const stBg = hw.parentApproved ? '#22A05B' : hw.studentDone ? '#EAB308' : '#D94152';
          const stCol = hw.parentApproved ? '#FFFFFF' : hw.studentDone ? '#3D2B00' : '#FFFFFF';
          drawRoundedRect(ctx, PAD + INNER - row.pillW - 12, ry + 10, row.pillW, 24, 6);
          ctx.fillStyle = stBg;
          ctx.fill();
          ctx.fillStyle = stCol;
          ctx.font = '800 11.5px "Nunito", "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(row.stTxt, PAD + INNER - row.pillW / 2 - 12, ry + 26);
          ctx.textAlign = 'left';

          // Başlık satırları
          let ty = ry + 25;
          ctx.fillStyle = '#3B4648';
          ctx.font = '800 14.5px "Nunito", "Segoe UI", sans-serif';
          row.titleLines.forEach((ln) => {
            ctx.fillText(ln, PAD + 14, ty);
            ty += 19;
          });

          // Detay ve çanta bilgisi
          ty += 2;
          ctx.fillStyle = '#5D6A6C';
          ctx.font = '600 13px "Nunito", "Segoe UI", sans-serif';
          row.descLines.forEach((ln) => {
            ctx.fillText(ln, PAD + 14, ty);
            ty += 17;
          });

          // Veli notu
          if (row.noteLines.length) {
            ty += 3;
            ctx.fillStyle = '#849092';
            ctx.font = 'italic 600 12px "Nunito", "Segoe UI", sans-serif';
            row.noteLines.forEach((ln) => {
              ctx.fillText(ln, PAD + 14, ty);
              ty += 16;
            });
          }

          ry += row.rowH;
        });

        y += g.groupH + 10;
      });
    }

    y += 14;

    // Akşam Rutinleri Başlık
    ctx.fillStyle = '#4A5759';
    ctx.font = '800 16px "Nunito", "Segoe UI", sans-serif';
    ctx.fillText('Akşam Rutinleri', PAD, y);
    y += 12;

    // Rutin Tablosu
    drawRoundedRect(ctx, PAD, y, INNER, routineTableH, 12);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#DEDBD2';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    drawRoundedRect(ctx, PAD, y, INNER, 34, 12);
    ctx.fillStyle = '#F4F2EC';
    ctx.fill();
    ctx.fillRect(PAD, y + 22, INNER, 12);

    ctx.fillStyle = '#4A5759';
    ctx.font = '800 12.5px "Nunito", "Segoe UI", sans-serif';
    ctx.fillText('Rutin', PAD + 12, y + 22);

    ctx.textAlign = 'center';
    data.slotDetails.forEach((s, idx) => {
      const cx = PAD + labelAreaW + idx * colW + colW / 2;
      ctx.fillText(isSingleSlot ? 'Durum' : s.shortLabel, cx, y + 22);
    });
    ctx.textAlign = 'left';

    let rY = y + 34;
    measuredRoutines.forEach((mr, rIdx) => {
      if (rIdx > 0) {
        ctx.beginPath();
        ctx.moveTo(PAD, rY);
        ctx.lineTo(PAD + INNER, rY);
        ctx.strokeStyle = '#EFECE6';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      ctx.fillStyle = '#3B4648';
      ctx.font = '600 12.5px "Nunito", "Segoe UI", sans-serif';
      const startTextY = rY + (mr.rowH - (mr.lines.length - 1) * 16) / 2 + 4;
      mr.lines.forEach((ln, lIdx) => {
        ctx.fillText(ln, PAD + 12, startTextY + lIdx * 16);
      });

      ctx.textAlign = 'center';
      const midY = rY + mr.rowH / 2 + 5;
      data.slotDetails.forEach((s, idx) => {
        const ok = Boolean(s.routineChecks[mr.routine.id]);
        const cx = PAD + labelAreaW + idx * colW + colW / 2;
        if (isSingleSlot) {
          ctx.fillStyle = ok ? '#567D5A' : '#A8A59E';
          ctx.font = '800 12px "Nunito", "Segoe UI", sans-serif';
          ctx.fillText(ok ? '✓ Yapıldı' : '— Yapılmadı', cx, midY);
        } else {
          ctx.fillStyle = ok ? '#567D5A' : '#CCC8BD';
          ctx.font = '800 15px "Nunito", "Segoe UI", sans-serif';
          ctx.fillText(ok ? '✓' : '·', cx, midY);
        }
      });
      ctx.textAlign = 'left';

      rY += mr.rowH;
    });

    // Alt İmza (Tam 9:16 alt kenara hizalı)
    ctx.fillStyle = '#9BA4A6';
    ctx.font = '700 11.5px "Nunito", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Dide Sare Ödev ve Rutin Takip  ·  Oda: ${state.familyCode}`, W / 2, totalH - PAD + 4);
    ctx.textAlign = 'left';

    const filename = `dide-sare-rapor-${data.fileSuffix}.png`;
    canvas.toBlob((blob) => {
      if (!blob) {
        const dataUrl = canvas.toDataURL('image/png');
        triggerDownload(dataUrl, filename);
        return;
      }
      const url = URL.createObjectURL(blob);
      triggerDownload(url, filename);
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }, 'image/png');

    showToast('Rapor mobil (9:16) PNG olarak indirildi!', 'success');
  }

  function triggerDownload(href, filename) {
    const a = document.createElement('a');
    a.href = href;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  /* =========================================================================
     OLAY DİNLEYİCİLERİ
     ========================================================================= */
  function selectTargetDateInForm(slotKey) {
    el.hwDateInput.value = slotKey;
    el.targetDateStrip.querySelectorAll('.date-choice-chip').forEach((c) => {
      c.classList.toggle('active', c.dataset.targetDate === slotKey);
    });
    updateQuickDateButtonsState(slotKey);
  }

  function bindEvents() {
    // Ana bölüm akordiyonları (Günün Ödevleri / Akşam Rutinleri)
    document.querySelectorAll('[data-toggle-section]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const secId = btn.dataset.toggleSection;
        const sec = document.getElementById(secId);
        if (!sec) return;
        const nowOpen = sec.classList.toggle('is-open');
        btn.setAttribute('aria-expanded', String(nowOpen));
      });
    });

    // Ayarlar akordiyonları
    document.querySelectorAll('[data-toggle-settings-acc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const acc = document.getElementById(btn.dataset.toggleSettingsAcc);
        if (!acc) return;
        const opened = acc.classList.toggle('is-open');
        if (opened) {
          setTimeout(() => acc.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
        }
      });
    });

    // Rol geçişleri
    el.studentRoleBtn.addEventListener('click', () => {
      if (state.role !== 'student') {
        setRole('student');
        showToast('Öğrenci Moduna geçildi.');
      }
    });

    el.parentRoleBtn.addEventListener('click', () => {
      if (state.role === 'parent') return;
      openPinModal();
    });

    el.exitParentModeBtn.addEventListener('click', () => {
      setRole('student');
      showToast('Öğrenci Moduna dönüldü.');
    });

    // Veli Raporu açma ve kontroller (Sadece Veli Modu)
    el.openReportHeaderBtn.addEventListener('click', openReportModal);
    el.openReportBannerBtn.addEventListener('click', openReportModal);

    el.reportModal.querySelectorAll('[data-report-scope]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.report.scope = btn.dataset.reportScope;
        renderReportUI();
      });
    });

    el.reportPrevWeekBtn.addEventListener('click', () => {
      state.report.weekStartDate = addDays(state.report.weekStartDate, -7);
      renderReportUI();
    });

    el.reportNextWeekBtn.addEventListener('click', () => {
      state.report.weekStartDate = addDays(state.report.weekStartDate, 7);
      renderReportUI();
    });

    el.reportDateInput.addEventListener('change', (e) => {
      if (!e.target.value) return;
      state.report.selectedDate = normalizeToSlotDate(e.target.value);
      state.report.weekStartDate = getMondayOfWeek(parseDateKey(state.report.selectedDate));
      renderReportUI();
    });

    el.reportDayQuickChips.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-report-quick-date]');
      if (!chip) return;
      state.report.selectedDate = chip.dataset.reportQuickDate;
      renderReportUI();
    });

    el.downloadReportPngBtn.addEventListener('click', exportReportAsPng);

    // Haftalık Takvim navigasyonu
    el.prevWeekBtn.addEventListener('click', () => {
      state.weekStartDate = addDays(state.weekStartDate, -7);
      state.selectedDate = formatDateKey(state.weekStartDate);
      renderAll();
    });

    el.nextWeekBtn.addEventListener('click', () => {
      state.weekStartDate = addDays(state.weekStartDate, 7);
      state.selectedDate = formatDateKey(state.weekStartDate);
      renderAll();
    });

    el.goTodayBtn.addEventListener('click', () => {
      const today = new Date();
      state.selectedDate = normalizeToSlotDate(formatDateKey(today));
      state.weekStartDate = getMondayOfWeek(today);
      renderAll();
    });

    // Takvimde gün seçimi
    el.weekGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('.day-cell');
      if (!btn) return;
      state.selectedDate = btn.dataset.date;
      renderAll();
    });

    // Ödev ekleme butonları
    el.openAddHwBtn.addEventListener('click', () => openHomeworkModal());
    el.fabAddHwBtn.addEventListener('click', () => openHomeworkModal());

    // Ödev kartı akordiyon ve adım etkileşimleri
    el.homeworkList.addEventListener('click', async (e) => {
      const target = e.target.closest('[data-action]');
      if (!target) return;

      const action = target.dataset.action;
      const hwId = target.dataset.id;

      if (action === 'toggle-hw-card') {
        if (state.openHomeworkIds.has(hwId)) {
          state.openHomeworkIds.delete(hwId);
        } else {
          state.openHomeworkIds.add(hwId);
        }
        renderHomeworks();
        return;
      }

      const hw = state.homeworks.find((item) => item.id === hwId);
      if (!hw) return;

      const isParent = state.role === 'parent';

      if (action === 'toggle-bag') {
        if (!isParent && hw.parentApproved) {
          showToast('Veli onaylı ödevde değişiklik yapılamaz.', 'error');
          return;
        }
        await patchHomework(hwId, { inBag: !hw.inBag });
        showToast(!hw.inBag ? 'Çantaya kondu olarak işaretlendi.' : 'Çanta işareti kaldırıldı.');
        return;
      }

      if (action === 'toggle-done') {
        if (!isParent && hw.parentApproved) {
          showToast('Veli onaylı ödev geri alınamaz.', 'error');
          return;
        }
        const nextDone = !hw.studentDone;
        const updates = {
          studentDone: nextDone,
          studentDoneAt: nextDone ? Date.now() : null
        };
        if (!nextDone && isParent) {
          updates.parentApproved = false;
          updates.parentApprovedAt = null;
        }
        await patchHomework(hwId, updates);
        showToast(nextDone ? 'Harika! Veli onayına gönderildi.' : 'Bekleyen duruma alındı.', nextDone ? 'success' : 'info');
        return;
      }

      if (action === 'toggle-approve') {
        if (!isParent) {
          showToast('Bu adımı sadece Veli Kontrol Modu (Sertaç) onaylayabilir.', 'error');
          return;
        }
        const nextApproved = !hw.parentApproved;
        await patchHomework(hwId, {
          parentApproved: nextApproved,
          parentApprovedAt: nextApproved ? Date.now() : null,
          studentDone: nextApproved ? true : hw.studentDone
        });
        showToast(nextApproved ? 'Ödev veli tarafından onaylandı!' : 'Veli onayı kaldırıldı.', nextApproved ? 'success' : 'info');
        return;
      }

      if (action === 'quick-note') {
        if (!isParent) return;
        const noteText = target.dataset.note || '';
        const input = document.getElementById(`noteInput_${hwId}`);
        if (input) input.value = noteText;
        await patchHomework(hwId, { parentNote: noteText });
        showToast('Veli notu kaydedildi.', 'success');
        return;
      }

      if (action === 'save-note') {
        if (!isParent) return;
        const input = document.getElementById(`noteInput_${hwId}`);
        const noteText = input ? input.value.trim() : '';
        await patchHomework(hwId, { parentNote: noteText });
        showToast('Veli notu kaydedildi.', 'success');
        return;
      }

      if (action === 'edit-hw') {
        if (!isParent && hw.parentApproved) {
          showToast('Onaylanmış ödev düzenlenemez.', 'error');
          return;
        }
        openHomeworkModal(hw);
        return;
      }

      if (action === 'delete-hw') {
        if (!isParent && hw.parentApproved) {
          showToast('Onaylanmış ödev öğrenci modunda silinemez.', 'error');
          return;
        }
        if (window.confirm(`"${hw.subject} - ${hw.book}" ödevini silmek istiyor musunuz?`)) {
          await removeHomework(hwId);
          showToast('Ödev silindi.');
        }
      }
    });

    // Akşam rutinleri tikleme
    el.routineList.addEventListener('click', async (e) => {
      const btn = e.target.closest('.routine-item');
      if (!btn) return;
      const routineId = btn.dataset.routineId;
      await toggleRoutineCheck(state.selectedDate, routineId);
    });

    // Ödev formu: Hızlı tarih butonları
    el.quickTodayBtn.addEventListener('click', () => {
      selectTargetDateInForm(normalizeToSlotDate(formatDateKey(new Date())));
    });

    el.quickTomorrowBtn.addEventListener('click', () => {
      selectTargetDateInForm(normalizeToSlotDate(formatDateKey(addDays(new Date(), 1))));
    });

    el.targetDateStrip.addEventListener('click', (e) => {
      const btn = e.target.closest('.date-choice-chip');
      if (!btn) return;
      selectTargetDateInForm(btn.dataset.targetDate);
    });

    // Ödev formu: Ders seçimi -> o dersin kaynaklarını açılır menüye otomatik doldur
    el.subjectChips.addEventListener('click', (e) => {
      const chip = e.target.closest('.subject-chip');
      if (!chip) return;
      const selectedSubject = chip.dataset.subject;
      el.hwSubjectInput.value = selectedSubject;
      el.subjectChips.querySelectorAll('.subject-chip').forEach((c) => {
        c.classList.toggle('active', c === chip);
      });
      renderResourceDropdownForSubject(selectedSubject, '');
    });

    // Ödev formu: Açılır kaynak menüsü değişimi
    el.hwResourceSelect.addEventListener('change', () => {
      const val = el.hwResourceSelect.value;
      if (val === CUSTOM_RESOURCE_VALUE) {
        el.hwBookInput.value = '';
        el.hwBookInput.classList.remove('hidden');
        el.hwBookInput.required = true;
        el.hwBookInput.focus();
      } else {
        el.hwBookInput.value = val;
        el.hwBookInput.classList.add('hidden');
        el.hwBookInput.required = false;
      }
    });

    // Ödev formundan Ders / Kaynak Yönetimine hızlı geçiş (Sadece Veli Modu)
    el.openCatalogFromFormBtn.addEventListener('click', () => {
      if (state.role !== 'parent') return;
      const currentSubj = el.hwSubjectInput.value || state.manageSelectedSubject;
      state.manageSelectedSubject = currentSubj;
      closeModal('homeworkModal');
      renderSettingsModalContent();
      openSettingsAccordion('accSubjectsCatalog');
      openModal('settingsModal');
    });

    // Ödev formu: Çanta onay kutusu
    el.hwInBagInput.addEventListener('change', updateBagCheckboxPreview);

    // Ödev formu gönderimi
    el.homeworkForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const editId = el.hwEditId.value.trim();
      const date = normalizeToSlotDate(el.hwDateInput.value.trim());
      const subject = el.hwSubjectInput.value.trim();
      const selectedDropdown = el.hwResourceSelect.value;
      const book = selectedDropdown === CUSTOM_RESOURCE_VALUE
        ? el.hwBookInput.value.trim()
        : selectedDropdown.trim();
      const details = el.hwDetailsInput.value.trim();
      const inBag = el.hwInBagInput.checked;

      if (!date || !subject || !book || !details) {
        showToast('Lütfen ders, kaynak ve sayfa bilgilerini doldurun.', 'error');
        return;
      }

      if (editId) {
        await patchHomework(editId, { date, subject, book, details, inBag });
        state.openHomeworkIds.add(editId);
        showToast('Ödev güncellendi.', 'success');
      } else {
        const newId = generateId('hw');
        const newHw = {
          id: newId,
          date,
          subject,
          book,
          details,
          inBag,
          studentDone: false,
          studentDoneAt: null,
          parentApproved: false,
          parentApprovedAt: null,
          parentNote: '',
          createdAt: Date.now(),
          updatedAt: Date.now()
        };
        await upsertHomework(newHw);
        state.openHomeworkIds.add(newId);
        showToast('Yeni ödev eklendi!', 'success');
      }

      state.selectedDate = date;
      state.weekStartDate = getMondayOfWeek(parseDateKey(date));
      closeModal('homeworkModal');
      renderAll();
    });

    // Ayarlar: Kaynak eklenecek dersi değiştir
    el.manageResourceSubjectSelect.addEventListener('change', () => {
      state.manageSelectedSubject = el.manageResourceSubjectSelect.value;
      renderSettingsModalContent();
    });

    // Ayarlar: Seçili derse yeni kaynak ekle
    el.addResourceToSubjectBtn.addEventListener('click', async () => {
      const subj = el.manageResourceSubjectSelect.value;
      const resName = el.newResourceNameInput.value.trim();
      if (!subj || !resName) {
        showToast('Lütfen eklenecek kaynak adını yazın.', 'error');
        return;
      }
      const currentMap = { ...(state.meta.subjectResources || {}) };
      const list = Array.isArray(currentMap[subj]) ? [...currentMap[subj]] : [];
      if (list.some((r) => r.toLowerCase() === resName.toLowerCase())) {
        showToast('Bu kaynak seçili derste zaten kayıtlı.', 'error');
        return;
      }
      list.push(resName);
      currentMap[subj] = list;
      await saveMetaChanges({ subjectResources: currentMap });
      el.newResourceNameInput.value = '';
      renderSettingsModalContent();
      showToast(`"${resName}" kaynağı ${subj} dersine eklendi.`, 'success');
    });

    // Ayarlar: Seçili dersten kaynak sil
    el.subjectResourcesList.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-remove-resource]');
      if (!btn) return;
      const resName = btn.dataset.removeResource;
      const subj = state.manageSelectedSubject;
      const currentMap = { ...(state.meta.subjectResources || {}) };
      const list = (currentMap[subj] || []).filter((r) => r !== resName);
      currentMap[subj] = list;
      await saveMetaChanges({ subjectResources: currentMap });
      renderSettingsModalContent();
      showToast('Kaynak kaldırıldı.');
    });

    // Ayarlar: Yeni ders ekle
    el.addNewSubjectBtn.addEventListener('click', async () => {
      const newSubj = el.newSubjectNameInput.value.trim();
      if (!newSubj) {
        showToast('Lütfen yeni ders adını yazın.', 'error');
        return;
      }
      const subjects = [...(state.meta.subjects || DEFAULT_SUBJECTS)];
      if (subjects.some((s) => s.toLowerCase() === newSubj.toLowerCase())) {
        showToast('Bu ders zaten listede var.', 'error');
        return;
      }
      subjects.push(newSubj);
      const currentMap = { ...(state.meta.subjectResources || {}) };
      if (!currentMap[newSubj]) {
        currentMap[newSubj] = ['Ders Kitabı', 'Çalışma Defteri'];
      }
      state.manageSelectedSubject = newSubj;
      await saveMetaChanges({ subjects, subjectResources: currentMap });
      el.newSubjectNameInput.value = '';
      renderSettingsModalContent();
      showToast(`"${newSubj}" dersi eklendi! Şimdi kaynaklarını girebilirsiniz.`, 'success');
    });

    // Ayarlar: Ders sil
    el.manageSubjectsList.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-remove-subject]');
      if (!btn) return;
      const subjName = btn.dataset.removeSubject;
      const subjects = [...(state.meta.subjects || DEFAULT_SUBJECTS)];
      if (subjects.length <= 1) {
        showToast('En az 1 ders kalmalıdır.', 'error');
        return;
      }
      const updated = subjects.filter((s) => s !== subjName);
      const currentMap = { ...(state.meta.subjectResources || {}) };
      delete currentMap[subjName];
      await saveMetaChanges({ subjects: updated, subjectResources: currentMap });
      renderSettingsModalContent();
      showToast(`"${subjName}" dersi listeden çıkarıldı.`);
    });

    // PIN tuş takımı
    el.pinKeypad.addEventListener('click', (e) => {
      const key = e.target.closest('.pin-key');
      if (!key) return;
      if (key.dataset.digit !== undefined) {
        handlePinDigit(key.dataset.digit);
      } else if (key.dataset.action === 'clear') {
        state.pinBuffer = '';
        updatePinDotsUI();
      } else if (key.dataset.action === 'back') {
        state.pinBuffer = state.pinBuffer.slice(0, -1);
        updatePinDotsUI();
      }
    });

    // Klavye kısayolları
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-backdrop:not(.hidden)').forEach((m) => closeModal(m.id));
        return;
      }
      if (!el.pinModal.classList.contains('hidden')) {
        if (/^[0-9]$/.test(e.key)) {
          handlePinDigit(e.key);
        } else if (e.key === 'Backspace') {
          state.pinBuffer = state.pinBuffer.slice(0, -1);
          updatePinDotsUI();
        }
      }
    });

    // Ufak Oda Giriş Paneli (Dişli Simgesi)
    el.openRoomModalBtn.addEventListener('click', () => {
      el.quickRoomCodeInput.value = state.familyCode;
      openModal('roomModal');
      setTimeout(() => {
        el.quickRoomCodeInput.focus();
        el.quickRoomCodeInput.select();
      }, 80);
    });

    const submitQuickRoomCode = () => {
      const code = el.quickRoomCodeInput.value.trim();
      if (!code) {
        showToast('Oda kodu boş olamaz.', 'error');
        return;
      }
      connectToFamilyRoom(code);
      showToast(`"${state.familyCode}" odasına bağlanıldı.`, 'success');
      closeModal('roomModal');
    };

    el.saveQuickRoomCodeBtn.addEventListener('click', submitQuickRoomCode);
    el.quickRoomCodeInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        submitQuickRoomCode();
      }
    });

    // Veli Ayarları (Sadece Veli Modunda — Tüm akordiyonlar kapalı başlar)
    el.openSettingsBtn.addEventListener('click', () => {
      if (state.role !== 'parent') return;
      state.editingRoutineId = null;
      renderSettingsModalContent();
      openSettingsAccordion(null);
      openModal('settingsModal');
    });

    el.manageRoutinesShortcutBtn.addEventListener('click', () => {
      if (state.role !== 'parent') return;
      state.editingRoutineId = null;
      renderSettingsModalContent();
      openSettingsAccordion('routineManagerCard');
      openModal('settingsModal');
      setTimeout(() => el.newRoutineInput.focus(), 100);
    });

    // Aile Kodu kaydet
    el.saveFamilyCodeBtn.addEventListener('click', () => {
      const code = el.familyCodeInput.value.trim();
      if (!code) {
        showToast('Aile Kodu boş olamaz.', 'error');
        return;
      }
      connectToFamilyRoom(code);
      showToast(`"${state.familyCode}" odasına bağlanıldı.`, 'success');
      closeModal('settingsModal');
    });

    // Yeni PIN kaydet
    el.saveNewPinBtn.addEventListener('click', async () => {
      if (state.role !== 'parent') return;
      const pin = el.newPinInput.value.trim();
      if (!/^\d{4}$/.test(pin)) {
        showToast('PIN kodu tam 4 rakam olmalıdır.', 'error');
        return;
      }
      await saveMetaChanges({ parentPin: pin });
      el.newPinInput.value = '';
      showToast('Veli PIN kodu güncellendi.', 'success');
    });

    // Rutin ekle
    el.addRoutineItemBtn.addEventListener('click', async () => {
      const text = el.newRoutineInput.value.trim();
      if (!text) return;
      const current = state.meta.routines || DEFAULT_ROUTINES;
      const updated = [...current, { id: generateId('r'), label: text }];
      await saveMetaChanges({ routines: updated });
      el.newRoutineInput.value = '';
      renderSettingsModalContent();
      showToast('Yeni akşam rutini eklendi.', 'success');
    });

    // Rutin düzenle / kaydet / iptal / sil
    el.manageRoutineList.addEventListener('click', async (e) => {
      const editBtn = e.target.closest('[data-edit-routine]');
      if (editBtn) {
        state.editingRoutineId = editBtn.dataset.editRoutine;
        renderSettingsModalContent();
        const inp = document.getElementById(`editRoutineInput_${state.editingRoutineId}`);
        if (inp) {
          inp.focus();
          inp.select();
        }
        return;
      }

      const cancelBtn = e.target.closest('[data-cancel-routine-edit]');
      if (cancelBtn) {
        state.editingRoutineId = null;
        renderSettingsModalContent();
        return;
      }

      const saveBtn = e.target.closest('[data-save-routine]');
      if (saveBtn) {
        const rid = saveBtn.dataset.saveRoutine;
        const inp = document.getElementById(`editRoutineInput_${rid}`);
        const newLabel = inp ? inp.value.trim() : '';
        if (!newLabel) {
          showToast('Rutin metni boş olamaz.', 'error');
          return;
        }
        const current = state.meta.routines || DEFAULT_ROUTINES;
        const updated = current.map((r) => (r.id === rid ? { ...r, label: newLabel } : r));
        state.editingRoutineId = null;
        await saveMetaChanges({ routines: updated });
        renderSettingsModalContent();
        showToast('Akşam rutini güncellendi.', 'success');
        return;
      }

      const removeBtn = e.target.closest('[data-remove-routine]');
      if (!removeBtn) return;
      const rid = removeBtn.dataset.removeRoutine;
      const current = state.meta.routines || DEFAULT_ROUTINES;
      if (current.length <= 1) {
        showToast('En az 1 rutin kalmalıdır.', 'error');
        return;
      }
      if (state.editingRoutineId === rid) state.editingRoutineId = null;
      const updated = current.filter((r) => r.id !== rid);
      await saveMetaChanges({ routines: updated });
      renderSettingsModalContent();
      showToast('Rutin kaldırıldı.');
    });

    el.manageRoutineList.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && state.editingRoutineId) {
        e.preventDefault();
        const saveBtn = el.manageRoutineList.querySelector(`[data-save-routine="${state.editingRoutineId}"]`);
        if (saveBtn) saveBtn.click();
      }
    });

    // Modal kapatma
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });

    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeModal(backdrop.id);
      });
    });

    // Aynı cihaz sekmeler arası localStorage senkronizasyonu
    window.addEventListener('storage', (e) => {
      if (state.syncMode === 'local' && e.key === getLocalRoomKey()) {
        const localData = readLocalRoom();
        state.homeworks = localData.homeworks;
        state.dailyRoutines = localData.dailyRoutines;
        state.meta = localData.meta;
        renderAll();
      }
    });

    // Ağ durumu değişimi (Wi-Fi bağlandığında/koptuğunda)
    window.addEventListener('online', () => {
      state.isOnline = true;
      updateSyncStatusUI();
      if (state.syncMode === 'firebase') {
        showToast('İnternet bağlandı! Veriler senkronize ediliyor.', 'success');
      }
    });

    window.addEventListener('offline', () => {
      state.isOnline = false;
      updateSyncStatusUI();
      if (state.syncMode === 'firebase') {
        showToast("Çevrimdışı mod: Veriler Wi-Fi'ye bağlanınca gönderilecek.");
      }
    });

    // PWA kurulum istemi
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      state.deferredInstallPrompt = e;
      el.installPwaBtn.classList.remove('hidden');
    });

    el.installPwaBtn.addEventListener('click', async () => {
      if (!state.deferredInstallPrompt) return;
      state.deferredInstallPrompt.prompt();
      const { outcome } = await state.deferredInstallPrompt.userChoice;
      if (outcome === 'accepted') {
        showToast('Uygulama ana ekrana ekleniyor!', 'success');
      }
      state.deferredInstallPrompt = null;
      el.installPwaBtn.classList.add('hidden');
    });

    window.addEventListener('appinstalled', () => {
      el.installPwaBtn.classList.add('hidden');
      showToast('Dide Ödev ana ekrana yüklendi!', 'success');
    });
  }

  /* =========================================================================
     SERVICE WORKER KAYDI VE BAŞLATMA
     ========================================================================= */
  function registerServiceWorker() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./service-worker.js').catch((err) => {
          console.warn('Service Worker kaydı başarısız:', err);
        });
      });
    }
  }

  function init() {
    initFirebaseIfConfigured();
    bindEvents();
    connectToFamilyRoom(state.familyCode);
    registerServiceWorker();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
