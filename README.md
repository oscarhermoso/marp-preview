# GitHub & Bitbucket Marp Preview

Preview [Marp](https://marp.app/) Markdown slide decks directly from GitHub, GitHub Gist, Bitbucket, GitLab, or any raw Markdown URL — right in your browser, with no build step or cloning required.

Inspired by [htmlpreview.github.io](https://htmlpreview.github.io/).

## Usage

Prepend the Marp Preview URL to the URL of any Marp Markdown file:

```text
https://oscarhermoso.github.io/marp-preview/?https://github.com/user/repo/blob/main/slides.md
```

Or open `https://oscarhermoso.github.io/marp-preview/` and paste a link into the form.

### Supported URLs

- **GitHub files:** `https://github.com/<owner>/<repo>/blob/<ref>/<path/to/slides.md>`
- **GitHub raw files:** `https://raw.githubusercontent.com/<owner>/<repo>/<ref>/<path/to/slides.md>`
- **GitHub Gists:** `https://gist.github.com/<user>/<gist-id>` (optional `#file-<filename>` anchor)
- **Bitbucket:** `https://bitbucket.org/<owner>/<repo>/src/<ref>/<path/to/slides.md>`
- **GitLab:** `https://gitlab.com/<owner>/<repo>/-/blob/<ref>/<path/to/slides.md>`
- **Any raw Markdown URL**

### Features

- 100% client-side rendering powered by [`@marp-team/marp-core`](https://github.com/marp-team/marp-core)
- Built-in Marp themes (`default`, `gaia`, `uncover`), math, emoji, syntax highlighting, and auto-scaling
- Automatic resolution of relative images, background images (`![bg](...)`), and links against the source repository
- Keyboard navigation (`←`/`→`, `↑`/`↓`, `Space`, `PageUp`/`PageDown`, `Home`/`End`, `f` for fullscreen)
- URL hash sync (`#1`, `#2`, …) for linking directly to a slide
- Print / Save as PDF support (`Ctrl+P` / `Cmd+P`)
- Direct fetch with automatic CORS proxy fallback

## Local Development

```bash
npm install
npm run dev
```

Run tests and production build:

```bash
npm test
npm run build
```

## Deploying to GitHub Pages

This repository includes `.github/workflows/deploy.yml` to automatically build and deploy to GitHub Pages on pushes to `main`.

In your repository settings, go to **Settings → Pages → Build and deployment** and set **Source** to **GitHub Actions**.

## License

MIT
