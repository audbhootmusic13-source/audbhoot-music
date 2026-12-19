# AUDBHOOT MUSIC: Smart music links

A free, static smart-link site for GitHub Pages. One permanent hub link for your Instagram bio, plus a shareable page for every song.

- `songs.json`: all content (artist, songs, streaming links). The only file you normally edit.
- `index.html`, `song.html`, `assets/`: the site (no frameworks, no paid services).
- `scripts/build.js`: generates `dist/` with a static page per song (`/s/<slug>/`) and social-preview tags.
- `scripts/validate.js`: checks `songs.json` and the built pages.
- `scripts/sync.js`, `scripts/update.js`: automatic catalogue sync and one-command publish (see **SYNC-GUIDE.md**).
- `scripts/find-links.js`: optional free link discovery (iTunes Search + Odesli).
- `.github/workflows/deploy.yml`: builds and deploys on every push to `main`.

Features: artwork-driven background colours, mobile-first layout, QR code (downloadable PNG), share buttons (native share, copy, WhatsApp, Telegram, X, Facebook).

No streaming links, artwork or artist details are pre-filled: add your real ones in `songs.json`. See **DEPLOY-GUIDE.md**.

Third-party: `assets/js/qrcode.js` is qrcode-generator by Kazuhiko Arase (MIT). Fonts load from Google Fonts with system fallbacks.

See **UPDATE-GUIDE.md** for Mac commands and day-to-day management, and **CATALOGUE-NOTES.md** for what was verified.
