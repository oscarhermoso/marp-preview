import { extractTargetUrl, fetchMarkdown } from './url.js';
import { createSlideViewer } from './viewer.js';

const landingEl = document.getElementById('landing');
const formEl = document.getElementById('previewform');
const fileInputEl = document.getElementById('file');
const prefixExampleEl = document.getElementById('prefix-example');
const formErrorEl = document.getElementById('form-error');

const statusScreenEl = document.getElementById('status-screen');
const statusMessageEl = document.getElementById('status-message');
const statusDetailEl = document.getElementById('status-detail');
const statusBackEl = document.getElementById('status-back');

const viewerEl = document.getElementById('viewer');
const slidesContainerEl = document.getElementById('slides-container');
const hudEl = document.getElementById('hud');
const hudPrevEl = document.getElementById('hud-prev');
const hudNextEl = document.getElementById('hud-next');
const hudCounterEl = document.getElementById('hud-counter');
const hudFullscreenEl = document.getElementById('hud-fullscreen');
const hudSourceEl = document.getElementById('hud-source');
const hudHomeEl = document.getElementById('hud-home');

const baseHref = `${window.location.origin}${window.location.pathname}`;

function showLanding(errorText = '') {
  statusScreenEl.hidden = true;
  viewerEl.hidden = true;
  landingEl.hidden = false;

  if (prefixExampleEl) {
    prefixExampleEl.textContent = `${baseHref}?`;
  }

  if (errorText) {
    formErrorEl.textContent = errorText;
    formErrorEl.hidden = false;
  } else {
    formErrorEl.hidden = true;
  }
}

function showLoading(targetUrl) {
  landingEl.hidden = true;
  viewerEl.hidden = true;
  statusScreenEl.hidden = false;
  statusMessageEl.textContent = 'Loading Marp slides…';
  statusDetailEl.textContent = targetUrl;
  statusDetailEl.hidden = false;
  statusBackEl.hidden = true;
}

function showError(message, detail = '') {
  landingEl.hidden = true;
  viewerEl.hidden = true;
  statusScreenEl.hidden = false;
  statusMessageEl.textContent = message;
  if (detail) {
    statusDetailEl.textContent = detail;
    statusDetailEl.hidden = false;
  } else {
    statusDetailEl.hidden = true;
  }
  statusBackEl.href = baseHref;
  statusBackEl.hidden = false;
}

formEl.addEventListener('submit', (event) => {
  event.preventDefault();
  const value = fileInputEl.value.trim();
  if (!value) {
    formErrorEl.textContent = 'Please enter a URL to a Marp Markdown file.';
    formErrorEl.hidden = false;
    fileInputEl.focus();
    return;
  }
  window.location.href = `${baseHref}?${value}`;
});

async function init() {
  if (hudHomeEl) hudHomeEl.href = baseHref;

  const targetUrl = extractTargetUrl(window.location.search);
  if (!targetUrl) {
    showLanding();
    return;
  }

  showLoading(targetUrl);

  try {
    const [{ markdown, rawUrl, sourceUrl, filename }, { mountMarpSlides }, { extractDeckTitle }] =
      await Promise.all([
        fetchMarkdown(targetUrl, window.location.href),
        import('./renderer.js'),
        import('./compile.js'),
      ]);

    const { slideElements, slideCount } = mountMarpSlides({
      container: slidesContainerEl,
      markdown,
      rawUrl,
      previewBaseHref: baseHref,
    });

    if (slideCount === 0) {
      showError('No slides could be rendered from this file.', sourceUrl);
      return;
    }

    document.title = extractDeckTitle(markdown, filename);

    statusScreenEl.hidden = true;
    landingEl.hidden = true;
    viewerEl.hidden = false;

    createSlideViewer({
      viewerEl,
      slideElements,
      hudEl,
      prevBtn: hudPrevEl,
      nextBtn: hudNextEl,
      counterEl: hudCounterEl,
      fullscreenBtn: hudFullscreenEl,
      sourceLink: hudSourceEl,
      sourceUrl,
    });
  } catch (error) {
    console.error(error);
    showError('Could not load Marp slides.', error?.message || String(error));
  }
}

init();
