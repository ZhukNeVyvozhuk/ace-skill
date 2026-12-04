// Run with a locally downloaded, pinned upstream world-info.js as argv[2].
// Only the two reviewed matcher methods are evaluated in an isolated VM context.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {root,loadBooks,keyMatch,upstream} from './scan-model.mjs';
assert.ok(process.argv[2],'Pass the upstream world-info.js path; see upstream.commit in scan-model.mjs');
const raw=fs.readFileSync(process.argv[2],'utf8');
assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'111c7f47945839e75b021e09bdbb112a54f0a9b7857d2b95435f573efc7cd9a5','Unexpected upstream source: use the pinned commit');
const extract=(start,end)=>{const i=raw.indexOf(start);assert.ok(i>=0);const j=raw.indexOf(end,i);assert.ok(j>i);return raw.slice(i,j+end.length);};
const parser=extract('export function parseRegexFromString(input) {','\n}').replace('export ','');
const method=extract('    matchKeys(haystack, needle, entry) {','\n    }');
const code=`${parser}\nclass BufferSubset {\n#transformString(str, entry) { return (entry.caseSensitive ?? world_info_case_sensitive) ? str : str.toLowerCase(); }\n${method}\n}\nglobalThis.reference = new BufferSubset();`;
const context=vm.createContext({world_info_case_sensitive:false,world_info_match_whole_words:false,escapeRegex:s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')});
new vm.Script(code).runInContext(context,{timeout:1000});
const entries=['claude','hugo','florent','lucien','roger'].flatMap(g=>loadBooks('pass3',g));
const keys=[...new Set(entries.flatMap(x=>[...x.entry.key,...x.entry.keysecondary]))];
const texts=['Good evening.','Myself, shelf, clover, bedroom, topcoat.','sex; intimacy; touch; bed; hands.','\u041b\u044e\u0441\u044c\u0435\u043d \u0432\u043e\u0448\u0451\u043b \u0432 \u0433\u0440\u0438\u043c\u0451\u0440\u043a\u0443.','\u041f\u043e\u0441\u043b\u0435 \u0431\u043b\u0438\u0437\u043e\u0441\u0442\u0438 \u043e\u043d \u043e\u0441\u0442\u0430\u0451\u0442\u0441\u044f \u0440\u044f\u0434\u043e\u043c.','During intimacy, he watches breathing.'];
let comparisons=0;
for(const wholeWords of [false,true])for(const caseSensitive of [false,true]){
 context.world_info_match_whole_words=wholeWords;context.world_info_case_sensitive=caseSensitive;
 for(const entry of [{},{matchWholeWords:!wholeWords,caseSensitive:!caseSensitive}])for(const rawKey of keys){
  const key=rawKey.replaceAll('{{user}}','Player').replaceAll('{{char}}','Character').trim();
  for(const text of [...texts,key]){
   const actual=context.reference.matchKeys(text,key,entry);
   assert.equal(keyMatch(key,text,entry,{wholeWords,caseSensitive}),actual,`${JSON.stringify({key,text,entry,wholeWords,caseSensitive})}`);comparisons++;
  }
 }
}
const result={status:'PASS',upstream,downloadSha256:crypto.createHash('sha256').update(raw).digest('hex'),reviewedMatcherExcerptSha256:crypto.createHash('sha256').update(code).digest('hex'),uniqueKeys:keys.length,comparisons,scope:'Differential key matching only, using upstream parseRegexFromString/matchKeys and a minimal string-transform stub. No full WI runtime.'};
fs.writeFileSync(path.join(root,'UPSTREAM-MATCHING-CHECKS.json'),JSON.stringify(result,null,2)+'\n');console.log(result);
