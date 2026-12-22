import {stableHash, stem, isObj, xxh64} from './decode.js';
import {S} from './state.js';
import {OLD_TABLES, classify, versionOf} from './classify.js';
import {exRank, buildEntities} from './entities.js';
import {wordings} from './text.js';

function addParsed(path,d){
  const kind=classify(path,d);
  if(kind==='other'||kind==='layout')return kind;
  S.files.set(path,{kind,d});return kind;
}

/* A TextMap's texts, added to map. One of an older version (4.6/) also files each under "4.6|<hash>": the game gives a text
   key another text in a later version (Season 2's Advantages took over the keys of Season 1's), and the current one wins under
   the plain hash */
function addTexts(map,path,d){
  const v=versionOf(path);if(v)for(const k in d)map[v+'|'+k]=d[k];
  return Object.assign(map,d);
}
/* Texts that name other texts, filled in once when a language's TextMaps are read. {TextID#key} stands for the text with that key,
   mostly a place ("Cavern of Corrosion: {TextID#FloorName_20511001}"); {TEXTJOIN#n} for a wording the player chooses in the game (the
   name of a weapon, of a pet), here its default (text.js wordings): TextJoinConfig -> TextJoinItem; #{name:…,key} for the text with that key
   and a number of the player's own in it. What is not in the data stays as it is.
   Returns the texts with such a choice: hash -> TextJoinConfig IDs (core/items.js names the choices) */
function fillIn(map){
  const joined=new Map(),part=new Map((S.tables.textJoinItem||[]).map(r=>[r.TextJoinItemID,r.TextJoinText])),said=x=>{const p=part.get(x);return p&&map[String(p.Hash)]};
  const first=new Map((S.tables.textJoin||[]).map(r=>[String(r.TextJoinID),said(wordings(r,said)[0])]));
  for(const k in map){
    const t=map[k];if(typeof t!=='string'||!t.includes('{TextID#')&&!t.includes('{TEXTJOIN#')&&!t.includes('#{'))continue;
    map[k]=t.replace(/\{TextID#([^}]*)\}|#\{\w+:[^{}]*,([A-Za-z]\w*)\}/g,(m,key,own)=>map[xxh64(key??own)]??m).replace(/\{TEXTJOIN#(\d+)\}/g,(m,n)=>{
      const x=first.get(n);if(x===undefined)return m;
      if(!joined.has(k))joined.set(k,[]);joined.get(k).push(Number(n));return x});
  }
  return joined;
}
/* a row of an older version's table, its texts being that version's where its TextMap is there */
const withOldTexts=(o,v)=>Array.isArray(o)?o.map(x=>withOldTexts(x,v)):!isObj(o)?o:
  Object.fromEntries(Object.entries(o).map(([k,x])=>[k,k==='Hash'&&S.textmap&&Object.hasOwn(S.textmap,v+'|'+x)?v+'|'+x:withOldTexts(x,v)]));

function rebuild(){
  S.idx=new Map();S.tables={};S.configs=new Map();S.abilityFiles=[];S.defs=new Map();S.back=new Map();S.instances=new Map();S.names=new Map();S.textmap=null;S.sharedFiles=new Set();S.pools=[];S.enums=new Map();
  /* Stance_One was identified by the user; all three reproduce the 32-bit hashes used by StanceValue */
  const always=['floor','ceil','min','max','clamp01','int','Stance_One','Stance_All','Stance_Spread'],strings=new Set(always);
  /* names behind the 32-bit hashes of config and ability files (DynamicHashes, {"Hash": n}, the keys of declared inputs):
     hashes.json, and for hashes it lacks every string of those files, as the list can be older than the files (user,
     2026-12-12: "why do hashes in the viewer not get changed into strings when known"; 1,857 of them were named in the
     data folder itself). used: the numbers that can be such a hash; only the names of used ones are kept, as the browser
     gets the list */
  const used=new Set(),note=n=>{if(Number.isInteger(n)&&(n>9999||n<-9999))used.add(n)};
  const gather=o=>{
    if(typeof o==='number')note(o);
    else if(typeof o==='string'){if(o.length<=120)strings.add(o)}
    else if(Array.isArray(o))o.forEach(gather);
    else if(isObj(o))for(const k in o){strings.add(k);if(/^-?\d{5,}$/.test(k))note(Number(k));gather(o[k])}
  };
  const resolved=new Map();
  const addDef=(kind,name,body,file,parent)=>{if(!name)return;if(!S.defs.has(name))S.defs.set(name,[]);S.defs.get(name).push({id:file+'|'+kind+'|'+(parent||'')+'|'+name,kind,name,body,file,parent})};
  for(const [path,{kind,d}] of S.files){
    if(kind==='textmap'){S.textmap=addTexts(S.textmap||{},path,d);continue}
    if(kind==='hashes'){for(const [k,v] of Object.entries(d))resolved.set(Number(k),[...(resolved.get(Number(k))||[]),...v]);continue}
    if(kind==='config'){S.configs.set(stem(path),{path,d});gather(d);continue}
    if(kind==='enums'){for(const [n,e] of Object.entries(d.ConfigList))S.enums.set(n,new Map(Object.entries(e.Values||{}).map(([k,v])=>[v,k])));continue}
    if(kind==='pool'){gather(d);for(const p of d.PoolList){if(!isObj(p)||!p.UniqueName)continue;addDef('pool',p.UniqueName,p,path);S.pools.push({name:p.UniqueName,pool:p,file:path})}continue}
    if(kind==='ability'){
      S.abilityFiles.push(path);gather(d);
      const mods=(m,parent)=>{if(isObj(m))for(const [n,b] of Object.entries(m))addDef('modifier',n,b,path,parent)};
      for(const a of d.AbilityList||[]){addDef('ability',a.Name,a,path);mods(a.Modifiers,a.Name)}
      mods(d.GlobalModifiers,null);
      mods(d.ModifierMap,null);if(d.ModifierMap)S.sharedFiles.add(path);
      for(const t of Array.isArray(d.GlobalTemplates)?d.GlobalTemplates:[])addDef('template',t.Name,t,path);
      if(Array.isArray(d.TaskListTemplate)){for(const t of d.TaskListTemplate)addDef('template',t.Name,t,path);S.sharedFiles.add(path)}
      continue;
    }
    /* a table, or a file that is one row (skillPreset) */
    (S.tables[kind]=S.tables[kind]||[]).push(...(Array.isArray(d)?d:[d]).map(r=>Object.assign({},r,{__file:path})));
  }
  if(S.textmap)S.joined=fillIn(S.textmap);
  for(const k of Object.values(OLD_TABLES))if(S.tables[k])S.tables[k]=S.tables[k].map(r=>withOldTexts(r,versionOf(r.__file)));
  /* some ability files also exist as older copies (inputs under "Values"). An old definition is dropped when
     the current file of the same name has it; anything only the old copy has is kept */
  S.oldFiles=new Set(S.abilityFiles.filter(f=>{const a=S.files.get(f).d.AbilityList||[];return a.some(x=>(x.DynamicValues||{}).Values)&&!a.some(x=>(x.DynamicValues||{}).Floats)}));
  for(const [name,list] of S.defs){
    const kept=list.filter(d=>!S.oldFiles.has(d.file)||!list.some(c=>c.kind===d.kind&&!S.oldFiles.has(c.file)&&stem(c.file)===stem(d.file)));
    kept.sort((a,b)=>S.oldFiles.has(a.file)-S.oldFiles.has(b.file));
    S.defs.set(name,kept);
  }
  const defined=new Set([...S.defs.values()].flat().map(d=>d.file));
  S.abilityFiles=S.abilityFiles.filter(f=>!S.oldFiles.has(f)||defined.has(f));
  /* what hashes.json says of a hash is final, so a name that was removed from it by hand ("ca6", which has the hash of
     "max") does not come back, and an empty list keeps the number. Every candidate is kept when a hash has several */
  const guess=s=>{const n=stableHash(s),had=S.names.get(n);if(!resolved.has(n)&&had!==s)S.names.set(n,had?had+' or '+s:s)};
  always.forEach(guess);for(const s of strings)if(used.has(stableHash(s)))guess(s);
  for(const [k,v] of resolved)if(v.length)S.names.set(k,[...new Set(v)].join(' or '));
  if(S.tables.avatarExRank)S.tables.avatarExRank=S.tables.avatarExRank.map(exRank).filter(Boolean);
  /* backlinks: any string in a definition that equals another definition's name. Also the modifiers AddModifier makes
     from a template (ReferenceModifierName): such a name needs no definition of its own, it is the template's copy */
  for(const list of S.defs.values())for(const def of list){
    const walk=(o,key)=>{
      if(Array.isArray(o))o.forEach(x=>walk(x,key));
      else if(isObj(o)){
        const made=typeof o.ReferenceModifierName==='string'&&(isObj(o.ModifierName)?o.ModifierName.Value:o.ModifierName);
        if(typeof made==='string'){if(!S.instances.has(made))S.instances.set(made,new Set());S.instances.get(made).add(o.ReferenceModifierName)}
        for(const k in o){if(def.kind==='ability'&&k==='Modifiers'&&o===def.body)continue;if(k==='Name'&&o===def.body)continue;walk(o[k],k)}
      }
      else if(typeof o==='string'&&S.defs.has(o)){if(!S.back.has(o))S.back.set(o,new Map());S.back.get(o).set(def.id,def)}
    };
    walk(def.body);
  }
  const all=[...S.defs.values()].flat(),abilities=all.filter(d=>d.kind==='ability');
  const byFile=list=>{const m=new Map();for(const d of list){if(!m.has(d.file))m.set(d.file,[]);m.get(d.file).push(d)}return m};
  S.index={all,abilities,abilitiesIn:byFile(abilities),defsIn:byFile(all),order:new Map(all.map((d,i)=>[d,i]))};
  buildEntities();
}

export {addParsed, addTexts, fillIn, rebuild};
