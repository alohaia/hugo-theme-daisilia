lastmod: 2026-11-02T22:42:44+08:00
<h1 align="center">Daisilia</h1>

<div align="center"><a href="https://aya.org.cn">Demo</a></div>

## Features

- [Pjax](https://github.com/MoOx/pjax)
- A variety of [shortcodes](#shortcodes)
- Useful widgets, see the [demo](https://aya.org.cn) for more details.

## Config

Note that enabling `music` will cause a small problem for non-English writers: the anchors with non-English id will not be navigated correctly.

## Encrypted pages

Add `passwd` to a page's front matter to require a password for that page:

```yaml
---
title: My private page
passwd: "your-password"
---
```

Build the site through the theme's build script instead of calling Hugo directly:

```bash
node themes/daisilia/scripts/build.mjs --gc --minify
```

The script builds into a temporary directory, encrypts every page with a
`passwd` using AES-256-GCM (the key is derived from the password with
PBKDF2-SHA256), and only then writes `public/`. A plain `hugo` build emits a
locked placeholder and never publishes the protected content.

Visitors can unlock a page by appending `?passwd=...` to its URL or by entering
the password on the page. The password remains in the source front matter, so
this protects the published site content, not access to the source repository.

For live local preview with working encryption, use the preview script instead
of `hugo server`:

```bash
scripts/preview.sh
```

It forwards its arguments to `scripts/preview.mjs`, which can also be invoked
directly with `node themes/daisilia/scripts/preview.mjs`.

It starts Hugo on an internal port and serves an encrypted proxy on
`http://localhost:1314/` (configurable with `--port`). Hugo's live reload is
preserved, and protected pages can be unlocked with `?passwd=...` just like in
production.

## Deployment

`scripts/deploy.sh` knits R Markdown sources, regenerates cross-reference and
diary data, verifies the encrypted production build, commits and pushes changes
in the `themes/daisilia` submodule when present, then commits and pushes the
site repository.

## Shortcodes

[Chinese documentation](https://aya.org.cn/projects/daisilia-主题/)
