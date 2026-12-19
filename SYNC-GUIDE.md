# Catalogue sync (one command)

```bash
cd ~/Downloads/audbhoot-live
npm run update
```

That runs: **sync** (find releases, artwork, links) -> **build + checks** -> **commit and push** (GitHub Pages redeploys in about a minute).
Preview only, no changes: `npm run sync -- --dry-run`. Sync without publishing: `npm run update -- --no-push`.

## What it does (all free)
| Source | Needs | Gives |
|---|---|---|
| YouTube channel feed | nothing | latest ~15 uploads, thumbnails, dates, watch links. Add `YOUTUBE_API_KEY` for all uploads. |
| Spotify Web API | free keys (below) | full discography + collaborations, official artwork, release dates, credits, track links |
| Spotify oEmbed | nothing | profile picture (logo) and artwork for tracks already linked |
| iTunes Search | nothing | 1000x1000 artwork, release date, Apple Music link (artist must contain "audbhoot") |
| Odesli (song.link) | nothing | other platform links (Amazon, YouTube Music, Deezer, Tidal...) |

## Safety rules (nothing invented)
- Existing values are never overwritten; only empty fields are filled. Bas Kehta Raha stays featured and its artwork file is never replaced.
- A Spotify track is added only if the official artist ID (34oZQNGyeZ9Odeh8KRtDGh) is credited. A YouTube upload is added only if it is on your channel and looks like a song release.
- Titles in `watchlist` (Fariyaad, XATHOR, Tumale Sai, Humnava Meri, Dithok) are added only when a verified credit is found; otherwise they are listed in `catalogue-report.md` under "Needs your review" and NOT published.
- Duplicates are matched by Spotify ID, YouTube ID and normalised title.
- Artwork priority: your original file > Spotify > Apple/iTunes > YouTube thumbnail.

## Optional: free Spotify keys (2 minutes, makes discovery complete)
1. https://developer.spotify.com/dashboard -> Create app (any name; Redirect URI `http://localhost`; tick Web API).
2. Create a file `.env` in `~/Downloads/audbhoot-live`:
```
SPOTIFY_CLIENT_ID=your_id
SPOTIFY_CLIENT_SECRET=your_secret
```
(`.env` is git-ignored, so the keys are never published.)
3. For the automatic Monday sync on GitHub: repository Settings -> Secrets and variables -> Actions -> add the same two names as secrets. Run it any time from the Actions tab -> "Sync music catalogue" -> Run workflow.

## Logo
`npm run sync` downloads the Spotify profile picture to `assets/logo.jpg`. To use your own file instead:
`npm run logo -- ~/Downloads/your-profile-picture.jpg`

## Tests
`npm test` runs a SIMULATED test (fake platform responses) of the merge/verification logic. Real results only come from `npm run sync`.
