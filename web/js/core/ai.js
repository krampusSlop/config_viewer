/* How enemies choose what to do: which skill comes next, and whom it is aimed at (user, 2026-12-23: "target priority stuff … default order lists of
   abilities (that can get overridden by something else)"). Pages: ui/aitabs.js and ui/aifile.js, in the words of ui/ai.js. No game text says any of
   this; it is read from
     Config/ConfigAI/…             the file an enemy's template names (AIPath) or its variant (OverrideAIPath): this file reads it, for the pages too
     MonsterTemplateConfig         AISkillSequence, a plain list of skills, which one kind of file goes by (variant: OverrideAISkillSequence)
     the config file               SkillList: whom each skill can aim at (TargetInfo), and scores for choosing one (ComplexSkillAI)
     its abilities                 what they set that the file asks for, whom they hit, where the order begins: core/aiscan.js, only for the build
     TargetAliasConfig             what the general names of targets stand for; those of one enemy are defined in the file of its abilities
                                   (GlobalTargetAlias), all in S.aliases
   How a file works: a list of decisions, some in groups, each with conditions, a score and tasks. The first one with the highest score
   whose conditions are met is carried out (scoreOf). That the highest wins, and the first at a tie, is concluded: no file says it, but where two
   decisions fit at once, the stricter one stands first or has the higher score. A condition that is not met always rules a decision out: none
   of the files gives it another score (FailedScore).
   Most files count: a number (AIFlag, …) says which step it is, each decision is for one, and sets the next. Which number that is, is
   found by what a file does with it, not by name.

   Conditions here, made from the game's predicates (condOf): {k:'and'|'or', list}, {k:'not', of}, or one test:
     num    a number of the enemy (name, hash) or of another (on), op, value        phase  its phase, op, value
     has    on: a modifier (name)       flag  on: a behaviour flag (list)           hp     on: HP ratio, op, value
     count  how many of (of) there are, with (where), op, value                     bp     the team's Skill Points, op, value
     layers on: stacks or turns (what) of a modifier, op, value                     chance one in …; other: type and its fields
     more   how many further actions of the enemy follow in this turn (OneMore), op, value
   Targets (whoOf): {a: alias, where: [cond], nth, last, line: counted in the order they stand in, take: only so many of them, shuffled: in random
   order, sort: [who comes first]}. */
import {isObj, short, stem, decode, evaluate, stableHash} from './decode.js';
import {S} from './state.js';
import {configBase} from './scans.js';
import {need} from './remote.js';

/* ----- values and names ----- */
/* a fixed number, or the value itself where it is a formula */
const numOf=v=>{if(v===undefined||v===null)return undefined;if(typeof v==='number')return v;if(!isObj(v))return v;if(v.IsDynamic===true){const x=evaluate(v,new Map());return x===undefined?v:x}
  return 'FixedValue' in v?numOf(v.FixedValue)??0:'Value' in v?v.Value:'IsDynamic' in v?0:v};
/* {Value: name} or {Hash: n}: the name, and the hash that files know it by */
const keyOf=v=>typeof v==='string'?{name:v,hash:stableHash(v)}:isObj(v)&&typeof v.Value==='string'?{name:v.Value,hash:stableHash(v.Value)}:{name:undefined,hash:isObj(v)?v.Hash:undefined};
const nameOf=v=>{const k=keyOf(v);return k.name??S.names.get(k.hash)??'h'+k.hash};
const OPS={Equal:'=',NotEqual:'≠',Greater:'>',GreaterEqual:'≥',Less:'<',LessEqual:'≤'},opOf=o=>OPS[o.CompareType||'Equal']||o.CompareType;
const REVERSE={'=':'≠','≠':'=','>':'≤','≤':'>','≥':'<','<':'≥'};
const holds=(a,op,b)=>op==='='?a===b:op==='≠'?a!==b:op==='>'?a>b:op==='≥'?a>=b:op==='<'?a<b:a<=b;
const typeOf=o=>short((o||{}).$type||'');

/* The choices that some fields of conditions and targets have: another one is new, and nothing is guessed about it (core/aiscan.js KNOWN) */
const CHOICES={CompareType:Object.keys(OPS),ContainType:['And'],ValueType:['Layer','LifeTime'],AliveStateMask:['Bit_Alive','Mask_AliveOrLimbo'],Mask:['Bit_Alive','Mask_AliveOrLimbo'],IndexType:['First','IndexStrict','Last'],Team:['TeamLight','TeamDark'],
  ComposeType:['ByAnd','ByOr'],PropertyStrategy:['Max','Min','MaxRatio','MinRatio'],ScoreEvaluatorType:['DefaultDSE'],SetMode:['Inc']};
/* a choice that is not known, or without what it is about: nothing can be said about such a block */
const ABOUT={ByCompareDynamicValue:'DynamicKey',ByCompareModifierValue:'ModifierName',ByIsContainModifier:'ModifierName',ByCheckCustomValueBool:'Key'};
const newChoices=o=>Object.keys(o).filter(f=>typeof o[f]==='string'&&Object.hasOwn(CHOICES,f)&&!CHOICES[f].includes(o[f]));
const unclear=o=>newChoices(o).length>0||Object.hasOwn(ABOUT,typeOf(o))&&o[ABOUT[typeOf(o)]]===undefined;

/* ----- targets ----- */
/* the steps of a target, one after another; a target in it that is such a list itself counts as its steps */
const stepsIn=t=>(t.Sequence||[]).flatMap(x=>typeOf(x)==='TargetSequence'?stepsIn(x):[x]);
/* who comes first, by the kind of sorting: [by, its field] */
const SORTS={TargetSortByProperty:['stat','PropertyType'],TargetSortByModifierStatusCount:['effects','BuffStatus'],TargetSortByModifierValue:['stacks','ModifierName'],TargetSortMonsterRank:['rank'],TargetSortByActionOrder:['turn'],TargetSortByAITag:['tag','AITagKey']};
/* a target as {a, where, nth, last, line, take, shuffled, sort}; a is the file's own expression */
function whoOf(t){
  if(!isObj(t))return {a:'Caster'};
  const n=typeOf(t);
  if(n==='TargetAlias')return {a:t.Alias||'Caster'};
  if(n==='TargetSequence'){
    const out={a:'Caster',where:[]};
    for(const x of stepsIn(t)){const m=typeOf(x);
      if(unclear(x))out.a+=' › '+m;
      else if(m==='TargetAlias')out.a=x.Alias;
      else if(m==='TargetConcat')out.a=whoOf(x).a;
      else if(m==='TargetFilter'){const c=x.Predicate?condOf(x.Predicate):true;out.where.push(...(c.k==='and'?c.list:[c]).filter(y=>y!==true&&!anyway(y)))}
      else if(m==='TargetSortByFormation'){out.line=true;out.last=!!x.HighestFirst}
      else if(m==='TargetIndex'){out.nth=(Number(numOf(x.IndexValue))||0)+1;if(x.IndexType==='Last'){out.nth=1;out.last=!out.last}}
      else if(m==='TargetTake')out.take=numOf(x.Count)??0;
      else if(m==='TargetShuffle')out.shuffled=true;
      /* those alive: they are meant anyway */
      else if(m==='TargetFilterAliveState')continue;
      else if(SORTS[m]){const [by,k]=SORTS[m],what=x[k];(out.sort=out.sort||[]).push({by,what:isObj(what)?nameOf(what):what,low:x.HighestFirst?undefined:true})}
      else out.a+=' › '+m;
    }
    if(!out.where.length)delete out.where;return out;
  }
  if(n==='TargetConcat')return {a:(t.Targets||[]).map(x=>whoOf(x).a).join(' + ')};
  const id=n==='TargetFetchUniqueNameEntity'&&t.UniqueName;
  return {a:id?(isObj(id)?nameOf(id):id):n};
}
const isSelf=w=>w===undefined||w.a==='Caster'&&!w.where;
/* what holds for a target anyway: that it is alive and can be aimed at, and has nothing that only a stage gives */
const anyway=c=>c.k==='hp'&&c.op==='>'&&c.value===0||c.k==='not'&&c.of.k==='has'&&/^StageAbility_/.test(c.of.name)||c.k==='count'&&c.of.a==='ParamEntity'&&!c.of.where&&!c.where&&c.op==='≥'&&c.value===1||c.k==='not'&&c.of.k==='unselectable'&&(c.of.on||{}).a==='ParamEntity';

/* the names in an expression like "AllLightTeam.RemoveServant + Caster" */
const namesOf=a=>String(a).split(/\s*[+|-]\s*/).map(x=>x.split('.')[0]).filter(Boolean);
/* The position in a team of four that a place in a list of characters is. In battle a team stands from position 4 on the left to position 1 on the right
   (seen in game by the user: "Starting from the leftmost target", Furiae Praetor's first attack, hits 4, 3 and 2). A list without an order of its own
   goes in team order (concluded: what an event gives "the first character in the team lineup" goes to the first of such a list) */
const positionOf=({nth,line,last})=>(line?!last:!!last)?5-nth:nth;

/* ----- conditions ----- */
/* An enemy with OneMore acts again in the same turn, as often as it lasts (LifeTime, in actions). So "has OneMore" and "OneMore lasts 2" are tests
   on one number: how many more actions follow this one */
const ONE_MORE='OneMore';
const not=c=>c===true?false:c===false?true:c.k==='not'?c.of:c.op&&c.k!=='other'?{...c,op:REVERSE[c.op]}:{k:'not',of:c};
function join(k,list){
  /* k: 'and' | 'or'; flat, without what is certain, and each once */
  const out=[],seen=new Set(),stop=k==='or';
  for(const c of list){if(c===stop)return stop;if(typeof c==='boolean')continue;for(const x of c.k===k?c.list:[c]){const s=JSON.stringify(x);if(!seen.has(s)){seen.add(s);out.push(x)}}}
  return !out.length?!stop:out.length===1?out[0]:{k,list:out};
}
/* what those that are counted have to be, but for what holds anyway */
const beyond=p=>{const c=p?condOf(p):true;return c===true||anyway(c)?undefined:c};
function condOf(p){
  if(!isObj(p))return true;
  const n=typeOf(p),on=p.TargetType?whoOf(p.TargetType):undefined,who=isSelf(on)?undefined:on,by=c=>p.Inverse?not(c):c;
  if(!unclear(p))switch(n){
    case 'ByAnd':return by(join('and',(p.PredicateList||[]).map(condOf)));
    case 'ByAny':return by(join('or',(p.PredicateList||[]).map(condOf)));
    case 'ByNot':return by(not(condOf(p.Predicate)));
    case 'ByCompareDynamicValue':{const k=keyOf(p.DynamicKey);return by({k:'num',name:nameOf(p.DynamicKey),hash:k.hash,on:who,op:opOf(p),value:numOf(p.CompareValue)??0})}
    case 'ByCompareMonsterPhase':return by({k:'phase',on:who,op:opOf(p),value:numOf(p.CompareValue)??0});
    case 'ByIsContainModifier':{const name=nameOf(p.ModifierName);return by(name===ONE_MORE&&!who?{k:'more',op:'≥',value:1}:{k:'has',name,on:who,own:p.CasterFilter?true:undefined})}
    case 'ByContainBehaviorFlag':{const flag=flags=>({k:'flag',flags,on:who});return by(p.ContainType==='And'?join('and',(p.Flags||[p.Flag]).map(f=>flag([f]))):flag(p.Flags||[p.Flag]))}
    case 'ByRandomChance':return by({k:'chance',value:numOf(p.Chance)??0});
    case 'ByCompareBP':return by({k:'bp',op:opOf(p),value:numOf(p.CompareValue)??0});
    case 'ByCompareHPRatio':return by({k:'hp',on:who,op:opOf(p),value:numOf(p.CompareValue)??0});
    case 'ByCompareCharacterNumber':return by({k:'count',of:on||{a:'Caster'},where:beyond(p.Predicate),op:opOf(p),value:numOf(p.CompareNumber)??0});
    case 'ByCompareTargetCount':return by({k:'count',of:on||{a:'Caster'},op:opOf(p),value:numOf(p.Number)??0});
    case 'ByTargetAliveState':return by({k:'count',of:on||{a:'Caster'},op:'≥',value:1});
    case 'ByTargetListAny':return by({k:'count',of:on||{a:'Caster'},where:beyond(p.Predicate),op:'≥',value:1});
    case 'ByCompareModifierValue':{const name=nameOf(p.ModifierName),op=opOf(p),value=numOf(p.CompareValue)??0,turns=p.ValueType==='LifeTime';return by(name===ONE_MORE&&!who&&turns?{k:'more',op,value}:{k:'layers',name,on:who,what:turns?'turns':'stacks',op,value})}
    case 'ByCompareMonsterRank':return by({k:'rank',on:who,op:opOf(p),value:numOf(p.CompareValue)??0});
    case 'ByCompareMonsterID':return by({k:'is',on:who,id:numOf(p.TargetMonsterID)});
    case 'ByCompareMonsterTemplateID':return by({k:'is',on:who,id:numOf(p.TargetMonsterTemplateID),template:true});
    /* all versions of an enemy: their template ID without its last digit (101 of the 102 there are fit one) */
    case 'ByCompareMonsterUniqueID':return by({k:'is',on:who,id:numOf(p.TargetMonsterUniqueID),versions:true});
    case 'ByCompareCharacterID':return by({k:'avatar',on:who,id:numOf(p.TargetCharacterID)});
    case 'ByCheckCustomValueBool':return by({k:'marked',on:who,name:nameOf(p.Key)});
    case 'ByCompareTarget':return by({k:'same',on:who,as:whoOf(p.CompareType)});
    /* one of the two is the one that is asked about (AllTeammate: the enemy's team without itself) */
    case 'ByTargetListIntersects':{const a=whoOf(p.FirstTargetType),b=whoOf(p.SecondTargetType),first=a.a==='ParamEntity';return by({k:'same',on:first?a:b,as:first?b:a})}
    case 'ByIsTargetUnselectable':return by({k:'unselectable',on:who});
    case 'ByTargetTeam':return by({k:'team',on:who,enemy:p.Team!=='TeamLight'});
  }
  /* not known here: as the file has it */
  const {$type,Inverse,TargetType,...rest}=p;return by({k:'other',type:n,on:who,fields:rest});
}
/* every single test in a condition */
const testsIn=(c,out=[])=>{if(isObj(c)){if(c.list)c.list.forEach(x=>testsIn(x,out));else if(c.k==='not')testsIn(c.of,out);else out.push(c)}return out};

/* ----- how a skill's target is picked by the AI (SelectAISkillTarget) ----- */
/* {k:'all'|'any', list}, or one: has, flag, is, rank, tag, who, stat (what: Max/Min of a property), score (skill) */
function pickOf(s){
  if(!isObj(s))return null;
  const n=typeOf(s),by=x=>s.InverseResultFlag?{...x,not:true}:x;
  if(!unclear(s))switch(n){
    case 'AIComposeSelector':{const list=(s.SelectorList||[]).map(pickOf).filter(Boolean);return list.length===1&&!s.InverseResultFlag?list[0]:by({k:s.ComposeType==='ByOr'?'any':'all',list})}
    case 'AIModifierNameSelector':return by({k:'has',name:nameOf(s.ModifierName),own:s.ModifierCaster?true:undefined,max:numOf(s.MaxNumber),random:s.RandomWhenEquals||undefined,sort:s.SortConfig?{by:s.SortConfig.ModifierName?nameOf(s.SortConfig.ModifierName):undefined}:undefined});
    case 'AIBehaviorFlagSelector':return by({k:'flag',flags:[s.BehaviorFlag]});
    case 'AIPropertySelector':return by({k:'stat',how:s.PropertyStrategy,what:s.Property});
    case 'AITaskTargetTypeSelector':return by({k:'who',who:whoOf(s.TargetType)});
    case 'AIMonsterIDSelector':return by({k:'is',ids:s.MonsterIDList||[]});
    case 'AIMonsterRankSelector':return by({k:'rank',how:s.PropertyStrategy});
    case 'AICustomStringTagSelector':return by({k:'tag',tag:s.CustomStringTag});
    case 'AIComplexSkillAISelector':return by({k:'score',skill:s.UseSourceInSkillConfig});
  }
  const {$type,InverseResultFlag,...rest}=s;return by({k:'other',type:n,fields:rest});
}

/* ----- a decision's tasks, as a tree ----- */
/* {if: condition, yes, no}, or an end: {skill, picks: {skill: pick}, sets: [{name, hash, value | add, min, max, on}], mods: [{add, name, on}], other: [task]} */
const END=()=>({sets:[],picks:{},mods:[],other:[]});
function treeOf(tasks){
  /* counted: numbers that a task sets to how many of something there are, so that a later test on them says that */
  const run=(list,end,counted)=>{
    if(!list.length)return end;
    const [t,...rest]=list,n=typeOf(t),on=t.TargetType?whoOf(t.TargetType):undefined,who=isSelf(on)?undefined:on;
    const next=(change,c=counted)=>run(rest,{...end,...change},c),set=x=>next({sets:[...end.sets,x]}),fork=(cond,yes,no)=>{
      const c=counting(cond,counted);
      return c===true?run([...yes,...rest],end,counted):c===false?run([...no,...rest],end,counted):{if:c,yes:run([...yes,...rest],end,counted),no:run([...no,...rest],end,counted)}};
    const key=k=>({name:nameOf(k),hash:keyOf(k).hash,on:who});
    switch(n){
      case 'SequenceConfig':return run([...(t.TaskList||[]),...rest],end,counted);
      case 'UseSkill':return next({skill:t.SkillName});
      case 'UseSequencedSkill':return next({skill:null,listed:true});
      case 'SelectAISkillTarget':return next({picks:{...end.picks,[t.SkillName]:pickOf(t.Selector)}});
      case 'DefineDynamicValue':return set({...key(t.DynamicKey),value:numOf(t.ResetValue)??0});
      case 'SetDynamicValue':return set({...key(t.DynamicKey),value:numOf(t.Value)??0});
      case 'SetDynamicValueByAddValue':return set({...key(t.Key),add:numOf(t.AddValue)??0,min:numOf(t.Min),max:numOf(t.Max)});
      case 'SetDynamicValueByCharacterCount':return next({},new Map([...counted,[keyOf(t.DynamicKey).hash,{of:whoOf(t.ReadTargetType),where:t.Predicate?condOf(t.Predicate):undefined}]]));
      case 'SetDynamicValueByCopying':return set({...key(t.ToDynamicKey),from:{name:nameOf(t.FromDynamicKey),on:whoOf(t.FromTargetType)}});
      case 'AddModifier':case 'RemoveModifier':return next({mods:[...end.mods,{add:n==='AddModifier',name:nameOf(t.ModifierName),on:who}]});
      case 'PredicateTaskList':return fork(condOf(t.Predicate),t.SuccessTaskList||[],t.FailedTaskList||[]);
      /* its tasks run for the targets found, the other list if there is none */
      case 'Retarget':return fork({k:'count',of:on||{a:'Caster'},where:t.Predicate?condOf(t.Predicate):undefined,op:'≥',value:1},t.TaskList||[],t.FailedTaskList||[]);
      case 'SwitchCaseByDynamicValue':{
        const h=((t.Switch||{}).PostfixExpr||{}).DynamicHashes||[],name=h.length===1?S.names.get(h[0])||'h'+h[0]:'?';
        const cases=(l,i)=>i>=l.length?run([...(t.DefaultTaskList||[]),...rest],end,counted):{if:{k:'num',name,hash:h[0],op:'=',value:numOf(l[i].Case)??0},yes:run([...(l[i].TaskList||[]),...rest],end,counted),no:cases(l,i+1)};
        return cases(t.CaseTaskList||[],0);
      }
      case 'RandomConfig':{
        /* one of the lists, by its odds */
        const lists=t.TaskList||[],odds=lists.map((x,i)=>Number(numOf((t.OddsList||[])[i])??1)),one=i=>run([lists[i],...rest],end,counted);
        const part=i=>i>=lists.length-1?one(i):{if:{k:'chance',value:odds[i]/odds.slice(i).reduce((a,b)=>a+b,0)},yes:one(i),no:part(i+1)};
        return lists.length?part(0):next({});
      }
      case 'DebugLog':return next({});
    }
    return next({other:[...end.other,t]});
  };
  return run(tasks.filter(isObj),END(),new Map());
}
/* a task that sets a number: {name, hash, value | add, min, max | from | unknown}, or null */
function setOf(o){
  const n=typeOf(o);if(!/^(Define|Set)DynamicValue/.test(n))return null;
  const key=o.DynamicKey||o.Key||o.ToDynamicKey,k=keyOf(key);if(k.hash===undefined)return null;const x={name:nameOf(key),hash:k.hash};
  if(n==='DefineDynamicValue')return {...x,value:numOf(o.ResetValue)??0};
  if(n==='SetDynamicValue')return {...x,value:numOf(o.Value)??0};
  if(n==='SetDynamicValueByAddValue')return {...x,add:numOf(o.AddValue)??0,min:numOf(o.Min),max:numOf(o.Max)};
  return n==='SetDynamicValueByCopying'?{...x,from:{name:nameOf(o.FromDynamicKey),on:whoOf(o.FromTargetType)}}:{...x,unknown:n};
}
const counting=(c,counted)=>{
  if(typeof c==='boolean')return c;if(c.list)return {...c,list:c.list.map(x=>counting(x,counted))};if(c.k==='not')return {k:'not',of:counting(c.of,counted)};
  const x=c.k==='num'&&!c.on&&counted.get(c.hash);return x?{k:'count',...x,op:c.op,value:c.value}:c;
};
const mapTree=(t,f)=>t.if?{if:t.if,yes:mapTree(t.yes,f),no:mapTree(t.no,f)}:f(t);
const endsOf=(t,out=[])=>{if(t.if){endsOf(t.yes,out);endsOf(t.no,out)}else out.push(t);return out};
const condsOf=(t,out=[])=>{if(t.if){out.push(t.if);condsOf(t.yes,out);condsOf(t.no,out)}return out};

/* ----- a file ----- */
/* the names a file has for its own enemy: "…_Self", and ModifierOwnerEntity, as counters that are set on that are asked for on Caster */
function ownNames(o,base){
  if(Array.isArray(o))return o.map(x=>ownNames(x,base));if(!isObj(o))return o;
  if(typeOf(o)==='TargetAlias'&&(o.Alias==='ModifierOwnerEntity'||base&&o.Alias===base+'_Self'))return {...o,Alias:'Caster'};
  return Object.fromEntries(Object.entries(o).map(([k,v])=>[k,ownNames(v,base)]));
}
/* A decision's score: that of its conditions multiplied, raised a little where there are several, × its weight. The names (considerations on
   axes, DSE) are those of the "infinite axis utility system", whose formula this is. It decides one file: by the plain product, Voidranger: Distorter
   would never use Nihility's Command (0.9 × 0.1 against 0.1) */
const scoreOf=(scores,weight)=>{const p=scores.reduce((a,b)=>a*b,1);return weight*(p+(1-p)*(1-1/Math.max(1,scores.length))*p)};
/* its decisions in the order they are tried: {name, cond, score, tree}. skills: the names of those the enemy has a text for. A skill that can
   be used from the first turn on and every turn is no condition; for one without a text it stays a question whether it can be used at all */
function decisionsOf(d,base,skills){
  const out=[];
  const walk=(list,conds,score)=>{for(const x of list||[]){
    const own=[...conds],scores=[];
    for(const a of x.ConsiderAxisList||[]){const n=typeOf(a);
      if(n==='CheckPredicateAxis'){own.push(condOf(a.Predicate));scores.push(numOf(a.SuccessScore)??1)}
      else if(n==='CheckSkillUsabilityAxis'){const first=a.InitialCD||0,every=a.CD||0;own.push(first<=1&&every<=1&&(!skills||skills.has(a.SkillName))?true:{k:'ready',skill:a.SkillName,first,every});scores.push(numOf(a.CheckScore)??1)}
      else if(n==='ChoseSequencedSkillAxis')scores.push(numOf(a.CheckScore)??1);
      else own.push({k:'other',type:n,fields:Object.fromEntries(Object.entries(a).filter(([k])=>k!=='$type'))});
    }
    const s=score*scoreOf(scores,numOf(x.Weight)??1);
    if(Array.isArray(x.DecisionList))walk(x.DecisionList,own,s);
    else out.push({name:x.DecisionName,cond:join('and',own),score:s,tree:treeOf([x.RootTask]),no:out.length});
  }};
  walk(ownNames(d.DecisionList,base),[],1);
  return out.sort((a,b)=>b.score-a.score||a.no-b.no);
}

/* ----- the file itself (ui/aifile.js) ----- */
/* its decisions in the file's order, numbered through: [{no, d} | {group: its name, d, list}] */
function partsOf(d){let n=0;const walk=l=>(Array.isArray(l)?l:[]).map(x=>Array.isArray(x.DecisionList)?{group:x.DecisionGroupName||'',d:x,list:walk(x.DecisionList)}:{no:++n,d:x});return walk(d.DecisionList)}
/* the inputs of a formula, without the names of functions in it (int): those are followed by a bracket */
function inputsIn(e){
  const all=e.DynamicHashes||[];try{const s=decode(e.OpCodes,(e.FixedValues||[]).map(()=>'0'),all.map((_,i)=>'\uE000'+i+'\uE001'));return all.filter((_,i)=>!s.includes('\uE000'+i+'\uE001('))}catch{return all}
}
/* the numbers it asks for, sets or puts into a formula: [{name, hash, on: whose, if not the enemy's own, asked: [{op, value, no}], set: [{value | add
   | count | from, no}], read: [no]}]; no: the decision (undefined: the conditions of a group) */
function numbersOf(d,base){
  const by=new Map(),at=(key,who)=>{const k=keyOf(key),on=isSelf(who)?undefined:who.a,id=k.hash+'|'+on;if(!by.has(id))by.set(id,{name:nameOf(key),hash:k.hash,on,asked:[],set:[],read:[]});return by.get(id)};
  const walk=(o,no)=>{
    if(Array.isArray(o)){o.forEach(x=>walk(x,no));return}if(!isObj(o))return;
    const n=typeOf(o),who=o.TargetType?whoOf(o.TargetType):undefined,set=setOf(o);
    if(n==='ByCompareDynamicValue')at(o.DynamicKey,who).asked.push({op:opOf(o),value:numOf(o.CompareValue)??0,no});
    else if(n==='ByCheckCustomValueBool')at(o.Key,who).asked.push({op:'≠',value:0,no});
    else if(n==='SetDynamicValueByCharacterCount')at(o.DynamicKey,who).set.push({count:whoOf(o.ReadTargetType).a,no});
    else if(set){at(o.DynamicKey||o.Key||o.ToDynamicKey,who||(o.ToTargetType?whoOf(o.ToTargetType):undefined)).set.push({value:set.value,add:set.add,from:set.from,no});if(n==='SetDynamicValueByCopying')at(o.FromDynamicKey,o.FromTargetType?whoOf(o.FromTargetType):undefined).read.push(no)}
    const cases=n==='SwitchCaseByDynamicValue'&&((o.Switch||{}).PostfixExpr||{}).DynamicHashes;
    if(cases&&cases.length===1)for(const c of o.CaseTaskList||[])at({Hash:cases[0]}).asked.push({op:'=',value:numOf(c.Case)??0,no});
    if(o.PostfixExpr)for(const h of inputsIn(o.PostfixExpr))at({Hash:h}).read.push(no);
    for(const k in o)walk(o[k],no);
  };
  const go=l=>{for(const x of l)if(x.list){const {DecisionList,...rest}=x.d;walk(rest);go(x.list)}else walk(x.d,x.no)};
  go(partsOf({DecisionList:ownNames(d.DecisionList,base)}));return [...by.values()];
}

/* ----- what follows from what is known -----
   facts: tests that are met. A test on a number follows from others on the same one: 3 or more is not 2 or less */
const numeric=c=>!!c.op&&typeof c.value==='number',about=c=>JSON.stringify({...c,op:0,value:0}),COUNTS=new Set(['more','count','layers']);
function decide(c,facts){
  if(typeof c==='boolean')return c;
  if(c.k==='chance')return undefined;
  if(!numeric(c)){const s=JSON.stringify(c),n=JSON.stringify(not(c));return facts.some(f=>JSON.stringify(f)===s)?true:facts.some(f=>JSON.stringify(f)===n)?false:undefined}
  const key=about(c),same=facts.filter(f=>numeric(f)&&about(f)===key);if(!same.length)return undefined;
  /* tried at every limit and beside it: whole numbers, but for a share of HP */
  const step=c.k==='hp'?.001:1,points=[...new Set([c,...same].flatMap(f=>[f.value-step,f.value,f.value+step]))].filter(x=>(x>=0||!COUNTS.has(c.k))&&same.every(f=>holds(x,f.op,f.value)));
  const met=points.map(x=>holds(x,c.op,c.value));return !met.length?undefined:met.every(Boolean)?true:met.some(Boolean)?undefined:false;
}
/* a question as single tests */
const ask=(c,yes,no)=>c===true?yes:c===false?no:c.k==='and'?c.list.reduceRight((rest,x)=>ask(x,rest,no),yes):c.k==='or'?c.list.reduceRight((rest,x)=>ask(x,yes,rest),no):c.k==='not'&&c.of.list?ask(c.of,no,yes):{if:c,yes,no};
/* a tree without the branches that cannot be reached */
function prune(t,facts){
  if(!t.if)return t;
  if(t.if.list)return prune(ask(t.if,t.yes,t.no),facts);
  const c=decide(t.if,facts);if(c!==undefined)return prune(c?t.yes:t.no,facts);
  if(t.if.k==='chance')return {if:t.if,yes:prune(t.yes,facts),no:prune(t.no,facts)};
  return {if:t.if,yes:prune(t.yes,[...facts,t.if]),no:prune(t.no,[...facts,not(t.if)])};
}
/* what is left of a condition under these facts */
function left(c,facts){
  if(typeof c==='boolean')return c;
  if(c.list&&(c.k==='and'||c.k==='or'))return join(c.k,c.list.map(x=>left(x,facts)));
  if(c.k==='not'&&c.of.list)return not(left(c.of,facts));
  const d=decide(c,facts);return d===undefined?c:d;
}

/* ----- the steps -----
   A file's decisions are split into parts that have an order of their own: by the phase; and by what many of the steps ask for: a number
   that the file never sets (Phase_Flag, another enemy's phase) in at least half of them, or an effect the enemy has or not in at least
   a third (Nikador and its hearse). Parts that turn out the same are one again. Within a part, one number counts the steps: of those
   that decisions ask for with "=" and that the file sets, the one most decisions ask for */
const setIn=list=>new Set(list.flatMap(d=>endsOf(d.tree).flatMap(e=>e.sets.filter(s=>!s.on).map(s=>s.hash))));
/* a number and its value, or an effect that is there or not, by what it is about */
const subject=f=>numeric(f)?about(f):JSON.stringify(f.k==='not'?f.of:f);
/* the ranges a number falls into, so that each test on it has one answer in each: [[test, …], …]. from, to: the lowest and highest it can be */
function ranges(tests,from,to){
  const limits=tests.map(t=>t.value),lo=from??Math.min(...limits)-1,hi=to??Math.max(...limits)+1,base=tests[0],by=new Map();
  for(let v=lo;v<=hi;v++){const k=tests.map(t=>+holds(v,t.op,t.value)).join('');if(!by.has(k))by.set(k,[]);by.get(k).push(v)}
  /* a range without an end holds the value beside the last limit, whatever else it is */
  return [...by.values()].sort((a,b)=>a[0]-b[0]).map(l=>within(base,l,from===undefined&&l[0]===lo,to===undefined&&l[l.length-1]===hi));
}
/* tests that these values, in order, meet and no others; down, up: whether the ones below or above them do too */
function within(base,l,down,up){
  const is=(op,value)=>({...base,op,value}),first=l[0],last=l[l.length-1],out=[];
  if(first===last&&!down&&!up)return [is('=',first)];
  if(!down)out.push(is('≥',first));if(!up)out.push(is('≤',last));
  for(let v=first+1;v<last;v++)if(!l.includes(v))out.push(is('≠',v));
  return out;
}
/* several tests on one number, all of them met, as what they leave of it: "1 or more, and 3" is 3 */
function tight(list){
  const by=new Map(),out=[];
  for(const c of list){const k=isObj(c)&&numeric(c)&&Number.isInteger(c.value)&&c.k!=='hp'?about(c):null;if(k===null)out.push([c]);else if(by.has(k))by.get(k).push(c);else{by.set(k,[c]);out.push(by.get(k))}}
  return out.flatMap(l=>{
    if(l.length<2)return l;
    const counts=COUNTS.has(l[0].k),limits=l.map(t=>t.value),lo=Math.max(counts?0:-Infinity,Math.min(...limits)-1),hi=Math.max(...limits)+1,fit=[];
    for(let v=lo;v<=hi;v++)if(l.every(t=>holds(v,t.op,t.value)))fit.push(v);
    if(!fit.length)return l;const down=fit[0]===lo&&(!counts||lo>0||fit.length>1),up=fit[fit.length-1]===hi;
    return within(l[0],fit,down,up);
  });
}
/* the question that splits these steps best, or null: the one most of them ask first. done: what has been asked */
function divider(steps,setBy,done){
  const by=new Map();
  for(const s of steps){const seen=new Set(),first=testsIn(s.tree.if)[0];for(const c of condsOf(s.tree))for(const t of testsIn(c)){
    const kind=t.k==='phase'||t.k==='num'&&typeof t.value==='number'&&(t.on||!setBy.has(t.hash))?'num':t.k==='has'&&!t.on?'has':null,k=kind&&subject(t);if(!kind||done.has(k))continue;
    if(!by.has(k))by.set(k,{kind,test:t,n:0,first:0,tests:[]});const x=by.get(k);if(!seen.has(k)){seen.add(k);x.n++}if(t===first)x.first++;if(numeric(t))x.tests.push(t);
  }}
  return [...by.values()].filter(x=>x.n>1&&x.n*(x.kind==='has'&&x.n>2?3:2)>=steps.length).sort((a,b)=>b.first-a.first||b.n-a.n)[0]||null;
}
/* returns [{at: when this part is the one (labelOf), counter: {name, hash} | null, steps: [{value, tree}]}].
   phases: how many the enemy has. more: values of the counter that something else sets (abilities, the start): hash -> values */
function sectionsOf(list,phases,more){
  const setBy=setIn(list),parts=[],own=list.flatMap(d=>testsIn(d.cond)).filter(t=>t.k==='phase'&&!t.on&&typeof t.value==='number'),count=tests=>Math.max(phases||1,...tests.map(t=>t.op==='>'?t.value+1:t.value));
  const split=(facts,depth)=>{
    const x=stepsOf(list,facts,setBy,more),by=x.counter&&depth<3?divider(x.steps,setBy,new Set(facts.map(subject))):null;
    if(!by){parts.push({facts,...x});return}
    const phase=by.test.k==='phase';
    for(const f of by.kind==='has'?[[by.test],[not(by.test)]]:ranges(by.tests,phase?1:undefined,phase?by.test.on?Math.max(...by.tests.map(t=>t.value)):count(by.tests):undefined))split([...facts,...f],depth+1);
  };
  if(own.length)for(let i=1;i<=count(own);i++)split([{...own[0],op:'=',value:i}],0);else split([],0);
  const by=new Map();
  for(const x of parts)if(x.steps.length){const k=JSON.stringify([x.counter,x.steps]);if(by.has(k)){const had=by.get(k);had.facts.push(x.facts);had.steps=had.steps.map((s,i)=>({...s,tree:both(s.tree,x.steps[i].tree)}))}else by.set(k,{facts:[x.facts],counter:x.counter,steps:x.steps})}
  return [...by.values()].map(({facts,...x})=>({at:labelOf(facts,parts.map(p=>p.facts)),...x}));
}
/* When a part is the one, from the facts it was found under and those of all parts: alternatives, each a list of things that are all so, each of
   these a list of tests of which one is met: [[[phase = 1], [has the hearse]], [[phase = 2], [has not]]]. [[]]: always */
function labelOf(facts,all){
  const grouped=f=>{const m=new Map();for(const t of f){const s=subject(t);m.set(s,[...(m.get(s)||[]),t])}return m};
  const every=new Map();for(const f of all)for(const [s,t] of grouped(f)){if(!every.has(s))every.set(s,new Set());every.get(s).add(JSON.stringify(t))}
  /* {subject: the ways it can be here} */
  let list=facts.map(f=>new Map([...grouped(f)].map(([s,t])=>[s,new Set([JSON.stringify(t)])])));
  const equal=(a,b)=>a.size===b.size&&[...a].every(x=>b.has(x));
  for(let again=true;again;){
    again=false;
    /* two that differ in one thing are one, and that thing does not matter once it can be all it can be */
    out:for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
      const a=list[i],b=list[j];if(a.size!==b.size||[...a.keys()].some(k=>!b.has(k)))continue;
      const differ=[...a.keys()].filter(k=>!equal(a.get(k),b.get(k)));if(differ.length>1)continue;
      const m=new Map(a);for(const k of differ){const u=new Set([...a.get(k),...b.get(k)]);if(equal(u,every.get(k)))m.delete(k);else m.set(k,u)}
      list.splice(j,1);list.splice(i,1,m);again=true;break out;
    }
  }
  return list.map(m=>[...m.values()].map(ways=>[...ways].map(w=>join('and',JSON.parse(w)))));
}
function counterOf(list,setBy){
  const by=new Map();
  for(const x of list){const seen=new Set();for(const t of testsIn(x.cond))if(t.k==='num'&&!t.on&&t.op==='='&&setBy.has(t.hash)&&!seen.has(t.hash)){seen.add(t.hash);const c=by.get(t.hash)||{hash:t.hash,name:t.name,n:0};c.n++;by.set(t.hash,c)}}
  const c=[...by.values()].sort((a,b)=>b.n-a.n)[0];return c?{hash:c.hash,name:c.name}:null;
}
function stepsOf(list,facts,setBy,more){
  const here=list.map(d=>({...d,cond:left(d.cond,facts)})).filter(d=>d.cond!==false),counter=counterOf(here,setBy);
  if(!counter){const tree=here.length?whole(here,facts):null;return {counter:null,steps:tree&&!onlyNothing(tree)?[{tree}]:[]}}
  /* the values it can have: what decisions ask for, what they set, and what else sets it; a limit (5 or more) stands for itself if nothing else does */
  const values=new Set(more&&more.get(counter.hash)||[]),bounds=[],mine=t=>t.k==='num'&&!t.on&&t.hash===counter.hash&&typeof t.value==='number';
  for(const d of here){
    for(const t of testsIn(d.cond))if(mine(t)){if(t.op==='=')values.add(t.value);else bounds.push(t)}
    for(const e of endsOf(d.tree))for(const s of e.sets)if(!s.on&&s.hash===counter.hash&&typeof s.value==='number')values.add(s.value);
  }
  for(const t of bounds)if(![...values].some(v=>holds(v,t.op,t.value)))values.add(t.op==='>'?t.value+1:t.op==='<'?t.value-1:t.value);
  const steps=[...values].sort((a,b)=>a-b).map(value=>({value,tree:whole(here,[...facts,{k:'num',name:counter.name,hash:counter.hash,op:'=',value}])})).filter(s=>s.tree&&!onlyNothing(s.tree));
  return {counter,steps};
}
const NOTHING=()=>({...END(),nothing:true}),onlyNothing=t=>endsOf(t).every(e=>e.nothing);
/* the decisions one after another as one tree: the first whose conditions are met */
const whole=(list,facts)=>prune(list.reduceRight((rest,d)=>ask(d.cond,mapTree(d.tree,e=>from({...e,decision:d.name},[d.no+1])),rest),NOTHING()),facts);
/* the decisions (their places in the file, from 1) that an outcome is from: beside it, so that they do not count where outcomes are compared */
const from=(e,nos)=>Object.defineProperty(e,'nos',{value:nos});
const nosOf=t=>[...new Set(endsOf(t).flatMap(e=>e.nos||[]))].sort((a,b)=>a-b);
/* one of two trees that are the same, from the decisions of both */
function both(a,b){const other=endsOf(b);let i=0;return mapTree(a,e=>from({...e},[...new Set([...(e.nos||[]),...((other[i++]||{}).nos||[])])]))}

/* ----- rows: what is used when -----
   A row for each different outcome (skill, whom it prefers, what else is done), with the conditions it needs; what it sets can depend on
   more, so that is a tree of its own (then) */
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const outcome=e=>e.nothing?'nothing':JSON.stringify([e.skill,e.listed,e.skill?e.picks[e.skill]:0,e.mods,e.other]);
/* the tree of outcomes: {if, yes, no} or {key, end, then} */
const shape=t=>t.if?merge(t.if,shape(t.yes),shape(t.no)):{key:outcome(t),end:t,then:t};
const skeleton=x=>x.if?[x.if,skeleton(x.yes),skeleton(x.no)]:x.key;
/* the same outcomes on both sides: the question only matters for what comes after */
const zip=(c,a,b)=>a.if?{if:a.if,yes:zip(c,a.yes,b.yes),no:zip(c,a.no,b.no)}:{key:a.key,end:a.end,then:same(a.then,b.then)?both(a.then,b.then):{if:c,yes:a.then,no:b.then}};
function merge(c,yes,no){
  if(same(skeleton(yes),skeleton(no)))return zip(c,yes,no);
  /* "if A: X, else if B: X, else Y" is "if A or B: X, else Y"; the same for "and". Not for chances, which are no yes-or-no questions */
  if(c.k!=='chance'){
    if(no.if&&no.if.k!=='chance'&&same(skeleton(yes),skeleton(no.yes)))return merge(join('or',[c,no.if]),zip(c,yes,no.yes),no.no);
    if(yes.if&&yes.if.k!=='chance'&&same(skeleton(yes.no),skeleton(no)))return merge(join('and',[c,yes.if]),yes.yes,zip(c,yes.no,no));
    if(no.if&&no.if.k!=='chance'&&same(skeleton(yes),skeleton(no.no)))return merge(join('or',[c,not(no.if)]),zip(c,yes,no.no),no.yes);
    if(yes.if&&yes.if.k!=='chance'&&same(skeleton(yes.yes),skeleton(no)))return merge(join('and',[c,not(yes.if)]),yes.no,zip(c,yes.yes,no));
  }
  return {if:c,yes,no};
}
/* the rows of a step: [{when: [cond], chance, end, then}], in the file's order */
function rowsOf(t){
  const out=[];
  const go=(x,when,chance)=>{
    if(!x.if){out.push({when,chance,end:x.end,then:x.then});return}
    if(x.if.k==='chance'){go(x.yes,when,chance*x.if.value);go(x.no,when,chance*(1-x.if.value));return}
    go(x.yes,flat([...when,x.if]),chance);go(x.no,flat([...when,not(x.if)]),chance);
  };
  go(shape(t),[],1);
  /* the same outcome under the same conditions, by chance twice */
  const by=[];for(const r of out){const had=by.find(x=>outcome(x.end)===outcome(r.end)&&same(x.when,r.when)&&same(x.then,r.then));if(had){had.chance+=r.chance;had.then=both(had.then,r.then)}else by.push(r)}
  return by;
}
const flat=list=>{const c=join('and',list.map(notList));return c===true?[]:c===false?[false]:c.k==='and'?tight(c.list):[c]};
/* not (A and B) as "not A, or not B" */
const notList=c=>c.k==='not'&&c.of.list&&(c.of.k==='and'||c.of.k==='or')?join(c.of.k==='and'?'or':'and',c.of.list.map(x=>notList(not(x)))):c;
/* what comes after a row: [{when: [cond], chance, next, others}], the same results together. next: what sets the counter (undefined: it stays) */
function thenOf(r,counter){
  const key=e=>JSON.stringify(e.sets),simple=t=>{if(!t.if)return t;const yes=simple(t.yes),no=simple(t.no);return !yes.if&&!no.if?key(yes)===key(no)?yes:{if:t.if,yes,no}:same(strip(yes),strip(no))?yes:{if:t.if,yes,no}};
  const strip=t=>t.if?[t.if,strip(t.yes),strip(t.no)]:key(t);
  const go=(t,when,chance)=>!t.if?[{when,chance,...effect(t,counter)}]:t.if.k==='chance'?[...go(t.yes,when,chance*t.if.value),...go(t.no,when,chance*(1-t.if.value))]:[...go(t.yes,flat([...when,t.if]),chance),...go(t.no,flat([...when,not(t.if)]),chance)];
  return go(simple(r.then),[],1);
}
function effect(end,counter){
  let next;const others=[];
  for(const s of end.sets){if(counter&&!s.on&&s.hash===counter.hash)next=s;else others.push(s)}
  return {next,others};
}
/* a number after a set, or undefined where it cannot be told */
const after=(s,now)=>s===undefined?now:s.from?undefined:typeof s.value==='number'?s.value:typeof s.add==='number'&&typeof now==='number'?Math.max(typeof s.min==='number'?s.min:-Infinity,Math.min(typeof s.max==='number'?s.max:Infinity,now+s.add)):undefined;

/* ----- an enemy ----- */
/* how many phases it has, by its config */
const phasesOf=en=>{const c=en.config&&S.configs.get(en.config);return c?Math.max((c.d.PhaseList||[]).length,c.d.MaxMonsterPhase||0,1):1};
/* in the browser: whether an enemy has a piece with its AI file and all else that the build found (core/aiscan.js aiPiece), and its key */
const hasAi=en=>en.ai!==undefined,aiKey=en=>'ai:'+en.ai;
/* the AI file of a variant, or the one a battle event's config names (aiPath: tools/build-data.mjs): {piece, path, file: its name, d: what is in it (undefined: not in the data folder), own: whether the variant names it} */
function aiFileOf(en){const piece=need(aiKey(en)),own=(en.row||{}).OverrideAIPath,path=own||(en.template||{}).AIPath||en.aiPath,file=path?stem(path):undefined;return {piece,path,file,d:file&&piece.files[file],own:!!own}}
/* what goes for one variant: its file, list: the IDs of its skill list, ownList: whether the variant has its own, sections, decisions, … */
function aiOf(en,skills){
  const t=en.template||{},r=en.row||{},x=aiFileOf(en),{piece,d}=x;
  const ids=l=>(l||[]).map(x=>isObj(x)?Object.values(x).find(v=>typeof v==='number'):x).filter(Boolean),ownList=(r.OverrideAISkillSequence||[]).length>0;
  const out={...x,list:ids(ownList?r.OverrideAISkillSequence:t.AISkillSequence),ownList,sections:[],decisions:[]};
  if(!d)return out;
  const phases=phasesOf(en);
  out.decisions=decisionsOf(d,configBase(en),skills);
  /* values that abilities of this variant give the numbers */
  const more=new Map();for(const x of piece.list)if(!x.only||x.only.includes(r.MonsterID))for(const w of x.what)if(w.k==='step'&&typeof w.value==='number'&&(!w.only||w.only.includes(r.MonsterID))){if(!more.has(w.hash))more.set(w.hash,new Set());more.get(w.hash).add(w.value)}
  out.phases=phases;out.more=more;out.begins=(piece.begins.find(x=>x.only&&x.only.includes(r.MonsterID))||piece.begins[0]||{at:[]}).at;out.sections=sectionsOf(out.decisions,phases,more);
  return out;
}

export {numOf, keyOf, nameOf, opOf, holds, typeOf, newChoices, stepsIn, whoOf, isSelf, anyway, namesOf, positionOf, ONE_MORE, not, condOf, testsIn, setOf, endsOf, condsOf, decisionsOf, partsOf, numbersOf, prune, nosOf, rowsOf, thenOf, after, phasesOf, hasAi, aiKey, aiFileOf, aiOf};
