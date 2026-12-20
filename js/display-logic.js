/**
 * display-logic.js
 * Pure (DOM-free) state machine for the mosque display: which prayer is
 * next, whether we are between adhan and iqama, or inside the "prayer in
 * progress" window. Unit-tested in tests/display.test.js.
 */
const MnarahDisplayLogic = (() => {
  const ORDER = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
  // Iqama delay in minutes after the adhan. These are only starting values:
  // every mosque sets its own (?iqama=Fajr:25,Isha:10).
  const DEFAULT_IQAMA = { Fajr: 20, Dhuhr: 15, Asr: 15, Maghrib: 10, Isha: 15 };

  function parseIqama(str, base) {
    const out = { ...(base || DEFAULT_IQAMA) };
    String(str || '').split(',').forEach((pair) => {
      const [name, min] = pair.split(':');
      const n = Number(min);
      if (ORDER.includes(name) && Number.isFinite(n) && n >= 0 && n <= 120) out[name] = n;
    });
    return out;
  }

  /**
   * @param now        Date
   * @param day        { Fajr, Sunrise, Dhuhr, Asr, Maghrib, Isha } Dates for today
   * @param tomorrowFajr Date
   * @param opts       { iqama: {name:minutes}, silenceMin: number }
   */
  function phaseAt(now, day, tomorrowFajr, opts) {
    const iqama = (opts && opts.iqama) || DEFAULT_IQAMA;
    const silenceMin = opts && Number.isFinite(opts.silenceMin) ? opts.silenceMin : 10;
    const t = now.getTime();
    let current = null;
    let next = null;
    for (const name of ORDER) {
      if (day[name].getTime() <= t) current = name;
      else if (!next) next = { name, at: day[name] };
    }
    if (!next) next = { name: 'Fajr', at: tomorrowFajr, tomorrow: true };
    if (!current) current = 'Isha'; // after midnight, before Fajr

    let phase = 'normal';
    let phaseName = null;
    let iqamaAt = null;
    let phaseEndsAt = null;
    for (const name of ORDER) {
      const a = day[name].getTime();
      const iq = a + (iqama[name] ?? 0) * 60000;
      if (t >= a && t < iq) { phase = 'iqama'; phaseName = name; iqamaAt = new Date(iq); phaseEndsAt = iqamaAt; break; }
      const end = iq + silenceMin * 60000;
      if (t >= iq && t < end) { phase = 'prayer'; phaseName = name; iqamaAt = new Date(iq); phaseEndsAt = new Date(end); break; }
    }
    return { current, next, msToNext: next.at.getTime() - t, phase, phaseName, iqamaAt, phaseEndsAt };
  }

  function formatCountdown(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    const p = (n) => String(n).padStart(2, '0');
    return h > 0 ? `${p(h)}:${p(m)}:${p(sec)}` : `${p(m)}:${p(sec)}`;
  }

  return { ORDER, DEFAULT_IQAMA, parseIqama, phaseAt, formatCountdown };
})();
if (typeof module !== 'undefined') module.exports = MnarahDisplayLogic;
