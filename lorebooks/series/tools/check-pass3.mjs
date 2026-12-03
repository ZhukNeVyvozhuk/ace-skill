import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {root,loadBooks,scan,parse,keyMatch,secondary,excludedFeatures} from './scan-model.mjs';
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const plan=read('plans/pass3-context.json');
const groups=['claude','hugo','florent','lucien','roger'];
let entries=0,changed=0,positives=0,negatives=0;
const neutral=['He touches the bed and adjusts his topcoat.','A kiss on the cheek, then back to work.','The pianist plays; his hands are tired.','Myself, shelf, clover, topcoat.','\u041e\u043d \u043f\u043e\u043f\u0440\u0430\u0432\u0438\u043b \u043f\u043e\u0441\u0442\u0435\u043b\u044c \u0438 \u043d\u0430\u0434\u0435\u043b \u043f\u0435\u0440\u0447\u0430\u0442\u043a\u0438.'];
const scenarios=[];
for(const group of groups){
 const books=loadBooks('pass3',group),before=loadBooks('pass2',group);
 for(const b of books){
  const old=before.find(x=>x.entry.uid===b.entry.uid&&path.basename(x.file)===path.basename(b.file));assert.ok(old);
  const op=plan.operations.find(o=>o.file===old.file&&String(o.uid)===String(b.entry.uid));
  const expected=structuredClone(old.entry);
  if(op){assert.equal(op.title,old.entry.comment);expected.key.push(op.addPrimary);expected.keysecondary=op.secondary;expected.selective=true;expected.selectiveLogic=0;changed++;}
  assert.deepEqual(b.entry,expected,b.id);assert.equal(b.entry.content,old.entry.content);entries++;
  for(const key of [...b.entry.key,...b.entry.keysecondary])if(key.startsWith('/'))assert.ok(parse(key),key);
  if(!op)continue;
  for(const lang of ['RU','EN']){assert.ok(scan([b],[op['positive'+lang]],{chatLength:100}).length,`${b.id} ${lang}`);positives++;}
  for(const text of neutral){assert.equal(scan([b],[text],{chatLength:100}).length,0,b.id);negatives++;}
 }
 for(const text of neutral){const a=scan(before,[text],{chatLength:100}),b=scan(books,[text],{chatLength:100});scenarios.push({group,text,beforeEntries:a.length,afterEntries:b.length,beforeIds:a.map(x=>x.id),afterIds:b.map(x=>x.id),beforeContentTokens:a.reduce((s,x)=>s+x.tokens,0),afterContentTokens:b.reduce((s,x)=>s+x.tokens,0)});}
}
assert.equal(entries,690);assert.equal(changed,plan.operations.length);
for(const [logic,want]of [[0,true],[1,true],[2,false],[3,false]])assert.equal(secondary({selective:true,selectiveLogic:logic,keysecondary:['yes','no']},'yes',{}),want);
assert.equal(keyMatch('Sel','myself', {matchWholeWords:true}),false);
const mock={id:'test',entry:{uid:0,key:['cue'],keysecondary:[],delay:5,content:'',scanDepth:1}};
assert.equal(scan([mock],['cue'],{chatLength:4}).length,0);assert.equal(scan([mock],['cue'],{chatLength:5}).length,1);assert.equal(scan([mock],['nothing','cue'],{chatLength:5}).length,0);
for(const row of read('PASS3-LEDGER.json').entries){const [file,uid]=row.destination.split('#');assert.equal(crypto.createHash('sha256').update(read(file).entries[uid].content).digest('hex'),row.contentHash);}
const result={status:'PASS',entries,changed,positiveBilingualFixtures:positives,neutralEntryAssertions:negatives,scenarios,excludedFeatures,limitations:['Explicit lexical cues can miss implicit intimacy.','Topic fixtures are synthetic, not exhaustive Russian morphology coverage.','Neutral examples do not prove that all irrelevant activations are eliminated.','Counts are initial-scan content only; no total prompt or live runtime claim.']};
fs.writeFileSync(path.join(root,'PASS3-CHECKS.json'),JSON.stringify(result,null,2)+'\n');console.log({status:result.status,entries,changed,positives,negatives});
