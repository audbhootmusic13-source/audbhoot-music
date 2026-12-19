#!/usr/bin/env node
/* Builds the deployable site into ./dist, including one static page per song (dist/s/<slug>/). */
'use strict';
const fs = require('fs');
const path = require('path');
const { discover } = require('./discover');

const root = path.join(__dirname, '..');
const dist = path.join(root, 'dist');

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

async function main() {
  const data = JSON.parse(fs.readFileSync(path.join(root, 'songs.json'), 'utf8'));
  // Links are saved into songs.json by `npm run sync`; set DISCOVER_ON_BUILD=1 to also look them up during the build.
  if (process.env.DISCOVER_ON_BUILD) await discover(data);
  const artist = data.artist || { name: 'AUDBHOOT' };
  const brand = artist.displayName || `${artist.name} MUSIC`;

  let SITE = process.env.SITE_URL || data.siteUrl || '';
  if (!SITE && process.env.GITHUB_REPOSITORY) {
    const [owner, repo] = process.env.GITHUB_REPOSITORY.split('/');
    SITE = repo.toLowerCase() === `${owner.toLowerCase()}.github.io` ? `https://${owner}.github.io/` : `https://${owner}.github.io/${repo}/`;
  }
  SITE = SITE ? SITE.replace(/\/?$/, '/') : '';

  const logoRel = artist.logo && fs.existsSync(path.join(root, artist.logo)) ? artist.logo : '';
  const iconLink = logoRel ? `<link rel="icon" href="${logoRel}" type="image/${logoRel.endsWith('.png') ? 'png' : logoRel.endsWith('.webp') ? 'webp' : 'jpeg'}">\n  <link rel="apple-touch-icon" href="${logoRel}">` : '';
  const withIcon = (html) => (iconLink ? html.replace(/<link rel="icon"[^>]*>/, iconLink) : html);

  const featured = data.songs.find((s) => s.slug === data.featured) || data.songs[0];

  function artworkUrl(song) {
    if (song.artwork && SITE && fs.existsSync(path.join(root, song.artwork))) return SITE + song.artwork;
    return song.artworkRemote || '';
  }
  function metaTags({ title, description, url, image, type }) {
    const t = [
      `<meta property="og:site_name" content="${esc(brand)}">`,
      `<meta property="og:type" content="${type}">`,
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
  const deep = (html) => html.replace(/(href|src)="assets\//g, '$1="../../assets/').replace(/data-base="\.\/"/, 'data-base="../../"');

  fs.rmSync(dist, { recursive: true, force: true });
  fs.mkdirSync(dist, { recursive: true });
  fs.cpSync(path.join(root, 'assets'), path.join(dist, 'assets'), { recursive: true });
  ['404.html', '.nojekyll'].forEach((f) => fs.copyFileSync(path.join(root, f), path.join(dist, f)));
  fs.writeFileSync(path.join(dist, 'songs.json'), JSON.stringify(data, null, 2)); // merged with discovered links

  const homeDesc = `${artist.tagline || 'Official music'} - listen to ${brand} on Spotify, YouTube and more.`;
  fs.writeFileSync(path.join(dist, 'index.html'), withIcon(fs.readFileSync(path.join(root, 'index.html'), 'utf8'))
    .replace('data-built="0"', 'data-built="1"')
    .replace(/<title>.*?<\/title>/, `<title>${esc(brand)}</title>`)
    .replace('<!--META-->', metaTags({ title: brand, description: homeDesc, url: SITE, image: featured ? artworkUrl(featured) : '', type: 'website' })));
  fs.writeFileSync(path.join(dist, 'song.html'), withIcon(fs.readFileSync(path.join(root, 'song.html'), 'utf8')).replace('<!--META-->', ''));

  const template = withIcon(fs.readFileSync(path.join(root, 'song.html'), 'utf8'));
  const slugs = new Set();
  data.songs.forEach((song) => {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(song.slug || '')) throw new Error(`Invalid slug "${song.slug}". Use lowercase letters, numbers and hyphens.`);
    if (slugs.has(song.slug)) throw new Error(`Duplicate slug "${song.slug}"`);
    slugs.add(song.slug);
    const url = SITE ? `${SITE}s/${song.slug}/` : '';
    const title = `${song.title} - ${artist.name}`;
    const desc = song.description || `Listen to ${song.title}${song.credits ? ' by ' + song.credits : ''} on Spotify, YouTube and more platforms.`;
    const html = deep(template)
      .replace('data-built="0"', 'data-built="1"')
      .replace('data-slug=""', `data-slug="${esc(song.slug)}"`)
      .replace(/<title>.*?<\/title>/, `<title>${esc(title)}</title>`)
      .replace(/<meta name="description" content=".*?">/, `<meta name="description" content="${esc(desc)}">`)
      .replace('<!--META-->', metaTags({ title, description: desc, url, image: artworkUrl(song), type: 'music.song' }));
    const dir = path.join(dist, 's', song.slug);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), html);
  });

  if (SITE) {
    const urls = [SITE, ...data.songs.map((s) => `${SITE}s/${s.slug}/`)];
    fs.writeFileSync(path.join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${esc(u)}</loc></url>`).join('\n')}\n</urlset>\n`);
    fs.writeFileSync(path.join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n`);
  }
  console.log(`Built ${data.songs.length} song page(s) into dist/` + (SITE ? ` for ${SITE}` : ' (set siteUrl in songs.json for social previews)'));
}
main().catch((e) => { console.error('Build failed: ' + e.message); process.exit(1); });
