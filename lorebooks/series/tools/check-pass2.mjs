import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const json=p=>JSON.parse(read(p));
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
const ledger=json('PASS2-LEDGER.json');let unchanged=0,changed=0;
for(const c of ledger.cardsRequired){assert.equal(hash(read(c.file)),c.sha256);const d=json(c.file).data;assert.ok(!('first_mes'in d));assert.ok(!('alternate_greetings'in d));}
const ref=r=>{const i=r.lastIndexOf('#');return json(r.slice(0,i)).entries[r.slice(i+1)];};
for(const row of ledger.entryMap){
 const source=ref(row.source),old=ref(row.pass1),actual=ref(row.destination),expected=structuredClone(old);
 assert.equal(hash(source.content),row.sourceContentHash);
 assert.equal(hash(old.content),row.beforeContentHash);
 for(const id of row.operations){
  const op=ledger.operations.find(o=>o.operationId===id);assert.ok(op);
  for(const proof of op.survivesIn.evidence)assert.ok(json(op.survivesIn.card).data.description.includes(proof));
  if(op.action==='remove-covered-span')expected.content=expected.content.replace(op.removed,op.retainExact?op.retainExact+'\n':'');
  else if(op.action==='disable-covered-entry')expected.disable=true;
  else throw Error('Unexpected edit');
 }
 assert.deepEqual(actual,expected,`Unexpected changes: ${row.destination}`);
 assert.equal(hash(actual.content),row.afterContentHash);
 if(row.operations.length)changed++;else{unchanged++;assert.equal(actual.content,source.content);}
 for(const k of [...actual.key,...actual.keysecondary]){const m=k.match(/^\/(.*)\/([a-z]*)$/s);if(m)new RegExp(m[1],m[2]);}
}
assert.equal(unchanged+changed,690);
const core=json('PASS2-CORE-PREVIEW.json');
for(const [group,facts]of Object.entries({
 florent:['skip only for strong triggers','Never write {{user}}','sleepless nights','one French word at a time'],
 lucien:['Everything else is action in asterisks','Glowing after 3-4 low-pressure replies','his voice never returns','Other characters speak aloud'],
 roger:["It doesn't solve other people's problems",'At most one digression per dialogue','Changes slowly','max once every 5-7 turns']
}))for(const text of facts)assert.ok(core[group].some(e=>e.content.includes(text)),`Unique condition lost: ${group}: ${text}`);
const result={status:'PASS',entriesMapped:690,entriesUnchanged:unchanged,entriesWithReviewedEdits:changed,reviewedOperations:ledger.operations.length,greetingsExcluded:true,scope:'Edit allowlist, card evidence existence, source hashes, unique-rule sentinel checks and regex compilation. Not semantic completeness proof or live ST behavior.'};
fs.writeFileSync(path.join(root,'PASS2-CHECKS.json'),JSON.stringify(result,null,2)+'\n');console.log(result);
