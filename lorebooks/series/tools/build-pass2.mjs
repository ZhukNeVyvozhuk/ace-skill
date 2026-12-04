import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { encode } from 'gpt-tokenizer';
const root=fileURLToPath(new URL('../',import.meta.url));
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const json=p=>JSON.parse(read(p));
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
const plan=json('plans/pass2-dedup.json');
const sources=json('source-manifest.json').books.filter(s=>s.character!=='shared');
const cardManifest=json('card-manifest.json');
for(const c of cardManifest.cards){
 assert.equal(hash(read(c.file)),c.sha256,`Card changed; review dedup plan again: ${c.file}`);
 const d=json(c.file).data;assert.ok(!('first_mes'in d));assert.ok(!('alternate_greetings'in d));
}
const operations=plan.operations.map((op,index)=>({...op,operationId:index+1}));
for(const op of operations){
 assert.equal(op.survivesIn.field,'description');
 const description=json(op.survivesIn.card).data.description;
 for(const evidence of op.survivesIn.evidence)assert.ok(description.includes(evidence),`Missing evidence ${op.operationId}`);
 if(op.retainExact)assert.ok(op.removed.includes(op.retainExact));
}
const ledger=[],totals={},corePreviews={};
for(const source of sources){
 const filename=path.basename(source.file),beforePath=`pass1/${source.character}/${filename}`,afterPath=`pass2/${source.character}/${filename}`;
 const before=json(beforePath),after=structuredClone(before);
 const localOps=operations.filter(op=>op.file===beforePath);
 for(const op of localOps){
  const e=after.entries[op.uid];assert.ok(e);
  if(op.action==='remove-covered-span'){
   assert.equal(e.content.split(op.removed).length,2,`Span must occur exactly once: ${op.operationId}`);
   e.content=e.content.replace(op.removed,op.retainExact?op.retainExact+'\n':'');
  }else if(op.action==='disable-covered-entry'){
   assert.equal(e.content,op.originalContent);assert.equal(e.disable,false);e.disable=true;
  }else throw Error('Unknown operation');
 }
 const stats=totals[source.character]||={entries:0,beforeConstant:0,afterConstant:0,beforeContent:0,afterContent:0,disabledCoveredEntries:0};
 for(const [uid,e]of Object.entries(after.entries)){
  const old=before.entries[uid];const ownOps=localOps.filter(op=>String(op.uid)===uid);
  if(!ownOps.length)assert.deepEqual(e,old);
  // No key, gating, recursion, delay, position or ordering changes in this pass.
  const oldMeta={...old},newMeta={...e};delete oldMeta.content;delete newMeta.content;
  if(ownOps.some(op=>op.action==='disable-covered-entry')){delete oldMeta.disable;delete newMeta.disable;}
  assert.deepEqual(oldMeta,newMeta);
  const n=encode(old.content).length,m=encode(e.content).length;
  stats.entries++;stats.beforeContent+=n;stats.afterContent+=m;
  if(old.constant&&!old.disable)stats.beforeConstant+=n;
  if(e.constant&&!e.disable){stats.afterConstant+=m;(corePreviews[source.character]||=[]).push({file:afterPath,uid,content:e.content});}
  if(!old.disable&&e.disable)stats.disabledCoveredEntries++;
  ledger.push({source:`${source.file}#${uid}`,pass1:`${beforePath}#${uid}`,destination:`${afterPath}#${uid}`,sourceContentHash:hash(json(source.file).entries[uid].content),beforeContentHash:hash(old.content),afterContentHash:hash(e.content),status:ownOps.length?'card-backed-deduplication':'unchanged',disabled:e.disable,operations:ownOps.map(op=>op.operationId)});
 }
 const dest=path.join(root,afterPath);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,JSON.stringify(after,null,2)+'\n');
}
assert.equal(ledger.length,690);
const report={scope:'Conservative semantic deduplication reviewed against current card descriptions; card quotations are supporting evidence, not an automated semantic proof. Greetings excluded.',cardsRequired:cardManifest.cards,totals,operations,entryMap:ledger};
fs.writeFileSync(path.join(root,'PASS2-LEDGER.json'),JSON.stringify(report,null,2)+'\n');
fs.writeFileSync(path.join(root,'PASS2-CORE-PREVIEW.json'),JSON.stringify(corePreviews,null,2)+'\n');
console.log(JSON.stringify({operations:operations.length,entriesMapped:ledger.length,totals},null,2));
