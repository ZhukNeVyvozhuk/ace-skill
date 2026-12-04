import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {root,loadBooks,parse,keyMatch,secondary} from './scan-model.mjs';
const out=path.join(root,'janitor-scripts');fs.mkdirSync(out,{recursive:true});
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
const ledger=[];
const gate=['/\\b(?:sex|sexual|intimacy|arousal|foreplay|orgasm|genitals|naked)\\b/i','/(?:секс|интим|близост|возбужд|обнаж|генитал)/i'];
for(const group of ['claude','hugo','florent','lucien','roger']){
 const rows=loadBooks('pass2',group,{shared:true}).map(({id,entry})=>({id,entry}));
 const converted=[];
 for(const row of rows){
  const e=row.entry;
  if(['florent','lucien'].includes(group)&&row.id.includes('LB1_')&&e.uid===4){
   const match=/Intimate details:[\s\S]*?(?=\n\nScent:)/.exec(e.content);assert.ok(match);
   const from=match.index,to=from+match[0].length;
   const publicEntry=structuredClone(row),privateEntry=structuredClone(row);
   publicEntry.id+=':public';privateEntry.id+=':intimate';
   publicEntry.entry.content=e.content.slice(0,from)+e.content.slice(to);
   privateEntry.entry.content=e.content.slice(from,to);
   privateEntry.entry.key=['/\\b(?:genitals|intimate\\s+details|body\\s+hair|size|length|girth)\\b/i','/(?:генитал|интимн|размер|длин|обхват|волос)/i'];
   privateEntry.entry.keysecondary=gate;privateEntry.entry.selective=true;privateEntry.entry.selectiveLogic=0;
   converted.push(publicEntry,privateEntry);
   ledger.push({group,source:row.id,sourceHash:hash(e.content),splitRange:[from,to],publicId:publicEntry.id,intimateId:privateEntry.id,publicHash:hash(publicEntry.entry.content),intimateHash:hash(privateEntry.entry.content)});
  }else{converted.push(row);ledger.push({group,source:row.id,destination:row.id,contentHash:hash(e.content)});}
 }
 const data=JSON.stringify(converted);
 const code=`/** Janitor advanced script: ${group}. Paste this entire file, replacing the template.
 * Includes the personal pass2 books plus BOTH shared books. Enable only ONE character script.
 * Last-message-only initial scan. No recursion, history, sticky/cooldown or ST token budget.
 * Does not establish trust or secrecy. Locally tested, not live Janitor certified.
 */
(function () {
const DEBUG = false;
const SETTINGS = {wholeWords:false,caseSensitive:false,macros:{user:'{{user}}',char:'{{char}}'}};
const LORE = ${data};
${parse.toString()}
${keyMatch.toString()}
${secondary.toString()}
if (!context || !context.chat || !context.character) throw new Error('Missing Janitor context fields');
const raw = context.chat.last_message;
if (typeof raw !== 'string') throw new Error('Expected chat.last_message to be a string');
const count = Number(context.chat.message_count);
if (!Number.isFinite(count) || count < 0) throw new Error('Expected non-negative chat.message_count');
const text = '\\x01' + raw.trim();
const active = LORE.filter(function (row) {
 const e=row.entry;
 if(e.disable || (e.delay && count < e.delay) || e.delayUntilRecursion) return false;
 if(e.useProbability && e.probability < 100 && Math.random()*100 >= e.probability) return false;
 if(e.constant) return true;
 if(e.scanDepth === 0) return false;
 return e.key.some(function(k){return keyMatch(k,text,e,SETTINGS);}) && secondary(e,text,SETTINGS);
}).sort(function(a,b){return (b.entry.order||0)-(a.entry.order||0);});
const addition=active.map(function(row){return row.entry.content;}).join('\\n\\n');
if(addition) context.character.scenario = (context.character.scenario || '') + '\\n\\n' + addition;
if(DEBUG) context.character.scenario = (context.character.scenario || '') + '\\n[LORE DEBUG '+active.map(function(row){return row.id;}).join(', ')+']';
})();
`;
 fs.writeFileSync(path.join(out,group+'.js'),code);
}
fs.writeFileSync(path.join(out,'LEDGER.json'),JSON.stringify({base:'pass2 plus source shared v5/v4; split anatomy only for Florent/Lucien LB1 uid4',entries:ledger},null,2)+'\n');
console.log('Built five standalone scripts and preservation ledger');
