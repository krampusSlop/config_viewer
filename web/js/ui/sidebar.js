import {S} from '../core/state.js';
import {h, $} from './dom.js';
import {imgEl} from './images.js';
import {isLoaded, need, load} from '../core/remote.js';
import {render} from './app.js';
import {isCwMode, renderCwList} from './cw.js';
import {isUniMode, renderUniList} from './universe.js';
import {characterOrder} from '../core/entities.js';
import {viewerSearch} from './search.js';
import {itemList} from './items.js';
import {hasItems} from '../core/items.js';
import {tabFor} from './lore.js';

const GROUPS=['Characters','Monsters','Battle Events','Servants','Light Cones','Relics','Items','Mechanics','Skill pools','Ability files'],PREVIEW=8;
function renderList(){
  /* the Currency Wars section has its own list */
  if(isCwMode())return renderCwList();
  if(isUniMode())return renderUniList();
  const q=$('search').value.trim().toLowerCase(),box=$('list'),side=box.parentElement,top=side.scrollTop;
  /* names and IDs are searched at once; file names once their list has arrived */
  const extra=isLoaded('search')?need('search'):null;
  if(q&&!extra)load('search').then(renderList,()=>{});
  box.replaceChildren(h('div',{class:'cwadv small'},h('button',{class:'link',title:'The search page, with filters and sorting by base stats (Enter in the search box opens it too)',onclick:viewerSearch},'Advanced search')));
  for(const g of GROUPS){
    /* too many for one list: by category, and loaded when needed (ui/items.js) */
    if(g==='Items'){const sec=itemList(q);if(sec)box.append(sec);continue}
    let all=S.ents.filter(e=>e.group===g&&!e.hidden&&(!q||(e.label+' '+(e.sub||'')+' '+e.id+' '+(extra?extra[e.no]:e.search||'')).toLowerCase().includes(q)));
    if(!all.length)continue;
    const open=!!S.expanded[g];
    /* short list: entities with loaded abilities first; full list: in ID order; event characters, then trial characters always go last */
    const order=open?(a,b)=>typeof a.id==='number'?a.id-b.id:String(a.label).localeCompare(b.label):(a,b)=>(b.score>0)-(a.score>0);
    all.sort((a,b)=>characterOrder(a)-characterOrder(b)||order(a,b));
    const limit=open?all.length:q?40:PREVIEW;
    const sec=h('details',{class:'grp',open:!!q||!S.closed[g]},h('summary',{class:'cap'},g+' ('+all.length+')'));
    sec.addEventListener('toggle',()=>{if(!q)S.closed[g]=!sec.open});
    for(const e of all.slice(0,limit))sec.append(h('button',{class:'item'+(S.mode==='viewer'&&e===S.sel?' on':''),onclick:()=>{Object.assign(S,{sel:e,tab:tabFor(e,S.tab),def:null,wantDef:null,notFound:null,skillLevel:null,stageCtx:null,wantStage:null,mode:'viewer'});render()}},imgEl(e.icon,'','thumb'),e.label,e.sub?h('span',{class:'mute small'},' '+e.sub):null,open&&typeof e.id==='number'&&!String(e.label).includes(e.id)?h('span',{class:'mute small'},' '+e.id):null,e.score?h('span',{class:'badge'},e.score+(e.score>1?' abilities':' ability')):null));
    if(all.length>limit||open&&all.length>PREVIEW)sec.append(h('button',{class:'link small',onclick:()=>{S.expanded[g]=!open;if(S.mode==='home'||!S.sel)render();else renderList()}},open?'Show fewer':'Show all '+all.length));
    box.append(sec);
  }
  /* file names are searched once their list has arrived */
  if(q&&box.children.length<2)box.append(h('p',{class:'mute small'},extra&&(!hasItems()||isLoaded('items'))?'No matches for “'+$('search').value.trim()+'”.':'Searching…'));
  side.scrollTop=top;
}

/* The switch on the cards of the overviews (the home page's, Currency Wars', Universe's): "Show all in the sidebar" opens the card's groups there and
   closes the others, "Show fewer in the sidebar" takes that back (user, 2027-01-01, on Currency Wars: "there is no Show fewer"). The sidebars call
   syncSwitches() when a group is opened or closed there, so the words always fit */
const sideSwitch=(isOpen,change)=>{
  const b=h('button',{class:'link small sideswitch',onclick:()=>change(!isOpen())});
  b.sync=()=>{b.textContent=(isOpen()?'Show fewer':'Show all')+' in the sidebar'};
  b.sync();return b;
};
const syncSwitches=()=>{for(const b of document.querySelectorAll('.sideswitch'))b.sync()};
/* after a long group was closed: its heading back in sight, without moving the page */
function keepInSight(id){
  const g=document.getElementById(id),side=$('list').parentElement;if(!g)return;
  const d=g.getBoundingClientRect().top-side.getBoundingClientRect().top;if(d<0||d>side.clientHeight-30)side.scrollTop+=d;
}

export {GROUPS, renderList, PREVIEW, sideSwitch, syncSwitches, keepInSight};
