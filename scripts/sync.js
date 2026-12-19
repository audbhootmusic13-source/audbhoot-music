#!/usr/bin/env node
/*
 Catalogue sync. Run:  npm run sync   (preview + save)   |   npm run update   (sync + build + publish)

 Sources (all free):
   YouTube   official channel RSS feed (no key). Optional YOUTUBE_API_KEY lists ALL uploads.
   Spotify   Web API client-credentials (optional free SPOTIFY_CLIENT_ID / SPOTIFY_CLIENT_SECRET): artist discography,
             collaborations (a track counts only if the official artist ID is credited), artwork, release dates.
             Without keys: Spotify oEmbed (no key) is used for the profile picture and for tracks you already linked.
   iTunes    free Search API: artwork (1000x1000), release dates, Apple Music link. Artist name must contain "audbhoot".
   Odesli    other streaming links (run through scripts/discover.js).

 Rules: never invent anything; never overwrite a non-empty value; never change the featured release;
 duplicates are matched by Spotify ID, YouTube ID or normalised title. Unverified finds go to catalogue-report.md, not the site.
 Flags: --dry-run (change nothing)  --no-links (skip Odesli)  --refresh-logo
*/
'use strict';
const fs = require('fs');
const path = require('path');
const { discover } = require('./discover');

const root = path.join(__dirname, '..');
const args = process.argv.slice(2);
const DRY = args.includes('--dry-run');
const UA = 'Mozilla/5.0 (audbhoot-music-sync)';

/* ---------- optional .env (gitignored) ---------- */
try {
  fs.readFileSync(path.join(root, '.env'), 'utf8').split(/\r?\n/).forEach((l) => {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(l);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  });
} catch (e) { /* no .env */ }

/* ---------- helpers ---------- */
const norm = (s) => String(s || '').toLowerCase().replace(/\(.*?\)|\[.*?\]/g, '').replace(/[^a-z0-9\u0900-\u097f\u0980-\u09ff]/g, '');
const slugify = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'song';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const notes = []; // human-readable report lines
const log = (m) => console.log(m);
const note = (m) => { notes.push(m); };

async function http(url, opts = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 25000);
  try {
    const r = await fetch(url, { ...opts, signal: ctrl.signal, headers: { 'User-Agent': UA, ...(opts.headers || {}) } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r;
  } finally { clearTimeout(t); }
}
const getJson = async (url, opts) => (await http(url, opts)).json();
const getText = async (url, opts) => (await http(url, opts)).text();

async function download(url, dest) {
  const r = await http(url);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length < 2000) throw new Error('image too small');
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (!DRY) fs.writeFileSync(dest, buf);
  return buf.length;
}

function ytId(u) {
  const m = /(?:youtu\.be\/|v=|\/shorts\/|\/embed\/)([A-Za-z0-9_-]{11})/.exec(u || '');
  return m ? m[1] : '';
}
function spId(u, kind) {
  const m = new RegExp('open\\.spotify\\.com/(?:intl-[a-z]+/)?' + kind + '/([A-Za-z0-9]{22})').exec(u || '');
  return m ? m[1] : '';
}
function cleanYtTitle(t) {
  let s = String(t || '').replace(/\s*[\(\[][^\)\]]*(official|video|audio|lyric|lyrics|music|visuali[sz]er|full song|hd|4k)[^\)\]]*[\)\]]/gi, '');
  s = s.split(/\s*\|\s*/)[0];
  s = s.replace(/\s+(official\s+)?(music\s+video|lyric(al)?\s+video|lyrics?|audio|video\s+song|full\s+song)\s*$/i, '');
  return s.trim();
}
const SONGLIKE = /official|music video|lyric|audio|video song|full song|visuali[sz]er/i;

/* ---------- source: YouTube ---------- */
async function youtubeChannelId(artist) {
  if (artist.youtubeChannelId) return artist.youtubeChannelId;
  const url = (artist.social || {}).youtube;
  if (!url) return '';
  const direct = /youtube\.com\/channel\/(UC[\w-]{22})/.exec(url);
  if (direct) return direct[1];
  const html = await getText(url, { headers: { Cookie: 'CONSENT=YES+1; SOCS=CAI', 'Accept-Language': 'en' } });
  const m = /"channelId":"(UC[\w-]{22})"/.exec(html) || /channel\/(UC[\w-]{22})/.exec(html) || /"externalId":"(UC[\w-]{22})"/.exec(html);
  return m ? m[1] : '';
}

async function fromYouTube(artist) {
  const out = [];
  const id = await youtubeChannelId(artist);
  if (!id) throw new Error('could not resolve the YouTube channel ID (set artist.youtubeChannelId in songs.json)');
  artist.youtubeChannelId = artist.youtubeChannelId || id;
  const key = process.env.YOUTUBE_API_KEY;
  if (key) {
    let page = '', n = 0;
    do {
      const j = await getJson(`https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=50&playlistId=UU${id.slice(2)}&key=${key}${page ? '&pageToken=' + page : ''}`);
      (j.items || []).forEach((it) => {
        const s = it.snippet || {};
        const vid = (s.resourceId || {}).videoId;
        if (vid) out.push({ videoId: vid, title: s.title, published: (s.publishedAt || '').slice(0, 10), thumb: `https://i.ytimg.com/vi/${vid}/maxresdefault.jpg`, thumbAlt: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg` });
      });
      page = j.nextPageToken || ''; n++;
    } while (page && n < 10);
    return { channelId: id, videos: out, mode: 'API (all uploads)' };
  }
  const xml = await getText(`https://www.youtube.com/feeds/videos.xml?channel_id=${id}`);
  for (const e of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const b = e[1];
    const vid = (/<yt:videoId>([^<]+)</.exec(b) || [])[1];
    const title = ((/<title>([^<]*)</.exec(b) || [])[1] || '').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
    const pub = ((/<published>([^<]+)</.exec(b) || [])[1] || '').slice(0, 10);
    if (vid) out.push({ videoId: vid, title, published: pub, thumb: `https://i.ytimg.com/vi/${vid}/maxresdefault.jpg`, thumbAlt: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg` });
  }
  return { channelId: id, videos: out, mode: 'RSS (latest ~15 uploads; add YOUTUBE_API_KEY for all)' };
}

/* ---------- source: Spotify ---------- */
let spToken = '';
async function spotifyToken() {
  if (spToken) return spToken;
  const id = process.env.SPOTIFY_CLIENT_ID, secret = process.env.SPOTIFY_CLIENT_SECRET;
  if (!id || !secret) return '';
  const r = await http('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: 'Basic ' + Buffer.from(id + ':' + secret).toString('base64') },
    body: 'grant_type=client_credentials'
  });
  spToken = (await r.json()).access_token || '';
  return spToken;
}
async function sp(pathname) {
  const t = await spotifyToken();
  return getJson('https://api.spotify.com/v1' + pathname, { headers: { Authorization: 'Bearer ' + t } });
}

async function fromSpotify(artist) {
  const artistId = spId((artist.social || {}).spotify, 'artist');
  if (!artistId) throw new Error('artist.social.spotify must be an open.spotify.com/artist/... link');
  if (!(await spotifyToken())) return { artistId, tracks: [], profile: '', mode: 'no API keys' };
  const me = await sp(`/artists/${artistId}`);
  const profile = ((me.images || [])[0] || {}).url || '';
  const albumIds = [];
  for (const group of ['single', 'album', 'appears_on']) {
    let url = `/artists/${artistId}/albums?include_groups=${group}&limit=50&market=IN`;
    while (url) {
      const j = await sp(url.replace('https://api.spotify.com/v1', ''));
      (j.items || []).forEach((a) => albumIds.push(a.id));
      url = j.next || '';
    }
  }
  const uniq = [...new Set(albumIds)];
  const tracks = [];
  for (let i = 0; i < uniq.length; i += 20) {
    const j = await sp(`/albums?ids=${uniq.slice(i, i + 20).join(',')}&market=IN`);
    (j.albums || []).forEach((al) => {
      if (!al) return;
      ((al.tracks || {}).items || []).forEach((t) => {
        const credited = (t.artists || []).some((a) => a.id === artistId);
        if (!credited) return; // only tracks that officially credit the Audbhoot artist profile
        tracks.push({
          trackId: t.id, title: t.name, credits: (t.artists || []).map((a) => a.name).join(', '),
          date: (al.release_date || '').length === 10 ? al.release_date : '', art: ((al.images || [])[0] || {}).url || '',
          url: (t.external_urls || {}).spotify || `https://open.spotify.com/track/${t.id}`, albumType: al.album_type
        });
      });
    });
  }
  return { artistId, tracks, profile, mode: 'Web API' };
}

async function spotifyOEmbed(url) {
  try { return await getJson('https://open.spotify.com/oembed?url=' + encodeURIComponent(url)); } catch (e) { return null; }
}

/* ---------- source: iTunes ---------- */
async function itunesFind(title, artist) {
  const match = (artist.matchNames || [artist.name, 'audbhoot', 'aud bhoot']).map(norm);
  for (const country of ['IN', 'US']) {
    try {
      const j = await getJson(`https://itunes.apple.com/search?term=${encodeURIComponent('AudBhoot Music ' + title)}&entity=song&limit=20&country=${country}`);
      for (const x of j.results || []) {
        if (norm(x.trackName) === norm(title) && match.some((m) => norm(x.artistName).includes(m))) {
          return { title: x.trackName, credits: x.artistName, date: (x.releaseDate || '').slice(0, 10), art: (x.artworkUrl100 || '').replace(/\/\d+x\d+bb\./, '/1000x1000bb.'), url: x.trackViewUrl };
        }
      }
    } catch (e) { /* try next country */ }
  }
  return null;
}

/* ---------- merge ---------- */
function findSong(data, c) {
  return data.songs.find((s) => {
    const L = s.links || {};
    if (c.trackId && spId(L.spotify, 'track') === c.trackId) return true;
    if (c.videoId && ytId(L.youtube) === c.videoId) return true;
    if (c.videoId && (s.other || []).some((o) => ytId(o.url) === c.videoId)) return true;
    return norm(s.title) === norm(c.title);
  });
}
function addSong(data, c, why) {
  let slug = slugify(c.title), n = 2;
  while (data.songs.some((s) => s.slug === slug)) slug = slugify(c.title) + '-' + n++;
  const song = {
    slug, title: c.title, credits: c.credits || '', releaseDate: c.date || '', artwork: `assets/art/${slug}.jpg`, accent: '#8b6cf0', description: '',
    links: { spotify: '', youtube: '', appleMusic: '', youtubeMusic: '', amazonMusic: '', jioSaavn: '' }, other: [], autoDiscover: true, source: why
  };
  data.songs.push(song);
  return song;
}
function fill(song, key, val, changes) {
  if (val && !song[key]) { song[key] = val; changes.push(key); }
}
function fillLink(song, key, val, changes) {
  song.links = song.links || {};
  if (val && !song.links[key]) { song.links[key] = val; changes.push('links.' + key); }
}

const RANK = { original: 9, spotify: 3, itunes: 2, youtube: 1, '': 0 };
async function setArtwork(song, candidates, changes) {
  const file = path.join(root, song.artwork || `assets/art/${song.slug}.jpg`);
  const have = fs.existsSync(file);
  const cur = song.artworkSource || (have ? 'original' : '');
  for (const c of candidates) {
    if (!c.url || RANK[c.source] <= RANK[cur]) continue;
    try {
      await download(c.url, file);
      song.artwork = path.relative(root, file).split(path.sep).join('/');
      song.artworkSource = c.source;
      if (c.source === 'spotify' || c.source === 'itunes') song.artworkRemote = song.artworkRemote || c.url;
      changes.push(`artwork (${c.source})`);
      return;
    } catch (e) { note(`Artwork for "${song.title}" from ${c.source} failed: ${e.message}`); }
  }
}

async function main() {
  const file = path.join(root, 'songs.json');
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const before = JSON.stringify(data);
  const artist = data.artist;
  const report = { sources: [], added: [], updated: [], review: [] };

  /* 1. collect from every source (each is independent: one failing never stops the rest) */
  let yt = { videos: [] }, spo = { tracks: [], profile: '' };
  try { yt = await fromYouTube(artist); report.sources.push(`YouTube: ${yt.videos.length} upload(s) via ${yt.mode}`); }
  catch (e) { report.sources.push(`YouTube: FAILED (${e.message})`); }
  try { spo = await fromSpotify(artist); report.sources.push(`Spotify: ${spo.tracks.length} credited track(s) via ${spo.mode}`); }
  catch (e) { report.sources.push(`Spotify: FAILED (${e.message})`); }
  if (!process.env.SPOTIFY_CLIENT_ID) note('Spotify API keys not set: only tracks you already linked can be enriched from Spotify. Add free keys to .env for full discovery (see UPDATE-GUIDE.md).');

  /* 2. logo (official Spotify profile picture) */
  const logoExisting = ['png', 'jpg', 'jpeg', 'webp'].map((e) => `assets/logo.${e}`).find((p) => fs.existsSync(path.join(root, p)));
  if (!logoExisting || args.includes('--refresh-logo')) {
    let logoUrl = spo.profile;
    if (!logoUrl) { const o = await spotifyOEmbed((artist.social || {}).spotify); logoUrl = o && o.thumbnail_url; }
    if (logoUrl) {
      try { await download(logoUrl, path.join(root, 'assets/logo.jpg')); artist.logo = 'assets/logo.jpg'; report.sources.push('Logo: downloaded Spotify profile picture to assets/logo.jpg'); }
      catch (e) { report.sources.push('Logo: download failed (' + e.message + ')'); }
    } else report.sources.push('Logo: not found automatically. Run: npm run logo -- /path/to/your-profile-picture.jpg');
  } else if (!artist.logo) artist.logo = logoExisting;

  /* 3. refresh existing songs that already have a verified link */
  for (const song of data.songs) {
    const ch = [];
    const sid = spId((song.links || {}).spotify, 'track');
    const vid = ytId((song.links || {}).youtube);
    const t = spo.tracks.find((x) => x.trackId === sid);
    const v = yt.videos.find((x) => x.videoId === vid);
    const arts = [];
    if (t) { fill(song, 'credits', t.credits, ch); fill(song, 'releaseDate', t.date, ch); arts.push({ source: 'spotify', url: t.art }); }
    else if ((song.links || {}).spotify) { // track or album link
      const o = await spotifyOEmbed(song.links.spotify);
      if (o && o.thumbnail_url) arts.push({ source: 'spotify', url: o.thumbnail_url });
    }
    if (v) { fill(song, 'releaseDate', v.published, ch); arts.push({ source: 'youtube', url: v.thumb }, { source: 'youtube', url: v.thumbAlt }); }
    else if (vid) arts.push({ source: 'youtube', url: `https://i.ytimg.com/vi/${vid}/maxresdefault.jpg` }, { source: 'youtube', url: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg` });
    if (song.autoDiscover !== false) {
      const it = await itunesFind(song.title, artist);
      if (it) { fill(song, 'releaseDate', it.date, ch); fillLink(song, 'appleMusic', it.url, ch); arts.push({ source: 'itunes', url: it.art }); }
    }
    await setArtwork(song, arts, ch);
    if (ch.length) report.updated.push(`${song.title}: ${ch.join(', ')}`);
  }

  /* 4. new releases: Spotify credited tracks (official artist ID) */
  for (const t of spo.tracks) {
    const known = findSong(data, t);
    if (known) { // same song already in the catalogue: fill only EMPTY fields from the official Spotify credit
      const ch = [];
      fillLink(known, 'spotify', t.url, ch);
      fill(known, 'credits', t.credits, ch);
      fill(known, 'releaseDate', t.date, ch);
      await setArtwork(known, [{ source: 'spotify', url: t.art }], ch);
      if (ch.length) report.updated.push(`${known.title}: ${ch.join(', ')} (Spotify)`);
      continue;
    }
    const song = addSong(data, t, 'spotify-artist-credit');
    const ch = [];
    fillLink(song, 'spotify', t.url, ch);
    await setArtwork(song, [{ source: 'spotify', url: t.art }], ch);
    report.added.push(`${t.title} (Spotify, credited: ${t.credits})`);
  }

  /* 5. new releases: official YouTube channel uploads that are clearly songs */
  for (const v of yt.videos) {
    const title = cleanYtTitle(v.title);
    const s = findSong(data, { videoId: v.videoId, title });
    if (s) {
      const ch = [];
      fillLink(s, 'youtube', `https://youtu.be/${v.videoId}`, ch);
      fill(s, 'releaseDate', v.published, ch);
      await setArtwork(s, [{ source: 'youtube', url: v.thumb }, { source: 'youtube', url: v.thumbAlt }], ch);
      if (ch.length) report.updated.push(`${s.title}: ${ch.join(', ')}`);
    } else if (SONGLIKE.test(v.title) && title) {
      const song = addSong(data, { title, date: v.published }, 'youtube-official-channel');
      const ch = [];
      fillLink(song, 'youtube', `https://youtu.be/${v.videoId}`, ch);
      await setArtwork(song, [{ source: 'youtube', url: v.thumb }, { source: 'youtube', url: v.thumbAlt }], ch);
      const it = await itunesFind(title, artist);
      if (it) { fill(song, 'credits', it.credits, ch); fillLink(song, 'appleMusic', it.url, ch); await setArtwork(song, [{ source: 'itunes', url: it.art }], ch); }
      report.added.push(`${title} (official YouTube channel upload "${v.title}")`);
    } else {
      report.review.push(`YouTube upload not added (does not look like a song release): "${v.title}" https://youtu.be/${v.videoId}`);
    }
  }

  /* 6. collaboration watch-list: add only if verifiably credited */
  const checked = yt.videos.length > 0 || spo.tracks.length > 0;
  for (const name of data.watchlist || []) {
    if (findSong(data, { title: name })) continue;
    let ok = false;
    const it = await itunesFind(name, artist);
    if (it) {
      const song = addSong(data, { title: it.title, credits: it.credits, date: it.date }, 'itunes-artist-match');
      const ch = [];
      fillLink(song, 'appleMusic', it.url, ch);
      await setArtwork(song, [{ source: 'itunes', url: it.art }], ch);
      report.added.push(`${it.title} (Apple Music, credited: ${it.credits})`);
      ok = true;
    }
    if (!ok && !checked) report.review.push(`"${name}": could not be checked this run (no platform data was reachable). Run again from your Mac.`);
    else if (!ok) report.review.push(`"${name}": no verified credit for AudBhoot found (Spotify artist ID / official YouTube / Apple Music). NOT added. If it is yours, add it with: npm run add-song -- "${name}" --spotify <url> --youtube <url>`);
  }

  /* 7. other streaming links (Odesli), saved into songs.json so builds stay fast and deterministic */
  if (!args.includes('--no-links') && !process.env.NO_DISCOVER) await discover(data, log);

  /* 8. keep featured release, de-dup check, save */
  if (data.featured && !data.songs.some((s) => s.slug === data.featured)) throw new Error('featured release disappeared; aborting without saving');
  const titles = new Set();
  data.songs = data.songs.filter((s) => { const k = norm(s.title); if (titles.has(k)) { report.review.push(`Duplicate removed in memory: ${s.title}`); return false; } titles.add(k); return true; });
  const changed = JSON.stringify(data) !== before;
  if (changed && !DRY) fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n');

  /* 9. report */
  const lines = [`# Catalogue sync report (${new Date().toISOString().slice(0, 10)})`, '', '## Sources', ...report.sources.map((x) => '- ' + x), '',
    '## Added', ...(report.added.length ? report.added.map((x) => '- ' + x) : ['- nothing new']), '',
    '## Updated (empty fields filled, nothing overwritten)', ...(report.updated.length ? report.updated.map((x) => '- ' + x) : ['- nothing']), '',
    '## Needs your review (NOT published)', ...(report.review.length ? report.review.map((x) => '- ' + x) : ['- nothing']), '', '## Notes', ...(notes.length ? notes.map((x) => '- ' + x) : ['- none'])];
  console.log('\n' + lines.join('\n'));
  if (!DRY) fs.writeFileSync(path.join(root, 'catalogue-report.md'), lines.join('\n') + '\n');
  console.log(DRY ? '\n(dry run: nothing was saved)' : changed ? '\nSaved songs.json and artwork.' : '\nNo changes.');
}
main().catch((e) => { console.error('Sync failed: ' + e.message); process.exit(1); });
