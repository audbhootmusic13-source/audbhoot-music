#!/usr/bin/env node
/*
 Add a new release to songs.json from the terminal.
 Usage: npm run add-song -- "Song Title" --credits "Artist A, Artist B" --date 2026-12-16 --spotify <url> --youtube <url> [--feature]
 Optional: --appleMusic --youtubeMusic --amazonMusic --jioSaavn <url>. Then drop the cover at assets/art/<slug>.jpg.
*/
'use strict';
const fs = require('fs'), path = require('path');
const file = path.join(__dirname, '..', 'songs.json');
const a = process.argv.slice(2);
const title = a.find((x, i) => !x.startsWith('--') && !(a[i - 1] || '').startsWith('--'));
if (!title) { console.error('Usage: npm run add-song -- "Song Title" [--credits "..."] [--date YYYY-MM-DD] [--spotify URL] [--youtube URL] [--feature]'); process.exit(1); }
const opt = (n) => { const i = a.indexOf('--' + n); return i > -1 ? a[i + 1] : ''; };
const slug = title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
if (data.songs.some((s) => s.slug === slug)) { console.error(`"${slug}" already exists in songs.json`); process.exit(1); }
const song = {
  slug, title, credits: opt('credits'), releaseDate: opt('date'), artwork: `assets/art/${slug}.jpg`, accent: '#8b6cf0', description: '',
  links: { spotify: opt('spotify'), youtube: opt('youtube'), appleMusic: opt('appleMusic'), youtubeMusic: opt('youtubeMusic'), amazonMusic: opt('amazonMusic'), jioSaavn: opt('jioSaavn') },
  other: []
};
data.songs.unshift(song);
if (a.includes('--feature')) data.featured = slug;
fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
console.log(`Added "${title}" (page: /s/${slug}/). Now upload its cover to assets/art/${slug}.jpg${a.includes('--feature') ? ' (set as featured)' : ''}.`);
