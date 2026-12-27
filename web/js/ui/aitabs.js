/* What an enemy does on its turns, on tabs of its own (user, 2026-12-23): "Skill order", the turns played through and below them the steps with
   their rules, and "Targets", whom each skill is aimed at and whom its damage hits. Each ends with the abilities, effects and task lists that can
   change it. The words are in ui/ai.js. The third tab, "AI file", shows the file itself: ui/aifile.js. How it is read: core/ai.js, core/aiscan.js. */
import {S} from '../core/state.js';
import {nosOf} from '../core/ai.js';
import {h} from './dom.js';
import {folded, openDef, FX} from './ability.js';
import {render} from './app.js';
import {aiFileTab, openPart, MEANING} from './aifile.js';
import {AIMS, noFile, unsure, unknownIn, hitsList, plain, apart, othersNode, viewOf, entries, entryLabel, countsAt, partName, turnsNode, thenNode, whenNode, rowsIn, actionNode, whom, noSuch, forSkill, targetsOf, pick, skill, changesBy, changesNode, mono, mute, listed} from './ai.js';

const AI_TABS=[['order','Skill order'],['targets','Targets'],['aifile','AI file']],isAiTab=tab=>AI_TABS.some(([k])=>k===tab);

/* decisions of the file, as links to them on the AI file tab */
const decisions=(v,nos)=>[nos.length>1?'decisions ':'decision ',nos.map((n,i)=>[i?', ':'',h('button',{class:'link',title:'Opens it on the AI file tab',onclick:()=>openPart(v.en,String(n))},n)])];
/* what its AI file has that these pages do not know (core/aiscan.js newIn), with the decisions it is in */
function freshNote(v){
  const l=(v.piece.fresh||{})[v.file];if(!l)return null;
  return h('div',{class:'note'},'Its AI file has parts that are not known to this page: ',listed(l.map(([x,nos])=>[mono(x),nos.length?[' (',decisions(v,nos),')']:''])),'. They stand here as the file has them. What they mean for the order and the targets is not said.');
}

/* ----- how sure it is ----- */
const NOTES=()=>[
  ['Read from the files','the steps, their conditions, what comes after each, the preferences for targets, whom a skill can aim at, whether its target is dynamic (IsDynamicTarget), whom its damage hits, whether its abilities ask who taunts, and what the linked abilities set. Taunt itself only limits skills at one character (TargetSelectRestrictType: EnemySelect).'],
  ['Concluded','of several rules that fit at once, the one with the highest score is used, at a tie the first. A skill at a single target without a preference goes by aggro. Where one goes by a score of several stats, these are added up (why: AI file tab, “Scores that targets get”). A list of skills starts again at its end. Characters without an order of their own go in team order, from position 1: what an event gives “the first character in the team lineup” goes to the first of such a list. Where a skill’s target is dynamic, the ability can still change whom it hits: nearly all skills with it do so. In version 4.8 only Phainon’s passive reads this. Taunt goes before a preference: its text says that the enemy “can only select” the taunter, and the AI file of God-Devourer Offspring fits that since version 4.4. While taunted, it asks whether the taunter already has “Devour”, and if so uses another skill than the one that prefers somebody without it. Checked in game with one skill (below).'],
  ['Checked in game',h('ul',null,[
    'Left and right: in battle, position 4 of the team stands on the left and position 1 on the right. The first attack of Furiae Praetor, “starting from the leftmost target”, hits positions 4, 3 and 2. Read from the files of the memosprites: those in the row stand on the left of the one who summoned them.',
    'Aggro where several fit a preference (version 4.8, one skill): Skaracabaz (Synthetic) of the Echo of War prefers somebody without Entanglement for Radiating Venom. The team was Mortenax Blade with +1000% Aggro from his Ultimate and Pearl. Both have the same Base Aggro, and neither was Entangled. 50 uses hit Blade 28 times and Pearl 22 times. By aggro it would be about 46 to 4, so aggro does not decide there. An even chance fits; 50 uses cannot rule out a smaller difference, up to about 2 to 1. Whether other skills with a preference do the same was not tested.',
    'Taunt before a preference (version 4.8, one skill): after the Basic ATK of Mortenax Blade, which taunts, Radiating Venom of Skaracabaz (Synthetic) always hit Blade. How many uses that were was not noted.'].map(x=>h('li',null,x)))],
  ['Assumed','the first step where it says so. Some configs list an enemy’s numbers without their first values: the game data leaves them out. The value that most other enemies start with stands in.'],
  ['Worked out','where the order starts, from what its abilities set as the battle or a phase begins; and the turns: the steps played through from there, without anything that changes the order in between.'],
  ['Not known to this page','the game’s files are made of blocks, and this page has a rule for each kind it goes by. A kind, field or choice that is new since then is not guessed: it is shown as the file has it, or named beside what it can change (“unsure”), and for Taunt a “?” stands there. It cannot notice a block that keeps its form and means something else.'],
  ['Not in the files','whom an enemy aims at when nobody fits its preference, or which one when several do (a few files say: at random; one skill was tested, see “Checked in game”), and what it does where the file has no rule.'],
];
const foot=()=>h('div',{class:'aifoot'},folded('ai-notes','How this is read, and how sure it is',()=>h('ul',{class:'ailist small'},NOTES().map(([a,b])=>h('li',null,h('b',null,a+': '),b)))));

/* ----- Skill order ----- */
/* how many actions a turn: at the start, in phases where it is another number, and what something can give it */
function actionsText(v){
  const at=n=>v.begins.filter(x=>x.phase===n),first=v.begins[0]&&v.begins[0].each||1,shown=new Set([first]);
  /* null: an effect that gives more, and whether the enemy has it from the start cannot be told */
  const open=!!v.begins[0]&&v.begins[0].each===null,some=[...new Set([1,...v.given])].map(String),out=[open?'at the start '+(v.given.length?listed(some,'or').join(''):'1 or more')+' (which one cannot be told)':String(first)];if(open)v.given.forEach(n=>shown.add(n));
  const by=new Map();for(const n of new Set(v.begins.map(x=>x.phase))){const l=[...new Set(at(n).map(x=>x.each))];if(n>1&&l.length===1&&l[0]&&l[0]!==first){by.set(l[0],[...(by.get(l[0])||[]),n]);shown.add(l[0])}}
  for(const [n,l] of by)out.push('; '+n+' from the start of phase '+l.join(' and '));
  const dark=[...new Set(v.begins.filter(x=>x.phase>1&&x.each===null).map(x=>x.phase))];if(dark.length)out.push('; how many from the start of phase '+dark.join(' and ')+' cannot be told');
  const rest=v.given.filter(n=>!shown.has(n));if(rest.length)out.push(', at times '+rest.join(' or '));
  return out.join('');
}
function facts(v){
  /* phases that nothing was found to lead to */
  const gap=Array.from({length:v.phases-1},(_,i)=>i+2).filter(n=>!v.begins.some(x=>x.phase===n));
  return h('dl',{class:'facts'},h('dt',null,'AI file'),h('dd',{class:'mono'},h('button',{class:'link',title:'Opens the AI file tab',onclick:()=>{S.tab='aifile';render()}},v.path),v.own?mute(' of this variant'):''),h('dt',null,'Actions per turn'),h('dd',null,actionsText(v)),gap.length?[h('dt',null,'Phase '+listed(gap.map(String)).join('')),h('dd',null,'how it gets there was not found, so where the order starts then is not said')]:null);
}
/* the turns of a part, from each step it can begin with */
function turnsOf(v,sec){
  if(!sec.counter)return [];
  const counts=new Set(v.begins.flatMap(x=>countsAt(v,x))).size>1;return entries(v,sec).map(e=>turnsNode(v,sec,e.from,e.each,entryLabel(v,e,counts))).filter(Boolean);
}
/* the list of skills in the tables, which one kind of AI file goes by */
const usesList=v=>v.sections.some(s=>rowsIn(s).some(x=>x.r.end.listed));
function listNode(v,used){
  if(!v.list.length)return null;
  const name=id=>{const r=v.rows.find(x=>x.SkillID===id);return r?skill(v,r.SkillTriggerKey):mono(id)};
  return used?h('div',{class:'aiplay'},h('div',{class:'small mute'},'Its list of skills (AISkillSequence'+(v.ownList?', of this variant':'')+'), one after another'),h('ol',{class:'aiturns'},v.list.map((id,i)=>h('li',null,h('span',{class:'ainum'},i+1),h('span',null,name(id)))),h('li',{class:'aiend mute'},'then again from 1')))
    :h('p',{class:'small mute'},'The table also has a list of skills for it (AISkillSequence: ',listed(v.list.map(name)),'), which this AI file does not read.');
}
/* the rules of a part, step by step */
const stepsNode=(v,sec)=>h('div',null,rowsIn(sec).map(({step,first,r})=>{const nos=nosOf(r.then);return h('div',{class:'aistep'+(first?' first':'')},h('span',{class:'ainum'},sec.counter?step:'·'),
  h('div',null,h('div',null,actionNode(v,r),r.end.skill?mute(': ',whom(v,r.end.skill,r.end.picks[r.end.skill]||null)):''),r.when.length||r.chance<1?h('div',{class:'small'},h('span',{class:'mute'},'if '),whenNode(v,r)):null),
  h('div',{class:'aithen'},thenNode(v,sec,r,step),nos.length?h('div',{class:'mute small'},decisions(v,nos)):null))}));
function orderTab(v){
  const [order]=changesBy(v),byList=usesList(v),count=(n,what)=>n+' '+what+(n===1?'':'s');
  return [facts(v),v.sections.map((s,i)=>{
      const turns=turnsOf(v,s),steps=()=>stepsNode(v,s),rules=count(rowsIn(s).length,'rule');
      return h('section',{class:'node'},h('h3',null,partName(v,s,v.sections.length===1)||'Order'),turns,byList?listNode(v,true):null,
        turns.length||byList?h('div',{class:'inset'},folded('ai-steps'+i,s.counter?'Step by step: '+count(s.steps.length,'step')+', '+rules:rules,steps)):steps());
    }),othersNode(v),byList?null:listNode(v,false),
    h('section',null,h('h3',null,'Can change the order'),order.length?changesNode(v,order):h('p',{class:'mute'},'None of its abilities.'))];
}

/* ----- Targets ----- */
/* its skills but for the passive ones: those that the AI file uses, and others */
function usedSkills(v){
  const used=[...new Set(v.sections.flatMap(s=>rowsIn(s).map(x=>x.r.end.skill)).filter(Boolean))],list=usesList(v)?v.list.map(id=>(v.rows.find(r=>r.SkillID===id)||{}).SkillTriggerKey).filter(Boolean):[];
  return [...new Set([...used,...list,...v.rows.map(r=>r.SkillTriggerKey).filter(k=>v.skills.has(k)&&v.skills.get(k).UseType!=='Passive')])].sort((a,b)=>a.localeCompare(b,'en',{numeric:true})).map(k=>({key:k,used:used.includes(k)||list.includes(k)}));
}
const chosen=(v,t)=>!t.one?h('span',{class:'mute'},'—'):[t.picks.filter(Boolean).length?['prefers ',listed(t.picks.filter(Boolean).map(p=>pick(v,p,t.friend)),'or'),t.picks.includes(null)?mute(' (not in every step)'):'']:t.friend?h('span',{class:'mute'},'not said'):h('span',{class:'nw'},'by aggro')];
const aims=t=>[AIMS[t.type]?h('span',{class:'nw'},AIMS[t.type]):mono(t.type||'?'),t.beside?' and those next to it':'',t.sprites?'':' (no memosprites)'];
/* not that it deals none at all: an effect, a battle event or another enemy can do it (checked with the skills' texts: DamageType in the table does not tell) */
const NONE='no damage in its abilities';
/* everybody, where the skill is aimed at all, and others: on the same way, on another, or at times */
function alsoOthers(v,t){
  const [as,own]=[t.as,t.own].map(l=>hitsList(v,l)),always=l=>l.some(x=>!(x.way||[]).length);
  if(t.own.every(x=>t.as.every(y=>apart(x,y))))return [as,', or ',own];
  return always(t.own)&&!always(t.as)?[own,', at times also ',as]:[as,always(t.own)?', also ':', at times also ',own];
}
const hitsWords=(v,t)=>!t.hits.length?t.marked.length&&!t.marked.every(plain)?[mute(NONE+', marks '),hitsList(v,t.marked,true)]:mute(NONE):!t.own.length?h('span',{class:'mute'},'as aimed'):t.as.length&&!t.one?alsoOthers(v,t):hitsList(v,[...t.as,...t.own]);
/* with what is not known about it: on the way to these targets, or in a skill without damage */
function hitsNode(v,t,key){
  const hidden=!t.hits.length&&(v.piece.hidden||{})[key];
  return [hitsWords(v,t),unsure(unknownIn(v,t.hits.length?t.hits:t.marked)),hidden?mute('; ',listed(hidden.map(mono)),hidden.length>1?' are in there: what they do cannot be told':' is in there: what it does cannot be told'):''];
}
/* as the Currency Wars pages show a field that is true or left out */
const isDynamic=t=>t.dynamic===undefined?mono('?'):t.dynamic?'true':h('span',{class:'mute nw'},'not set');
/* skills with a preference that were tested in game with a taunter (user, 2026-12-25), by AI file and key: Radiating Venom of Skaracabaz (Synthetic), 4.8 */
const TAUNT_TESTED=new Set(['Monster_SW_Boss_01_AI|Skill02']);
/* whether Taunt decides whom it goes for (user, 2026-12-24), and why (core/aiscan.js: tauntIn) */
const TAUNT={aim:['counts','It aims at one character, and a taunted enemy can only select the taunter.'],pick:['counts','Its abilities pick a taunter first.'],
  part:['partly','A taunter decides some of it. The rest is picked without asking who taunts.'],no:['ignored','Its abilities pick by themselves whom it goes for (at random, by place, or by what somebody has or did) and do not ask who taunts.']};
function tauntNode(v,t,key){
  const found=(v.piece.taunt||{})[key],strange=((v.piece.besides||{})[key]||[]).filter(x=>!FX.has(x)),none=!t.hits.length,odd=[...new Set([...none&&(v.piece.hidden||{})[key]||[],...strange,...unknownIn(v,none?t.marked:t.hits)])];
  if(TAUNT[found]){const [word,why]=TAUNT[found],prefers=found==='aim'&&t.picks.some(Boolean),tested=TAUNT_TESTED.has(v.file+'|'+key);
    return [h('span',{class:'tip',title:why+(!prefers?'':' That Taunt goes before its preference '+(tested?'was tested in game with this skill':'is concluded; it was tested in game with one skill')+': see “How this is read” below.')},word),prefers?mute(tested?' (tested)':' (concluded)'):'']}
  if(found==='?'||(!found||found==='you')&&strange.length)return h('span',{class:'tip',title:odd.length?'Its abilities have parts that this page does not know: '+odd.join(', '):'This page cannot tell how it picks whom it goes for.'},'?');
  return h('span',{class:'mute',title:found==='you'?'The player selects a character in it.':!none?'Nothing to choose: its damage goes to everybody, to itself or to its own side.':t.type==='EnemySelect'?'It aims at one character, but nothing was found in its abilities that is done to it.':'No choice of a character was found in its abilities.'},'—');
}
const COLUMNS=[['Skill'],['Aims at','Whom the skill can be aimed at (TargetInfo in its config)'],['Chosen','How the AI file picks the one it aims at'],['Is dynamic','IsDynamicTarget in the skill’s config: the files set it to true or leave it out. '+MEANING.IsDynamicTarget],
  ['Taunt','While the enemy is taunted: whether the one who taunts decides whom the skill goes for'],['Its damage hits','Whom the damage in its abilities goes to. Where they have none, something they start can still deal some: an effect, a battle event or another enemy.']];
const targetsTable=v=>h('div',{class:'scroll'},h('table',{class:'aitable'},h('tr',null,COLUMNS.map(([x,t])=>h('th',{class:t?'tip nw':null,title:t||null},x))),usedSkills(v).map(({key,used})=>{
  const own=forSkill(v,key),t=targetsOf(own,key),name=h('td',null,skill(v,key),h('div',{class:'mute small'},key,used?'':' · not in the AI file'));
  return h('tr',null,name,v.lacks(key)?h('td',{colspan:'5'},noSuch()):[h('td',null,aims(t)),h('td',null,chosen(v,t)),h('td',null,isDynamic(t)),h('td',null,tauntNode(v,t,key)),h('td',null,hitsNode(own,t,key))]);
})));
function targetsTab(v){
  /* both: those on the other tab that also pick targets */
  const [order,aim]=changesBy(v),both=order.filter(x=>x.what.some(w=>w.k==='pick'||w.k==='limit'));
  return [targetsTable(v),h('section',null,h('h3',null,'Only change who gets hit'),aim.length?changesNode(v,aim):h('p',{class:'mute'},'None of its abilities.'),
    both.length?h('p',{class:'small mute'},'Also choose who gets hit, but can change the order, too (more on the Skill order tab): ',both.map((x,i)=>[i?', ':'',h('button',{class:'link mono',onclick:()=>openDef(x.name)},x.name)])):null)];
}

function aiPage(tab,en){
  if(tab==='aifile')return aiFileTab(en);
  const v=viewOf(en);return v.d?h('div',{class:'ai'},freshNote(v),tab==='order'?orderTab(v):targetsTab(v),foot()):noFile(v);
}
export {AI_TABS, isAiTab, aiPage};
