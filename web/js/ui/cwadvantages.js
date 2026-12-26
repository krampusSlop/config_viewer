/* Currency Wars: the Advantage Layout (user, 2026-12-20), its page with the permanent and the seasonal layout
   (#/cw/advantage-layout) and the Advantages' own pages (#/cw/advantage/1031, #/cw/advantage/s2-2051). Not drawn as in the
   game: "i just want the prerequisite relationships to be clear (and resource costs etc.)". Model: core/cwmore.js
   advantageEntities; the section's other kinds: ui/cwmore.js. */
import {S} from '../core/state.js';
import {getBoot} from '../core/remote.js';
import {rows} from '../core/text.js';
import {versionOf} from '../core/classify.js';
import {KIND, advantageTotals} from '../core/cwmore.js';
import {ALL_SEASONS, cwSeason, cwSeasons, kindEnts, seasonName} from '../core/cw.js';
import {h, fmt, list} from './dom.js';
import {imgEl} from './images.js';
import {tableData} from './format.js';
import {openCw, constInt, description, plainText, from, showGroup, filterBy} from './cw.js';
import {showDef} from './ability.js';
import {facts, flag, kindOrder, kindTable, levelConfig} from './cwmore.js';
import {itemLink} from './items.js';

/* the Advantages of one layout, the permanent one or a season's, in ID order; by table ID; and the least each costs with what
   it needs */
const layouts=new Map();
function layoutOf(tab,season){
  const k=tab+'|'+season;
  if(!layouts.has(k)){
    const l=kindEnts('advantage').filter(e=>e.cw.tab===tab&&e.cw.seasons[0]===season).sort(kindOrder);
    layouts.set(k,{list:l,by:new Map(l.map(e=>[e.cw.sid,e])),totals:advantageTotals(l.map(e=>e.row))});
  }
  return layouts.get(k);
}
const layout=e=>layoutOf(e.cw.tab,e.cw.seasons[0]);

/* what they cost: one item, by the name it has in a season (core/cwmore.js advantageItem) */
const costItem=season=>{const l=rows('cwTalentItem');return l.find(r=>r.Seasons.includes(season))||l.find(r=>!versionOf(r.__file))||{}};
const itemName=r=>plainText(r.ItemName)||'item '+(constInt('GridFight_TalentPointItemID')??'');
const price=(n,season,named)=>{const r=costItem(season);return h('span',{class:'nw',title:named?null:itemName(r)+' ×'+n},imgEl(r.ItemCurrencyIconPath,'','inlineicon'),named?itemName(r)+' ×'+fmt(n):fmt(n))};

/* a link with the ID, as several Advantages have the same name */
const link=e=>h('span',{class:'nw'},h('button',{class:'link',title:'Advantage '+e.cw.sid,onclick:()=>openCw(e)},imgEl(e.icon,'','inlineicon'),e.label),h('span',{class:'mute small'},' '+e.cw.sid));
const before=e=>(e.row.PreTalentIDList||[]).map(id=>layout(e).by.get(id)).filter(Boolean);
/* what must be deployed first: one of them, or every one for an IsImportant Advantage */
function needs(e){
  const l=before(e);
  return l.length?h('span',null,l.length>1?h('b',null,e.row.IsImportant?'all of ':'any of '):null,l.map((x,i)=>[i?', ':'',link(x)])):h('span',{class:'mute'},'nothing');
}
/* what it helps open: alone, or as one of the several that are all needed */
function opens(e){
  const l=layout(e).list.filter(x=>before(x).includes(e));
  return l.length?h('span',null,l.map((x,i)=>{const n=before(x).length;return [i?', ':'',link(x),x.row.IsImportant&&n>1?h('span',{class:'mute small',title:'It needs all '+n+' before it'},' (1 of '+n+')'):null]})):h('span',{class:'mute'},'nothing');
}
const total=(e,named)=>{const n=layout(e).totals.get(e.cw.sid);return n===undefined?h('span',{class:'mute'},'–'):price(n,e.cw.seasons[0]??cwSeason(),named)};

/* the columns between name and ID of ui/cwmore.js kindTable */
const ADVANTAGE_HEAD=['Effect','Cost','Total','Needs','Opens'];
const advantageCells=e=>[h('td',{class:'small'},description(e.row.EffectDesc,e.row.EffectParamList||[])),h('td',null,price(e.row.Cost||0,e.cw.seasons[0]??cwSeason())),h('td',null,total(e)),h('td',{class:'small'},needs(e)),h('td',{class:'small'},opens(e))];

/* the item itself. It is not among the section's Items: those are a run's (user) */
function itemBox(r,...more){
  const {Seasons,...row}=r;
  return h('section',{class:'note'},h('div',{class:'head'},imgEl(r.ItemFigureIconPath||r.ItemIconPath,itemName(r),'portrait'),h('div',null,h('h3',null,itemLink(r.ID,itemName(r))),r.ItemDesc?h('div',null,plainText(r.ItemDesc)):null,h('div',{class:'small mute'},more))),
    h('details',{class:'small'},h('summary',null,'The item'),r.ItemBGDesc?description(r.ItemBGDesc,[]):null,tableData([['ItemConfig row',row]])));
}
function advantageHome(){
  const K=KIND.advantage,season=cwSeason(),seasons=season===ALL_SEASONS?cwSeasons().slice().reverse():[season],perm=layoutOf('permanent');
  if(!kindEnts('advantage').length)return h('div',null,h('h2',null,K.title),h('p',{class:'mute'},'The data folder lacks the Advantage Layout’s tables (GridFightTalent, GridFightSeasonTalent).'));
  const items=[...new Set(seasons.map(costItem))].filter(r=>r.ID),others=items.length?rows('cwTalentItem').filter(r=>!items.includes(r)&&itemName(r)!==itemName(items[0])):[],ratio=constInt('GridFight_OCTalentPointRatio');
  const part=(tab,name,l,s,note)=>l.list.length?[h('h3',{class:'plothead'},name+' ('+l.list.length+')',' ',h('button',{class:'link small',onclick:()=>showGroup(tab)},'in the sidebar')),
    h('p',{class:'small mute'},note,' All together: ',price(l.list.reduce((n,e)=>n+(e.row.Cost||0),0),s,true),'.'),kindTable('advantage',l.list)]:null;
  const seasonal=s=>part('seasonal',K.tabs[1][1]+', '+seasonName(s),layoutOf('seasonal',s),s,'Can be deployed once every Permanent Advantage is, and starts anew each season.')
    ||h('div',null,h('h3',{class:'plothead'},K.tabs[1][1]+', '+seasonName(s)),h('p',{class:'mute'},'The data folder has none for it: the current GridFightSeasonTalent lacks the season, and there is no older version’s with its texts.'));
  return h('div',null,h('h2',null,K.title),
    h('p',{class:'mute'},'Needs: what has to be deployed first. With “any of”, one of them is enough; with “all of”, every one is needed. Total: the least an Advantage costs together with everything it needs. Several have the same name, so each stands with its ID, which follows the game’s screen'+(e=>e?': '+e.cw.sid+' is part '+Math.floor(e.cw.sid/1000)+', column '+Math.floor(e.cw.sid/10)%100+', the '+['1st','2nd','3rd'][e.cw.sid%10-1]+' from the top':'')(perm.list.find(e=>e.cw.sid%10===2)||perm.list.find(e=>e.cw.sid%10===1))+'. ',
      h('button',{class:'link',onclick:()=>filterBy({show:'advantage'})},'Filter them on the search page'),'.'),
    items.map((r,i)=>itemBox(r,i?null:'You get them at the end of each run; how many is not in the data.'+(ratio?' Overclock Gambit gives fewer than Standard Gambit: '+ratio+'%, going by GridFight_OCTalentPointRatio.':'')+' Resetting the layout gives them all back.'+
      others.map(x=>' In '+x.Seasons.map(seasonName).join(' and ')+' the same item '+(x.Seasons[0]<season?'was':'is')+' called '+itemName(x)+'.').join(''))),
    part('permanent',K.tabs[0][1],perm,seasons[0],'Stays deployed from season to season.'),seasons.map(seasonal));
}
function advantageOverview(en,season){
  const r=en.row||{},out=h('div'),[l,f]=facts(),own=en.cw.seasons[0],version=versionOf(r.__file);
  if(r.EffectDesc)out.append(h('div',{class:'cap'},'Description'),description(r.EffectDesc,r.EffectParamList||[]));
  f('ID',String(r.ID));
  f('Type',plainText(r.EffectTag));
  f('Cost',price(r.Cost||0,own??season,true));
  f('Total',h('span',null,total(en,true),from('the least it costs with everything it needs'+(own?', after the Permanent Advantages':''))));
  f('Needs',needs(en));
  f('Opens',opens(en));
  f('Battle ability',(en.cw.abilities||[]).length?h('button',{class:'link mono',onclick:()=>showDef(null)},en.cw.abilities.map(a=>a.name).join(', ')):undefined);
  f('IsOCEffective',flag(r.IsOCEffective));
  f('Level config (JsonPath)',levelConfig(r));
  f('Parameters (EffectParamList)',(r.EffectParamList||[]).length?h('span',{class:'mono'},list(r.EffectParamList)):undefined);
  f('Version',version?h('span',null,version,from(Object.hasOwn(getBoot().counts,'cwSeasonTalent')?'the last of Season '+own+'; a later version gave its place to another':'the current GridFightSeasonTalent is not in the data folder')):undefined);
  f('Seasons',own?String(own):h('span',null,'every season',from('a Permanent Advantage stays deployed')));
  out.append(h('dl',{class:'facts'},l),tableData([[(own?'GridFightSeasonTalent':'GridFightTalent')+' row'+(version?' ('+version+')':''),r]]));
  return out;
}

export {ADVANTAGE_HEAD, advantageCells, advantageHome, advantageOverview};
