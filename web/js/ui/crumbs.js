/* The way up from a page: its section and its list, above the title (user, 2026-12-12: "there is also no easy way to get
   back to the Currency Wars landing page after entering an item or something without using Back; probably same with other
   top-level categories"). The top bar's button of the section you are in does the same (main.js). Stages has no landing
   page: its sidebar lists every stage page. */
import {S} from '../core/state.js';
import {h, $} from './dom.js';
import {render} from './app.js';
import {KIND} from '../core/cwmore.js';
import {openCw} from './cw.js';
import {GROUPS} from './sidebar.js';
import {cwAddress, uniAddress} from './router.js';
import {openUni, longName} from './universe.js';
import {KIND as UNI, uniMode} from '../core/universe.js';
import {openItems, itemsAddress} from './items.js';
import {cwSeason, seasonName} from '../core/cw.js';

function goHome(){Object.assign(S,{mode:'home',notFound:null,stageCtx:null,wantStage:null});render()}
/* the home page, with one group's full list in the sidebar and the others folded */
function showViewerGroup(g){
  S.expanded={[g]:true};S.closed=Object.fromEntries(GROUPS.filter(x=>x!==g).map(x=>[x,true]));
  goHome();$('list').parentElement.scrollTop=0;
}
/* a real link, so that it can be opened in a new tab; a plain click stays in the page */
const crumb=(label,href,go,title)=>h('a',{class:'link',href,title,onclick:e=>{if(e.ctrlKey||e.metaKey||e.shiftKey)return;e.preventDefault();go()}},label);
function crumbs(){
  const cw=()=>crumb('Currency Wars',cwAddress(),()=>openCw(null),'The Currency Wars landing page'),home=()=>crumb('Viewer','#/',goHome,'The home page: what the Viewer holds');
  const uni=()=>crumb('Universe',uniAddress(),()=>openUni(null),'The landing page of Simulated Universe and Divergent Universe');
  const e=S.sel,list=
    S.notFound?[S.notFound.startsWith('#/cw')?cw():S.notFound.startsWith('#/universe')?uni():home()]:
    S.mode==='unisearch'?[uni()]:
    S.mode==='uni'?e?[uni(),crumb(UNI[e.un.kind].title,uniAddress(e.un.kind),()=>openUni(null,false,e.un.kind),'All of '+longName(uniMode())+', in a table')]:S.uniView==='home'?[]:[uni()]:
    S.mode==='cwsearch'?[cw()]:
    S.mode==='cw'?!e?S.cwView==='home'?[]:[cw()]:
      [cw(),e.cw.char?crumb('Characters',cwAddress('chars'),()=>openCw(null,false,'chars'),'All characters of '+seasonName(cwSeason())):
        e.cw.plot?crumb('Plot Armor',cwAddress('plot'),()=>openCw(null,false,'plot'),'All Plot Armors of '+seasonName(cwSeason())):
        e.cw.kind?crumb(KIND[e.cw.kind].title,cwAddress(e.cw.kind),()=>openCw(null,false,e.cw.kind),'All '+KIND[e.cw.kind].many+' of '+seasonName(cwSeason())):
        crumb('Equipment',cwAddress('equipment'),()=>openCw(null,false,'equipment'),'All equipment of '+seasonName(cwSeason()))]:
    S.mode==='search'?[home()]:
    S.mode==='viewer'&&e&&e.group==='Items'?[home(),crumb('Items',itemsAddress(),()=>openItems(),'All items, in a table'),crumb(e.cat.label,itemsAddress(e.cat.key),()=>openItems(e.cat.key),'All of this category, in a table')]:
    S.mode==='viewer'&&e?[home(),crumb(e.group,'#/',()=>showViewerGroup(e.group),'The home page, with all of them in the sidebar')]:[];
  return list.length?h('nav',{class:'crumbs small add','aria-label':'Path to this page'},list.map((x,i)=>[i?h('span',{class:'mute','aria-hidden':'true'},' › '):null,x])):null;
}
export {crumbs, goHome};
