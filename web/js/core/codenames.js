/* Mechanics: Names for the Code (user, 2026-12-27: "names for the code i meant add this to the mechanics too"): the names that the game's program looks for
   itself. It fills them in, reads them or waits for them. Page: ui/codenames.js. They are in GameCoreConstValue.json (S.constants), each with a key that says
   what it is for:
     "ShieldConstKeys": {"KeyHashShield": {"Hash": 2126266902}, …}    settings …ConstKeys and …DynamicValueKeys: the name as a number (its hash) or as text
     "GlobalAliasLookup": {"Floats": {"-1411713971": {…}, …}}         names declared as in an ability: the numbers are the keys
     "ModifierCustomEvents": [{"BehaviorFlags": [marks], "EventType": {"EnumIndex": 4, "Value": 1}}, …]   calls that effects with these marks react to
     "BattleReportCustomValueByStage": {"SummonActivity": {"ReportList": [{"ReportKey": name, "DefaultValue": …}, …]}}   what is counted in a kind of stage
     "MainCharacterID": 8001                                          the ID of a character, with that character's versions (MultiplePathAvatarConfig)
   They are found by these forms, so what a later version adds comes along by itself. A number whose name nobody knows stays a number.
   This is all for the build. It looks each name up in all definitions of the present version; the browser gets one piece, "codenames": the names, and for
   each the definitions that set, read or otherwise name it, as numbers in S.index.all. The piece is null without the file. */
import {isObj, short, stableHash, stem} from './decode.js';
import {versionOf} from './classify.js';
import {S} from './state.js';
import {rows} from './text.js';
import {lacking, marksOf} from './battlerules.js';

/* a name as the files write it: text, {"Value": text} or {"Hash": number}. Its number, and its text where that is known */
const hashOf=x=>typeof x==='string'?stableHash(x):!isObj(x)||x.$type?undefined:typeof x.Hash==='number'?x.Hash:typeof x.Value==='string'?stableHash(x.Value):undefined;
const named=n=>({h:n,name:S.names.get(n)||String(n)});
const nameOf=x=>typeof x==='string'?{h:stableHash(x),name:x}:hashOf(x)===undefined?undefined:typeof x.Value==='string'?{h:hashOf(x),name:x.Value}:named(x.Hash);
const NUMBER=/^-?\d+$/;

/* ----- the names ----- */
/* single settings whose text is a name, and lists of declared names. These, as all …Keys, are named as not read when they have another form */
const SINGLE=['StoryPlayerBoyID','StoryPlayerGirlID','MainMonsterUniqueName','NpcMonsterInvasionCommonAbility'],CHARACTER=['MainCharacterID'],DECLARED=['GlobalAliasLookup','AllCharacterDynamicValues'];
function namesIn(c){
  const groups=[],single=[],seen=new Set();
  for(const [set,v] of Object.entries(c)){
    const keys=/(Const|DynamicValue)Keys$/.test(set);
    if((keys||DECLARED.includes(set))&&!(isObj(v)&&(keys||isObj(v.Floats)||!Object.keys(v).length))){seen.add(set);groups.push({set,unread:true,list:[]});continue}
    if(!isObj(v))continue;
    const list=keys?Object.entries(v).map(([key,x])=>({key,...(nameOf(x)||{unread:true})})):
      isObj(v.Floats)?Object.keys(v.Floats).map(k=>NUMBER.test(k)?named(Number(k)):{h:stableHash(k),name:k}):null;
    if(list){seen.add(set);if(list.length)groups.push({set,list})}
  }
  for(const set of CHARACTER)if(typeof c[set]==='number')single.push({set,id:c[set],versions:rows('pathAvatar').filter(r=>r.BaseAvatarID===c[set]).map(r=>r.AvatarID)});else if(c[set]!==undefined)single.push({set,unread:true});
  for(const set of SINGLE)if(typeof c[set]==='string'){if(c[set])single.push({set,...nameOf(c[set])})}else if(c[set]!==undefined)single.push({set,unread:true});
  /* a number of a name anywhere else in the file */
  const look=(o,set,key)=>{if(Array.isArray(o))o.forEach(x=>look(x,set,key));else if(isObj(o)){if(typeof o.Hash==='number'&&Object.keys(o).length===1)single.push({set,key,...named(o.Hash)});else for(const k in o)look(o[k],set,k)}};
  for(const [set,v] of Object.entries(c))if(!seen.has(set)&&(isObj(v)||Array.isArray(v)))look(v,set);
  return {groups,single};
}
const reportsIn=c=>isObj(c.BattleReportCustomValueByStage)?Object.entries(c.BattleReportCustomValueByStage).map(([type,x])=>{
  const l=isObj(x)&&Array.isArray(x.ReportList)&&x.ReportList.every(r=>isObj(r)&&typeof r.ReportKey==='string')?x.ReportList:null;
  return l?{type,list:l.map(r=>nameOf(r.ReportKey))}:{type,unread:true}}):[];

/* ----- where they are used ----- */
/* what a task or condition (t) does with the name in its field k. A value is set, or read: a condition asks for it, an effect waits for its change (that is no
   task: no t). The same word can also be a stat or a mark of effects (own: the effect has it itself). All else is "other", also tasks whose names are scrambled */
function wayOf(t,k,own){
  if(/Flag/.test(k))return own?'marked':'mark';
  if(/^Property(Type)?$/.test(k)||k==='Value'&&/ByProperty$/.test(t))return 'stat';
  if(!t||/^From/.test(k)||/^By|Wait/.test(t))return 'reads';
  return /^To/.test(k)||/^(Set|Define|Modify|Add|Trigger)/.test(t)?'sets':'other';
}
/* goes through the body of a definition (or a file) and calls found(number, way) for each of the names in it. The effects in an ability are definitions of their
   own. Values declared at the start of a definition ("has") are its own, those handed over with a task (DynamicValues) are set by it */
function look(body,ability,has,found){
  const walk=(o,t,key)=>{
    if(Array.isArray(o)){for(const x of o)typeof x==='string'?has(stableHash(x))&&found(stableHash(x),wayOf(t,key,o===body.BehaviorFlagList)):walk(x,t,key);return}
    if(!isObj(o))return;
    if(typeof o.$type==='string')t=short(o.$type);
    /* only a message for the developers */
    if(t==='DebugLog')return;
    for(const k in o){
      const v=o[k];
      if(o===body&&(k==='Name'||k==='Modifiers'&&ability))continue;
      if(k==='DynamicHashes'){for(const n of Array.isArray(v)?v:[])if(has(n))found(n,'reads');continue}
      if(k==='DynamicValues'&&isObj(v))for(const m of [v,...Object.values(v).filter(isObj)])for(const n in m){const x=NUMBER.test(n)?Number(n):stableHash(n);if(has(x))found(x,o===body?'has':'sets')}
      const n=hashOf(v);if(n===undefined)walk(v,t,k);else if(has(n))found(n,wayOf(t,k,o===body&&k==='BehaviorFlagList'));
    }
  };
  walk(body,'','');
}
/* number -> {way: definitions}, and those of files that start a fight (StageCommonTemplate): {files: {way: names}} */
function usesOf(wanted){
  const by=new Map([...wanted].map(n=>[n,{}])),has=n=>by.has(n),put=(o,way,x)=>{(o[way]=o[way]||new Set()).add(x)};
  S.index.all.forEach((d,i)=>{if(d.kind!=='pool'&&!versionOf(d.file))look(d.body,d.kind==='ability',has,(n,way)=>put(by.get(n),way,i))});
  for(const [path,d] of S.stageTemplates)if(!versionOf(path))look(d,false,has,(n,way)=>{const x=by.get(n);put(x.files=x.files||{},way,stem(path))});
  /* a tag or value that the config of a character or enemy has, or the row of an enemy: in 4.8 none of these names */
  const units=(o,unit)=>{if(Array.isArray(o))o.forEach(x=>units(x,unit));else if(typeof o==='string'){if(has(stableHash(o)))put(by.get(stableHash(o)),'units',unit)}
    else if(isObj(o))for(const k in o){const n=NUMBER.test(k)?Number(k):stableHash(k);if(has(n))put(by.get(n),'units',unit);units(o[k],unit)}};
  for(const [name,{path,d}] of S.configs)if(!versionOf(path)&&isObj(d))units([d.CustomValues,d.DynamicValues],name);
  for(const r of rows('monster'))units([r.CustomValues,r.DynamicValues],String(r.MonsterID));
  const plain=x=>Object.fromEntries(Object.entries(x).map(([way,l])=>[way,l instanceof Set?[...l]:plain(l)]));
  return n=>plain(by.get(n)||{});
}
/* StageConfig: "[CDT_WaitCustomString:Level_SpecialWin]" among the conditions of winning or losing. How many stages have it */
function conditions(name){
  const count=f=>rows('stage').filter(r=>Array.isArray(r[f])&&r[f].some(x=>typeof x==='string'&&x.endsWith(':'+name+']'))).length,win=count('LevelWinCondition'),lose=count('LevelLoseCondition');
  return win||lose?{win,lose}:undefined;
}

/* ----- the calls ----- */
/* a task calls all effects with some marks (TriggerModifierCustomEvent, "EventType": {"Value": 1}), and each does what it has under OnCustomEvent.
   No definition with either word: the files have other names for it by now, and nothing is said (undefined) */
const REACTS='OnCustomEvent';
function callsIn(c){
  if(!Array.isArray(c.ModifierCustomEvents))return undefined;
  const names=S.enums.get('ModifierCustomEventType')||new Map();
  const out=c.ModifierCustomEvents.map(x=>{const no=isObj(x)&&isObj(x.EventType)&&typeof x.EventType.Value==='number'?x.EventType.Value:undefined,marks=isObj(x)&&marksOf(x.BehaviorFlags);
    return no===undefined||!marks?{no,unread:true}:{no,name:names.get(no),marks}});
  const by=new Map(),reacts=[],put=(no,i)=>{if(!by.has(no))by.set(no,new Set());by.get(no).add(i)};
  S.index.all.forEach((d,i)=>{
    if(d.kind==='pool'||versionOf(d.file))return;
    if(d.kind==='modifier'&&(REACTS in d.body||Array.isArray(d.body._CallbackList)&&d.body._CallbackList.some(x=>isObj(x)&&x.Event===REACTS)))reacts.push([i,new Set(marksOf([].concat(d.body.BehaviorFlagList||[]))||[])]);
    const walk=o=>{if(Array.isArray(o))o.forEach(walk);else if(isObj(o)){
      if(isObj(o.EventType)&&typeof o.EventType.Value==='number'&&/^Trigger\w*CustomEvent$/.test(short(o.$type)))put(o.EventType.Value,i);
      for(const k in o)if(!(o===d.body&&k==='Modifiers'&&d.kind==='ability'))walk(o[k])}};
    walk(d.body);
  });
  for(const x of out)if(!x.unread){if(reacts.length)x.reacts=reacts.filter(([,m])=>x.marks.some(f=>m.has(f))).map(r=>r[0]);if(by.size)x.callers=[...by.get(x.no)||[]]}
  return out;
}

/* ----- the piece ----- */
function codeNames(){
  const c=S.constants;if(!c)return null;
  const {groups,single}=namesIn(c),reports=reportsIn(c),lists=[...groups.map(g=>g.list),single,...reports.map(r=>r.list||[])],uses=usesOf(new Set(lists.flat().filter(x=>x.h!==undefined).map(x=>x.h)));
  /* a name can also be a column of tables (SkillComboValueDelta: of the skills), or itself an ability */
  const columns=n=>[...new Set(Object.values(S.tables).flatMap(l=>l.filter(r=>isObj(r)&&Object.hasOwn(r,n)&&!versionOf(r.__file||'')).map(r=>r.__file)))].map(f=>stem(f||'')).sort();
  for(const l of lists)for(const x of l)if(x.h!==undefined){
    Object.assign(x,uses(x.h));delete x.h;
    const stages=conditions(x.name),table=l===single?columns(x.name):[],def=S.index.all.findIndex(d=>d.name===x.name&&!versionOf(d.file));
    if(stages)x.stages=stages;if(table.length)x.columns=table;if(def>=0)x.def=def;
  }
  return {noNames:lacking('JsonEnumDefineConfig'),noStages:lacking('StageConfig'),noVersions:lacking('MultiplePathAvatarConfig'),noDefs:S.index.all.length?undefined:true,groups,single,reports,calls:callsIn(c)};
}

export {codeNames};
