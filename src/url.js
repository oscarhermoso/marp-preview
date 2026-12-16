const CORS_PROXIES = [
  '',
  'https://api.codetabs.com/v1/proxy/?quest=',
];

/**
 * Extract the target file URL from window.location.search.
 * Supports both `?https://github.com/...` (htmlpreview style) and `?url=https://...`.
 */
export function extractTargetUrl(search) {
  if (!search) return '';

  let raw = search.startsWith('?') ? search.slice(1) : search;
  raw = raw.trim();
  if (!raw) return '';

  if (raw.toLowerCase().startsWith('url=')) {
    raw = raw.slice(4);
    try {
      raw = decodeURIComponent(raw);
    } catch {
      // Keep original value if malformed percent-encoding
    }
  } else if (/^https?%3A/i.test(raw)) {
    try {
      raw = decodeURIComponent(raw);
    } catch {
      // Keep original value if malformed percent-encoding
    }
  }

  return raw.trim();
}

/**
 * Convert GitHub, GitHub Gist, Bitbucket, and GitLab page URLs into raw file descriptors.
 */
export function resolveSourceUrl(inputUrl, pageUrl = 'https://example.com/') {
  const trimmed = (inputUrl || '').trim();
  if (!trimmed) {
    throw new Error('No file URL provided.');
  }

  let parsed;
  try {
    parsed = new URL(trimmed, pageUrl);
  } catch {
    throw new Error(`Invalid URL: ${trimmed}`);
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Unsupported URL protocol: ${parsed.protocol}`);
  }

  const host = parsed.hostname.toLowerCase();

  // GitHub blob / raw URLs
  // https://github.com/{owner}/{repo}/blob/{ref}/{path}
  // https://github.com/{owner}/{repo}/raw/{ref}/{path}
  if (host === 'github.com' || host === 'www.github.com') {
    const match = parsed.pathname.match(/^\/([^/]+)\/([^/]+)\/(?:blob|raw)\/(.+)$/);
    if (match) {
      const [, owner, repo, rest] = match;
      return {
        rawUrl: `https://raw.githubusercontent.com/${owner}/${repo}/${rest}`,
        sourceUrl: parsed.href,
        isGist: false,
      };
    }
  }

  // GitHub Gist URLs
  // https://gist.github.com/{user}/{gist_id}[#file-foo-md]
  // https://gist.github.com/{gist_id}
  if (host === 'gist.github.com') {
    const segments = parsed.pathname.split('/').filter(Boolean);
    const gistId = segments.length >= 2 ? segments[1] : segments[0];
    if (gistId && /^[a-f0-9]+$/i.test(gistId)) {
      const fileHash = parsed.hash ? parsed.hash.replace(/^#file-/, '') : '';
      return {
        rawUrl: null,
        sourceUrl: parsed.href,
        isGist: true,
        gistId,
        gistFileHint: fileHash,
      };
    }
  }

  // Bitbucket src URLs
  // https://bitbucket.org/{owner}/{repo}/src/{ref}/{path}
  if (host === 'bitbucket.org' || host === 'www.bitbucket.org') {
    const match = parsed.pathname.match(/^\/([^/]+)\/([^/]+)\/src\/(.+)$/);
    if (match) {
      const [, owner, repo, rest] = match;
      return {
        rawUrl: `https://bitbucket.org/${owner}/${repo}/raw/${rest}`,
        sourceUrl: parsed.href,
        isGist: false,
      };
    }
  }

  // GitLab blob URLs
  // https://gitlab.com/{namespace...}/-/blob/{ref}/{path}
  if (host === 'gitlab.com' || host === 'www.gitlab.com') {
    const match = parsed.pathname.match(/^\/(.+)\/-\/blob\/([^/]+)\/(.+)$/);
    if (match) {
      const [, projectPath, ref, filePath] = match;
      const encodedProject = encodeURIComponent(projectPath);
      const encodedFile = encodeURIComponent(filePath);
      const encodedRef = encodeURIComponent(ref);
      return {
        rawUrl: `https://gitlab.com/api/v4/projects/${encodedProject}/repository/files/${encodedFile}/raw?ref=${encodedRef}`,
        assetBaseUrl: `https://gitlab.com/${projectPath}/-/raw/${ref}/${filePath}`,
        sourceUrl: parsed.href,
        isGist: false,
      };
    }
  }

  return {
    rawUrl: parsed.href,
    sourceUrl: parsed.href,
    isGist: false,
  };
}

/**
 * Fetch text from a URL, falling back to a CORS proxy if direct fetch fails.
 */
export async function fetchWithFallback(url, fetchImpl = fetch) {
  let lastError;

  for (const proxy of CORS_PROXIES) {
    const requestUrl = proxy ? `${proxy}${encodeURIComponent(url)}` : url;
    try {
      const response = await fetchImpl(requestUrl);
      if (!response.ok) {
        lastError = new Error(`Cannot load ${url}: ${response.status} ${response.statusText}`);
        // Don't retry via proxy on definitive 404 from direct fetch
        if (!proxy && response.status === 404) {
          throw lastError;
        }
        continue;
      }
      return await response.text();
    } catch (error) {
      lastError = error;
      if (!proxy && error.message && error.message.includes(': 404 ')) {
        throw error;
      }
    }
  }

  throw lastError || new Error(`Cannot load ${url}`);
}

/**
 * Pick the target Markdown file from a GitHub Gist API payload.
 */
function pickGistFile(files, fileHint) {
  const entries = Object.values(files || {});
  if (entries.length === 0) {
    throw new Error('This Gist contains no files.');
  }

  if (fileHint) {
    const normalizedHint = fileHint.toLowerCase();
    const matched = entries.find((file) => {
      const slug = file.filename.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      return slug === normalizedHint || file.filename.toLowerCase() === normalizedHint;
    });
    if (matched) return matched;
  }

  const markdownFile = entries.find((file) => /\.(md|markdown|mkd)$/i.test(file.filename));
  return markdownFile || entries[0];
}

/**
 * Resolve and fetch Marp Markdown content along with its canonical raw & source URLs.
 */
export async function fetchMarkdown(inputUrl, pageUrl = 'https://example.com/', fetchImpl = fetch) {
  const resolved = resolveSourceUrl(inputUrl, pageUrl);

  if (resolved.isGist) {
    const apiResponse = await fetchImpl(`https://api.github.com/gists/${resolved.gistId}`);
    if (!apiResponse.ok) {
      throw new Error(`Cannot load Gist ${resolved.gistId}: ${apiResponse.status} ${apiResponse.statusText}`);
    }
    const gistData = await apiResponse.json();
    const file = pickGistFile(gistData.files, resolved.gistFileHint);
    const markdown =
      file.truncated || typeof file.content !== 'string'
        ? await fetchWithFallback(file.raw_url, fetchImpl)
        : file.content;

    return {
      markdown,
      rawUrl: file.raw_url,
      sourceUrl: resolved.sourceUrl,
      filename: file.filename,
    };
  }

  const markdown = await fetchWithFallback(resolved.rawUrl, fetchImpl);
  const assetBaseUrl = resolved.assetBaseUrl || resolved.rawUrl;
  const urlObj = new URL(assetBaseUrl);
  const filename = urlObj.pathname.split('/').pop() || 'slides.md';

  return {
    markdown,
    rawUrl: assetBaseUrl,
    sourceUrl: resolved.sourceUrl,
    filename,
  };
}

/**
 * Resolve a relative asset URL against the Markdown file's raw base URL.
 * Leaves absolute URLs, hash fragments, data/blob URIs, and mailto links untouched.
 */
export function resolveRelativeUrl(value, baseUrl) {
  if (!value || !baseUrl) return value;

  const trimmed = value.trim();
  if (
    !trimmed ||
    trimmed.startsWith('#') ||
    /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(trimmed)
  ) {
    return trimmed;
  }

  try {
    return new URL(trimmed, baseUrl).href;
  } catch {
    return trimmed;
  }
}

/**
 * Rewrite relative `url(...)` references inside CSS text against baseUrl.
 */
export function rewriteCssUrls(css, baseUrl) {
  if (!css || !baseUrl) return css;

  return css.replace(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi, (match, quote, rawPath) => {
    const resolved = resolveRelativeUrl(rawPath, baseUrl);
    if (resolved === rawPath.trim()) return match;
    const q = quote || '"';
    return `url(${q}${resolved}${q})`;
  });
}
