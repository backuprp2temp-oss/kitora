# Kitora

A self-contained, offline tools site: 551 browser tools for PDFs, images,
video, audio, data, code and text, all running on the user's device. The
landing page is authored directly; the tool catalogue is a captured Next.js app
re-skinned at serve time so every page shares one design system.

## Run

Requires Node.js 18 or newer. Local serving uses only Node.js built-ins, so
there is nothing to install before running the site.

```powershell
node server.js
```

Open <http://localhost:3000/>. Port 3000 is required because all mirrored
links and assets use `http://localhost:3000` absolute URLs. A different port
can be passed as an argument (`node server.js 4000`), but mirrored links keep
pointing at 3000.

## Contents

- `index.html` + `assets/kitora.css`, `assets/kitora-ui.css`,
  `assets/kitora-ui.js`, `assets/landing.js`, `assets/tools-index.js` — the
  authored landing page: hero, live catalogue search, category index, FAQ,
  footer.
- `mirror/` — English-only: 551 tool pages plus the English category, blog and
  site pages, their RSC payloads, JS chunks, CSS, fonts and one shared Kitora
  OG card (~114 MB). All localized route trees were removed and the language
  switcher is hidden.
- `assets/mirror.css`, `assets/mirror.js` — the shared shell applied to every
  mirrored page: top bar, category menu, command palette, favicon, typography,
  color tokens, and copy cleanup.
- `vendor/` — self-hosted runtime assets fetched on demand: PDF.js, the
  inpainting model and the BusyTeX TeX Live engine (`vendor/busytex/`), including
  PGF/TikZ. Large archives are split into static parts (< 35 MB each) and listed
  in the engine manifest; nothing is fetched from a third party at runtime.
- `sw.js` — minimal network-only service worker registered by tool pages so the
  site installs and stays offline-ready without caching stale responses.
- `assets/fonts/` — self-hosted Schibsted Grotesk Variable and DM Mono 400/500.
- `server.js` — local static server with the shared Kitora serving rules.
- `kitora-core.mjs` — shared routing, redirects, serve-time injection and
  exact-length metadata scrub used by both local and Vercel serving.
- `proxy.js`, `vercel.json` — Vercel Routing Middleware entrypoint that applies
  the same rules at request time. `mirror/` is bundled with the function via
  `includeFiles`; `index.html`, `assets/` and static root files stay on the CDN.
- `make_brand.py` — regenerates the icons, social card and manifest.
- `DESIGN.md` — the design system: tokens, typography, layout, elevation,
  shapes, components and rules, matching the CSS in `assets/`.
- `PRODUCT.md` — users, purpose, positioning, operating context and
  constraints.

## Deploy

Production runs at <https://kitora-six.vercel.app/> from the `main` branch on
GitHub. No build step is needed: Vercel installs `@vercel/functions` (used only
by `proxy.js`), serves the landing page, `assets/` and `vendor/` statically, and
invokes Routing Middleware for mirrored pages, RSC payloads, `/_next/` assets
and root metadata files. Old `/mirror/...` URLs redirect to their canonical
paths.

## Important implementation note

Next.js embeds character offsets in its inline flight data. The mirrored HTML
and `.txt` payloads are therefore **never rewritten in place**: all Kitora
chrome, copy and styling is added at serve time by `server.js` locally and
`proxy.js` on Vercel, both through `kitora-core.mjs`, plus
`assets/mirror.css` / `assets/mirror.js`. Any metadata correction must be an
exact-length replacement in the shared scrub table. External JS/CSS files under
`assets/` have no such restriction. Keep that constraint when editing anything
inside `mirror/`.
