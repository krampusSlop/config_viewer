/* What the build finds out about enemies' turns beyond their AI files (core/ai.js), from the abilities, effects and task lists of each: what can
   change the order or the targets (changesOf), where the order begins (beginsOf), whom the damage of its skills hits (hitsOf); and what in all this is
   new and not known here (KNOWN). For each enemy one piece for the browser (aiPiece), which would need hundreds of files for it. Not loaded by pages. */
import {isObj, stem, val, stableHash} from './decode.js';
import {S} from './state.js';
import {configBase, targetOf} from './scans.js';
import {namedValues} from './entities.js';
import {not, condOf, whoOf, numOf, keyOf, nameOf, holds, typeOf, newChoices, after, stepsIn, anyway, isSelf, namesOf, positionOf, ONE_MORE, testsIn, setOf, endsOf, condsOf, decisionsOf, partsOf, phasesOf} from './ai.js';

/* ----- what is known here -----
   (user, 2026-12-24: "would it say it can't figure it out or say something wrong if it's a structure it cannot untangle") All of this goes by the kinds of
   blocks the files are made of ($type), by their fields, and by some of the choices in these. What is not in these lists is new, and nothing is guessed
   about it: a condition, target or choice is shown as the file has it, and where a new task, field or choice can change what is said, it is named beside it.
     KNOWN  kinds whose meaning counts, each with the fields it has been seen with (that all conditions, all choices of a target have: SHARED)
     HOLDS  tasks that only carry out the tasks in them
     NAMES  tasks that name an effect, a number or an ability without changing what is said here */
const SHARED={By:['TargetType','Inverse','CompareType'],AI:['InverseResultFlag']};
const KNOWN=new Map(`ByAnd PredicateList
ByAny PredicateList
ByNot Predicate
ByCompareDynamicValue DynamicKey CompareValue ContextScope
ByCompareMonsterPhase CompareValue
ByIsContainModifier ModifierName CasterFilter AddedOrAlive IncludeRecordBeforeDeathrattle
ByContainBehaviorFlag Flag Flags ContainType AddedOrAlive
ByRandomChance Chance
ByCompareBP CompareValue
ByCompareHPRatio CompareValue
ByCompareCharacterNumber CompareNumber Predicate AliveOnly
ByCompareTargetCount Number AliveOnly
ByTargetAliveState AliveStateMask
ByTargetListAny Predicate
ByCompareModifierValue ModifierName ValueType CompareValue
ByCompareMonsterRank CompareValue ResultWhenNotMonster
ByCompareMonsterID TargetMonsterID
ByCompareMonsterTemplateID TargetMonsterTemplateID
ByCompareMonsterUniqueID TargetMonsterUniqueID
ByCompareCharacterID TargetCharacterID
ByCheckCustomValueBool Key
ByCompareTarget
ByTargetListIntersects FirstTargetType SecondTargetType FirstTargetAliveOnly SecondTargetAliveOnly
ByIsTargetUnselectable SourceEntity
ByTargetTeam Team
TargetAlias Alias
TargetSequence Sequence
TargetConcat Targets
TargetFilter Predicate
TargetFilterAliveState Mask
TargetIndex IndexType IndexValue
TargetTake Count
TargetShuffle
TargetSortByFormation HighestFirst
TargetSortByProperty PropertyType HighestFirst AliveOnly
TargetSortByModifierStatusCount BuffStatus HighestFirst
TargetSortByModifierValue ModifierName ValueType HighestFirst
TargetSortMonsterRank HighestFirst
TargetSortByActionOrder HighestFirst FilterNoActionEntity
TargetSortByAITag AITagKey HighestFirst MaxClamp
TargetFetchByTauntAndAggro RandomByAggroWhenFail SourceTarget
TargetFetchUniqueNameEntity UniqueName
TargetMapDynamicEntityParam DynamicKey
TargetMapSkillTarget LogErrorIfEmpty
AIComposeSelector ComposeType SelectorList
AIModifierNameSelector ModifierName ModifierCaster MaxNumber SortConfig RandomWhenEquals
AIBehaviorFlagSelector BehaviorFlag
AIPropertySelector PropertyStrategy Property
AITaskTargetTypeSelector TargetType
AIMonsterIDSelector MonsterIDList
AIMonsterRankSelector PropertyStrategy
AICustomStringTagSelector CustomStringTag
AIComplexSkillAISelector UseSourceInSkillConfig
AIDecisionConfig DecisionName RootTask ScoreEvaluatorType ConsiderAxisList Weight
AIStepperDecisionGroupConfig DecisionGroupName DecisionList ScoreEvaluatorType ConsiderAxisList Weight
CheckPredicateAxis Predicate SuccessScore
CheckSkillUsabilityAxis SkillName InitialCD CD CheckScore
ChoseSequencedSkillAxis CheckScore
UseSkill SkillName
UseSequencedSkill
SelectAISkillTarget SkillName Selector
SequenceConfig TaskList
PredicateTaskList Predicate SuccessTaskList FailedTaskList
RandomConfig OddsList TaskList RandomUnique RandomMaskKey RandomMaskTarget AutoResetRandomMask
SwitchCaseByDynamicValue Switch CaseTaskList DefaultTaskList
DebugLog Level Message
DefineDynamicValue TargetType DynamicKey ContextScope ResetValue
SetDynamicValue TargetType DynamicKey ContextScope Value
SetDynamicValueByAddValue TargetType Key ContextScope AddValue Min Max
SetDynamicValueByCharacterCount DynamicKey ContextScope ReadTargetType AliveOnly Predicate
SetDynamicValueByCopying FromTargetType FromDynamicKey FromModifierName ToTargetType ToDynamicKey TargetContextScope
SetMonsterPhase TargetType SetMode PhaseNum ApplyOverrideConfig
AddModifier TargetType ModifierName ReferenceModifierName AliveOnly DynamicValues DynamicStrings MaxLayer LayerAddWhenStack InheritCaster Chance LifeTime LifeStepImmediately StackingFlag Count AsSubModifier MaxTargetCount SuccessTaskList FailTaskList ResistedTaskList CustomOffset CustomUIModelAttachPointName IsShowUIMessageFromModel IsShowUIMessageOnUpdate ShowUIMessageDelayTime ShowUIMessageInternalTime
RemoveModifier TargetType ModifierName RemoveAllInstance OnlyRemoveCasterAdded RemoveToBeAdded MuteVisualStateRecover
RemoveSelfModifier MuteVisualStateRecover
Retarget TargetType Predicate MaxNumber ByRandom IncludeLimbo TaskList FailedTaskList IgnoreParallelWarning
RetargetList TargetType Predicate MaxNumber ByRandom IncludeLimbo TaskList FailedTaskList
RetargetPerSequence TargetType SequenceList Parallel
SetDynamicEntityParam DynamicKey ReadTargetType ParamTargetType
AddDynamicEntityParam DynamicKey ReadTargetType ParamTargetType
DamageByAttackProperty TargetType AttackProperty DisplayData CanTriggerLastKill CanOverkill TriggerHitSound SpecialHitSoundEvent PerformanceDelay IsHitAnimPerformanceDelay OverrideAttacker OverrideDamagePropertySource IsConvert
FireProjectile Projectile TargetType WaitProjectileFinish OnProjectileHit CustomAnchorTarget DisplayData
NewFireProjectile NewProjectile TargetType MaxNumber WaitProjectileFinish OnProjectileHit CustomAnchorTarget
FireWaveProjectile Projectile CasterTargetType TargetType Count Interval WaitProjectileFinish PerProjectileDamage OnProjectileHitClientOnly
TriggerAbility TargetType AbilityName IsSkillPerform AbilityInherentTargetType DynamicValues
TurnInsertAbility TargetType AbilityName AbilityTarget InsertAbilityPriority InsertConditionPriority OwnerAliveState TargetAliveState CanRunOnUnselectableTarget ShowInActionBar ActivePredicate PreCheck AbortBehaviorFlags DynamicValues AutoStandbyOnAbilityFinish IgnoreMuteAction
OwnerEntityAddAbility TargetType AbilityName
TriggerParallelAbility ParallelAbilityList
IncludeTaskListTemplate Name DynamicValues ParamTarget
IncludeGlobalTaskListTemplate Name DynamicValues ParamTarget
TriggerParallelTaskListTemplate Templates DynamicValues`.split('\n').map(l=>{const [n,...f]=l.split(' ');return [n,new Set([...f,...(/^By/.test(n)?SHARED.By:/^AI\w+Selector$/.test(n)?SHARED.AI:[])])]}));
const HOLDS=new Set(['LoopExecuteTaskList','LoopExecuteTaskListWithInterval','ConditionLoopExecuteTaskList','ConditionLoopExecuteTaskListWithInterval','LoopTargetList','PerformDelayExecute','CharacterChangePhase','CreateBattleEvent','TriggerAnimStateWithMove','Remodifier','SummonMonster','AddBuffPerform',
  'OverrideEntityModifierPhaseCamera','TurnInsertAction','ShowBossInfoBar','SetDawnsEyeWeatherUI','SetMonsterEnergyBarState','SwitchCase','SwitchCaseByAttackDamageType','StartBattleQTE','BattleSingleClickQTEConfig','BattleVersusClickQTEConfig','BattlePlayVideo','PredicateToMakeFail']);
const NAMES=new Set(['SetModifierValue','ModifyShield','ModifyShieldMax','SetBpFeature','RemoveBpFeature','ShowActionBarEffect','SetTeamFormation','SetModifierDynamicValue','SetModifierOverrideNameForStatus','SetTargetDamageTextVisible','ToggleUITop','TriggerUITopEffect','SetActionDelay','AbortInsertAbility','AddStageAbilityByName']);
/* conditions on targets that 4.8 has besides the KNOWN ones: by place, by what kind something is or what it does. The page shows them as the files have them;
   none is about Taunt, and no damage depends on one that it leaves out */
const SHOWN=new Set(['ByIsTeamLocationIndexType','ByTargetEntityType','ByTargetAliveState','ByCompareBattleEventID','ByIsEntityActionState']);
const newKind=c=>testsIn(c).filter(t=>t.k==='other'&&!KNOWN.has(t.type)&&!SHOWN.has(t.type));
/* the steps that names of targets begin with: such a name says by itself whom it means */
const BEGINS=new Set(['TargetQuery',...'Caster ParamEntity ParamEntityList ProjectileHitEntity ModifierOwner AbilityTarget TeamEntity AllUnselectable LevelEntity SummonMonsters BattleEventEntityList AvatarByID'.split(' ').map(x=>'TargetFetch'+x),...'EnemyTeamEntity AllTeamMember SummonedMinions Summoner PartEntity AdjoinEntity'.split(' ').map(x=>'TargetMap'+x)]);
/* what is new about a block: its kind, or fields and choices of it */
function oddOf(o){
  const n=typeOf(o),known=KNOWN.get(n);if(!n)return [];if(!known)return [n];
  return [...Object.keys(o).filter(f=>f!=='$type'&&!known.has(f)).map(f=>n+'.'+f),...newChoices(o).map(f=>n+'.'+f+' = '+o[f])];
}
/* the same for all blocks in it. fields: only what is new about known kinds, where the others show by themselves */
const oddIn=(o,fields,out=new Set())=>{if(Array.isArray(o))o.forEach(x=>oddIn(x,fields,out));else if(isObj(o)){for(const x of oddOf(o))if(!fields||x.includes('.'))out.add(x);for(const k in o)oddIn(o[k],fields,out)}return out};
/* a task that is in none of the lists. Those that set a number say so by their name (setOf) */
const strange=n=>!!n&&!KNOWN.has(n)&&!HOLDS.has(n)&&!NAMES.has(n)&&!/^(Target|By|(Define|Set)DynamicValue)/.test(n);
/* what a task itself names, not what conditions, targets or tasks in it do: {names, nums: their hashes, and those it has instead of names} */
function touches(o){
  const names=new Set(),nums=new Set(),go=x=>{
    if(typeof x==='string'){names.add(x);nums.add(stableHash(x))}
    else if(Array.isArray(x))x.forEach(go);
    else if(isObj(x)&&!typeOf(x)){if(typeof x.Hash==='number'){nums.add(x.Hash);if(S.names.has(x.Hash))names.add(S.names.get(x.Hash))}for(const k in x)if(k!=='PostfixExpr')go(x[k])}
  };
  for(const k in o)if(k!=='$type')go(o[k]);return {names,nums};
}
/* whether a task holds an attack, and so deals damage, whatever its name is: some names are scrambled */
const attacks=o=>typeOf(o)==='DamageByAttackProperty'||!!typeOf(o)&&Object.values(o).some(x=>typeOf(x)==='AttackData');
/* whether tasks in it deal damage, put an effect on somebody or start an ability */
const inner=new WeakMap();
function acts(o){
  if(!inner.has(o))inner.set(o,Object.values(o).some(function any(x){return Array.isArray(x)?x.some(any):isObj(x)&&(attacks(x)||/^(AddModifier|TriggerAbility|TurnInsertAbility|TriggerParallelAbility|(Set|Add)DynamicEntityParam)$|TaskListTemplate$/.test(typeOf(x))||acts(x))}));
  return inner.get(o);
}
/* what is not known in it (KNOWN): [[what, [the decisions it is in; none: the file or a group]]] */
function newIn(d){
  const out=new Map(),add=(x,no)=>{if(!out.has(x))out.set(x,[]);if(no&&!out.get(x).includes(no))out.get(x).push(no)};
  for(const k in d)if(!/^(AIName|VariableList|GlobalVariableList|DecisionList)$/.test(k))add(k);
  if(!Array.isArray(d.DecisionList))add('no DecisionList');
  const all=o=>new Set([...oddIn(o),...newInTarget(o)]),go=l=>{for(const x of l)if(x.list){const {DecisionList,...rest}=x.d;for(const y of all(rest))add(y);go(x.list)}else for(const y of all(x.d))add(y,x.no)};
  go(partsOf(d));return [...out];
}
/* what a name of targets stands for */
const defOf=name=>(S.aliases.get(name)||{}).def;

/* ----- what else changes it: abilities, effects and task lists of the enemy itself -----
   (user, 2026-12-23: "just give links to all abilities of the character that use any overrides connected to enemy AI that might change ordering
   or targeting", also modifiers and task templates that do; "make a distinction between [those] that change order of skills or set the order to a
   specific spot vs ones that just mess with targeting"). Walked from what its config lists (and a variant's AbilityNameList), through what these
   start, put on somebody or call, for what its AI files ask for (askedOf). What they do (k), and only to the choice of targets with "aim":
     step    sets a number that the files ask for            phase   moves it to another phase, if they ask for the phase
     effect  puts or removes an effect they ask for          again   gives or takes further actions: OneMorePerTurn puts OneMore on its bearer at
     limit   an effect that limits whom its bearer can aim at        the start of each turn, and with OneMore it acts once more (each: how often then)
     pick    the ability chooses its targets by itself (hitsOf)      odd     a task that is not known here (type) names such a number or effect
   odd: what is not known on the way to it: tasks around it, or fields of its own */
/* whether an effect gives further actions: OneMore, and those that put it on their bearer at the start of each turn, which the game marks with a flag */
const givesMore=name=>name===ONE_MORE||(S.defs.get(name)||[]).some(d=>d.kind==='modifier'&&(d.body.BehaviorFlagList||[]).includes('OneMoreCount'));
/* how many actions a turn has with such an effect: one more than the OneMore it puts on its bearer lasts (LifeTime, in actions; without one: 1) */
function actionsWith(name){
  let n=0;const walk=o=>{if(Array.isArray(o))return o.forEach(walk);if(!isObj(o))return;if(typeOf(o)==='AddModifier'&&nameOf(o.ModifierName)===ONE_MORE)n=Math.max(n,Number(numOf(o.LifeTime))||1);for(const k in o)walk(o[k])};
  if(name!==ONE_MORE)for(const d of S.defs.get(name)||[])walk(d.body);
  return n?n+1:undefined;
}
/* what AI files ask for: {nums: hashes, effects: names, phase: whether, aim: names of effects that only the choice of a target asks for} */
function askedOf(lists){
  const nums=new Set(),effects=new Set(),aim=new Set();let phase=false;
  const all=c=>testsIn(c).forEach(test),where=w=>{for(const c of (w&&w.where)||[])all(c)};
  const test=t=>{if(t.k==='num')nums.add(t.hash);else if(t.k==='has'||t.k==='layers'){if(!givesMore(t.name))effects.add(t.name)}else if(t.k==='phase'&&!t.on)phase=true;else if(t.k==='other'){const x=touches(t.fields);for(const h of x.nums)if(S.names.has(h))nums.add(h);for(const n of x.names)if((S.defs.get(n)||[]).some(d=>d.kind==='modifier')&&!givesMore(n))effects.add(n)}where(t.on);where(t.of);where(t.as);if(t.where)all(t.where)};
  const pick=p=>{if(!p)return;if(p.list)return p.list.forEach(pick);if(p.k==='has'){aim.add(p.name);if(p.sort&&p.sort.by)aim.add(p.sort.by)}else if(p.k==='other')for(const n of touches(p.fields).names)if((S.defs.get(n)||[]).some(d=>d.kind==='modifier'))aim.add(n);for(const c of (p.who&&p.who.where)||[])for(const t of testsIn(c))if(t.k==='has'||t.k==='layers')aim.add(t.name)};
  for(const list of lists)for(const d of list){[d.cond,...condsOf(d.tree)].forEach(all);for(const e of endsOf(d.tree))Object.values(e.picks).forEach(pick)}
  for(const n of effects)aim.delete(n);
  return {nums,effects,aim,phase};
}
/* the task lists a task includes by name: [{name, own: the list, if its own ability or effect has it; else one for all, a definition}] */
const included=(o,body)=>{const n=typeOf(o),names=/^Include\w*TaskListTemplate$/.test(n)?[o.Name]:n==='TriggerParallelTaskListTemplate'?(o.Templates||[]).map(x=>x&&x.Name):[];return names.filter(Boolean).map(name=>({name,own:(body.TaskListTemplate||[]).find(t=>t&&t.Name===name)}))};
/* the abilities an enemy's config lists: [[ability, {passive | skill: its trigger | only: the variants whose row adds it}]] */
function startsOf(en){
  const cfg=en.config&&S.configs.get(en.config);if(!cfg)return [];
  const d=cfg.d,out=[...(d.AbilityList||[]).map(x=>[typeof x==='string'?x:x&&x.Name,{passive:true}]),...(d.SkillAbilityList||[]).flatMap(x=>(x.AbilityList||[]).map(n=>[n,{skill:x.Skill}])),...(d.SkillList||[]).map(x=>[x.EntryAbility,{skill:x.Name}])],by=new Map();
  for(const r of en.variants||[])for(const n of r.AbilityNameList||[])by.set(n,[...(by.get(n)||[]),r.MonsterID]);
  return [...out,...[...by].map(([n,ids])=>[n,{only:ids}])].filter(([n])=>n);
}
/* returns {found: [{by, kind, what, event, when, start, how, via}], reached: names of definitions, moves: where it goes to another phase:
   [{by, body, list: all that is done there, when, state, to: phase (undefined: the next), via: what leads there, itself last}]}. what: {k, …} as above */
function changesOf(en,asked){
  const out=[],moves=[],seen=new Set(),reached=new Set(),base=configBase(en),starts=startsOf(en),listed=new Set(starts.map(([n])=>n)),mine=(name,from)=>listed.has(name)||(S.defs.get(name)||[]).some(d=>d.file===from||base&&stem(d.file).startsWith(base));
  const visit=(name,how,via,state,param,under=[])=>{
    /* on a way without anything new once is enough */
    const plain=name+'|'+state+'|'+param,key=plain+'|'+under;if(seen.has(plain+'|')||seen.has(key)||via.length>16)return;seen.add(key);reached.add(name);
    for(const d of S.defs.get(name)||[]){
      if(d.kind==='modifier'&&state==='self'){const b=d.body,flags=[].concat(b.BehaviorFlagList||[]);if(flags.includes('Taunt')||b.TargetSelectRestrict)out.push({by:d.name,kind:d.kind,what:{k:'limit',aim:true,to:b.TargetSelectRestrict?whoOf(b.TargetSelectRestrict):undefined},when:[],start:via[0]||name,how,via})}
      const walk=(o,at)=>{
        if(Array.isArray(o))return o.forEach(x=>walk(x,at));if(!isObj(o))return;
        const n=typeOf(o),who=o.TargetType===undefined?state:targetOf(o.TargetType,state,base,at.param);let next=at;
        if(typeof o.Event==='string'&&!o.$type)next={...at,event:o.Event,all:o.CallbackConfig};
        if(n==='Retarget'||n==='RetargetList')next={...next,param:targetOf(o.TargetType,state,base,at.param)};
        else if(/CharacterCreate|EntityCreate/.test(o.Event||''))next={...next,param:'other'};
        const asks=o.Predicate?[...oddIn(o.Predicate,true)]:[],fresh=KNOWN.has(n)?[...oddOf(o),...asks]:strange(n)?[n]:[],odd=fresh.length?[...new Set([...at.odd,...fresh])].sort():at.odd;if(fresh.length)next={...next,odd};
        const push=(what,l=odd)=>out.push({by:d.name,kind:d.kind,what:l.length?{...what,odd:l}:what,event:next.event,when:next.when,start:via[0]||name,how,via,state});
        const set=setOf(o);if(set&&asked.nums.has(set.hash)&&(who==='self'||odd.length&&who!=='other'))push({k:'step',...set});
        /* a number left out is the first phase: only opening abilities have that, so it changes nothing */
        if(n==='SetMonsterPhase'&&who==='self'){const to=o.SetMode?undefined:numOf(o.PhaseNum)??1;if(to!==1){moves.push({by:d.name,body:d.body,list:next.all,when:next.when,state,param:at.param,to,via:[...via,name]});if(asked.phase)push({k:'phase',to})}}
        if((n==='AddModifier'||n==='RemoveModifier')&&isObj(o.ModifierName)){
          const m=nameOf(o.ModifierName),add=n==='AddModifier';
          if(givesMore(m)){if(who==='self')push({k:'again',add,name:m,each:actionsWith(m),times:m===ONE_MORE&&Number(numOf(o.LifeTime))>1?Number(numOf(o.LifeTime)):undefined})}else if(asked.effects.has(m)||asked.aim.has(m))push({k:'effect',add,name:m,who,aim:asked.aim.has(m)||undefined});
          if(add&&!givesMore(m)&&(who==='self'||mine(m,d.file)))visit(m,how,[...via,name],who==='self'?'self':'other',undefined,odd);
        }
        const started=/^(TriggerAbility|TurnInsertAbility|OwnerEntityAddAbility)$/.test(n)?nameOf(o.AbilityName):null;if(started&&who==='self'&&mine(started,d.file))visit(started,how,[...via,name],'self',undefined,odd);
        /* an effect that takes itself off */
        if(n==='RemoveSelfModifier'&&d.kind==='modifier'&&(asked.effects.has(d.name)||asked.aim.has(d.name)))push({k:'effect',add:false,name:d.name,who:state,self:true,aim:asked.aim.has(d.name)||undefined});
        /* a task that is not known: it may do anything with what it names */
        if(strange(n)||n==='SetModifierValue'){
          const x=touches(o);for(const h of asked.nums)if(x.nums.has(h))push({k:'odd',type:n,name:S.names.get(h)||'h'+h,hash:h},at.odd);
          for(const m of x.names){if(asked.effects.has(m)||asked.aim.has(m)||givesMore(m))push({k:'odd',type:n,name:m,effect:true,aim:asked.aim.has(m)||undefined},at.odd);if(strange(n)&&S.defs.has(m)&&mine(m,d.file))visit(m,how,[...via,name],'self',undefined,odd)}
          if(strange(n))for(const l of d.body.TaskListTemplate||[])if(l&&x.names.has(l.Name))walk(l.TaskList,{...next,param:undefined});
        }
        for(const x of included(o,d.body)){const param=o.ParamTarget?targetOf(o.ParamTarget,state,base,at.param):at.param;if(x.own)walk(x.own.TaskList,{...next,param});else visit(x.name,how,[...via,name],state,param,odd)}
        /* a check on the enemy's own ID that is not for it: that side is another enemy's */
        const cond=o.Predicate&&(o.SuccessTaskList||o.FailedTaskList)?condOf(o.Predicate):null,own=cond&&!asks.length?ownCheck(cond,en,state):undefined;
        for(const k in o){
          if(k==='Modifiers'&&o===d.body&&d.kind==='ability'||k==='Predicate'||k==='TaskListTemplate'&&o===d.body)continue;
          if(cond&&(k==='SuccessTaskList'||k==='FailedTaskList')){const yes=k==='SuccessTaskList';if(own===!yes)continue;const c=own===undefined?yes?cond:not(cond):true;walk(o[k],c===true?next:{...next,when:[...next.when,c]});continue}
          walk(o[k],o===d.body&&Array.isArray(o[k])&&(/^On[A-Z]/.test(k)||k==='TaskList')?{...next,event:/^(OnStart|TaskList)$/.test(k)?undefined:k,all:o[k]}:next);
        }
      };
      walk(d.body,{when:[],event:undefined,param,all:undefined,odd:under});
    }
  };
  for(const [n,how] of starts)visit(n,how,[],'self');
  return {found:out,reached,moves};
}
/* what a condition on the enemy's own ID says: true, false, or undefined; for one variant with its row */
function ownCheck(c,en,state,row){
  if(typeof c==='boolean')return c;
  if(c.k==='not'){const x=ownCheck(c.of,en,state,row);return x===undefined?undefined:!x}
  if(c.list&&(c.k==='and'||c.k==='or')){const l=c.list.map(x=>ownCheck(x,en,state,row)),stop=c.k==='or';return l.includes(stop)?stop:l.includes(undefined)?undefined:!stop}
  if(c.k!=='is'||c.on&&!(c.on.a==='ModifierOwnerEntity'&&state==='self'&&!c.on.where)||typeof c.id!=='number')return undefined;
  if(c.template)return c.id===en.id;if(c.versions)return c.id===Math.floor(en.id/10);if(row)return c.id===row.MonsterID;
  return c.id===en.id||Math.floor(c.id/100)===en.id||(en.variants||[]).some(r=>r.MonsterID===c.id)?undefined:false;
}

/* ----- the first values of an enemy's numbers -----
   Its config gives them by name (CustomValues), a variant's row can give others. Some configs only list the numbers by hash (DynamicValues),
   without a value: the game data leaves these out. They are not all 0, the IDs of enemies to summon are among them. What stands in for one is the
   value that most enemies have for the number of that name, before all those with the same AI file:
   {value (undefined: no enemy has one), n: how many have it, of: how many have any, file: whether these are the ones with the same file} */
function givenOf(en,row={}){
  const c=en.config&&S.configs.get(en.config),out=new Map();
  for(const [k,v] of [...Object.entries(c&&c.d.CustomValues||{}),...namedValues(row.CustomValues),...namedValues(row.DynamicValues)])out.set(stableHash(k),v===undefined?0:val(v));return out;
}
const listedOnly=(d,given)=>new Set(Object.values(d.DynamicValues||{}).flatMap(x=>isObj(x)?Object.entries(x):[]).filter(([h,x])=>!given.has(Number(h))&&!(isObj(x)&&(x.ReadInfo||{}).Type&&x.ReadInfo.Type!=='None')).map(([h])=>Number(h)));
function usualFirst(hash,files){
  const key='aiFirst';let all=S.idx.get(key);
  if(!all){
    all=new Map();
    for(const en of S.ents)if(en.group==='Monsters'){
      const seen=new Set(),once=(k,f)=>{if(!seen.has(k)){seen.add(k);f()}};
      for(const r of en.variants||[])for(const [h,x] of givenOf(en,r)){
        const v=numOf(x),path=r.OverrideAIPath||(en.template||{}).AIPath;if(typeof v!=='number')continue;
        for(const k of path?[String(h),stem(path)+'|'+h]:[String(h)]){if(!all.has(k))all.set(k,{of:0,by:new Map()});const at=all.get(k);once(k,()=>{at.of++});once(k+'='+v,()=>{at.by.set(v,(at.by.get(v)||0)+1)})}
      }
    }
    S.idx.set(key,all);
  }
  const k=files.map(f=>f+'|'+hash).find(x=>all.has(x)),at=all.get(k||String(hash));if(!at)return {};
  const [value,n]=[...at.by].sort((a,b)=>b[1]-a[1])[0];return {value,n,of:at.of,file:k?true:undefined};
}

/* ----- where the order begins: at the start of a battle, and of each phase -----
   What the abilities do at these moments, carried out in their order, as far as the AI files ask for it: numbers, effects the enemy has, and how many
   actions a turn. At the start: the passive skills' abilities, those that a variant's row adds, and what the effects they leave do as the battle
   begins. A phase: the task list that moves the enemy on (most are an effect's that waits for the next HP bar), and the abilities it calls or
   inserts. For each variant, as some of it goes by ID. A question that cannot be answered leaves both ways open: a number then has several
   values (null: it stays as it was); that a battle is on one certain stage (ByCompareStageID, for the story) is taken as no.
   A state: {phase, nums: Map(hash -> [value]), by: Map(hash -> ability), has: Map(effect -> true, false, undefined: maybe), later: [inserted
   ability], fresh: whether all that is not in it is known not to be set} */
const AT_ONCE=new Set(['OnCreate','OnStage','OnStack']);
function beginsOf(en,row,moves,phases){
  const base=configBase(en),cfg=en.config&&S.configs.get(en.config),d=cfg?cfg.d:{},custom=givenOf(en,row),left=listedOnly(d,custom),first=h=>custom.has(h)?custom.get(h):left.has(h)?undefined:0;
  const own=(w,at)=>w===undefined||!w.where&&!w.nth&&(w.a==='Caster'||w.a==='ModifierOwnerEntity'&&at.state==='self'||w.a==='ParamEntity'&&at.param==='self'||!!base&&w.a===base+'_Self');
  const copy=st=>({...st,nums:new Map(st.nums),by:new Map(st.by),has:new Map(st.has),later:[...st.later]});
  const both=(a,b)=>{
    const out={...a,phase:a.phase===b.phase?a.phase:undefined,nums:new Map(),by:new Map([...b.by,...a.by]),has:new Map(),later:[]};
    for(const h of new Set([...a.nums.keys(),...b.nums.keys()]))out.nums.set(h,[...new Set([...(a.nums.get(h)||[null]),...(b.nums.get(h)||[null])])]);
    for(const n of new Set([...a.has.keys(),...b.has.keys()])){const x=st=>st.has.has(n)?st.has.get(n):st.fresh?false:undefined;out.has.set(n,x(a)===x(b)?x(a):undefined)}
    out.later=[...a.later,...b.later.filter(x=>!a.later.includes(x))];return out;
  };
  /* what a condition says: true, false or undefined. at.sure: those that are so, as without them it would not come to this */
  const known=(c,st,at)=>{
    if(typeof c==='boolean')return c;
    if(at.sure.length){const s=JSON.stringify(c),n=JSON.stringify(not(c));if(at.sure.includes(s))return true;if(at.sure.includes(n))return false}
    if(c.k==='not'){const x=known(c.of,st,at);return x===undefined?undefined:!x}
    if(c.list){const l=c.list.map(x=>known(x,st,at)),stop=c.k==='or';return l.includes(stop)?stop:l.includes(undefined)?undefined:!stop}
    if(c.k==='other')return c.type==='ByCompareStageID'?!!c.fields.Inverse:undefined;
    if(!own(c.on,at))return undefined;
    if(c.k==='is')return typeof c.id==='number'?c.id===(c.template?en.id:c.versions?Math.floor(en.id/10):row.MonsterID):undefined;
    if(c.k==='more')return st.fresh?holds(0,c.op,c.value):undefined;
    if(c.k==='phase')return st.phase!==undefined&&typeof c.value==='number'?holds(st.phase,c.op,c.value):undefined;
    if(c.k==='marked'){const x=first(stableHash(c.name));return x===undefined?undefined:!!x}
    if(c.k==='has')return st.has.has(c.name)?st.has.get(c.name):st.fresh&&givesMore(c.name)?false:undefined;
    if(c.k==='num'&&typeof c.value==='number'){
      const now=st.nums.get(c.hash)||[null],l=now.map(x=>x===null?st.fresh?first(c.hash):undefined:x),met=l.map(x=>typeof x==='number'?holds(x,c.op,c.value):undefined);
      return met.every(x=>x===met[0])?met[0]:undefined;
    }
    return undefined;
  };
  const run=(list,st,at)=>{for(const t of Array.isArray(list)?list:[])if(isObj(t))st=one(t,st,at);return st};
  const ways=(lists,st,at)=>lists.map(l=>run(l,copy(st),at)).reduce(both);
  /* a definition by name: from the same file first */
  const body=(name,at)=>{const l=S.defs.get(name)||[];return l.find(x=>x.file===at.file)||l[0]};
  const call=(name,field,st,at)=>{const x=at.depth<14&&body(name,at);return x?run(x.body[field],st,{...at,by:name,body:x.body,file:x.file,state:'self',param:undefined,depth:at.depth+1}):st};
  const event=(name,events,st,at)=>{const x=at.depth<14&&body(name,at);if(x)for(const c of x.body._CallbackList||[])if(isObj(c)&&events.has(c.Event))st=run(c.CallbackConfig,st,{...at,by:name,body:x.body,file:x.file,state:'self',param:undefined,depth:at.depth+1});return st};
  const one=(t,st,at)=>{
    const n=typeOf(t),self=own(t.TargetType===undefined?undefined:whoOf(t.TargetType),at),set=setOf(t);
    if(set){
      if(self){const now=st.nums.get(set.hash)||[st.fresh?first(set.hash):null];st.nums.set(set.hash,typeof set.value==='number'?[set.value]:typeof set.add==='number'&&now.every(x=>typeof x==='number')?[...new Set(now.map(x=>after(set,x)))]:[undefined]);st.by.set(set.hash,at.by)}
      return st;
    }
    switch(n){
      case 'SetMonsterPhase':if(self)st.phase=t.SetMode?st.phase===undefined?undefined:st.phase+1:numOf(t.PhaseNum)??1;return st;
      case 'PredicateTaskList':{const k=oddIn(t.Predicate,true).size?undefined:known(condOf(t.Predicate),st,at);return k===undefined?ways([t.SuccessTaskList,t.FailedTaskList],st,at):run(k?t.SuccessTaskList:t.FailedTaskList,st,at)}
      case 'Retarget':case 'RetargetList':return self?run(t.TaskList,st,{...at,param:'self'}):ways([t.TaskList,t.FailedTaskList],st,{...at,param:'other'});
      case 'RandomConfig':return (t.TaskList||[]).length?ways(t.TaskList.map(x=>[x]),st,at):st;
      case 'SwitchCaseByDynamicValue':return ways([...(t.CaseTaskList||[]).map(x=>x.TaskList),t.DefaultTaskList],st,at);
      case 'AddModifier':if(self&&isObj(t.ModifierName)){const m=nameOf(t.ModifierName);st.has.set(m,true);if(!givesMore(m))st=event(m,AT_ONCE,st,at)}return run(t.SuccessTaskList,st,at);
      case 'RemoveModifier':if(self&&isObj(t.ModifierName))st.has.set(nameOf(t.ModifierName),false);return st;
      case 'TriggerAbility':return self?call(nameOf(t.AbilityName),'OnStart',st,at):st;
      case 'OwnerEntityAddAbility':return self?call(nameOf(t.AbilityName),'OnAdd',st,at):st;
      case 'TurnInsertAbility':if(self)st.later.push(nameOf(t.AbilityName));return st;
    }
    for(const x of included(t,at.body)){
      const to={...at,param:t.ParamTarget?own(whoOf(t.ParamTarget),at)?'self':'other':at.param,depth:at.depth+1},g=x.own?null:body(x.name,at);
      if(at.depth<14)st=x.own?run(x.own.TaskList,st,to):g?run(g.body.TaskList,st,{...to,by:x.name,body:g.body,file:g.file}):st;
    }
    /* one that is not known: it may set what it names, and its tasks may be done or not */
    const odd=strange(n);
    if(odd){
      const x=touches(t);for(const h of x.nums){st.nums.set(h,[undefined]);st.by.set(h,at.by)}
      for(const m of x.names){const kind=((S.defs.get(m)||[])[0]||{}).kind;if(kind==='modifier'||givesMore(m)){const yes=copy(st);yes.has.set(m,true);st=both(givesMore(m)?yes:event(m,AT_ONCE,yes,at),copy(st));st.has.set(m,undefined)}else if(kind==='ability'&&base&&(S.defs.get(m)||[]).some(y=>y.file===at.file||stem(y.file).startsWith(base)))st=both(call(m,'OnStart',copy(st),at),copy(st))}
      for(const l of at.body.TaskListTemplate||[])if(l&&x.names.has(l.Name)&&at.depth<14)st=ways([l.TaskList,[]],st,{...at,param:undefined,depth:at.depth+1});
    }
    for(const k in t)if(Array.isArray(t[k])&&k!=='Templates'&&t[k].some(x=>isObj(x)&&x.$type&&!/Target|Predicate/.test(typeOf(x)))){const to=/^On/.test(k)?{...at,param:'other'}:at;st=odd?ways([t[k],[]],st,to):run(t[k],st,to)}
    return st;
  };
  /* the inserted abilities, one after another */
  const settle=(st,at)=>{for(let i=0;i<20&&st.later.length;i++){const n=st.later.shift();st=call(n,'OnStart',st,at)}return st};
  const each=st=>{let n=1;for(const [m,on] of st.has)if(givesMore(m)&&m!==ONE_MORE){if(on===undefined)return null;if(on)n=Math.max(n,actionsWith(m)||1)}return n};
  const at={by:'',body:{},file:'',state:'self',param:undefined,depth:0,sure:[]},out=[];
  let st={phase:1,nums:new Map(),by:new Map(),has:new Map(),later:[],fresh:true};
  const passive=(d.SkillList||[]).filter(s=>s.UseType==='Passive').map(s=>s.EntryAbility),more=row.AbilityNameList||[],all=[...new Set([...(d.AbilityList||[]).map(x=>typeof x==='string'?x:x&&x.Name),...passive,...more])].filter(Boolean);
  for(const n of all){st=call(n,'OnAdd',st,at);if(passive.includes(n)||more.includes(n))st=call(n,'OnStart',st,at)}
  st=settle(st,at);
  for(const [m,on] of [...st.has])if(on!==false&&!givesMore(m))st=on?event(m,new Set(['OnEnterBattle']),st,at):both(event(m,new Set(['OnEnterBattle']),copy(st),at),copy(st));
  st=settle(st,at);out.push({phase:1,state:st,each:each(st)});
  /* Each next phase, from the ways into it. Of these, those by an effect that the enemy surely has count before others: its lists also hold those of
     other versions of it, and one that was for the phase before is taken off. What was put on it before stays; its numbers have moved on by then */
  const on=new Map(st.has),effectsOf=m=>m.via.filter(n=>(S.defs.get(n)||[]).some(x=>x.kind==='modifier')),sure=m=>{const l=effectsOf(m),n=l[l.length-1];return n===undefined?1:!on.has(n)?0:on.get(n)===undefined?2:on.get(n)?3:-1};
  for(let p=1;p<phases;p++){
    const begin={phase:p,nums:new Map(),by:new Map(),has:new Map([...on].filter(([m])=>givesMore(m))),later:[],fresh:false},from=m=>({...at,by:m.by,body:m.body,file:((S.defs.get(m.by)||[]).find(x=>x.body===m.body)||{}).file,state:m.state,param:m.param});
    const can=moves.filter(m=>m.list&&(m.to===undefined||m.to===p+1)&&sure(m)>=0&&!m.when.some(c=>known(c,begin,from(m))===false)),best=Math.max(...can.map(sure)),ends=[];
    for(const m of can.filter(m=>sure(m)===best)){const e=settle(run(m.list,copy(begin),{...from(m),sure:m.when.map(c=>JSON.stringify(c))}),from(m));if(e.phase===p+1||e.phase===undefined)ends.push(e)}
    for(const e of ends)out.push({phase:p+1,state:e,each:each(e)});
    if(ends.length)for(const [n,x] of ends.reduce(both).has)on.set(n,x);
  }
  return out;
}

/* ----- whom a skill hits -----
   The targets of the damage in a skill's abilities (not of the effects these leave behind), as {how, …, by: the ability it is in}:
     target  the one aimed at          beside  next to it (side: Left, Right; of: next to whom, if not the one aimed at)
     all     everybody of (from), or one of them by its place (nth)       some    n of them, at random or (not random) one that fits
     aggro   a taunter if there is one, else by aggro          taunt  a taunter if there is one, else at random with the same chance
     bearer  whoever has the effect (by) that does it          attacker  the one it counters
     given   the one that something outside the skill's abilities starts this one with
     lost    another way, that cannot be told here (a: what the file calls it)
   where: conditions they have to meet; meets: only if it meets these; n: also a list, one or the other; each: another one with every hit; nth: which of them, counted
   as positionOf says: line from the left, line and last from the right, without line in team order (last: from its end); after: once all were hit one
   after another; sprites: false without memosprites, true also those of the ones hit.
   odd: what is not known on the way to it (oddOf): tasks around it, and fields or choices of these and of its target
   from: a name of targets, with its definition looked up (aliasOf). way: under which branches of its ability ('3+', '3-': one or the other side of
   its third question; 't+', 't-': the enemy is taunted, or not), so that those on the same way are all hit, and those on two sides are one or the other */
function aliasOf(name,depth=0){
  const def=depth<6&&defOf(name),ended=({a,...own})=>{const x=aliasOf(a,depth+1);return {...x,...own,...ordered(x,own)}};
  if(!def){const p=depth<6?partOf(name):[];return p.length===1&&p[0].a!==name?ended(p[0]):{a:name}}
  if(typeOf(def)==='TargetAlias'){const p=partOf(def.Alias);return p.length===1?ended(p[0]):{a:name}}
  const w=whoOf(def),fetch=stepsIn(def).find(x=>typeOf(x)==='TargetFetchByTauntAndAggro');
  if(fetch)return {a:name,how:fetch.RandomByAggroWhenFail===false?'taunt':'aggro'};
  if(stepsIn(def).some(x=>typeOf(x)==='TargetMapSkillTarget'))return {a:name,how:'target'};
  /* some of others, by what they have or by an order */
  if((w.where||w.nth||w.take||w.sort||w.shuffled||w.line)&&!/›/.test(w.a)){const x=aliasOf(w.a,depth+1),where=[...(x.where||[]),...(w.where||[])];return {...x,...w,a:x.a,...ordered(x,w),...(where.length?{where}:{})}}
  return {a:name};
}
/* "AllLightTeam.RemoveServant.Select1 + …": [{a, nth, sprites, line, last, shuffled, sort}]. That they are alive and can be aimed at is meant anyway */
const partOf=a=>String(a).split(/\s*\+\s*/).filter(Boolean).map(x=>{
  const [name,...more]=x.split('.'),out={a:name};
  for(const m of more){
    const n=/^Select(\d+)$/.exec(m);
    if(n)out.nth=Number(n[1]);else if(m==='RemoveServant')out.sprites=false;else if(m==='WithServant')out.sprites=true;
    else if(m==='SortByFormation'){out.line=true;out.last=false}else if(m==='Shuffle')out.shuffled=true;
    else if(m==='SortByHP')out.sort=[{by:'stat',what:'CurrentHP',low:true}];else if(m==='Reverse'){if(out.sort)out.sort[0].low=out.sort[0].low?undefined:true;else out.last=!out.last}
    else if(!/^(RemoveUnselectable|GetAlive\w*|RemoveBattleEvent)$/.test(m))out.a+='.'+m;
  }
  return out});
/* the order of a list x after more is done to it: another one, or the same from its other end (last without line) */
const ordered=(x,w)=>{const line=!!(w.line||x.line),last=w.line?!!w.last:!!x.last!==!!w.last;return {line:line||undefined,last:line||last?last:undefined}};
/* An ability's own target (its TargetInfo), as its tasks call it: that of the skill (SkillTargetEntityList), the one it was given when it was started
   (InherentTargetEntity), or a group. undefined: the one that the skill is aimed at */
const OWN_AIM={Caster:'Caster',AllEnemy:'AllEnemy',AllTeamMember:'AllTeamMember',AllDarkTeamMember:'AllDarkTeam',AllLightTeamMember:'AllLightTeam'};
const groupAim=(t,by)=>Object.hasOwn(OWN_AIM,t)?[{how:'all',from:OWN_AIM[t],by}]:undefined;
const aimIn=(d,at)=>{const t=d.kind==='ability'?(d.body.TargetInfo||{}).TargetType:'InherentTargetEntity';return /^BattleEvent_/.test(d.name)&&at.given===false?[{how:'given',by:d.name}]:t==='InherentTargetEntity'?at.given===false?[{how:countersWith(d)?'attacker':'given',by:d.name}]:at.aim:groupAim(t,d.name)||at.skill};
/* whether an ability answers an attack: an effect of its own file starts it once its bearer has been attacked, on the one the event is about */
const countersWith=d=>{
  let found=false;const look=(o,event)=>{if(found)return;if(Array.isArray(o))return o.forEach(x=>look(x,event));if(!isObj(o))return;const e=typeof o.Event==='string'&&!o.$type?o.Event:event;
    if(typeOf(o)==='TurnInsertAbility'&&nameOf(o.AbilityName)===d.name&&/BeingAttacked/.test(e||'')&&o.AbilityTarget&&whoOf(o.AbilityTarget).a==='ParamEntity'){found=true;return}for(const k in o)look(o[k],/^On[A-Z]/.test(k)?k:e)};
  for(const x of S.index.all)if(x.file===d.file&&x.kind==='modifier')look(x.body);return found};
/* targets under more conditions: of all of a group those that meet them, any other only if it meets them */
const under=(l,conds)=>l.map(x=>x.how==='all'&&!x.nth||x.how==='beside'?{...x,where:[...(x.where||[]),...conds]}:{...x,meets:[...(x.meets||[]),...conds]});
/* The tasks on one side of a question about whom they are at (yes: those for whom it holds): what they do is for these alone */
const AT={ParamEntity:'param',AbilityTargetEntity:'aim',ProjectileHitEntity:'hit'};
function narrowed(at,c,yes,by){
  if(!isObj(c))return at;
  let out=at;
  for(const [a,k] of Object.entries(AT)){
    const about=x=>{const l=testsIn(x);return l.length>0&&l.every(t=>(t.on||t.of||{}).a===a&&t.k!=='other'&&!isObj(t.value))},l=(yes?(c.k==='and'?c.list:[c]).filter(about):about(c)?[not(c)]:[]).map(x=>JSON.parse(JSON.stringify(x).replaceAll('"a":"'+a+'"','"a":"ParamEntity"'))).filter(x=>!anyway(x));
    const had=k==='aim'?at.aim||[{how:'target',by}]:at[k];if(l.length&&had.length)out={...out,[k]:under(had,l)};
  }
  return out;
}
function targetsOf(t,at,by,order){
  /* several together, each by itself, also under a name */
  if(typeOf(t)==='TargetConcat')return (t.Targets||[]).flatMap(x=>targetsOf(x,at,by,order));
  const steps=typeOf(t)==='TargetSequence'?stepsIn(t):[t],named=steps.length&&typeOf(steps[0])==='TargetAlias'?defOf(steps[0].Alias):steps[0],several=isObj(named)&&(typeOf(named)==='TargetConcat'?[named]:typeOf(named)==='TargetSequence'?stepsIn(named):[]);
  if(several&&several.length&&typeOf(several[0])==='TargetConcat')return (several[0].Targets||[]).flatMap(x=>targetsOf({$type:'TargetSequence',Sequence:[x,...several.slice(1),...steps.slice(1)]},at,by,order));
  /* one that a task before has saved under a name (SetDynamicEntityParam) */
  const kept=steps.find(x=>typeOf(x)==='TargetMapDynamicEntityParam');if(kept)return at.saved.get(nameOf(kept.DynamicKey))||[{how:'lost',a:nameOf(kept.DynamicKey),by}];
  const w=whoOf(t),more={by};if(w.where)more.where=w.where;
  return partOf(w.a).flatMap(p=>{
    const own=p.sprites===undefined?more:{...more,sprites:p.sprites};
    const lent=aim=>aim?aim.map(x=>({...x,...(own.sprites===undefined?{}:{sprites:own.sprites}),...(own.where?{where:[...(x.where||[]),...own.where]}:{})})):[{how:'target',...own}],aimed=()=>lent(at.aim),one=at.aim&&at.aim.length===1&&at.aim[0].how==='target'&&!at.aim[0].where?at.aim[0]:null,beside=side=>[{how:'beside',...(side?{side}:{}),...(one?one.meets?{meets:one.meets}:{}:at.aim?{of:at.aim}:{}),...own}];
    const given=(l,a)=>l.length?l.map(x=>({...x,...(p.sprites===undefined?{}:{sprites:p.sprites})})):[{how:'lost',a,by}];
    switch(p.a){
      case 'AbilityTargetEntity':case 'AbilityTargetGroup':return aimed();
      case 'SkillTargetEntityList':return lent(at.skill);
      case 'AbilityTargetAdjoinEntity':return beside();
      case 'AbilityTargetLeftEntity':return beside('Left');
      case 'AbilityTargetRightEntity':return beside('Right');
      case 'AbilityTargetAndAdjoinEntity':return [...aimed(),...beside()];
      case 'ParamEntity':case 'ParamEntityList':return given(at.param,p.a);
      case 'ProjectileHitEntity':return given(at.hit,p.a);
      case 'ParamEntityAdjoinEntity':return [{how:'beside',of:at.param,by}];
      case 'ProjectileHitEntityAdjoinEntity':return [{how:'beside',of:at.hit,by}];
      case 'ModifierOwnerEntity':return [{how:'bearer',by}];
      /* the one a list of tasks is called with */
      case 'TemplateParamEntityList':return given(at.called||[],p.a);
    }
    if(/›/.test(p.a))return [{how:'lost',a:p.a,by}];
    const x=aliasOf(p.a),where=[...(x.where||[]),...(w.where||[])],sprites=p.sprites??x.sprites,take=w.take??x.take,sort=w.sort??p.sort??x.sort,shuffled=w.shuffled||p.shuffled||x.shuffled,nth=p.nth??w.nth??x.nth;
    const out={how:x.how||'all',by};if(!x.how)out.from=x.a;if(where.length)out.where=where;if(sprites!==undefined)out.sprites=sprites;
    /* some of them: the first ones by something they have or at random, else by where they stand */
    const {line,last}=ordered(ordered(x,p),w),place=n=>({...out,nth:n,...(last?{last}:{}),...(line?{line}:{})});
    if((sort||shuffled)&&(nth===1||shuffled&&nth||take)&&!x.how)return [{...out,how:'some',n:nth?1:take,...(sort?{sort}:{random:true})}];
    if(nth)return [place(nth)];
    if(!x.how&&take)return take>4?[{...out,how:'some',n:take}]:Array.from({length:take},(_,i)=>place(i+1));
    return [order&&!x.how&&(sort||line||last)?{...out,order:sort?{sort}:{line,last}}:out];
  });
}
/* one after the other: the first of a list without a mark that they get */
const inTurn=t=>t.how==='some'&&!t.random&&(t.where||[]).length>0&&t.where.every(c=>c.k==='not'&&c.of.k==='has');
/* how many a Retarget without a maximum goes through, where its tasks count them and stop at a number: [2, 3, 4], one or the other */
function counted(list){
  const up=new Set(),under=new Map(),look=o=>{
    if(Array.isArray(o))return o.forEach(look);if(!isObj(o))return;
    if(typeOf(o)==='SetDynamicValueByAddValue'&&numOf(o.AddValue)===1)up.add(keyOf(o.Key).hash);
    if(typeOf(o)==='PredicateTaskList'&&o.Predicate)for(const t of testsIn(condOf(o.Predicate)))if(t.k==='num'&&isSelf(t.on)&&typeof t.value==='number'&&(t.op==='<'||t.op==='≤'))under.set(t.hash,(under.get(t.hash)||new Set()).add(t.value+(t.op==='≤'?1:0)));
    for(const k in o)look(o[k]);
  };
  look(list);const n=[...up].flatMap(h=>[...(under.get(h)||[])]).sort((a,b)=>a-b);return n.length?n.length===1?n[0]:n:undefined;
}
/* those a Retarget runs its tasks for: where it takes only some, at random or the first ones of the list */
function retarget(o,at,by){
  const max=numOf(o.MaxNumber)||o.ByRandom&&counted(o.TaskList),cond=o.Predicate?condOf(o.Predicate):true;
  return targetsOf(o.TargetType,at,by,true).flatMap(({order={},...x})=>{
    const where=[...(x.where||[]),...(cond===true||cond===false?[]:(cond.k==='and'?cond.list:[cond]).filter(c=>!anyway(c)))],y={...x,where:where.length?where:undefined};
    if(x.how!=='all'||x.nth||!max)return [y];
    if(o.ByRandom)return [{...y,how:'some',n:max,random:true}];
    if(order.sort)return [{...y,how:'some',n:max,sort:order.sort}];
    return where.length||!(max<5)?[{...y,how:'some',n:max,...(order.line?{line:true,last:order.last}:{})}]:Array.from({length:max},(_,i)=>({...y,nth:i+1,...(order.last?{last:true}:{}),...(order.line?{line:true}:{})}));
  });
}
/* Two that differ in one condition, which holds for one and not for the other, are everybody; one that is among another's, on the same way, is said with it.
   Where only some are picked, what they have to meet is part of the choice and stays */
/* the branches that two ways have in common */
const shared=(a,b)=>{let i=0;while(i<a.length&&a[i]===b[i])i++;return a.slice(0,i)};
/* a target without where it is said */
const bare=o=>Array.isArray(o)?o.map(bare):isObj(o)?Object.fromEntries(Object.entries(o).filter(([k])=>k!=='by'&&k!=='way').map(([k,x])=>[k,bare(x)])):o;
function joined(list){
  const picks=x=>x.how==='some'||x.how==='aggro'||x.how==='taunt',base=({where,meets,way,by,...x})=>JSON.stringify(bare(picks(x)?{...x,where}:x)),conds=x=>[...(picks(x)?[]:x.where||[]),...(x.meets||[])].map(c=>JSON.stringify(c)),all=l=>l.length===1?JSON.parse(l[0]):{k:'and',list:l.map(c=>JSON.parse(c))};
  const without=(x,gone,way)=>{const {where,meets,...rest}=x,left=l=>(l||[]).filter(y=>!gone.includes(JSON.stringify(y))),w=left(where),m=left(meets);return {...rest,...(w.length?{where:w}:{}),...(m.length?{meets:m}:{}),way}};
  for(let i=0;i<list.length;i++)for(let j=0;j<list.length;j++){
    const a=list[i],b=list[j];if(i===j||base(a)!==base(b))continue;
    const ca=conds(a),cb=conds(b),more=cb.filter(c=>!ca.includes(c)),less=ca.filter(c=>!cb.includes(c));
    if(!less.length&&(a.way||[]).every((w,k)=>w===(b.way||[])[k])){return joined(list.filter(x=>x!==b))}
    if(less.length&&more.length===1&&JSON.stringify(not(all(less)))===more[0]){const one=without(a,less,shared(a.way||[],b.way||[]));return joined(list.flatMap(x=>x===a?[one]:x===b?[]:[x]))}
  }
  return list;
}
/* each target once, with what is common to the ways it is hit on */
function once(list){
  const by=new Map();
  for(const {way=[],odd,...x} of list){const k=JSON.stringify(bare(x)),had=by.get(k);if(!had)by.set(k,{...x,way,...(odd?{odd}:{})});else{had.way=shared(had.way,way);if(!odd)delete had.odd}}
  /* four places that are the four positions of a team are the whole team, also where some are counted from the other end */
  const team=l=>/^(AllEnemy|AllLightTeam)\b/.test(l[0].from)&&new Set(l.map(positionOf)).size===4;
  const places=new Map(),group=({nth,last,line,way,by,...x})=>JSON.stringify(x);for(const x of by.values())if(x.nth&&x.how==='all')places.set(group(x),[...(places.get(group(x))||[]),x]);
  const all=[...by.values()].flatMap(x=>{const l=x.nth&&x.how==='all'&&places.get(group(x));if(!l||l.length!==4||!team(l))return [x];const {nth,last,line,...rest}=x;return l[0]===x?[{...rest,way:l.map(y=>y.way).reduce(shared)}]:[]});
  return joined(all).map(({way,...x})=>way.length?{...x,way}:x);
}
/* A question about how many characters there are, for a full team: true, false, undefined: another question, or one that memosprites decide */
function fullTeam(c){
  if(!isObj(c))return undefined;
  if(c.k==='not'){const x=fullTeam(c.of);return x===undefined?x:!x}
  if(c.k==='and'||c.k==='or'){const l=c.list.map(fullTeam),stop=c.k==='or';return l.includes(stop)?stop:l.includes(undefined)?undefined:!stop}
  if(c.k!=='count'||c.where||c.of.where||c.of.nth||c.of.take||typeof c.value!=='number')return undefined;
  const x=aliasOf(c.of.a);if(!/^(AllEnemy|AllLightTeam)$/.test(x.a)||x.where||x.nth||x.take)return undefined;
  const l=(x.sprites===false?[4]:[4,5,6,7,8]).map(n=>holds(n,c.op,c.value));return l.every(Boolean)?true:l.some(Boolean)?undefined:false;
}
/* whether a question is if the enemy itself is taunted: true, false (if it is not), undefined: another one */
const tauntedIn=c=>{const no=isObj(c)&&c.k==='not',t=no?c.of:c;return isObj(t)&&t.k==='flag'&&isSelf(t.on)&&t.flags.length===1&&t.flags[0]==='Taunt'?!no:undefined};
/* the abilities that an ability starts */
const startedIn=(o,out=[])=>{if(Array.isArray(o))o.forEach(x=>startedIn(x,out));else if(isObj(o)){if(o.AbilityName)out.push(nameOf(o.AbilityName));for(const k in o)if(isObj(o[k])||Array.isArray(o[k]))startedIn(o[k],out)}return out};
/* what is new about a target: fields and choices in it, and in what the names in it stand for */
function newInTarget(t,out=new Set(),depth=0){
  for(const x of oddIn(t,!depth))if(!BEGINS.has(x))out.add(x);
  const look=o=>{if(Array.isArray(o))return o.forEach(look);if(!isObj(o))return;if(typeOf(o)==='TargetAlias')for(const n of namesOf(o.Alias)){const def=depth<6&&defOf(n);if(def)newInTarget(def,out,depth+1)}for(const k in o)look(o[k])};
  look(t);return out;
}
/* the lists of a task that carries out one of them: by a number, or by chance */
const oneOf=(o,n)=>n==='SwitchCaseByDynamicValue'?[...(o.CaseTaskList||[]).map(x=>x.TaskList),o.DefaultTaskList||[]]:n==='RandomConfig'&&(o.TaskList||[]).length>1?o.TaskList:null;
/* returns [target] of an enemy's abilities of these names; type: whom the skill is aimed at (TargetInfo.TargetType); marks: effect -> [target], who got
   it, for effects they put on somebody; hidden: tasks with a scrambled name that are at somebody, and others that are not known and hold some that count;
   more: does: [target], with the task, of all that they do to somebody besides damage; gone: the effects they take away; player: true where the player selects somebody */
function hitsOf(en,names,marks=new Map(),type,hidden=new Set(),more={does:[],gone:new Set()}){
  let out=[],forks=0;const seen=new Set(),base=configBase(en),own=new Set(startsOf(en).map(([n])=>n)),put=new Map(),side=new Map();
  const met=new Set(),running=[],aimedAt=(t,at,by)=>{const odd=[...newInTarget(t)];return targetsOf(t,at,by).map(x=>odd.length?{...x,odd:[...new Set([...(x.odd||[]),...odd])]}:x)};
  const visit=(name,at,depth)=>{
    /* one that starts itself again goes on from those it has hit */
    const key=JSON.stringify([name,at]);if(seen.has(key)||running.includes(name)||depth>12||seen.size>400)return;seen.add(key);met.add(name);running.push(name);
    for(const d of S.defs.get(name)||[]){
      const start=(o,at)=>{
        const odd=[...new Set([...at.odd,...oddOf(o)])];if(odd.length>at.odd.length)at={...at,odd};
        const s=nameOf(o.AbilityName),to=o.AbilityInherentTargetType||o.AbilityTarget;
        if(S.defs.has(s)&&(own.has(s)||S.defs.get(s).some(x=>x.file===d.file||base&&stem(x.file).startsWith(base))))visit(s,{...at,param:[],hit:[],called:undefined,given:true,aim:to?aimedAt(to,at,d.name):at.skill},depth+1);
      };
      const walk=(o,at)=>{
        if(Array.isArray(o))return o.forEach(x=>walk(x,at));if(!isObj(o))return;
        const n=typeOf(o),new_=KNOWN.has(n)&&(attacks(o)||acts(o)||n==='AddModifier')?oddOf(o):strange(n)&&acts(o)?[n]:[],asks=o.Predicate?[...oddIn(o.Predicate,true),...(n==='PredicateTaskList'?newKind(condOf(o.Predicate)).filter(t=>AT[(t.on||{}).a]).map(t=>t.type):[])]:[],got=t=>aimedAt(t,at,d.name).map(x=>{const odd=[...new Set([...(x.odd||[]),...at.odd,...new_])];return {...x,way:at.way,...(at.after?{after:true}:{}),...(odd.length?{odd}:{})}});let next=at;
        /* a task with two lists: on which side each is, unless it is known which one is done (cond): by whose ability it is, and in a full team */
        const asked=o.Predicate&&(o.SuccessTaskList||o.FailedTaskList)?condOf(o.Predicate):undefined,cond=asked===undefined||asks.length?undefined:ownCheck(asked,en,'self')??fullTeam(asked);
        const two=typeof cond!=='boolean'&&o.FailedTaskList&&(o.SuccessTaskList||o.TaskList),taunt=n==='PredicateTaskList'?tauntedIn(asked):undefined;if(two&&!side.has(o))side.set(o,taunt===undefined?++forks:'t');
        const way=yes=>two?{way:[...at.way,side.get(o)+(yes===(taunt!==false)?'+':'-')]}:{};
        if(n==='Retarget'||n==='RetargetList')next={...at,param:retarget(o,at,d.name)};
        /* the tasks of each step for another one at random (as the texts of the two skills that have it say) */
        else if(n==='RetargetPerSequence')next={...at,param:targetsOf(o.TargetType,at,d.name).map(x=>x.how==='all'?{...x,how:'some',n:1,random:true,each:true}:x)};
        else if(n==='SetDynamicEntityParam')at.saved.set(nameOf(o.DynamicKey),aimedAt(o.ParamTargetType,at,d.name));
        else if(n==='AddDynamicEntityParam')at.saved.set(nameOf(o.DynamicKey),[...(at.saved.get(nameOf(o.DynamicKey))||[]),...aimedAt(o.ParamTargetType,at,d.name)]);
        else if(/Projectile/.test(n)&&o.TargetType)next={...at,hit:retarget(o,at,d.name)};
        /* a task that is not known: for whom its tasks are, it does not tell */
        else if(strange(n)&&acts(o))next={...at,param:[],hit:[],called:undefined};
        if(new_.length||(next!==at||asks.length)&&acts(o)){const odd=[...new Set([...at.odd,...new_,...(o.TargetType?newInTarget(o.TargetType):[]),...asks])];if(odd.length)next={...next,odd}}
        if(attacks(o)){const to=o.TargetType?[o.TargetType]:Object.values(o).filter(x=>/^Target/.test(typeOf(x)));out.push(...(to.length===1?got(to[0]):[{how:'lost',a:n,by:d.name,way:at.way,...(at.odd.length?{odd:at.odd}:{})}]))}
        if(/^[A-Z]{11}$/.test(n)&&!attacks(o)&&Object.values(o).some(x=>/^Target/.test(typeOf(x))&&!isSelf(whoOf(x)))||strange(n)&&acts(o))hidden.add(n);
        /* it may do anything with what it names */
        if(strange(n))for(const m of touches(o).names){
          const all=S.defs.get(m)||[],l=all.filter(x=>x.file===d.file||own.has(m)||base&&stem(x.file).startsWith(base)),odd=[...new Set([...at.odd,n])],lost=[{how:'lost',a:n,by:d.name}];if(!all.length||!l.length&&all[0].kind!=='modifier')continue;
          if(all[0].kind==='modifier')put.set(m,[...(put.get(m)||[]),...lost.map(x=>({...x,way:at.way,odd}))]);else visit(m,{...at,param:[],hit:[],called:undefined,given:true,aim:lost,odd},depth+1);
        }
        if(strange(n))for(const l of d.body.TaskListTemplate||[])if(l&&touches(o).names.has(l.Name))walk(l.TaskList,{...at,param:[],hit:[],called:undefined,odd:[...new Set([...at.odd,n])]});
        const those=!o.TargetType||attacks(o)?[]:o.MaxTargetCount===undefined?got(o.TargetType):got(o.TargetType).map(x=>x.how==='all'&&!x.nth?{...x,how:'some',n:numOf(o.MaxTargetCount),random:true}:x);
        if(DOES.has(n)||strange(n))more.does.push(...those.map(x=>({...x,task:n})));if(n==='RemoveModifier')more.gone.add(nameOf(o.ModifierName));if(n==='TurnInsertAction'&&playersChoice(o.TargetType,d.file))more.player=true;
        if(n==='AddModifier'&&isObj(o.ModifierName)){const m=nameOf(o.ModifierName),l=those.filter(x=>(x.odd&&x.how==='lost'||!/^(lost|given|bearer|attacker)$/.test(x.how))&&!(x.how==='all'&&/^(Caster|LevelEntity)$/.test(x.from)));if(l.length)put.set(m,[...(put.get(m)||[]),...l])}
        if(n==='TriggerAbility'||n==='TurnInsertAbility')start(o,at);
        /* several at once, each by somebody; of others only what the enemy itself does */
        if(n==='TriggerParallelAbility')for(const x of o.ParallelAbilityList||[])if(isSelf(whoOf(x.TargetType)))start(x,at);
        for(const x of included(o,d.body)){const l=o.ParamTarget&&aimedAt(o.ParamTarget,next,d.name),to=l?{...next,param:l,called:l}:next;if(x.own)walk(x.own.TaskList,to);else visit(x.name,to,depth+1)}
        const on=yes=>n==='PredicateTaskList'?narrowed(next,asked,yes,d.name):next;
        /* one of several lists, each on a way of its own: the first, or else the second, … */
        const lists=oneOf(o,n);
        if(lists){if(!side.has(o))side.set(o,lists.slice(1).map(()=>++forks));const nos=side.get(o);lists.forEach((l,i)=>walk(l,{...next,way:[...at.way,...nos.slice(0,i).map(x=>x+'-'),...(i<nos.length?[nos[i]+'+']:[])]}));return}
        for(const k in o){if((k==='Modifiers'||k==='TaskListTemplate')&&o===d.body||k==='Predicate'||cond===false&&k==='SuccessTaskList'||cond===true&&k==='FailedTaskList')continue;walk(o[k],k==='SuccessTaskList'||k==='TaskList'?{...on(true),...way(true)}:k==='FailedTaskList'?{...on(false),...way(false),...(n==='Retarget'&&next.param.length&&next.param.every(inTurn)?{after:true}:{})}:next)}
      };
      walk(d.body,{...at,aim:aimIn(d,at)});
    }
    running.pop();
  };
  /* the first of a skill's abilities, and those that none of them starts: the others are told by what starts them whom they are aimed at */
  const saved=new Map(),aim=groupAim(type),first=(n,i)=>{if(!met.has(n))visit(n,{param:[],hit:[],way:[],aim,skill:aim,saved,given:i===0,odd:[]},0)},begun=new Set(names.slice(1).flatMap(n=>(S.defs.get(n)||[]).flatMap(d=>startedIn(d.body)).filter(x=>x!==n)));
  if(names.length)first(names[0],0);for(const n of names)if(!begun.has(n))first(n);names.forEach(n=>first(n));
  for(const [m,l] of put){const yet=c=>!(c.k==='not'&&c.of.k==='has'&&c.of.name===m),free=x=>{const {where,meets,...rest}=x,w=x.how==='some'?where||[]:(where||[]).filter(yet),n=(meets||[]).filter(yet);return {...rest,...(w.length?{where:w}:{}),...(n.length?{meets:n}:{})}};marks.set(m,[...(marks.get(m)||[]),...l.filter(x=>!(x.where||[]).some(c=>c.k==='has'&&c.name===m)).map(free)])}
  const known=out.filter(x=>x.how!=='given');return once(known.length?known:out);
}

/* ----- Taunt -----
   (user, 2026-12-24: a column that says for each skill whether Taunt counts or is ignored) An enemy that is taunted can only aim at the one who taunts:
   TargetSelectRestrict in the effect, with TargetSelectRestrictType EnemySelect, so for skills at one character. Whether that decides whom a skill hits, or
   where it deals no damage, whom it does something else to (DOES):
     aim   it goes to the one it is aimed at, or those next to it          pick  its abilities choose by themselves, a taunter first (TargetFetchByTauntAndAggro)
     part  a taunter gets some of it, the rest is chosen without asking for one          no   all of it is: at random, by place, by what somebody has
     you   the player selects somebody                  ?     whom it goes to is not known
     undefined: it goes to everybody, to itself or to its own side, or nobody was found that it goes to */
const DOES=new Set(['AddModifier','DispelStatus','ModifySPNew','ModifySpecialSP','ModifyActionDelay','SetActionDelay','HealHP','ModifyShield','ModifyShieldMax','TriggerModifierCustomEvent']);
const THEIRS=/^(AllEnemy|AllLightTeam|AllLightAvatar|AllUnselectable)/,OTHERS=/^(AllTeamMember|AllDarkTeam|AllTeammate|Caster|TargetFetchCaster$|LastSummonMonsters|BattleEvent)/;
/* whether something is on each of the ways that a skill can take: [the way it is on] */
const everyWay=ways=>{if(ways.some(w=>!w.length))return true;if(!ways.length)return false;const f=ways[0][0].slice(0,-1);return ['+','-'].every(x=>everyWay(ways.filter(w=>!w.includes(f+(x==='+'?'-':'+'))).map(w=>w.filter(y=>y!==f+x))))};
const otherWay=(a,b)=>a.some(x=>b.includes(x.slice(0,-1)+(x.endsWith('+')?'-':'+')));
/* whether something is made to act in which the player selects a character: a battle event of the kind SelectAvatar, by the name it got where it was made */
function playersChoice(t,file){
  const name=typeOf(t)==='TargetFetchUniqueNameEntity'&&t.UniqueName;if(!name)return false;
  const named=x=>typeOf(x)==='SetTargetUniqueName'&&(isObj(x.UniqueName)?x.UniqueName.RawString:x.UniqueName)===name,ids=new Set();
  const look=o=>{if(Array.isArray(o))return o.forEach(look);if(!isObj(o))return;if(typeOf(o)==='CreateBattleEvent'&&(o.OnBattleEventCreate||[]).some(named))ids.add(numOf(o.EventID));for(const k in o)look(o[k])};
  for(const x of S.index.all)if(x.file===file)look(x.body);
  return S.ents.some(e=>e.group==='Battle Events'&&ids.has(e.id)&&(e.cfgRow||{}).EventSubType==='SelectAvatar');
}
/* hits: [target], what it hits or marks; does: [target], what else it does to somebody, which is no choice where each gets it by what they have; type: whom it is
   aimed at; own: the marks that are the skill's own, with whom it puts them on */
function tauntIn(hits,does,type,own){
  const said=new Set();let lost=false,strange=false;
  const go=(x,from,quiet)=>{
    /* what it does only while it is not taunted */
    if((x.way||[]).includes('t-'))return;
    if(/^AbilityTarget/.test(x.from))return go({...x,how:'target',from:undefined},from,quiet);
    /* parts, conditions or groups that are not known here: nothing is said. Without damage it does not matter where it is about others, or who of a group has something */
    const odd=x.odd||[],asks=(x.where||[]).some(c=>newKind(c).length);
    if(odd.length||asks||!quiet&&x.from&&!THEIRS.test(x.from)&&!OTHERS.test(x.from)){if(!quiet||x.how!=='bearer'&&!OTHERS.test(x.from)&&(x.how!=='all'||odd.some(k=>/^Target/.test(k))))strange=true}
    /* a kind of target that is not known (TargetCompute: all but some) */
    else if(/^Target(?!Compute)/.test(x.from)&&!OTHERS.test(x.from))strange=true;
    else if(x.how==='beside'&&x.of)x.of.forEach(y=>go(y,from,quiet));
    else if(x.how==='target'||x.how==='beside'){if(type==='EnemySelect')said.add('aim');else if(type!=='FriendSelect')lost=true}
    else if(x.how==='taunt'||x.how==='aggro')said.add('pick');
    else if(x.how==='attacker')said.add('no');
    else if(!x.from)lost=true;
    else if(THEIRS.test(x.from)&&!(x.where||[]).some(c=>c.k==='team'&&c.enemy)){
      /* those with a mark of its own are the ones it was put on; all without it are the others, so everybody else. That somebody is of a side is no choice */
      const at=x.way||[],where=(x.where||[]).filter(c=>c.k!=='team'&&!(c.k==='not'&&own.has(c.of.name))),marks=where.filter(c=>c.k==='has'&&own.has(c.name)&&!from.includes(c.name));
      for(const c of marks){
        const l=own.get(c.name).filter(y=>!otherWay(y.way||[],at));l.forEach(y=>go(y,[...from,c.name],quiet));
        /* where the skill does not put it, those who have it got it from something else (Ichor Memosprite: the one that the player selected) */
        if(!quiet&&!everyWay(l.map(y=>(y.way||[]).filter(w=>!at.includes(w)))))said.add('no');
      }
      if(marks.length)return;
      /* one after another is everybody, too */
      if(x.how==='all'?x.nth||where.length&&!quiet:x.random||x.sort||!quiet&&!inTurn(x))said.add('no');
    }
  };
  hits.forEach(x=>go(x,[],false));
  /* without damage it is enough that somebody is known to get something; in a skill at one character nobody is told, too */
  const sure=!does.length;does.forEach(x=>go(x,[],true));if(strange)return 'new';if(lost&&(sure||!said.size&&type==='EnemySelect'))return '?';
  const yes=said.has('aim')||said.has('pick');
  return yes&&said.has('no')?'part':said.has('aim')?'aim':yes?'pick':said.has('no')?'no':undefined;
}

/* ----- for the build: what a page needs that the browser would need hundreds of files for (piece ai/<n>) -----
   {files: the AI files by name, hits: skill -> [target], marked: a skill without damage -> [target], marks: effect -> [target], who gets it, list: [{name, kind, what: [{k, …, only}], only: the
   variants that have it, other: whether it is another enemy's}], begins: [{only: variants (undefined: all others), at: [{phase, nums: hash ->
   [value; null: as it was; '?': by a formula], by: hash -> ability, has: effect -> whether, each: how many actions a turn (null: cannot be told)}]}], acts: effect
   that gives further actions -> how many a turn has with it, hidden: a skill without damage -> tasks in it that may be anything (hitsOf), taunt: a skill -> what
   Taunt means for it (tauntIn), besides: one without damage or anything known that goes to somebody chosen -> its other tasks at such ones, ownMarks: a skill -> its
   own marks -> [target], where these are fewer than in marks, fresh: a file -> what is not known in it (newIn), lost: hash -> what stands in for a first value that is left out (usualFirst), scores:
   group -> definition, names: effect -> its status row, targets: name -> {def, file}, what the names of targets in all this stand for} */
const filesOf=en=>[...new Set([en.template&&en.template.AIPath,en.aiPath,...(en.variants||[]).map(v=>v.OverrideAIPath)].filter(Boolean).map(stem))];
function aiPiece(en,statusOf){
  const files={};for(const n of filesOf(en))if(S.ai.has(n))files[n]=S.ai.get(n).d;
  if(!Object.keys(files).length)return null;
  const base=configBase(en),cfg=en.config&&S.configs.get(en.config),skills=cfg&&cfg.d.SkillList||[],lists=Object.values(files).map(d=>decisionsOf(d,base)),asked=askedOf(lists),{found,moves}=changesOf(en,asked);
  const phases=Math.max(phasesOf(en),...lists.flat().flatMap(d=>[d.cond,...condsOf(d.tree)]).flatMap(c=>testsIn(c)).filter(t=>t.k==='phase'&&!t.on&&typeof t.value==='number').map(t=>t.op==='>'?t.value+1:t.value));
  /* variants with the same beginnings together */
  const same=new Map(),brief=x=>({phase:x.phase,nums:Object.fromEntries([...x.state.nums].filter(([h])=>asked.nums.has(h)).map(([h,l])=>[h,l.map(n=>n===undefined?'?':n)])),by:Object.fromEntries([...x.state.by].filter(([h])=>asked.nums.has(h))),has:Object.fromEntries([...x.state.has].filter(([m,on])=>on!==undefined&&(asked.effects.has(m)||asked.aim.has(m)))),each:x.each});
  const variants=en.variants&&en.variants.length?en.variants:[en.row];
  for(const r of variants){const l=[...new Map(beginsOf(en,r,moves,phases).map(x=>brief(x)).map(x=>[JSON.stringify({...x,by:0}),x])).values()],k=JSON.stringify(l);if(!same.has(k))same.set(k,{at:l,ids:[]});same.get(k).ids.push(r.MonsterID)}
  const begins=[...same.values()].sort((a,b)=>b.ids.length-a.ids.length).map((x,i)=>({only:i?x.ids:undefined,at:x.at}));
  const acts={};for(const m of [...found.map(x=>x.what).filter(w=>w.k==='again').map(w=>w.name),...lists.flat().flatMap(d=>endsOf(d.tree)).flatMap(e=>e.mods.map(m=>m.name)).filter(m=>givesMore(m))]){const n=actionsWith(m);if(n)acts[m]=n}
  const hits={},marks=new Map(),quiet=[],hidden={},seen=[];
  for(const s of skills)if(s.UseType!=='Passive'){
    const names=[s.EntryAbility,...(cfg.d.SkillAbilityList||[]).filter(x=>x.Skill===s.Name).flatMap(x=>x.AbilityList||[])].filter(Boolean),type=(s.TargetInfo||{}).TargetType,own=new Map(),odd=new Set(),more={does:[],gone:new Set()},l=hitsOf(en,names,own,type,odd,more);
    if(l.length)hits[s.Name]=l;else{quiet.push([s.Name,own]);if(odd.size)hidden[s.Name]=[...odd]}
    seen.push({name:s.Name,type,own,l,odd,...more});
    for(const [m,x] of own)marks.set(m,[...(marks.get(m)||[]),...x]);
  }
  /* one entry for each ability, effect or task list, with all that it does */
  const by=new Map(),add=(name,kind,what,how,other)=>{
    if(!by.has(name))by.set(name,{name,kind,what:[],only:how&&how.only,other});const x=by.get(name),bare=({odd,...w})=>JSON.stringify(w),had=x.what.find(y=>bare(y)===bare(what));
    /* what is so on a way without anything new is so */
    if(!(how&&how.only))x.only=undefined;if(!had)x.what.push(what);else if(!what.odd)delete had.odd;
  };
  for(const x of found){
    const ids=variants.filter(r=>!x.when.some(c=>ownCheck(c,en,x.state,r)===false)).map(r=>r.MonsterID);
    if(ids.length)add(x.by,x.kind,ids.length<variants.length?{...x.what,only:ids}:x.what,x.how);
  }
  for(const x of namedChanges().get(en.key)||[])if(asked.nums.has(x.what.hash)||x.what.k==='again')add(x.by,x.kind,x.what,null,true);
  /* the marks that a choice of targets goes by, and the names of all effects in this */
  const wanted=new Set([...asked.effects,...asked.aim]),names={},see=t=>{for(const c of t.where||[])for(const x of testsIn(c))if(x.name)wanted.add(x.name);(t.of||[]).forEach(see)};Object.values(hits).flat().forEach(see);
  const kept={};for(const n of wanted)if(marks.has(n)){kept[n]=once(marks.get(n));kept[n].forEach(see)}
  /* whom a skill without damage marks: those with the game's own mark for a skill's targets, or with one that targets are chosen by */
  const marked={};for(const [name,own] of quiet){const l=once(own.get('MCommon_SkillTarget')||[...own].filter(([m])=>Object.hasOwn(kept,m)).flatMap(([,x])=>x));if(l.length){marked[name]=l;l.forEach(see)}}
  /* the marks that are a skill's own: it takes them away itself, or no other skill puts them on anybody. ownMarks: where that is less than what all skills together
     put them on */
  const taunt={},besides={},ownMarks={};
  for(const {name,type,own,l,odd,does,gone,player} of seen){
    const mine=new Map([...own].filter(([m,x])=>x.length&&(gone.has(m)||!seen.some(y=>y.own!==own&&(y.own.get(m)||[]).length))));
    for(const [m,x] of mine)if(kept[m]&&gone.has(m)){const part=once(x);if(JSON.stringify(part.map(bare))!==JSON.stringify(kept[m].map(bare))){(ownMarks[name]=ownMarks[name]||{})[m]=part;part.forEach(see)}}
    const other=l.length?[]:does.filter(x=>DOES.has(x.task)),found=tauntIn(l.length?l:marked[name]||[],other,type,mine),t=!l.length&&odd.size||found==='new'?'?':player&&(!found||found==='?')?'you':found;if(t)taunt[name]=t;
    /* without damage or anything known that goes to somebody chosen: tasks that are not known here may do something to one */
    const rest=t&&t!=='you'||l.length?[]:does.filter(x=>!DOES.has(x.task)&&tauntIn([],[x],type,mine));if(rest.length)besides[name]=[...new Set(rest.map(x=>x.task))];
  }
  /* abilities that pick some of the targets by themselves; not one after the other until all were hit */
  const alone=t=>t.how==='lost'&&!!t.odd||t.how==='some'&&!inTurn(t)||t.how==='aggro'||t.how==='taunt'||!!t.nth,picks=t=>[...(alone(t)?[t]:[]),...(t.of||[]).flatMap(picks)];
  for(const l of [...Object.values(hits),...Object.values(kept)])for(const t of l)for(const {by:name,...x} of picks(t))add(name,((S.defs.get(name)||[])[0]||{}).kind,{k:'pick',aim:true,...x},{});
  for(const n of wanted){const r=statusOf&&statusOf.get(n);if(r&&r.StatusName)names[n]=r.StatusName}
  const lost={};if(cfg)for(const h of listedOnly(cfg.d,givenOf(en)))if(asked.nums.has(h))lost[h]=usualFirst(h,Object.keys(files));
  const scores={};for(const s of skills)for(const g of (s.ComplexSkillAI||{}).Groups||[])if(g.GroupName&&S.aiScores.has(g.GroupName))(scores[s.Name]=scores[s.Name]||[]).push(S.aiScores.get(g.GroupName));
  const fresh={};for(const [n,d] of Object.entries(files)){const l=newIn(d);if(l.length)fresh[n]=l}
  const out={files,hits,hidden,taunt,besides,marked,marks:kept,ownMarks,list:[...by.values()],begins,lost,acts,scores,names,fresh};
  /* the names of targets in these, and in whom its skills can be aimed at; and those in their definitions */
  const targets={},look=o=>{
    if(Array.isArray(o))return o.forEach(look);if(!isObj(o))return;
    for(const k of ['Alias','a','from'])if(typeof o[k]==='string')for(const n of namesOf(o[k]))if(S.aliases.has(n)&&!Object.hasOwn(targets,n)){const {def,file}=S.aliases.get(n);targets[n]={def,file};look(def)}
    for(const k in o)look(o[k]);
  };
  look(out);skills.forEach(s=>look(s.TargetInfo));
  return {...out,targets};
}
/* what is not known here in all that a piece says, for the update script (tools/update_data.mjs) */
function newInPiece(p){
  const out=new Set([...Object.values(p.hidden).flat(),...Object.values(p.fresh).flat().map(([x])=>x)]);
  const look=o=>{if(Array.isArray(o))o.forEach(look);else if(isObj(o)){(o.odd||[]).forEach(x=>out.add(x));if(o.k==='odd')out.add(o.type);for(const k in o)look(o[k])}};
  look([p.hits,p.marked,p.marks,p.list]);return [...out].sort();
}
/* numbers that abilities set on another enemy by its own name (Irontomb's on its two parts): the enemy's key -> [{by, kind, what}] */
function namedChanges(){
  const key='aiNamed';if(S.idx.has(key))return S.idx.get(key);
  const out=new Map(),mons=S.ents.filter(e=>e.group==='Monsters'&&e.config),full=e=>e.config.replace('_Config',''),known=new Map(),ids=c=>c.list?c.list.flatMap(ids):c.k==='is'&&typeof c.id==='number'?[c]:[];
  /* whom a name stands for: enemies whose config has this name, and those whose IDs are in its definition, as [enemy, what else its config's name has] */
  const named=n=>{
    if(!known.has(n)){const b=n.replace(/_Self$/,''),def=defOf(n),l=def?(whoOf(def).where||[]).flatMap(ids):[];
      known.set(n,mons.filter(e=>configBase(e)===b||l.some(c=>c.versions?c.id===Math.floor(e.id/10):c.id===e.id||(e.variants||[]).some(r=>r.MonsterID===c.id))).map(e=>[e,full(e).startsWith(b)?full(e).slice(b.length):'']))}
    return known.get(n)};
  const found=new Map(),fits=(file,x)=>!!x&&(stem(file).replace('_Ability','')+'_').includes(x+'_');
  for(const d of S.index.all){
    if(!/\/Monster\//.test(d.file))continue;
    const walk=o=>{
      if(Array.isArray(o))return o.forEach(walk);if(!isObj(o))return;
      if(o.TargetType){const n=typeOf(o),m=/^(Add|Remove)Modifier$/.test(n)&&isObj(o.ModifierName)?nameOf(o.ModifierName):'',what=setOf(o)?{k:'step',...setOf(o)}:givesMore(m)?{k:'again',add:n==='AddModifier',name:m,each:actionsWith(m)}:null;
        if(what)for(const p of new Set(namesOf(whoOf(o.TargetType).a)))if(named(p).length){if(!found.has(p))found.set(p,[]);found.get(p).push({by:d.name,kind:d.kind,what,file:d.file})}}
      for(const k in o)if(!(k==='Modifiers'&&o===d.body))walk(o[k]);
    };
    walk(d.body);
  }
  /* Several versions of an enemy have one name. A version goes with the files that have its own ending (the "_RS" one with "…_00_RS_Ability"), or,
     where there are none, with those that have no version's */
  for(const [p,list] of found){const l=named(p),plain=list.filter(x=>!l.some(([,end])=>fits(x.file,end)));
    for(const [e,end] of l){const own=list.filter(x=>fits(x.file,end)),mine=(own.length?own:plain).filter(x=>!stem(x.file).startsWith(configBase(e)));if(mine.length)out.set(e.key,[...(out.get(e.key)||[]),...mine.map(({file,...x})=>x)])}}
  S.idx.set(key,out);return out;
}

export {aiPiece, newInPiece};
