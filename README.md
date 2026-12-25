# Aleksandr Mežennõi — Portfolio

Personal site of a graphic & web designer from Tallinn.
Trilingual (EN / ET / RU), plain static HTML — no build step.

The main address serves the **retro** version (Windows XP / 2004 web-portal style).
The previous dark/light design is kept under `modern/`; the retro site links to it
via the shut-down button in the Start menu.
Phones and tablets are redirected from each retro page to its modern counterpart (script at the top of each `<head>`);
computers stay on the retro version.

| Page              | URL               | Source                     |
| ----------------- | ----------------- | -------------------------- |
| Portfolio (retro) | `/`               | `index.html`               |
| About (retro)     | `/about/`         | `about/index.html`         |
| CV (retro, A4)    | `/cv/`            | `cv/index.html`            |
| Portfolio (Win 95)| `/95/`           | `95/index.html`            |
| About (Win 95)    | `/95/about/`      | `95/about/index.html`      |
| CV (Win 95)       | `/95/cv/`         | `95/cv/index.html`         |
| Not found         | any other         | `404.html`                 |
| Portfolio (modern)| `/modern/`        | `modern/index.html`        |
| About (modern)    | `/modern/about/`  | `modern/about/index.html`  |
| CV (modern)       | `/modern/cv/`     | `modern/cv/index.html`     |

## Structure

```
.
├── index.html              Retro portfolio
├── about/index.html        Retro "About me"
├── cv/index.html           Retro CV — A4 sheet in a WordPad window, printable
├── 404.html                Not-found page (absolute /portfolio/… paths)
├── sitemap.xml             Retro + modern pages
├── lib/support.js          Page runtime
├── assets/
│   ├── favicon.png · apple-touch-icon.png · og-image.jpg
│   ├── cv/                 CV PDFs: EN · ET · RU (one A4 page each)
│   └── retro/              Icons, images, videos, posters and easter eggs of the retro site
│                           (lo-*.gif are pixel fallback logos used in code — keep them)
│
├── 95/                     Windows 95 version: own assets/ and lib/ (React); also uses assets/retro/ and lib/support.js
│
├── m/                      Phone versions of 95/ and 2004/ with their fonts/, switched off: every page redirects to modern/ (phones) or the full page (computers)
│
├── modern/                 Previous dark/light site, moved as-is (own assets/, design-system/, lib/)
│
└── docs/                   Design spec of the modern site
```

## Run locally

Pages use directory URLs, so serve the folder instead of opening files directly:

```sh
python3 -m http.server 8000
# → http://localhost:8000
```

## Deploy

Hosted on GitHub Pages from the repository root (`.nojekyll` keeps the `_ds_bundle.js` file served as-is).

## Notes

- Language and theme persist across pages via `localStorage` keys `am_lang` (`en|et|ru`) and `am_theme` (`dark|light`).
- Retro fonts are self-hosted in `assets/retro/` (`fonts.css`): free stand-ins for Segoe UI, Trebuchet MS, Verdana etc., always used on phones. See `FONTS-LICENSE.txt`.
- Modern fonts (Geist, EB Garamond), React and Lucide icons load from public CDNs.
- The CV page's **Download PDF** button downloads `assets/cv/Mezhenny-CV-{EN|ET|RU}.pdf` for the current language.
- SEO and link-preview tags (`description`, `og:*`, `twitter:*`, `canonical`) live in each page's static `<head>`, so crawlers and messengers see them without running JavaScript. Absolute URLs point to `https://sanya-boss.github.io/portfolio/` (retro) and `…/portfolio/modern/` (modern) — update them (and `sitemap.xml`) if the site moves to a custom domain.
