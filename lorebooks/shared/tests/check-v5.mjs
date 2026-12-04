import assert from 'node:assert/strict';
import fs from 'node:fs';
import { encode } from 'gpt-tokenizer';
const dir = new URL('../', import.meta.url);
const load = name => JSON.parse(fs.readFileSync(new URL(name, dir), 'utf8'));
const cab = load('cabaret-shared-v5.st.json');
const hist = load('france-1950s-v4.st.json');
const roster = cab.entries['16'];
assert.equal(roster.constant, true);
assert.equal(roster.disable, false);
for (const fact of ['dark-brown hair', 'warm brown skin', 'auburn-chestnut curls', 'amber-brown eyes', 'normal hearing', 'never speaks aloud', 'French Sign Language']) assert.ok(roster.content.includes(fact), fact);
assert.ok(cab.entries['1'].content.includes('Roger joins in 1947'));
assert.ok(!cab.entries['1'].content.includes('1933'));
assert.ok(cab.entries['37'].content.includes('not a conservatory graduate or dropout'));
assert.equal(cab.entries['54'], undefined);
assert.equal(cab.entries['55'], undefined);
for (let i = 2; i <= 11; i++) {
  assert.equal(hist.entries[i].disable, true);
  assert.deepEqual(hist.entries[i].key, []);
}
const results = [];
for (const [name, book] of [['cabaret-shared-v5.st.json', cab], ['france-1950s-v4.st.json', hist]]) {
  const entries = Object.values(book.entries);
  for (const [id, entry] of Object.entries(book.entries)) {
    assert.equal(String(entry.uid), id);
    for (const key of [...entry.key, ...entry.keysecondary]) {
      const regex = key.match(/^\/(.*)\/([a-z]*)$/s);
      if (regex) new RegExp(regex[1], regex[2]);
    }
  }
  results.push({file: name, entries: entries.length,
    contentTokens: entries.reduce((n, e) => n + encode(e.content).length, 0),
    constantTokens: entries.filter(e => e.constant && !e.disable).reduce((n, e) => n + encode(e.content).length, 0)});
}
console.log(JSON.stringify({status: 'PASS', scope: 'Structural and explicit editorial regression checks; not live ST behavior or complete semantic audit', tokenizer: 'cl100k_base', results}, null, 2));
