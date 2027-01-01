import {isObj, val, evaluate} from './decode.js';
import {S} from './state.js';
import {uniqueBy} from './entities.js';

/* the kinds of tasks that create a battle event, and how they name it: by its ID, or not at all (core/creators.js). ALIKE: others called CreateBattleEvent…, which
   create none: one shows something for a battle event that is there, one is the step of a fight's start at which the stage's own joins. tools/update_data.mjs lists
   kinds called so that are neither; from 2.6 to 4.8 only 3.7 brought some, with Currency Wars */
const CREATES={CreateBattleEvent:'id',CreateBattleEventServant:'id',CreateBattleEventFromGridFightBackend:'none'},ALIKE=['CreateBattleEventQTEUI','CreateBattleEventEntityFromStage'];
/* the Battle Event ID of such a task, or null where it needs an input or has none. Some are written as a formula that holds only the number (96101) */
const createdEventId=o=>/CreateBattleEvent(Servant)?$/.test(o.$type||'')&&isObj(o.EventID)?Number(o.EventID.IsDynamic?evaluate(o.EventID,new Map()):val(o.EventID.FixedValue))||null:null;
/* the character that an AttachAvatarChange task turns a character into (a fixed NewAvatarID), or null */
const newCharacterId=o=>/AttachAvatarChange$/.test(o.$type||'')&&isObj(o.NewAvatarID)&&!o.NewAvatarID.IsDynamic?Number(val(o.NewAvatarID.FixedValue))||null:null;
/* what a search of an enemy's abilities finds (scanAbilities), worked out once for each enemy and kept. In the browser the build's results are there already (core/remote.js) */
function kept(cache,en,search){
  let c=S.idx.get(cache);if(!c){c=new Map();S.idx.set(cache,c)}
  if(!c.has(en.key))c.set(en.key,search());
  return c.get(en.key);
}
/* of it what the variant has that is shown (en.row) */
const ofVariant=(en,list)=>list.filter(x=>!x.variants||x.variants.includes((en.row||{}).MonsterID));
/* the IDs idOf finds in a monster's abilities: the abilities that its config and its rows list and the modifiers they add (not other modes'
   versions in the same ability file); each with the ability chain that leads to it, and with its variants where not all have it */
function idsOf(en,idOf){
  const by=new Map();
  for(const x of scanAbilities(en,o=>{const id=idOf(o);return id?{id}:null})){if(!by.has(x.id))by.set(x.id,[]);by.get(x.id).push(x)}
  const only=l=>{const ids=[...new Set(l.flatMap(x=>x.variants||[]))];return l.every(x=>x.variants)&&!(en.variants||[]).every(r=>ids.includes(r.MonsterID))?{variants:ids}:{}};
  return [...by].sort((a,b)=>a[0]-b[0]).map(([id,l])=>({id,chains:[...new Set(l.map(x=>x.chain.join(' → ')))],...only(l)}));
}
/* Battle Events a monster creates, and characters it turns the player's characters into */
const eventsOf=en=>kept('monsterEvents',en,()=>idsOf(en,createdEventId)),charactersOf=en=>kept('monsterCharacters',en,()=>idsOf(en,newCharacterId));
const monsterEventInfo=en=>ofVariant(en,eventsOf(en)),monsterCharacters=en=>ofVariant(en,charactersOf(en));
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
const eventCreators=id=>sourcesOf(id,'eventCreators',createdEventId,eventsOf),characterGivers=id=>sourcesOf(id,'characterGivers',newCharacterId,charactersOf);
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
   An entity can only use abilities it has: those its config and its rows list and those a task gives it or the stage (givenAbility). A task
   that starts another one (TriggerAbility, TurnInsertAbility) is not followed: shared definitions also name abilities of other
   enemies and versions (the "Moon Rage" controller starts the skill of whichever wolf is there) */
/* the ability that a task adds to whoever runs it (OwnerEntityAddAbility: Yabuli's Corrosion gives the character the one that turns it
   into Frenzied Beast's Seed Germ) or to the stage (AddStageAbilityByName), or null */
const givenAbility=o=>{if(!/Add\w*Ability/.test(o.$type||''))return null;const v=o.AbilityName??o.StageAbilityName,name=isObj(v)?v.Value:v;return typeof name==='string'?{name,stage:v!==o.AbilityName}:null};
/* the abilities that an enemy has from the start. all: every variant, as its config lists them or each row of MonsterConfig names them (AbilityNameList); some: those that only
   the rows of some variants name, [[names, [MonsterID]]]. Asat Pramad creates Battle Event 20048 in the story only, with one that only the row of 801503001 names */
function ownAbilities(en){
  const cfg=en.config&&S.configs.get(en.config),rows=[...new Map([en.row||{},...(en.variants||[])].map(r=>[r.MonsterID,r.AbilityNameList||[]]))],some=new Map();
  const all=new Set([...(cfg?[...(cfg.d.SkillAbilityList||[]).flatMap(x=>x.AbilityList||[]),...(cfg.d.AbilityList||[]).map(x=>typeof x==='string'?x:x&&x.Name)]:[]),...rows[0][1].filter(n=>rows.every(([,l])=>l.includes(n)))].filter(Boolean));
  for(const [id,l] of rows){const own=[...new Set(l)].filter(n=>n&&!all.has(n)),k=own.join();if(!own.length)continue;if(!some.has(k))some.set(k,[own,[]]);some.get(k)[1].push(id)}
  return {all:[...all],some:[...some.values()],variants:rows.length};
}
/* the variants that have such an ability, by ID; null: all of them */
function variantsWith(en,name){
  const {all,some}=ownAbilities(en),l=some.filter(([names])=>names.includes(name)).flatMap(([,ids])=>ids);
  return all.includes(name)||!l.length?null:l;
}
function scanAbilities(en,test,anyVersion){
  const {all,some,variants}=ownAbilities(en),out=[],base=configBase(en),marked=new Map();let seen=new Set(),only=null;
  /* a find, with the variants that have it where not all do. Several lists of names can lead to the same one */
  const found=(hit,o,state)=>{
    if(!only){out.push(hit);return}
    if(!marked.has(o))marked.set(o,new Map());const m=marked.get(o),k=state+'|'+hit.chain.join('>');
    if(m.has(k))m.get(k).variants.push(...only);else{m.set(k,hit);hit.variants=[...only];out.push(hit)}
  };
  const visit=(name,chain,state)=>{
    const key=name+'|'+state;if(seen.has(key))return;seen.add(key);
    for(const d of S.defs.get(name)||[]){
      /* param: who ParamEntity is here (set by a Retarget or a "character created" listener), else undefined */
      const walk=(o,param)=>{
        if(Array.isArray(o))return o.forEach(x=>walk(x,param));
        if(!isObj(o))return;
        if(/Retarget$/.test(o.$type||''))param=targetOf(o.TargetType,state,base,param);
        else if(/CharacterCreate|EntityCreate/.test(String(o.Event||'')))param='other';
        const hit=test(o,state,base,param);if(hit)found(Object.assign(hit,{chain:[...chain,name]}),o,state);
        if(/AddModifier$/.test(o.$type||'')&&isObj(o.ModifierName)&&typeof o.ModifierName.Value==='string'){
          /* character-side modifiers (MAvatar_…, Avatar_…, e.g. Elegy Siren's "sheep" transformation) never sit on the monster */
          const next=/^M?Avatar_/.test(o.ModifierName.Value)?'other':targetOf(o.TargetType,state,base,param);
          /* once it is unclear who holds a modifier, it stays unclear down the chain */
          visit(o.ModifierName.Value,[...chain,name],state==='unknown'&&next==='self'&&!/^Caster$/.test(String((o.TargetType||{}).Alias||''))?'unknown':next);
        }
        const given=givenAbility(o);if(given)visit(given.name,[...chain,name],given.stage?'other':state);
        /* a check on the monster's own ID: only the side that is for this monster */
        const holds=!anyVersion&&o.Predicate&&(o.SuccessTaskList||o.FailedTaskList)?ownIdCheck(o.Predicate,en,a=>a==='Caster'||a==='ModifierOwnerEntity'&&state==='self'||/_Self$/.test(a)||!!base&&a===base):undefined;
        const skip=holds===undefined?null:holds?'FailedTaskList':'SuccessTaskList';
        /* an ability's own Modifiers map holds definitions, not tasks: they are walked when something adds them */
        for(const k in o)if(k!==skip&&!(k==='Modifiers'&&o===d.body&&d.kind==='ability'))walk(o[k],param);
      };
      walk(d.body);
    }
  };
  for(const n of all)visit(n,[],'self');
  /* what all have is not looked at again */
  const before=seen;
  for(const [names,ids] of some){seen=new Set(before);only=ids;for(const n of names)visit(n,[],'self')}
  for(const x of out)if(x.variants&&x.variants.length===variants)delete x.variants;
  return out;
}
/* the monster is the main target of a DefineHPSharedGroup (linked HP): the main target is itself (Caster,
   ModifierOwnerEntity, "…_Self") or an alias that is part of its config name */
function sharedHP(en){
  const self=a=>a==='Caster'||a==='ModifierOwnerEntity'||/_Self$/.test(a)||!!(en.config&&en.config.includes(a));
  return ofVariant(en,kept('sharedHP',en,()=>scanAbilities(en,o=>/DefineHPSharedGroup$/.test(o.$type||'')&&isObj(o.MainTarget)&&self(String(o.MainTarget.Alias||''))?{}:null)));
}
/* Divine Skull of Indulgence's own Voracity Corrosion: where its abilities put MCommon_Gluttony_Unique on it, and the values it
   gives it (core/corrosion.js) */
const OWN_CORROSION='MCommon_Gluttony_Unique';
const ownCorrosion=en=>ofVariant(en,kept('ownCorrosion',en,()=>scanAbilities(en,(o,state,base,param)=>/AddModifier$/.test(o.$type||'')&&isObj(o.ModifierName)&&o.ModifierName.Value===OWN_CORROSION&&targetOf(o.TargetType,state,base,param)==='self'?{modifier:OWN_CORROSION,values:o.DynamicValues||{}}:null)));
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
const hpChanges=en=>ofVariant(en,kept('hpChanges',en,()=>findHpChanges(en)));
function findHpChanges(en){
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
  return uniqueBy(out,x=>x.prop+'|'+x.chain.join('>')).map(x=>Object.assign(x,{phase:[...x.chain].reverse().map(tag).find(v=>v!==null)??null}));
}

export {CREATES, ALIKE, createdEventId, newCharacterId, idsIn, monsterEventInfo, monsterEvents, monsterCharacters, eventCreators, characterGivers, MAXHP_PROPS, targetOf, configBase, scanAbilities, variantsWith, sharedHP, ownCorrosion, corrosionStops, hpChanges};
