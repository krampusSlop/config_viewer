/* The stages of the Survival Index (core/farm.js): what they give, their buff and their fights. Stagnant Shadows and Echoes of War are shown one at a
   time, the other kinds each in one table whose rows open to the fights below them (user, 2026-12-25: "i want A for echo of war and Stagnant Shadow,
   B for the rest"). Amounts are ranges read from the game's lists; averages of counted runs are not shown (user: "the sample sizes are just too low").
   In the address and in S.stageNav a table without an open row is the stage "all" */
import {S} from '../core/state.js';
import {need, mapAll} from '../core/remote.js';
import {RUNS} from '../core/farm.js';
import {gameName} from '../core/entities.js';
import {h, $} from './dom.js';
import {imgEl} from './images.js';
import {textBody, openEntity} from './text.js';
import {render} from './app.js';
import {afterRender, settlePlace} from './router.js';
import {ELEMENT, keptNote} from './format.js';
import {itemLink} from './items.js';
import {stageModel, stageMonsterLink, nodeCard, diffButtons, rankOf, ctxFor, nameOf, monsterEntry, rotationNav, abilityLink} from './stages.js';

/* ----- words for both layouts ----- */
const roman=n=>['0','I','II','III','IV','V','VI','VII','VIII','IX','X'][n]||String(n);
const num=n=>n.toLocaleString('en-US'),nameOfStage=s=>gameName(s.name)||'Stage '+s.id;
const levelName=l=>'Difficulty '+roman(l.n);
/* the levels a page has: those in the game, and with "shut" (Echo of War) also the others */
const levelsOf=(kind,s)=>s.levels.filter(l=>!l.shut||kind.shut),topOf=levels=>levels.filter(l=>!l.shut).at(-1)||levels.at(-1);
const placeOf=s=>[...new Set([s.place,s.world].map(gameName))].filter(Boolean).join(', ');
const cost=(kind,l)=>l.power+' Trailblaze Power per run'+(l.runs>1?', up to '+l.runs+(kind.key==='eow'?' runs per week':' runs at once'):'');
const elementNames=l=>l.map(e=>ELEMENT[e]||e).join(', ');
const badges=s=>[s.event?h('span',{class:'badge',title:'Only while an event runs (ActivityModuleID '+s.event+' in FarmStageUnlockConfig)'},'event'):null,s.kept?h('span',{class:'badge',title:'The files of the current version no longer have this stage. It is shown as it was in version '+s.kept+', the last one that had it'},'until '+s.kept):null];
const levelButtons=(levels,now,set)=>diffButtons(levels.map(l=>[l.n,h('span',null,levelName(l)+(l.shut?' (not in game)':''),h('span',{class:'mute small'},' Lv. '+(l.lv??'?')))]),now.n,set);

/* ----- what a run gives ----- */
const stars=n=>h('span',{class:'rar r'+n},n+'★');
const range=(least,most)=>most>least?least+'–'+most:String(least);
const NO_NUMBER='where no number stands, the data does not say how many',UNKNOWN='How many is not in the data',UNREAD='The drop list of this level does not read like those that counted runs confirm, so no amounts are shown';
/* "×2–3" */
const times=(least,most)=>least===undefined?null:h('span',{class:'nw',title:most>least?(least?least+' in every run and 1 more in some of them':'1 in some of the runs')+'; how often is not in the data':null},'×'+range(least,most));
const itemChip=(d,id,...more)=>{const x=d.items[id];return h('span',{class:'lootitem'},itemLink(id,x&&gameName(x.name),x&&x.icon),x&&x.stars&&more.length?[' ',stars(x.stars)]:null,more.length?[' ',...more]:null)};
const mats=(d,g)=>g.mats.map(([id,...n])=>itemChip(d,id,times(...n)));
const common=(d,g)=>g.common.map(id=>itemChip(d,id,null));
/* Trailblaze EXP and Credits: first the one with the larger number, which are the Credits where a stage is there for them */
const also=(d,g)=>[...g.also].sort((a,b)=>(b[1]||0)-(a[1]||0)).map(([id,n])=>h('span',{class:'lootitem',title:n?null:UNKNOWN},itemChip(d,id),n?h('span',{class:'nw'},' ×'+num(n)):null));
const relics=g=>[...g.relics].reverse().map(([r,...n],i)=>[i?h('span',{class:'mute'},' · '):null,h('span',{class:'nw'},stars(r),n.length?[' ',times(...n)]:null)]);
const entity=(group,id)=>{const e=S.ents.find(x=>x.group===group&&x.id===id);return h('span',{class:'lootitem'},e?h('button',{class:'link',title:group.replace(/s$/,'')+' '+id,onclick:()=>openEntity(e)},imgEl(e.icon,'','thumb'),e.label):group.replace(/s$/,'')+' '+id)};
const sets=g=>g.sets.map(id=>entity('Relics',id));
const cones=g=>g.cones.length?h('details',{class:'small'},h('summary',null,'In some of the runs one of '+g.cones.length+' Light Cones, at random'),h('div',{class:'inset loot'},g.cones.map(id=>entity('Light Cones',id)))):null;
const unread=g=>g.unread?h('div',{class:'small mute'},UNREAD+'.'):null;

/* What each difficulty gives, for one stage or for all of a kind; stages that give the same amounts share a table. A material has its name where all of
   them have the same one, else its stars. Folded, with where the amounts come from (user, 2026-12-22: added detail "collapsible and indented") */
function everyLevel(kind,d,stages){
  const alike=new Map(),inGame=s=>s.levels.filter(l=>!l.shut),items=s=>[...new Set(inGame(s).flatMap(l=>l.gives.mats.map(m=>m[0])))];
  for(const s of stages){const k=JSON.stringify(inGame(s).map(({n,lv,gives:g})=>[n,lv,g.relics,g.mats.map(([id,...x])=>[d.items[id]?.stars,...x]),g.also,!!g.common.length,!!g.cones.length]));if(!alike.has(k))alike.set(k,[]);alike.get(k).push(s)}
  const cell=x=>h('td',null,x===undefined?h('span',{class:'mute'},'–'):x[0]===undefined?h('span',{class:'mute tip',title:UNKNOWN},'?'):h('b',null,x.length>1?range(...x):num(x[0])));
  const table=group=>{
    const levels=inGame(group[0]),ids=items(group[0]),same=group.every(s=>items(s).join()===ids.join()),any=f=>[...new Set(levels.flatMap(l=>f(l.gives)))],cols=[];
    for(const r of any(g=>g.relics.map(x=>x[0])).sort((a,b)=>b-a))cols.push([[stars(r),' relics'],g=>g.relics.find(x=>x[0]===r)?.slice(1)]);
    ids.forEach(id=>cols.push([same?itemChip(d,id,null):[stars(d.items[id]?.stars),' material'],g=>g.mats.find(x=>x[0]===id)?.slice(1)]));
    if(levels.some(l=>l.gives.cones.length))cols.push(['Light Cone, at random',g=>g.cone]);
    if(levels.some(l=>l.gives.common.length))cols.push(['Common materials',g=>g.common.length?[]:undefined]);
    for(const id of any(g=>g.also.map(x=>x[0])))cols.push([itemChip(d,id),g=>g.also.find(x=>x[0]===id)?.slice(1)]);
    return h('table',{class:'counts'},h('tr',null,h('th',null,'Difficulty'),h('th',null,'Enemies'),cols.map(c=>h('th',null,c[0]))),
      levels.map(l=>h('tr',null,h('td',null,roman(l.n)),h('td',{class:'nw'},'Lv. '+(l.lv??'?')),cols.map(([,f])=>cell(f(l.gives))))));
  };
  const runs=RUNS[kind.key];
  return h('details',{class:'small'},h('summary',null,'Rewards per run at every difficulty, and where the amounts come from'),h('div',{class:'inset'},
    [...alike.values()].map(group=>[alike.size>1?h('div',{class:'cap'},[...new Set(group.map(nameOfStage))].join(', ')):null,h('div',{class:'scroll'},table(group))]),
    h('p',{class:'mute'},'The amounts of Trailblaze EXP and Credits are in the data as such. The others are read from the game’s drop lists (DropList): these are bare numbers, and what each one stands for was worked out by comparing all lists with the rewards that the game shows. ',
      runs?'The averages of '+num(runs)+' counted runs agree with it.':'There are no counted runs of '+kind.name+', but its lists are those of Cavern of Corrosion one difficulty higher, and the averages of '+num(RUNS.cavern)+' counted runs agree with those.',
      ' “2–3” is 2 in every run and a third in some of them; how often is not in the data. “?”: the data does not say how many.')));
}

/* ----- the buff and the fights ----- */
/* the text is in the stage's own table, its ability is named by the stage (StageConfig StageAbilityConfig) */
function buffOf(l){
  if(!l.buff)return null;
  const names=[...new Set(mapAll(l.stages,id=>stageModel(id).abilities||[]).flat())];
  return [textBody(l.buff.desc,l.buff.params),names.length?h('div',{class:'small'},h('span',{class:'k'},'Ability: '),names.map((n,i)=>[i?', ':'',abilityLink(n)])):null];
}
/* each run of a Calyx is one of three fights. Which one: queued runs are not all the same (user, 2026-12-25) */
function fights(kind,s,l){
  const n=l.stages.length;
  return [n>1?h('div',{class:'small mute'},'Each run is one of these '+n+' fights. Which one is not in the data, probably at random: queued runs are not all the same.'):null,
    h('div',{class:'nodes'},mapAll(l.stages,(id,i)=>nodeCard({title:n>1?'Fight '+(i+1)+' of '+n:'Enemies',ctxTitle:kind.name+' '+nameOfStage(s)+' · '+levelName(l)+(n>1?' · fight '+(i+1):''),events:[id]},new Set())))];
}
/* every enemy of a level once, the highest rank first, with its weaknesses */
function enemies(kind,s,l){
  const seen=new Map();
  const weak=id=>{const m=monsterEntry(id);return m&&(elementNames(m.row.StanceWeakList||[])||'no weakness')};
  for(const model of mapAll(l.stages,stageModel))for(const w of model.waves||[])for(const g of w.groups)for(const id of g.monsters){const k=nameOf(id)+'|'+weak(id);
    if(!seen.has(k))seen.set(k,[id,ctxFor(model,kind.name+' '+nameOfStage(s)+' · '+levelName(l)+' · wave '+w.n,w,g,[kind.key,s.id,l.n].join('/'))])}
  return [...seen.values()].sort((a,b)=>rankOf(b[0])-rankOf(a[0])).map(([id,ctx])=>{const t=(monsterEntry(id)||{en:{}}).en.template;
    return h('span',{class:'lootitem'},t?imgEl(t.RoundIconPath||t.IconPath,'','thumb'):null,stageMonsterLink(id,ctx),weak(id)?h('span',{class:'mute small'},' '+weak(id)):null)});
}

/* ----- one stage at a time ----- */
/* the one shown first: the newest of those that are always there */
const newest=list=>{const always=list.filter(s=>!s.event&&!s.kept);return (always.length?always:list).reduce((a,b)=>b.id>a.id?b:a)};
function onePage(kind,d){
  const {key}=kind,nav=S.stageNav,list=d.stages,s=list.find(x=>x.id===nav.group[key])||newest(list),levels=levelsOf(kind,s),k=key+':'+s.id,l=levels.find(x=>x.n===nav.diff[k])||topOf(levels),g=l.gives;
  const line=(label,...x)=>x.flat().filter(Boolean).length?h('div',{class:'lootline'},h('div',{class:'k'},label),h('div',{class:'loot'},x)):null,group=d.groups[s.group];
  return h('div',{class:'farm'},rotationNav(list,list.indexOf(s),x=>nameOfStage(x)+(placeOf(x)?' ('+placeOf(x)+')':''),x=>{nav.group[key]=x.id;render()},null,x=>gameName((d.groups[x.group]||{}).name)||''),
    h('h3',null,group?imgEl(group.icon,'','inlineicon'):null,nameOfStage(s),badges(s)),
    h('div',{class:'small mute'},[group&&gameName(group.name),placeOf(s),cost(kind,l),levelName(l)+' is world level '+l.wl,kind.from+' '+s.id].filter(Boolean).join(' · ')),keptNote(s.kept),
    l.shut?h('div',{class:'note small'},'World level '+l.wl+': this row is in the data but cannot be reached in game.'):null,
    levelButtons(levels,l,n=>{nav.group[key]=s.id;nav.diff[k]=n;render()}),
    h('div',{class:'node rewards'},h('h3',null,'Rewards'),
      line('Relics per run',g.relics.length?h('div',null,relics(g)):null),line('Relic sets',sets(g)),line('Materials',mats(d,g),common(d,g)),line('Light Cone',cones(g)),line('Also',also(d,g)),unread(g),
      l.shut&&!g.also.length?h('div',{class:'small mute'},'No rewards in the data.'):h('div',{class:'small mute'},NO_NUMBER[0].toUpperCase()+NO_NUMBER.slice(1)+'.'),everyLevel(kind,d,[s])),
    l.buff?h('div',{class:'node'},h('h3',null,'Stage buff'),buffOf(l)):null,
    /* newer stages list none */
    l.elements.length?h('div',{class:'small'},h('span',{class:'k'},'Recommended elements: '),elementNames(l.elements)):null,
    fights(kind,s,l));
}

/* ----- all stages of a kind in one table ----- */
const rowOf=id=>document.querySelector('tr[data-stage="'+id+'"]');
/* shows a page in which rows above a stage's row open or close: the row stays where it is on screen */
function keepRow(id,show){
  const top=()=>{const r=rowOf(id);return r?r.getBoundingClientRect().top:null},was=top();show();
  afterRender(()=>{const now=top(),m=$('main');if(was===null||now===null||Math.abs(now-was)<1)return;if(m.scrollHeight>m.clientHeight)m.scrollTop+=now-was;else scrollBy(0,now-was);settlePlace()});
}
/* the open row, when an address, "Back to stage" or an item leads to it; at: without one the group of this stage */
function rowInView(at){
  let r=document.querySelector('.farmopen');
  if(!r&&at!==undefined)for(r=rowOf(at);r&&!r.classList.contains('farmgroup');)r=r.previousElementSibling;
  if(r){r.scrollIntoView({block:'start'});settlePlace()}
}
function tablePage(kind,d){
  const {key}=kind,nav=S.stageNav,open=d.stages.find(s=>s.id===nav.group[key]),want=nav.diff[key+':'+(open?open.id:'all')],levels=s=>levelsOf(kind,s);
  /* the levels of the kind: those of the stage with the most */
  const all=d.stages.map(levels).reduce((a,b)=>b.length>a.length?b:a),now=all.find(l=>l.n===want)||topOf(all),at=s=>levels(s).find(l=>l.n===now.n)||topOf(levels(s));
  const go=(id,n)=>{nav.group[key]=id;nav.diff[key+':'+id]=n;render()},buffs=d.stages.some(s=>at(s).buff),heads=['Stage','Rewards per run',...(buffs?['Stage buff']:[]),'Enemies and their weaknesses'],body=[];let group;
  /* cost and the enemies' level: so far the same in all stages of a kind */
  const costs=new Set(d.stages.map(s=>cost(kind,at(s)))),lvOf=n=>{const v=d.stages.flatMap(s=>levels(s).filter(l=>l.n===n&&l.lv).map(l=>l.lv));return v.length?range(Math.min(...v),Math.max(...v)):undefined};
  const line=(cls,x)=>x.flat().filter(Boolean).length?h('div',{class:'loot'+cls},x):null;
  mapAll(d.stages,s=>{
    if(d.groups.length&&(!body.length||s.group!==group)){group=s.group;const g=d.groups[group]||{};body.push(h('tr',{class:'farmgroup'},h('th',{colspan:heads.length},imgEl(g.icon,'','inlineicon'),gameName(g.name)||'Other')))}
    const l=at(s),g=l.gives,on=s===open,main=g.mats.length||g.relics.length;
    body.push(h('tr',{class:on?'farmopen':'','data-stage':s.id},
      h('td',{class:'farmname'},h('button',{class:'link','aria-expanded':String(on),title:(on?'Closes':'Opens')+' the '+(l.stages.length>1?'fights':'fight')+' of '+nameOfStage(s)+' ('+s.id+')',onclick:()=>keepRow(s.id,()=>go(on?'all':s.id,now.n))},(on?'▾ ':'▸ ')+nameOfStage(s)),badges(s),h('div',{class:'mute small'},placeOf(s)||'ID '+s.id),l.n!==now.n?h('div',{class:'mute small'},levelName(l)):null,costs.size>1?h('div',{class:'mute small'},cost(kind,l)):null),
      h('td',{class:'farmloot','data-head':heads[1]},line('',main?mats(d,g):also(d,g)),line('',sets(g)),g.relics.length?h('div',null,relics(g)):null,line(' small',common(d,g)),main?line(' small',also(d,g)):null,cones(g),unread(g)),
      buffs?h('td',{class:'farmbuff','data-head':heads[2]},buffOf(l)):null,
      h('td',{'data-head':heads[heads.length-1]},h('div',{class:'loot'},enemies(kind,s,l)))));
    if(on)body.push(h('tr',{class:'farmmore'},h('td',{colspan:heads.length},h('div',{class:'inset'},keptNote(s.kept),h('div',{class:'small mute'},[kind.from+' '+s.id,levelName(l)+' is world level '+l.wl,l.elements.length?'recommended elements: '+elementNames(l.elements):''].filter(Boolean).join(' · ')),fights(kind,s,l)))));
  });
  return h('div',{class:'farm'},h('div',{class:'small mute'},d.stages.length+' stages · '+(costs.size>1?'':[...costs][0]+' · ')+'click a stage to see its fight'+(now.stages.length>1?'s':'')+' · '+NO_NUMBER),
    levelButtons(all.map(l=>({...l,lv:lvOf(l.n)})),now,n=>go(open?open.id:'all',n)),everyLevel(kind,d,d.stages),
    h('div',{class:'scroll'},h('table',{class:'farmtable'},h('tr',{class:'farmheads'},heads.map(x=>h('th',null,x))),body)));
}
function farmPage(kind){
  const d=need('farm:'+kind.key);
  if(!d||!d.stages.length)return h('div',{class:'note'},'No '+kind.name+' stages in the data folder. They come from '+kind.from+', with names from GameplayGuideData'+(kind.key==='ornament'?'.':' or MappingInfo.'));
  return (kind.table?tablePage:onePage)(kind,d);
}
export {farmPage, rowInView, itemChip, stars};
