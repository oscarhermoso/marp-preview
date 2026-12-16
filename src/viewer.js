const HUD_IDLE_MS = 2400;

/**
 * Parse a 1-based slide number from location.hash (e.g. "#3" -> index 2).
 */
export function parseSlideIndexFromHash(hash, totalSlides) {
  if (!hash || totalSlides <= 0) return 0;
  const num = Number.parseInt(hash.replace(/^#/, ''), 10);
  if (!Number.isFinite(num) || num < 1) return 0;
  return Math.min(num - 1, totalSlides - 1);
}

/**
 * Initialize slide-by-slide navigation, keyboard shortcuts, touch swipe, fullscreen, and auto-hiding HUD.
 */
export function createSlideViewer({
  viewerEl,
  slideElements,
  hudEl,
  prevBtn,
  nextBtn,
  counterEl,
  fullscreenBtn,
  sourceLink,
  sourceUrl,
}) {
  const total = slideElements.length;
  let currentIndex = parseSlideIndexFromHash(window.location.hash, total);
  let hudTimer = null;

  if (sourceLink && sourceUrl) {
    sourceLink.href = sourceUrl;
  }

  function renderSlide(index, updateHash = true) {
    if (total === 0) return;

    const clamped = Math.max(0, Math.min(index, total - 1));
    currentIndex = clamped;

    slideElements.forEach((el, i) => {
      el.classList.toggle('marp-slide-active', i === currentIndex);
    });

    counterEl.textContent = `${currentIndex + 1} / ${total}`;
    prevBtn.disabled = currentIndex === 0;
    nextBtn.disabled = currentIndex === total - 1;

    if (updateHash) {
      const targetHash = `#${currentIndex + 1}`;
      if (window.location.hash !== targetHash) {
        history.replaceState(null, '', `${window.location.pathname}${window.location.search}${targetHash}`);
      }
    }
  }

  function next() {
    renderSlide(currentIndex + 1);
  }

  function prev() {
    renderSlide(currentIndex - 1);
  }

  function showHudTemporarily() {
    hudEl.classList.remove('hud-hidden');
    if (hudTimer) clearTimeout(hudTimer);
    hudTimer = setTimeout(() => {
      if (!hudEl.matches(':hover')) {
        hudEl.classList.add('hud-hidden');
      }
    }, HUD_IDLE_MS);
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      viewerEl.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  prevBtn.addEventListener('click', () => {
    prev();
    showHudTemporarily();
  });

  nextBtn.addEventListener('click', () => {
    next();
    showHudTemporarily();
  });

  fullscreenBtn.addEventListener('click', () => {
    toggleFullscreen();
    showHudTemporarily();
  });

  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;

    const tag = event.target?.tagName?.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || event.target?.isContentEditable) return;

    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
      case 'PageDown':
      case ' ':
      case 'Enter':
      case 'l':
      case 'j':
        event.preventDefault();
        next();
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
      case 'PageUp':
      case 'Backspace':
      case 'h':
      case 'k':
        event.preventDefault();
        prev();
        break;
      case 'Home':
        event.preventDefault();
        renderSlide(0);
        break;
      case 'End':
        event.preventDefault();
        renderSlide(total - 1);
        break;
      case 'f':
      case 'F':
        event.preventDefault();
        toggleFullscreen();
        break;
      default:
        break;
    }
  });

  window.addEventListener('hashchange', () => {
    const hashIndex = parseSlideIndexFromHash(window.location.hash, total);
    if (hashIndex !== currentIndex) {
      renderSlide(hashIndex, false);
    }
  });

  // Basic touch swipe navigation
  let touchStartX = null;
  let touchStartY = null;

  viewerEl.addEventListener(
    'touchstart',
    (event) => {
      if (event.touches.length !== 1) return;
      touchStartX = event.touches[0].clientX;
      touchStartY = event.touches[0].clientY;
    },
    { passive: true },
  );

  viewerEl.addEventListener(
    'touchend',
    (event) => {
      if (touchStartX === null || event.changedTouches.length !== 1) return;
      const dx = event.changedTouches[0].clientX - touchStartX;
      const dy = event.changedTouches[0].clientY - touchStartY;
      touchStartX = null;
      touchStartY = null;

      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
        if (dx < 0) next();
        else prev();
      }
    },
    { passive: true },
  );

  viewerEl.addEventListener('mousemove', showHudTemporarily, { passive: true });
  viewerEl.addEventListener('touchstart', showHudTemporarily, { passive: true });

  renderSlide(currentIndex, Boolean(window.location.hash));
  showHudTemporarily();

  return {
    next,
    prev,
    goTo: renderSlide,
    getCurrentIndex: () => currentIndex,
  };
}
