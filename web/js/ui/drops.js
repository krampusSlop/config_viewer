/* What an enemy gives when it is beaten (core/drops.js), a part of its Overview: items as rows and Equilibrium Levels as columns (the user chose it from two
   layouts, 2026-12-25). Everything here has the class add: the single-file viewer has none of it */
import {need} from '../core/remote.js';
import {h} from './dom.js';
import {keptNote} from './format.js';
import {itemChip} from './farm.js';

const num=n=>n.toLocaleString('en-US'),NOT_THERE='How many of an item, and how often, is not in the data.';
/* the kinds of stages (StageType) in words; another one is shown by the name the data has */
const FIGHTS={Mainline:'on the maps and in missions'};
/* where it gives them */
function givenBy(fights){
  if(!fights)return h('p',{class:'small mute'},NOT_THERE);
  const all=Object.entries(fights),n=all.reduce((s,x)=>s+x[1],0);
  if(!n)return h('div',{class:'note small'},h('b',null,'No fight in the data gives them. '),'Only some fights give what their enemies have here (IsUseMonsterDrop in PlaneEvent), and this enemy is in none of these.');
  return h('p',{class:'small mute'},h('span',{class:'tip',title:'Only fights with IsUseMonsterDrop (PlaneEvent) give what their enemies have here. This enemy, in any of its variants, is in '+num(n)+' of them.'},
    num(n)+(n===1?' fight':' fights')+' with this enemy '+(n===1?'gives':'give')+' them'),', '+all.map(([t,k])=>(all.length>1?num(k)+' ':'')+(FIGHTS[t]||'of the kind '+t)).join(', ')+'. '+NOT_THERE);
}
function dropsBlock(en,own){
  const d=need('drops'),x=d&&d.of[en.id];if(!x)return null;
  const out=(...kids)=>h('div',{class:'add drops'},h('h3',null,'Drops'),x.kept&&!own?keptNote(x.kept):null,kids),list=x.list===null?null:d.lists[x.list],none=()=>h('span',{class:'mute'},'–');
  if(!list)return out(h('p',{class:'small mute'},'None: the data has neither items nor character EXP for this enemy, at any Equilibrium Level (MonsterDrop).'));
  const ids=[...new Set(list.flatMap(l=>l[1]))].sort((a,b)=>a-b);
  return out(h('div',{class:'scroll'},h('table',{class:'dropmap'},h('tr',null,h('th',null,'Equilibrium Level'),d.levels.map(l=>h('th',null,l))),
    h('tr',null,h('td',null,'Character EXP'),list.map(([exp])=>h('td',null,exp?num(exp):none()))),
    ids.map(id=>h('tr',null,h('td',null,itemChip(d,id,null)),list.map(l=>h('td',null,l[1].includes(id)?h('b',{class:'yes'},'✓'):none())))))),givenBy(x.fights));
}
export {dropsBlock};
