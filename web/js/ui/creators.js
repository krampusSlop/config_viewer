/* "Created by" on the Overview of a battle event: what creates it, with what, and when it joins the fight then. A table below its descriptions (user, 2026-12-31
   and 2027-01-01: "add stages to "Created by" in Battle Event Viewer", "show me how it would look below the descriptions"). The build collects it
   (core/creators.js); the steps are those of the page Autoplay in Mechanics (ui/autoorder.js) */
import {S} from '../core/state.js';
import {stem} from '../core/decode.js';
import {need} from '../core/remote.js';
import {gameName} from '../core/entities.js';
import {TYPES} from '../core/battlescore.js';
import {farmKind} from '../core/farm.js';
import {roleById} from '../core/cw.js';
import {KIND, uniEnts} from '../core/universe.js';
import {h} from './dom.js';
import {ref, folded} from './ability.js';
import {openEntity} from './text.js';
import {stagePlaces} from './mechanics.js';
import {rotationsOf, rotationLines, buffPlaces, plural} from './places.js';
import {openStagePath} from './router.js';
import {openVersion, shownId} from './cw.js';
import {openUni} from './universe.js';
import {hasJoins, idNote, joinSteps, mono, mute} from './autoorder.js';

const small=(...x)=>h('div',{class:'small mute'},x),comma=l=>l.map((x,i)=>[i?', ':'',x]);

/* ----- who ----- */
/* an entry and the version of it that is meant; way: from the ability that it has to what creates the battle event. A Currency Wars character of both seasons is one */
function links(en,list){
  const same=new Map(),role=e=>!!(e.cw&&e.cw.avatar);
  for(const x of list){const k=role(x.e)?[x.e.group,x.e.cw.avatar,x.version].join():x.e.key;if(!same.has(k))same.set(k,[]);same.get(k).push(x)}
  const names=[...same.values()].map(l=>l[l.length-1].e.label);
  return comma([...same.values()].map(l=>{
    const {e,version,way}=l[l.length-1],off=role(e)&&version==='Back',only=e.group==='Monsters'&&version,ids=e.un?'ID '+e.id:(e.cw?'Currency Wars, ID ':'ID ')+l.map(x=>e.cw?shownId(x.e):x.e.id).join(', ');
    const seasons=role(e)&&!S.ents.every(x=>x.group!==e.group||x.cw.avatar!==e.cw.avatar||l.some(y=>y.e===x))?' (Season '+[...new Set(l.flatMap(x=>x.e.cw.seasons))].join(', ')+')':'';
    if(e===en)return h('span',{title:'Through: '+way},'this battle event itself');
    const open=()=>{if(e.un)return openUni(e);if(e.cw)return off?openVersion(e,'Back'):openEntity(e);if(only)S.variant[e.key]=only[0];openEntity(e)};
    return [h('button',{class:'link',title:ids+(/→/.test(way||'')?'. Through: '+way:''),onclick:open},e.label),seasons,off?', Off-Field':'',!role(e)&&names.filter(n=>n===e.label).length>1?mute(' '+(e.cw?shownId(e):e.id)):'',only?mute(' (only variant'+(only.length>1?'s':'')+' '+only.join(', ')+')'):''];
  }));
}
/* a line for each kind of entry */
function entryLines(en,list){
  const by=new Map();for(const x of list){const g=x.e.un?KIND[x.e.un.kind].title:x.e.group;if(!by.has(g))by.set(g,[]);by.get(g).push(x)}
  return [...by].map(([g,l])=>h('div',null,mute(g+': '),links(en,l)));
}
/* where these stages are: a line for each mode of the endgame, for what is farmed, and for each other kind of stage */
function placesIn(key,x){
  const out=x.ends?rotationLines(key,rotationsOf(x.ends,stagePlaces())):[];
  const farm=new Map();for(const f of x.farm||[]){const k=f.path.split('/')[0];if(!farm.has(k))farm.set(k,[]);farm.get(k).push(f)}
  for(const [k,l] of farm)out.push(h('div',null,h('b',null,farmKind(k).name),': ',comma(l.map(f=>h('button',{class:'link',title:'Opens the stage',onclick:()=>openStagePath(f.path)},gameName(f.name)||f.path.split('/')[1])))));
  for(const r of x.rest||[]){
    const names=[...new Set(r.names.map(n=>gameName(n)).filter(Boolean))],kind=TYPES[r.type]?h('b',null,TYPES[r.type]):h('span',null,'StageType ',mono(r.type||'none'));
    out.push(h('div',null,kind,h('span',{class:'mute'},' · '+plural(r.n,'stage')),names.length>3?folded(key+'-'+r.type,plural(names.length,'name')+' of their fights',()=>h('div',{class:'small'},names.join(', '))):names.length?': '+names.join(', '):''));
  }
  return out;
}
const stageLines=(key,x)=>[h('b',null,plural(x.n,'stage')),h('div',{class:'where'},placesIn(key,x))];
/* rows of a table that start the ability: by name, where they have one, and the rotations of the endgame that have them */
function rowLines(key,[table,buff,list]){
  const at=list.filter(x=>x[2]).map(x=>x[0]),name=([id,n])=>{const t=n&&gameName(n);return t?[t,mute(' '+id)]:String(id)};
  return [h('div',null,mute((buff?'Stage buff':'Row')+(list.length>1?'s':'')+' of ',mono(table),': '),comma(list.map(name))),at.length?h('div',{class:'where'},rotationLines(key+'-'+table,rotationsOf(at,buffPlaces()))):null];
}
function whoOf(en,x,key,d){
  const byNo=new Map(S.ents.map(e=>[e.no,e])),list=(x.who||[]).map(([n,version,way])=>({e:n<0?uniEnts()[-1-n]:byNo.get(n),version,way})).filter(y=>y.e);
  const out=[...entryLines(en,list)];
  if(x.every){const [n,of,file]=x.every;out.push(h('div',null,h('b',null,n===of?'every stage':plural(n,'stage')+' of '+of.toLocaleString('en-US')),mute(' (',mono(file),')')))}
  if(x.stages)out.push(stageLines(key,x.stages));
  for(const r of x.rows||[])out.push(rowLines(key,r));
  if((x.configs||[]).length)out.push(h('div',null,mute('Config'+(x.configs.length>1?'s':'')+' without a page here: '),comma(x.configs.map(mono))));
  return out.length?out:[h('span',{class:'mute'},'not known'),small('No config, table or stage in these files leads to it. It is in ',mono(stem(d.file)),'.')];
}

/* ----- the table ----- */
function creatorTable(en){
  const all=need('defs').all,HEAD=['Who','With',...(hasJoins()?['Joins the fight']:[])],list=need('creators')[en.id]||[];
  const row=(x,i)=>{
    const key='be-'+en.id+'-'+i,d=all[x.at],it=d&&[d.kind+' ',ref(d.name,{file:d.file,name:d.parent})],same=JSON.stringify(x.v),mine=j=>j.at===x.at&&JSON.stringify(j.v)===same;
    if(x.by==='task')return [whoOf(en,x,key,d),[it,idNote(x)],mine];
    if(x.by==='offField')return [entryLines(en,x.roles.map(id=>({e:roleById(id),version:'Back'})).filter(y=>y.e)),[it,small('It creates a battle event without saying which. That it is this one is concluded: the rows of ',mono('GridFightRoleStar'),' that name the ability name this battle event.')],mine];
    return [stageLines(key,x.stages),x.by==='setting'?['setting ',mono('_CreateBattleEvent')]:['script ',mono(x.name)],j=>!!j.stages&&(j.script||'')===(x.name||'')];
  };
  /* what is known first */
  const known=x=>x.by!=='task'||['who','every','stages','rows','configs'].some(k=>x[k]),order=[...list.filter(known),...list.filter(x=>!known(x))];
  if(!list.length)return h('p',{class:'mute'},'Not known: nothing in these files that creates battle events names this one.');
  return h('div',{class:'scroll'},h('table',{class:'creatortable'},h('tr',{class:'aphead'},HEAD.map(t=>h('th',null,t))),order.map(x=>{
    const [who,how,test]=row(x,list.indexOf(x)),cells=[who,how,...(HEAD.length>2?[joinSteps(en.id,test)]:[])];
    return h('tr',null,cells.map((c,i)=>h('td',{'data-head':HEAD[i]},c)));
  })));
}
export {creatorTable};
