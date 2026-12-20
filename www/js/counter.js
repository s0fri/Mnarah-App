/**
 * counter.js
 * Per-dhikr repeat counter logic. Talks to MnarahStorage for
 * persistence and returns plain result objects; app.js decides how
 * to animate/render them. Keeping this DOM-free makes it trivial to
 * reuse in a Flutter BLoC/controller later.
 */
const MnarahCounter = (() => {
  function increment(period, dhikr) {
    const result = MnarahStorage.bumpCount(period, dhikr.id, dhikr.repeatCount || 1);
    if (result.didIncrement) MnarahStorage.recordRep();
    if (navigator.vibrate && result.didIncrement) {
      navigator.vibrate(result.justCompleted ? [20, 40, 20] : 12);
    }
    return result;
  }

  function getState(period, dhikr) {
    const count = MnarahStorage.getCount(period, dhikr.id);
    const target = dhikr.repeatCount || 1;
    return { count, target, completed: count >= target, percent: Math.min(100, Math.round((count / target) * 100)) };
  }

  /** SVG stroke-dash helpers for the progress ring. r = radius. */
  function ringDash(percent, r = 40) {
    const circumference = 2 * Math.PI * r;
    const offset = circumference * (1 - percent / 100);
    return { circumference, offset };
  }

  return { increment, getState, ringDash };
})();
