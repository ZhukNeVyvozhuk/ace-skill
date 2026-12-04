import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {root,loadBooks,keyMatch,secondary} from './scan-model.mjs';
const out=path.join(root,'janitor-scripts');
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
let contents=0,scenarios=0;
const fixture=['Good evening.','Claude brings tea.','Клод принёс чай.','Люсьен вошёл в гримёрку.','Флоран пахнет дорогим одеколоном.','He smells of iris and vanilla cologne.','cold cream and chicory coffee','sex: intimate details, genitals and body hair','Секс: интимные подробности и размер.','A kiss on the cheek.','Он нежно поцеловал его.','Myself, shelf, topcoat.'];
for(const group of ['claude','hugo','florent','lucien','roger']){
 const code=fs.readFileSync(path.join(out,group+'.js'),'utf8');new vm.Script(code);
 const records=JSON.parse(code.match(/const LORE = (.*);\n/)[1]);
 const old=loadBooks('pass2',group,{shared:true});
 for(const row of old){
  const exact=records.find(x=>x.id===row.id);
  if(exact)assert.deepEqual(exact.entry,row.entry);
  else{
   const pub=records.find(x=>x.id===row.id+':public'),priv=records.find(x=>x.id===row.id+':intimate');assert.ok(pub&&priv);
   const from=row.entry.content.indexOf(priv.entry.content);assert.ok(from>=0);
   assert.equal(pub.entry.content.slice(0,from)+priv.entry.content+pub.entry.content.slice(from),row.entry.content);
   for(const msg of ['cologne','cold cream','chicory coffee','iris and vanilla'])assert.ok(!priv.entry.key.some(k=>keyMatch(k,msg,priv.entry,{}))||!secondary(priv.entry,msg,{}));
  }
  contents++;
 }
 for(const msg of fixture)for(const count of [0,7,100]){
  const context={chat:{last_message:msg,message_count:count},character:{personality:'PERSONALITY',scenario:'SCENARIO'}};
  const settings={macros:{user:'{{user}}',char:'{{char}}'}};
  const text='\x01'+msg.trim();
  const active=records.filter(({entry:e})=>!e.disable&&!(e.delay&&count<e.delay)&&!e.delayUntilRecursion&&(e.constant||(e.scanDepth!==0&&e.key.some(k=>keyMatch(k,text,e,settings))&&secondary(e,text,settings)))).sort((a,b)=>(b.entry.order||0)-(a.entry.order||0));
  const addition=active.map(x=>x.entry.content).join('\n\n');
  vm.runInNewContext(code,{context},{timeout:2000});
  assert.equal(context.character.personality,'PERSONALITY');assert.equal(context.character.scenario,'SCENARIO'+(addition?'\n\n'+addition:''));scenarios++;
 }
 const debug=code.replace('const DEBUG = false','const DEBUG = true');
 const context={chat:{last_message:'Люсьен вошёл в гримёрку.',message_count:100},character:{scenario:''}};
 vm.runInNewContext(debug,{context},{timeout:2000});assert.ok(context.character.scenario.includes('[LORE DEBUG'));
 // Every shipped probability is deterministic; fail if a future source needs RNG-specific tests.
 assert.ok(records.every(({entry:e})=>!e.useProbability||e.probability===100));
}
// Explicit independent matcher/gate regression tests.
assert.ok(keyMatch('/(?<![А-Яа-яЁё])Клод(?![А-Яа-яЁё])/i','Клод пришёл.'));
assert.ok(!keyMatch('/(?<![А-Яа-яЁё])Клод(?![А-Яа-яЁё])/i','Клодовый'));
assert.ok(!keyMatch('/\\bSel\\b/i','myself on a shelf'));
for(const [logic,want]of [[0,true],[1,true],[2,false],[3,false]])assert.equal(secondary({selective:true,selectiveLogic:logic,keysecondary:['yes','no']},'yes',{}),want);
for(const row of JSON.parse(fs.readFileSync(path.join(out,'LEDGER.json'))).entries){
 const source=oldEntry(row.source);assert.equal(hash(source.content),row.sourceHash||row.contentHash);
}
function oldEntry(id){const i=id.lastIndexOf('#');return JSON.parse(fs.readFileSync(path.join(root,id.slice(0,i)))).entries[id.slice(i+1)];}
const result={status:'PASS',sourceEntryInstancesChecked:contents,scriptExecutions:scenarios+5,scenarioFixtures:scenarios,scope:'Local Node VM with the user-provided context shape; full-record preservation except two mapped splits; exact last-message output checks; no live Janitor or size-limit certification.'};
fs.writeFileSync(path.join(out,'CHECKS.json'),JSON.stringify(result,null,2)+'\n');console.log(result);
