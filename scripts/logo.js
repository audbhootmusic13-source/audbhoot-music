#!/usr/bin/env node
/* Use your own picture as the official logo (header, favicon, share previews).
   Usage: npm run logo -- ~/Downloads/audbhoot-spotify-profile.jpg      (png / jpg / webp)
   Normally you do not need this: `npm run sync` downloads the Spotify profile picture automatically. */
'use strict';
const fs = require('fs'), path = require('path');
const src = process.argv[2];
if (!src || !fs.existsSync(src)) { console.error('Usage: npm run logo -- /path/to/profile-picture.jpg'); process.exit(1); }
const ext = path.extname(src).toLowerCase().replace('.jpeg', '.jpg');
if (!['.png', '.jpg', '.webp'].includes(ext)) { console.error('Use a .png, .jpg or .webp file.'); process.exit(1); }
const root = path.join(__dirname, '..');
['png', 'jpg', 'jpeg', 'webp'].forEach((e) => fs.rmSync(path.join(root, `assets/logo.${e}`), { force: true }));
fs.copyFileSync(src, path.join(root, `assets/logo${ext}`));
const f = path.join(root, 'songs.json');
const data = JSON.parse(fs.readFileSync(f, 'utf8'));
data.artist.logo = `assets/logo${ext}`;
fs.writeFileSync(f, JSON.stringify(data, null, 2) + '\n');
console.log(`Logo saved as assets/logo${ext}. Run: npm run update`);
