#!/usr/bin/env node
/* SIMULATED test of scripts/sync.js using fake streaming-platform responses (no network). Run: npm test
   It proves the merge/verification logic. It does NOT prove what Spotify/YouTube really return: use `npm run sync -- --dry-run` for that. */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');
const root = path.join(__dirname, '..');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'audbhoot-sync-'));
fs.cpSync(root, tmp, { recursive: true, filter: (p) => !/[\\/](\.git|node_modules|dist)([\\/]|$)/.test(p) });
fs.writeFileSync(path.join(tmp, 'mock.js'), `
const img = Buffer.alloc(5000, 1);
const J = (o) => new Response(JSON.stringify(o), { status: 200, headers: { 'content-type': 'application/json' } });
const T = (s) => new Response(s, { status: 200 });
const NF = () => new Response('nf', { status: 404 });
const CH = 'UC' + 'a'.repeat(22);
const rss = '<feed>' + [
  ['AAAAAAAAAAA', 'Bohona (Official Music Video)', '2026-03-01'],
  ['BBBBBBBBBBB', 'Test Song Alpha | Official Video', '2026-05-02'],
  ['CCCCCCCCCCC', 'Studio vlog day 3', '2026-06-03'],
  ['fBRCKBO9Gpk', 'Bas Kehta Raha (Official Audio)', '2026-12-16']
].map((v) => '<entry><yt:videoId>' + v[0] + '</yt:videoId><title>' + v[1] + '</title><published>' + v[2] + 'T10:00:00+00:00</published></entry>').join('') + '</feed>';
const al = (id, name, date, type, tracks, art) => ({ id, name, release_date: date, album_type: type, images: [{ url: art }], external_urls: {}, tracks: { items: tracks } });
const A = { id: '34oZQNGyeZ9Odeh8KRtDGh', name: 'AudBhoot Music' }, P = { id: 'zzzzzzzzzzzzzzzzzzzzzz', name: 'Someone Else' };
const tr = (id, name, artists) => ({ id, name, artists, external_urls: { spotify: 'https://open.spotify.com/track/' + id } });
const ALBUMS = [
  al('alb1', 'Bas Kehta Raha', '2026-12-16', 'single', [tr('0F9H5E3l6dPyJO4OakBQ1z', 'Bas Kehta Raha', [{ id: 'n1', name: 'NABIN' }, A])], 'https://i.scdn.co/image/fake-bkr'),
  al('alb2', 'Mon Jai', '2026-02-10', 'single', [tr('MonJai0000000000000000', 'Mon Jai', [{ id: 'p1', name: 'Pol Dev' }, A])], 'https://i.scdn.co/image/fake-monjai'),
  al('alb3', 'Fariyaad', '2025-11-01', 'single', [tr('Fariyaad00000000000000', 'Fariyaad', [{ id: 'p1', name: 'Pol Dev' }, A])], 'https://i.scdn.co/image/fake-fariyaad'),
  al('alb4', 'Not Ours', '2025-01-01', 'album', [tr('NotOurs00000000000000', 'Not Ours', [P])], 'https://i.scdn.co/image/fake-notours')
];
globalThis.fetch = async (url, opts = {}) => {
  url = String(url);
  if (url.includes('youtube.com/@audbhootmusic')) return T('..."channelId":"' + CH + '"...');
  if (url.includes('feeds/videos.xml')) return T(rss);
  if (url.includes('accounts.spotify.com')) return J({ access_token: 'tok' });
  if (url.includes('api.spotify.com/v1/artists/34oZQNGyeZ9Odeh8KRtDGh/albums')) return J({ items: url.includes('include_groups=appears_on') ? [{ id: 'alb3' }, { id: 'alb4' }] : url.includes('=single') ? [{ id: 'alb1' }, { id: 'alb2' }] : [], next: null });
  if (url.includes('api.spotify.com/v1/artists/')) return J({ images: [{ url: 'https://i.scdn.co/image/fake-profile' }] });
  if (url.includes('api.spotify.com/v1/albums')) return J({ albums: ALBUMS });
  if (url.includes('open.spotify.com/oembed')) return J({ thumbnail_url: 'https://i.scdn.co/image/fake-profile' });
  if (url.includes('itunes.apple.com')) {
    const q = decodeURIComponent(url).toLowerCase();
    if (q.includes('bohona')) return J({ results: [{ trackName: 'Bohona', artistName: 'Pol Dev, Nisha Basumatary & AudBhoot Music', releaseDate: '2026-03-05T00:00:00Z', artworkUrl100: 'https://is1.mzstatic.com/fake/100x100bb.jpg', trackViewUrl: 'https://music.apple.com/in/song/bohona/1' }, { trackName: 'Bohona', artistName: 'Totally Different Artist', releaseDate: '2020-01-01T00:00:00Z', artworkUrl100: 'x', trackViewUrl: 'https://music.apple.com/in/song/bohona/2' }] });
    return J({ results: [] });
  }
  if (url.includes('i.ytimg.com') && url.includes('/AAAAAAAAAAA/maxresdefault')) return NF(); // forces hqdefault fallback
  if (url.includes('i.ytimg.com') || url.includes('i.scdn.co') || url.includes('mzstatic.com')) return new Response(img, { status: 200 });
  return NF();
};
`);

const run = () => spawnSync('node', ['-r', './mock.js', 'scripts/sync.js', '--no-links'], { cwd: tmp, encoding: 'utf8', env: { ...process.env, SPOTIFY_CLIENT_ID: 'x', SPOTIFY_CLIENT_SECRET: 'y' } });
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS  ' : 'FAIL  ') + m); if (!c) fails++; };

const feat0 = fs.readFileSync(path.join(tmp, 'assets/art/bas-kehta-raha.jpg'));
const r1 = run();
if (r1.status) console.log(r1.stdout, r1.stderr);
const d = JSON.parse(fs.readFileSync(path.join(tmp, 'songs.json'), 'utf8'));
const by = (t) => d.songs.find((s) => s.title === t);
ok(d.featured === 'bas-kehta-raha' && d.songs[0].slug === 'bas-kehta-raha', 'featured release kept at the top');
ok(Buffer.compare(feat0, fs.readFileSync(path.join(tmp, 'assets/art/bas-kehta-raha.jpg'))) === 0, 'original Bas Kehta Raha artwork file untouched');
ok(by('Mon Jai').links.spotify.endsWith('4FV9pUf0K9WEcSZfRAXzVO') && fs.existsSync(path.join(tmp, 'assets/art/mon-jai.jpg')), 'Mon Jai: official Spotify link kept (not overwritten) + artwork filled');
ok(by('Mon Jai').credits === 'Pol Dev, Madjoy, AudBhoot Music', 'existing credits not overwritten');
ok(by('Bohona').links.youtube === 'https://youtu.be/AAAAAAAAAAA' && fs.existsSync(path.join(tmp, 'assets/art/bohona.jpg')), 'Bohona: YouTube link + thumbnail (maxres 404 -> hq fallback)');
ok(by('Bohona').links.appleMusic.endsWith('/1') && by('Bohona').artworkSource === 'spotify', 'Bohona: only the matching-artist iTunes link used; Spotify art outranks iTunes/YouTube');
ok(by('Fariyaad') && by('Fariyaad').source === 'spotify-artist-credit', 'Fariyaad: added because the official artist ID is credited');
ok(!by('Not Ours'), 'track NOT crediting the artist profile was ignored');
ok(by('Test Song Alpha') && by('Test Song Alpha').links.youtube.endsWith('BBBBBBBBBBB'), 'official-channel song upload added with cleaned title');
ok(!d.songs.some((s) => /vlog/i.test(s.title)), 'non-song upload (vlog) not added');
ok(!by('XATHOR') && !by('Dithok'), 'unverifiable watch-list titles NOT added');
ok(fs.existsSync(path.join(tmp, 'assets/logo.jpg')) && d.artist.logo === 'assets/logo.jpg', 'logo downloaded from Spotify profile');
const titles = d.songs.map((s) => s.title.toLowerCase());
ok(new Set(titles).size === titles.length, 'no duplicates');
const snapshot = fs.readFileSync(path.join(tmp, 'songs.json'), 'utf8');
run();
ok(fs.readFileSync(path.join(tmp, 'songs.json'), 'utf8') === snapshot, 'second run is idempotent (no changes, nothing duplicated)');
const build = spawnSync('node', ['scripts/build.js'], { cwd: tmp, encoding: 'utf8', env: { ...process.env, NO_DISCOVER: '1' } });
const val = spawnSync('node', ['scripts/validate.js', '--dist'], { cwd: tmp, encoding: 'utf8' });
ok(build.status === 0 && val.status === 0, 'site builds and validates with the synced catalogue');
ok(fs.existsSync(path.join(tmp, 'dist/s/mon-jai/index.html')) && /logo\.jpg/.test(fs.readFileSync(path.join(tmp, 'dist/index.html'), 'utf8')), 'song pages generated; favicon points at the logo');
fs.rmSync(tmp, { recursive: true, force: true });
console.log(fails ? `\n${fails} simulated test(s) FAILED` : '\nAll simulated tests passed (fake platform responses, not real data).');
process.exit(fails ? 1 : 0);
