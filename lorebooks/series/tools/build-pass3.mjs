import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {root} from './scan-model.mjs';
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const plan=read('plans/pass3-context.json');
const sources=read('source-manifest.json').books.filter(s=>s.character!=='shared');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const ledger=[];
for(const s of sources){
 const name=path.basename(s.file),source=`pass2/${s.character}/${name}`,dest=`pass3/${s.character}/${name}`;
 const before=read(source),after=structuredClone(before);
 for(const op of plan.operations.filter(o=>o.file===source)){
  const e=after.entries[op.uid];assert.ok(e&&!e.constant&&!e.disable);
  e.key.push(op.addPrimary);e.keysecondary=op.secondary;e.selective=true;e.selectiveLogic=0;
 }
 for(const [uid,e]of Object.entries(after.entries)){
  const old=before.entries[uid];assert.equal(e.content,old.content);
  ledger.push({source:source+'#'+uid,destination:dest+'#'+uid,contentHash:sha(e.content),changed:JSON.stringify(e)!==JSON.stringify(old)});
 }
 fs.mkdirSync(path.dirname(path.join(root,dest)),{recursive:true});fs.writeFileSync(path.join(root,dest),JSON.stringify(after,null,2)+'\n');
}
assert.equal(ledger.length,690);
fs.writeFileSync(path.join(root,'PASS3-LEDGER.json'),JSON.stringify({scope:'Context keys and selective conditions only; no content, delay or recursion changes. See plans/pass3-context.json for rationale and bilingual topic fixtures.',entries:ledger},null,2)+'\n');
console.log('pass3 built: 690 contents preserved; '+plan.operations.length+' topic gates revised');
