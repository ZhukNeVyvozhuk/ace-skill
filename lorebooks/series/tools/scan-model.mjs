// Deterministic subset checked against SillyTavern world-info.js at
// 82b64a45c34facbc98ff4b9f33c067d3ccab6a17. This is not a browser/runtime replacement.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {encode} from 'gpt-tokenizer';
export const root=fileURLToPath(new URL('../',import.meta.url));
export const upstream={commit:'82b64a45c34facbc98ff4b9f33c067d3ccab6a17',url:'https://github.com/SillyTavern/SillyTavern/blob/82b64a45c34facbc98ff4b9f33c067d3ccab6a17/public/scripts/world-info.js',scope:'parseRegexFromString, matchKeys, secondary logic, scan-depth buffer separators, initial message-count delay'};
export function parse(key){
 const m=key.match(/^\/([\w\W]+?)\/([gimsuy]*)$/);
 if(!m||/(^|[^\\])\//.test(m[1]))return null;
 try{return new RegExp(m[1].replace('\\/','/'),m[2]);}catch{return null;}
}
export function keyMatch(key,text,entry={},settings={}){
 const macros=settings.macros||{};
 key=key.replaceAll('{{user}}',macros.user??'Player').replaceAll('{{char}}',macros.char??'Character').trim();
 const regex=parse(key);if(regex)return regex.test(text);
 const sensitive=entry.caseSensitive??settings.caseSensitive??false;
 if(!sensitive){key=key.toLowerCase();text=text.toLowerCase();}
 if(!(entry.matchWholeWords??settings.wholeWords??false)||key.split(/\s+/).length>1)return text.includes(key);
 const escaped=key.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 return new RegExp(`(?:^|\\W)(${escaped})(?:$|\\W)`).test(text);
}
export function secondary(entry,text,settings){
 if(!entry.selective||!entry.keysecondary?.length)return true;
 const hits=entry.keysecondary.map(k=>keyMatch(k,text,entry,settings));
 switch(entry.selectiveLogic??0){case 0:return hits.some(Boolean);case 1:return !hits.every(Boolean);case 2:return !hits.some(Boolean);case 3:return hits.every(Boolean);default:throw Error('Unknown secondary logic');}
}
export function loadBooks(stage,group,{shared=false}={}){
 const paths=fs.readdirSync(path.join(root,stage,group)).filter(p=>p.endsWith('.json')).sort().map(p=>[`${stage}/${group}/${p}`,path.join(root,stage,group,p)]);
 if(shared)for(const name of ['cabaret-shared-v5.st.json','france-1950s-v4.st.json'])paths.push([`source/shared/${name}`,path.join(root,'source/shared',name)]);
 return paths.flatMap(([file,full])=>Object.values(JSON.parse(fs.readFileSync(full)).entries).map(entry=>({file,entry,id:`${file}#${entry.uid}`,tokens:encode(entry.content).length})));
}
export function scan(books,messages,settings={}){
 // messages are newest first. Chat length is explicit; do not fabricate greeting text.
 const length=settings.chatLength??messages.length;
 return books.filter(({entry:e})=>{
  if(e.disable||(e.delay&&length<e.delay))return false;
  if(e.delayUntilRecursion)return false; // initial scan only
  if(e.constant)return true;
  const depth=e.scanDepth??settings.scanDepth??2;
  if(depth<=0)return false;
  const text='\x01'+messages.slice(0,depth).map(s=>s.trim()).join('\n\x01');
  return e.key?.some(k=>keyMatch(k,text,e,settings))&&secondary(e,text,settings);
 });
}
export const excludedFeatures=['recursive/minimum-activation rescans','token-budget ordering/truncation','inclusion-group scoring','vector retrieval','sticky/cooldown history','character filters and prompt decorators','real macro/persona injections beyond test names','model generation'];
