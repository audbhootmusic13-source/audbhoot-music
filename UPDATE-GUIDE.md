> **Newest workflow:** see SYNC-GUIDE.md. Everyday updating is now `cd ~/Downloads/audbhoot-live && npm run update`.

# Update guide (v2)

## A. Update your existing GitHub repository (Mac Terminal)

Replace `~/Downloads/bas-kehta-raha-cover.jpg` with the real path of your original Bas Kehta Raha artwork.

```bash
# 1. Get your repository (skip the clone line if you already have it on this Mac)
cd ~/Documents
git clone https://github.com/audbhootmusic13-source/audbhoot-music.git
cd ~/Documents/audbhoot-music
git checkout main && git pull

# 2. Back up your current songs.json in case you edited it on GitHub
cp songs.json ~/Desktop/songs-backup.json

# 3. Unpack the new ZIP and copy it over the repository (your .git history is untouched)
rm -rf /tmp/audbhoot-update && mkdir /tmp/audbhoot-update
unzip -q ~/Downloads/audbhoot-music.zip -d /tmp/audbhoot-update
rsync -av --exclude '.git' /tmp/audbhoot-update/audbhoot-music/ ./

# 4. Add your original cover artwork (square JPG, 1000x1000 or larger)
cp ~/Downloads/bas-kehta-raha-cover.jpg assets/art/bas-kehta-raha.jpg

# 5. Review, commit and publish
git status
git add -A
git commit -m "Cinematic featured release, catalogue grid, auto link discovery, Node 24 actions"
git push origin main
```

If `git push` asks you to sign in, use your GitHub username and a Personal Access Token as the password (GitHub > Settings > Developer settings > Personal access tokens). Include the **workflow** permission, because this update changes `.github/workflows/deploy.yml`.

Then open the **Actions** tab of the repository; a green tick means https://audbhootmusic13-source.github.io/audbhoot-music/ is updated. Settings > Pages > Source must stay on **GitHub Actions** (it already is).

## B. Everyday management (all in `songs.json`)

| I want to... | Do this |
|---|---|
| Change the featured release | Set `"featured"` to that song's `slug`. Change the badge text with `"featuredLabel"`. |
| Add a release (terminal) | `npm run add-song -- "New Song" --credits "Artist A, Artist B" --date 2027-01-31 --spotify URL --youtube URL --feature`, then add `assets/art/new-song.jpg` |
| Add a release (browser) | Copy a song block in `songs.json`, change `slug`, `title`, `credits`, `artwork` and links |
| Upload cover art | Put `assets/art/<slug>.jpg` in the repository (GitHub > Add file > Upload files) |
| Add or fix a link | Edit the song's `links`. Anything you type always beats an auto-discovered link. Empty fields are hidden. |
| Add another platform | `"other": [{"label": "Gaana", "url": "https://..."}]` |
| Colours for a song | Automatic from the artwork. To force them: `"theme": {"primary": "#1f4fd8", "secondary": "#c4202e"}` |
| Artist bio | Fill `artist.bio` (left empty on purpose: only add facts you can stand behind) |
| Turn off auto-discovery for a song | `"autoDiscover": false` |

Every push to `main` rebuilds the site and creates `/s/<slug>/` pages automatically.

## C. How automatic link discovery works (free, no keys)

On every build (and every Monday) the build looks at each song:
1. If you already gave one verified link (Spotify, YouTube, Apple Music...), it asks the free Odesli (song.link) service for the same song on other platforms.
2. If you gave none, it searches Apple's free iTunes Search and accepts a result only if the **title matches exactly** and the **artist name contains "AudBhoot"**. That match then seeds step 1.
3. After the lookup, the title Odesli returns must match your title, otherwise everything from that lookup is discarded.
4. It only fills empty fields. Platforms with no link stay hidden. Odesli does not cover JioSaavn or Gaana, so add those by hand.

Check the "Validate, discover links and build" step of an Actions run to see what it found for each song. Discovery results are not written back into `songs.json`; they are added to the live site at build time.

## D. Checking for broken links
- `npm run build` checks `songs.json` and that every local file/page the built site references exists.
- `npm run check-links` (run on your Mac, needs Node 20+) opens every external URL in `songs.json` and reports failures.
