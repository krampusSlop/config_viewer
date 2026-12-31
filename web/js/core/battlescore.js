/* The page Mechanics: Scoring (user, 2026-12-31: "let's just make a Scoring page in mechanics / use both of these tables together"): the points that a fight
   counts, as in Pure Fiction. Page: ui/battlescore.js (ui/scoring.js is something else, the points that autoplay goes by). Read from
     ScoringGroup    what a stage can name (StageConfig: BattleScoringGroup): what the fight shows (ScoreName, DisplayType) and its rules
     ScoringConfig   the rules, each with the ability that belongs to it
     the abilities   give the points: a task SetBattleScoringItem names the rule that they are for. So the points are looked for in all abilities, as an ability can
                     also give points to the rule of another one
   and for the names of events and achievements the tables of these (eventNames, achievements). Nothing here goes by the ID of a group or a rule: what a later version
   adds comes along by itself, and what this file can't read is handed on as it is.
   This is all for the build; the browser gets one piece, "scoring":
     groups        {id, name, show, rules, stages: {StageType: IDs}, events: names, none: ScoringGroup has no row for it, kept: only an older version has it,
                     fights: {stage: IDs of its enemies}, for the stages that are neither of an event nor of the endgame}
     rules         {rule: {ability, show, none: ScoringConfig has no row for it, kept, parts: numbers in parts, by: definitions that report an achievement of this ID, achievement:
                     BattleAchievement has a row of this ID, achievements: [{id, name, text, params}]}}
     parts         a definition that gives points: {def: its number in S.index.all, of: the rule whose ability it is in,
                     on: whom it is on: null: the stage itself, missing: nothing adds it, else a list of ways: {events, enemy: only enemies, who: if it is not just the one that
                       the event is about, when: conditions},
                     adds: an effect that is only put on the stage during the fight, maybe again and again: [{event, when}],
                     battleEvents: IDs of the Battle Events that have the ability, if it is not the ability of a rule,
                     steps: [{rule, event, when: conditions, set, value, shown, needs: the names that it and its conditions read, and what these are made of}],
                     cases: [{event, names, rows: [{when, values, ranks}], rest: some fit no row}]: what numbers are at the start, by case. The first row that fits counts;
                       ranks: a row that does not ask for the rank is only reached by enemies of these,
                     names: [{h, name, own: declared by the definition, start: the same in all cases, asked: only a condition has it, sets: [{event, when, value | add | by, fields}],
                       role: what it is, where the formulas show it (rolesOf), phase: for this phase only, by: other definitions that give it a value, read: the parameter that it is}]}
     marks         {mark of enemies (CustomValueTags): IDs of enemies, one per entry}
     noStages, noDefs: true, noTables, noEvents, noAchievements: names of tables: what is not in the data folder, so that the page can say it
   Conditions are as in core/ai.js (condOf), and also {k:'each'|'none', of, where}: for each of a target, or if there is none; {k:'in', type}: inside a task that this file
   does not know; {k:'cmp', type, op, value}: one of the many ByCompare… that only compare something with a number. In them UNIT is the one that the effect is on. */
import {S} from './state.js';
import {isObj, decode, stem} from './decode.js';
import {versionOf} from './classify.js';
import {rows} from './text.js';
import {gameName} from './entities.js';
import {typeOf, numOf, keyOf, opOf, whoOf, condOf, not, holds, testsIn} from './ai.js';
import {lacking} from './battlerules.js';

const isTask=x=>isObj(x)&&typeof x.$type==='string',list=x=>Array.isArray(x)?x:[];
/* the tasks right in a value: a list of them, or lists in objects that are no tasks themselves ({Case, TaskList}) */
const tasksIn=v=>Array.isArray(v)?v.flatMap(x=>isTask(x)?[x]:tasksIn(x)):isObj(v)&&!v.$type?Object.values(v).flatMap(x=>typeof x==='object'?tasksIn(x):[]):[];
/* what a definition does, by what sets it off: [[event, tasks], …]. The effects in an ability are definitions of their own */
const eventsOf=d=>Object.entries(d.body).flatMap(([k,v])=>k==='Modifiers'?[]:k==='_CallbackList'?list(v).filter(isObj).map(c=>[String(c.Event??''),tasksIn(c.CallbackConfig)]):/^On[A-Z]/.test(k)?[[k,tasksIn(v)]]:[]).filter(e=>e[1].length);

/* ----- conditions ----- */
const UNIT='ModifierOwnerEntity';
/* a condition as core/ai.js reads it, with those that it hands on raw and that only compare something with a number: {CompareType, CompareValue} */
function deep(c){
  if(typeof c==='boolean')return c;
  if(c.list)return {...c,list:c.list.map(deep)};
  if(c.k==='not')return not(deep(c.of));
  if(c.k!=='other'||!/^ByCompare/.test(c.type)||!c.fields)return c;
  const {CompareType,...rest}=c.fields,keys=Object.keys(rest),value=keys.length?numOf(rest[keys[0]]):0,op=opOf({CompareType});
  return keys.length>1||typeof value!=='number'||/\w/.test(op)?c:{k:'cmp',type:c.type,on:c.on,op,value};
}
const read=p=>deep(condOf(p));
/* with other words for whom it is about */
const named=(c,to)=>typeof c==='boolean'?c:c.list?{...c,list:c.list.map(x=>named(x,to))}:c.k==='not'?{...c,of:named(c.of,to)}:c.on&&to[c.on.a]&&!c.on.where?{...c,on:{a:to[c.on.a]}}:c;
/* goes through tasks, with the conditions that each of them is under */
function through(tasks,found,path=[]){
  for(const t of tasks){
    found(t,path);
    const n=typeOf(t);
    if(n==='PredicateTaskList'){const c=read(t.Predicate);through(tasksIn(t.SuccessTaskList),found,[...path,c]);through(tasksIn(t.FailedTaskList),found,[...path,not(c)]);continue}
    for(const [k,v] of Object.entries(t)){
      if(typeof v!=='object'||k==='Predicate')continue;
      const l=tasksIn(v);if(!l.length)continue;
      const c=n==='Retarget'?{k:k==='FailedTaskList'?'none':'each',of:whoOf(t.TargetType),where:t.Predicate?read(t.Predicate):undefined}:n==='SequenceConfig'?true:{k:'in',type:n};
      through(l,found,[...path,c]);
    }
  }
}
/* Conditions are made shorter by trying out: each test is a variable. Numbers that are compared with the same thing (a rank, a wave) are one variable with every value
   that makes a difference, all others are true or false. What makes no difference for any combination can go. Too many of them: all stays as it is */
const RANKS=[1,2,3,4,5],LIMIT=20000,OPPOSITE={'≥':'<','≤':'>','≠':'='};
const subject=t=>JSON.stringify({...t,op:undefined,value:undefined}),isNumber=t=>typeof t.value==='number'&&typeof t.op==='string';
/* a test that is true or false: its name, and whether it is the opposite of that (compared with a formula: "≤" is not ">") */
const plain=t=>t.op&&OPPOSITE[t.op]?[JSON.stringify({...t,op:OPPOSITE[t.op]}),true]:[JSON.stringify(t),false];
function combinations(conds){
  const nums=new Map(),bools=new Set();
  for(const c of conds)for(const t of testsIn(c))if(isNumber(t)){const k=subject(t);if(!nums.has(k))nums.set(k,{rank:t.k==='rank',at:new Set()});nums.get(k).at.add(t.value)}else bools.add(plain(t)[0]);
  const vars=[...[...nums].map(([k,{rank,at}])=>{const l=[...at].sort((a,b)=>a-b);return [k,rank?[...new Set([...RANKS,...l])]:[l[0]-1,...l.flatMap((x,i)=>i+1<l.length?[x,(x+l[i+1])/2]:[x]),l[l.length-1]+1]]}),...[...bools].map(k=>[k,[false,true]])];
  if(vars.reduce((n,[,l])=>n*l.length,1)>LIMIT)return null;
  let out=[new Map()];for(const [k,l] of vars)out=out.flatMap(m=>l.map(x=>new Map([...m,[k,x]])));return out;
}
const fits=(c,m)=>typeof c==='boolean'?c:c.list?c.k==='or'?c.list.some(x=>fits(x,m)):c.list.every(x=>fits(x,m)):c.k==='not'?!fits(c.of,m):isNumber(c)?holds(m.get(subject(c)),c.op,c.value):(([k,no])=>m.get(k)!==no)(plain(c));
const flat=l=>l.filter(c=>c!==true).flatMap(c=>c.k==='and'?flat(c.list):[c]),all=l=>{const x=flat(l);return x.length===1?x[0]:{k:'and',list:x}};
/* "A and B, or A and C": A, and B or C */
function shared(c){
  if(c.k!=='or')return [c];
  const ways=c.list.flatMap(x=>x.k==='or'?x.list:[x]).map(x=>flat([x]).map(y=>JSON.stringify(y))),same=ways[0].filter(x=>ways.every(w=>w.includes(x)));
  if(!same.length)return [{k:'or',list:ways.map(w=>all(w.map(x=>JSON.parse(x))))}];
  const rest=ways.map(w=>w.filter(x=>!same.includes(x))),out=same.map(x=>JSON.parse(x));
  return rest.some(w=>!w.length)?out:[...out,{k:'or',list:rest.map(w=>all(w.map(x=>JSON.parse(x))))}];
}
/* several tests of one number as one, where that says the same: "= 1 or = 2" of the ranks is "≤ 2" */
function asOne(c,ways){
  const t=c.list&&testsIn(c);if(!t||!t.every(isNumber)||new Set(t.map(subject)).size>1)return c;
  const {op,value,...rest}=t[0];
  for(const o of ['=','≤','≥','≠'])for(const v of new Set(t.map(x=>x.value))){const x={...rest,op:o,value:v};if(ways.every(m=>fits(x,m)===fits(c,m)))return x}
  return c;
}
/* conditions that all have to hold, without those that follow from the others */
function tidy(conds){
  let l=flat(conds);const ways=combinations(l);if(!ways)return l;
  const same=x=>ways.every(m=>x.every(c=>fits(c,m))===l.every(c=>fits(c,m)));
  /* what is longer goes first: of "A or B" and "A" the second stays */
  for(const c of [...l].sort((a,b)=>testsIn(b).length-testsIn(a).length)){const x=l.filter(y=>y!==c);if(same(x))l=x}
  return l;
}
/* rows of which the first that fits counts: [{when: [conditions], values}], as few and as short as they can be. rest: something fits none of them.
   only: whom the effect is on at all, as lists of conditions; what is about others makes no difference */
const NONE='[]',valuesKey=r=>JSON.stringify(r.values.map(v=>v===undefined?null:v));
function shortest(given,only){
  const conds=given.flatMap(r=>r.when),empty=r=>r.values.every(v=>v===undefined),some=(only||[]).length&&combinations([...conds,...only.flat()]);
  const ways=some?some.filter(m=>only.some(l=>l.every(c=>fits(c,m)))):combinations(conds);
  if(!ways)return {rows:given.filter(r=>!empty(r)),rest:true};
  let l=given;const first=(x,m)=>{const r=x.find(r=>r.when.every(c=>fits(c,m)));return !r||empty(r)?NONE:valuesKey(r)},is=ways.map(m=>first(l,m)),same=x=>ways.every((m,i)=>first(x,m)===is[i]);
  const put=x=>same(x)?(l=x,true):false;
  for(let more=true;more;){
    more=false;
    for(let i=0;i<l.length;i++){
      if(put(l.filter((_,j)=>j!==i))){more=true;i--;continue}
      /* "not …" first: that is what the order of the rows says anyway */
      for(const c of [...l[i].when].sort((a,b)=>(b.k==='not')-(a.k==='not')||testsIn(b).length-testsIn(a).length))if(put(l.map((r,j)=>j===i?{...r,when:r.when.filter(x=>x!==c)}:r)))more=true;
    }
    /* two with the same values are one, at the place of either */
    both:for(let i=0;i<l.length;i++)for(let j=i+1;j<l.length;j++)if(valuesKey(l[i])===valuesKey(l[j]))for(const at of [i,j]){
      const c=asOne({k:'or',list:[all(l[i].when),all(l[j].when)]},ways),x=l.map((r,k)=>k===at?{...r,when:shared(c)}:r).filter((_,k)=>k!==(at===i?j:i));
      if(put(x)){more=true;break both}
    }
  }
  const asks=c=>testsIn(c).some(t=>t.k==='rank'),rank=conds.flatMap(c=>testsIn(c)).find(t=>t.k==='rank'&&isNumber(t));
  if(rank)l=l.map((r,i)=>{if(r.when.some(asks))return r;const x=[...new Set(ways.filter(m=>l.findIndex(q=>q.when.every(c=>fits(c,m)))===i).map(m=>m.get(subject(rank))))];return x.length&&x.length<RANKS.length?{...r,ranks:x.sort()}:r});
  l=l.filter(r=>!empty(r));
  return {rows:l,rest:ways.some(m=>!l.some(r=>r.when.every(c=>fits(c,m))))};
}

/* ----- numbers ----- */
/* the names that a formula reads, without those that it calls (int, min, …) */
function readsOf(v){
  const e=isObj(v)&&v.PostfixExpr;if(!e)return [];
  const l=list(e.DynamicHashes);
  try{const s=decode(e.OpCodes,list(e.FixedValues).map(()=>'0'),l.map((_,i)=>'\u0001'+i+'\u0002'));return l.filter((h,i)=>new RegExp('\u0001'+i+'\u0002(?!\\()').test(s))}catch{return l}
}
/* a task that gives a number its value: {h, value}, {h, add} or, where the game works it out, {h, by: the kind, fields} */
function setIn(t){
  const n=typeOf(t);if(!/^(Define|Set)DynamicValue/.test(n))return null;
  const {hash:h,name}=keyOf(t.DynamicKey||t.Key||t.ToDynamicKey);if(h===undefined)return null;if(name&&!found.has(h))found.set(h,name);
  if(n==='DefineDynamicValue')return {h,define:true,value:numOf(t.ResetValue)??0};
  if(n==='SetDynamicValue')return {h,value:numOf(t.Value)??0};
  if(n==='SetDynamicValueByAddValue')return {h,add:numOf(t.AddValue)??0};
  const {$type,DynamicKey,Key,ToDynamicKey,ToTargetType,ContextScope,...fields}=t;
  return {h,by:n.replace(/^(Define|Set)DynamicValue(By)?/,''),fields};
}
const START=/^On(Create|Stack|Start|Add)$/;
/* names that the abilities write out: hashes.json need not have them */
const found=new Map(),nameOf=h=>S.names.get(h)||found.get(h);
/* What the numbers in wanted are after the tasks, by case. Numbers that are set together belong together. Those that a loop or another unknown task sets are left out */
function casesOf(tasks,wanted,only){
  const group=new Map([...wanted].map(h=>[h,h])),root=h=>{while(group.get(h)!==h)h=group.get(h);return h},loose=new Set(),set=t=>{const x=setIn(t);return x&&!x.define&&wanted.has(x.h)?x:null};
  const sets=l=>l.some(t=>set(t)||tasksIn(Object.values(t)).length&&sets(tasksIn(Object.values(t).filter(v=>typeof v==='object'))));
  (function look(l,open){
    let had;for(const t of l){const x=set(t);
      if(x){if(!open||x.value===undefined)loose.add(x.h);if(had!==undefined)group.set(root(x.h),root(had));had=x.h}
      else if(typeOf(t)==='PredicateTaskList'){look(tasksIn(t.SuccessTaskList),open);look(tasksIn(t.FailedTaskList),open)}
      else look(tasksIn(Object.values(t).filter(v=>typeof v==='object')),false)}
  })(tasks,true);
  const by=new Map();for(const h of wanted){const r=root(h);if(!by.has(r))by.set(r,[]);by.get(r).push(h)}
  const out=[];
  for(const names of by.values()){
    if(names.some(h=>loose.has(h)))continue;
    /* from the last task to the first, as the last value counts; a condition makes two ways of it */
    const ends=[];
    (function go(l,got,when){
      if(ends.length>200)return;
      const i=l.findIndex(t=>{const x=set(t);return x?names.includes(x.h)&&!got.has(x.h):typeOf(t)==='PredicateTaskList'&&sets([t])}),t=l[i];
      if(!t||names.every(h=>got.has(h))){ends.push({when,values:names.map(h=>got.get(h))});return}
      const rest=l.slice(i+1),x=set(t);
      if(x){go(rest,new Map([...got,[x.h,x.value]]),when);return}
      const c=named(read(t.Predicate),{ParamEntity:UNIT}),back=v=>[...tasksIn(v)].reverse();
      go([...back(t.SuccessTaskList),...rest],got,[...when,c]);go([...back(t.FailedTaskList),...rest],got,[...when,not(c)]);
    })([...tasks].reverse(),new Map(),[]);
    if(ends.length>200||!ends.some(r=>r.values.some(v=>v!==undefined)))continue;
    out.push({names,...shortest(ends,only)});
  }
  return out;
}

/* ----- a definition that gives points ----- */
const POINTS='SetBattleScoringItem',REPORTS='SetBattleAchievement',same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
/* the numbers of its own that a condition asks for: {of: compared, in: read by what it is compared with} */
const askedIn=l=>l.flatMap(c=>testsIn(c)).filter(t=>t.op).flatMap(t=>[...(t.k==='num'&&(!t.on||t.on.a===UNIT)&&t.hash!==undefined?[t.hash]:[]),...readsOf(t.value)]);
function partOf(d,no){
  const events=eventsOf(d),steps=[],sets=[];
  for(const [event,tasks] of events)through(tasks,(t,path)=>{
    if(typeOf(t)===POINTS){const x={rule:numOf(t.ScoringID),event,when:tidy(path),value:numOf(t.ModifyValue)??0};if(t.ModifyFunction!==undefined)x.set=t.ModifyFunction==='Set'?true:t.ModifyFunction;if(t.DisplayValue!==undefined)x.shown=numOf(t.DisplayValue);steps.push(x)}
    else{const x=setIn(t);if(x&&!(x.define&&!x.value))sets.push({event,path:START.test(event)?path.map(c=>named(c,{ParamEntity:UNIT})):path,...x})}
  });
  if(!steps.length)return null;
  const {on,adds}=whomOn(d);
  /* all numbers that the points are made of, also those that these are made of */
  const wanted=new Set(steps.flatMap(s=>[...readsOf(s.value),...readsOf(s.shown)]));
  for(const h of wanted)for(const s of sets)if(s.h===h)for(const x of [...readsOf(s.value),...readsOf(s.add)])wanted.add(x);
  const cases=[],start=new Map(),done=new Set(),changes=h=>sets.some(s=>s.h===h&&!START.test(s.event));
  for(const [event,tasks] of events)if(START.test(event))for(const c of casesOf(tasks,wanted,on&&on.map(w=>w.when))){
    if(c.names.some(h=>done.has(h)))continue;
    /* a number that is the same in all rows is no case, and one that begins as another one needs no column of its own */
    const col=i=>c.rows.map(r=>r.values[i]),keep=[];
    c.names.forEach((h,i)=>{
      const l=col(i),twin=!changes(h)?undefined:c.names.find((x,j)=>j!==i&&!changes(x)&&same(col(j),l));done.add(h);
      if(twin!==undefined&&(c.rest||!l.every(v=>same(v,l[0]))))start.set(h,{as:twin});else if(l.every(v=>v!==undefined&&same(v,l[0]))&&(!c.rest||changes(h)))start.set(h,l[0]);else keep.push(i);
    });
    if(keep.length)cases.push({event,names:keep.map(i=>c.names[i]),rows:c.rows.map(r=>({when:r.when,ranks:r.ranks,values:keep.map(i=>r.values[i]??null)})),rest:c.rest||undefined});
  }
  const own=new Set(Object.values(isObj(d.body.DynamicValues)?d.body.DynamicValues:{}).filter(isObj).flatMap(o=>Object.keys(o).map(Number))),shown=new Set(cases.flatMap(c=>c.names));
  const asked=new Set([...steps.flatMap(s=>askedIn(s.when)),...cases.flatMap(c=>c.rows.flatMap(r=>askedIn(r.when)))].filter(h=>!wanted.has(h)&&sets.some(s=>s.h===h)));
  const names=[...wanted,...asked].map(h=>{
    const l=sets.filter(s=>s.h===h&&!(done.has(h)&&START.test(s.event))).map(({event,path,h,define,...x})=>({event,when:tidy(path),...x}));
    return {h,name:nameOf(h),own:own.has(h)||undefined,start:start.get(h),inCases:shown.has(h)||undefined,asked:asked.has(h)||undefined,sets:l};
  });
  /* what each step is made of: the names in it and in its conditions, those that they are worked out from, and those that decide about these */
  for(const s of steps){
    const need=new Set([...readsOf(s.value),...readsOf(s.shown),...askedIn(s.when)]);
    for(const h of need){
      const c=cases.find(c=>c.names.includes(h)),n=names.find(n=>n.h===h);
      for(const x of [...(c?c.rows.flatMap(r=>[...askedIn(r.when),...r.values.flatMap(readsOf)]):[]),...(n?[...(n.start&&n.start.as?[n.start.as]:readsOf(n.start)),...n.sets.flatMap(x=>[...readsOf(x.value),...readsOf(x.add)])]:[])])need.add(x);
    }
    s.needs=names.filter(n=>need.has(n.h)).map(n=>n.h);
  }
  rolesOf(steps,names,on);
  const info=h=>(Object.values(isObj(d.body.DynamicValues)?d.body.DynamicValues:{}).filter(isObj).map(o=>o[h]).find(isObj)||{}).ReadInfo;
  for(const n of names){const l=others(d,n.h),r=info(n.h);if(l.length)n.by=l;if(isObj(r)&&r.Type&&r.Type!=='None')n.read=r}
  return {def:no,steps,cases,names,on,adds};
}
/* Whom an effect is on: where the abilities of its file add it (AddModifier; a global one: any ability), and the conditions there */
const ENEMIES=/^(AllDarkTeam|AllEnemy|DarkTeam)/;
function whomOn(d){
  if(d.kind!=='modifier')return {on:null};
  const ways=new Map(),adds=new Map();
  for(const x of S.index.all)if(x.kind!=='pool'&&!versionOf(x.file)&&(!d.parent?x!==d:x.file===d.file&&(x.name===d.parent||x.parent===d.parent)))for(const [event,tasks] of eventsOf(x))through(tasks,(t,path)=>{
    if(typeOf(t)!=='AddModifier'||keyOf(t.ModifierName).name!==d.name)return;
    const to=whoOf(t.TargetType),loop=[...path].reverse().find(p=>p.k==='each'),of=to.a==='ParamEntity'?loop&&loop.of.a:to.a;
    if(!to.where&&(to.a==='Caster'||to.a==='LevelEntity')){const w={event,when:tidy(path.map(c=>named(c,{[UNIT]:'Stage'})))};adds.set(JSON.stringify(w),w);return}
    /* what the adding effect asks of itself is about the stage; the one that it is about gets the effect */
    const conds=flat(path.flatMap(p=>p.k==='each'?p.where?[p.where]:[]:[p]).concat(to.where||[])).map(c=>named(c,{[UNIT]:'Stage',ParamEntity:UNIT})),isEnemy=c=>c.k==='team'&&c.enemy&&(!c.on||c.on.a===UNIT);
    const enemy=ENEMIES.test(of||'')||conds.some(isEnemy),when=tidy(conds.filter(c=>!isEnemy(c))),k=JSON.stringify([when.map(c=>JSON.stringify(c)).sort(),enemy,ENEMIES.test(of||'')?undefined:of]);
    if(ways.has(k)){if(!ways.get(k).events.includes(event))ways.get(k).events.push(event)}else ways.set(k,{events:[event],enemy:enemy||undefined,who:!of||ENEMIES.test(of)?undefined:of,when});
  });
  const later=[...adds.values()];
  return ways.size?{on:[...ways.values()]}:!adds.size?{}:{on:null,adds:later.some(w=>START.test(w.event)||w.event==='OnEnterBattle')?undefined:later};
}
/* What the numbers are, as far as the formulas show it by themselves: it goes by how they are made, never by a name, so a later ability gets these too, and one that counts in
   another way gets none.
     hp       points for losing all its HP: given bit by bit, as (left - ratio * hp) or as (lowest - ratio) * hp, where ratio is its HP / Max HP
     left     points for its HP that are still left: the first number there, or one that begins as hp and gets less by what is given
     lowest   its lowest HP / Max HP so far
     kill     points for its defeat: all that a defeat gives, but for a multiplier
     times    a multiplier of both */
const DEFEAT=/^On(BeforeDying|Destroy)$/;
function rolesOf(steps,names,on){
  if(!on)return;
  const is=new Map(names.map(n=>[n.h,n])),other=new Set();
  const role=(h,r,phase)=>{const n=is.get(h);if(!n)return;if(n.role&&(n.role!==r||n.phase!==phase))other.add(h);else{n.role=r;if(phase)n.phase=phase}};
  /* a formula with <hash> for each name and f for what it calls */
  const form=v=>{const e=isObj(v)&&v.PostfixExpr;if(!e)return '';try{return decode(e.OpCodes,list(e.FixedValues).map(x=>String(isObj(x)?x.Value??0:x)),list(e.DynamicHashes).map(h=>'<'+h+'>')).replace(/<-?\d+>\(/g,'f(')}catch{return ''}};
  const N='<(-?\\d+)>',byLeft=new RegExp('\\('+N+' - \\('+N+' \\* '+N+'\\)\\)'),byLowest=new RegExp('^f\\(\\(\\('+N+' - '+N+'\\) \\* '+N+'\\)\\)$'),product=t=>!/[^\d.f()* ]/.test(t.replace(/<-?\d+>/g,''));
  const ratio=h=>is.has(h)&&is.get(h).sets.some(s=>s.by==='HPRatio'&&whoOf((s.fields||{}).ReadTargetType).a===UNIT),given=[];
  for(const s of steps){
    const t=form(s.value),a=byLeft.exec(t),m=a||byLowest.exec(t);if(!m)continue;
    const [x,p,hp]=m.slice(1).map(Number);if(!ratio(p)||a&&!product(t.replace(m[0],'1')))continue;
    const phase=(s.when.find(c=>c.k==='phase'&&c.op==='='&&typeof c.value==='number')||{}).value;
    role(x,a?'left':'lowest',a?phase:undefined);role(hp,'hp',phase);given.push(t);
    for(const h of readsOf(s.value))if(![x,p,hp].includes(h))role(h,'times');
  }
  for(const n of names)if(!n.role&&n.sets.length&&n.sets.every(s=>given.some(g=>form(s.value)==='<'+n.h+'> - '+g)))role(n.h,'left');
  for(const s of steps)if(DEFEAT.test(s.event)&&!s.set&&product(form(s.value)||'-')){
    const l=[...new Set(readsOf(s.value))].filter(h=>(is.get(h)||{}).role!=='times'),n=is.get(l[0]);
    if(l.length===1&&n&&!n.role&&(n.inCases||n.start!==undefined))role(n.h,'kill');
  }
  for(const h of other){delete is.get(h).role;delete is.get(h).phase}
}
/* Other definitions that give a number of an effect its value: those that name the effect, and, unless the effect has the number for itself, the others of its ability. An
   effect that declares the number has its own */
const declares=(d,h)=>Object.values(isObj(d.body.DynamicValues)?d.body.DynamicValues:{}).some(o=>isObj(o)&&String(h) in o);
function others(d,h){
  const near=new Set((S.back.get(d.name)||new Map()).values());
  if(d.parent&&!declares(d,h))for(const x of S.index.all)if(x.file===d.file&&(x.parent===d.parent||!x.parent&&x.name===d.parent)&&!declares(x,h))near.add(x);
  return [...near].filter(x=>{
    if(x.body===d.body||versionOf(x.file))return false;
    let gives=false;for(const [,tasks] of eventsOf(x))through(tasks,t=>{if(!/DynamicValue/.test(typeOf(t)||'')||/^Switch/.test(typeOf(t)))return;const s=setIn(t);if(s?s.h===h:keyOf(t.DynamicKey||t.Key||t.ToDynamicKey).hash===h)gives=true});return gives;
  }).map(x=>S.index.all.indexOf(x)).filter(i=>i>=0);
}

/* ----- names of events and achievements ----- */
/* The event that a stage or a group is of, by its name in ActivityPanel: a module of the event (ActivityConfig) leads there. Two tables lead to the module:
     stageEvent   the fights of an event: a fight on the map (EventID, which PlaneEvent gives a StageID) with the module, or with an ID that another of these tables has
                  together with a module (ActivityTelevisionLevel: TelevisionID)
     eventConst   settings of an event, which name the scoring group ("…_Score_ScoringGroup") and the rewards ("…_ActivityQuestRewardID"), and those the module */
function eventNames(){
  const panel=new Map(rows('ActivityPanel').map(r=>[r.PanelID,r.TitleName])),byModule=new Map();
  for(const r of rows('ActivityConfig'))for(const m of [...list(r.ActivityModuleIDList),...list(r.ResidentModuleList)])if(panel.get(r.ActivityPanelID))byModule.set(m,panel.get(r.ActivityPanelID));
  const all=rows('stageEvent'),ofEvent=new Map(),stage=new Map();
  for(const r of all)if(typeof r.EventID==='number'){
    const m=r.ActivityModuleID??(all.find(x=>x.ActivityModuleID!==undefined&&x.__file!==r.__file&&Object.keys(r).some(k=>/ID$/.test(k)&&k!=='EventID'&&typeof r[k]==='number'&&x[k]===r[k]))||{}).ActivityModuleID;
    if(byModule.has(m))ofEvent.set(r.EventID,byModule.get(m));
  }
  for(const r of rows('planeEvent'))if(ofEvent.has(r.EventID))stage.set(r.StageID,ofEvent.get(r.EventID));
  const group=new Map(),value=(file,name)=>{const r=rows('eventConst').find(r=>r.__file===file&&r.ConstValueName===name);return r&&(r.Value||{}).IntValue};
  for(const r of rows('eventConst')){const m=/^(.+)_Score_ScoringGroup$/.exec(r.ConstValueName||'');if(!m)continue;
    const x=rows('questRewardConfig').find(q=>q.ActivityRewardID===value(r.__file,m[1]+'_ActivityQuestRewardID')),n=x&&byModule.get(x.ActivityModule);if(n)group.set((r.Value||{}).IntValue,n)}
  return {stage,group};
}
/* A rule that belongs to an achievement has the ID of a row in BattleAchievement. The achievement's quest is finished by that ID (FinishWay) */
function achievementsOf(ids){
  const of=new Set(rows('battleAchievement').map(r=>r.BattleAchievementID)),way=new Map(),quest=new Map(),out=new Map();
  for(const r of rows('finishWay'))if(r.FinishType==='BattleChallenge')for(const i of list(r.ParamIntList))if(ids.has(i)&&of.has(i))way.set(r.ID,[...(way.get(r.ID)||[]),i]);
  for(const r of rows('quest'))if(way.has(r.FinishWayID))quest.set(r.QuestID,way.get(r.FinishWayID));
  for(const r of rows('achievement'))for(const i of quest.get(r.QuestID)||[]){if(!out.has(i))out.set(i,[]);out.get(i).push({id:r.AchievementID,name:r.AchievementTitle,text:r.AchievementDesc,params:list(r.ParamList).map(x=>numOf(x)??0)})}
  return {of,out};
}

/* ----- the piece ----- */
/* which of these tables are not there: kind -> name */
const without=o=>{const l=Object.keys(o).filter(k=>!rows(k).length).map(k=>o[k]);return l.length?l:undefined};
function scoring(){
  const config=rows('scoringRule'),named=rows('scoringGroup');if(!config.length&&!named.length)return null;
  const kept=r=>versionOf(r.__file||'')||undefined;
  /* the stages by group and kind */
  const stages=new Map(),events=eventNames(),seen=new Set();
  for(const r of rows('stage'))if(r.BattleScoringGroup&&!seen.has(r.StageID)){seen.add(r.StageID);if(!stages.has(r.BattleScoringGroup))stages.set(r.BattleScoringGroup,{});const o=stages.get(r.BattleScoringGroup);(o[r.StageType||'']=o[r.StageType||'']||[]).push(r.StageID)}
  const eventsOfGroup=id=>[...new Map([events.group.get(id),...Object.values(stages.get(id)||{}).flat().map(s=>events.stage.get(s))].filter(Boolean).map(n=>[JSON.stringify(n),n])).values()];
  const enemies=new Map(rows('stage').map(r=>[r.StageID,[...new Set(list(r.MonsterList).flatMap(w=>Object.values(isObj(w)?w:{})).filter(n=>typeof n==='number'))]]));
  const group=(id,r)=>{
    const of=stages.get(id)||{},names=eventsOfGroup(id),others=names.length?[]:Object.entries(of).filter(([type])=>type!=='Challenge').flatMap(([,l])=>l);
    return {id,name:r&&r.ScoreName,show:r&&r.DisplayType,rules:r?list(r.ScoringIDList):[],stages:of,events:names,none:r?undefined:true,kept:r&&kept(r),fights:others.length?Object.fromEntries(others.map(s=>[s,enemies.get(s)])):undefined};
  };
  const groups=[...named.map(r=>group(r.ScoringGroupID,r)),...[...stages.keys()].filter(id=>!named.some(r=>r.ScoringGroupID===id)).map(id=>group(id))].sort((a,b)=>a.id-b.id);
  /* what gives points */
  const parts=[],rules={},at=(id,extra)=>rules[id]=rules[id]||{parts:[],...extra},ofAbility=new Map();
  for(const r of config){at(r.ScoringID,{ability:r.AbilityName||undefined,show:list(r.DisplayTypeList),kept:kept(r)});if(r.AbilityName)ofAbility.set(r.AbilityName,r.ScoringID)}
  for(const id of groups.flatMap(g=>g.rules))at(id,{none:true});
  S.index.all.forEach((d,i)=>{
    if(d.kind==='pool'||versionOf(d.file))return;
    /* an achievement is reported by a task of its own; the rules of the first ones have the same IDs */
    for(const [,tasks] of eventsOf(d))through(tasks,t=>{if(typeOf(t)!==REPORTS)return;const r=rules[numOf(t.AchievementID)];if(r&&!(r.by=r.by||[]).includes(i))r.by.push(i)});
    const p=partOf(d,i);if(!p)return;
    const ability=d.kind==='ability'?d.name:d.parent,home=ofAbility.get(ability),events=home===undefined&&ability?rows('beConfig').filter(r=>list(r.AbilityList).includes(ability)).map(r=>r.BattleEventID):[];
    const no=parts.push({...p,of:home,battleEvents:events.length?[...new Set(events)]:undefined})-1;
    for(const id of new Set([...p.steps.map(s=>s.rule),...(home===undefined?[]:[home])]))at(id,{none:true}).parts.push(no);
  });
  const {of,out}=achievementsOf(new Set(Object.keys(rules).map(Number)));
  for(const [id,r] of Object.entries(rules)){if(of.has(Number(id)))r.achievement=true;if(out.has(Number(id)))r.achievements=out.get(Number(id))}
  /* which enemies have a mark that a condition asks for */
  const marks={};for(const p of parts)for(const t of asksOf(p))if(t.k==='marked')marks[t.name]=marks[t.name]||[];
  for(const e of S.ents)if(e.group==='Monsters')for(const r of e.variants)for(const m of list(r.CustomValueTags))if(marks[m]&&!marks[m].some(([k])=>k===e.key))marks[m].push([e.key,r.MonsterID]);
  for(const m in marks)marks[m]=marks[m].map(x=>x[1]);
  return {groups,rules,parts,marks,noStages:lacking('StageConfig').length?true:undefined,noTables:[...named.length?[]:['ScoringGroup'],...config.length?[]:['ScoringConfig']],noDefs:S.index.all.length?undefined:true,noEvents:without({ActivityPanel:'ActivityPanel',ActivityConfig:'ActivityConfig'}),noAchievements:without({battleAchievement:'BattleAchievement',finishWay:'FinishWay',quest:'QuestData',achievement:'AchievementData'})};
}
/* all that the conditions of a part ask for */
function asksOf(p){
  const look=c=>c===undefined||typeof c==='boolean'?[]:testsIn(c).flatMap(t=>[t,...[].concat(t.where??[]).flatMap(look)]);
  return [...p.steps.map(s=>s.when),...p.cases.flatMap(c=>c.rows.map(r=>r.when)),...(p.on||[]).map(w=>w.when),...(p.adds||[]).map(w=>w.when),...p.names.flatMap(n=>n.sets.map(s=>s.when))].flat().flatMap(look);
}
/* For tools/update_data.mjs: the events, conditions and values with a name of the files that the page needs a word for -> the rules with them */
function kindsIn(x){
  const out=new Map();
  for(const p of x.parts)for(const n of [...p.steps.map(s=>s.event),...(p.on||[]).flatMap(w=>w.events),...(p.adds||[]).map(w=>w.event),...p.names.flatMap(n=>n.sets.flatMap(s=>[s.event,s.by])),...asksOf(p).map(t=>t.type)].filter(Boolean))
    for(const s of p.steps){if(!out.has(n))out.set(n,new Set());out.get(n).add(s.rule)}
  return out;
}

/* ----- what fights a group is for, where a table does not say it ----- */
/* The modes built on Simulated Universe share a kind of stage (StageType VerseSimulation), and no table says which of them a stage is of. By hand, for the groups of 4.8:
     Conversion Data   user, 2026-12-31: "this is for Divergent Universe Conversion domains". The game's guide has Excessive Conversion in two forms (TutorialGuideData): "after
                       defeating the Boss Enemy" (rule 90012 counts from the second wave of such fights on), and in Conversion domains, where "in the third wave, reducing
                       enemies' HP will grant you points" (rules 90017 and 90018 count in the third wave only)
     910               its abilities have the code name of Unknowable Domain (RogueMagic)
   A later group with the same words as 906 is of the same mode; any other is shown with the kind of its stages, and tools/update_data.mjs lists it */
const TYPES={Mainline:'Maps and missions',VerseSimulation:'Simulated Universe and the modes built on it'},DU='Divergent Universe',AFTER='Excessive Conversion after a boss',DOMAIN='Excessive Conversion in Conversion domains';
const MODE={906:[DU,AFTER],911:[DU,DOMAIN],912:[DU,DOMAIN],910:['Unknowable Domain']};
const modeOf=(x,g)=>{if(MODE[g.id])return MODE[g.id];const like=x.groups.find(o=>o.id===906);return like&&g.stages.VerseSimulation&&gameName(g.name)&&gameName(g.name)===gameName(like.name)?[DU]:null};
const unplaced=(x,g)=>!g.events.length&&!modeOf(x,g)&&Object.keys(g.stages).some(t=>t!=='Challenge'&&t!=='Mainline');
export {scoring, kindsIn, TYPES, modeOf, unplaced};
