/* Where stages are used, for lists of them: the rotations of the endgame as links, one mode in a line, many of them folded. On the page Scoring
   (ui/battlescore.js) and for "Created by" on the pages of battle events (ui/creators.js) */
import {rows} from '../core/text.js';
import {gameName} from '../core/entities.js';
import {modeOf} from '../core/endgame.js';
import {buffsOf} from '../core/creators.js';
import {h} from './dom.js';
import {folded} from './ability.js';
import {byKey} from './monster.js';
import {ENDGAME, mazesOf} from './stages.js';
import {openStagePath} from './router.js';

const plural=(n,one,more)=>n.toLocaleString('en-US')+' '+(n===1?one:more||one+'s'),listed=l=>l.map((x,i)=>[i?i===l.length-1?' and ':', ':'',x]);
/* the rotations that have one of these stages, newest first, and how many stages no rotation has. places: stagePlaces() of ui/mechanics.js */
function rotationsOf(ids,places){
  const by=new Map();let lost=0;
  for(const id of ids){const l=places.get(id);if(!l){lost++;continue}for(const p of l){const k=p.sec+'/'+p.group;if(!by.has(k))by.set(k,{...p,label:p.label.split(' · ')[0]})}}
  return {list:[...by.values()].sort((a,b)=>a.sec-b.sec||b.group-a.group),lost};
}
/* the same for stage buffs: those of a rotation's stages, and those to pick from */
function buffPlaces(){
  const out=new Map(),add=(ids,x)=>{for(const id of new Set(ids)){if(!out.has(id))out.set(id,[]);out.get(id).push(x)}},extra=byKey('chGroupExtra','GroupID');
  for(const g of rows('chGroup')){
    const mode=modeOf(g),mazes=mode?mazesOf(g,mode).map(x=>x.maze):[];if(!mazes.length)continue;
    add([...buffsOf(extra.get(g.GroupID)),...mazes.flatMap(buffsOf)],{path:[mode.key,g.GroupID,mazes[mazes.length-1].ID].join('/'),sec:ENDGAME.indexOf(mode),group:g.GroupID,label:mode.name+': '+(gameName(g.GroupName)||'')+' ('+g.GroupID+')'});
  }
  const sec=ENDGAME.findIndex(x=>x.key==='aa');
  for(const g of rows('peakGroup'))add(buffsOf(byKey('peakBoss','ID').get(g.BossLevelID)),{path:'aa/'+g.ID,sec,group:g.ID,label:ENDGAME[sec].name+': '+(gameName(g.Title)||'')+' ('+g.ID+')'});
  return out;
}
/* "Painted Mortal Realm (2029)"; one without a name in the data: its ID */
const rotation=p=>p.label.slice(ENDGAME[p.sec].name.length+2).trim().replace(/^\((\d+)\)$/,'$1');
/* a line for each mode. key: what keeps them open */
function rotationLines(key,at){
  const out=[...new Set(at.list.map(p=>p.sec))].map(sec=>{
    const l=at.list.filter(p=>p.sec===sec),link=p=>h('button',{class:'link',onclick:()=>openStagePath(p.path)},rotation(p));
    return h('div',null,h('b',null,ENDGAME[sec].name),l.length<=3?[': ',listed(l.map(link))]:folded(key+'-'+sec,plural(l.length,'rotation')+', from '+rotation(l[l.length-1])+' to '+rotation(l[0]),()=>h('ul',{class:'ailist small'},l.map(p=>h('li',null,link(p))))));
  });
  if(at.lost)out.push(h('div',{class:'small mute'},(at.list.length?plural(at.lost,'more stage'):plural(at.lost,'stage'))+' of the endgame that no rotation has'));
  return out;
}
export {rotationsOf, buffPlaces, rotation, rotationLines, plural};
