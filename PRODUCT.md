# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Kitora is for anyone with a quick, one-off file task — converting a PDF, resizing an image, tidying data or text — without installing software. It also serves privacy-conscious people who avoid uploading files to remote services, and developers and power users who regularly reach for a broad toolkit of small utilities.

## Product Purpose

Kitora is a free library of 551 browser tools for PDFs, images, video, audio, data, code and text. Its purpose is to let people get everyday file and data jobs done quickly in the browser, with files processed on the user's own device. Success means a visitor can find and complete the tool they need without signup, upload or payment.

## Positioning

Everything runs entirely on the user's device: no uploads, no server round-trips for file work, offline-capable, with files staying private. That is combined with breadth — 551 tools across files, images, data and text in a single library — and no account, paywall or usage limits.

## Operating Context

A self-contained, offline, English-only site served locally with a Node static server on `http://localhost:3000`. The tool catalogue is a captured Next.js app whose HTML, RSC flight payloads, JS chunks, CSS, fonts and scripts live under `mirror/`; it is kept as-is on disk and re-skinned at serve time. The landing page in `index.html` is authored directly.

## Capabilities and Constraints

- All file processing happens on the device; the site is self-contained and works offline.
- The mirror's Next.js flight data embeds character offsets, so the mirrored HTML and `.txt` payloads are never rewritten in place; the Kitora shell is applied by `server.js` injection and `assets/mirror.css` + `assets/mirror.js` at runtime. Metadata corrections in `server.js` are exact-length replacements for the same reason.
- Port 3000 is required because mirrored links and assets use absolute `http://localhost:3000` URLs.
- The visual system is documented in `DESIGN.md`: graphite ground, one ember accent, Schibsted Grotesk (variable, self-hosted) for display and UI, DM Mono for labels and counts.
- Fonts are self-hosted under `assets/fonts/`; no external font or script requests are part of the design.

## Brand Commitments

Name: Kitora. Voice: plain and practical. The site presents as an independent project: the original author's name, handle, contact address, support links, sponsor placements and site chrome were removed or hidden, and icons and social-preview images carry the Kitora mark.

## Evidence on Hand

- `index.html` — authored landing page: hero, live counts, search, category index, FAQ.
- `assets/kitora.css`, `assets/kitora-ui.css`, `assets/mirror.css` — the design system in use.
- `assets/kitora-ui.js`, `assets/landing.js`, `assets/mirror.js` — search engine, palette, and the mirrored-page shell.
- `mirror/` — 551 tool pages plus category, blog and site pages (~114 MB).
- `server.js` — local static server with Next.js RSC routing, Kitora asset injection and exact-length metadata cleanup.
- `README.md` — run instructions and the exact-length mirror constraint.
- `DESIGN.md` — full design-system documentation matching the CSS tokens.

## Product Principles

- Keep every file and data job on the user's device; no uploads or server-side processing.
- Make the full breadth of tools easy to find and use in one place.
- Stay free and open: no signup, no paywall, no usage limits.
- Keep the site self-contained and offline-capable.
- Keep one visual system across the authored landing page and all mirrored tool, category and editorial pages.
