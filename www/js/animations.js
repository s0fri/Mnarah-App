/**
 * animations.js
 * Small, dependency-free animation helpers: card flip (tap/drag/keyboard),
 * toasts, and generic panel open/close transitions. Respects the
 * reduced-motion setting via the --motion-scale CSS var already set on :root.
 */
const MnarahAnimations = (() => {
  let toastTimer = null;

  function showToast(message, { icon = '' } = {}) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.replaceChildren();
    if (icon) {
      const iconEl = document.createElement('span');
      iconEl.textContent = icon;
      el.appendChild(iconEl);
    }
    const messageEl = document.createElement('span');
    messageEl.textContent = message;
    el.appendChild(messageEl);
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
  }

  function openPanel(panelId) {
    document.getElementById(panelId)?.classList.add('open');
    document.getElementById('panelOverlay')?.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeAllPanels() {
    document.querySelectorAll('.panel.open').forEach(p => p.classList.remove('open'));
    document.getElementById('panelOverlay')?.classList.remove('open');
    document.body.style.overflow = '';
  }

  /** Wires tap / swipe / keyboard flipping onto a card element.
   *  onFlip(nextState:boolean) is called once the intended flip is known. */
  function enableCardFlip(cardEl, { onFlip, getFlipped }) {
    let startX = null, startY = null, dragging = false, moved = false;

    cardEl.setAttribute('tabindex', '0');
    cardEl.setAttribute('role', 'button');
    cardEl.setAttribute('aria-label', MnarahI18n.t('card.flipAria'));

    cardEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        onFlip(!getFlipped());
      }
    });

    cardEl.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.no-flip')) return;
      startX = e.clientX; startY = e.clientY; dragging = true; moved = false;
      cardEl.setPointerCapture(e.pointerId);
    });

    cardEl.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 8) {
        moved = true;
        cardEl.classList.add('dragging');
        const dampened = Math.max(-160, Math.min(160, dx)) / 160;
        cardEl.style.setProperty('--drag-deg', `${-dampened * 60}deg`);
      }
    });

    function endDrag(e) {
      if (!dragging) return;
      dragging = false;
      const dx = (e.clientX ?? startX) - startX;
      cardEl.classList.remove('dragging');
      cardEl.style.removeProperty('--drag-deg');
      if (moved && Math.abs(dx) > 40) {
        onFlip(!getFlipped());
      } else if (!moved && !e.target.closest('.no-flip')) {
        onFlip(!getFlipped());
      }
    }

    cardEl.addEventListener('pointerup', endDrag);
    cardEl.addEventListener('pointercancel', () => {
      dragging = false; cardEl.classList.remove('dragging'); cardEl.style.removeProperty('--drag-deg');
    });
  }

  function pulseRing(ringWrapEl) {
    ringWrapEl.classList.remove('pulse');
    void ringWrapEl.offsetWidth; // reflow to restart animation
    ringWrapEl.classList.add('pulse');
  }

  function glowComplete(ringWrapEl) {
    ringWrapEl.classList.add('done-glow');
    setTimeout(() => ringWrapEl.classList.remove('done-glow'), 1000);
  }

  function crossfadeText(el, updateFn) {
    el.classList.add('swap-out');
    setTimeout(() => {
      updateFn();
      el.classList.remove('swap-out');
    }, 180);
  }

  return { showToast, openPanel, closeAllPanels, enableCardFlip, pulseRing, glowComplete, crossfadeText };
})();
