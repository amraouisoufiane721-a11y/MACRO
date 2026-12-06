# Noctiluca Lab — 3D portfolio experiment

A concept website for a fictional interactive-light studio, built as an
experimental portfolio piece. It is **not** a real client project and is not
meant for commercial launch.

**Live features**

- Full-screen WebGL hero: a displaced, fresnel-lit organism, a drifting
  bioluminescent particle field that reacts to the pointer, and orbit rings.
- Scroll-driven palette shift (cyan → violet → ember) and camera movement.
- Loading state while the scene compiles, with a 12-second failsafe.
- Word-by-word manifesto that lights up as you scroll.
- Three work cards with pointer-driven 3D tilt and a glow that follows the cursor.
- A process section where the active step follows the scroll.
- Accessible contact form with inline validation (demo only, sends nothing).
- Static CSS fallback for devices without WebGL, when the 3D script cannot load,
  or when the WebGL context is lost.
- Respects `prefers-reduced-motion` (ambient animation freezes; the page stays readable).

## Tech

- Plain HTML, CSS and JavaScript. **No build step, no npm dependencies.**
- [Three.js](https://threejs.org/) r160 (ES module, loaded from jsDelivr) for the scene.
- [GSAP](https://gsap.com/) 3.12 + ScrollTrigger (UMD, loaded from jsDelivr) for motion.
- Google Fonts: Instrument Serif and Manrope.
- Everything is free and open source. No paid APIs, hosting or subscriptions.

## Folder structure

```
noctiluca-3d/
├── index.html      Semantic page, SEO meta, Open Graph, JSON-LD
├── styles.css      Design tokens, layout, glass surfaces, responsive and reduced-motion rules
├── main.js         UI behaviour, loader, GSAP timelines, tilt, form (loaded with defer)
├── scene.js        Three.js hero scene (loaded on demand by main.js)
├── favicon.svg
├── robots.txt
├── sitemap.xml
├── vercel.json     Security headers and cache rules for Vercel
├── package.json    Metadata and a local dev script (optional)
└── .gitignore
```

## Run locally

Any static server works. Opening `index.html` directly can block the ES module
import in some browsers, so use a server:

```bash
# Option 1: Python (already on most systems)
python3 -m http.server 8000
# then open http://localhost:8000

# Option 2: npm, if you have Node 18+
npm run dev
# then open http://localhost:3000
```

Use a current Chrome, Edge, Firefox or Safari. The 3D scene needs WebGL. If
WebGL is unavailable, the page shows the CSS fallback automatically.

## Deploy to GitHub and Vercel

1. **Create a GitHub repository** (free) and push this folder:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: Noctiluca Lab 3D experiment"
   git branch -M main
   git remote add origin https://github.com/<your-user>/noctiluca-3d.git
   git push -u origin main
   ```
2. **Import it in Vercel** (free Hobby plan): *Add New → Project → Import Git
   Repository*. Framework preset: **Other**. Build command: leave empty.
   Output directory: leave empty (the root is served). Click **Deploy**.
3. Vercel gives you a `*.vercel.app` URL. Nothing is published commercially
   unless you add a custom domain.

## Before you publish anywhere

These are placeholders. Replace them so the SEO and sharing tags are correct:

- `https://example.com/` in `index.html` (canonical, `og:url`, JSON-LD `url`),
  in `robots.txt` and in `sitemap.xml`.
- `hello@example.com` in `index.html` (the contact link and the JSON-LD email).
- Add a 1200×630 Open Graph image and reference it with `og:image` if you want rich link previews.

## Accessibility and quality notes

- Skip link, landmark regions, labelled controls, visible focus rings.
- The canvas is `aria-hidden`; all content is real HTML text.
- Form errors are announced through `aria-live`, and invalid fields are marked with `aria-invalid`.
- Mobile navigation closes on link click and on Escape.
- No horizontal overflow at 390 px or 1440 px widths (checked).

## Known limitations

- The Three.js scene was not visually verified in a live WebGL browser in the
  build environment, because its network access blocked the CDN. The fallback
  path, layout, navigation and form were checked. Run the page once in a real
  browser and tune the particle count and colours if needed.
- The "work" cards describe fictional projects. Their content is placeholder copy.
- The contact form is a client-side demo. To receive real messages, connect it
  to a form service (for example Formspree, which has a free tier) or a Vercel
  serverless function.
- Fonts and scripts load from third-party CDNs. A strict corporate network may
  block them; the CSS fallback keeps the page usable.
