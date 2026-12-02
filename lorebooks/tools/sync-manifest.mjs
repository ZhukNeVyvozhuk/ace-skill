#!/usr/bin/env node
// Keep verification-manifest.json in step with the delivered lorebooks.
// Every artifact under lorebooks/ plus the activation fixture is part of the
// signed release inventory, so a rebuild must refresh its hash.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = '/home/user/ace-skill';
const manifestPath = path.join(root, 'verification-manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const sha = (rel) => crypto.createHash('sha256').update(fs.readFileSync(path.join(root, rel))).digest('hex');

const walk = (dir) => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((item) => {
  const rel = `${dir}/${item.name}`;
  return item.isDirectory() ? walk(rel) : [rel];
});

const tracked = [
  ...walk('lorebooks'),
  'tests/fixtures/lorebooks/claude-niel-activation-texts.json',
];
let updated = 0;
for (const rel of tracked) {
  const hash = sha(rel);
  if (manifest.fileHashes[rel] !== hash) {
    manifest.fileHashes[rel] = hash;
    updated += 1;
  }
}
manifest.fileHashes = Object.fromEntries(Object.entries(manifest.fileHashes).sort(([a], [b]) => a.localeCompare(b)));
fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`manifest synced: ${updated} hash(es) refreshed, ${tracked.length} tracked artifacts`);
