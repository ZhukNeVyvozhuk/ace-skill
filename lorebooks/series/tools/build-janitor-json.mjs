import fs from 'node:fs';
import path from 'node:path';
import {root} from './scan-model.mjs';
// Reuse the tested last-message runtime and the two lossless anatomy splits.
const dest=path.join(root,'janitor-json');fs.mkdirSync(dest,{recursive:true});
const manifest=[];
for(const group of ['claude','hugo','florent','lucien','roger','shared']){
 const script=fs.readFileSync(path.join(root,'janitor-scripts',group==='shared'?'claude.js':group+'.js'),'utf8');
 const all=JSON.parse(script.match(/const LORE = (.*);\n/)[1]);
 const files=[...new Set(all.filter(row=>group==='shared'?row.id.startsWith('source/shared/'):row.id.startsWith('pass2/'+group+'/')).map(row=>row.id.split('#')[0]))];
 for(const source of files){
  const rows=all.filter(row=>row.id.split('#')[0]===source);
  const name=path.basename(source,'.json');
  const code=script.replace(/\/\*\*[\s\S]*?\*\//,`/** Janitor single-book script: ${name}. No other book is bundled. */`).replace(/const LORE = .*;\n/,()=> 'const LORE = '+JSON.stringify(rows)+';\n');
  const entries=rows.map(({id,entry:e})=>({id,keywords:e.key,priority:e.order??0,minMessages:e.delay??0,category:name,personality:'',scenario:e.content,activation:{disabled:!!e.disable,constant:!!e.constant,secondary:e.keysecondary,selective:e.selective,selectiveLogic:e.selectiveLogic,caseSensitive:e.caseSensitive,matchWholeWords:e.matchWholeWords,scanDepth:e.scanDepth,delayUntilRecursion:e.delayUntilRecursion,useProbability:e.useProbability,probability:e.probability},triggers:[]}));
  const book={name,type:'advanced',description:'Single-book Janitor advanced script with entry data. Custom regex/secondary matcher included in code. Import envelope unverified on the live site; not a native-format certification.',entries,code};
  const rel=group+'/'+name+'.janitor.json';fs.mkdirSync(path.dirname(path.join(dest,rel)),{recursive:true});fs.writeFileSync(path.join(dest,rel),JSON.stringify(book,null,2)+'\n');
  manifest.push({file:rel,source,entries:rows.length});
 }
}
fs.writeFileSync(path.join(dest,'MANIFEST.json'),JSON.stringify({books:manifest,expectedPersonalBooks:20,expectedSharedBooks:2},null,2)+'\n');console.log('Built '+manifest.length+' separate JSON books');
