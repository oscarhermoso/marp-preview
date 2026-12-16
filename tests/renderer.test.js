import { describe, it, expect } from 'vitest';
import { compileMarp, extractDeckTitle } from '../src/compile.js';
import { parseSlideIndexFromHash } from '../src/viewer.js';

describe('extractDeckTitle', () => {
  it('extracts title from YAML frontmatter', () => {
    const md = '---\nmarp: true\ntitle: "My Awesome Talk"\n---\n# Ignored Heading';
    expect(extractDeckTitle(md)).toBe('My Awesome Talk');
  });

  it('falls back to first Markdown heading', () => {
    const md = '---\nmarp: true\n---\n\n# Hello **Marp**\n\nContent';
    expect(extractDeckTitle(md)).toBe('Hello Marp');
  });

  it('uses fallback when no title or heading exists', () => {
    expect(extractDeckTitle('Just plain text', 'slides.md')).toBe('slides.md');
  });
});

describe('compileMarp', () => {
  it('compiles Marp markdown into individual slide SVGs and CSS', () => {
    const md = [
      '---',
      'marp: true',
      'theme: gaia',
      '---',
      '# Slide One',
      '---',
      '## Slide Two',
      '![bg](images/bg.png)',
    ].join('\n');

    const baseUrl = 'https://raw.githubusercontent.com/owner/repo/main/deck/slides.md';
    const { slides, css } = compileMarp(md, baseUrl);

    expect(slides).toHaveLength(2);
    expect(slides[0]).toContain('data-marpit-svg');
    expect(slides[0]).toContain('Slide One');
    expect(slides[1]).toContain('Slide Two');
    expect(css).toContain('marpit');
  });
});

describe('parseSlideIndexFromHash', () => {
  it('converts 1-based slide hash to clamped 0-based index', () => {
    expect(parseSlideIndexFromHash('#1', 5)).toBe(0);
    expect(parseSlideIndexFromHash('#3', 5)).toBe(2);
    expect(parseSlideIndexFromHash('#99', 5)).toBe(4);
    expect(parseSlideIndexFromHash('#0', 5)).toBe(0);
    expect(parseSlideIndexFromHash('#invalid', 5)).toBe(0);
    expect(parseSlideIndexFromHash('', 5)).toBe(0);
  });
});
