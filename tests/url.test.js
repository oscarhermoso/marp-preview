import { describe, it, expect, vi } from 'vitest';
import {
  extractTargetUrl,
  resolveSourceUrl,
  fetchMarkdown,
  resolveRelativeUrl,
  rewriteCssUrls,
} from '../src/url.js';

describe('extractTargetUrl', () => {
  it('extracts htmlpreview-style query URLs', () => {
    expect(
      extractTargetUrl('?https://github.com/user/repo/blob/main/slides.md'),
    ).toBe('https://github.com/user/repo/blob/main/slides.md');
  });

  it('extracts ?url=... query parameter', () => {
    expect(
      extractTargetUrl('?url=https%3A%2F%2Fgithub.com%2Fuser%2Frepo%2Fblob%2Fmain%2Fslides.md'),
    ).toBe('https://github.com/user/repo/blob/main/slides.md');
  });

  it('supports relative example paths', () => {
    expect(extractTargetUrl('?example.md')).toBe('example.md');
  });

  it('returns empty string when absent', () => {
    expect(extractTargetUrl('')).toBe('');
    expect(extractTargetUrl('?')).toBe('');
  });
});

describe('resolveSourceUrl', () => {
  it('rewrites GitHub blob URLs to raw.githubusercontent.com', () => {
    const res = resolveSourceUrl('https://github.com/owner/repo/blob/main/docs/deck.md');
    expect(res.rawUrl).toBe('https://raw.githubusercontent.com/owner/repo/main/docs/deck.md');
    expect(res.isGist).toBe(false);
  });

  it('rewrites GitHub raw URLs to raw.githubusercontent.com', () => {
    const res = resolveSourceUrl('https://github.com/owner/repo/raw/v1.0/slides.md');
    expect(res.rawUrl).toBe('https://raw.githubusercontent.com/owner/repo/v1.0/slides.md');
  });

  it('identifies GitHub Gist URLs and file anchors', () => {
    const res = resolveSourceUrl('https://gist.github.com/alice/0123456789abcdef#file-deck-md');
    expect(res.isGist).toBe(true);
    expect(res.gistId).toBe('0123456789abcdef');
    expect(res.gistFileHint).toBe('deck-md');
  });

  it('rewrites Bitbucket src URLs to raw URLs', () => {
    const res = resolveSourceUrl('https://bitbucket.org/team/repo/src/main/talk.md');
    expect(res.rawUrl).toBe('https://bitbucket.org/team/repo/raw/main/talk.md');
  });

  it('rewrites GitLab blob URLs to CORS-enabled v4 API with raw asset base URL', () => {
    const res = resolveSourceUrl('https://gitlab.com/group/sub/repo/-/blob/main/docs/slides.md');
    expect(res.rawUrl).toBe(
      'https://gitlab.com/api/v4/projects/group%2Fsub%2Frepo/repository/files/docs%2Fslides.md/raw?ref=main',
    );
    expect(res.assetBaseUrl).toBe('https://gitlab.com/group/sub/repo/-/raw/main/docs/slides.md');
  });

  it('rejects unsupported protocols', () => {
    expect(() => resolveSourceUrl('javascript:alert(1)')).toThrow(/Unsupported URL protocol/);
  });
});

describe('fetchMarkdown', () => {
  it('fetches directly from raw.githubusercontent.com for GitHub URLs', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      text: async () => '---\nmarp: true\n---\n# Hi',
    });

    const result = await fetchMarkdown(
      'https://github.com/owner/repo/blob/main/slides.md',
      'https://oscarhermoso.github.io/marp-preview/',
      mockFetch,
    );

    expect(mockFetch).toHaveBeenCalledWith(
      'https://raw.githubusercontent.com/owner/repo/main/slides.md',
    );
    expect(result.markdown).toContain('# Hi');
    expect(result.filename).toBe('slides.md');
  });

  it('falls back to CORS proxy when direct fetch fails with network error', async () => {
    const mockFetch = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce({
        ok: true,
        text: async () => '# Fallback Works',
      });

    const result = await fetchMarkdown(
      'https://bitbucket.org/team/repo/src/main/slides.md',
      'https://oscarhermoso.github.io/marp-preview/',
      mockFetch,
    );

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(mockFetch.mock.calls[1][0]).toContain('api.codetabs.com');
    expect(result.markdown).toBe('# Fallback Works');
  });

  it('resolves Gist files via GitHub API', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        files: {
          'notes.txt': { filename: 'notes.txt', content: 'plain text', raw_url: 'https://gist.githubusercontent.com/raw/notes.txt' },
          'deck.md': { filename: 'deck.md', content: '# Gist Deck', raw_url: 'https://gist.githubusercontent.com/raw/deck.md' },
        },
      }),
    });

    const result = await fetchMarkdown(
      'https://gist.github.com/alice/abcdef123456',
      'https://oscarhermoso.github.io/marp-preview/',
      mockFetch,
    );

    expect(result.markdown).toBe('# Gist Deck');
    expect(result.rawUrl).toBe('https://gist.githubusercontent.com/raw/deck.md');
  });
});

describe('resolveRelativeUrl & rewriteCssUrls', () => {
  const base = 'https://raw.githubusercontent.com/owner/repo/main/talks/slides.md';

  it('resolves relative paths against raw markdown base URL', () => {
    expect(resolveRelativeUrl('img/logo.png', base)).toBe(
      'https://raw.githubusercontent.com/owner/repo/main/talks/img/logo.png',
    );
    expect(resolveRelativeUrl('../shared/bg.jpg', base)).toBe(
      'https://raw.githubusercontent.com/owner/repo/main/shared/bg.jpg',
    );
  });

  it('preserves absolute URLs, data URIs, and hash fragments', () => {
    expect(resolveRelativeUrl('https://cdn.example.com/a.png', base)).toBe(
      'https://cdn.example.com/a.png',
    );
    expect(resolveRelativeUrl('data:image/png;base64,abc', base)).toBe(
      'data:image/png;base64,abc',
    );
    expect(resolveRelativeUrl('#2', base)).toBe('#2');
  });

  it('rewrites relative url(...) values in CSS', () => {
    const css = 'section { background-image: url("./bg.png"), url(https://example.com/a.png); }';
    expect(rewriteCssUrls(css, base)).toBe(
      'section { background-image: url("https://raw.githubusercontent.com/owner/repo/main/talks/bg.png"), url(https://example.com/a.png); }',
    );
  });
});
