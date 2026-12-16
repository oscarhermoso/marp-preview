import browser from '@marp-team/marp-core/browser';
import { compileMarp } from './compile.js';
import { resolveRelativeUrl, rewriteCssUrls } from './url.js';

const STYLE_ELEMENT_ID = 'marp-rendered-style';
const DANGEROUS_PROTOCOL_RE = /^\s*(?:javascript|vbscript|data:text\/html):/i;

/**
 * Strip unsafe script tags, inline event handlers, and javascript: URLs from a DOM subtree.
 */
function sanitizeElementTree(root) {
  root.querySelectorAll('script, object, embed').forEach((el) => el.remove());

  root.querySelectorAll('*').forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      if (name.startsWith('on')) {
        el.removeAttribute(attr.name);
        continue;
      }
      if (
        (name === 'href' || name === 'src' || name === 'xlink:href' || name === 'action') &&
        DANGEROUS_PROTOCOL_RE.test(attr.value)
      ) {
        el.removeAttribute(attr.name);
      }
    }
  });
}

/**
 * Rewrite relative image, media, background, and link URLs inside rendered slides.
 */
function rewriteSlideAssets(root, baseUrl, previewBaseHref) {
  if (!baseUrl) return;

  // Media and image attributes
  root.querySelectorAll('[src]').forEach((el) => {
    const raw = el.getAttribute('src');
    const resolved = resolveRelativeUrl(raw, baseUrl);
    if (resolved !== raw) el.setAttribute('src', resolved);
  });

  root.querySelectorAll('image[href], image[xlink\\:href]').forEach((el) => {
    for (const attr of ['href', 'xlink:href']) {
      const raw = el.getAttribute(attr);
      if (raw) {
        const resolved = resolveRelativeUrl(raw, baseUrl);
        if (resolved !== raw) el.setAttribute(attr, resolved);
      }
    }
  });

  // Inline styles (e.g. Marp background images set via style="background-image:url(...)")
  root.querySelectorAll('[style]').forEach((el) => {
    const style = el.getAttribute('style');
    if (style && style.includes('url(')) {
      el.setAttribute('style', rewriteCssUrls(style, baseUrl));
    }
  });

  // Embedded <style> blocks inside slides
  root.querySelectorAll('style').forEach((styleEl) => {
    if (styleEl.textContent && styleEl.textContent.includes('url(')) {
      styleEl.textContent = rewriteCssUrls(styleEl.textContent, baseUrl);
    }
  });

  // Anchor links
  root.querySelectorAll('a[href]').forEach((anchor) => {
    const raw = anchor.getAttribute('href');
    if (!raw || raw.startsWith('#')) return;

    const resolved = resolveRelativeUrl(raw, baseUrl);
    if (/\.(md|markdown)(\?.*|#.*)?$/i.test(resolved) && previewBaseHref) {
      anchor.setAttribute('href', `${previewBaseHref}?${resolved}`);
    } else {
      anchor.setAttribute('href', resolved);
      anchor.setAttribute('target', '_blank');
      anchor.setAttribute('rel', 'noopener noreferrer');
    }
  });
}

let activeBrowserCleanup = null;

/**
 * Mount compiled Marp slides and styles into the DOM container and initialize Marp's browser helper.
 */
export function mountMarpSlides({
  container,
  markdown,
  rawUrl,
  previewBaseHref,
}) {
  const { slides, css } = compileMarp(markdown, rawUrl);

  // Inject or replace scoped Marp CSS
  let styleEl = document.getElementById(STYLE_ELEMENT_ID);
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = STYLE_ELEMENT_ID;
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = css;

  // Clean up previous Marp browser observer if any
  if (typeof activeBrowserCleanup === 'function') {
    activeBrowserCleanup();
    activeBrowserCleanup = null;
  }

  container.innerHTML = slides.join('');
  sanitizeElementTree(container);
  rewriteSlideAssets(container, rawUrl, previewBaseHref);

  // Initialize Marp browser helper (auto-scaling text & Safari inline SVG polyfill)
  activeBrowserCleanup = browser(container);

  const slideElements = Array.from(container.querySelectorAll(':scope > svg[data-marpit-svg]'));
  return {
    slideElements,
    slideCount: slideElements.length,
  };
}
