import {stableHash, stem, isObj, xxh64} from './decode.js';
import {S} from './state.js';
import {OLD_TABLES, abilitiesIn, classify, versionOf, newestFirst} from './classify.js';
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

/* The rows of a table by its ID. Their order in the file means nothing: it changes with nearly every update of the game (37 of 302 tables with
   4.8), and pages that took a skill's first level, or the first row that names an item, then showed something else. The ID: the leading number
   fields, as many as tell every row from the others; words between them (a skill's category) are passed over. A table without such an ID goes by
   the numbers before its first word (a relic set's pieces: by set). Rows alike in that, and tables that begin with a word (stats), keep the order
   of the file, but where pages show the rows in their order or count them, it is written down here; words of a later version come after these */
const WORD_ORDER={cwRoleTag:['DPS','Healer','Shield','Assist'],cwNodeType:['Monster','CampMonster','EliteBranch','Boss','Supply'],cwNodePlugIn:['Hex','Bonfire'],
  cwCategory:['Basic','Craftable','Emblem','Crown','TraitSpecial','Artifacts','Radiant','Support','Other','Material','Trash','GoldTrash','Hack','FateEquip','Intrinsic','Food','Trailblaze','SpotLightEquip']};
function inOrder(rows,kind){
  if(rows.length<2||!rows.every(isObj))return rows;
  const type=new Map();let numbers=[],id;
  for(const f of fieldsOf(rows)){const r=rows.find(r=>r[f]!==undefined&&r[f]!==null);if(r&&/^(number|string)$/.test(typeof r[f]))type.set(f,typeof r[f])}
  const fields=[...type.keys()],value=(r,f)=>r[f]??0;
  if(type.get(fields[0])!=='number'){
    const words=WORD_ORDER[kind],at=r=>{const i=words.indexOf(r[fields[0]]);return i<0?words.length:i};
    return words?[...rows].sort((a,b)=>at(a)-at(b)):rows;
  }
  for(const f of fields)if(type.get(f)==='number'&&numbers.length<5&&!id){numbers.push(f);if(new Set(rows.map(r=>numbers.map(k=>value(r,k)).join('|'))).size===rows.length)id=numbers}
  id=id||fields.slice(0,Math.max(1,fields.findIndex(f=>type.get(f)==='string')));
  return [...rows].sort((a,b)=>{for(const f of id){const d=value(a,f)-value(b,f);if(d)return d}return 0});
}
/* the fields of a table in the order they have in its rows, each of which leaves out what is 0 or empty */
function fieldsOf(rows){
  const out=Object.keys(rows.reduce((a,b)=>Object.keys(b).length>Object.keys(a).length?b:a)),known=new Set(out);
  for(const r of rows){let next;for(const f of Object.keys(r).reverse()){if(!known.has(f)){known.add(f);out.splice(next?out.indexOf(next):out.length,0,f)}next=f}}
  return out;
}
/* the field that says what a row is about: its first with a number or a word (rows for each level of a skill share it) */
const idField=rows=>fieldsOf(rows).find(f=>rows.some(r=>/^(number|string)$/.test(typeof r[f])));
/* What only an older version has (its folder, classify.js): the rows of its tables whose ID no current one of that kind has, with the texts of
   their time. The newest version first, so that each is as it was last */
function addKept(){
  const old=[...S.files].filter(([path,{kind}])=>versionOf(path)&&/^(kept|itemOld|constValueOld)$/.test(kind)).sort(([a],[b])=>newestFirst(versionOf(a),versionOf(b)));
  const kindOf=new Map();for(const [path,{kind}] of S.files)if(!versionOf(path))kindOf.set(stem(path),kind);
  for(const [path,{d}] of old){
    const kind=kindOf.get(stem(path))||classify(stem(path)+'.json',d),id=idField(d);
    if(kind==='other')continue;
    const list=S.tables[kind]=S.tables[kind]||[],have=new Set(list.map(r=>r[id]));
    /* a table whose columns have scrambled names (core/universe.js) can have other ones by now: then its rows go by its own first column */
    const twins=new Map();for(const r of list)if(stem(r.__file)===stem(path)){if(!twins.has(r.__file))twins.set(r.__file,[]);twins.get(r.__file).push(r)}
    for(const l of twins.values())if(!l.some(r=>id in r)){const own=idField(l);for(const r of l)have.add(r[own])}
    list.push(...inOrder(d,kind).filter(r=>!have.has(r[id])).map(r=>withOldTexts({...r,__file:path},versionOf(path))));
  }
}

/* The skills of Currency Wars' Off-Field characters (GridFightBackBESkillConfig, among the Battle Events' skills) have what belongs to their texts in a table of its
   own, by skill (GridFightBackSkillExtraDesc): the terms, which every other skill has in its row, and the condition for its use. Their rows get it, so that all skills are
   alike. The condition's numbers are the skill's parameters (all 2,116 lists are the same in 4.8); should they ever differ, it brings its own */
function addExtra(){
  const extra=new Map((S.tables.cwBackExtra||[]).map(r=>[r.SkillID,r])),same=(a,b)=>JSON.stringify(a||[])===JSON.stringify(b||[]);
  if(extra.size)S.tables.beSkill=(S.tables.beSkill||[]).map(r=>{
    const x=/^GridFight/.test(stem(r.__file))&&extra.get(r.SkillID);if(!x)return r;
    const out={...r};for(const f of ['ConditionDesc','ConditionSimpleDesc','ExtraEffectIDList','SimpleExtraEffectIDList'])if(x[f]!==undefined&&!(r[f]||[]).length)out[f]=x[f];
    if(x.ConditionDesc&&!same(x.ParamList,r.ParamList))out.ConditionParamList=x.ParamList;
    if(x.ConditionSimpleDesc&&!same(x.SimpleParamList,r.SimpleParamList))out.ConditionSimpleParamList=x.SimpleParamList;
    return out});
}

function rebuild(){
  S.idx=new Map();S.tables={};S.configs=new Map();S.abilityFiles=[];S.defs=new Map();S.back=new Map();S.instances=new Map();S.names=new Map();S.textmap=null;S.sharedFiles=new Set();S.pools=[];S.enums=new Map();S.ai=new Map();S.aiScores=new Map();S.aiRuleFiles=new Map();S.aiPoints=new Map();S.stageTemplates=new Map();S.priorities=null;S.constants=null;S.charGroups=new Map();S.aliases=new Map();S.graphs=new Map();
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
  const current=new Set([...S.files.keys()].filter(p=>!versionOf(p)).map(stem));
  /* the dialogue files of Simulated and Divergent Universe, by path and by name: which version each is of (none: the current one) */
  const graphOf=new Map();
  /* what a name of targets stands for: for all enemies and characters (targetAlias), or defined by the abilities of one, for all files (its AI file,
     others' abilities). The first counts, a current file's before one of an older version's folder */
  const alias=(n,def,file)=>{const had=S.aliases.get(n);if(!had||versionOf(had.file)&&!versionOf(file))S.aliases.set(n,{def,file})};
  const addDef=(kind,name,body,file,parent)=>{if(!name)return;if(!S.defs.has(name))S.defs.set(name,[]);S.defs.get(name).push({id:file+'|'+kind+'|'+(parent||'')+'|'+name,kind,name,body,file,parent})};
  /* of the 250,000 sentences of all the game's stories only those that the dialogues here say (core/universe.js) */
  const sentences=[...S.files.values()].filter(x=>x.kind==='TalkSentenceConfig');
  if(sentences.length){
    const said=new Set(),walk=o=>{if(Array.isArray(o))o.forEach(walk);else if(isObj(o)){if(o.TalkSentenceID!==undefined)said.add(o.TalkSentenceID);for(const k in o)if(typeof o[k]==='object')walk(o[k])}};
    for(const x of S.files.values())if(x.kind==='graph')walk(x.d);
    for(const x of sentences)x.d=x.d.filter(r=>said.has(r.TalkSentenceID));
  }
  for(const [path,{kind,d}] of S.files){
    if(kind==='textmap'){S.textmap=addTexts(S.textmap||{},path,d);continue}
    /* of an older version's folder: its tables come later (addKept), other files only where no current one has their name */
    if(kind==='kept'||versionOf(path)&&!Array.isArray(d)&&current.has(stem(path)))continue;
    if(kind==='hashes'){for(const [k,v] of Object.entries(d))resolved.set(Number(k),[...(resolved.get(Number(k))||[]),...v]);continue}
    if(kind==='config'){S.configs.set(stem(path),{path,d});gather(d);continue}
    if(kind==='ai'){S.ai.set(stem(path),{path,d});gather(d);continue}
    /* rules, whose names are unique over all files, and the points of an entry's abilities (core/autoplay.js) */
    if(kind==='aiScore'){for(const [n,g] of Object.entries(d.GroupsMap||{}))if(!S.aiScores.has(n)||!versionOf(path)){S.aiScores.set(n,g);S.aiRuleFiles.set(n,path)}S.aiPoints.set(stem(path),{path,d});gather(d);continue}
    if(kind==='priorities'){S.priorities=d.ConfigList;continue}
    if(kind==='constants'){S.constants=d;for(const g of Array.isArray(d.CharacterIDGroups)?d.CharacterIDGroups:[])if(isObj(g)&&g.Group)S.charGroups.set(g.Group,g.IDList||[]);continue}
    if(kind==='stageTemplate'){S.stageTemplates.set(path,d);gather(d);continue}
    if(kind==='targetAlias'){for(const [n,a] of Object.entries(d.AliasDict))S.aliases.set(n,{def:a,file:path});gather(d);continue}
    /* the dialogues of occurrences (core/universe.js): by the path that names them and, for a data folder laid out otherwise, by their name */
    if(kind==='rogueNpc'||kind==='rogueOptions'||kind==='graph'){
      const v=versionOf(path);
      for(const k of [path.replace(/^\d+\.\d+\//,''),stem(path)]){const had=graphOf.get(k);if(!graphOf.has(k)||!v||had&&newestFirst(v,had)<0){graphOf.set(k,v);S.graphs.set(k,d)}}
      continue}
    if(kind==='enums'){for(const [n,e] of Object.entries(d.ConfigList))S.enums.set(n,new Map(Object.entries(e.Values||{}).map(([k,v])=>[v,k])));continue}
    if(kind==='pool'){gather(d);for(const p of d.PoolList){if(!isObj(p)||!p.UniqueName)continue;addDef('pool',p.UniqueName,p,path);S.pools.push({name:p.UniqueName,pool:p,file:path})}continue}
    if(kind==='ability'){
      S.abilityFiles.push(path);gather(d);
      if(isObj(d.GlobalTargetAlias))for(const [n,a] of Object.entries(d.GlobalTargetAlias))alias(n,a,path);
      const mods=(m,parent)=>{if(isObj(m))for(const [n,b] of Object.entries(m))addDef('modifier',n,b,path,parent)};
      for(const a of d.AbilityList||[]){addDef('ability',a.Name,a,path);mods(a.Modifiers,a.Name)}
      mods(d.GlobalModifiers,null);
      mods(d.ModifierMap,null);if(d.ModifierMap)S.sharedFiles.add(path);
      for(const t of Array.isArray(d.GlobalTemplates)?d.GlobalTemplates:[])addDef('template',t.Name,t,path);
      if(Array.isArray(d.TaskListTemplate)){for(const t of d.TaskListTemplate)addDef('template',t.Name,t,path);S.sharedFiles.add(path)}
      continue;
    }
    /* a table, or a file that is one row (skillPreset) */
    (S.tables[kind]=S.tables[kind]||[]).push(...inOrder(Array.isArray(d)?d:[d],kind).map(r=>Object.assign({},r,{__file:path})));
  }
  addKept();
  addExtra();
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
  /* A file of abilities for all characters in the overworld belongs to nobody, like those of global modifiers (Adventure_AbilityCommon: what an attack there does
     to the Toughness): the configs of more than two list abilities of it, and it is named after none of them. Two can share one of their own, as both
     Trailblazers of a Path do */
  const listing=new Map();
  for(const r of S.tables.overworld||[]){
    const name=stem(r.PlayerJsonPath||''),c=S.configs.get(name);if(!c)continue;
    for(const d of abilitiesIn(c.d).flatMap(n=>S.defs.get(n)||[])){if(!listing.has(d.file))listing.set(d.file,new Set());listing.get(d.file).add(name.replace(/_Config$/,'_'))}
  }
  for(const [f,names] of listing)if(names.size>2&&![...names].some(n=>stem(f).startsWith(n)))S.sharedFiles.add(f);
  /* what hashes.json says of a hash is final, so a name that was removed from it by hand ("ca6", which has the hash of
     "max") does not come back, and an empty list keeps the number. Every candidate is kept when a hash has several */
  const guess=s=>{const n=stableHash(s),had=S.names.get(n);if(!resolved.has(n)&&had!==s)S.names.set(n,had?had+' or '+s:s)};
  always.forEach(guess);for(const s of strings)if(used.has(stableHash(s)))guess(s);
  for(const [k,v] of resolved)if(v.length)S.names.set(k,[...new Set(v)].join(' or '));
  if(S.tables.avatarExRank)S.tables.avatarExRank=S.tables.avatarExRank.map(exRank).filter(Boolean);
  /* backlinks: any string in a definition that equals another definition's name. Also the modifiers AddModifier makes
     from a template (ReferenceModifierName): such a name needs no definition of its own, it is the template's copy.
     Nor does the name of an in-battle status: a modifier can show another one's (SetModifierOverrideNameForStatus) */
  const statuses=new Set(['monsterStatus','avatarStatus','status'].flatMap(k=>S.tables[k]||[]).map(r=>r.ModifierName));
  const refer=(name,def)=>{if(!S.back.has(name))S.back.set(name,new Map());S.back.get(name).set(def.id,def)};
  for(const list of S.defs.values())for(const def of list){
    const walk=(o,key)=>{
      if(Array.isArray(o))o.forEach(x=>walk(x,key));
      else if(isObj(o)){
        const made=typeof o.ReferenceModifierName==='string'&&(isObj(o.ModifierName)?o.ModifierName.Value:o.ModifierName);
        if(typeof made==='string'){if(!S.instances.has(made))S.instances.set(made,new Set());S.instances.get(made).add(o.ReferenceModifierName);refer(made,def)}
        for(const k in o){if(def.kind==='ability'&&k==='Modifiers'&&o===def.body)continue;if(k==='Name'&&o===def.body)continue;walk(o[k],k)}
      }
      else if(typeof o==='string'&&(S.defs.has(o)||statuses.has(o)))refer(o,def);
    };
    walk(def.body);
  }
  const all=[...S.defs.values()].flat(),abilities=all.filter(d=>d.kind==='ability');
  const byFile=list=>{const m=new Map();for(const d of list){if(!m.has(d.file))m.set(d.file,[]);m.get(d.file).push(d)}return m};
  S.index={all,abilities,abilitiesIn:byFile(abilities),defsIn:byFile(all),order:new Map(all.map((d,i)=>[d,i]))};
  buildEntities();
}

export {addParsed, addTexts, fillIn, idField, rebuild};
