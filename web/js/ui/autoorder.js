/* What holds for all on autoplay: who goes first of several that are ready, when each battle event joins a fight, and the tags (user, 2026-12-26: "the battle
   events should also show whether they spawn before the characters or not", "are the spawn priorities some number we can display", "also the tags such as
   DamageCarry … we should have that displayed somewhere"). Used by the Autoplay tabs (ui/autoplay.js), the Overview of battle events and the page
   Mechanics: Autoplay (ui/mechanics.js). What it shows is collected by the build: core/autoplay.js.
   There is no number in the files by which battle events join. What gives the order is the file every fight begins with (StageCommonTemplate), a list of
   tasks: the steps here are those of its tasks that bring something into the fight, counted in its order. */
import {S} from '../core/state.js';
import {need} from '../core/remote.js';
import {isObj} from '../core/decode.js';
import {gameName} from '../core/entities.js';
import {entityLink} from '../core/queries.js';
import {h, fmt} from './dom.js';
import {ref, formula, folded} from './ability.js';
import {openEntity} from './text.js';
import {afterRender, settlePlace} from './router.js';

const data=()=>need('autoplay'),hasJoins=()=>{const x=data();return !!x&&!!x.steps};
const mono=x=>h('span',{class:'mono'},x),mute=(...x)=>h('span',{class:'mute small'},...x);
const listed=(items,last='and')=>items.flatMap((x,i)=>[i?(i===items.length-1?' '+last+' ':', '):'',x]);
const entry=(group,id)=>S.ents.find(e=>e.group===group&&e.id===id),labelOf=(group,id)=>(entry(group,id)||{}).label||(group==='Battle Events'?'Battle Event ':'')+id;

/* ----- the page of Mechanics, opened at one of its parts ----- */
/* it is only there with both of its files (core/mechanics.js): without it, no links to it */
const partPage=()=>S.ents.find(x=>x.group==='Mechanics'&&x.id==='autoplay');
function openPart(id){const e=partPage();if(!e)return;openEntity(e);afterRender(()=>{const x=document.getElementById(id);if(x){x.scrollIntoView({block:'start'});settlePlace()}})}
const partLink=(id,label,title,mono)=>partPage()?h('button',{class:mono?'link mono':'link',title:title||'Opens the page Autoplay in Mechanics',onclick:()=>openPart(id)},label):h('span',{class:mono?'mono':null,title},label);

/* ----- the kinds of Ultimates ----- */
const DEFAULT='PROG_Default';
const kindNo=k=>(data().kinds.find(x=>x[0]===(k||DEFAULT))||[,k?'?':0])[1];
/* the kinds in a row, those of the entry on the page marked */
const kindChips=now=>h('ol',{class:'aiturns kinds'},data().kinds.filter(([k])=>k!==DEFAULT).map(([k,n])=>h('li',{class:now.includes(k)?'on':null},h('span',{class:'ainum'},n),h('span',{class:'mono'},k))));

/* ----- the steps of the start of a fight ----- */
const teamStep=()=>data().steps?data().steps.list.findIndex(s=>s.k==='team')+1:0;
/* two steps of buffs on one side of the characters are told apart: ", 1 of 2" */
const partOf=i=>{const t=teamStep(),l=data().steps.list.map((s,j)=>s.k==='buffs'&&(j+1<t)===(i+1<t)?j:-1).filter(j=>j>=0);return l.length>1?', '+(l.indexOf(i)+1)+' of '+l.length:''};
/* [name, what it adds] */
const STEP={abilities:s=>['stage abilities',['the abilities that the stage itself names (',mono('StageAbilityConfig'),')',(s.names||[]).length?[' and ',listed(s.names.map(mono)),', which every stage has']:'']],
  buffs:(s,i)=>[(i+1<teamStep()?'buffs before the characters':'buffs after the characters')+partOf(i),['stage buffs bound as ',listed((s.types||[]).map(mono)),' (',mono('InBattleBindingType'),')']],
  activity:()=>['buffs of an event',['buffs that an event adds']],
  team:()=>['the characters',['the characters, slot 1 to 4']],
  stage:()=>['battle event of the stage',['the battle event that the stage itself names (',mono('_CreateBattleEvent'),')']],
  enemies:()=>['the enemies',['the enemies of the first wave; those of later waves come during the battle']],
  passives:()=>['passives of the enemies',['the passive abilities of the enemies']],
  enter:()=>['start of the battle',['everything that waits for the battle to begin (',mono('OnEnterBattle'),')']],
  fight:()=>['the battle',['turns, phases, later waves']]};
const stepOf=i=>{const s=data().steps.list[i];return STEP[s.k](s,i)};
/* before or after the characters */
const sideOf=j=>j.step===undefined?null:j.step<teamStep()?'before':j.step>teamStep()?'after':'with';
const SIDE={before:'before the characters',after:'after the characters',with:'with a character or later'};
const joinsOf=id=>data().joins[id]||[];
/* what creates a battle event, by step: [{step, from, waves, list}], those without a step last */
function joinGroups(id){
  const by=new Map();for(const j of joinsOf(id)){const k=[j.step??'',!!j.from,!!j.waves].join();if(!by.has(k))by.set(k,{step:j.step,from:j.from,waves:j.waves,list:[]});by.get(k).list.push(j)}
  return [...by.values()].sort((a,b)=>(a.step??99)-(b.step??99));
}
const numberOf=g=>g.step+(g.from?'+':'');
/* a step as a small number: 2, or 6+ for "at step 6 or later" */
const stepMark=g=>h('span',{class:'stepno',title:(g.from?'Joins in step '+g.step+' of the start of a fight or later, ':'Joins in step '+g.step+' of the start of a fight, ')+SIDE[sideOf(g)]},numberOf(g));
const stepChips=on=>h('ol',{class:'aiturns kinds steps'},data().steps.list.map((s,i)=>h('li',{class:on.includes(i+1)?'on':null},h('span',{class:'ainum'},i+1),stepOf(i)[0])));
/* the formula of an ID that the file does not write as a plain number, as it stands there (user, 2026-12-26: "for any formulas you resolve, do actually write
   down the actual formula bc it may contain information past just the BE it references"), and the row that gives its inputs */
const idNote=j=>j.v?[' (EventID: ',formula(j.v,new Map()),!(j.v.PostfixExpr||{}).DynamicHashes?.length?', a formula with only this number':'',(j.of||[]).length?[', from the parameters of ',[...new Set(j.of.map(x=>x[0]))].join(', '),' ',j.of.map(x=>x[1]).join(', ')]:'',')']:'';
const once=l=>{const seen=new Set();return l.filter(j=>!seen.has(j.def+JSON.stringify(j.v))&&seen.add(j.def+JSON.stringify(j.v)))};
/* the abilities and effects of a group; more than a few are only counted, as the Overview of the battle event lists them */
const names=g=>{const l=once(g.list.filter(j=>j.def));return l.length>4&&!l.some(j=>j.v)?[l.length+' abilities and effects']:listed(l.map(j=>[ref(j.def),idNote(j)]))};
/* whose ability creates it, where that decides the step */
const OWNER={team:'a character',enemies:'an enemy',event:'another battle event'};
/* how many stages; which, the Overview of the battle event says (ui/creators.js) */
const stagesOf=s=>s.stages.toLocaleString('en-US')+(s.stages===1?' stage':' stages');
function howOf(g){
  const s=g.list.find(j=>j.stages&&!j.script),runs=g.list.filter(j=>j.script),l=g.list.filter(j=>j.def),k=g.step===undefined?null:data().steps.list[g.step-1].k,calls=[...new Set(l.map(j=>j.cb).filter(Boolean))];
  const stage=s&&['the stage names it (',mono('_CreateBattleEvent'),'; ',stagesOf(s),')'];
  const script=runs.length&&['created by a script of the stage (',runs.map((j,i)=>[i?', ':'',mono(j.script),'; ',stagesOf(j)]),')',k===null?'; when that is, the page cannot read from it':', just before the one that the stage itself can name'];
  const own=l.length?k===null?['created by ',names(g),'; when that is, the files do not say']:g.from?['created by ',names(g),' of ',[...new Set(l.flatMap(j=>j.own||[]))].map(x=>OWNER[x]).join(' or ')]:g.waves?['with the enemies of each wave, by ',names(g)]
    :k==='enter'?['as the battle begins, by ',names(g)]:k==='fight'?['during the battle, by ',names(g)]:[names(g),l.length>1?' are added then':' is added then']:null;
  return [stage,stage&&script?'; ':'',script||'',(stage||script)&&own?'; ':'',own,own&&calls.length?mute(' ',calls.join(', ')):''];
}
/* when a battle event joins, a line per step */
function joinLines(id){
  const g=joinGroups(id),n=data().steps?data().steps.list.length:0;
  if(!n)return null;
  if(!g.length)return h('span',{class:'mute'},'not known, as it is not known what creates it');
  return g.map(x=>h('div',null,x.step===undefined?'':[partLink('ap-steps',(x.from?'from step ':'step ')+x.step+(x.from?' on':''),'All '+n+' steps of the start of a fight'),h('span',{class:'mute'},x.from?', ':' of '+n+', '),h('b',null,SIDE[sideOf(x)]),': '],howOf(x)));
}

/* the steps of some of what creates a battle event (ui/creators.js), each with the events of the files that do it */
function joinSteps(id,test){
  const n=data().steps.list.length,by=new Map();
  for(const x of joinsOf(id).filter(test)){const k=[x.step,!!x.from].join();if(!by.has(k))by.set(k,{x,calls:new Set()});if(x.cb)by.get(k).calls.add(x.cb)}
  const line=({x,calls})=>h('div',null,x.step===undefined?h('span',{class:'mute'},'not in the files'):[partLink('ap-steps',(x.from?'from step ':'step ')+x.step+(x.from?' on':''),'All '+n+' steps of the start of a fight'),h('span',{class:'mute'},x.from?', ':' of '+n+', '),SIDE[sideOf(x)]],calls.size?mute(' ('+[...calls].join(', ')+')'):'');
  return by.size?[...by.values()].sort((a,b)=>(a.x.step??99)-(b.x.step??99)).map(line):h('span',{class:'mute'},'not in the files');
}

/* ----- Currency Wars ----- */
/* its characters and servants by name, those of both seasons as one; where only one of the two is meant, with its season */
const ROLE='Currency Wars characters',ofCw=g=>/^Currency Wars/.test(g);
function cwNames(list,mark){
  const by=new Map(),all=S.ents.filter(e=>ofCw(e.group)&&e.auto!==undefined);
  for(const [g,id] of list){const e=entry(g,id);if(!e)continue;const k=g+e.cw.avatar;if(!by.has(k))by.set(k,[]);by.get(k).push(e)}
  return [...by.values()].map((l,i)=>{const e=l[l.length-1],every=all.every(x=>x.group!==e.group||x.cw.avatar!==e.cw.avatar||l.includes(x)),n=e.label+(every?'':' (Season '+[...new Set(l.flatMap(x=>x.cw.seasons))].join(', ')+')');
    return [i?', ':'',mark&&l.some(mark)?h('b',null,n):h('button',{class:'link',title:'Currency Wars, ID '+l.map(x=>x.id).join(', '),onclick:()=>openEntity(e)},n)]});
}

/* ----- everybody by kind ----- */
/* a row reads from left to right in the order they go: battle events that join before the team, the characters, those that join later */
function orderTable(me){
  const x=data(),NONE=()=>h('span',{class:'mute'},'—'),nameOf=u=>labelOf(u.group,u.id)+(u.several?' ('+(u.name&&gameName(u.name)||u.key)+')':'')+(u.version?' ('+u.version+')':'');
  const ready=x.ultras.filter(u=>!u.none&&!(u.group==='Battle Events'&&x.asks.includes(u.id))),of=k=>ready.filter(u=>(u.kind||DEFAULT)===k);
  /* a version of Currency Wars is its character here */
  const mark=(u,n)=>me&&(u.group===me.group&&u.id===me.id||me.cwv&&u.group==='Characters'&&u.id===me.cw.avatar)?h('b',null,n):h('button',{class:'link',title:'ID '+u.id,onclick:()=>openEntity(entry(u.group,u.id))},n);
  /* what is other in Currency Wars: characters that have this kind only there, or do not have it there */
  const there=k=>{
    const own=ready.filter(u=>u.group===ROLE),also=[],not=[];
    for(const id of new Set(own.map(u=>u.id))){const {cw}=entry(ROLE,id),has=own.some(u=>u.id===id&&(u.kind||DEFAULT)===k),had=of(k).some(u=>u.group==='Characters'&&u.id===cw.avatar&&(!u.version||(u.version==='Novaflare')===!!cw.nova));if(has!==had)(has?also:not).push([ROLE,id])}
    return [['in Currency Wars also: ',also],['in Currency Wars not: ',not]].filter(m=>m[1].length).map(([t,l])=>h('div',{class:'mute small'},t,cwNames(l,e=>me&&e.id===me.id&&e.group===me.group)));
  };
  const people=k=>{const l=of(k).filter(u=>u.group==='Characters'),more=there(k);return l.length||more.length?[[...new Map(l.map(u=>[nameOf(u),u]))].map(([n,u],i)=>[i?', ':'',mark(u,n)]),more]:NONE()};
  /* side: before, after; without a step: null */
  const events=(k,side,cw)=>{
    const by=new Map();
    for(const u of of(k))if(u.group==='Battle Events'&&!!u.cw===!!cw){const g=joinGroups(u.id).filter(j=>side===null?joinGroups(u.id).every(y=>y.step===undefined):j.step!==undefined&&(side==='before')===(sideOf(j)==='before')),none=side===null&&!joinGroups(u.id).length;if(!g.length&&!none)continue;const n=nameOf(u),at=g.filter(y=>y.step!==undefined),key=n+at.map(numberOf);if(!by.has(key))by.set(key,[u,n,at])}
    return [...by.values()].map(([u,n,g],i)=>[i?', ':'',mark(u,n),g.map(y=>[' ',stepMark(y)])]);
  };
  const cell=(k,side)=>{const l=events(k,side),more=[['in Currency Wars: ',events(k,side,true)],...side==='after'?[['not clear when they join: ',events(k,null)],['not clear when they join, in Currency Wars: ',events(k,null,true)]]:[]].filter(m=>m[1].length);return l.length||more.length?[l,more.map(m=>h('div',{class:'mute small'},m))]:NONE()};
  const asked=[...new Set(x.asks.map(i=>labelOf('Battle Events',i)))];
  return h('div',null,h('table',{class:'aitable ordertable'},h('tr',{class:'aphead'},['Kind','Join before the team','Characters, slot 1 to 4','Join after the team'].map(t=>h('th',null,t))),x.kinds.map(([k,n])=>h('tr',null,h('td',null,h('span',{class:'ainum'},n),' ',h('span',{class:'mono'},k===DEFAULT?'none':k)),
      h('td',{'data-head':'Join before the team'},cell(k,'before')),h('td',{'data-head':'Characters, slot 1 to 4'},people(k)),h('td',{'data-head':'Join after the team'},cell(k,'after'))))),
    h('p',{class:'small mute'},'The small number is the step of the start of a fight in which a battle event joins; with a “+” it is that step or a later one. ',partLink('ap-steps','All steps')),
    h('p',{class:'small'},'Not in this order, as the fight starts them itself: ',asked.join(', '),'.'));
}

/* ----- the steps, with the battle events that join in each ----- */
function stepTable(){
  const x=data(),all=x.steps.list,ids=Object.keys(x.joins).map(Number).filter(id=>entry('Battle Events',id)),able=new Set(x.ultras.filter(u=>u.group==='Battle Events').map(u=>u.id));
  const of=(i,on)=>{const by=new Map();for(const id of ids)if(able.has(id)===on)for(const g of joinGroups(id))if(g.step===i+1){const n=labelOf('Battle Events',id)+(g.from?'+':'');if(!by.has(n))by.set(n,[id,g])}return [...by.values()]};
  const link=([id,g],i)=>[i?', ':'',entityLink(entry('Battle Events',id)),g.from?h('span',{class:'tip',title:'In step '+g.step+' or later: created by an ability of its owner'},'+'):''];
  const NONE=()=>h('span',{class:'mute'},'—'),HEAD=['Step','What joins','Battle events with abilities that autoplay uses','Others'];
  return h('table',{class:'aitable ordertable steptable'},h('tr',{class:'aphead'},HEAD.map(t=>h('th',null,t))),all.map((s,i)=>{
    const [name,what]=stepOf(i),a=of(i,true),b=of(i,false);
    return h('tr',{class:s.k==='team'?'on':null},h('td',null,h('span',{class:'ainum'},i+1),' ',h('b',null,name)),h('td',{'data-head':HEAD[1]},what),h('td',{'data-head':HEAD[2]},a.length?a.map(link):NONE()),h('td',{'data-head':HEAD[3]},b.length?b.map(link):NONE()));
  }));
}
/* the IDs that a formula gives and that no table settles */
const openIds=()=>{const l=data().open;return l.length?h('div',null,h('p',{class:'small'},'IDs of battle events that a formula gives, where the files do not say what its inputs are:'),h('ul',{class:'ailist small'},l.map(j=>h('li',null,ref(j.def),': ',formula(j.v,new Map()),mute(' ',j.cb||''))))):null};

/* ----- tags ----- */
const TARGET={ModifierOwnerEntity:'the one with the effect',Caster:'the caster'};
const amount=v=>typeof v==='number'?fmt(v):isObj(v)?v.IsDynamic&&v.PostfixExpr?formula(v,new Map()):fmt((v.FixedValue||{}).Value||0):v===undefined?'':String(v);
const onWhom=t=>{const a=(isObj(t)&&(t.Alias||((t.Sequence||[])[0]||{}).Alias))||'';return a?TARGET[a]||a:'others'};
/* one task: "100 in MAvatar_Aglaea_Skill03 (OnStack)" */
const setNode=x=>[x.task==='TargetSortByAITag'?'sorted by it in ':x.op?['asked ',({Equal:'= ',NotEqual:'≠ ',GreaterEqual:'≥ ',Greater:'> ',LessEqual:'≤ ',Less:'< '})[x.op]||x.op+' ',amount(x.value),' in ']:[amount(x.value),' in '],ref(x.def),mute([x.cb,x.on?'of '+onWhom(x.on):null].filter(Boolean).length?' ('+[x.cb,x.on?'of '+onWhom(x.on):null].filter(Boolean).join(', ')+')':'')];
const tagInfo=n=>data().tags[n]||{};
const haveTag=(n,group)=>[...new Map((tagInfo(n).has||[]).filter(([g])=>g===group).map(([g,id,only])=>[labelOf(g,id)+(only?' ('+only+')':''),[id,only]])).entries()].map(([label,[id,only]])=>[label,id,only]);
/* a tag; hover: who has it */
function tagNode(n){
  const l=haveTag(n,'Characters').map(x=>x[0]),s=[...new Set((tagInfo(n).sets||[]).map(x=>isObj(x.value)&&!x.value.IsDynamic?fmt((x.value.FixedValue||{}).Value||0):null).filter(x=>x!==null))];
  return partLink('aptag-'+n,n,(l.length?l.length+' characters have it: '+l.join(', ')+'.':'No character has it.')+(s.length?' Abilities set it to '+s.join(', ')+'.':'')+(partPage()?' Opens the list of all tags.':''),true);
}
function tagTable(){
  const x=data(),HEAD=['Tag','Who has it','Rules of autoplay that ask for it','Abilities that set or ask it'],NONE=()=>h('span',{class:'mute'},'—');
  /* those that a rule or an ability asks for first; the names of rules break at their parts */
  const idle=n=>!(x.tags[n].rules||[]).length&&!(x.tags[n].asks||[]).length,list=Object.keys(x.tags).sort((a,b)=>idle(a)-idle(b)||(x.tags[b].has||[]).length-(x.tags[a].has||[]).length||a.localeCompare(b));
  const parts=n=>n.split('_').flatMap((p,i)=>i?['_',h('wbr'),p]:[p]);
  const people=(n,g,head)=>{const l=haveTag(n,g);return l.length?h('div',head?{class:'mute small'}:null,head?head+' ('+l.length+'): ':null,l.map(([label,id,only],i)=>[i?', ':'',entityLink(entry(g,id)),only?' ('+only+')':''])):null};
  return h('table',{class:'aitable ordertable tagtable'},h('tr',{class:'aphead'},HEAD.map(t=>h('th',null,t))),list.map(n=>{
    const t=x.tags[n],of=how=>(t.has||[]).filter(x=>ofCw(x[0])&&x[2]===how),
      own=[people(n,'Characters'),people(n,'Servants','Memosprites'),people(n,'Battle Events','Battle events'),...[['Only in Currency Wars: ','also'],['Not in Currency Wars: ','not']].map(([w,how])=>of(how).length?h('div',{class:'mute small'},w,cwNames(of(how))):null)].filter(Boolean),tasks=[...new Map([...(t.sets||[]),...(t.asks||[])].map(s=>[JSON.stringify({...s,who:undefined,only:undefined,cw:undefined}),s])).values()];
    return h('tr',{id:'aptag-'+n},h('td',null,mono(n),h('div',{class:'mute small'},haveTag(n,'Characters').length+' characters')),h('td',{'data-head':HEAD[1]},own.length?own:NONE()),
      h('td',{'data-head':HEAD[2]},(t.rules||[]).length?h('span',{class:'mono small'},t.rules.map((r,i)=>[i?', ':'',parts(r)])):NONE()),h('td',{'data-head':HEAD[3]},tasks.length?h('div',{class:'small'},tasks.map(s=>h('div',null,setNode(s)))):NONE()));
  }));
}

/* ----- the page in Mechanics ----- */
const NOTES={
  order:['Tested in game (4.8, 2026-12-25 and 26)','the order of the Ultimates and abilities of battle events that are ready: the lowest number first, and one without a kind counts as 0. A team of Himeko, Rappa, Pearl and Anaxa went Pearl (10), Boundary Equation: Propagation (20), Anaxa (20), Himeko (30), Rappa (50); Aeon ★ Aha (0), last in the team, went before Mortenax Blade and Pearl (10). It is decided again after each one, so whoever gets their Energy back goes again before the next number. With the same number: a Boundary Equation went before Anaxa, Horizon’s Echo From Afar went after him, and of Mortenax Blade and Pearl the one who stands first in the team went first, in both orders.'],
  join:['Concluded',()=>{
    const l=[...new Set(data().ultras.filter(u=>u.group==='Battle Events'&&!u.none&&!data().asks.includes(u.id)&&u.team).filter(u=>joinGroups(u.id).some(g=>sideOf(g)===(u.team==='TeamLight'?'before':'after'))).map(u=>labelOf(u.group,u.id)))];
    return 'with the same number, the order in which they join the fight decides. It fits all fights that were tested (4.8): a Boundary Equation joins before the characters and went before Anaxa, who has the same number, and Horizon’s Echo From Afar joins after them and went after him. The points of these abilities do not fit (90 for both battle events, 60 for Anaxa). Not ruled out: that the team of the battle event decides (Team in its table: TeamNeutral before the characters, TeamLight after them).'+(l.length?' That would only be different for '+l.join(', ')+'.':'');
  }],
  steps:['Read from the files','the steps, their order and what creates each battle event. An ability that is added by a stage or a buff runs its OnAdd at once, so its battle event joins in that step; OnEnterBattle and OnWaveMonster have steps of their own, and events of turns, skills and phases only happen in the battle. What an ability of an enemy, a character or another battle event creates cannot come before its owner: that is the “+” behind the number of a step. A buff whose row has no type counts as StageAbility: tables leave out first values, and it is the only one of these types that none of them writes (concluded).'],
  same:['Not in the files','a number by which battle events join, and which of two that join in the same step is first: that goes by the order of the buffs in the fight.'],
  tags:['About the tags','the names stand in each config (AITagList), without values. The abilities that switch one off set it to 0 and later back to 1, so a tag in the list counts as 1 (concluded). Values that abilities set are listed; others are not in the files.']};
const noteList=(...keys)=>h('ul',{class:'ailist small'},keys.map(k=>h('li',null,h('b',null,NOTES[k][0]+': '),typeof NOTES[k][1]==='function'?NOTES[k][1]():NOTES[k][1])));
function autoplayMechanics(){
  const x=data();if(!x)return h('p',{class:'mute'},'The files for it are not in the data folder.');
  return h('div',{class:'ai'},
    h('p',{class:'desc'},'What decides on autoplay when several Ultimates or abilities of battle events are ready at once, when battle events join a fight, and the tags that its rules go by. Which ability a character uses and on whom is on the tab “Autoplay” of each character, memosprite and battle event, and of the characters and servants of Currency Wars.'),
    h('section',{id:'ap-kinds'},h('h3',null,'Who goes first'),h('p',{class:'small'},'Every Ultimate has a kind with a number, abilities of battle events have the same ones. Of those that are ready, the lowest number goes first; with the same number, the one that joined the fight first. That is decided again after each one.'),orderTable()),
    x.steps?h('section',{id:'ap-steps'},h('h3',null,'The start of a fight, step by step'),h('p',{class:'small'},'What joins earlier goes first at the same number. All '+x.steps.stages.toLocaleString('en-US')+(x.steps.stages===x.steps.of?'':' of '+x.steps.of.toLocaleString('en-US'))+' stages begin with this list (',mono(x.steps.path.split('/').pop()),').'),stepTable(),openIds()):null,
    h('section',{id:'ap-tags'},h('h3',null,'AI tags'),h('p',{class:'small'},'A tag is a name in the config of a character, memosprite or battle event. The rules of autoplay ask for it, of a target or of the caster itself.'),tagTable()),
    h('div',{class:'aifoot'},folded('ap-notes-all','How this is read, and how sure it is',()=>noteList('order','join','steps','same','tags'))));
}

export {hasJoins, idNote, joinSteps, NOTES, noteList, listed, mono, mute, kindNo, kindChips, stepChips, joinGroups, joinLines, sideOf, orderTable, tagNode, tagInfo, setNode, partLink, autoplayMechanics};
