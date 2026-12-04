import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {root} from './scan-model.mjs';
const source=path.join(root,'janitor-json'),out=path.join(root,'janitor-compact');
const manifest=JSON.parse(fs.readFileSync(path.join(source,'MANIFEST.json'))).books;
const report=[];let checks=0;
for(const m of manifest){
 const b=JSON.parse(fs.readFileSync(path.join(source,m.file)));
 const old=JSON.parse(b.code.match(/const LORE = (.*);\n/)[1]);
 const rows=old.map(({id,entry:e})=>({id,entry:Object.fromEntries(['content','key','keysecondary','constant','disable','delay','delayUntilRecursion','scanDepth','selective','selectiveLogic','caseSensitive','matchWholeWords','order','useProbability','probability'].filter(k=>e[k]!==undefined&&e[k]!==null).map(k=>[k,e[k]]))}));
 const code=b.code.replace(/const LORE = .*;\n/,()=> 'const LORE = '+JSON.stringify(rows)+';\n');
 for(let i=0;i<rows.length;i++)assert.equal(rows[i].entry.content,old[i].entry.content);
 for(const text of ['Good evening.','Люсьен вошёл в гримёрку.','Клод принёс чай.','iris and vanilla cologne','Sex: intimate details.','Он нежно поцеловал его.'])for(const count of [0,7,100]){
  const ctx=()=>({chat:{last_message:text,message_count:count},character:{scenario:'BASE',personality:'P'}});
  const a=ctx(),c=ctx();vm.runInNewContext(b.code,{context:a},{timeout:2000});vm.runInNewContext(code,{context:c},{timeout:2000});assert.deepEqual(a,c);checks++;
 }
 const file=m.file.replace('.janitor.json','');const json=JSON.stringify({name:b.name,type:'advanced',code});
 for(const [ext,data]of [['.json',json],['.js',code]]){const p=path.join(out,file+ext);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,data);}
 report.push({file,entries:rows.length,oldJsonBytes:Buffer.byteLength(JSON.stringify(b,null,2)),jsonBytes:Buffer.byteLength(json),pasteCodeBytes:Buffer.byteLength(code)});
}
fs.writeFileSync(path.join(out,'SIZE-AND-CHECKS.json'),JSON.stringify({status:'PASS',equivalentExecutions:checks,liveLimitUnknown:true,books:report},null,2)+'\n');console.log({checks,largestCodeBytes:Math.max(...report.map(x=>x.pasteCodeBytes)),france:report.find(x=>x.file.includes('france-'))});
