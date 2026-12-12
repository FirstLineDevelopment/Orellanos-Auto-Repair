# V2 Cool Steel font provenance

Self-hosted font files were obtained from the Google Fonts CSS endpoint on 2026-11-29 and are served locally by `src/styles/tokens.css`; the site makes no runtime Google Fonts request.

- DM Sans v17: 400 and 600
- DM Mono v16: 400 and 500
- Oswald v57: 600 and 700

The source CSS endpoint was `https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&family=Oswald:wght@400;500;600;700&display=swap`.

Each family is licensed under the SIL Open Font License 1.1. Its license text is stored alongside the font files as `*-OFL.txt`. Fonts use `font-display: swap` and system fallbacks. TTF delivery is retained because the authoritative endpoint returned static TTF files in this environment; replacement with WOFF2 subsets remains a release-performance improvement.
