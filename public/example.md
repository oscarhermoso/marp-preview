---
marp: true
theme: gaia
class: lead
paginate: true
title: Marp Preview Example
---

# Marp Preview

Render **Marp** Markdown slides directly from GitHub, Gist, Bitbucket, or GitLab — right in your browser.

Press `→` or `Space` to navigate.

---

<!-- _class: default -->

## How it works

Prepend the Marp Preview URL to any Markdown file URL:

```text
https://oscarhermoso.github.io/marp-preview/?https://github.com/user/repo/blob/main/slides.md
```

- Runs 100% client-side using `@marp-team/marp-core`
- Automatically resolves relative images & background assets
- Supports built-in Marp themes (`default`, `gaia`, `uncover`), math, emoji, and code highlighting

---

<!-- _class: default -->

## Rich Marp Features

Inline math like $E = mc^2$ and display equations work out of the box:

$$
\int_{-\infty}^{\infty} e^{-x^2}\,dx = \sqrt{\pi}
$$

```js
import { Marp } from '@marp-team/marp-core';

const marp = new Marp();
const { html, css } = marp.render('# Hello, Marp! :wave:');
```

---

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `→` / `↓` / `Space` / `PageDown` | Next slide |
| `←` / `↑` / `Backspace` / `PageUp` | Previous slide |
| `Home` / `End` | First / Last slide |
| `f` | Toggle fullscreen |
| `Ctrl+P` / `Cmd+P` | Print / Save as PDF |

---

# Ready to present :rocket:

Paste any GitHub Marp Markdown URL on the home page to preview your own deck.
