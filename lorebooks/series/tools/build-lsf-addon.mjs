import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import vm from 'node:vm';import crypto from 'node:crypto';
import {root,scan,keyMatch,secondary} from './scan-model.mjs';
const dir=path.join(root,'addons/lsf');
const source=fs.readFileSync(path.join(dir,'source/LSF_Sign_Language_Lorebook_Compact_OPT_v2.json'),'utf8');
const original=JSON.parse(source),book=structuredClone(original);book.name='Lucien — LSF, Signing and Military Signals';
const contextKeys=['/\\b(?:LSF|sign\\s+language|French\\s+sign|signing|signed|signer(?:s)?|fingerspelling|dactylology|hand\\s+sign(?:s)?|military\\s+(?:sign|signal)(?:s)?)\\b/i','/(?:langue|langage)\\s+des\\s+signes/i','/(?<![А-Яа-яЁё])(?:жест(?:ы|ами|ов|ах|овый|ового|овом|овому|овым|овая|овую|овое|овые|овых|овыми)?|дактил[а-яё]*|сурдо[а-яё]*|глух[а-яё]*|глухонем[а-яё]*)(?![А-Яа-яЁё])/i'];
const changes=[];
for(const e of Object.values(book.entries)){
 delete e.automationId;
 if([1,2,4,5,6,8].includes(e.uid)){e.selective=true;e.selectiveLogic=0;e.keysecondary=contextKeys;changes.push({uid:e.uid,change:'Require signing/deaf-context marker as secondary group; primary topics retained'});}
 if(e.uid===0){e.key.push(contextKeys[2]);changes.push({uid:0,change:'Add bounded Russian signing/deaf-context forms to format entry'});}
 assert.equal(e.content,original.entries[e.uid].content);
}
const tav=path.join(dir,'tavern');fs.mkdirSync(tav,{recursive:true});fs.writeFileSync(path.join(tav,'Lucien_LB5_LSF.st.json'),JSON.stringify(book,null,2)+'\n');
const template=fs.readFileSync(path.join(root,'janitor-compact/shared/cabaret-shared-v5.st.js'),'utf8');
const rows=Object.values(book.entries).map(e=>({id:'lucien-lsf#'+e.uid,entry:Object.fromEntries(['content','key','keysecondary','constant','disable','delay','delayUntilRecursion','scanDepth','selective','selectiveLogic','caseSensitive','matchWholeWords','order','useProbability','probability'].filter(k=>e[k]!==undefined&&e[k]!==null).map(k=>[k,e[k]]))}));
const code=template.replace(/\/\*\*[\s\S]*?\*\//,'/** Lucien supplementary book 5: LSF. No other books bundled. */').replace(/const LORE = .*;\n/,()=> 'const LORE = '+JSON.stringify(rows)+';\n');
const jan=path.join(dir,'janitor');fs.mkdirSync(jan,{recursive:true});fs.writeFileSync(path.join(jan,'Lucien_LB5_LSF.js'),code);fs.writeFileSync(path.join(jan,'Lucien_LB5_LSF.json'),JSON.stringify({name:book.name,type:'advanced',code}));
const fixtures=[
 [0,'He is signing.',true],[0,'Он общается жестами.',true],
 [1,'LSF in the 1950s.',true],[1,'Milan is a city.',false],
 [2,'LSF syntax and word order.',true],[2,'Грамматика жестового языка.',true],[2,'His facial expression changes.',false],
 [3,'Teach me fingerspelling.',true],[3,'Покажи жест-имя.',true],
 [4,'Signing needs eye contact.',true],[4,'Привлечь внимание жестами.',true],[4,'They make eye contact across the table.',false],
 [5,'He uses angry signs while signing.',true],[5,'Его злость видна в жестах.',true],[5,'Его злость прошла.',false],
 [6,'In sign language, thank you.',true],[6,'Он показал жестами: спасибо.',true],[6,'Спасибо, да, нет.',false],[6,'Thank you for dinner.',false],
 [7,'Use a military sign.',true],[7,'Он показал армейский знак.',true],
 [8,'Do not treat sign language as universal.',true],[8,'Ошибки в жестовом языке.',true],[8,'Do not open the door.',false]
];
let executions=0;
for(const [uid,text,want]of fixtures){const row=rows[uid],e=book.entries[uid];assert.equal(scan([{entry:e}],[text],{chatLength:100}).length>0,want,uid+': '+text);
 const isolated=code.replace(/const LORE = .*;\n/,()=> 'const LORE = '+JSON.stringify([row])+';\n');const context={chat:{last_message:text,message_count:100},character:{scenario:'BASE',personality:'P'}};vm.runInNewContext(isolated,{context},{timeout:1000});assert.equal(context.character.scenario,'BASE'+(want?'\n\n'+e.content:''));assert.equal(context.character.personality,'P');executions++;}
for(const text of ['Good evening.','Спасибо, да, нет.','He is signing.','Он общается жестами.']){const context={chat:{last_message:text,message_count:100},character:{scenario:'BASE'}};vm.runInNewContext(code,{context},{timeout:1000});const active=rows.filter(({entry:e})=>e.key.some(k=>keyMatch(k,'\x01'+text,e,{}))&&secondary(e,'\x01'+text,{})).sort((a,b)=>b.entry.order-a.entry.order);assert.equal(context.character.scenario,'BASE'+(active.length?'\n\n'+active.map(x=>x.entry.content).join('\n\n'):''));executions++;}
const result={status:'PASS',sourceSha256:crypto.createHash('sha256').update(source).digest('hex'),contentStringsPreserved:9,sourceEntries:9,outputEntries:9,fixtures:fixtures.length,vmExecutions:executions,changes,metadataChange:'Removed nine empty optional automationId fields; added book name',limitations:'Local initial-scan checks; no live Janitor runtime or historical/linguistic fact certification',entryHashes:Object.values(book.entries).map(e=>({uid:e.uid,sha256:crypto.createHash('sha256').update(e.content).digest('hex')}))};fs.writeFileSync(path.join(dir,'CHECKS.json'),JSON.stringify(result,null,2)+'\n');console.log(result);
