import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {root,keyMatch,secondary} from './scan-model.mjs';
const dir=path.join(root,'janitor-json');
const manifest=JSON.parse(fs.readFileSync(path.join(dir,'MANIFEST.json'))).books;
assert.equal(manifest.length,22);
for(const g of ['claude','hugo','florent','lucien','roger'])assert.equal(manifest.filter(x=>x.file.startsWith(g+'/')).length,4);
assert.equal(manifest.filter(x=>x.file.startsWith('shared/')).length,2);
let executions=0,sourceEntries=0,exportEntries=0;
const outputs=[];
for(const m of manifest){
 const b=JSON.parse(fs.readFileSync(path.join(dir,m.file)));new vm.Script(b.code);
 const rows=JSON.parse(b.code.match(/const LORE = (.*);\n/)[1]);assert.equal(rows.length,m.entries);assert.equal(b.entries.length,rows.length);
 const original=JSON.parse(fs.readFileSync(path.join(root,m.source))).entries;
 for(const e of Object.values(original)){
  const id=m.source+'#'+e.uid,exact=rows.find(x=>x.id===id);
  if(exact)assert.deepEqual(exact.entry,e);
  else{
   const pub=rows.find(x=>x.id===id+':public'),priv=rows.find(x=>x.id===id+':intimate');assert.ok(pub&&priv);
   const i=e.content.indexOf(priv.entry.content);assert.ok(i>=0);assert.equal(pub.entry.content.slice(0,i)+priv.entry.content+pub.entry.content.slice(i),e.content);
   const expected=structuredClone(e);expected.content=pub.entry.content;assert.deepEqual(pub.entry,expected);
   const privateExpected=structuredClone(e);for(const k of ['content','key','keysecondary','selective','selectiveLogic'])privateExpected[k]=priv.entry[k];assert.deepEqual(priv.entry,privateExpected);
  }
  sourceEntries++;
 }
 for(let i=0;i<rows.length;i++){
  const {id,entry:e}=rows[i],data=b.entries[i];assert.equal(data.id,id);assert.equal(data.scenario,e.content);assert.deepEqual(data.keywords,e.key);assert.deepEqual(data.activation.secondary,e.keysecondary);assert.equal(data.minMessages,e.delay??0);exportEntries++;
 }
 for(const text of ['Good evening.','Люсьен вошёл в гримёрку.','Клод принёс чай.','A kiss and a gentle touch.','Он нежно поцеловал его.','iris and vanilla cologne','cold cream and chicory coffee','During sex: genitals, intimate details.','myself, shelf, topcoat'])for(const count of [0,7,100]){
  const active=rows.filter(({entry:e})=>!e.disable&&!(e.delay&&count<e.delay)&&!e.delayUntilRecursion&&(e.constant||(e.scanDepth!==0&&e.key.some(k=>keyMatch(k,'\x01'+text,e,{macros:{user:'{{user}}',char:'{{char}}'}}))&&secondary(e,'\x01'+text,{macros:{user:'{{user}}',char:'{{char}}'}})))).sort((a,b)=>(b.entry.order||0)-(a.entry.order||0));
  const context={chat:{last_message:text,message_count:count},character:{scenario:'BASE',personality:'PERSONALITY'}};vm.runInNewContext(b.code,{context},{timeout:2000});
  const added=active.map(x=>x.entry.content).join('\n\n');assert.equal(context.character.scenario,'BASE'+(added?'\n\n'+added:''));assert.equal(context.character.personality,'PERSONALITY');executions++;
  if(count===100)outputs.push({file:m.file,text,active:active.map(x=>x.id)});
 }
}
assert.equal(sourceEntries,834);assert.equal(exportEntries,836);
// Simulate all six separate scripts sharing one call's mutable character context.
for(const g of ['claude','hugo','florent','lucien','roger']){
 const context={chat:{last_message:'Люсьен вошёл в гримёрку.',message_count:100},character:{scenario:'BASE',personality:'PERSONALITY'}};
 for(const m of manifest.filter(x=>x.file.startsWith(g+'/')||x.file.startsWith('shared/'))){const b=JSON.parse(fs.readFileSync(path.join(dir,m.file)));vm.runInNewContext(b.code,{context},{timeout:2000});executions++;}
 assert.equal(context.character.personality,'PERSONALITY');assert.ok(!context.character.scenario.includes('undefined'));
}
const result={status:'PASS',books:22,sourceEntries,exportEntries,executions,liveImportVerified:false,scope:'JSON syntax, embedded JS VM execution, exact source preservation/reconstruction, entry-data agreement and sequential six-script smoke tests. Native Janitor importer envelope and engine limits not verified.',outputs};
fs.writeFileSync(path.join(dir,'CHECKS.json'),JSON.stringify(result,null,2)+'\n');console.log({...result,outputs:undefined});
