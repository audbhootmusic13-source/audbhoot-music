/*
 Free, automatic streaming-link discovery used by build.js.
 - Seeds from a link you already verified (Spotify / Apple Music / YouTube / ...), or a strict Apple Music (iTunes Search) match.
 - Looks up the other platforms through the free Odesli (song.link) API. No keys.
 - Verification: the matched song title must equal the title in songs.json, otherwise everything is discarded.
 - Only fills EMPTY fields. Links you write in songs.json always win. Failures never break the build.
 - Set "autoDiscover": false on a song to switch it off. Set NO_DISCOVER=1 to skip all lookups.
*/
'use strict';

const MAP = { spotify: 'spotify', youtube: 'youtube', youtubeMusic: 'youtubeMusic', appleMusic: 'appleMusic', amazonMusic: 'amazonMusic', deezer: 'deezer', tidal: 'tidal', soundcloud: 'soundcloud' };
const SEED_ORDER = ['spotify', 'appleMusic', 'youtube', 'youtubeMusic', 'amazonMusic', 'deezer', 'tidal', 'soundcloud'];
const norm = (s) => String(s || '').toLowerCase().replace(/\(.*?\)|\[.*?\]/g, '').replace(/[^a-z0-9\u0900-\u097f\u0980-\u09ff]/g, '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 20000);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': 'audbhoot-music-site-build' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

async function findAppleSeed(song, artist) {
  const match = (artist.matchNames || [artist.name, 'audbhoot', 'aud bhoot']).map(norm);
  for (const country of ['IN', 'US']) {
    const q = encodeURIComponent(`AudBhoot Music ${song.title}`);
    const j = await getJson(`https://itunes.apple.com/search?term=${q}&entity=song&limit=15&country=${country}`);
    for (const x of j.results || []) {
      if (norm(x.trackName) === norm(song.title) && match.some((m) => norm(x.artistName).includes(m))) return x.trackViewUrl;
    }
  }
  return '';
}

async function discover(data, log = console.log) {
  if (process.env.NO_DISCOVER) { log('discover: skipped (NO_DISCOVER set)'); return data; }
  const artist = data.artist || {};
  let calls = 0;
  for (const song of data.songs) {
    if (song.autoDiscover === false) continue;
    song.links = song.links || {};
    try {
      let seedKey = SEED_ORDER.find((k) => song.links[k]);
      let seedUrl = seedKey ? song.links[seedKey] : '';
      if (!seedUrl) {
        seedUrl = await findAppleSeed(song, artist);
        if (seedUrl) { song.links.appleMusic = seedUrl; log(`discover: ${song.title}: verified Apple Music match`); }
      }
      if (!seedUrl) { log(`discover: ${song.title}: no verified source yet, nothing added`); continue; }
      if (calls++) await sleep(7000); // Odesli free tier allows ~10 requests per minute
      const j = await getJson(`https://api.song.link/v1-alpha.1/links?url=${encodeURIComponent(seedUrl)}`);
      const entity = (j.entitiesByUniqueId || {})[j.entityUniqueId] || {};
      if (entity.title && norm(entity.title) !== norm(song.title)) {
        log(`discover: ${song.title}: SKIPPED, source title was "${entity.title}"`);
        if (song.links.appleMusic === seedUrl && !seedKey) delete song.links.appleMusic;
        continue;
      }
      let added = [];
      Object.entries(j.linksByPlatform || {}).forEach(([k, v]) => {
        const key = MAP[k];
        if (key && v && v.url && !song.links[key]) { song.links[key] = v.url; added.push(key); }
      });
      log(`discover: ${song.title}: added ${added.length ? added.join(', ') : 'nothing new'}`);
    } catch (e) {
      log(`discover: ${song.title}: lookup failed (${e.message}); keeping existing links`);
    }
  }
  return data;
}

module.exports = { discover };
