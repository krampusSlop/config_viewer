/* Who creates each battle event (user, 2026-12-31: "add stages to "Created by" in Battle Event Viewer"; 2027-01-01: "can we fully automate this, including
   for any updates in the future"), beside the tasks that write its ID as a number, which core/scans.js finds. Collected by the build as the piece
   "creators"; shown on the Overview of battle events (ui/creators.js), and the steps in which they join use it too (core/autoplay.js). Everything goes by
   what the files hold: no ID of a battle event, a stage or a character is written here.
     setting    a stage names it itself: _CreateBattleEvent
     script     a stage runs a script with a task that creates it: SubLevelGraphs, files of Config/Level/SubLevelGraph
     task       an ability, modifier or template has such a task, with the ID as a number or as a formula for which a table has the numbers; with whose it is
     offField   the task has no ID (CreateBattleEventFromGridFightBackend). It stands only in the Off-Field abilities of Currency Wars characters, and
                the rows of GridFightRoleStar have both: the ability (BackAbilityName) and the battle event (BEID). 481 of 481 rows in 4.8, one battle
                event for each ability; that the ID comes from there is concluded, as no file says it
   Kinds of tasks (CREATES in core/scans.js) that an update brings are not guessed at: tools/update_data.mjs lists them */
import {S} from './state.js';
import {rows, text} from './text.js';
import {isObj, stem, val, evaluate, stableHash} from './decode.js';
import {CREATES, ALIKE, idsIn, createdEventId, eventCreators, scanAbilities, variantsWith} from './scans.js';
import {typeOf} from './ai.js';
import {FARM, farmData} from './farm.js';
import {fightSteps} from './autoplay.js';
import {hasVersions} from './cw.js';

/* every task of the abilities that creates a battle event, with the callback it stands in: of an ability its list (OnAdd, OnStart), of a modifier the event. A modifier
   that is part of an ability is a definition of its own */
function creatingTasks(){
  let out=S.idx.get('creatingTasks');if(out)return out;S.idx.set('creatingTasks',out=[]);
  S.index.all.forEach((d,at)=>{
    const walk=(o,cb)=>{
      if(Array.isArray(o)){for(const x of o)walk(x,cb);return}if(!isObj(o))return;
      if(o.$type){const kind=typeOf(o);if(Object.hasOwn(CREATES,kind))out.push({d,at,cb,kind,id:o.EventID,o})}
      const on=typeof o.Event==='string'&&'CallbackConfig' in o?o.Event:cb;for(const k in o)walk(o[k],on);
    };
    for(const k in d.body)if(k!=='Modifiers')walk(d.body[k],d.kind==='ability'||/^On[A-Z]/.test(k)?k:undefined);
  });
  return out;
}
/* the battle events that a stage names itself; it can be several (30301011) */
const settingOf=s=>[...new Set((s.StageConfigData||[]).map(x=>Object.values(x)).filter(x=>x.includes('_CreateBattleEvent')).flatMap(x=>String(x.find(y=>y!=='_CreateBattleEvent')).split(/[^0-9]+/).filter(Boolean)))].map(Number);
/* the scripts that a stage runs, by path. The fields that have them are scrambled, with other names in 8 of the 19 updates from 2.7 to 4.8, so they go by what they hold */
const scriptsOf=s=>[...new Set((s.SubLevelGraphs||[]).flatMap(x=>isObj(x)?Object.values(x):[x]).filter(x=>typeof x==='string'&&/\.json$/i.test(x)))];
const scriptAt=p=>S.graphs.get(p)||S.graphs.get(stem(p));
/* the battle events that a script creates */
function eventsOfScript(p){
  const c=S.idx.get('scriptEvents')||new Map();S.idx.set('scriptEvents',c);
  if(!c.has(p)){const d=scriptAt(p);c.set(p,d?[...idsIn(d,createdEventId)]:[])}
  return c.get(p);
}
/* the battle event of each Off-Field ability */
function offFieldEvents(){
  let m=S.idx.get('offFieldEvents');
  if(!m){m=new Map();for(const r of rows('cwRoleStar'))if(r.BackAbilityName&&r.BEID){if(!m.has(r.BackAbilityName))m.set(r.BackAbilityName,new Map());const x=m.get(r.BackAbilityName);if(!x.has(r.BEID))x.set(r.BEID,new Set());x.get(r.BEID).add(r.ID)}S.idx.set('offFieldEvents',m)}
  return m;
}
/* the rows of tables that start an ability, with their parameters: ability -> [[table, ID, level, [numbers], whether it is a stage buff, its name]]. A table can fill its lists up with zeros
   (FateMazeBuff: 20 parameters, never a value past the 5th), so positions that are 0 in every row of a table give nothing: the FateChess abilities read
   their main values from 11 to 14, which the game must set elsewhere */
function startingRows(){
  const out=new Map(),last=new Map(),nums=r=>r.ParamList.map(x=>Number(val(x))),tableOf=r=>stem(r.__file||''),all=Object.values(S.tables).flatMap(l=>l.filter(r=>Array.isArray(r.ParamList)));
  for(const r of all){const t=tableOf(r),p=nums(r);let i=p.length;while(i&&!p[i-1])i--;last.set(t,Math.max(last.get(t)||0,i))}
  for(const r of all){
    const n=r.InBattleBindingKey||r.AbilityName||r.Ability;if(typeof n!=='string'||!n)continue;
    if(!out.has(n))out.set(n,[]);out.get(n).push([tableOf(r),r.ID??r.EventID??r.ItemID??r.InfiniteWaveID,r.Lv,nums(r).slice(0,last.get(tableOf(r))),!!r.InBattleBindingKey,r.BuffName]);
  }
  return out;
}
/* the numbers that a formula gives with the parameters that tables have for the ability: [[ID, [table, row]]]. given: ability -> the rows that start it */
const byTable=(v,ab,given)=>(given.get(ab)||[]).flatMap(([table,row,,params])=>{const y=evaluate(v,new Map(params.map((p,i)=>[stableHash('#ADF_'+(i+1)),{value:p}])));return y?[[y,[table,row]]]:[]});

/* whether a definition starts another one: it adds the modifier, triggers, inserts or adds the ability, or includes the template. Not what only looks for it, changes it or takes
   it away. Kinds of tasks that an update brings are only followed if they are called like these, so that nothing is claimed that is not so */
const STARTS=/^(Include|Trigger)\w*TaskListTemplate$|Add\w*Modifier$|(Add|Trigger|Insert)\w*Ability(ByName)?$|^TurnInsertAction$/,STOPS=/^(By|Remove|Abort)/;
function starts(body,name){
  const is=v=>v===name||isObj(v)&&(v.Value===name||v.Name===name)||Array.isArray(v)&&v.includes(name);
  const walk=o=>{
    if(Array.isArray(o))return o.some(walk);if(!isObj(o))return false;const kind=o.$type?typeOf(o):'';
    return STARTS.test(kind)&&!STOPS.test(kind)&&Object.values(o).some(is)||Object.keys(o).some(k=>k!=='Modifiers'&&walk(o[k]));
  };
  return is(body.SubModifierList)||walk(body);
}
/* whose a definition is, as far as the files say: from it back over what starts it, until an entry's config or table names the ability (named: name -> Map of number -> version,
   tools/build-data.mjs), a stage does, a row of a table, the file that every fight begins with (common), or else a config of something that has no page here (inConfig). Every way
   back is followed to its first owner. A file alone says nothing: some hold abilities that nobody uses.
   {who: Map of number -> [[version, way]], every: whether it is common, stages: [row], rows: Map of table -> Map of ID -> [whether it is a stage buff, its name], configs: Set of names}.
   way: from the ability that is named to the definition */
function ownersOf(d,{named,given,inStage,common,inConfig}){
  const who=new Map(),stages=new Map(),tables=new Map(),configs=new Set(),seen=new Set([d]);let every=false;
  for(let level=[[d,[d.name]]],next;level.length;level=next){
    next=[];
    for(const [x,way] of level){
      const ability=x.kind==='ability',own=named.get(x.name),all=ability&&common.has(x.name),at=ability&&inStage.get(x.name),by=ability&&!own&&given.get(x.name),cfg=!own&&!all&&!at&&!by&&inConfig.get(x.name);
      for(const [i,version] of own||[]){if(!who.has(i))who.set(i,[]);who.get(i).push([version,way])}
      if(all)every=true;for(const s of at||[])stages.set(s.StageID,s);for(const n of cfg||[])configs.add(n);
      for(const [table,id,,,buff,name] of by||[]){if(!tables.has(table))tables.set(table,new Map());tables.get(table).set(id,[buff,name])}
      if(own||all||at||by||cfg)continue;
      const go=y=>{if(!seen.has(y)){seen.add(y);next.push([y,[y.name,...way]])}};
      /* part of an ability: that one */
      const parent=!ability&&x.parent&&(S.defs.get(x.parent)||[]).filter(y=>y.kind==='ability'),whole=parent&&(parent.find(y=>y.file===x.file)||parent[0]);
      if(whole){go(whole);continue}
      /* several files can have one of this name; a definition means the one of its own file */
      const same=S.defs.get(x.name)||[];
      for(const y of (S.back.get(x.name)||new Map()).values())if(y.kind!=='pool'&&!same.some(z=>z!==x&&z.file===y.file&&x.file!==y.file)&&starts(y.body,x.name))go(y);
    }
  }
  return {who,every,stages:[...stages.values()],rows:tables,configs};
}
/* the stage buffs that a row of the endgame's tables names: of a stage, or to pick from */
const buffsOf=r=>Object.entries(r||{}).flatMap(([k,v])=>/^(MazeBuffID|\w*BuffList\d*)$/.test(k)?v:[]);
/* whether the enemy has the ability, but a check on its own ID keeps it from running the task (core/scans.js ownIdCheck) */
const isKept=(en,task)=>{const runs=all=>scanAbilities(en,o=>o===task?{}:null,all).length>0;return runs(true)&&!runs(false)};
/* the variants of an enemy that have an ability that one of these ways begins with, by ID; null: all */
function variantsOf(en,ways){
  const l=ways.map(w=>variantsWith(en,w.split(' → ')[0])),ids=[...new Set(l.flat())];
  return l.includes(null)||en.variants.every(r=>ids.includes(r.MonsterID))?null:ids.sort((a,b)=>a-b);
}
/* where stages are: {n: how many, ends: those of the endgame, farm: [{path, name}] the pages of those that are farmed, rest: [{type, n, names}] the others by StageType, with the
   names of their fights} */
function placesOf(list){
  let farm=S.idx.get('farmedStages');
  if(!farm){S.idx.set('farmedStages',farm=new Map());for(const {key} of FARM)for(const s of (farmData(key)||{stages:[]}).stages)for(const l of s.levels)for(const id of l.stages)if(!farm.has(id))farm.set(id,{path:key+'/'+s.id,name:s.name})}
  const x={n:list.length},rest=new Map();
  for(const s of list){
    const f=farm.get(s.StageID);if(f){x.farm=x.farm||[];if(!x.farm.some(y=>y.path===f.path))x.farm.push(f);continue}
    if(s.StageType==='Challenge'){(x.ends=x.ends||[]).push(s.StageID);continue}
    const t=s.StageType||'';if(!rest.has(t))rest.set(t,{type:t,n:0,names:[]});const r=rest.get(t),h=s.StageName&&text(s.StageName)?String(s.StageName.Hash):null;
    r.n++;if(h&&!r.names.some(n=>n.Hash===h))r.names.push({Hash:h});
  }
  if(rest.size)x.rest=[...rest.values()].sort((a,b)=>b.n-a.n);return x;
}
/* whose each of creatingTasks() is, for a battle event that it creates: (ID, task) -> {who: [[number of the entry, version or null (of an enemy the IDs of the variants, where not all have it), way]] (negative: of Simulated and Divergent
   Universe, -1 is its first), every: [how many stages begin with the file, of how many, its name], stages: placesOf, rows: [[table, whether they are stage buffs, [[ID, name,
   whether a rotation of the endgame has it]]]], configs: [name]}, only what there is */
function creatorOwners(given,named){
  const no=new Map(S.ents.map((e,i)=>[e,i])),inStage=new Map(),inConfig=new Map(),{steps}=fightSteps()||{},common=new Set(((steps&&steps.list.find(s=>s.k==='abilities'))||{}).names),made=new Map();
  for(const s of rows('stage'))for(const a of s.StageAbilityConfig||[]){if(!inStage.has(a))inStage.set(a,[]);inStage.get(a).push(s)}
  for(const [n,{d}] of S.configs)for(const a of [...(d.SkillAbilityList||[]).flatMap(x=>x.AbilityList||[]),...(d.SkillList||[]).flatMap(x=>[x.EntryAbility,x.PrepareAbility]),...(d.AbilityList||[]).map(x=>typeof x==='string'?x:x&&x.Name)])if(a){if(!inConfig.has(a))inConfig.set(a,new Set());inConfig.get(a).add(n)}
  const rotating=new Set(['chMaze','chGroupExtra','peakBoss'].flatMap(k=>rows(k)).flatMap(buffsOf));
  /* the enemies that core/scans.js finds, and those it does not see: it does not follow an ability that another one starts. A name that is only a number is a placeholder */
  eventCreators(0);const enemies=S.idx.get('eventCreators').monsters,last=c=>c.split(' → ').pop(),called=n=>isObj(n)&&/\D/.test(text(n)||'')?{Hash:n.Hash}:null;
  return (id,{d,o})=>{
    if(!made.has(o))made.set(o,new Map());const c=made.get(o);if(c.has(id))return c.get(id);
    const x=ownersOf(d,{named,given,inStage,common,inConfig}),who=new Map(),r={};c.set(id,r);
    for(const m of enemies.get(id)||[]){const l=m.chains.filter(c=>last(c)===d.name);if(l.length)who.set(no.get(m.en),[variantsOf(m.en,l),l.join('; ')])}
    for(const [i,l] of x.who)if(!who.has(i)){
      const en=S.ents[i]||{},enemy=en.group==='Monsters',ways=l.map(([,way])=>way.join(' → '));
      if(!enemy||!isKept(en,o))who.set(i,[enemy?variantsOf(en,ways):l[0][0]??null,ways[0]]);
    }
    if(who.size)r.who=[...who].sort((a,b)=>(a[0]<0)-(b[0]<0)||Math.abs(a[0])-Math.abs(b[0])).map(([i,x])=>[i,...x]);
    if(x.every)r.every=[steps.stages,steps.of,stem(steps.path)];if(x.stages.length)r.stages=placesOf(x.stages);if(x.configs.size)r.configs=[...x.configs];
    if(x.rows.size)r.rows=[...x.rows].map(([t,l])=>[t,[...l.values()].some(y=>y[0])?1:0,[...l].map(([i,[,n]])=>rotating.has(i)?[i,called(n),1]:called(n)?[i,called(n)]:[i])]);
    return r;
  };
}
/* nobody's ability works before its owner is there. Each owner's: 'team' or 'enemies', the step of a fight (core/autoplay.js) that brings them, or the ID of a battle event; none
   where it is not only theirs */
function ownerSides(x){
  if(x.every||x.stages||x.rows||x.configs)return [];
  const l=(x.who||[]).map(([i,version])=>{const e=S.ents[i]||{};return e.group==='Monsters'?'enemies':e.group==='Battle Events'?e.id:['Characters','Servants'].includes(e.group)||hasVersions(e)&&version!=='Back'?'team':null});
  return l.includes(null)?[]:[...new Set(l)];
}
/* battle event -> what creates it, each with the way:
     task            at: the number of the definition that has the task; v: the formula of an ID that is none of a plain number, of: [[table, row]] whose parameters give it;
                     and whose it is (creatorOwners)
     offField        at, roles: [ID]
     setting, script name: of the script, stages: placesOf
   Without ownersFor, whose they are is left out (tools/update_data.mjs) */
function creatorsIndex(given,ownersFor){
  const out={},put=(id,x)=>{(out[id]=out[id]||[]).push(x)},direct=new Map(),done=new Set();
  const name=(id,by,s,n)=>{const k=id+'|'+by+'|'+(n||'');if(!direct.has(k))direct.set(k,{id,by,name:n,list:new Map()});direct.get(k).list.set(s.StageID,s)};
  for(const s of rows('stage')){for(const id of settingOf(s))name(id,'setting',s);for(const p of scriptsOf(s))for(const id of eventsOfScript(p))name(id,'script',s,stem(p))}
  for(const task of creatingTasks()){
    const {d,at,kind,id:v}=task,ab=d.kind==='ability'?d.name:d.parent;
    if(CREATES[kind]==='none'){for(const [id,roles] of offFieldEvents().get(ab)||[])if(!done.has(id+'|'+at)){done.add(id+'|'+at);put(id,{by:'offField',at,roles:[...roles]})}continue}
    const plain=isObj(v)&&!v.IsDynamic,fixed=createdEventId({$type:'.'+kind,EventID:v}),ids=new Map(fixed?[[fixed,[]]]:[]);
    if(!fixed&&!plain)for(const [id,of] of byTable(v,ab,given)){if(!ids.has(id))ids.set(id,[]);ids.get(id).push(of)}
    for(const [id,of] of ids){const k=id+'|'+at+'|'+(plain?'':JSON.stringify(v));if(!done.has(k)){done.add(k);put(id,{by:'task',at,v:plain?undefined:v,of:of.length?of:undefined,...(ownersFor?ownersFor(id,task):{})})}}
  }
  for(const {id,by,name,list} of direct.values())put(id,{by,name,stages:placesOf([...list.values()])});
  return out;
}

/* for tools/update_data.mjs: the scripts that stages run and that are not here; and the kinds of tasks that by their name create battle events, and that
   CREATES does not have -> where they are */
const missingScripts=()=>[...new Set(rows('stage').flatMap(scriptsOf))].filter(p=>!scriptAt(p));
const isNewMaker=k=>/CreateBattleEvent/.test(k)&&!Object.hasOwn(CREATES,k)&&!ALIKE.includes(k);
function newMakers(){
  const out=new Map(),walk=(o,where)=>{
    if(Array.isArray(o)){for(const x of o)walk(x,where);return}if(!isObj(o))return;
    if(o.$type&&isNewMaker(typeOf(o))){const k=typeOf(o);if(!out.has(k))out.set(k,new Set());out.get(k).add(where)}
    for(const k in o)walk(o[k],where);
  };
  for(const d of S.index.all)walk(d.body,d.name);for(const [p,d] of S.graphs)walk(d,stem(p));
  return new Map([...out].map(([k,s])=>[k,[...s]]));
}

export {startingRows, missingScripts, isNewMaker, newMakers, creatingTasks, settingOf, scriptsOf, scriptAt, eventsOfScript, offFieldEvents, byTable, buffsOf, creatorOwners, ownerSides, creatorsIndex};
