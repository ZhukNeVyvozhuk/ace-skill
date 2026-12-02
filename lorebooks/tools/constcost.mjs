import fs from 'node:fs';
import path from 'node:path';
const { encode } = await import('/home/user/ace-skill/node_modules/gpt-tokenizer/cjs/model/gpt-4o.js');
const dir = path.resolve(new URL('.', import.meta.url).pathname, '..');
const files = fs.readdirSync(dir).filter((f) => f.startsWith('0') && f.endsWith('.json')).sort();
let turn = 0;
for (const f of files) {
  const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  const consts = Object.entries(j.entries).filter(([, e]) => e.constant);
  const t = consts.reduce((s, [, e]) => s + encode(e.content).length, 0);
  turn += t;
  console.log(f.padEnd(48), 'constant:', consts.map(([k, e]) => `${k} (${encode(e.content).length}t)`).join(', ') || 'none', '=', t, 't/turn');
}
console.log('ALL FOUR ATTACHED, ALWAYS-ON COST:', turn, 'tokens per turn');
