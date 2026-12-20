/**
 * settings.js
 * Applies persisted settings to the DOM (theme, text size, motion,
 * contrast, language) and wires the Settings panel controls.
 */
const MnarahSettings = (() => {
  function resolveTheme(theme) {
    if (theme === 'system') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return theme;
  }

  function apply(settings) {
    const root = document.documentElement;
    root.setAttribute('data-theme', resolveTheme(settings.theme));
    root.setAttribute('data-text-size', settings.textSize);
    root.setAttribute('data-contrast', settings.highContrast ? 'high' : 'normal');
    root.setAttribute('data-reduced-motion', settings.reducedMotion ? 'true' : 'false');

    const speedMap = { slow: 1.6, normal: 1, fast: 0.6, off: 0 };
    root.style.setProperty('--motion-scale', settings.reducedMotion ? 0 : (speedMap[settings.animationSpeed] ?? 1));

    const cardScale = { small: '380px', medium: '460px', large: '540px' };
    root.style.setProperty('--card-max-width', cardScale[settings.cardSize] || '460px');
  }

  function bindPanel({ onChange }) {
    const panel = document.getElementById('panelSettings');
    if (!panel) return;

    panel.querySelectorAll('.segmented[data-setting]').forEach((group) => {
      const key = group.dataset.setting;
      group.querySelectorAll('button').forEach((btn) => {
        btn.addEventListener('click', () => {
          group.querySelectorAll('button').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          onChange({ [key]: btn.dataset.value });
        });
      });
    });

    // FIX: previously only `input[data-setting]` was selected, which
    // silently skipped every checkbox that instead uses
    // `data-setting-path` (adhan.enabled, notifications.morning/evening/
    // prayer) — those toggles never got a click handler at all.
    panel.querySelectorAll('.toggle input[data-setting], .toggle input[data-setting-path]').forEach((input) => {
      const key = input.dataset.setting;
      const path = input.dataset.settingPath; // e.g. "notifications.morning"
      input.addEventListener('change', () => {
        if (path) {
          const [parent, child] = path.split('.');
          const current = MnarahStorage.getSettings()[parent] || {};
          onChange({ [parent]: { ...current, [child]: input.checked } });
        } else {
          onChange({ [key]: input.checked });
        }
      });
    });
  }

  function syncControlsToSettings(settings) {
    const panel = document.getElementById('panelSettings');
    if (!panel) return;
    panel.querySelectorAll('.segmented[data-setting]').forEach((group) => {
      const key = group.dataset.setting;
      group.querySelectorAll('button').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.value === String(settings[key]));
      });
    });
    panel.querySelectorAll('.toggle input[data-setting], .toggle input[data-setting-path]').forEach((input) => {
      const key = input.dataset.setting;
      const path = input.dataset.settingPath;
      if (path) {
        const [parent, child] = path.split('.');
        input.checked = !!(settings[parent] && settings[parent][child]);
      } else {
        input.checked = !!settings[key];
      }
    });
  }

  return { apply, resolveTheme, bindPanel, syncControlsToSettings };
})();
