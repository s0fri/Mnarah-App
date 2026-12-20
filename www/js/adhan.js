/**
 * adhan.js
 * Plays the Adhan (call to prayer) audio automatically at each of the
 * 5 daily prayer times, using the same timings computed by prayer.js.
 *
 * NOTE ON AUDIO: no Adhan recording ships in this repo. Reciter
 * recordings are typically copyrighted, so rather than bundling one
 * without permission, this module expects the site owner to drop
 * their own licensed/permitted file at assets/audio/adhan.mp3 (and
 * optionally a shorter assets/audio/beep.mp3 for the "silent" chime
 * mode). Until a real file is added, a short synthesized chime
 * (generated in-browser with the Web Audio API) is used as a
 * functional placeholder so the feature is fully wired and testable.
 */
const MnarahAdhan = (() => {
  const PRAYER_NAMES = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
  let timers = [];
  let audioEl = null;

  function ensureAudioEl() {
    if (audioEl) return audioEl;
    audioEl = document.getElementById('adhanAudio');
    if (!audioEl) {
      audioEl = document.createElement('audio');
      audioEl.id = 'adhanAudio';
      audioEl.preload = 'auto';
      audioEl.src = 'assets/audio/adhan.mp3';
      document.body.appendChild(audioEl);
    }
    return audioEl;
  }

  /** Fallback chime synthesized with Web Audio API — used only if
   *  assets/audio/adhan.mp3 fails to load (e.g. not provided yet). */
  function playSynthChime(volume = 0.7) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const ctx = new Ctx();
      const notes = [660, 550, 440];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const start = ctx.currentTime + i * 0.55;
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(volume * 0.5, start + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.5);
        osc.connect(gain).connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.55);
      });
    } catch (e) { /* Web Audio unsupported — silently skip */ }
  }

  function play(volume = 0.7) {
    const el = ensureAudioEl();
    el.volume = volume;
    el.currentTime = 0;
    const playPromise = el.play();
    if (playPromise && playPromise.catch) {
      playPromise.catch(() => playSynthChime(volume));
    }
  }

  function stop() {
    if (audioEl) { audioEl.pause(); audioEl.currentTime = 0; }
  }

  function clearAll() {
    timers.forEach(clearTimeout);
    timers = [];
  }

  function msUntil(hh, mm) {
    const now = new Date();
    const target = new Date();
    target.setHours(hh, mm, 0, 0);
    if (target <= now) target.setDate(target.getDate() + 1);
    return target - now;
  }

  function scheduleOne(name, hhmm, volume, onFire) {
    if (!hhmm) return;
    const minutes = MnarahPrayer.hhmmToMinutes(hhmm);
    if (minutes === null) return;
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    const delay = msUntil(h, m);
    const id = setTimeout(function fire() {
      play(volume);
      if (onFire) onFire(name);
      timers.push(setTimeout(fire, 24 * 60 * 60 * 1000));
    }, delay);
    timers.push(id);
  }

  /** settings.adhan = { enabled: bool, volume: 0..1, prayers: {Fajr:true,...} } */
  function applyFromSettings(settings, prayerTimes, onFire) {
    clearAll();
    if (typeof MnarahNative !== 'undefined' && MnarahNative.isNative()) return; // the OS schedules it
    const cfg = settings.adhan;
    if (!cfg || !cfg.enabled || !prayerTimes) return;
    PRAYER_NAMES.forEach((name) => {
      if (cfg.prayers && cfg.prayers[name] === false) return;
      scheduleOne(name, prayerTimes[name], cfg.volume ?? 0.7, onFire);
    });
  }

  function testPlay(volume) { play(volume ?? 0.7); }

  return { applyFromSettings, clearAll, play, stop, testPlay };
})();
