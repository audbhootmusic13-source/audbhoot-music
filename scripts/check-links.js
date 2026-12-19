#!/usr/bin/env node
/* Checks that every external URL in songs.json still opens. Run on your own computer: npm run check-links */
'use strict';
const fs = require('fs'), path = require('path');
const data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'songs.json'), 'utf8'));
const urls = new Map();
const add = (label, u) => { if (u) urls.set(u, label); };
Object.entries(data.artist.social || {}).forEach(([k, v]) => add('artist ' + k, v));
data.songs.forEach((s) => {
  Object.entries(s.links || {}).forEach(([k, v]) => add(`${s.title} / ${k}`, v));
  (s.other || []).forEach((o) => add(`${s.title} / ${o.label}`, o.url));
  add(`${s.title} / artworkRemote`, s.artworkRemote);
});
(async () => {
  let bad = 0;
  for (const [u, label] of urls) {
    try {
      const r = await fetch(u, { redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0 link-check' } });
      const ok = r.status < 400 || [403, 429].includes(r.status); // some sites block bots but the link is fine
      if (!ok) bad++;
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${r.status}  ${label}  ${u}`);
    } catch (e) { bad++; console.log(`FAIL ---  ${label}  ${u}  (${e.message})`); }
  }
  console.log(bad ? `\n${bad} link(s) need attention.` : '\nAll links respond.');
  process.exit(bad ? 1 : 0);
})();
