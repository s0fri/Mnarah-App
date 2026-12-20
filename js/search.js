/**
 * search.js
 * Instant search + filtering across all loaded Athkar (morning,
 * evening, after-prayer). Pure data in/out — no DOM.
 */
const MnarahSearch = (() => {
  function buildIndex(dataByPeriod) {
    const index = [];
    for (const period of Object.keys(dataByPeriod)) {
      for (const dhikr of dataByPeriod[period].athkar) {
        index.push({ ...dhikr, period });
      }
    }
    return index;
  }

  function normalize(str) {
    return (str || '')
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '') // strip Arabic diacritics/tatweel
      .toLowerCase();
  }

  function query(index, { text = '', filter = 'all' } = {}) {
    const q = normalize(text).trim();
    return index.filter((d) => {
      if (q) {
        const hay = normalize(d.title + ' ' + d.text + ' ' + d.reference);
        if (!hay.includes(q)) return false;
      }
      switch (filter) {
        case 'favorites':
          return MnarahStorage.isFavorite(d.id);
        case 'completed':
          return MnarahStorage.isCompleted(d.period, d.id);
        case 'incomplete':
          return !MnarahStorage.isCompleted(d.period, d.id);
        case 'long':
          return d.text.length > 200;
        case 'short':
          return d.text.length <= 200;
        default:
          return true;
      }
    });
  }

  return { buildIndex, query };
})();
