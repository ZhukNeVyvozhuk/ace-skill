import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const manifest=JSON.parse(fs.readFileSync(path.join(root,'source-manifest.json')));
const changes=[];
const metadataChanges=[];
const ru=pattern=>`/(?<![\\p{L}\\p{N}_])(?:${pattern})(?![\\p{L}\\p{N}_])/iu`;
for(const s of manifest.books.filter(s=>s.character!=='shared')){
 const raw=fs.readFileSync(path.join(root,s.file));
 assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),s.sha256);
 const source=JSON.parse(raw),book=structuredClone(source),name=path.basename(s.file);
 function edit(uid,reason,change){
  const e=book.entries[uid]; const before=[...e.key];change(e);
  changes.push({file:`pass1/${s.character}/${name}`,uid,reason,before,after:[...e.key],contentUnchanged:e.content===source.entries[uid].content});
 }
 if(s.character==='claude'&&name.includes('_1_')) edit('25','Russian live argument forms for an already bilingual general interaction entry',e=>e.key.push(ru('спор(?:им|ите|ят|ит|ишь|ю|ить|ил|ила|или|а|у|ы|е|ом|ов)')));
 if(s.character==='florent'&&name.includes('LB4_')) edit('4','Russian name aliases for Lucien; no new character facts',e=>e.key.push(ru('Люсьен(?:а|у|ом|е)?'),ru('Лулу|Лулю')));
 if(s.character==='lucien'&&name.includes('LB2_')) edit('53','Generic gratitude must not load a particular mirror-question script',e=>e.key=e.key.filter(k=>k!=='thank you'));
 if(s.character==='lucien'&&name.includes('LB3_')) edit('39','A location alone does not imply an interrupted makeup ritual',e=>e.key=e.key.filter(k=>k!=='dressing room'));
 if(s.character==='lucien'&&name.includes('LB4_')){
  edit('61','A location alone must not load a private romance script',e=>e.key=e.key.filter(k=>k!=='dressing room'));
  edit('20','Russian dressing-room inflections for the location description',e=>e.key.push(ru('грим[её]рк(?:а|и|е|у|ой|ою|ах|ам|ами)')));
 }
 if(s.character==='roger'&&name.includes('LB4_')) edit('15','Bound the short nickname Sel so it cannot match myself or shelf',e=>e.key=e.key.map(k=>k==='Sel'?'/\\bSel\\b/i':k));
 for(const [id,e] of Object.entries(book.entries)) {
  assert.equal(e.content,source.entries[id].content,`Unexpected prose edit ${s.file}#${id}`);
  if(e.automationId==='') { delete e.automationId; metadataChanges.push({file:`pass1/${s.character}/${name}`,uid:e.uid,removed:'empty optional automationId'}); }
 }
 const dest=path.join(root,'pass1',s.character,name);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,JSON.stringify(book,null,2)+'\n');
}
fs.writeFileSync(path.join(root,'PASS1-CHANGES.json'),JSON.stringify({scope:'Working keys/metadata revision, not final optimized release. Every entry content is byte-for-byte identical as a decoded string to its baseline.',changes,metadataChanges},null,2)+'\n');
console.log(`Built 20 working books; ${changes.length} key edits; no content changes.`);
