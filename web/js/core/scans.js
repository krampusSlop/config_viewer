import {isObj, val, evaluate} from './decode.js';
import {S} from './state.js';
import {uniqueBy} from './entities.js';

/* the Battle Event ID of a CreateBattleEvent task, or null where it needs an input. Some are written as a formula that holds only the number (96101) */
const createdEventId=o=>/CreateBattleEvent$/.test(o.$type||'')&&isObj(o.EventID)?Number(o.EventID.IsDynamic?evaluate(o.EventID,new Map()):val(o.EventID.FixedValue))||null:null;
/* the character that an AttachAvatarChange task turns a character into (a fixed NewAvatarID), or null */
const newCharacterId=o=>/AttachAvatarChange$/.test(o.$type||'')&&isObj(o.NewAvatarID)&&!o.NewAvatarID.IsDynamic?Number(val(o.NewAvatarID.FixedValue))||null:null;
/* the IDs idOf finds in a monster's abilities: its config's listed abilities and the modifiers they add (not other modes'
   versions in the same ability file); each with the ability chain that leads to it */
function idsOf(en,cache,idOf){
  let c=S.idx.get(cache);if(!c){c=new Map();S.idx.set(cache,c)}
  if(c.has(en.key))return c.get(en.key);
  const found=scanAbilities(en,o=>{const id=idOf(o);return id?{id}:null}),by=new Map();
  for(const x of found){if(!by.has(x.id))by.set(x.id,[]);const k=x.chain.join(' → ');if(!by.get(x.id).includes(k))by.get(x.id).push(k)}
  const list=[...by].sort((a,b)=>a[0]-b[0]).map(([id,chains])=>({id,chains}));
  c.set(en.key,list);return list;
}
/* Battle Events a monster creates, and characters it turns the player's characters into */
const monsterEventInfo=en=>idsOf(en,'monsterEvents',createdEventId),monsterCharacters=en=>idsOf(en,'monsterCharacters',newCharacterId);
const monsterEvents=en=>monsterEventInfo(en).map(x=>x.id);
/* every ID that idOf finds in a definition */
function idsIn(body,idOf){
  const out=new Set(),walk=o=>{if(Array.isArray(o))return o.forEach(walk);if(!isObj(o))return;const v=idOf(o);if(v)out.add(v);for(const k in o)walk(o[k])};
  walk(body);return out;
}
/* the other way round: definitions with that fixed ID, and monsters through their abilities */
function sourcesOf(id,cache,idOf,infoOf){
  let c=S.idx.get(cache);
  if(!c){
    c={defs:new Map(),monsters:new Map()};
    for(const d of S.index.all)for(const v of idsIn(d.body,idOf)){if(!c.defs.has(v))c.defs.set(v,new Set());c.defs.get(v).add(d)}
    for(const en of S.ents)if(en.group==='Monsters')for(const x of infoOf(en)){if(!c.monsters.has(x.id))c.monsters.set(x.id,[]);c.monsters.get(x.id).push({en,chains:x.chains})}
    S.idx.set(cache,c);
  }
  return {defs:[...(c.defs.get(id)||[])],monsters:c.monsters.get(id)||[]};
}
/* who creates each Battle Event, and who turns a character into each event character */
const eventCreators=id=>sourcesOf(id,'eventCreators',createdEventId,monsterEventInfo),characterGivers=id=>sourcesOf(id,'characterGivers',newCharacterId,monsterCharacters);
const MAXHP_PROPS=/^(HPAddedRatio|HPDelta|BaseHP|MaxHP)$/;
/* walks a monster's own listed abilities and the modifiers they add; test(o) returns a found item or nothing */
/* Who a target alias means, from the monster's side: 'self', 'other' or 'unknown'. "state" is the same for the
   definition being walked: the monster's own abilities run on it ('self'); a modifier is wherever it was put.
   - Caster, "…_Self", the monster's own name in a "A + B" list, or an all-enemies team alias: the monster
   - ModifierOwnerEntity, or no target (the default): whoever holds the modifier (the current state)
   - attack targets, the player team and summons (AbilityTarget…, LightTeam, Avatar…, …SummonedMinions): not it
   - ParamEntity: whoever the surrounding Retarget points at, or a newly created entity in a "character created"
     listener (not the monster); "param" carries that from the walk
   - anything else (other entities' names, ParamEntity without context): unknown */
function targetOf(t,state,base,param){
  const a=isObj(t)?String(t.Alias||''):'';if(!a)return state;
  if(/^ParamEntity(List)?$/.test(a)&&param)return param;
  const parts=a.split(/\s*\+\s*/);
  if(parts.some(p=>p==='Caster'||/(^|_)Self$/.test(p)||base&&p===base||/DarkTeam|TeamDark/.test(p)))return 'self';
  if(parts.includes('ModifierOwnerEntity'))return state;
  if(parts.every(p=>/AbilityTarget|LightTeam|TeamLight|Avatar|Player|Summon|Minion/i.test(p)))return 'other';
  return 'unknown';
}
const configBase=en=>en.config?en.config.replace(/_Config(_.*)?$/,''):'';
/* What a check on the monster's own ID says: true, false, or undefined where it cannot be told. Versions of a monster share
   abilities, and some parts are for one of them only: Monster_W5_Vtuber_00_PassiveSkillInitiate links the HP and creates
   Battle Event 20040 unless the caster is template 5014011, Live Stream Assistant (user, 2026-12-14). Only checks on the
   monster itself count (self: whether an alias is it), not those on other targets or a whole team. An entry is a template
   with all its variants, so a check for one of these stays open */
function ownIdCheck(p,en,self){
  if(!isObj(p))return undefined;
  const type=String(p.$type||'').split('.').pop(),result=x=>x===undefined?undefined:p.Inverse?!x:x;
  if(type==='ByAnd'||type==='ByAny'){
    const l=(p.PredicateList||[]).map(x=>ownIdCheck(x,en,self)),decides=type==='ByAny';
    return result(l.includes(decides)?decides:l.includes(undefined)?undefined:!decides);
  }
  if(type==='ByNot'){const x=ownIdCheck(p.Predicate,en,self);return result(x===undefined?undefined:!x)}
  const template=type==='ByCompareMonsterTemplateID',id=template?p.TargetMonsterTemplateID:type==='ByCompareMonsterID'?p.TargetMonsterID:null;
  if(!isObj(id)||id.IsDynamic||!self(String((p.TargetType||{}).Alias||'')))return undefined;
  const n=Number(val(id.FixedValue));
  if(template)return result(n===en.id);
  return n===en.id||Math.floor(n/100)===en.id||(en.variants||[]).some(r=>r.MonsterID===n)?undefined:result(false);
}
/* walks a monster's own listed abilities and the modifiers they add; test(o, state, base) returns a found item or
   nothing. state says whether the definition being walked sits on the monster (see targetOf).
   An entity can only use abilities it has: those its config lists and those a task gives it or the stage (givenAbility). A task
   that starts another one (TriggerAbility, TurnInsertAbility) is not followed: shared definitions also name abilities of other
   enemies and versions (the "Moon Rage" controller starts the skill of whichever wolf is there) */
/* the ability that a task adds to whoever runs it (OwnerEntityAddAbility: Yabuli's Corrosion gives the character the one that turns it
   into Frenzied Beast's Seed Germ) or to the stage (AddStageAbilityByName), or null */
const givenAbility=o=>{if(!/Add\w*Ability/.test(o.$type||''))return null;const v=o.AbilityName??o.StageAbilityName,name=isObj(v)?v.Value:v;return typeof name==='string'?{name,stage:v!==o.AbilityName}:null};
function scanAbilities(en,test){
  const cfg=en.config&&S.configs.get(en.config),out=[],seen=new Set();
  const start=cfg?[...(cfg.d.SkillAbilityList||[]).flatMap(x=>x.AbilityList||[]),...(cfg.d.AbilityList||[]).map(x=>typeof x==='string'?x:x&&x.Name)].filter(Boolean):[];
  const base=configBase(en);
  const visit=(name,chain,state)=>{
    const key=name+'|'+state;if(seen.has(key))return;seen.add(key);
    for(const d of S.defs.get(name)||[]){
      /* param: who ParamEntity is here (set by a Retarget or a "character created" listener), else undefined */
      const walk=(o,param)=>{
        if(Array.isArray(o))return o.forEach(x=>walk(x,param));
        if(!isObj(o))return;
        if(/Retarget$/.test(o.$type||''))param=targetOf(o.TargetType,state,base,param);
        else if(/CharacterCreate|EntityCreate/.test(String(o.Event||'')))param='other';
        const hit=test(o,state,base,param);if(hit)out.push(Object.assign(hit,{chain:[...chain,name]}));
        if(/AddModifier$/.test(o.$type||'')&&isObj(o.ModifierName)&&typeof o.ModifierName.Value==='string'){
          /* character-side modifiers (MAvatar_…, Avatar_…, e.g. Elegy Siren's "sheep" transformation) never sit on the monster */
          const next=/^M?Avatar_/.test(o.ModifierName.Value)?'other':targetOf(o.TargetType,state,base,param);
          /* once it is unclear who holds a modifier, it stays unclear down the chain */
          visit(o.ModifierName.Value,[...chain,name],state==='unknown'&&next==='self'&&!/^Caster$/.test(String((o.TargetType||{}).Alias||''))?'unknown':next);
        }
        const given=givenAbility(o);if(given)visit(given.name,[...chain,name],given.stage?'other':state);
        /* a check on the monster's own ID: only the side that is for this monster */
        const holds=o.Predicate&&(o.SuccessTaskList||o.FailedTaskList)?ownIdCheck(o.Predicate,en,a=>a==='Caster'||a==='ModifierOwnerEntity'&&state==='self'||/_Self$/.test(a)||!!base&&a===base):undefined;
        const skip=holds===undefined?null:holds?'FailedTaskList':'SuccessTaskList';
        /* an ability's own Modifiers map holds definitions, not tasks: they are walked when something adds them */
        for(const k in o)if(k!==skip&&!(k==='Modifiers'&&o===d.body&&d.kind==='ability'))walk(o[k],param);
      };
      walk(d.body);
    }
  };
  for(const n of new Set(start))visit(n,[],'self');
  return out;
}
/* the monster is the main target of a DefineHPSharedGroup (linked HP): the main target is itself (Caster,
   ModifierOwnerEntity, "…_Self") or an alias that is part of its config name */
function sharedHP(en){
  let c=S.idx.get('sharedHP');if(!c){c=new Map();S.idx.set('sharedHP',c)}
  if(c.has(en.key))return c.get(en.key);
  const self=a=>a==='Caster'||a==='ModifierOwnerEntity'||/_Self$/.test(a)||!!(en.config&&en.config.includes(a));
  const list=scanAbilities(en,o=>/DefineHPSharedGroup$/.test(o.$type||'')&&isObj(o.MainTarget)&&self(String(o.MainTarget.Alias||''))?{}:null);
  c.set(en.key,list);return list;
}
/* Divine Skull of Indulgence's own Voracity Corrosion: where its abilities put MCommon_Gluttony_Unique on it, and the values it
   gives it (core/corrosion.js) */
const OWN_CORROSION='MCommon_Gluttony_Unique';
function ownCorrosion(en){
  let c=S.idx.get('ownCorrosion');if(!c){c=new Map();S.idx.set('ownCorrosion',c)}
  if(c.has(en.key))return c.get(en.key);
  const list=scanAbilities(en,(o,state,base,param)=>/AddModifier$/.test(o.$type||'')&&isObj(o.ModifierName)&&o.ModifierName.Value===OWN_CORROSION&&targetOf(o.TargetType,state,base,param)==='self'?{modifier:OWN_CORROSION,values:o.DynamicValues||{}}:null);
  c.set(en.key,list);return list;
}
/* the corrosion modifiers that stop taking extra HP and adding Dirty HP once enough of the HP is dirty (user, 2026-12-16): where they do
   it (LoseHP in OnHPChange) asks for MDF_LockActive, which is 0 from then on. So far Divine Skull's own; levels 1 to 4 ask for
   MDF_FirstTriggered, which stays 1 */
function corrosionStops(){
  let c=S.idx.get('corrosionStops');if(c)return c;
  const some=(o,test)=>Array.isArray(o)?o.some(x=>some(x,test)):isObj(o)&&(test(o)||Object.values(o).some(x=>some(x,test)));
  const locked=o=>/ByCompareDynamicValue$/.test(o.$type||'')&&isObj(o.DynamicKey)&&o.DynamicKey.Value==='MDF_LockActive',loses=o=>/LoseHP$/.test(o.$type||'');
  c=S.index.all.filter(d=>/^MCommon_Gluttony_/.test(d.name)&&(d.body._CallbackList||[]).some(e=>e.Event==='OnHPChange'&&some(e,o=>some(o.Predicate,locked)&&some(o.SuccessTaskList,loses)))).map(d=>d.name);
  S.idx.set('corrosionStops',c);return c;
}
function hpChanges(en){
  let c=S.idx.get('hpChanges');if(!c){c=new Map();S.idx.set('hpChanges',c)}
  if(c.has(en.key))return c.get(en.key);
  /* only tasks that write a property (not listeners such as OnAbilityPropertyChange, which have no $type, and not
     comparisons), and only when they land on the monster: RallyHP enemies change their targets' HP, not their own */
  const out=scanAbilities(en,(o,state,base,param)=>{
    if(typeof o.Property!=='string'||!MAXHP_PROPS.test(o.Property)||!/(Stack|Reinit|Modify)Property$/.test(o.$type||''))return null;
    const who=targetOf(o.TargetType,state,base,param);return who==='other'?null:{prop:o.Property,unsure:who==='unknown'};
  /* not what the pages show already, with its numbers: Divine Skull's corrosion in phase 2 (user, 2026-12-14). Phase 3 starts
     without it (Monster_W5_Gluttony_00_WaveTransition removes it, which puts the HP back) */
  }).filter(x=>!x.chain.includes(OWN_CORROSION));
  /* the name nearest the write wins; "_P3_" or a one-digit "Phase2" (as in "Phase2HP") is a monster phase */
  const tag=n=>{const m=n.match(/(?:^|_)P(\d)(?:_|$)|Phase(\d)(?!\d)/);return m?+(m[1]||m[2]):null};
  const list=uniqueBy(out,x=>x.prop+'|'+x.chain.join('>')).map(x=>Object.assign(x,{phase:[...x.chain].reverse().map(tag).find(v=>v!==null)??null}));
  c.set(en.key,list);return list;
}

export {createdEventId, newCharacterId, idsIn, monsterEventInfo, monsterEvents, monsterCharacters, eventCreators, characterGivers, MAXHP_PROPS, targetOf, configBase, scanAbilities, sharedHP, ownCorrosion, corrosionStops, hpChanges};
