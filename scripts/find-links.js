#!/usr/bin/env node
/*
 Optional, free link discovery. Never overwrites a link you already added, and never saves anything without --apply.

 Usage:
   node scripts/find-links.js <slug>                      Search Apple's free iTunes Search for the song and list matches
   node scripts/find-links.js <slug> --url <song URL>     Look up other platforms from one known link (Spotify, Apple Music, YouTube...)
   Add --apply to save the results into songs.json.

 Uses the free iTunes Search API and the free Odesli (song.link) API. No keys needed.
 Odesli does not cover JioSaavn: add that one by hand. Always open each link to confirm it is the right song.
*/
'use strict';
const fs = require('fs'), path = require('path');
const file = path.join(__dirname, '..', 'songs.json');
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
const args = process.argv.slice(2);
const slug = args.find((a) => !a.startsWith('--'));
const apply = args.includes('--apply');
const urlIdx = args.indexOf('--url');
let given = urlIdx > -1 ? args[urlIdx + 1] : '';
const song = data.songs.find((s) => s.slug === slug);
if (!song) { console.error('Usage: node scripts/find-links.js <slug> [--url <link>] [--apply]\nSlugs: ' + data.songs.map((s) => s.slug).join(', ')); process.exit(1); }

const MAP = { spotify: 'spotify', youtube: 'youtube', appleMusic: 'appleMusic', youtubeMusic: 'youtubeMusic', amazonMusic: 'amazonMusic', deezer: 'deezer', tidal: 'tidal', soundcloud: 'soundcloud' };

(async () => {
  if (!given) {
    const term = encodeURIComponent(`${data.artist.name} ${song.title}`);
    const r = await fetch(`https://itunes.apple.com/search?term=${term}&entity=song&limit=5`);
    const j = await r.json();
    if (!j.results || !j.results.length) { console.log('No Apple Music matches. Use --url with a link you already have.'); return; }
    console.log(`Apple Music matches for "${song.title}":`);
    j.results.forEach((x, i) => console.log(`  [${i}] ${x.trackName} - ${x.artistName} (${x.collectionName || 'single'})\n      ${x.trackViewUrl}`));
    console.log('\nIf one is correct, run again with:  --url "<that link>" --apply');
    return;
  }
  const r = await fetch(`https://api.song.link/v1-alpha.1/links?url=${encodeURIComponent(given)}`);
  if (!r.ok) { console.error(`Odesli returned HTTP ${r.status}. Try again in a minute or add links by hand.`); process.exit(1); }
  const j = await r.json();
  const found = {};
  Object.entries(j.linksByPlatform || {}).forEach(([k, v]) => { if (MAP[k] && v.url) found[MAP[k]] = v.url; });
  song.links = song.links || {};
  let changed = 0;
  Object.entries(found).forEach(([k, url]) => {
    if (song.links[k]) return console.log(`  keep   ${k}: already set`);
    console.log(`  ${apply ? 'save  ' : 'found '} ${k}: ${url}`);
    if (apply) { song.links[k] = url; changed++; }
  });
  if (apply && changed) { fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n'); console.log(`\nSaved ${changed} link(s) to songs.json. Check each one before publishing.`); }
  else if (!apply) console.log('\nNothing saved. Add --apply to write these into songs.json.');
})().catch((e) => { console.error('Lookup failed: ' + e.message); process.exit(1); });
