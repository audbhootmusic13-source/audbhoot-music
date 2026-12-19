# AUDBHOOT MUSIC: Beginner deployment guide (free, GitHub Pages)

You do not need to install anything to publish. Everything below can be done in the browser.

## 1. Create a GitHub account and repository
1. Sign up free at https://github.com.
2. Click **+** (top right) > **New repository**.
3. Name it `audbhoot-music` (any name works), choose **Public**, click **Create repository**.

## 2. Upload the project
1. Unzip `audbhoot-music.zip` on your computer.
2. In your new repository click **uploading an existing file**.
3. Open the unzipped folder and drag **everything inside it** into the browser window. Make sure the hidden `.github` folder and `.nojekyll` file go up too. If your computer hides them, use **GitHub Desktop** (https://desktop.github.com) instead: add the folder as a repository and click **Publish**.
4. Click **Commit changes**.

Check that `.github/workflows/deploy.yml` appears in your repository. Without it nothing is deployed.

## 3. Turn on GitHub Pages
1. Repository **Settings** > **Pages**.
2. Under **Build and deployment** > **Source**, choose **GitHub Actions**.
3. Open the **Actions** tab. The "Deploy to GitHub Pages" run takes about a minute. A green tick means it is live.

Your site: `https://YOUR-USERNAME.github.io/audbhoot-music/`
A song page: `https://YOUR-USERNAME.github.io/audbhoot-music/s/bohona/`

## 4. Put the link in your Instagram bio
Instagram > Edit profile > Links > Add external link > paste your site address. This one link never changes, even when you add new songs.

## 5. Add your real data (edit `songs.json`)
In GitHub open `songs.json` and click the pencil icon. Each song has:
- `links`: paste the real Spotify, YouTube, Apple Music, YouTube Music, Amazon Music and JioSaavn URLs. Empty ones are simply hidden. If a song has no links yet, visitors see "coming soon".
- `releaseDate`: like `2025-01-31` (optional).
- `description`: one line (optional).
- `other`: extra platforms, e.g. `[{"label": "Gaana", "url": "https://..."}]`.
- `artist.tagline`, `artist.bio` and `artist.social` (Instagram, YouTube, Spotify profile URLs). These start empty so nothing is invented.

Click **Commit changes**. The site redeploys automatically in about a minute.

## 6. Add cover art
Upload square images (1000x1000 or larger) to `assets/art/` named `bas-kehta-raha.jpg`, `bohona.jpg`, `mon-jai.jpg`. The page background colours automatically follow each cover. Until you upload art, a coloured placeholder is shown (its colour comes from `accent` in `songs.json`).

## 7. Add a new song
Copy one song block in `songs.json`, change `slug` (lowercase, hyphens only, e.g. `new-song`), `title`, `artwork` and the links. New songs appear first if you put them first in the list; the first song is the "Featured" one on the home page. Its page is created automatically at `/s/new-song/`.

## 8. Social previews (optional but recommended)
The build fills in the preview image and title automatically from your GitHub address. If you later use a custom domain, put it in `siteUrl` in `songs.json`, e.g. `"https://music.example.com/"`.

## 9. Optional: auto-find streaming links
Needs Node.js 18+ (https://nodejs.org) on your computer. Free, no keys.
```
node scripts/find-links.js bohona                       # search Apple Music for the song
node scripts/find-links.js bohona --url "<any song link you already have>"          # preview other platforms
node scripts/find-links.js bohona --url "<any song link you already have>" --apply  # save into songs.json
```
It never overwrites existing links and never saves without `--apply`. It cannot find JioSaavn, so add that one by hand. Always open each link to check it is the right song.

## 10. Preview on your computer (optional)
```
npm run dev
```
Then open http://localhost:8080. `npm run build` builds and checks everything (the same step GitHub runs).

## Troubleshooting
- **Actions run is red:** open it and read the error. Usually `songs.json` has a typo (missing comma or quote). Check it at https://jsonlint.com.
- **Site shows 404:** Settings > Pages > Source must be "GitHub Actions"; wait for the green tick.
- **Old link/preview still showing on Instagram or WhatsApp:** those apps cache previews for a while.
- **Cover art not showing:** the file name must match `artwork` in `songs.json` exactly (case matters).
