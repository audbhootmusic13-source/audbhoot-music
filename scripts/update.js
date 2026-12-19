#!/usr/bin/env node
/* One command: npm run update
   1) sync catalogue (YouTube / Spotify / iTunes / Odesli)  2) build + validate  3) commit and push (site redeploys automatically)
   Options: npm run update -- --no-push   (stop before publishing)   --dry-run   (sync preview only) */
'use strict';
const { spawnSync } = require('child_process');
const path = require('path');
const root = path.join(__dirname, '..');
const args = process.argv.slice(2);
const run = (cmd, a, opts = {}) => spawnSync(cmd, a, { cwd: root, stdio: 'inherit', ...opts });
const out = (cmd, a) => spawnSync(cmd, a, { cwd: root, encoding: 'utf8' }).stdout.trim();

console.log('\n== 1/3 Syncing catalogue ==');
if (run('node', ['scripts/sync.js', ...args.filter((x) => x === '--dry-run' || x === '--refresh-logo' || x === '--no-links')]).status) process.exit(1);
if (args.includes('--dry-run')) process.exit(0);

console.log('\n== 2/3 Building and checking the website ==');
if (run('node', ['scripts/build.js']).status || run('node', ['scripts/validate.js', '--dist']).status) { console.error('\nBuild failed. Nothing was published.'); process.exit(1); }

if (args.includes('--no-push')) { console.log('\nStopped before publishing (--no-push).'); process.exit(0); }
console.log('\n== 3/3 Publishing ==');
run('git', ['add', '-A']);
if (!out('git', ['status', '--porcelain'])) { console.log('Nothing changed, the live site is already up to date.'); process.exit(0); }
if (run('git', ['commit', '-m', 'Update music catalogue']).status) process.exit(1);
if (run('git', ['pull', '--rebase', '--autostash', 'origin', 'main']).status) { console.error('Could not merge with GitHub. Run: git status'); process.exit(1); }
if (run('git', ['push', 'origin', 'main']).status) { console.error('Push failed. Check your GitHub sign-in.'); process.exit(1); }
console.log('\nDone. The site redeploys in about a minute: https://audbhootmusic13-source.github.io/audbhoot-music/');
