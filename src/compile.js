import { Marp } from '@marp-team/marp-core';
import { rewriteCssUrls } from './url.js';

/**
 * Extract a slide deck title from YAML frontmatter or the first Markdown heading.
 */
export function extractDeckTitle(markdown, fallback = 'Marp Preview') {
  if (!markdown) return fallback;

  const frontmatterMatch = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (frontmatterMatch) {
    const titleMatch = frontmatterMatch[1].match(/^title\s*:\s*['"]?(.+?)['"]?\s*$/m);
    if (titleMatch && titleMatch[1].trim()) {
      return titleMatch[1].trim();
    }
  }

  const body = frontmatterMatch ? markdown.slice(frontmatterMatch[0].length) : markdown;
  const headingMatch = body.match(/^\s*#{1,6}\s+(.+?)\s*#*$/m);
  if (headingMatch && headingMatch[1].trim()) {
    return headingMatch[1].replace(/[*_`~[\]]/g, '').trim();
  }

  return fallback;
}

/**
 * Render Marp Markdown into an array of slide SVG strings and scoped CSS.
 */
export function compileMarp(markdown, baseUrl = '') {
  const marp = new Marp({
    html: true,
    inlineSVG: true,
    script: false,
  });

  const { html, css, comments } = marp.render(markdown, { htmlAsArray: true });
  const rewrittenCss = baseUrl ? rewriteCssUrls(css, baseUrl) : css;

  return {
    slides: html,
    css: rewrittenCss,
    comments,
  };
}
