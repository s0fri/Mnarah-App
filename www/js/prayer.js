/**
 * prayer.js
 * Prayer times are calculated ON THE DEVICE with the open-source "adhan"
 * library (MIT, vendored in js/vendor). No network, no third-party API, and
 * the user's coordinates never leave the phone.
 *
 * Also exposes pure helpers: which Athkar period is it (morning/evening),
 * which prayer was just performed, and upcoming times for schedulers.
 */
const MnarahPrayer = (() => {
  const PRAYER_ORDER = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

  // Only used so the card can show *something* with no location; never used
  // to ring an Adhan (see trustedTimes() in app.js).
  const FALLBACK_TIMES = {
    Fajr: '05:00', Sunrise: '06:20', Dhuhr: '12:30',
    Asr: '15:45', Sunset: '18:25', Maghrib: '18:30', Isha: '20:00'
  };

  /** key -> factory. Algeria: Fajr 18°, Isha 17° (verify against your local
   *  mosque / ministry timetable; use the adjustments setting if it differs). */
  const METHODS = {
    algeria:      { label: { ar: 'الجزائر (18° / 17°)', en: 'Algeria (18° / 17°)', fr: 'Algérie (18° / 17°)' },
                    make: () => { const p = adhan.CalculationMethod.Other(); p.fajrAngle = 18; p.ishaAngle = 17; return p; } },
    mwl:          { label: { ar: 'رابطة العالم الإسلامي', en: 'Muslim World League', fr: 'Ligue islamique mondiale' }, make: () => adhan.CalculationMethod.MuslimWorldLeague() },
    egypt:        { label: { ar: 'الهيئة المصرية العامة للمساحة', en: 'Egyptian General Authority of Survey', fr: 'Autorité générale égyptienne' }, make: () => adhan.CalculationMethod.Egyptian() },
    ummalqura:    { label: { ar: 'أم القرى (مكة)', en: 'Umm al-Qura (Makkah)', fr: 'Umm al-Qura (La Mecque)' }, make: () => adhan.CalculationMethod.UmmAlQura() },
    karachi:      { label: { ar: 'جامعة العلوم الإسلامية، كراتشي', en: 'University of Islamic Sciences, Karachi', fr: 'Université des sciences islamiques de Karachi' }, make: () => adhan.CalculationMethod.Karachi() },
    dubai:        { label: { ar: 'الإمارات', en: 'UAE (Dubai)', fr: 'Émirats (Dubaï)' }, make: () => adhan.CalculationMethod.Dubai() },
    qatar:        { label: { ar: 'قطر', en: 'Qatar', fr: 'Qatar' }, make: () => adhan.CalculationMethod.Qatar() },
    kuwait:       { label: { ar: 'الكويت', en: 'Kuwait', fr: 'Koweït' }, make: () => adhan.CalculationMethod.Kuwait() },
    turkey:       { label: { ar: 'تركيا (ديانت)', en: 'Turkey (Diyanet, approx.)', fr: 'Turquie (Diyanet, approx.)' }, make: () => adhan.CalculationMethod.Turkey() },
    singapore:    { label: { ar: 'سنغافورة / ماليزيا / إندونيسيا', en: 'Singapore / Malaysia / Indonesia', fr: 'Singapour / Malaisie / Indonésie' }, make: () => adhan.CalculationMethod.Singapore() },
    tehran:       { label: { ar: 'طهران', en: 'Tehran', fr: 'Téhéran' }, make: () => adhan.CalculationMethod.Tehran() },
    northamerica: { label: { ar: 'أمريكا الشمالية (ISNA)', en: 'North America (ISNA)', fr: 'Amérique du Nord (ISNA)' }, make: () => adhan.CalculationMethod.NorthAmerica() },
    moonsighting: { label: { ar: 'لجنة رؤية الهلال', en: 'Moonsighting Committee', fr: 'Moonsighting Committee' }, make: () => adhan.CalculationMethod.MoonsightingCommittee() },
  };

  const COUNTRY_METHOD = { DZ: 'algeria', EG: 'egypt', SA: 'ummalqura', AE: 'dubai', QA: 'qatar', KW: 'kuwait',
    PK: 'karachi', TR: 'turkey', IR: 'tehran', SG: 'singapore', MY: 'singapore', ID: 'singapore', US: 'northamerica', CA: 'northamerica' };
  const TZ_METHOD = { 'Africa/Algiers': 'algeria', 'Africa/Cairo': 'egypt', 'Asia/Riyadh': 'ummalqura', 'Asia/Dubai': 'dubai',
    'Asia/Qatar': 'qatar', 'Asia/Kuwait': 'kuwait', 'Asia/Karachi': 'karachi', 'Europe/Istanbul': 'turkey', 'Asia/Tehran': 'tehran',
    'Asia/Singapore': 'singapore', 'Asia/Kuala_Lumpur': 'singapore', 'Asia/Jakarta': 'singapore' };

  /** 'auto' picks by selected city's country, else by timezone, else MWL. */
  function resolveMethod(settings, loc, city) {
    const chosen = settings && settings.calculationMethod;
    if (chosen && chosen !== 'auto' && METHODS[chosen]) return chosen;
    if (city && COUNTRY_METHOD[city.country]) return COUNTRY_METHOD[city.country];
    const tz = (loc && loc.timezone) || (typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : '');
    if (TZ_METHOD[tz]) return TZ_METHOD[tz];
    if (/^America\//.test(tz)) return 'northamerica';
    return 'mwl';
  }

  function hhmmToMinutes(hhmm) {
    if (!hhmm) return null;
    const clean = String(hhmm).split(' ')[0];
    const [h, m] = clean.split(':').map(Number);
    if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) return null;
    return h * 60 + m;
  }

  function nowMinutes() {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  }

  function fmt(date, timeZone) {
    return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone }).format(date);
  }

  function buildParams(methodKey, coords, adjustments) {
    const method = METHODS[methodKey] || METHODS.mwl;
    const params = method.make();
    params.highLatitudeRule = adhan.HighLatitudeRule.recommended(coords);
    if (adjustments) {
      ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'].forEach((k) => {
        const v = Number(adjustments[k] ?? adjustments[k[0].toUpperCase() + k.slice(1)]);
        if (Number.isFinite(v)) params.adjustments[k] = v;
      });
    }
    return params;
  }

  /** Pure: Date objects for one day. */
  function computeDay(lat, lon, date, methodKey, adjustments) {
    const coords = new adhan.Coordinates(lat, lon);
    const pt = new adhan.PrayerTimes(coords, date, buildParams(methodKey, coords, adjustments));
    return { Fajr: pt.fajr, Sunrise: pt.sunrise, Dhuhr: pt.dhuhr, Asr: pt.asr, Maghrib: pt.maghrib, Isha: pt.isha };
  }

  /** Pure: "HH:MM" strings (in `timeZone`, default device local). */
  function computeTimes(lat, lon, date, methodKey, adjustments, timeZone) {
    const d = computeDay(lat, lon, date, methodKey, adjustments);
    const out = {};
    Object.keys(d).forEach((k) => { out[k] = fmt(d[k], timeZone); });
    out.Sunset = out.Maghrib;
    return out;
  }

  /** Next `days` days of Date objects, for native scheduled notifications. */
  function computeRange(lat, lon, start, days, methodKey, adjustments) {
    const list = [];
    for (let i = 0; i < days; i++) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i, 12, 0, 0);
      list.push({ date: MnarahStorage.todayStr(d), times: computeDay(lat, lon, d, methodKey, adjustments) });
    }
    return list;
  }

  /** Where are we? A chosen city wins over GPS. */
  function getPlace() {
    const settings = MnarahStorage.getSettings();
    const city = settings.city && typeof MnarahCities !== 'undefined' ? MnarahCities.byId(settings.city) : null;
    const loc = MnarahStorage.getLocation();
    if (city) return { lat: city.lat, lon: city.lon, city, loc };
    if (loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lon)) return { lat: loc.lat, lon: loc.lon, city: null, loc };
    return null;
  }

  async function getTodayTimes() {
    const settings = MnarahStorage.getSettings();
    const place = getPlace();
    if (place) {
      try {
        const methodKey = resolveMethod(settings, place.loc, place.city);
        const times = computeTimes(place.lat, place.lon, new Date(), methodKey, settings.prayerAdjust);
        return { times, source: 'offline', method: methodKey, place };
      } catch (e) { /* fall through to placeholder */ }
    }
    return { times: FALLBACK_TIMES, source: 'fallback', method: null, place: null };
  }

  /** morning: Fajr <= now < Asr.  evening: Asr <= now < next Fajr. */
  function getPeriod(times) {
    const now = nowMinutes();
    const fajr = hhmmToMinutes(times.Fajr);
    const asr = hhmmToMinutes(times.Asr);
    if (fajr === null || asr === null) return 'morning';
    if (now >= fajr && now < asr) return 'morning';
    return 'evening';
  }

  /** Most recently passed prayer if within `windowMin` minutes, else null. */
  function getRecentPrayer(times, windowMin = 60) {
    const now = nowMinutes();
    let best = null;
    let bestDelta = Infinity;
    for (const name of PRAYER_ORDER) {
      const t = hhmmToMinutes(times[name]);
      if (t === null) continue;
      let delta = now - t;
      if (delta < 0) delta += 24 * 60;
      if (delta >= 0 && delta <= windowMin && delta < bestDelta) { best = name; bestDelta = delta; }
    }
    return best;
  }

  function minutesUntilNextFajr(times) {
    const now = nowMinutes();
    const fajr = hhmmToMinutes(times.Fajr);
    if (fajr === null) return null;
    return now < fajr ? fajr - now : (24 * 60 - now) + fajr;
  }

  return {
    getTodayTimes, getPlace, getPeriod, getRecentPrayer, hhmmToMinutes, nowMinutes, minutesUntilNextFajr,
    computeTimes, computeDay, computeRange, resolveMethod, buildParams,
    METHODS, PRAYER_ORDER, FALLBACK_TIMES
  };
})();
if (typeof module !== 'undefined') module.exports = MnarahPrayer;
