/**
 * app.js
 * Orchestrator: loads Athkar JSON, wires UI to storage/prayer/counter/
 * search/settings/notifications modules, and owns the render loop for
 * the flippable card. Kept declarative and modular for the future
 * Flutter port — this is the only file that touches the DOM directly
 * besides tiny per-module bindings.
 */
(function () {
  'use strict';

  const state = {
    data: { morning: null, evening: null, afterPrayer: null },
    contentVersion: null,
    period: 'morning',        // auto-detected face shown on the FRONT
    frontIndex: 0,
    backIndex: 0,
    flipped: false,
    prayerTimes: null,
    prayerSource: 'fallback',
    activePrayer: null,       // selected prayer bucket for after-prayer face
    searchIndex: [],
  };

  const el = (id) => document.getElementById(id);
  let refreshSearchResults = () => {};
  let appReady = false;
  let initPromise = null;
  let prayerRefreshTimer = null;
  let environmentListenersBound = false;

  // Prayer times used for the Adhan and reminders must be real. The
  // fallback table is only a rough placeholder for the card UI, so we
  // never ring an Adhan at a made-up time.
  const trustedTimes = () => (state.prayerSource === 'fallback' ? null : state.prayerTimes);

  /* ---------------- Data loading ---------------- */
  async function loadData(language = MnarahI18n.getLang()) {
    const content = await MnarahAdhkarService.load(language);
    state.data = content.sections;
    state.contentVersion = content.contentVersion;
    state.searchIndex = MnarahSearch.buildIndex(state.data);
    const audioMetadata = Object.values(state.data).flatMap((section) =>
      section.athkar.map((dhikr) => dhikr.audio).filter(Boolean)
    );
    try {
      await MnarahAudioPlayer.enforceDownloadPermissions(audioMetadata);
    } catch (error) {
      console.error('Unable to verify cached audio permissions:', error);
    }
  }

  /* ---------------- Period / prayer detection ---------------- */
  async function refreshPrayerContext() {
    try {
      const { times, source } = await MnarahPrayer.getTodayTimes();
      state.prayerTimes = times;
      state.prayerSource = source;
      const detected = MnarahPrayer.getPeriod(times);
      const recent = MnarahPrayer.getRecentPrayer(times, 90);
      if (recent) state.activePrayer = recent;
      return detected;
    } catch (e) {
      return state.period;
    }
  }

  function ensureFreshBuckets() {
    const today = MnarahStorage.todayStr();
    MnarahStorage.ensureFreshPeriod('morning', today);
    MnarahStorage.ensureFreshPeriod('evening', today);
    MnarahStorage.ensureFreshPeriod('afterPrayer', `${state.activePrayer || 'general'}:${today}`);
  }

  // A user can leave the app open across a prayer boundary and tap the
  // after-prayer card before the periodic context refresh runs. Keep this
  // bucket in sync at the point where progress is recorded so repetitions
  // from two prayers are never mixed together.
  function refreshAfterPrayerBucket() {
    if (!state.prayerTimes) return;
    const recent = MnarahPrayer.getRecentPrayer(state.prayerTimes, 90);
    if (recent) state.activePrayer = recent;
    MnarahStorage.ensureFreshPeriod(
      'afterPrayer',
      `${state.activePrayer || 'general'}:${MnarahStorage.todayStr()}`
    );
  }

  /* ---------------- Rendering ---------------- */
  function faceIds(face) {
    return {
      title: el(face + 'Title'), count: el(face + 'Count'),
      dTitle: el(face + 'DhikrTitle'), dTag: el(face + 'DhikrTag'),
      dText: el(face + 'DhikrText'), dRef: el(face + 'DhikrRef'), dReward: el(face + 'DhikrReward'),
      ringWrap: el(face + 'RingWrap'), ringProgress: el(face + 'RingProgress'),
      ringLabel: el(face + 'RingLabel'), check: el(face + 'Check'),
      dots: el(face + 'Dots'), favBtn: el(face + 'FavBtn'), listenBtn: el(face + 'ListenBtn'),
    };
  }

  function emptySections() {
    return {
      morning: { title: '', titles: {}, athkar: [] },
      evening: { title: '', titles: {}, athkar: [] },
      afterPrayer: { title: '', titles: {}, athkar: [] }
    };
  }

  function currentList(period) {
    return state.data[period]?.athkar || [];
  }

  // Shows a translation ONLY if the verified data file contains one for the
  // current language, together with who translated it. Nothing is invented.
  function renderTranslation(face, dhikr) {
    const box = el(face + 'DhikrTrans');
    const credit = el(face + 'DhikrTransCredit');
    const lang = MnarahI18n.getLang();
    const tr = lang !== 'ar' && dhikr.translations && dhikr.translations[lang];
    if (!tr || !tr.text) { box.hidden = true; credit.hidden = true; return; }
    box.hidden = false; box.lang = lang; box.dir = 'ltr'; box.textContent = tr.text;
    credit.hidden = false;
    credit.textContent = MnarahI18n.t('card.translationBy', { translator: tr.translator, source: tr.source });
  }

  function renderFace(face, period, index) {
    const ids = faceIds(face);
    const list = currentList(period);
    if (!list.length) {
      ids.title.textContent = MnarahI18n.t('period.' + period);
      ids.count.textContent = '0 / 0';
      ids.dTitle.textContent = '';
      ids.dTag.textContent = '';
      ids.dText.textContent = MnarahI18n.t('content.unavailable');
      ids.dRef.textContent = '';
      ids.dReward.textContent = '';
      el(face + 'DhikrTrans').hidden = true;
      el(face + 'DhikrTransCredit').hidden = true;
      ids.favBtn.classList.remove('active');
      ids.ringLabel.replaceChildren('0');
      const target = document.createElement('span');
      target.className = 'of';
      target.textContent = '/ 0';
      ids.ringLabel.appendChild(target);
      ids.ringProgress.classList.remove('complete');
      ids.check.classList.remove('show');
      ids.dots.replaceChildren();
      ids.ringWrap.setAttribute('aria-disabled', 'true');
      ids.ringWrap.tabIndex = -1;
      ['FavBtn', 'ShareBtn', 'CopyBtn', 'FontBtn', 'ListenBtn'].forEach((name) => {
        el(face + name).disabled = true;
      });
      return;
    }
    const dhikr = list[Math.max(0, Math.min(index, list.length - 1))];
    const bucket = period === 'afterPrayer' ? 'afterPrayer' : period;

    ids.title.textContent = MnarahI18n.t('period.' + period);
    ids.count.textContent = `${index + 1} / ${list.length}`;
    ids.dTitle.textContent = dhikr.title;
    ids.dTag.textContent = dhikr.category ? MnarahI18n.t('tag.' + dhikr.category) : '';
    ids.dText.textContent = dhikr.text;
    ids.dRef.textContent = dhikr.reference;
    ids.dReward.textContent = dhikr.reward || '';
    renderTranslation(face, dhikr);

    ids.ringWrap.removeAttribute('aria-disabled');
    ids.ringWrap.tabIndex = 0;
    ['FavBtn', 'ShareBtn', 'CopyBtn', 'FontBtn', 'ListenBtn'].forEach((name) => {
      el(face + name).disabled = false;
    });
    ids.favBtn.classList.toggle('active', MnarahStorage.isFavorite(dhikr.id));

    renderCounter(face, bucket, dhikr);
    renderDots(face, list, bucket);
  }

  function renderCounter(face, bucket, dhikr) {
    const ids = faceIds(face);
    const st = MnarahCounter.getState(bucket, dhikr);
    const r = 40;
    const { circumference, offset } = MnarahCounter.ringDash(st.percent, r);
    ids.ringProgress.style.strokeDasharray = `${circumference}`;
    ids.ringProgress.style.strokeDashoffset = `${offset}`;
    ids.ringProgress.classList.toggle('complete', st.completed);
    ids.ringLabel.replaceChildren(String(st.count));
    const target = document.createElement('span');
    target.className = 'of';
    target.textContent = `/ ${st.target}`;
    ids.ringLabel.appendChild(target);
    ids.check.classList.toggle('show', st.completed);
  }

  function renderDots(face, list, bucket) {
    const ids = faceIds(face);
    ids.dots.innerHTML = '';
    list.forEach((d, i) => {
      const dot = document.createElement('span');
      const currentIndex = face === 'front' ? state.frontIndex : state.backIndex;
      dot.className = 'dot' + (i === currentIndex ? ' active' : '') +
        (MnarahStorage.isCompleted(bucket, d.id) ? ' done' : '');
      ids.dots.appendChild(dot);
    });
  }

  function renderAll() {
    renderFace('front', state.period, state.frontIndex);
    renderFace('back', 'afterPrayer', state.backIndex);
    renderPeriodPill();
    renderStatsStrip();
  }

  function renderPeriodPill() {
    const pill = el('periodPill');
    const label = MnarahI18n.t('period.' + state.period);
    pill.querySelector('.label').textContent = label;
  }

  function renderStatsStrip() {
    const stats = MnarahStorage.getStats();
    const today = stats.history[MnarahStorage.todayStr()] || { reps: 0, prayers: 0 };
    el('statToday').textContent = today.reps;
    el('statStreak').textContent = MnarahStorage.getStreak();
    el('statLifetime').textContent = stats.lifetimeReps;
  }

  /* ---------------- Interactions ---------------- */
  function setFlipped(next) {
    state.flipped = next;
    el('athkarCard').classList.toggle('flipped', next);
  }

  function navigate(face, dir) {
    const period = face === 'front' ? state.period : 'afterPrayer';
    const list = currentList(period);
    if (!list.length) return;
    MnarahAudioPlayer.stop().catch((error) => console.error('Unable to stop Adhkar audio:', error));
    const key = face === 'front' ? 'frontIndex' : 'backIndex';
    const textEl = faceIds(face).dText;
    MnarahAnimations.crossfadeText(textEl, () => {
      state[key] = (state[key] + dir + list.length) % list.length;
      renderFace(face, period, state[key]);
    });
  }

  function handleCounterTap(face) {
    const period = face === 'front' ? state.period : 'afterPrayer';
    if (period === 'afterPrayer') refreshAfterPrayerBucket();
    const bucket = period;
    const list = currentList(period);
    const index = face === 'front' ? state.frontIndex : state.backIndex;
    const dhikr = list[index];
    if (!dhikr) return;
    const result = MnarahCounter.increment(bucket, dhikr);
    const ids = faceIds(face);
    MnarahAnimations.pulseRing(ids.ringWrap);
    renderCounter(face, bucket, dhikr);
    renderDots(face, list, bucket);
    if (result.justCompleted) {
      if (list.every((item) => MnarahStorage.isCompleted(bucket, item.id))) {
        MnarahStorage.recordPeriodComplete(bucket);
      }
      MnarahAnimations.glowComplete(ids.ringWrap);
      MnarahAnimations.showToast(MnarahI18n.t('toast.done'));
      renderStatsStrip();
    }
  }

  function bindCardTools(face) {
    const period = () => face === 'front' ? state.period : 'afterPrayer';
    const index = () => face === 'front' ? state.frontIndex : state.backIndex;
    const getDhikr = () => currentList(period())[index()];

    el(face + 'FavBtn').addEventListener('click', () => {
      const isFav = MnarahStorage.toggleFavorite(getDhikr().id);
      el(face + 'FavBtn').classList.toggle('active', isFav);
      MnarahAnimations.showToast(MnarahI18n.t(isFav ? 'toast.favOn' : 'toast.favOff'));
    });

    el(face + 'CopyBtn').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(getDhikr().text);
        MnarahAnimations.showToast(MnarahI18n.t('toast.copied'));
      } catch (e) { MnarahAnimations.showToast(MnarahI18n.t('toast.copyFail')); }
    });

    el(face + 'ShareBtn').addEventListener('click', async () => {
      const d = getDhikr();
      const shareData = { title: 'منارة | Mnarah', text: `${d.text}\n\n${d.reference}` };
      if (navigator.share) {
        try { await navigator.share(shareData); } catch (e) {}
      } else {
        try { await navigator.clipboard.writeText(shareData.text); MnarahAnimations.showToast(MnarahI18n.t('toast.copiedShare')); } catch (e) {}
      }
    });

    el(face + 'ListenBtn').addEventListener('click', async () => {
      const dhikr = getDhikr();
      if (!dhikr) return;
      if (MnarahAudioPlayer.isPlayable(dhikr?.audio)) {
        try {
          await MnarahAudioPlayer.toggle(dhikr.audio);
        } catch (error) {
          console.error('Adhkar audio playback failed:', error);
        }
        return;
      }
      MnarahAudioPlayer.stop().catch((error) => console.error('Unable to stop Adhkar audio:', error));
      if (!('speechSynthesis' in window)) { MnarahAnimations.showToast(MnarahI18n.t('toast.noSpeech')); return; }
      const btn = el(face + 'ListenBtn');
      if (speechSynthesis.speaking) { speechSynthesis.cancel(); btn.classList.remove('playing'); return; }
      const u = new SpeechSynthesisUtterance(dhikr.text);
      u.lang = 'ar-SA'; u.rate = 0.85;
      u.onend = () => btn.classList.remove('playing');
      btn.classList.add('playing');
      speechSynthesis.speak(u);
    });

    el(face + 'FontBtn').addEventListener('click', () => {
      const order = ['small', 'medium', 'large', 'xlarge'];
      const settings = MnarahStorage.getSettings();
      const next = order[(order.indexOf(settings.textSize) + 1) % order.length];
      const updated = MnarahStorage.setSettings({ textSize: next });
      MnarahSettings.apply(updated);
      MnarahAnimations.showToast(MnarahI18n.t('toast.fontSize', { size: MnarahI18n.t('fs.' + next) }));
    });

    const ring = faceIds(face).ringWrap;
    ring.addEventListener('click', (e) => { e.stopPropagation(); handleCounterTap(face); });
    ring.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        handleCounterTap(face);
      }
    });
  }

  function bindNavArrows() {
    // The arrow controls live outside the two card faces. Target the visible
    // face instead of always navigating the front (morning/evening) list.
    const visibleFace = () => state.flipped ? 'back' : 'front';

    el('frontPrev').addEventListener('click', (e) => { e.stopPropagation(); navigate(visibleFace(), -1); });
    el('frontNext').addEventListener('click', (e) => { e.stopPropagation(); navigate(visibleFace(), 1); });
    el('flipBtn').addEventListener('click', (e) => { e.stopPropagation(); setFlipped(!state.flipped); });

    document.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (document.querySelector('.panel.open')) return;
      if (e.key === 'ArrowRight') navigate(state.flipped ? 'back' : 'front', state.flipped ? -1 : 1);
      if (e.key === 'ArrowLeft') navigate(state.flipped ? 'back' : 'front', state.flipped ? 1 : -1);
    });
  }

  /* ---------------- Panels: Search ---------------- */
  function renderSearchResults(results) {
    const container = el('searchResults');
    container.innerHTML = '';
    if (!results.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = MnarahI18n.t(currentList('morning').length ? 'search.empty' : 'empty.noData');
      container.appendChild(empty);
      return;
    }
    results.slice(0, 60).forEach((d) => {
      const item = document.createElement('div');
      item.className = 'result-item';
      const text = document.createElement('div');
      const title = document.createElement('div');
      title.className = 'result-item-title';
      title.textContent = d.title;
      const snippet = document.createElement('div');
      snippet.className = 'result-item-snippet';
      snippet.textContent = `${d.text.slice(0, 60)}…`;
      text.append(title, snippet);
      const badge = document.createElement('div');
      badge.className = 'result-item-badge';
      badge.textContent = MnarahI18n.t('badge.' + d.period);
      item.append(text, badge);
      item.addEventListener('click', () => {
        if (d.period === 'afterPrayer') {
          state.backIndex = currentList('afterPrayer').findIndex(x => x.id === d.id);
          setFlipped(true);
          renderFace('back', 'afterPrayer', state.backIndex);
        } else {
          state.period = d.period;
          state.frontIndex = currentList(d.period).findIndex(x => x.id === d.id);
          setFlipped(false);
          renderFace('front', state.period, state.frontIndex);
        }
        MnarahAnimations.closeAllPanels();
      });
      container.appendChild(item);
    });
  }

  function bindSearch() {
    const input = el('searchInput');
    let filter = 'all';
    function run() { renderSearchResults(MnarahSearch.query(state.searchIndex, { text: input.value, filter })); }
    refreshSearchResults = run;
    input.addEventListener('input', run);
    el('searchFilters').querySelectorAll('.filter-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        el('searchFilters').querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        filter = chip.dataset.filter;
        run();
      });
    });
    run();
  }

  /* ---------------- Bottom nav + panels ---------------- */
  function bindNav() {
    el('navSearchBtn').addEventListener('click', () => { MnarahAnimations.openPanel('panelSearch'); el('searchInput').focus(); });
    el('navStatsBtn').addEventListener('click', () => { renderStatsPanel(); MnarahAnimations.openPanel('panelStats'); });
    el('navSettingsBtn').addEventListener('click', () => MnarahAnimations.openPanel('panelSettings'));
    el('navCardBtn').addEventListener('click', () => MnarahAnimations.closeAllPanels());
    el('btnSearchHeader').addEventListener('click', () => { MnarahAnimations.openPanel('panelSearch'); el('searchInput').focus(); });
    el('btnSettingsHeader').addEventListener('click', () => MnarahAnimations.openPanel('panelSettings'));
    el('panelOverlay').addEventListener('click', MnarahAnimations.closeAllPanels);
    document.querySelectorAll('[data-close-panel]').forEach(b => b.addEventListener('click', MnarahAnimations.closeAllPanels));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') MnarahAnimations.closeAllPanels(); });
  }

  function renderStatsPanel() {
    const stats = MnarahStorage.getStats();
    const today = stats.history[MnarahStorage.todayStr()] || { reps: 0, prayers: 0, morning: false, evening: false };
    el('panelStatToday').textContent = today.reps;
    el('panelStatStreak').textContent = MnarahStorage.getStreak();
    el('panelStatLifetime').textContent = stats.lifetimeReps;
    const week = [];
    let weekCount = 0, monthCount = 0;
    const now = new Date();
    for (let i = 0; i < 30; i++) {
      const d = new Date(now); d.setDate(now.getDate() - i);
      const key = MnarahStorage.todayStr(d);
      const day = stats.history[key];
      const active = !!(day && (day.morning || day.evening || day.prayers > 0));
      if (i < 7) { week.push({ key, active, label: d.toLocaleDateString('ar', { weekday: 'narrow' }) }); if (active) weekCount++; }
      if (active) monthCount++;
    }
    el('panelStatWeek').textContent = weekCount;
    el('panelStatMonth').textContent = monthCount;
    const cal = el('streakCalendar');
    cal.innerHTML = '';
    week.reverse().forEach(w => {
      const cell = document.createElement('div');
      cell.className = 'streak-day' + (w.active ? ' filled' : '');
      cell.textContent = w.label;
      cal.appendChild(cell);
    });
  }

  /* ---------------- Account / profile ---------------- */
  function renderProfile() {
    const user = MnarahStorage.getUser() || { provider: 'guest', name: '', avatar: '' };
    if (el('syncRow')) el('syncRow').hidden = user.provider !== 'google';
    const displayName = user.provider === 'guest' ? MnarahI18n.t('account.guestName') : (user.name || MnarahI18n.t('account.guestName'));
    const nameEl = el('profileName');
    const avatarEl = el('profileAvatar');
    nameEl.textContent = displayName;
    let avatarUrl = null;
    try {
      const url = new URL(user.avatar);
      if (url.protocol === 'https:') avatarUrl = url.href;
    } catch (e) { /* Keep the initials avatar for invalid URLs. */ }
    if (avatarUrl) {
      avatarEl.style.backgroundImage = `url(${JSON.stringify(avatarUrl)})`;
      avatarEl.textContent = '';
    } else {
      avatarEl.style.backgroundImage = '';
      avatarEl.textContent = displayName.trim().charAt(0).toUpperCase();
    }
    const providerLabel = { google: MnarahI18n.t('account.google'), guest: MnarahI18n.t('account.guest') };
    el('accountName').textContent = displayName;
    el('accountMeta').textContent = providerLabel[user.provider] || MnarahI18n.t('account.guest');
  }

  function bindAccount() {
    el('profileChip').addEventListener('click', () => MnarahAnimations.openPanel('panelSettings'));
    el('btnLogout').addEventListener('click', async () => {
      if (!confirm(MnarahI18n.t('confirm.logout'))) return;
      try { await MnarahAuth.signOut(); } catch (e) { /* user is cleared in finally */ }
      MnarahAnimations.closeAllPanels();
      location.reload();
    });
  }

  function bindAdhanControls() {
    const settings = MnarahStorage.getSettings();
    const slider = el('adhanVolume');
    slider.value = settings.adhan?.volume ?? 0.7;
    slider.addEventListener('input', () => {
      const updated = MnarahStorage.setSettings({ adhan: { ...MnarahStorage.getSettings().adhan, volume: parseFloat(slider.value) } });
      MnarahAdhan.applyFromSettings(updated, trustedTimes());
      scheduleNative(true);
    });
    el('btnTestAdhan').addEventListener('click', () => MnarahAdhan.testPlay(parseFloat(slider.value)));
  }

  function bindAudioControls() {
    el('audioDownloadBtn').addEventListener('click', async () => {
      try {
        await MnarahAudioPlayer.download(MnarahAudioPlayer.currentMetadata());
        MnarahAnimations.showToast(MnarahI18n.t('audio.saved'));
      } catch (error) {
        console.error('Adhkar audio download failed:', error);
        MnarahAnimations.showToast(MnarahI18n.t('audio.error'));
      }
    });
  }

  /* ---------------- Settings wiring ---------------- */
  function bindSettings() {
    const settings = MnarahStorage.getSettings();
    MnarahSettings.syncControlsToSettings(settings);

    MnarahSettings.bindPanel({
      onChange: (patch) => {
        const updated = MnarahStorage.setSettings(patch);
        MnarahSettings.apply(updated);
        MnarahSettings.syncControlsToSettings(updated);
        if (patch.lang) { MnarahI18n.setLang(patch.lang); onLanguageChanged(); }
        if (patch.notifications) {
          MnarahNotifications.applyFromSettings(updated, trustedTimes());
        }
        if (patch.adhan) {
          MnarahAdhan.applyFromSettings(updated, trustedTimes());
        }
        if (patch.notifications || patch.adhan) scheduleNative(true);
        if (patch.sync) MnarahSync.syncNow().then((ok) => MnarahAnimations.showToast(MnarahI18n.t(ok ? 'toast.syncOk' : 'toast.syncFail')));
      }
    });

    el('btnEnableLocation').addEventListener('click', async () => {
      try {
        await MnarahLocation.requestLocation();
        await updatePermissionStatuses();
        MnarahAnimations.showToast(MnarahI18n.t('toast.locOk'));
        await bootPrayerContext();
      } catch (e) {
        await updatePermissionStatuses();
        const messages = {
          'geolocation-requires-secure-context': MnarahI18n.t('err.secure'),
          1: MnarahI18n.t('err.loc1'),
          2: MnarahI18n.t('err.loc2'),
          3: MnarahI18n.t('err.loc3')
        };
        MnarahAnimations.showToast(messages[e.code || e.message] || MnarahI18n.t('err.locGeneric'));
      }
    });

    el('btnEnableNotif').addEventListener('click', async () => {
      const perm = await MnarahNotifications.requestPermission();
      await updatePermissionStatuses();
      if (perm === 'granted') {
        MnarahNotifications.applyFromSettings(MnarahStorage.getSettings(), trustedTimes());
        scheduleNative(true);
        MnarahAnimations.showToast(MnarahI18n.t('toast.notifOk'));
      } else if (perm === 'insecure') {
        MnarahAnimations.showToast(MnarahI18n.t('err.notifSecure'));
      } else if (perm === 'unsupported') {
        MnarahAnimations.showToast(MnarahI18n.t('err.notifUnsupported'));
      } else {
        MnarahAnimations.showToast(MnarahI18n.t('err.notifDenied'));
      }
    });

    el('btnResetProgress').addEventListener('click', () => {
      if (!confirm(MnarahI18n.t('confirm.reset'))) return;
      MnarahStorage.remove('progress');
      MnarahStorage.remove('stats');
      MnarahAnimations.showToast(MnarahI18n.t('toast.reset'));
      renderAll();
    });
  }

  async function updatePermissionStatuses() {
    const labels = {
      granted: MnarahI18n.t('perm.granted'), prompt: MnarahI18n.t('perm.prompt'), denied: MnarahI18n.t('perm.denied'),
      unsupported: MnarahI18n.t('perm.unsupported'), insecure: MnarahI18n.t('perm.insecure'), default: MnarahI18n.t('perm.prompt')
    };
    const locationState = await MnarahLocation.getPermissionState();
    const notificationState = MnarahNotifications.getPermissionState();
    el('locationPermissionStatus').textContent = MnarahI18n.t('perm.locationStatus', { state: labels[locationState] || locationState });
    el('notificationPermissionStatus').textContent = MnarahI18n.t('perm.notifStatus', { state: labels[notificationState] || notificationState });
    el('btnEnableLocation').disabled = locationState === 'denied' || locationState === 'unsupported' || locationState === 'insecure';
    el('btnEnableNotif').disabled = notificationState === 'denied' || notificationState === 'unsupported' || notificationState === 'insecure';
  }

  /* ---------------- Boot ---------------- */
  async function bootPrayerContext() {
    const detected = await refreshPrayerContext();
    ensureFreshBuckets();
    const periodChanged = detected !== state.period;
    if (periodChanged) {
      state.period = detected;
      state.frontIndex = 0;
    }
    renderAll();
    if (periodChanged && document.visibilityState === 'visible') {
      MnarahAnimations.showToast(MnarahI18n.t(detected === 'morning' ? 'toast.goodMorning' : 'toast.goodEvening'));
    }
    const settings = MnarahStorage.getSettings();
    MnarahAdhan.applyFromSettings(settings, trustedTimes(), (prayerName) => {
      MnarahAnimations.showToast(MnarahI18n.t('toast.prayerNow', { prayer: MnarahI18n.t('prayer.' + prayerName) }));
    });
    scheduleNative(false);
  }

  function scheduleNative(force) {
    if (!MnarahNative.isNative()) return;
    const place = MnarahPrayer.getPlace();
    const settings = MnarahStorage.getSettings();
    if (!place) return;
    const methodKey = MnarahPrayer.resolveMethod(settings, place.loc, place.city);
    MnarahNative.reschedule({ settings, place, methodKey, force: !!force }).then((r) => {
      if (r && r.reason && /^permission-/.test(r.reason)) updatePermissionStatuses();
      if (r && r.warning) {
        console.warn('Native notification scheduling warning:', r.warning);
        MnarahAnimations.showToast(MnarahI18n.t('err.exactAlarm'));
      }
    });
  }

  /* ---------------- Language & prayer place ---------------- */
  function initLanguage() {
    const raw = MnarahStorage.get('settings', null);
    const lang = raw && raw.lang ? raw.lang : MnarahI18n.detect();
    if (!(raw && raw.lang)) MnarahStorage.setSettings({ lang });
    MnarahI18n.setLang(lang);
    return lang;
  }

  function fillPlaceSelects() {
    const lang = MnarahI18n.getLang();
    const settings = MnarahStorage.getSettings();
    const city = el('citySelect');
    const method = el('methodSelect');
    if (!city || !method) return;
    city.replaceChildren();
    city.add(new Option(MnarahI18n.t('set.cityNone'), ''));
    [...MnarahCities.LIST].sort((a, b) => a.name[lang].localeCompare(b.name[lang], lang))
      .forEach((c) => city.add(new Option(c.name[lang], c.id)));
    city.value = settings.city || '';
    method.replaceChildren();
    method.add(new Option(MnarahI18n.t('set.methodAuto'), 'auto'));
    Object.entries(MnarahPrayer.METHODS).forEach(([key, m]) => method.add(new Option(m.label[lang], key)));
    method.value = settings.calculationMethod || 'auto';
  }

  function bindPlaceSelects() {
    fillPlaceSelects();
    el('citySelect').addEventListener('change', (e) => {
      MnarahStorage.setSettings({ city: e.target.value || null });
      bootPrayerContext();
    });
    el('methodSelect').addEventListener('change', (e) => {
      MnarahStorage.setSettings({ calculationMethod: e.target.value });
      bootPrayerContext();
    });
  }

  function onLanguageChanged() {
    MnarahAudioPlayer.stop().catch((error) => console.error('Unable to stop Adhkar audio:', error));
    MnarahI18n.apply();
    MnarahSettings.syncControlsToSettings(MnarahStorage.getSettings());
    fillPlaceSelects();
    renderAll();
    renderProfile();
    updatePermissionStatuses();
    MnarahNotifications.applyFromSettings(MnarahStorage.getSettings(), trustedTimes());
    scheduleNative(true);
    loadData(MnarahI18n.getLang())
      .then(() => {
        renderAll();
        if (el('panelSearch').classList.contains('open')) refreshSearchResults();
      })
      .catch((error) => {
        console.error('Unable to load Adhkar in the selected language:', error);
        state.data = emptySections();
        state.searchIndex = [];
        renderAll();
        if (el('panelSearch').classList.contains('open')) refreshSearchResults();
        MnarahAnimations.showToast(MnarahI18n.t('err.dataLoad'));
      });
  }

  async function init() {
    if (appReady) {
      renderProfile();
      return;
    }
    if (initPromise) return initPromise;

    initPromise = (async () => {
      let contentError = null;
      try {
        await loadData();
      } catch (error) {
        contentError = error;
        state.data = emptySections();
        state.contentVersion = null;
        state.searchIndex = [];
        console.error('Adhkar content is unavailable; continuing with offline app features:', error);
      }

      const settings = MnarahStorage.getSettings();
      MnarahSettings.apply(settings);
      MnarahI18n.apply();

      ['front', 'back'].forEach(bindCardTools);
      bindPlaceSelects();
      bindNavArrows();
      bindNav();
      bindSearch();
      bindSettings();
      updatePermissionStatuses();
      bindAccount();
      bindAdhanControls();
      bindAudioControls();
      renderProfile();

      MnarahAnimations.enableCardFlip(el('athkarCard'), {
        onFlip: setFlipped,
        getFlipped: () => state.flipped
      });

      renderAll();
      appReady = true;
      await MnarahNative.refreshPermission();
      await bootPrayerContext();
      MnarahSync.start();
      if (settings.locationEnabled) {
        MnarahLocation.getCachedOrRequest().then(() => bootPrayerContext());
      }
      MnarahNotifications.applyFromSettings(settings, trustedTimes());

      // Re-check period/prayer context every two minutes. Bind global listeners once.
      if (!prayerRefreshTimer) prayerRefreshTimer = setInterval(bootPrayerContext, 2 * 60 * 1000);
      if (!environmentListenersBound) {
        environmentListenersBound = true;
        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
          MnarahSettings.apply(MnarahStorage.getSettings());
        });

        window.addEventListener('online', () => {
          loadData()
            .then(() => {
              renderAll();
              refreshSearchResults();
            })
            .catch((error) => console.error('Adhkar content refresh failed:', error));
        });
      }

      setTimeout(() => {
        el('splash').classList.add('hide');
        if (contentError) MnarahAnimations.showToast(MnarahI18n.t('err.dataLoad'));
      }, 900);

      if ('serviceWorker' in navigator && window.isSecureContext) {
        navigator.serviceWorker.register('service-worker.js').catch(() => {});
      }
    })();

    try {
      await initPromise;
    } finally {
      initPromise = null;
    }
  }

  /* ---------------- Login gate ---------------- */
  function hideLoginScreen() {
    el('loginScreen')?.classList.add('hide');
  }

  function showLoginScreen() {
    el('loginScreen')?.classList.remove('hide');
  }

  function watchGoogleAuthState() {
    MnarahAuth.watchAuthState({
      onSignedIn: (user) => {
        MnarahStorage.setUser(user);
        hideLoginScreen();
        if (appReady) renderProfile();
        else init();
      },
      onSignedOut: () => {
        const currentUser = MnarahStorage.getUser();
        if (!currentUser || currentUser.provider !== 'guest') showLoginScreen();
      }
    });
  }

  function onLoggedIn(user) {
    MnarahStorage.setUser(user);
    hideLoginScreen();
    if (user && user.provider === 'google') watchGoogleAuthState();
    if (appReady) renderProfile();
    else init();
  }

  function bindLoginScreen() {
    el('btnLoginGoogle').addEventListener('click', () => {
      MnarahAuth.signInWithGoogle({
        onSuccess: onLoggedIn,
        onError: (reason) => {
          if (reason === 'firebase-not-configured') {
            MnarahAnimations.showToast(MnarahI18n.t('err.fbConfig'));
          } else if (reason.includes('auth/unauthorized-domain')) {
            MnarahAnimations.showToast(MnarahI18n.t('err.fbDomain'));
          } else if (reason.includes('auth/operation-not-allowed')) {
            MnarahAnimations.showToast(MnarahI18n.t('err.fbOp'));
          } else if (reason.includes('auth/popup-blocked')) {
            MnarahAnimations.showToast(MnarahI18n.t('err.popup'));
          } else if (reason.includes('SIGN_IN_CANCELED') || reason.includes('auth/popup-closed-by-user') || reason.includes('auth/cancelled-popup-request')) {
            // المستخدم أغلق النافذة بنفسه — لا داعي لإظهار رسالة خطأ
          } else if (reason.includes('native-auth-plugin-unavailable') ||
              reason.includes('native-google-credential-missing') || reason.includes('google-native-error')) {
            console.error('Native Google sign-in is not configured:', reason);
            MnarahAnimations.showToast(MnarahI18n.t('err.nativeGoogle'));
          } else {
            console.error('Google sign-in failed:', reason);
            MnarahAnimations.showToast(MnarahI18n.t('err.google'));
          }
        }
      });
    });


    el('btnLoginGuest').addEventListener('click', () => {
      onLoggedIn(MnarahAuth.continueAsGuest());
    });
  }

  function bindLoginLanguage() {
    document.querySelectorAll('#loginLang button').forEach((b) => b.addEventListener('click', () => {
      MnarahStorage.setSettings({ lang: b.dataset.lang });
      MnarahI18n.setLang(b.dataset.lang);
    }));
  }

  function boot() {
    initLanguage();
    bindLoginLanguage();
    bindLoginScreen();

    const existingUser = MnarahStorage.getUser();
    if (existingUser) {
      hideLoginScreen();
      init();
      if (existingUser.provider === 'google') watchGoogleAuthState();
    }
    // Without a local session, the login screen remains visible until guest
    // mode is selected or Firebase restores/signs in a Google account.
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
