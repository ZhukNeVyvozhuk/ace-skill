import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const load=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const manifest=load('source-manifest.json');let entries=0,regexes=0;
const books={};
for(const s of manifest.books.filter(s=>s.character!=='shared')){
 const name=path.basename(s.file),before=load(s.file),after=load(`pass1/${s.character}/${name}`);
 books[s.character+'|'+name]=after;
 assert.deepEqual(Object.keys(after.entries),Object.keys(before.entries));
 for(const [id,e] of Object.entries(after.entries)){
  entries++;assert.equal(e.content,before.entries[id].content);
  const a={...e},b={...before.entries[id]};delete a.key;delete b.key;if(b.automationId==='')delete b.automationId;assert.deepEqual(a,b);
  for(const k of [...e.key,...e.keysecondary]){const m=k.match(/^\/(.*)\/([a-z]*)$/s);if(m){new RegExp(m[1],m[2]);regexes++;}}
 }
}
for(const c of load('card-manifest.json').cards){const d=load(c.file).data;assert.ok(!('first_mes' in d));assert.ok(!('alternate_greetings' in d));}
function get(g,part,uid){return Object.entries(books).find(([name])=>name.startsWith(g+'|')&&name.includes(part))[1].entries[uid];}
function match(e,text){return e.key.some(k=>{const m=k.match(/^\/(.*)\/([a-z]*)$/s);return m?new RegExp(m[1],m[2]).test(text):text.toLowerCase().includes(k.toLowerCase());});}
const checks=[
 [get('claude','_1_','25'),'Мы спорим об отношениях.',true],
 [get('florent','LB4_','4'),'Люсьен вошёл в гримёрку.',true],
 [get('lucien','LB2_','53'),'Thank you, I will do it myself.',false],
 [get('lucien','LB3_','39'),'Lucien entered the dressing room.',false],
 [get('lucien','LB4_','61'),'Lucien entered the dressing room.',false],
 [get('lucien','LB4_','20'),'Люсьен вошёл в гримёрку.',true],
 [get('lucien','LB4_','20'),'Lucien entered the dressing room.',true],
 [get('roger','LB4_','15'),'Thank you, I will do it myself.',false],
 [get('roger','LB4_','15'),'The book is on the shelf.',false],
 [get('roger','LB4_','15'),'Sel brought rare records.',true],
 [get('lucien','LB3_','39'),'The makeup ritual: twenty minutes.',true],
 [get('lucien','LB4_','61'),'Makeup removal, alone together.',true],
];
for(const[e,text,expected]of checks)assert.equal(match(e,text),expected,`${e.comment}: ${text}`);
const result={status:'PASS',books:20,entryContentsPreserved:entries,regexesCompiled:regexes,targetedKeyAssertions:checks.length,greetingFieldsExcludedFromAllFiveCardSnapshots:true,scope:'Key matching and source-preservation checks only; not live ST, whole-prompt cost, semantic deduplication or exhaustive bilingual coverage'};
fs.writeFileSync(path.join(root,'PASS1-CHECKS.json'),JSON.stringify(result,null,2)+'\n');console.log(result);
