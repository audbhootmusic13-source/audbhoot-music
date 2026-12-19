#!/usr/bin/env node
/* Checks songs.json (and, with --dist, that every local file referenced by the built pages exists). */
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
let errors = 0, warnings = 0;
const err = (m) => { errors++; console.error('ERROR  ' + m); };
const warn = (m) => { warnings++; console.warn('warn   ' + m); };
const isHttp = (u) => { try { return /^https?:$/.test(new URL(u).protocol); } catch (e) { return false; } };

let data;
try { data = JSON.parse(fs.readFileSync(path.join(root, 'songs.json'), 'utf8')); }
catch (e) { console.error('songs.json is not valid JSON: ' + e.message); process.exit(1); }

if (!data.artist || !data.artist.name) err('artist.name is missing');
if (!Array.isArray(data.songs) || !data.songs.length) err('songs must be a non-empty array');
if (data.featured && !(data.songs || []).some((s) => s.slug === data.featured)) err(`featured "${data.featured}" does not match any song slug`);
const seen = new Set();
(data.songs || []).forEach((s, i) => {
  const id = `songs[${i}] (${s.title || 'untitled'})`;
  if (!s.title) err(`${id}: title is missing`);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s.slug || '')) err(`${id}: slug must be lowercase letters, numbers and hyphens`);
  if (seen.has(s.slug)) err(`${id}: duplicate slug`);
  seen.add(s.slug);
  if (s.releaseDate && isNaN(new Date(s.releaseDate))) err(`${id}: releaseDate must look like 2025-01-31`);
  if (s.artwork && !fs.existsSync(path.join(root, s.artwork))) warn(`${id}: artwork file ${s.artwork} not found (${s.artworkRemote ? 'temporary online artwork' : 'placeholder'} will be shown)`);
  if (s.theme && !(/^#[0-9a-f]{6}$/i.test(s.theme.primary || '') && /^#[0-9a-f]{6}$/i.test(s.theme.secondary || ''))) err(`${id}: theme.primary and theme.secondary must be hex colours like #1f4fd8`);
  if (s.artworkRemote && !isHttp(s.artworkRemote)) err(`${id}: artworkRemote is not a valid URL`);
  let count = 0;
  Object.entries(s.links || {}).forEach(([k, v]) => {
    if (!v) return;
    if (!isHttp(v)) err(`${id}: links.${k} is not a valid http(s) URL`); else count++;
  });
  (s.other || []).forEach((o, j) => { if (!o.label || !isHttp(o.url)) err(`${id}: other[${j}] needs a label and a valid URL`); else count++; });
  if (!count) warn(`${id}: no streaming links yet ("coming soon" will be shown)`);
});
Object.entries((data.artist || {}).social || {}).forEach(([k, v]) => { if (v && !isHttp(v)) err(`artist.social.${k} is not a valid URL`); });

if (process.argv.includes('--dist')) {
  const dist = path.join(root, 'dist');
  const pages = ['index.html', 'song.html', '404.html', ...(data.songs || []).map((s) => `s/${s.slug}/index.html`)];
  pages.forEach((p) => {
    const file = path.join(dist, p);
    if (!fs.existsSync(file)) return err(`dist/${p} was not generated`);
    const html = fs.readFileSync(file, 'utf8');
    if (html.includes('<!--META-->')) err(`dist/${p}: meta placeholder left in page`);
    for (const m of html.matchAll(/(?:href|src)="([^"#?]+)"/g)) {
      const ref = m[1];
      if (/^(https?:|\/\/|data:|mailto:)/.test(ref) || ref === '/' || ref === './') continue;
      if (!fs.existsSync(path.resolve(path.dirname(file), ref))) err(`dist/${p}: missing file "${ref}"`);
    }
  });
  ['assets/js/app.js', 'assets/js/qrcode.js', 'assets/css/style.css', 'songs.json'].forEach((f) => { if (!fs.existsSync(path.join(dist, f))) err(`dist/${f} missing`); });
}

console.log(errors ? `\n${errors} error(s), ${warnings} warning(s).` : `\nAll checks passed (${warnings} warning(s)).`);
process.exit(errors ? 1 : 0);
