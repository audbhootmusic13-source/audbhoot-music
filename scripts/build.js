#!/usr/bin/env node
/* Builds the deployable site into ./dist, including one static page per song (dist/s/<slug>/). */
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const dist = path.join(root, 'dist');
const data = JSON.parse(fs.readFileSync(path.join(root, 'songs.json'), 'utf8'));
const artist = data.artist || { name: 'AUDBHOOT' };

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function siteUrl() {
  let u = process.env.SITE_URL || data.siteUrl || '';
  if (!u && process.env.GITHUB_REPOSITORY) {
    const [owner, repo] = process.env.GITHUB_REPOSITORY.split('/');
    u = repo.toLowerCase() === `${owner.toLowerCase()}.github.io` ? `https://${owner}.github.io/` : `https://${owner}.github.io/${repo}/`;
  }
  return u ? u.replace(/\/?$/, '/') : '';
}
const SITE = siteUrl();

function artworkUrl(song) {
  if (!song.artwork || !SITE) return '';
  return fs.existsSync(path.join(root, song.artwork)) ? SITE + song.artwork : '';
}

function metaTags({ title, description, url, image }) {
  const t = [
    `<meta property="og:site_name" content="${esc(artist.name)} MUSIC">`,
    `<meta property="og:type" content="music.song">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(description)}">`,
    `<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}">`,
    `<meta name="twitter:title" content="${esc(title)}">`,
    `<meta name="twitter:description" content="${esc(description)}">`
  ];
  if (url) t.push(`<meta property="og:url" content="${esc(url)}">`, `<link rel="canonical" href="${esc(url)}">`);
  if (image) t.push(`<meta property="og:image" content="${esc(image)}">`, `<meta name="twitter:image" content="${esc(image)}">`);
  return t.join('\n  ');
}

function deep(html) { // rewrite root-relative paths for pages two levels down (s/<slug>/)
  return html
    .replace(/(href|src)="assets\//g, '$1="../../assets/')
    .replace(/data-base="\.\/"/, 'data-base="../../"');
}

function copyDir(src, dest) { fs.cpSync(src, dest, { recursive: true }); }

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });
copyDir(path.join(root, 'assets'), path.join(dist, 'assets'));
['songs.json', '404.html', '.nojekyll'].forEach((f) => fs.copyFileSync(path.join(root, f), path.join(dist, f)));

// Home page
const homeDesc = (artist.tagline || `Listen to ${artist.name} on every streaming platform.`);
let index = fs.readFileSync(path.join(root, 'index.html'), 'utf8')
  .replace('data-built="0"', 'data-built="1"')
  .replace('<!--META-->', metaTags({ title: `${artist.name} MUSIC`, description: homeDesc, url: SITE, image: data.songs[0] ? artworkUrl(data.songs[0]) : '' }));
fs.writeFileSync(path.join(dist, 'index.html'), index);

// Dynamic fallback page (works too)
fs.writeFileSync(path.join(dist, 'song.html'), fs.readFileSync(path.join(root, 'song.html'), 'utf8').replace('<!--META-->', ''));

// One page per song
const template = fs.readFileSync(path.join(root, 'song.html'), 'utf8');
const slugs = new Set();
data.songs.forEach((song) => {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(song.slug || '')) throw new Error(`Invalid slug "${song.slug}". Use lowercase letters, numbers and hyphens.`);
  if (slugs.has(song.slug)) throw new Error(`Duplicate slug "${song.slug}"`);
  slugs.add(song.slug);
  const url = SITE ? `${SITE}s/${song.slug}/` : '';
  const title = `${song.title} - ${artist.name}`;
  const desc = song.description || `Listen to ${song.title} by ${artist.name} on Spotify, YouTube, Apple Music and more.`;
  let html = deep(template)
    .replace('data-built="0"', 'data-built="1"')
    .replace('data-slug=""', `data-slug="${esc(song.slug)}"`)
    .replace(/<title>.*?<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/<meta name="description" content=".*?">/, `<meta name="description" content="${esc(desc)}">`)
    .replace('<!--META-->', metaTags({ title, description: desc, url, image: artworkUrl(song) }));
  const dir = path.join(dist, 's', song.slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), html);
});

if (SITE) {
  const urls = [SITE, ...data.songs.map((s) => `${SITE}s/${s.slug}/`)];
  fs.writeFileSync(path.join(dist, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${esc(u)}</loc></url>`).join('\n')}\n</urlset>\n`);
  fs.writeFileSync(path.join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n`);
}

console.log(`Built ${data.songs.length} song page(s) into dist/` + (SITE ? ` for ${SITE}` : ' (no siteUrl set: social previews need one)'));
