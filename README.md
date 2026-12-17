# Kitora

A self-contained, offline tools site: 551 browser tools for PDFs, images,
video, audio, data, code and text, all running on the user's device. The
landing page is authored directly; the tool catalogue is a captured Next.js app
re-skinned at serve time so every page shares one design system. The site
presents itself as an independent project: the original author's name, handle,
contact address, support links and sponsor placements have been removed or
hidden, and all icons and social-preview images carry the Kitora name.

## Run

Requires Node.js 18 or newer. No dependencies to install.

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
- `assets/fonts/` — self-hosted Schibsted Grotesk Variable and DM Mono 400/500.
- `server.js` — local static server with correct Next.js RSC routing and
  serve-time injection of the Kitora styles, scripts and font preloads.
- `make_brand.py` — regenerates the icons, social card and manifest.
- `DESIGN.md` — the design system: tokens, typography, layout, elevation,
  shapes, components and rules, matching the CSS in `assets/`.
- `PRODUCT.md` — users, purpose, positioning, operating context and
  constraints.

## Important implementation note

Next.js embeds character offsets in its inline flight data. The mirrored HTML
and `.txt` payloads are therefore **never rewritten in place**: all Kitora
chrome, copy and styling is added at serve time by `server.js` and
`assets/mirror.css` / `assets/mirror.js`. Any metadata correction in
`server.js` must be an exact-length replacement. External JS/CSS files under
`assets/` have no such restriction. Keep that constraint when editing anything
inside `mirror/`.
