import {S} from '../core/state.js';
import {h, $} from './dom.js';
import {imgEl} from './images.js';
import {GROUPS} from './sidebar.js';
import {LISTS} from './stages.js';
import {openEntity} from './text.js';
import {render} from './app.js';
import {getBoot} from '../core/remote.js';
import {cwEnts, equipEnts, plotEnts, roleEnts, kindEnts, cwSeason, seasonName, inSeason} from '../core/cw.js';
import {KIND} from '../core/cwmore.js';
import {PAGE, PAGES} from '../core/cwseason.js';
import {characterOrder} from '../core/entities.js';
import {openCw, capital, OTHER_KINDS} from './cw.js';
import {hasUniverse, KIND as UNI} from '../core/universe.js';
import {openUni, TITLE} from './universe.js';
import {itemCard} from './items.js';

/* what the Viewer holds, one card per type */
function homePage(){
  const b=getBoot();
  const card=g=>{
    if(g==='Items')return itemCard();
    const all=S.ents.filter(e=>e.group===g&&!e.hidden);if(!all.length)return null;
    const some=all.filter(e=>(e.score||g==='Mechanics')&&!characterOrder(e)).slice(-6).reverse();
    return h('section',{class:'card'},h('h3',null,g),h('div',{class:'mute small'},all.length+' entries'),
      h('div',null,some.map(e=>h('button',{class:'item',onclick:()=>openEntity(e)},imgEl(e.icon,'','thumb'),e.label))),
      /* the same switch as the sidebar's own "Show all" / "Show fewer"; opening shows only this group, so the others are collapsed
         and back to their short lists */
      S.expanded[g]?h('button',{class:'link small',onclick:()=>{S.expanded[g]=false;render()}},'Show fewer in the sidebar')
        :h('button',{class:'link small',onclick:()=>{S.expanded={[g]:true};S.closed={};for(const x of GROUPS)if(x!==g)S.closed[x]=true;render();$('list').parentElement.scrollTop=0}},'Show all in the sidebar'));
  };
  return h('div',null,h('h2',null,'Honkai: Star Rail config data'),
    h('p',{class:'mute'},'Search by name, ID or file name (Enter shows every match, also among skills, status effects and ability definitions; Advanced search has filters and sorting by base stats), or start from a type. Data loads as you open pages.'),
    h('div',{class:'cards'},GROUPS.map(card),h('section',{class:'card'},h('h3',null,'Stages'),h('div',{class:'mute small'},'Endgame and the Survival Index'),
      LISTS.flatMap(([,l])=>l).map(e=>h('button',{class:'item',onclick:()=>{S.mode='stages';S.stageNav.section=e.keys[0];render()}},e.name))),
      cwEnts().length?h('section',{class:'card'},h('h3',null,h('button',{class:'link',title:'The section’s landing page',onclick:()=>openCw(null)},'Currency Wars')),h('div',{class:'mute small'},capital(seasonName(cwSeason()))+': '+[[roleEnts().filter(e=>e.cw.main),' characters'],[equipEnts(),' equipment entries'],[plotEnts(),' Plot Armors']].map(([l,w])=>[l.filter(e=>inSeason(e,cwSeason())).length,w]).filter(([n])=>n).map(([n,w])=>n+w).join(', ')),
        roleEnts().some(e=>inSeason(e,cwSeason()))?h('button',{class:'item',onclick:()=>openCw(null,false,'chars')},'Characters'):null,
        kindEnts('servant').some(e=>inSeason(e,cwSeason()))?h('button',{class:'item',onclick:()=>openCw(null,false,'servant')},KIND.servant.title):null,
        equipEnts().length?h('button',{class:'item',onclick:()=>openCw(null,false,'equipment')},'Equipment'):null,plotEnts().some(e=>inSeason(e,cwSeason()))?h('button',{class:'item',onclick:()=>openCw(null,false,'plot')},'Plot Armor'):null,
        /* Bonds, Investment Strategies, … (core/cwmore.js), and the gambits, Ascension Levels, the guides, Expected Profit (core/cwseason.js) */
        OTHER_KINDS.filter(k=>kindEnts(k).some(e=>inSeason(e,cwSeason()))).map(k=>h('button',{class:'item',onclick:()=>openCw(null,false,k)},KIND[k].title)),
        PAGES.map(p=>h('button',{class:'item',title:PAGE[p].hint,onclick:()=>openCw(null,false,p)},PAGE[p].title))):null,
      /* its entries are loaded when the section is opened: here only the categories of the mode it opens with */
      hasUniverse()?h('section',{class:'card'},h('h3',null,h('button',{class:'link',title:'The section’s landing page',onclick:()=>openUni(null)},TITLE)),h('div',{class:'mute small'},b.universe.count.toLocaleString('en-US')+' entries in '+b.universe.modes+' modes'),
        b.universe.kinds.map(k=>h('button',{class:'item',onclick:()=>openUni(null,false,k)},UNI[k].title))):null),
    h('p',{class:'mute small'},b.defCount.toLocaleString('en-US')+' definitions from '+b.fileCount.toLocaleString('en-US')+' files · data built '+b.built.slice(0,16).replace('T',' ')+' UTC'),
    b.skipped.length||b.failed.length?h('details',{class:'skipped small'},h('summary',null,'Source files not used ('+(b.skipped.length+b.failed.length)+')'),h('ul',null,[...b.failed,...b.skipped].map(x=>h('li',{class:'mono'},x)))):null);
}
export {homePage};
