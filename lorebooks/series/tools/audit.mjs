import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { encode } from 'gpt-tokenizer';
const root = new URL('../', import.meta.url);
const read = file => fs.readFileSync(new URL(file, root), 'utf8');
const manifest = JSON.parse(read('source-manifest.json'));
const tokens = text => encode(text).length;
const groups = {};
const exact = new Map();
const books = [];
const pairs = [
 ['neutral', 'Добрый вечер. Я впервые здесь.', 'Good evening. This is my first visit.'],
 ['coffee', 'Спасибо за кофе.', 'Thanks for the coffee.'],
 ['independence', 'Спасибо, я сам.', 'Thank you, I will do it myself.'],
 ['tuesday', 'Во вторник шёл дождь.', 'It rained on Tuesday.'],
 ['conflict', 'Мы спорим об отношениях.', 'We argue about our relationship.'],
 ['mute-colleague', 'Люсьен вошёл в гримёрку.', 'Lucien entered the dressing room.'],
];
function hit(key, text, errors) {
 const pattern = key.match(/^\/(.*)\/([a-z]*)$/s);
 try { return pattern ? new RegExp(pattern[1], pattern[2]).test(text) : text.toLowerCase().includes(key.toLowerCase()); }
 catch (error) { errors.push({key, error: error.message}); return false; }
}
const all = [];
for (const source of manifest.books) {
 const raw = read(source.file);
 assert.equal(crypto.createHash('sha256').update(raw).digest('hex'), source.sha256, `Changed baseline: ${source.file}`);
 const book = JSON.parse(raw);
 const entries = Object.values(book.entries);
 const info = {file: source.file, group: source.character, entries: entries.length, contentTokens: 0, enabledConstantTokens: 0, constants: [], disabledEntries: [], invalidRegex: [], cyrillicWithAsciiWordClass: [], gatedEntries: [], delayedEntries: [], largestEntries: []};
 for (const entry of entries) {
  const id = `${source.file}#${entry.uid}`;
  const cost = tokens(entry.content);
  info.contentTokens += cost;
  if (entry.disable) info.disabledEntries.push(entry.uid);
  if (!entry.disable && entry.constant) { info.enabledConstantTokens += cost; info.constants.push({uid:entry.uid, title:entry.comment, tokens:cost}); }
  if (entry.selective) info.gatedEntries.push(entry.uid);
  if (entry.delay) info.delayedEntries.push({uid:entry.uid, delay:entry.delay});
  for (const key of [...entry.key, ...entry.keysecondary]) {
   hit(key, '', info.invalidRegex);
   if (/[А-Яа-яЁё]/u.test(key) && /\\[wbB]/u.test(key)) info.cyrillicWithAsciiWordClass.push({uid:entry.uid, key});
  }
  const normalized = entry.content.trim().replace(/\s+/g, ' ');
  const existing = exact.get(normalized) || []; existing.push(id); exact.set(normalized, existing);
  info.largestEntries.push({uid:entry.uid, title:entry.comment, tokens:cost});
  all.push({group:source.character, id, entry, tokens:cost});
 }
 info.largestEntries.sort((a,b)=>b.tokens-a.tokens); info.largestEntries=info.largestEntries.slice(0,3);
 books.push(info);
 const g=groups[source.character] ||= {books:0, entries:0, contentTokens:0, enabledConstantTokens:0, invalidRegex:0, suspiciousKeys:0};
 g.books++;g.entries+=info.entries;g.contentTokens+=info.contentTokens;g.enabledConstantTokens+=info.enabledConstantTokens;g.invalidRegex+=info.invalidRegex.length;g.suspiciousKeys+=info.cyrillicWithAsciiWordClass.length;
}
// Exploratory one-message matching only. No ST integration, budgets, chat depth,
// recursion, timed effects, vector retrieval or prompt wrappers are simulated.
const bilingualProbes=[];
for (const character of Object.keys(groups).filter(g=>g!=='shared')) {
 const enabled=all.filter(e=>e.group===character && !e.entry.disable);
 for (const [name,ru,en] of pairs) {
  const results={};
  for (const [language,text] of [['ru',ru],['en',en]]) {
   const active=enabled.filter(({entry:e})=>e.constant || (e.key.some(k=>hit(k,text,[])) && (!e.selective || !e.keysecondary.length || secondary(e,text))));
   results[language]={text,tokens:active.reduce((n,e)=>n+e.tokens,0),active:active.map(e=>e.id)};
  }
  bilingualProbes.push({character,name,sameEntrySet:JSON.stringify(results.ru.active)===JSON.stringify(results.en.active),...results});
 }
}
function secondary(e,text) {
 const found=e.keysecondary.map(k=>hit(k,text,[]));
 switch(e.selectiveLogic??0){case 0:return found.some(Boolean);case 1:return !found.every(Boolean);case 2:return !found.some(Boolean);case 3:return found.every(Boolean);default:throw Error('Unknown logic');}
}
const card=JSON.parse(read('source/cards/Claude.json'));const data=card.data||card;
const output={scope:'Baseline inventory and exploratory key matching, NOT semantic completeness or live ST conformance',tokenizer:'cl100k_base',groups,claudeCardDescriptionTokens:tokens(data.description||''),exactDuplicateContents:[...exact.values()].filter(ids=>ids.length>1),books,bilingualProbes};
fs.writeFileSync(new URL('BASELINE.json',root),JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify({groups,claudeCardDescriptionTokens:output.claudeCardDescriptionTokens,exactDuplicateContents:output.exactDuplicateContents.length,pairedProbeDifferences:bilingualProbes.filter(p=>!p.sameEntrySet).length,totalPairs:bilingualProbes.length},null,2));
