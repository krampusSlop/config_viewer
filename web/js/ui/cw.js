/* The Currency Wars section (#/cw): a season picker, the Equipment Index's tabs and Plot Armor in the sidebar, landing
   pages for equipment (#/cw) and Plot Armor (#/cw/plot-armor), equipment pages (Overview, Abilities, Recipes), Plot
   Armor pages (#/cw/plot-armor/ID) and the section's search page with filters (#/cw/search). Model: core/cw.js. */
import {S} from '../core/state.js';
import {rows, text, richText} from '../core/text.js';
import {val, stem, isObj} from '../core/decode.js';
import {isLoaded, need, load, Pending, mapAll, getBoot} from '../core/remote.js';
import {ALL_SEASONS, tabOf, seasonName, CW_TABS, COST_TABS, TAB_NAME, TAB_NOTE, typeName, cwEnts, equipEnts, plotEnts, roleEnts, cwById, plotById, roleById, plotTagName, roleName, constIds, roleView, roleStars, isServantEntry, hasVersions, servantOf, roleLevelNote, cwOwnSkill, cwSeasons, cwSeason, inSeason, seasonOf, madeBy, usedIn} from '../core/cw.js';
import {skillRows, levelsOf, rowAtLevel, pickRow, linkedEntities, entityLink} from '../core/queries.js';
import {h, $, fmt, list} from './dom.js';
import {imgEl} from './images.js';
import {tableData} from './format.js';
import {gameText, termsOf, termIds, openEntity, withTerms, withLack, paramLine, skillHeading, linkedBlock} from './text.js';
import {abilitiesTab, levelPicker, showDef} from './ability.js';
import {withIcon} from './images.js';
import {render, rememberBox} from './app.js';
import {sideSwitch, syncSwitches, keepInSight} from './sidebar.js';
import {afterRender} from './router.js';
import {KIND, KINDS, KIND_TABS, PLANES} from '../core/cwmore.js';
import {kindEnts, kindById} from '../core/cw.js';
import {mazeBuffs, mazeBuffParams, mazeBuffOn} from '../core/queries.js';
import {tableName, roleTablePage} from './cwtables.js';
import {kindOrder, kindHome, kindPage, kindTable, kindWhy, kindLink, QUALITY_NAME, planeName} from './cwmore.js';
import {PAGE, PAGES} from '../core/cwseason.js';
import {seasonPage} from './cwseason.js';
import {servantPage} from './cwservants.js';
import {AUTO_TABS, isAutoTab, versionAutoplay} from './autoplay.js';
import {hasAutoTabs} from '../core/autoplay.js';

const CW_TAB_KEYS=['overview','abilities','recipes','text','autoplay','aifile','offfield','table'];
/* landing pages: the section's (equipment), Plot Armor's, the characters', each kind's of core/cwmore.js, and the pages that are
   not lists of entries (core/cwseason.js: the gambits, Ascension Levels, the guides, Expected Profit) */
const VIEWS=['home','equipment','plot','chars',...KINDS,...PAGES];
/* the kinds of core/cwmore.js but the servants, which the section lists right after the characters */
const OTHER_KINDS=KINDS.filter(k=>k!=='servant');
const isCwMode=()=>S.mode==='cw'||S.mode==='cwsearch';
/* Advanced and Privileged Equipment in recipe order (the last four digits name the two Basic Equipment), the rest by ID */
const cwOrder=(a,b)=>{const k=e=>e.cw.tab==='advanced'||e.cw.tab==='privileged'?e.id%10000:0;return k(a)-k(b)||a.id-b.id};
const byId=(a,b)=>a.id-b.id;
/* the ID an entry goes by: a servant's ServantID, whose address has its character's ID (core/cw.js servantEntities) */
const shownId=e=>e.cw.sid??e.id;
const plural=(n,a,b)=>n+' '+(n===1?a:b);
const capital=s=>s.charAt(0).toUpperCase()+s.slice(1);
/* with all seasons together, which one an entry is of, where it is not in all of them: many have the same name in both */
const seasonTag=e=>cwSeason()===ALL_SEASONS&&e.cw.seasons.length&&e.cw.seasons.length<cwSeasons().length?h('span',{class:'mute small',title:'Season '+e.cw.seasons.join(', ')},' S'+e.cw.seasons.join(', S')):null;

/* opens an entry (null: a landing page: the section's, or with view "equipment", "plot", "chars", … a category's).
   keep: the other version of the same equipment (Advanced / Privileged) or character (Aeon ★ Aha's costs), which stays
   on the same tab, definition and scroll position */
function openCw(e,keep,view){
  Object.assign(S,{mode:'cw',sel:e||null,notFound:null,wantDef:null,skillLevel:null,stageCtx:null,wantStage:null});
  if(!e)S.cwView=VIEWS.includes(view)?view:'home';
  if(!keep)S.def=null;
  if(!CW_TAB_KEYS.includes(S.tab))S.tab='overview';
  if(e&&!inSeason(e,cwSeason()))S.cwSeason=e.cw.seasons[e.cw.seasons.length-1];
  render();
  if(!keep)afterRender(()=>{$('main').scrollTop=0});
}
/* opens a character or servant in a version and star, which its page then shows; as a view (core/cw.js cwView), in its own */
function openVersion(e,v,star){
  if(v&&e.cw.versions.includes(v))S.cwVersion[e.key]=v;if(star&&e.cw.stars.includes(star))S.cwStar[e.key]=star;openCw(e);
}
const openCwView=view=>openVersion(isServantEntry(view)?servantOf(view):roleById(view.id),view.cwv.v,view.cwv.star);
/* opens an entry of the section on its Abilities tab, at a definition (or the first one of a name) */
function openAbility(e,def,version){
  if(version&&hasVersions(e)&&e.cw.versions.includes(version))S.cwVersion[e.key]=version;
  S.tab='abilities';S.def=typeof def==='string'?(need('defs').defs.get(def)||[])[0]||null:def;openCw(e,true);afterRender(()=>{$('main').scrollTop=0});
}
/* the Seasons column of the search page's tables */
const seasonCell=e=>e.cw.seasons.length?e.cw.seasons.join(', '):h('span',{class:'mute',title:'The data gives it no season, so every season lists it'},'every');
function chooseSeason(n){
  S.cwSeason=n;
  /* an entry or a category the new season does not have gives way to the season's landing page (no Plot Armor in Season 1) */
  if(S.mode==='cw'&&S.sel&&!inSeason(S.sel,n)){S.sel=null;S.def=null}
  if(S.mode==='cw'&&!S.sel&&S.cwView==='plot'&&!plotEnts().some(e=>inSeason(e,n)))S.cwView='home';
  if(S.mode==='cw'&&!S.sel&&KINDS.includes(S.cwView)&&!kindEnts(S.cwView).some(e=>inSeason(e,n)))S.cwView='home';
  render();
}

/* ----- search filters: on the search page and in its address
   (show=plot&index=basic,emblem&etags=1,7&ematch=all&ptags=1,9&pmatch=all&pdiff=0,3&group=miracles,trail&plane=3&season=all).
   The page searches the season chosen in the sidebar (the latest unless another was picked: season=N or season=all, as on
   the other pages of the section; user, 2026-12-11: the latest season by default).
   Equipment: index tabs (index) and tags (etags, any or all: ematch); Plot Armor: tags (tags, any or all: match) and
   enemy difficulty (diff, 0 for none). Every other category by its groups (groups; user, 2026-12-12: "add filters by
   subcategory to the individual categories"): characters by cost, the kinds of core/cwmore.js by their tabs; a group
   belongs to one category and narrows only that one's list. Investment Strategies also by Plane of Appearance (splane;
   user, 2026-12-12) ----- */
const NO_FILTER={show:'all',index:[],etags:[],ematch:'any',tags:[],match:'any',diff:[],groups:[],splane:[]};
const SHOW=[['all','All'],['chars','Characters'],['servant',KIND.servant.title],['equipment','Equipment'],['plot','Plot Armor'],...OTHER_KINDS.map(k=>[k,KIND[k].title])];
const equipFiltering=f=>f.index.length>0||f.etags.length>0,plotFiltering=f=>f.tags.length>0||f.diff.length>0;
/* the groups of each category, and what its groups are */
const GROUP_TABS={chars:COST_TABS,...Object.fromEntries(KINDS.map(k=>[k,KIND[k].tabs]))},GROUP_KEYS=Object.values(GROUP_TABS).flat().map(([t])=>t);
const GROUP_LABEL={chars:'Cost',bond:'Bond Index',strategy:'Quality',item:'Type',goods:'Store',advantage:'Layout'};
const groupsOf=(f,k)=>(f.groups||[]).filter(t=>GROUP_TABS[k].some(([x])=>x===t)),planesOf=(f,k)=>k==='strategy'?f.splane||[]:[];
const groupFiltering=(f,k)=>groupsOf(f,k).length+planesOf(f,k).length;
const groupKeep=(f,k)=>{const g=groupsOf(f,k),planes=planesOf(f,k);return e=>(!g.length||g.includes(tabOf(e)))&&(!planes.length||planes.some(p=>e.cw.planes.includes(p)))};
/* whether anything narrows the list; "match" only says how two or more tags combine */
const filtering=f=>f.show!=='all'||equipFiltering(f)||plotFiltering(f)||Object.keys(GROUP_TABS).some(k=>groupFiltering(f,k)>0);
const filterParams=f=>[f.show!=='all'?'show='+f.show:null,f.index.length?'index='+f.index.join(','):null,f.etags.length?'etags='+f.etags.join(','):null,
  f.etags.length>1&&f.ematch==='all'?'ematch=all':null,f.tags.length?'ptags='+f.tags.join(','):null,f.tags.length>1&&f.match==='all'?'pmatch=all':null,
  f.diff.length?'pdiff='+f.diff.join(','):null,(f.groups||[]).length?'group='+f.groups.join(','):null,
  (f.splane||[]).length?'plane='+f.splane.join(','):null].filter(Boolean);
const filterKey=f=>filterParams(f).join('&');
/* tags=, match=, diff=: the Plot Armor filters' first names (2026-12-11); btype= and quality=: the groups of Bonds and
   Investment Strategies before every category had them (2026-12-12) */
function readFilter(q){
  const nums=s=>[...new Set(String(s||'').split(',').filter(x=>/^\d+$/.test(x)).map(Number))].sort((a,b)=>a-b);
  const tabs=new Set(CW_TABS.map(([t])=>t));
  const words=(s,ok)=>[...new Set(String(s||'').split(','))].filter(t=>ok.includes(t));
  return {show:['equipment','plot','chars',...KINDS].includes(q.show)?q.show:'all',index:[...new Set(String(q.index||'').split(','))].filter(t=>tabs.has(t)),etags:nums(q.etags),ematch:q.ematch==='all'?'all':'any',
    tags:nums(q.ptags??q.tags),match:(q.pmatch??q.match)==='all'?'all':'any',diff:nums(q.pdiff??q.diff),
    groups:words([q.group,q.btype,q.quality].filter(Boolean).join(','),GROUP_KEYS),splane:nums(q.plane).filter(n=>PLANES.some(([p])=>p===n))};
}
/* Enter in the search box, and the sidebar's link: the search page with the box's text. On the search page the filters
   stay, so a search can be narrowed step by step; from any other page it starts without them, in the sidebar's season */
function advancedSearch(){
  if(S.mode!=='cwsearch')S.cwFilter={...NO_FILTER};
  Object.assign(S,{mode:'cwsearch',query:$('search').value.trim(),notFound:null,searchAll:{}});render();
}
/* the search page with only these filters, e.g. every Plot Armor with one tag */
function filterBy(f){
  Object.assign(S,{mode:'cwsearch',query:'',notFound:null,cwFilter:{...NO_FILTER,...f}});
  $('search').value='';rememberBox();
  render();afterRender(()=>{$('main').scrollTop=0});
}

/* ----- sidebar ----- */
/* a tab is open while searching, when opened by hand, or (until closed by hand) when it holds the entry on screen */
const tabOpen=(tab,q)=>!!q||(S.cwOpen[tab]??(S.mode==='cw'&&!!S.sel&&!!S.sel.cw&&(tabOf(S.sel)===tab||!!S.sel.cw.family&&!S.sel.cw.main&&mainOf(S.sel).cw.tab===tab)));
/* the version of a character the index lists */
const mainOf=en=>en.cw.family?en.cw.family.map(roleById).find(x=>x&&x.cw.main)||en:en;
function renderCwList(){
  const q=$('search').value.trim().toLowerCase(),box=$('list'),side=box.parentElement,top=side.scrollTop;
  /* names, IDs, types and tags are searched at once; ability and internal names once the search list has arrived */
  const extra=isLoaded('search')?need('search'):null;
  if(q&&!extra)load('search').then(()=>{if(isCwMode())renderCwList()},()=>{});
  box.replaceChildren();
  if(!cwEnts().length){box.append(h('p',{class:'mute small'},'The data folder has no Currency Wars tables (GridFightEquipment, GridFightItems, GridFightSpotLight, …).'));return}
  /* a kind's groups (equipment tabs, character costs), each opening like the others */
  const groups=(list,tabs,order)=>{
    for(const [tab,name] of tabs){
      const items=list.filter(e=>tabOf(e)===tab).sort(order);if(!items.length)continue;
      let was=tabOpen(tab,q);
      const sec=h('details',{class:'grp cwgrp',id:'cwgrp-'+tab,open:was},h('summary',{class:'cap'},name+' ('+items.length+')'));
      /* only a change counts: a section made open also fires "toggle" */
      sec.addEventListener('toggle',()=>{if(!q&&sec.open!==was){was=sec.open;S.cwOpen[tab]=sec.open;syncSwitches()}});
      for(const e of items)sec.append(h('button',{class:'item'+(S.mode==='cw'&&e===S.sel?' on':''),title:'ID '+shownId(e),onclick:()=>openCw(e)},imgEl(e.icon,'','thumb'),e.label,e.sub?h('span',{class:'mute small'},' '+e.sub):null,seasonTag(e)));
      box.append(sec);
    }
  };
  box.append(h('div',{class:'cwadv small'},h('button',{class:'link',title:'The search page, with filters (Enter in the search box opens it too)',onclick:advancedSearch},'Advanced search')));
  const seasons=cwSeasons(),season=cwSeason();
  if(seasons.length>1)box.append(h('div',{class:'row versions cwseason',role:'group','aria-label':'Season'},h('span',{class:'small mute'},'Season'),
    [...seasons.map(n=>[n,String(n),'Season '+n+' (GridFightSeasonItem)']),[ALL_SEASONS,'All','All seasons together; S1 and S2 mark the entries of only one']].map(([n,label,title])=>{const on=n===season;
      return h('button',{class:on?'on':'','aria-pressed':String(on),title,onclick:()=>{if(!on)chooseSeason(n)}},label)})));
  const matches=e=>!q||(e.label+' '+(e.sub||'')+' '+shownId(e)+' '+e.id+' '+(extra?extra[e.no]:e.search||'')).toLowerCase().includes(q);
  /* characters: the index's categories, N-Cost Character; a character with versions of several costs (Aeon ★ Aha) once,
     as its main version (core/cw.js roleEntities); searching finds every version */
  const chars=roleEnts().filter(e=>inSeason(e,season)),charsShown=chars.filter(e=>q?matches(e):e.cw.main);
  if(chars.length){
    box.append(h('button',{class:'item cwtop'+(S.mode==='cw'&&!S.sel&&S.cwView==='chars'?' on':''),title:'All characters of '+seasonName(season),onclick:()=>openCw(null,false,'chars')},'Characters',h('span',{class:'mute small'},' ('+charsShown.length+')')));
    groups(charsShown,COST_TABS,byId);
  }
  /* Bonds, Investment Strategies, Investment Environments, Voyage Companions, Opponents, Affixes (core/cwmore.js): each
     a landing page and the index's tabs as groups, like Plot Armor (user, 2026-12-12). The servants after the characters */
  let more=0;
  const kindList=k=>{
    const K=KIND[k],kinds=kindEnts(k).filter(e=>inSeason(e,season)),found=kinds.filter(matches);more+=found.length;
    if(!kinds.length||q&&!found.length)return;
    box.append(h('button',{class:'item cwtop cwnext'+(S.mode==='cw'&&!S.sel&&S.cwView===k?' on':''),title:'All '+K.many+' of '+seasonName(season),onclick:()=>openCw(null,false,k)},K.title,h('span',{class:'mute small'},' ('+found.length+')')));
    groups(found,K.tabs,kindOrder);
  };
  kindList('servant');
  const equip=equipEnts().filter(e=>inSeason(e,season)),all=equip.filter(matches);
  if(equip.length){
    box.append(h('button',{class:'item cwtop cwnext'+(S.mode==='cw'&&!S.sel&&S.cwView==='equipment'?' on':''),title:'All equipment of '+seasonName(season),onclick:()=>openCw(null,false,'equipment')},'Equipment',h('span',{class:'mute small'},' ('+all.length+')')));
    groups(all,CW_TABS,cwOrder);
  }
  /* Plot Armor: the one tab of the game's Plot Armor Index, All Plot Armors, as a group that opens like the equipment
     tabs (user, 2026-12-11: less clutter); their tags (the subtitle) show on hover and are searched */
  const plots=plotEnts().filter(e=>inSeason(e,season)),shown=plots.filter(matches).sort(byId);
  if(plots.length){
    box.append(h('button',{class:'item cwtop cwnext'+(S.mode==='cw'&&!S.sel&&S.cwView==='plot'?' on':''),title:'All Plot Armors of '+seasonName(season),onclick:()=>openCw(null,false,'plot')},'Plot Armor',h('span',{class:'mute small'},' ('+shown.length+')')));
    if(shown.length){
      let was=tabOpen('plot',q);
      const sec=h('details',{class:'grp cwgrp',id:'cwgrp-plot',open:was},h('summary',{class:'cap'},'All Plot Armors ('+shown.length+')'));
      sec.addEventListener('toggle',()=>{if(!q&&sec.open!==was){was=sec.open;S.cwOpen.plot=sec.open;syncSwitches()}});
      for(const e of shown)sec.append(h('button',{class:'item'+(S.mode==='cw'&&e===S.sel?' on':''),title:'ID '+e.id+(e.sub?' · '+e.sub:''),onclick:()=>openCw(e)},imgEl(e.icon,'','thumb'),e.label));
      box.append(sec);
    }
  }
  OTHER_KINDS.forEach(kindList);
  /* the pages that are not lists of entries, found by their titles */
  const pages=PAGES.filter(p=>!q||PAGE[p].title.toLowerCase().includes(q));
  pages.forEach(p=>box.append(h('button',{class:'item cwtop cwnext'+(S.mode==='cw'&&!S.sel&&S.cwView===p?' on':''),title:PAGE[p].hint,onclick:()=>openCw(null,false,p)},PAGE[p].title)));
  if(q&&!all.length&&!shown.length&&!charsShown.length&&!more&&!pages.length)box.append(h('p',{class:'mute small'},extra?'No matches for “'+$('search').value.trim()+'” in '+seasonName(season)+'.':'Searching…'));
  side.scrollTop=top;
}

/* ----- landing pages ----- */
/* opens groups in the sidebar (an equipment tab, a cost, "plot": All Plot Armors, all of a category's) and closes the others */
function showGroups(tabs){
  S.cwOpen=Object.fromEntries([...CW_TABS,...COST_TABS,['plot'],...KIND_TABS].map(([t])=>[t,tabs.includes(t)]));renderCwList();syncSwitches();
  const g=document.getElementById('cwgrp-'+tabs[0]);if(g)g.scrollIntoView({block:'start'});
}
function showGroup(tab){showGroups([tab])}
/* closes them again. Only what is open stays noted, so that an entry's page opens its own group as before */
function hideGroups(tabs){
  S.cwOpen=Object.fromEntries(Object.entries(S.cwOpen).filter(([t,open])=>open&&!tabs.includes(t)));renderCwList();syncSwitches();keepInSight('cwgrp-'+tabs[0]);
}
function cwHome(){
  if(!cwEnts().length)return h('div',null,h('h2',null,'Currency Wars'),h('div',{class:'note'},'The data folder has no Currency Wars tables (GridFightEquipment, GridFightItems, GridFightSeasonItem, GridFightSpotLight, …).'));
  if(S.cwView==='equipment')return equipHome();
  if(S.cwView==='plot')return plotHome();
  if(S.cwView==='chars')return charsHome();
  if(KINDS.includes(S.cwView))return kindHome(S.cwView);
  if(PAGES.includes(S.cwView))return seasonPage(S.cwView);
  const season=cwSeason(),here=l=>l.filter(e=>inSeason(e,season)),all=here(equipEnts()),plots=here(plotEnts()).sort(byId),chars=here(roleEnts()).filter(e=>e.cw.main);
  /* every category links to its page: in a row at the top and as the title of its part (user, 2026-12-12: "the CW landing
     page only has a link for Characters out of the top-level categories") */
  const part=k=>[k,KIND[k].title,here(kindEnts(k)).sort(kindOrder)],kinds=OTHER_KINDS.map(part).filter(x=>x[2].length),servants=part('servant');
  const go=view=>()=>openCw(null,false,view),title=(view,name,n)=>h('h3',n?{class:'plothead'}:null,h('button',{class:'link',onclick:go(view)},name),n?h('span',{class:'mute small'},' '+n):null);
  const categories=[['chars','Characters',chars],servants,['equipment','Equipment',all],['plot','Plot Armor',plots],...kinds].filter(x=>x[2].length);
  const sample=list=>h('div',null,list.slice(0,6).map(e=>h('button',{class:'item',onclick:()=>openCw(e)},imgEl(e.icon,'','thumb'),e.label,seasonTag(e))));
  const sidebar=tabs=>sideSwitch(()=>tabs.every(t=>tabOpen(t)),open=>open?showGroups(tabs):hideGroups(tabs));
  /* one card per group of a category (a cost, an index tab), or per category */
  const group=([tab,name],list,order)=>{const l=list.filter(e=>e.cw.tab===tab).sort(order);return l.length?h('section',{class:'card'},h('h3',null,name),h('div',{class:'mute small'},plural(l.length,'entry','entries')),sample(l),sidebar([tab])):null};
  /* tabs: its groups in the sidebar; the card shows the beginning of the first */
  const category=(view,name,list,tabs)=>h('section',{class:'card'},title(view,name),h('div',{class:'mute small'},plural(list.length,'entry','entries')),sample(list.filter(e=>tabs[0]==='plot'||tabOf(e)===tabs[0])),sidebar(tabs));
  return h('div',null,h('h2',null,'Currency Wars'),
    h('nav',{class:'chips cwcats','aria-label':'Categories'},categories.map(([view,name,l])=>h('button',{title:'All '+name+' of '+seasonName(season),onclick:go(view)},name,h('span',{class:'mute'},' '+l.length))),
      PAGES.map(p=>h('button',{title:PAGE[p].hint,onclick:go(p)},PAGE[p].title))),
    h('p',{class:'mute'},capital(seasonName(season))+', chosen at the top of the sidebar. Pick a category or an entry, or search for one: Enter shows every match on the ',h('button',{class:'link',onclick:advancedSearch},'search page'),', which also has filters.'),
    chars.length?[title('chars','Characters',chars.length),h('div',{class:'cards'},COST_TABS.map(t=>group(t,chars,byId)),servants[2].length?category(...servants,['servants']):null)]:null,
    all.length?[title('equipment','Equipment',all.length),h('div',{class:'cards'},CW_TABS.map(t=>group(t,all,cwOrder)))]:null,
    h('h3',{class:'plothead'},'More'),
    h('div',{class:'cards'},plots.length?category('plot','Plot Armor',plots,['plot']):null,
      kinds.map(([k,name,l])=>category(k,name,l,KIND[k].tabs.map(([t])=>t).filter(t=>l.some(e=>tabOf(e)===t)))),
      PAGES.map(p=>h('section',{class:'card'},title(p,PAGE[p].title),h('div',{class:'mute small'},PAGE[p].hint)))));
}
/* the equipment's landing page: the tabs of the game's Equipment Index with their entries (user, 2026-12-12) */
function equipHome(){
  const season=cwSeason(),all=equipEnts().filter(e=>inSeason(e,season));
  if(!all.length)return h('div',null,h('h2',null,'Equipment'),h('p',{class:'mute'},'No equipment in '+seasonName(season)+'.'));
  const groups=CW_TABS.map(([tab,name])=>[tab,name,all.filter(e=>e.cw.tab===tab).sort(cwOrder)]).filter(x=>x[2].length);
  const tags=[...new Set(all.flatMap(e=>e.cw.tags||[]))].sort((a,b)=>a-b),indexed=all.filter(e=>e.cw.tab!=='unindexed').length;
  /* what it is made of: its recipes, or the entry it is the upgraded version of */
  const madeOf=e=>{const base=e.cw.up&&cwById(e.cw.pair),l=madeBy(e.id,seasonOf(e));
    return base?h('span',null,h('span',{class:'mute'},'upgrade of '),chip(base.id)):l.length?h('span',null,l.map((r,i)=>[i?h('br'):null,r.cost.map((c,j)=>[j?h('span',{class:'mute'},' + '):null,chip(c)])])):null};
  const table=list=>{
    const made=list.map(madeOf),stats=list.map(e=>(e.row||{}).GeneralPropertyList||[]),some=l=>l.some(x=>x&&(!Array.isArray(x)||x.length));
    const effects=list.map(e=>{const r=e.row||{},cons=e.cw.cat==='Consumable',desc=r[cons?'ConsumableDesc':'EquipDesc'];return desc?description(desc,r[cons?'ConsumableParamList':'ParamList']||[]):null});
    const head=['Name',some(made)?'Made from':null,some(stats)?'Stats':null,some(effects)?'Effect':null,'ID'].filter(Boolean);
    return h('table',null,h('thead',null,h('tr',null,head.map(x=>h('th',null,x)))),h('tbody',null,list.map((e,i)=>
      h('tr',null,h('td',null,h('button',{class:'link',title:'ID '+e.id,onclick:()=>openCw(e)},imgEl(e.icon,'','thumb'),e.label),seasonTag(e)),some(made)?h('td',{class:'small'},made[i]):null,
        some(stats)?h('td',{class:'small'},stats[i].map((p,j)=>[j?h('br'):null,stat(p,true)])):null,some(effects)?h('td',{class:'small'},effects[i]):null,h('td',{class:'mono nw'},String(e.id))))));
  };
  return h('div',null,h('h2',null,'Equipment'),
    h('p',{class:'mute'},plural(all.length,'equipment entry','equipment entries')+' in '+seasonName(season)+' (GridFightEquipment, GridFightConsumables): '+groups.map(([,name,l])=>l.length+' '+name).join(', ')+'. A tag below opens the search page with that filter, where filters can be combined; ',
      h('button',{class:'link',onclick:()=>filterBy({show:'equipment'})},'all equipment there'),'.'),
    tags.length?[h('div',{class:'cap'},'Tags'),h('div',{class:'chips'},tags.map(id=>h('button',{title:'Equipment with this tag (GridFightEquipTag)',onclick:()=>filterBy({show:'equipment',etags:[id]})},equipTagName(id),h('span',{class:'mute'},' '+all.filter(e=>(e.cw.tags||[]).includes(id)).length))))]:null,
    groups.map(([tab,name,l])=>[h('h3',{class:'plothead'},name+' ('+l.length+')',' ',h('button',{class:'link small',onclick:()=>showGroup(tab)},'in the sidebar')),table(l)]),
    h('p',{class:'small mute'},'The first six groups are the tabs of the game’s Equipment Index ('+indexed+' entries in '+seasonName(season)+'). Unindexed Equipment: the season’s equipment and consumables the index leaves out (the consumables on GridFight_EquipAtlas_BanList, and types the index does not show, such as the Components of type Plot Armor, which Plot Armor gives). Season 1 cannot be checked in game any more: its Destiny Components are placed in Other Equipment, which is assumed.'));
}

/* ----- characters ----- */
const VERSION_NAME={Front:'On-Field',Back:'Off-Field'};
/* the field or table a value comes from, in small print after it */
const from=x=>h('span',{class:'mute small'},' ('+x+')');
/* the version shown: the one chosen (S.cwVersion; version= in the address), else the first: On-Field where both exist */
const roleVersion=en=>{const v=S.cwVersion[en.key];return en.cw.versions.includes(v)?v:en.cw.versions[0]};
const versionsText=en=>en.cw.versions.length>1?'On-Field and Off-Field':VERSION_NAME[en.cw.versions[0]]+' only';
/* a character's row for one version, in the tables with a Front and a Back row per character */
const versionRow=(kind,en,v)=>rows(kind).find(x=>x.RoleID===en.id&&x.FrontBackType===v);
const bonds=en=>(en.row.TraitList||[]).map(id=>{const t=rows('cwTrait').find(x=>x.ID===id);return {id,name:(t&&plainText(t.TraitName))||'Bond '+id,type:t&&t.TraitType}});
const bondList=en=>bonds(en).map((b,i)=>[i?', ':'',kindById('bond',b.id)?h('button',{class:'link',title:'Bond '+b.id+(b.type?' ('+b.type+')':''),onclick:()=>openCw(kindById('bond',b.id))},b.name):h('span',{title:'Bond '+b.id+(b.type?' ('+b.type+')':'')+' (GridFightTraitBasicInfo)'},b.name)]);
function roleLink(id,v,label){
  const e=roleById(id);if(!e)return h('span',{title:'Not in GridFightRoleBasicInfo'},label||roleName(id));
  return h('button',{class:'link',title:'Currency Wars character '+id+(v&&e.cw.versions.length>1?', '+VERSION_NAME[v]:''),onclick:()=>openVersion(e,v)},label||e.label);
}
const plotChip=id=>{const e=plotById(id);return e?h('button',{class:'link',title:'Plot Armor '+id,onclick:()=>openCw(e)},imgEl(e.icon,'','thumb'),e.label):h('span',{class:'missing',title:'Not in GridFightSpotLight'},String(id))};
const chips=(ids,make)=>ids.map((id,i)=>[i?', ':'',make(id)]);
/* the role tags of a character by the game's names (GridFightRoleTagInfo: DPS, Heal, Shield, and Support for Assist):
   those of its versions together, as the game's character screen shows them (Clara: DPS and Support on both, though her
   On-Field version's list has only DPS; user's screenshots, 2026-12-12) */
function roleTags(en){
  const ids=[...new Set(en.cw.versions.flatMap(v=>(versionRow('cwRoleDisplay',en,v)||{}).CategoryTagList||[]))],all=rows('cwRoleTag'),at=id=>{const i=all.findIndex(r=>r.ID===id);return i<0?1e9:i};
  return ids.sort((a,b)=>at(a)-at(b)).map(id=>{const r=all.find(x=>x.ID===id);return (r&&plainText(r.TagDesc))||id});
}
/* what the game shows as a character's title for a version (GridFightRoleSkillDisplay: "The Great Performer"), and its role tags */
function roleTitle(en,v){
  const d=versionRow('cwRoleDisplay',en,v);if(!d)return null;const tags=roleTags(en);
  return h('span',null,plainText(d.Name)||'',tags.length?h('span',{class:'mute'},' · '+tags.join(', ')):null);
}
/* the kinds of skill the game tags a version's title with (Clara, Master Modder: Skill and Talent on-field; Skill,
   Ultimate and Talent off-field): the types of the skills it shows (FrontShowSkillIDList, BackShowSkillIDList) */
function shownTypes(view){
  /* an Off-Field character's list holds its servant's skills too (Hyacine: Memosprite Skill, Memosprite Talent) */
  const by=new Map();for(const r of [...skillRows(view),...(view.cwv.v==='Back'?linkedEntities(view):[]).flatMap(x=>skillRows(x.en))])if(!by.has(r.SkillID))by.set(r.SkillID,r);
  return [...new Set(view.cwv.shown.map(id=>{const r=by.get(id);return r&&plainText(r.SkillTypeDesc)}).filter(Boolean))];
}
/* the characters' landing page: the index's categories, each with its characters */
function charsHome(){
  const season=cwSeason(),all=roleEnts().filter(e=>inSeason(e,season)),main=all.filter(e=>e.cw.main);
  if(!all.length)return h('div',null,h('h2',null,'Characters'),h('p',{class:'mute'},'No characters in '+seasonName(season)+'.'));
  const table=list=>h('table',null,h('thead',null,h('tr',null,['Name','On-Field / Off-Field','Bonds','Title','ID'].map(x=>h('th',null,x)))),
    h('tbody',null,list.map(e=>h('tr',null,h('td',null,h('button',{class:'link',title:'ID '+e.id,onclick:()=>openCw(e)},imgEl(e.icon,'','thumb'),e.label),seasonTag(e),
      e.cw.family?h('span',{class:'mute small'},' (also '+e.cw.family.filter(id=>id!==e.id).map(id=>roleById(id).cw.cost+'-Cost').join(', ')+')'):null),
      h('td',null,versionsText(e)),h('td',null,bondList(e)),h('td',null,roleTitle(e,roleVersion(e))),h('td',{class:'mono'},String(e.id))))));
  return h('div',null,h('h2',null,'Characters'),
    h('p',{class:'mute'},plural(main.length,'character','characters')+' in '+seasonName(season)+' (GridFightRoleBasicInfo), in the categories of the game’s index. A character with versions of several costs is listed once, under its highest cost (Aeon ★ Aha: 7), and its page switches between them; a character with an On-Field and an Off-Field version switches between those. ',h('button',{class:'link',onclick:()=>filterBy({show:'chars'})},'Filter them on the search page'),'.'),
    COST_TABS.map(([tab,name])=>{const list=main.filter(e=>e.cw.tab===tab).sort(byId);return list.length?[h('h3',{class:'plothead'},name+' ('+list.length+')'),table(list)]:null}),
    h('p',{class:'small mute'},'Cost: Rarity (1 to 5), or 7 for the characters on GridFight_SevenPriceRoleIdList (GridFightConstCommon). On-Field or Off-Field only: FrontBackType; a character without one has both versions (GridFightRoleStar has data for exactly those). Titles are the On-Field version’s.'));
}
/* the star shown on the Abilities and Skill text tabs (S.cwStar; star= in the address): the first unless another is chosen */
const roleStar=en=>{const s=S.cwStar[en.key];return en.cw.stars.includes(s)?s:en.cw.stars[0]||1};
/* the versions of one character by cost (Aeon ★ Aha 4, 5, 7) and its On-Field and Off-Field versions; keeps the place. Also a
   servant's versions; perStar: whether the version on screen differs by star */
function roleSwitches(en,v,tab,perStar=true){
  const fam=(en.cw.family||[]).map(roleById).filter(Boolean).sort((a,b)=>a.cw.cost-b.cw.cost||a.id-b.id),same=c=>fam.filter(x=>x.cw.cost===c).length>1;
  const costs=fam.length>1?h('div',{class:'versions',role:'group','aria-label':'Version by cost'},fam.map(x=>{const on=x===en;
    return h('button',{class:on?'on':'','aria-pressed':String(on),title:x.label+' (ID '+x.id+')'+(x.cw.main?', the version the index lists':''),onclick:()=>{if(on)return;if(x.cw.versions.includes(v))S.cwVersion[x.key]=v;openCw(x,true)}},x.cw.cost+'-Cost'+(same(x.cw.cost)?' ('+x.id+')':''))})):null;
  /* the Off-Field Eidolon/Light Cone tab and a character's special table are the same from either side, and have no stars */
  const sides=!['offfield','table'].includes(tab)&&en.cw.versions.length>1?h('div',{class:'versions',role:'group','aria-label':'On-Field or Off-Field'},en.cw.versions.map(x=>{const on=x===v;
    return h('button',{class:on?'on':'','aria-pressed':String(on),onclick:()=>{if(!on){S.cwVersion[en.key]=x;render()}}},VERSION_NAME[x])})):null;
  /* stars: the skills (and their values) differ by star */
  const star=roleStar(en),stars=(perStar&&['abilities','text'].includes(tab)||isAutoTab(tab)&&v==='Front'&&isObj(en.auto))&&en.cw.stars.length>1?h('div',{class:'versions',role:'group','aria-label':'Star'},en.cw.stars.map(n=>{const on=n===star;
    return h('button',{class:on?'on':'','aria-pressed':String(on),title:n+'-star'+(isServantEntry(en)?'':' (GridFightRoleStar)'),onclick:()=>{if(!on){S.cwStar[en.key]=n;render()}}},n+'★')})):null;
  return costs||sides||stars?h('div',{class:'row cwpair cwswitch'},costs,sides,stars):null;
}
function rolePage(en){
  const season=seasonOf(en),v=roleVersion(en),head=h('div',{class:'head'}),pic=imgEl(en.icon,en.label,'portrait');if(pic)head.append(pic);
  const offField=en.cw.versions.includes('Back'),special=tableName(en),tab=['abilities','text'].includes(S.tab)||hasAutoTabs(en)&&isAutoTab(S.tab)||offField&&S.tab==='offfield'||special&&S.tab==='table'?S.tab:'overview';
  head.append(h('div',null,h('h2',null,en.label),h('div',{class:'mute small'},[en.cw.cost+'-Cost Character',en.cw.versions.length>1?(['offfield','table'].includes(tab)?versionsText(en):VERSION_NAME[v]):VERSION_NAME[en.cw.versions[0]]+' only','Season '+season].join(' · '))));
  const tabs=h('div',{class:'tabs',role:'tablist'},[['overview','Overview'],['abilities','Abilities'],['text','Skill text'],...(hasAutoTabs(en)?AUTO_TABS:[]),...(offField?[['offfield','Off-Field Eidolon/Light Cone']]:[]),...(special?[['table',special]]:[])].map(([k,l])=>h('button',{class:tab===k?'on':'',role:'tab','aria-selected':String(tab===k),onclick:()=>{S.tab=k;render()}},l)));
  /* the version at the chosen star: its config and skills (core/cw.js roleView) */
  const view=()=>roleView(en,v,roleStar(en));
  return h('div',null,head,roleSwitches(en,v,tab),tabs,tab==='abilities'?roleAbilities(view()):tab==='text'?roleSkillText(view()):isAutoTab(tab)?versionAutoplay(tab,en,v,roleStar(en)):tab==='offfield'?roleOffField(en):tab==='table'?roleTablePage(en,season):roleOverview(en,v,season));
}
function roleAbilities(view){
  const w=view.cwv;
  if(!view.config&&!(w.cfgRow&&(w.cfgRow.AbilityList||[]).length)&&!w.r.BackAbilityName)return h('div',{class:'note'},'No abilities: GridFightRoleStar names no config for this version.');
  return h('div',null,h('p',{class:'small mute'},VERSION_NAME[w.v]+' version, '+w.star+'-star.'),abilitiesTab(view));
}
/* a skill's text with the section's markers (<gridfightinfo>, …) and the terms it lists */
function cwTextBody(hash,params,ids,row){const t=richText(hash);return t!==undefined?withLack(withTerms(t,ids,terms=>gameText(cwText(t,params),params,terms),row),t,params,row):h('div',{class:'mono mute'},'hash '+val(hash)+(S.textmap?' (not in TextMap)':''))}
/* Off-Field skills: when they are used, as the game says above the description, here f: ConditionDesc or, in fewer words, ConditionSimpleDesc. In 4.8, 468 of 1,062
   skills have one, all but the passive ones. Joined to the skill's row from GridFightBackSkillExtraDesc, like its terms (core/indexer.js addExtra) */
const conditionBlock=(row,f,params)=>row[f]?h('div',{class:'add'},h('div',{class:'cap'},'Activation condition'),cwTextBody(row[f],row[f.replace('Desc','ParamList')]||params||[],termIds(row,f),row)):null;
const sameText=(a,b)=>!a||!b?!a:String(val(a))===String(val(b))||richText(a)!==undefined&&richText(a)===richText(b);
/* the same in fewer words, for the short description; nothing where the words are the same */
const shortCondition=row=>sameText(row.ConditionSimpleDesc,row.ConditionDesc)?null:conditionBlock(row,'ConditionSimpleDesc',row.SimpleParamList||row.ParamList);
/* where Off-Field skills come from, for a character's page and a servant's */
const offFieldSource=()=>Object.hasOwn(getBoot().counts,'cwBackExtra')?', their terms and activation conditions from GridFightBackSkillExtraDesc.':'.';
const offFieldLacks=()=>Object.hasOwn(getBoot().counts,'cwBackExtra')?null:h('p',{class:'note small'},'GridFightBackSkillExtraDesc is not in the data folder. It has the terms of Off-Field skills and their activation conditions, so both are missing here.');
/* the version's skills at the chosen star, then its servant's, as on the Viewer's character pages */
function roleSkillText(view){
  const w=view.cwv,servant=(linkedEntities(view)[0]||{}).en,levels=levelsOf([...skillRows(view),...(servant?skillRows(servant):[])]),table=skillTable(view);
  const out=h('div',null,h('p',{class:'small mute'},VERSION_NAME[w.v]+' version, '+w.star+'-star: skills '+(w.v==='Back'?'BESkillIDList and BackShowSkillIDList':'SkillOverrideDest and FrontShowSkillIDList')+' (GridFightRoleStar), from '+table+(w.v==='Back'?'':', then '+(view.cw.nova?'those of the character’s Novaflare version that it does not replace':'the character’s own skills it does not replace')+' (AvatarSkillConfig)')+(w.v==='Back'?offFieldSource():'.')+
    (w.v==='Back'?'':' Currency Wars’ own skills (with a name or text of their own) come first, then the replacing skills that take the replaced skill’s text, then the character’s own.')+(servant?' The servant’s skills are at the end.':'')),
    w.v==='Back'?[offFieldLacks(),h('p',{class:'small mute'},roleLevelNote(view))]:h('div',{class:'row'},levelPicker(view,levels)),...cwSkillArticles(view),
    servant?[h('div',{class:'linked'},'Servant skills: ',entityLink(servant)),...cwSkillArticles(servant)]:null);
  if(w.v!=='Back')out.append(h('details',{class:'small mute'},h('summary',null,'Which skill level is used'),roleLevelNote(view)));
  return out;
}
/* the table a character's or servant's Currency Wars skills are in */
const skillTable=view=>view.cwv.v==='Back'?'GridFightBackBESkillConfig':isServantEntry(view)?'GridFightServantSkill':'GridFightFrontSkill';
/* the skills of a character's or servant's version at a star, in the order of its row, at the chosen level or the default (the
   trial character's preset) */
function cwSkillArticles(view){
  const w=view.cwv,servant=isServantEntry(view),table=skillTable(view),out=[],by=new Map();for(const r of skillRows(view)){if(!by.has(r.SkillID))by.set(r.SkillID,[]);by.get(r.SkillID).push(r)}
  /* the normal game's skills, which it keeps or replaces */
  const [ownKind,ownTable,ownList,star]=servant?['servantSkill','AvatarServantSkillConfig','AvatarServantConfig SkillIDList','GridFightServantStar']:['avatarSkill','AvatarSkillConfig','AvatarConfig SkillList','GridFightRoleStar'],whose=servant?'servant':'character';
  const replaced=new Map();(w.r.SkillOverrideDest||[]).forEach((d,i)=>{const s=(w.r.SkillOverrideSrc||[])[i];if(d&&s)replaced.set(d,s)});
  const missing=w.ids.filter(id=>!by.has(id));
  /* a skill replacing one of the normal game's (SkillOverrideSrc -> Dest) often has only parameters: its name, type and
     description are then the replaced skill's (at the same level), filled with these parameters */
  const own=(id,row)=>{const src=replaced.get(id);if(!src||row.SkillName&&!row.borrowed&&row.SkillDesc)return null;const l=rows(ownKind).filter(r=>r.SkillID===src);return l.length?pickRow(l,row.Level||1):null};
  /* Currency Wars' own skills first (user, 2026-12-12), each group in its row's order */
  const place=id=>cwOwnSkill(view,rowAtLevel(by.get(id),view))?0:(w.own||[]).includes(id)?2:1;
  for(const id of [...w.ids,...(w.own||[])].filter(x=>by.has(x)).map((id,i)=>[id,place(id),i]).sort((a,b)=>a[1]-b[1]||a[2]-b[2]).map(x=>x[0])){
    const r0=rowAtLevel(by.get(id),view),base=own(id,r0),row=base?Object.assign({},r0,{SkillName:r0.SkillName||base.SkillName,SkillDesc:r0.SkillDesc||base.SkillDesc,SimpleSkillDesc:r0.SimpleSkillDesc||base.SimpleSkillDesc,
      SkillTypeDesc:r0.SkillTypeDesc||base.SkillTypeDesc,SkillTag:r0.SkillTag||base.SkillTag,SkillIcon:r0.SkillIcon||base.SkillIcon,ExtraEffectIDList:(r0.ExtraEffectIDList||[]).length?r0.ExtraEffectIDList:base.ExtraEffectIDList,
      SimpleExtraEffectIDList:r0.SimpleSkillDesc||(r0.SimpleExtraEffectIDList||[]).length?r0.SimpleExtraEffectIDList:base.SimpleExtraEffectIDList}):r0;
    const name=plainText(row.SkillName)||'Skill '+id;
    out.push(h('article',{class:'skill'},h('h3',null,...withIcon(row.SkillIcon,'icon',skillHeading(view,row,name))),
      h('div',{class:'small mute'},[h('span',{class:'sid'},'ID '+id),row.SkillTriggerKey,plainText(row.SkillTypeDesc),plainText(row.SkillTag),row.MaxLevel>1?'Lv. '+(row.Level||1)+' of '+row.MaxLevel:null,
        w.shown.includes(id)?'shown in game':null,replaced.has(id)?'replaces the '+whose+'’s skill '+replaced.get(id):null,(w.own||[]).includes(id)?h('span',{title:'Not replaced by '+star+': the '+whose+'’s own skill ('+(view.cw.nova?'of its Novaflare version':ownList)+', '+ownTable+')'},'its own skill'):null,
        base?h('span',{title:'This row has parameters only: name and text are those of the skill it replaces ('+ownTable+' '+base.SkillID+', level '+(base.Level||1)+'), with this row’s parameters'},'text from skill '+base.SkillID):null].filter(Boolean).map((x,i)=>[i?' · ':'',x])),
      conditionBlock(row,'ConditionDesc',row.ParamList),
      row.SkillDesc?h('div',null,h('div',{class:'cap'},'Description'),cwTextBody(row.SkillDesc,row.ParamList||[],termIds(row,'SkillDesc'),row)):null,
      row.SimpleSkillDesc&&String(row.SimpleSkillDesc.Hash)!==String((row.SkillDesc||{}).Hash)?h('details',{class:'small'},h('summary',{class:'cap'},'Short description'),shortCondition(row),
        cwTextBody(row.SimpleSkillDesc,row.SimpleParamList||row.ParamList||[],termIds(row,'SimpleSkillDesc'),row)):null,
      /* Demiurge's Odes: whom each is for */
      servant?linkedBlock(id):null,(row.ParamList||[]).length?paramLine(row.ParamList):null));
  }
  if(!by.size)out.push(h('div',{class:'note'},'No skill rows for this version in '+table+'.'));
  if(missing.length)out.push(h('p',{class:'small mute'},'Skill IDs without a row in '+table+': '+missing.join(', ')));
  return out;
}
function roleOverview(en,v,season){
  const r=en.row||{},stars=rows('cwRoleStar').filter(x=>x.ID===en.id).sort((a,b)=>a.Star-b.Star);
  /* the same for every star (checked for all 140) */
  const desc=stars.map(x=>x[v==='Back'?'BackOneWordDesc':'FrontOneWordDesc']).find(Boolean);
  const eq=versionRow('cwRecEquip',en,v),pa=versionRow('cwPlotRecom',en,v),out=h('div');
  const shown=versionRow('cwRoleDisplay',en,v),types=shownTypes(roleView(en,v,en.cw.stars[0]));
  if(desc||shown)out.append(h('div',{class:'cap'},'Description'+(en.cw.versions.length>1?' · '+VERSION_NAME[v]:'')),
    shown&&plainText(shown.Name)?h('div',null,h('b',null,plainText(shown.Name)),types.map(t=>h('span',{class:'badge',title:'The type of a skill the game shows for this version'},t))):null,desc?description(desc,[]):null);
  out.append(...roleDetails(en));
  const facts=[],f=(k,x)=>{if(x!==undefined&&x!==''&&x!==null)facts.push(h('dt',null,k),h('dd',null,x))};
  f('ID',String(en.id));
  const c=S.ents.find(x=>x.group==='Characters'&&x.id===en.cw.avatar);
  f('Character',c?h('span',null,h('button',{class:'link',title:'Its page in the Viewer',onclick:()=>openEntity(c)},c.label),en.cw.nova?' (Novaflare)':'',from('character '+en.cw.avatar+(en.cw.nova?'; EnhancedID of its trial character, SpecialAvatar':''))):h('span',null,en.label,from('character '+en.cw.avatar+', from ActivityAvatarConfig')));
  const servant=servantOf(en);
  f('Servant',servant&&servant.cw.versions.includes(v)?h('button',{class:'link',title:'Its page in this section',onclick:()=>openVersion(servant,v,roleStar(en))},imgEl(servant.icon,'','thumb'),servant.label):undefined);
  f('Cost',h('span',null,String(en.cw.cost),from(en.cw.cost!==r.Rarity?'GridFight_SevenPriceRoleIdList; Rarity '+r.Rarity:'Rarity')));
  const main=mainOf(en);
  f('Index',main===en?h('span',null,(COST_TABS.find(([t])=>t===en.cw.tab)||[])[1]):h('span',null,'listed as its ',roleLink(main.id,null,main.cw.cost+'-Cost version'),' under '+(COST_TABS.find(([t])=>t===main.cw.tab)||[])[1]));
  f('On-Field / Off-Field',h('span',null,versionsText(en),from(r.FrontBackType?'FrontBackType '+r.FrontBackType:'no FrontBackType')));
  const tags=roleTags(en);f('Role',tags.length?h('span',null,tags.join(', '),from('GridFightRoleSkillDisplay CategoryTagList'+(en.cw.versions.length>1?', both versions':''))):undefined);
  f(v==='Back'?'Gauges':'Energy',roleGauges(en,v));
  f('Bonds',(r.TraitList||[]).length?h('span',null,bondList(en),from('TraitList')):undefined);
  /* the game's Character Effect, Technique Buff tab: the character's named technique buffs (core/queries.js mazeBuffs) */
  const tb=mazeBuffs(S.ents.find(x=>x.group==='Characters'&&x.id===en.cw.avatar)).filter(b=>plainText(b.BuffName));
  f('Technique buffs',tb.length?h('span',null,tb.map((b,i)=>h('div',{class:i?'cwnext':null},imgEl(b.BuffIcon,'','thumb'),h('b',null,plainText(b.BuffName)),h('span',{class:'mute small'},' '+b.ID+(mazeBuffOn(b)?', '+mazeBuffOn(b):'')),
    b.BuffDesc?description(b.BuffDesc,mazeBuffParams(b).params):null)),from('AvatarMazeBuff')):undefined);
  const second=(ids,make,field)=>(ids||[]).length?h('div',{class:'small mute'},'Second list ('+field+'): ',chips(ids,make)):null;
  f('Recommended Equipment',eq?h('span',null,(eq.FirstRecommendEquipList||[]).length?chips(eq.FirstRecommendEquipList,id=>equipWithParts(id,season)):h('span',{class:'mute'},'none'),from('GridFightRoleRecommendEquip'),second(eq.SecondRecommendEquipList,id=>equipWithParts(id,season),'SecondRecommendEquipList')):undefined);
  f('Recommended Plot Armor',pa?h('span',null,(pa.FirstRecommendSpotLightList||[]).length?chips(pa.FirstRecommendSpotLightList,plotChip):h('span',{class:'mute'},'none'),from('GridFightRoleRecomSpotLight'),second(pa.SecondRecommendSpotLightList,plotChip,'SecondRecommendSpotLightList')):undefined);
  const compatible=plotEnts().filter(p=>(p.row.SuitableAvatarList||[]).includes(en.id)).sort(byId);
  f('Compatible Plot Armor',compatible.length?h('span',null,chips(compatible.map(p=>p.id),plotChip),from('SuitableAvatarList of each Plot Armor')):undefined);
  f('Star levels',stars.length?h('span',null,stars.map(x=>x.Star).join(', '),from('GridFightRoleStar')):undefined);
  /* its Battle Event: the Off-Field version's abilities and skills (GridFightBackBEConfig, …), a Battle Event in the Viewer */
  const bes=[...new Set(roleStars(en).map(x=>x.BEID).filter(Boolean))],beEnt=id=>S.ents.find(x=>x.group==='Battle Events'&&x.id===id);
  f('Battle Event',bes.length?h('span',null,bes.map((id,i)=>{const b=beEnt(id);return [i?', ':'',b?h('button',{class:'link',title:'Its page in the Viewer',onclick:()=>openEntity(b)},b.label+' ('+id+')'):String(id)]}),from('GridFightRoleStar BEID')):undefined);
  const config=stars.map(x=>x.JsonOverrideConfig).find(Boolean);
  f('Config',config?h('span',null,h('span',{class:'mono'},stem(config)+'.json'),from('GridFightRoleStar JsonOverrideConfig; the On-Field version')):undefined);
  f('ChargeType',(r.ChargeType||[]).length?h('span',{class:'mono'},r.ChargeType.join(', ')):undefined);
  f('Seasons',en.cw.seasons.join(', '));
  out.append(h('dl',{class:'facts'},facts),
    h('div',{class:'small mute'},'Abilities and Skill text: the version’s abilities and skills at each star.'),
    tableData([['GridFightRoleBasicInfo row',r],['GridFightRoleSkillDisplay row ('+VERSION_NAME[v]+')',versionRow('cwRoleDisplay',en,v)],['GridFightRoleRecommendEquip row ('+VERSION_NAME[v]+')',eq],
      ['GridFightRoleRecomSpotLight row ('+VERSION_NAME[v]+')',pa],['GridFightRoleStar row (star 1)',stars[0]]]));
  return out;
}
/* equipment with the two Basic Equipment it is made of, as the game's character screen shows it */
function equipWithParts(id,season){
  const e=cwById(id),made=e&&madeBy(e.cw.up?e.cw.pair:id,season)[0];
  return made?h('span',null,chip(id),h('span',{class:'mute small'},' ('+made.cost.map(c=>(cwById(c)||{}).label||c).join(' + ')+')')):chip(id);
}
/* the game's Character Details (user's screenshot of Clara, 2026-12-12): stats at each star, in its order; then what the
   same rows hold besides, and the DMG Amplification of the Eidolons (core/cw.js eidolonBonus) */
function roleDetails(en){
  const stars=roleStars(en);if(!stars.length)return [];
  const num=x=>x===undefined?undefined:Number(val(x)),list=t=>r=>{const p=(r.GeneralPropertyModifyList||[]).find(x=>x.PropertyType===t);return p?p.Value&&val(p.Value)!==undefined?Number(val(p.Value)):0:undefined};
  const row=([type,get,pct])=>{const vs=stars.map(get);return vs.every(x=>x===undefined)?null:h('tr',null,h('td',null,imgEl((statRow(type)||{}).MiniIconPath,'','thumb'),statName(type)),vs.map(x=>h('td',null,x===undefined?'':fmt(pct?x*100:x)+(pct?'%':''))))};
  const game=[['ExtraHPAddedRatio2',list('ExtraHPAddedRatio2'),true],['ExtraFrontPowerBase',r=>num(r.FrontPowerBase)],['ExtraBackPowerBase',r=>num(r.BackPowerBase)],['ExtraSpeedAddedRatio2',list('ExtraSpeedAddedRatio2'),true],['ExtraHealBase',r=>num(r.ExtraHealBase)],['ExtraShieldBase',r=>num(r.ExtraShieldBase)]].map(row).filter(Boolean);
  const rest=[['ExtraAllDamageTypeAddedRatio4',list('ExtraAllDamageTypeAddedRatio4'),true],['ExtraLuckChanceBase',r=>num(r.LuckChance),true],['ExtraLuckDamageBase',r=>num(r.LuckDamage),true],['ExtraComboRate',list('ExtraComboRate'),true]].map(row).filter(Boolean);
  return [h('h3',{class:'plothead'},'Character Details'),h('table',{class:'rolestats'},h('thead',null,h('tr',null,h('th',null,''),stars.map(r=>h('th',null,r.Star+'★')))),h('tbody',null,game),
      rest.length?h('tbody',{class:'mute'},h('tr',null,h('td',{class:'small',colspan:String(stars.length+1)},'Not on the game’s Character Details screen:')),rest):null),
    en.cw.eidolons?h('div',{class:'small'},h('span',{class:'k'},'DMG Amplification by Eidolon (1 to 6): '),en.cw.eidolons.map(x=>fmt(x*100)+'%').join(' / '),from('GridFightRankAttachment; the same at every star')):null,
    h('div',{class:'small mute'},'GridFightRoleStar. The HP and SPD the game shows on its character screen are not in this data.')].filter(Boolean);
}
/* the gauges of the game's character screen. On-Field: Energy at the start and its maximum (ExtraInitSP, always the same
   at every star; AvatarConfig SPNeed, or GridFightFrontSpecialSP for the ones with energy of their own). Off-Field: what
   ChargeType lists, MaxSP Energy, EnergyBar Charge, Speed SPD (Clara: 55/110, 0/2 and her SPD, as in the user's
   screenshot, 2026-12-12) */
const GAUGE={MaxSP:['Energy','BackInitialSP','BackMaxSP'],EnergyBar:['Charge','BackInitialEnergyBar','BackEnergyBar'],Speed:['SPD'],MaxHP:['Max HP']};
function roleGauges(en,v){
  const r=roleStars(en)[0]||{},num=x=>x===undefined?undefined:Number(val(x));
  if(v==='Back'){
    const l=en.row.ChargeType||[];if(!l.length)return undefined;
    return h('span',null,l.map(t=>{const [name,a,b]=GAUGE[t]||[t],max=b&&num(r[b]);return name+(max?' '+fmt(num(r[a])||0)+'/'+fmt(max):'')}).join(' · '),from('at the start of battle and at most; ChargeType '+l.join(', ')+(l.includes('Speed')?'; its SPD is not in this data':'')));
  }
  const p=(r.GeneralPropertyModifyList||[]).find(x=>x.PropertyType==='ExtraInitSP'),own=rows('cwFrontSP').find(x=>x.RoleID===en.id&&x.Star===r.Star),a=rows('avatar').find(x=>x.AvatarID===en.cw.avatar),max=own?own.MaxSpecialSP:a&&a.SPNeed?num(a.SPNeed):undefined;
  return max?h('span',null,fmt(p&&p.Value&&val(p.Value)||0)+'/'+fmt(max),from('at the start of battle and at most; ExtraInitSP, '+(own?'GridFightFrontSpecialSP '+own.SpecialSPType:'AvatarConfig SPNeed'))):undefined;
}
/* ----- the game's Off-Field Eidolon/Light Cone tab (user's screenshots of Clara, 2026-12-12) -----
   Eidolons: BackendRankList names GridFightBackRoleRank rows (83 of the 84 Off-Field characters, all but King Pom-Pom, who has no Eidolons at all);
   Jing Yuan has an EX Eidolon too (GridFightBackRoleExRank). Light Cone: GridFightBackEquipment, one per character (69),
   a row per Superimposition. */
function roleOffField(en){
  const c=S.ents.find(x=>x.group==='Characters'&&x.id===en.cw.avatar),ids=en.row.BackendRankList||[],ranks=ids.map(id=>rows('cwBackRank').find(x=>x.RankID===id)).filter(Boolean),ex=rows('cwBackExRank').filter(x=>x.RoleID===en.id);
  const cones=rows('cwBackCone').filter(x=>x.RoleID===en.id).sort((a,b)=>a.Level-b.Level);
  const stats=(who,l)=>(l||[]).length?h('div',{class:'small'},h('span',{class:'k'},who+': '),l.map((p,i)=>[i?' · ':'',stat(p)])):null;
  const ability=n=>{const d=(need('defs').defs.get(n)||[])[0];return d?h('button',{class:'link mono',title:'Open it on the Abilities tab',onclick:()=>{if(en.cw.versions.length>1)S.cwVersion[en.key]='Back';showDef(d)}},n):h('span',{class:'mono'},n)};
  /* GridFightRankSkillModify: values of the character's Off-Field skills an Eidolon changes, counted from 1 like the #N of
     a skill's text (Tingyun's Eidolon 4: value 3, the DMG boost, + 0.2); one line per change, for the skill at every star */
  const OP={Add:'+',Mul:'×',Set:'='};
  const changes=id=>{
    const by=new Map();for(const m of rows('cwRankSkill').filter(x=>x.RankID===id)){const how=(m.ModifySkillIndexs||[]).map((n,i)=>'value '+n+' '+(OP[m.ModifyOps[i]]||m.ModifyOps[i])+' '+fmt(val((m.ModifyValues||[])[i]))).join(', '),s=rows('beSkill').find(x=>x.SkillID===m.SkillID),k=(plainText(s&&s.SkillName)||'skill')+'|'+how;if(!by.has(k))by.set(k,[]);by.get(k).push(m.SkillID)}
    return [...by].map(([k,l])=>{const [name,how]=k.split('|');return h('div',{class:'small'},h('span',{class:'k'},'Changes '),name,': '+how,from('GridFightRankSkillModify; skill'+(l.length>1?'s ':' ')+l.join(', ')))});
  };
  const eidolon=(x,n,id)=>h('article',{class:'skill'},h('h3',null,...withIcon(x.IconPath,'icon',h('span',null,h('span',{class:'mute'},n+' '),plainText(x.Name)||'Eidolon '+n))),
    h('div',{class:'small mute sid'},'ID '+id),cwTextBody(x.Desc,x.DescParamList||[],x.ExtraEffectIDList||[],x),(x.DescParamList||[]).length?paramLine(x.DescParamList):null,
    stats('This character',x.OwnerGeneralPropertyList),stats('Ally squad',x.AllMemberGeneralPropertyList),...changes(id),
    /* Blade's is 4, "The maximum number of Charge stacks is reduced to 4"; Moze's 8 likewise */
    x.ModifyEnergyBar?h('div',{class:'small'},h('span',{class:'k'},'Maximum Charge: '),fmt(val(x.ModifyEnergyBar)),from('ModifyEnergyBar')):null,
    (x.RankAbility||[]).length?h('div',{class:'small'},h('span',{class:'k'},x.RankAbility.length>1?'Abilities: ':'Ability: '),x.RankAbility.map((a,i)=>[i?', ':'',ability(a)])):null);
  const out=h('div',null,h('p',{class:'small mute'},'These apply only while the character is off-field, like the game’s tab of this name.',c&&c.row.MaxRank?[' The character’s own Eidolons are on ',h('button',{class:'link',onclick:()=>openEntity(c)},'its page in the Viewer'),'.']:null),h('h3',{class:'plothead'},'Off-Field Eidolon'));
  if(ranks.length)out.append(...ranks.map(x=>eidolon(x,x.Rank,x.RankID)));else out.append(h('div',{class:'note'},'None: its GridFightRoleBasicInfo row lists no BackendRankList.'));
  if(ex.length)out.append(h('h3',{class:'plothead'},'Off-Field EX Eidolon'),...ex.map(x=>eidolon(x,'EX',x.ExRankID)));
  out.append(h('h3',{class:'plothead'},'Off-Field Light Cone'));
  if(!cones.length)out.append(h('div',{class:'note'},'None: GridFightBackEquipment has no row for this character.'));
  else{
    const x=cones[0],e=S.ents.find(y=>y.group==='Light Cones'&&y.id===x.EquipmentID),pct=/%$/.test(x.ParamFormat||''),t=richText(x.BackEquipmentDesc);
    /* #N is the value at each Superimposition, as the game writes it: 4%/6%/8%/10%/12% */
    const at=n=>cones.map(r=>{const p=(r.ParamList||[])[n-1];return p===undefined?'–':fmt(Number(val(p))*(pct?100:1))+(pct?'%':'')}).join('/');
    out.append(h('article',{class:'skill'},h('h4',null,e?h('button',{class:'link',title:'Light Cone '+e.id+', its page in the Viewer',onclick:()=>openEntity(e)},imgEl(e.icon,'','thumb'),e.label):'Light Cone '+x.EquipmentID,h('span',{class:'mute small'},' Superimposition '+cones.map(r=>r.Level).join('/'))),
      h('div',{class:'small mute'},'Takes effect when the character equips this Light Cone and is off-field: its ability is converted to these fixed stats, as the game puts it.'),
      t!==undefined?descriptionText(String(t).replace(/#(\d+)(?:\[\w+\]%?)?/g,(m,n)=>at(+n)),[]):h('div',{class:'mono mute'},'hash '+val(x.BackEquipmentDesc)),
      stats('This character, Superimposition 1',x.OwnerGeneralPropertyList),stats('Ally squad, Superimposition 1',x.AllMemberGeneralPropertyList)));
  }
  out.append(tableData([...ranks.map(x=>['GridFightBackRoleRank row '+x.RankID,x]),...ex.map(x=>['GridFightBackRoleExRank row',x]),...cones.map(x=>['GridFightBackEquipment row, Level '+x.Level,x])]));
  return out;
}
/* the characters whose recommended equipment lists an equipment, for its page (first lists; for a character with both
   versions, "(Off-Field)" where only that version's lists it) */
function equipRecommendedBy(id,season){
  const out=[];
  for(const e of roleEnts().filter(x=>inSeason(x,season))){
    const vs=e.cw.versions.filter(v=>{const r=versionRow('cwRecEquip',e,v);return r&&(r.FirstRecommendEquipList||[]).includes(id)});
    if(vs.length)out.push({role:e.id,row:e.cw.versions.length>1&&vs.length===1?vs[0]:undefined});
  }
  return out;
}

/* ----- Plot Armor ----- */
const diffText=n=>n?'+'+n:'No increase';
/* EnemyDiffLvAdd: how much choosing the Plot Armor raises the enemy difficulty (the game: "Certain Plot Armors will
   increase enemy difficulty", "Enemy difficulty +#1") */
const diffCell=n=>n?h('span',{title:'EnemyDiffLvAdd '+n},'+'+n):h('span',{class:'mute',title:'No EnemyDiffLvAdd'},'No increase');
const tagLink=id=>h('button',{class:'link',title:'Every Plot Armor with this tag, on the search page',onclick:()=>filterBy({show:'plot',tags:[id]})},plotTagName(id));
const tagLinks=ids=>ids.map((id,i)=>[i?', ':'',tagLink(id)]);
/* why Plot Armor is listed in the seasons it is (core/cw.js plotSeasons) */
const seasonNote=seasons=>'the data gives Plot Armor no season; it is listed in the seasons of the characters its tables name (GridFightRoleBasicInfo): Season '+seasons.join(' or ')+', where the game brought it in (user)';
/* Name, Tags, Enemy difficulty, ID (and what matched, on the search page). list: entries, or {e, why, exact} */
function plotTable(list,matched,seasons){
  return h('table',null,h('thead',null,h('tr',null,['Name','Tags','Enemy difficulty',seasons?'Seasons':null,'ID',matched?'Matched':null].filter(Boolean).map(x=>h('th',null,x)))),
    h('tbody',null,list.map(x=>{const e=x.e||x;return h('tr',{class:x.exact?'idmatch':null},
      h('td',null,h('button',{class:'link',title:'ID '+e.id,onclick:()=>openCw(e)},imgEl(e.icon,'','thumb'),e.label)),h('td',null,tagLinks(e.cw.tags)),
      h('td',null,diffCell(e.cw.diff)),seasons?h('td',null,seasonCell(e)):null,h('td',{class:'mono'},String(e.id)),matched?h('td',{class:'mute small'},x.why):null)})));
}
/* the landing page: the game's Plot Armor Index (one tab, All Plot Armors), with its tags and enemy difficulties */
function plotHome(){
  const season=cwSeason(),all=plotEnts().filter(e=>inSeason(e,season)).sort(byId);
  if(!all.length)return h('div',null,h('h2',null,'Plot Armor'),h('p',{class:'mute'},'No Plot Armor in '+seasonName(season)+'.'));
  const count=f=>all.filter(f).length,tags=[...new Set(all.flatMap(e=>e.cw.tags))].sort((a,b)=>a-b),diffs=[...new Set(all.map(e=>e.cw.diff))].sort((a,b)=>a-b);
  const chip=(label,n,title,f)=>h('button',{title,onclick:()=>filterBy(f)},label,h('span',{class:'mute'},' '+n));
  return h('div',null,h('h2',null,'Plot Armor'),
    h('p',{class:'mute'},plural(all.length,'Plot Armor','Plot Armors')+' in '+seasonName(season)+' (GridFightSpotLight). The game’s Plot Armor Index has one tab, All Plot Armors. A tag or an enemy difficulty below opens the search page with that filter, where filters can be combined; ',
      h('button',{class:'link',onclick:()=>filterBy({show:'plot'})},'all Plot Armor there'),'.'),
    h('div',{class:'cap'},'Tags'),h('div',{class:'chips'},tags.map(id=>chip(plotTagName(id),count(e=>e.cw.tags.includes(id)),'Plot Armor with this tag',{show:'plot',tags:[id]}))),
    h('div',{class:'cap'},'Enemy difficulty'),h('div',{class:'chips'},diffs.map(n=>chip(diffText(n),count(e=>e.cw.diff===n),n?'EnemyDiffLvAdd '+n:'No EnemyDiffLvAdd',{show:'plot',diff:[n]}))),
    h('p',null,plural(battlePlots(all).length,'Plot Armor','Plot Armors')+' of '+all.length+' have a battle ability',h('span',{class:'mute'},' (on their Abilities tab, with the reason for the link)'),'; the others are carried out by their level configs alone, which are not in the game data.'),
    h('h3',{class:'plothead'},'All Plot Armors ('+all.length+')'),plotTable(all),
    h('p',{class:'small mute'},'Listed by ID, the game’s order as far as the user has seen it. Season'+(all[0].cw.seasons.length>1?'s':'')+': '+seasonNote(all[0].cw.seasons)+'.'),
    unlinkedNote());
}
/* the equipment a Plot Armor names, in its description (<gridfightinfo type=item id=…>) or as a parameter
   (Blade Collector: 353001, its Component, and 350202, Folding Knife) */
function plotItems(r){
  const ids=new Set(),t=r.Desc?richText(r.Desc):undefined;
  if(t)for(const m of String(t).matchAll(/<gridfightinfo\b[^>]*\btype=item\b[^>]*\bid=(\d+)/gi))ids.add(+m[1]);
  for(const p of r.EffectParamList||[]){const v=Number(val(p));if(Number.isInteger(v)&&cwById(v))ids.add(v)}
  return [...ids];
}
/* GridFightRoleRecomSpotLight: per character two rows, on-field (Front) and off-field (Back), each with a first list
   (up to 4) and a second one. The game shows a character's first list as its Recommended Plot Armor (user, 2026-12-11:
   Yunli, March 7th (The Hunt) and Fugue match it): for a character with an on- or off-field type (GridFightRoleBasicInfo
   FrontBackType), the row of that type (March 7th, off-field, shows Off-Field Expert, which only her off-field row
   has). A character without a type has both versions (GridFightRoleStar), each with its own list: where they differ
   (Clara, Blade, Mydei, Phainon, Hysilens) the version is named. The second lists are not shown in the index.
   -> {shown: [{role, rows}], other: (the row of a character's other type only), second}; rows: the one row listing it */
const ROW_NAME={Front:'On-Field',Back:'Off-Field'};
function recommendations(id){
  const type=new Map(rows('cwRole').map(r=>[r.ID,r.FrontBackType])),byRole=new Map(),out={shown:[],other:[],second:[]};
  for(const r of rows('cwPlotRecom')){if(!byRole.has(r.RoleID))byRole.set(r.RoleID,{});byRole.get(r.RoleID)[r.FrontBackType]=r}
  for(const [role,both] of byRole){
    const listing=k=>['Front','Back'].filter(t=>both[t]&&(both[t][k]||[]).includes(id)),first=listing('FirstRecommendSpotLightList'),second=listing('SecondRecommendSpotLightList');
    const own=type.get(role),one=l=>l.length===1?l[0]:undefined;
    if(first.length)(own&&!first.includes(own)?out.other:out.shown).push({role,row:own?(first.includes(own)?undefined:first[0]):one(first)});
    if(second.length)out.second.push({role,row:one(second)});
  }
  return out;
}
const UNTYPED='Only this version of the character recommends it: the character has an On-Field and an Off-Field version, each with its own list';
/* links to Currency Wars characters; versions of one character by cost (Aeon ★ Aha 4, 5, 7) once, with their costs;
   row: the one version (On-Field, Off-Field) concerned */
function roleList(list,tip){
  const groups=[];
  for(const x of list){const e=roleById(x.role),k=e?e.cw.seasons.join()+'|'+e.cw.avatar:'r'+x.role,g=groups.find(y=>y.k===k&&y.row===x.row);if(g)g.roles.push(x.role);else groups.push({k,row:x.row,roles:[x.role]})}
  return groups.map((g,i)=>{const fam=g.roles.map(roleById).filter(Boolean);
    const one=fam.length===1&&fam[0].cw.family?fam[0]:null;
    return [i?', ':'',roleLink(g.roles[0],g.row),fam.length>1?h('span',{class:'mute small'},' (',fam.map((x,j)=>[j?', ':'',roleLink(x.id,g.row,x.cw.cost+'-Cost')]),')'):one?h('span',{class:'mute small'},' ('+one.cw.cost+'-Cost)'):null,
      g.row?h('span',{class:'mute small',title:tip},' ('+(ROW_NAME[g.row]||g.row)+')'):null]});
}
/* the characters a Plot Armor is related to, for the search page: compatible, and recommended as the game shows it */
function relatedRoles(en){
  const r=recommendations(en.id);
  return [...(en.row.SuitableAvatarList||[]).map(role=>['compatible character',role]),...r.shown.map(x=>['recommended for',x.role])];
}
/* opens an ability definition on its file's page in the Viewer */
function openDefinition(name){
  const d=(need('defs').defs.get(name)||[])[0],file=d&&S.ents.find(x=>x.group==='Ability files'&&x.file===d.file);if(!file)return;
  Object.assign(S,{mode:'viewer',sel:file,tab:'abilities',def:d,wantDef:null,skillLevel:null,stageCtx:null,wantStage:null,notFound:null});render();
}
const defLink=name=>h('button',{class:'link mono',title:'Open it in the Viewer, on its file’s page',onclick:()=>openDefinition(name)},name);
/* the unlinked ones, as links, and the stage buffs whose ability is in no file. __left (core/cw.js plotAbilities): the ability's
   status has the icon of a Plot Armor that is not in the table */
function unlinkedNote(){
  const u=unlinkedAbilities();if(!u.abilities.length&&!u.none.length)return null;
  const of=b=>b.__left?h('span',null,' (its status '+(plainText(b.__left.name)?'“'+plainText(b.__left.name)+'”':b.__left.status)+' has the icon of a Plot Armor '+b.__left.icon+', which is not in the game’s tables)'):null;
  return h('p',{class:'small mute'},u.abilities.length?['Battle abilities of no Plot Armor here: ',u.abilities.map((b,i)=>[i?', ':'',defLink(b.InBattleBindingKey),of(b)]),'.']:null,
    u.none.length?' The stage buff'+(u.none.length>1?'s ':' ')+u.none.join(', ')+' (GridFightSpotLightMazebuff) name'+(u.none.length>1?'':'s')+' an ability that is in no file of the game data.':null);
}
/* the Plot Armors with a battle ability */
const battlePlots=l=>l.filter(e=>(e.cw.abilities||[]).length);
/* the battle abilities no Plot Armor is linked to (core/cw.js plotAbilities), and the stage buffs whose ability is in no file */
function unlinkedAbilities(){
  const linked=new Set(plotEnts().flatMap(e=>(e.cw.abilities||[]).map(a=>a.buff)));
  const open=rows('cwPlotBuff').filter(b=>!linked.has(b.ID)),defs=need('defs').defs;
  return {abilities:open.filter(b=>defs.has(b.InBattleBindingKey)),none:open.filter(b=>!defs.has(b.InBattleBindingKey)).map(b=>b.ID)};
}
function plotPage(en){
  const r=en.row||{},head=h('div',{class:'head'}),pic=imgEl(r.Icon,en.label,'portrait');if(pic)head.append(pic);
  head.append(h('div',null,h('h2',null,en.label),h('div',{class:'mute small'},['Plot Armor',en.cw.seasons.length?(en.cw.seasons.length>1?'Seasons ':'Season ')+en.cw.seasons.join(', '):null].filter(Boolean).join(' · '))));
  const tab=S.tab==='abilities'?'abilities':'overview';
  const tabs=h('div',{class:'tabs',role:'tablist'},[['overview','Overview'],['abilities','Abilities']].map(([k,l])=>h('button',{class:tab===k?'on':'',role:'tab','aria-selected':String(tab===k),onclick:()=>{S.tab=k;render()}},l)));
  return h('div',null,head,tabs,tab==='abilities'?plotAbilitiesTab(en):plotOverview(en));
}
/* the battle abilities linked to it (inferred: see core/cw.js plotAbilities), with the usual ability view */
function plotAbilitiesTab(en){
  if((en.cw.abilities||[]).length)return abilitiesTab(en);
  const config=en.row&&en.row.JsonPath?stem(en.row.JsonPath)+'.json':'a level config';
  return h('div',null,h('div',{class:'note'},'This Plot Armor has no battle ability: '+battlePlots(plotEnts()).length+' others have one, and each of those is linked for a reason given on its own page. What this one does is in its level config, '+config+', which is not in the game data. It most likely changes values before the battle starts: On-Field and Off-Field Strength, for example, are values a character has in Currency Wars like ATK or SPD, and no battle ability raises them for this Plot Armor.'),
    unlinkedNote());
}
function plotOverview(en){
  const r=en.row||{},params=r.EffectParamList||[],remark=rows('cwPlotRemark').find(x=>x.SpotLightID===en.id),bond=r.TraitID?rows('cwTrait').find(x=>x.ID===r.TraitID):undefined;
  const out=h('div');
  if(r.Desc)out.append(h('div',{class:'cap'},'Description'),description(r.Desc,params));
  if(remark&&remark.SpotLightRemark)out.append(h('div',{class:'cap'},'Remark ',h('span',{class:'nm mute small'},'(GridFightSpotLightRemark; [name]: a value from the run)')),description(remark.SpotLightRemark,remark.ParamList||[]));
  /* the description of the 5 Plot Armor with a Bond ends with ":", where the game goes on with the Bond */
  if(r.TraitID)out.append(h('div',{class:'cap'},'Bond ',h('span',{class:'nm mute small'},'(TraitID '+r.TraitID+')')),bond?h('div',null,h('b',null,kindLink('bond',r.TraitID,plainText(bond.TraitName)||'Bond '+r.TraitID)),
    bond.TraitBaseDesc?description(bond.TraitBaseDesc,bond.BaseDescParamList||[]):null,h('div',{class:'small mute'},'Its levels are on the Bond’s page.')):h('div',{class:'mute'},'Not in GridFightTraitBasicInfo.'));
  const facts=[],f=(k,v)=>{if(v!==undefined&&v!==''&&v!==null)facts.push(h('dt',null,k),h('dd',null,v))};
  const flag=x=>x===undefined?h('span',{class:'mute'},'not set'):String(x);
  f('ID',String(en.id));
  f('Plot Armor Index','All Plot Armors');
  f('Tags',en.cw.tags.length?h('span',null,tagLinks(en.cw.tags)):h('span',{class:'mute'},'none'));
  f('Enemy difficulty',en.cw.diff?h('span',null,'+'+en.cw.diff,h('span',{class:'mute small'},' (EnemyDiffLvAdd)')):h('span',{class:'mute'},'No increase (no EnemyDiffLvAdd)'));
  f('Seasons',en.cw.seasons.length?h('span',null,en.cw.seasons.join(', '),h('span',{class:'mute small'},' ('+seasonNote(en.cw.seasons)+')')):h('span',{class:'mute'},'every season (none known)'));
  /* short labels, the field or table in small print after the value: long ones crowd the values out on a phone */
  const suit=(r.SuitableAvatarList||[]).map(role=>({role})),rec=recommendations(en.id);
  /* the game's index: "Compatible Character: …", in this order (user, 2026-12-11) */
  f('Compatible Characters',h('span',null,suit.length?roleList(suit):h('span',{class:'mute'},'none listed'),from('SuitableAvatarList')));
  f('Recommended for',h('span',null,rec.shown.length?roleList(rec.shown,UNTYPED):h('span',{class:'mute'},'no character'),from('GridFightRoleRecomSpotLight, first lists'),
    rec.other.length?h('div',{class:'small mute'},'Only in the row of a version the character does not have (not shown in game): ',roleList(rec.other)):null,
    rec.second.length?h('div',{class:'small mute'},'In second lists (SecondRecommendSpotLightList, not shown in the index): ',roleList(rec.second)):null));
  const items=plotItems(r);
  f('Equipment named',items.length?h('span',null,items.map((id,i)=>[i?', ':'',chip(id)])):undefined);
  /* what carries it out: a battle ability (core/cw.js plotAbilities), its level config, or both */
  const own=en.cw.abilities||[],tab=()=>{S.tab='abilities';render()};
  f('Carried out by',h('span',null,own.length?['the battle ability ',own.map((a,i)=>[i?', ':'',h('button',{class:'link mono',title:'Open it on the Abilities tab',onclick:()=>openAbility(en,a.name)},a.name)]),h('span',{class:'mute small'},' (inferred: why is on the ',h('button',{class:'link',onclick:tab},'Abilities tab'),')')]:null,
    own.length&&r.JsonPath?'; the rest by ':null,r.JsonPath?[own.length?'its level config':'its level config alone',h('span',{class:'mute small'},' (not in the game data)')]:own.length?h('span',{class:'mute small'},'; it has no level config'):'nothing in the game data'));
  f('IsCarry',flag(r.IsCarry));f('IsOCEffective',flag(r.IsOCEffective));
  f('Level config (JsonPath)',r.JsonPath?h('span',null,h('span',{class:'mono'},stem(r.JsonPath)+'.json'),h('span',{class:'mute small'},' (not in the game data)')):undefined);
  f('Parameters (EffectParamList)',params.length?h('span',{class:'mono'},list(params)):undefined);
  out.append(h('dl',{class:'facts'},facts),
    tableData([['GridFightSpotLight row',r],['GridFightSpotLightRemark row',remark],['GridFightTraitBasicInfo row (its Bond)',bond]]));
  return out;
}
const plainText=hash=>{const t=text(hash);return t===undefined?undefined:String(t).replace(/<[^>]*>/g,'')};

/* ----- equipment pages ----- */
/* <textswitch …>…</textswitch> marks text the game highlights once a condition holds (a Bond's level); it is shown as it
   is. <variable name=X …> is a value from the run, shown as [X]. <gridfightinfo type=item id=…> (Plot Armor) is the
   item's name, type=role a character's; <gainotherroletrait> marks a Bond taken from another character and is dropped.
   A placeholder without a format (#1 in Awesome Shades' "#1/#2/#3[i]") is filled too when there is a parameter for
   it: the game shows 180/240/300 there (user, 2026-12-06); without one it stays (Seclusion's "Nodes Required: #1",
   a value from the run). Only here: elsewhere game text also uses #1 as plain text ("Genius Society member #1"). */
function infoName(attrs){
  const type=(attrs.match(/\btype=(\w+)/)||[])[1],id=Number((attrs.match(/\bid=(\d+)/)||[])[1]);
  if(type==='item'){const it=rows('cwItem').find(x=>x.ID===id);return (it&&plainText(it.ItemName))||'item '+id}
  if(type==='role')return roleName(id);
  return '['+type+' '+id+']';
}
/* <property type=X display=all> is the stat X by name (GridFightRolePropertyConfig), display=icon by its icon: dropped
   where the text names the stat right after it (iconFollowed), else [name]; <variableproperty name=X> is a value
   from the run, [name] */
function propertyName(type){const r=statRow(type),n=r&&plainText(r.PropertyName);return n||type}
/* whether the words right after an icon name its stat, so that the icon needs no name of its own: "On-Field/Off-Field
   Strength" and "On/Off-Field Strength" name both of the icons before them, "Increases SPD Amplification by" and "Basic
   ATK/Skill DMG Amplification" theirs. Up to six words, within the sentence and before the next value */
function iconFollowed(s,at,name){
  const next=s.slice(at).replace(/<\/?(?:color|unbreak|u|i|b|size)\b[^>]*>/gi,'').replace(/<property\s+type=\w+\s+display=icon[^>]*>/gi,' ').replace(/<property\s+type=(\w+)[^>]*>/gi,(m,t)=>propertyName(t)).match(/^[^<#.,;:!?\n]*/)[0].toLowerCase(),n=name.toLowerCase();
  if(next.replace(/^\s*["“]?/,'').startsWith(n))return true;
  const words=next.split(/[\s/"“”]+/).filter(Boolean).slice(0,6);
  return n.split(/\s+/).every(w=>words.some(x=>x===w||w.startsWith(x+'-')));
}
/* Ashwolf's assignments: <PetPalQuestDesc …> stands for the assignment and its reward, #1/#2 for the progress in the run, not for
   parameters (their effects' are the IDs of the assignments) */
const assignmentText=s=>/<PetPalQuestDesc\b/i.test(s)?s.replace(/#1\/#2/g,'[value]/[threshold]').replace(/<PetPalQuestDesc\b[^>]*type=praydrop[^>]*>/gi,'[reward]').replace(/<PetPalQuestDesc\b[^>]*>/gi,'[assignment]'):s;
const cwText=(s,params)=>assignmentText(String(s)).replace(/<property\s+type=(\w+)\s*(?:display=(\w+))?[^>]*>/gi,(m,type,display,at,all)=>{const n=propertyName(type);return display==='icon'?(iconFollowed(all,at+m.length,n)?'':'['+n+']'):n})
  .replace(/<variableproperty\s+name=(\w+)[^>]*>/gi,(m,name)=>'['+propertyName(name)+']')
  /* an option of the Backstage Tea Break: the character it copies, …, known in the run only */
  .replace(/<bonfireoption\s+type=(\w+)[^>]*>/gi,(m,type)=>'['+({role:'character',prayquest:'assignment',pregenreward:'reward'}[type.toLowerCase()]||type)+']')
  /* Flank Destruction's note on the run */
  .replace(/<removedaffix>([\s\S]*?)<\/removedaffix>/gi,(m,t)=>t.replace(/<name>/gi,'[name]'))
  /* after a value: what an Eidolon adds to it (GridFightRankSkillModify, on the tab Off-Field Eidolon/Light Cone) */
  .replace(/<gridfightmod\b[^>]*>/gi,'')
  .replace(/<textswitch\b[^>]*>|<\/textswitch>/gi,'').replace(/<variable name=([\w.]+)[^>]*>/gi,'[$1]')
  /* <variable name=""><value>/<threshold></variable> (Xianzhou Fleet's equipment count): values from the run */
  .replace(/<variable name=""[^>]*>|<\/variable>/gi,'').replace(/<(value|threshold)>/gi,'[$1]')
  .replace(/<gridfightinfo\b([^>]*)>(?:<name><\/gridfightinfo>)?/gi,(m,a)=>infoName(a)).replace(/<\/?gainotherroletrait>/gi,'')
  .replace(/(<[^>]*>)|#(\d+)(?![\d[])/g,(m,tag,n)=>tag||(params&&params[n-1]!==undefined?'#'+n+'[i]':m));
function description(hash,params){
  const t=richText(hash);
  return t!==undefined?descriptionText(t,params):h('div',{class:'mono mute'},'hash '+val(hash)+(S.textmap?' (not in TextMap)':''));
}
/* the same for text already looked up (a Bond remark with its <layerparam> marked) */
const descriptionText=(t,params)=>gameText(cwText(t,params),params,[]);
const itemRow=en=>rows('cwItem').find(x=>x.ID===en.id);
/* an integer from GridFightConstCommon */
const constInt=name=>{const r=rows('cwConst').find(x=>x.ConstValueName===name);return r&&r.Value?r.Value.IntValue:undefined};
/* a stat's name: Currency Wars' own (GridFightRolePropertyConfig), else the game's (AvatarPropertyConfig: Break Effect) */
const statRow=type=>rows('cwProperty').find(x=>x.PropertyType===type)||rows('avatarProperty').find(x=>x.PropertyType===type);
/* stats are ratios shown as percentages, except flat amounts: Initial Energy (15 to 60) and the game's *Delta stats */
const flatStat=type=>/Delta$|SP$/.test(type);
function statName(type){
  const r=statRow(type),name=r&&text(r.PropertyName),term=r&&r.ExtraEffectID?termsOf([r.ExtraEffectID])[0]:null;
  return h('span',term&&term.plain?{class:'tip',title:term.plain}:{},name||type);
}
/* short: for tables, the internal name only on hover */
function stat(p,short){
  const v=Number(val(p.Value)),r=statRow(p.PropertyType),name=r&&text(r.PropertyName);
  return h('span',short&&name?{title:p.PropertyType}:null,statName(p.PropertyType),' ',h('b',null,flatStat(p.PropertyType)?fmt(v):fmt(v*100)+'%'),
    name&&!short?h('span',{class:'mute small mono'},' '+p.PropertyType):null);
}
/* an entry in a recipe: a link, or bold for the page's own */
function chip(id,cur){
  /* or an item the index leaves out (Basic Weapon Box, …: core/cwmore.js itemEntities) */
  const e=cwById(id)||kindById('item',id);
  if(!e)return h('span',{class:'missing',title:'Not in GridFightEquipment, GridFightConsumables or GridFightForge'},String(id));
  const kids=[imgEl(e.icon,'','thumb'),e.label];
  return e===cur?h('b',null,kids):h('button',{class:'link',title:'ID '+id,onclick:()=>openCw(e)},kids);
}
const recipeList=(list,cur)=>h('div',{class:'recipes'},list.map(r=>h('div',{class:'recipe'},r.cost.map((c,i)=>[i?h('span',{class:'mute'},' + '):null,chip(c,cur)]),
  h('span',{class:'mute'},' → '),chip(r.out,cur),h('span',{class:'mute small'},' · recipe '+r.id))));
/* Privileged Equipment (and the Golden Trash Bag) are not synthesized: they are the upgraded version of another entry */
function noRecipe(en,season){
  const base=en.cw.up&&cwById(en.cw.pair);
  return base?h('p',null,'Not synthesized: it is the upgraded version of ',chip(base.id,en),' (GridFightEquipUpgrade).'):h('p',{class:'mute'},'No synthesis recipe in Season '+season+'.');
}
/* the switch between an Advanced Equipment and its Privileged version (and Trash Bag / Golden Trash Bag); it keeps the tab */
function pairPicker(en){
  const other=en.cw.pair!==undefined&&cwById(en.cw.pair);if(!other)return null;
  const both=en.cw.up?[other,en]:[en,other],name=x=>({Craftable:'Advanced',Radiant:'Privileged'})[x.cw.cat]||x.label;
  /* class cwpair: stays in view while the page scrolls, so the other version can be opened at the same spot */
  return h('div',{class:'row versions cwpair',role:'group','aria-label':'Equipment version'},both.map(x=>{const on=x===en;
    return h('button',{class:on?'on':'','aria-pressed':String(on),title:x.label+' (ID '+x.id+')',onclick:()=>{if(!on)openCw(x,true)}},name(x))}));
}
function overviewTab(en,season){
  const r=en.row||{},cons=en.cw.cat==='Consumable',out=h('div');
  const desc=r[cons?'ConsumableDesc':'EquipDesc'],params=r[cons?'ConsumableParamList':'ParamList']||[];
  if(desc)out.append(h('div',{class:'cap'},'Description'),description(desc,params));
  const facts=[],f=(k,v)=>{if(v!==undefined&&v!==''&&v!==null)facts.push(h('dt',null,k),h('dd',null,v))};
  const flag=x=>x===undefined?h('span',{class:'mute'},'not set'):String(x);
  f('ID',String(en.id));
  const why=en.cw.banned?'on GridFight_EquipAtlas_BanList in GridFightConstCommon':TAB_NOTE[en.cw.cat]||(en.cw.tab==='unindexed'?'its type is not one the index shows':'');
  f('Equipment Index',h('span',null,en.cw.tab==='unindexed'?'not listed':TAB_NAME[en.cw.tab],why?h('span',{class:'mute small'},' ('+why+')'):null));
  /* the internal category name, where it differs from the game's */
  f('Type',cons||typeName(en.cw.cat)===en.cw.cat?typeName(en.cw.cat):h('span',null,typeName(en.cw.cat),h('span',{class:'mute small'},' '+en.cw.cat)));
  f('Seasons',en.cw.seasons.length?en.cw.seasons.join(', '):h('span',{class:'mute'},'none in GridFightSeasonItem'));
  if(!cons){
    const props=r.GeneralPropertyList||[];
    f('Stats',props.length?h('span',null,props.map((p,i)=>[i?h('br'):null,stat(p)])):undefined);
    const tags=(r.EquipmentTagList||[]).map(id=>{const t=rows('cwTag').find(x=>x.TagID===id);return (t&&text(t.EquipTagDesc))||'tag '+id});
    f('Tags',tags.length?tags.join(', '):undefined);
    /* Components (EquipType Implants: Hacking, Destiny, Plot Armor, Meal and Express Components) go into a slot of their
       own (user, 2026-12-06): GridFight_AvatarDressImplantsNum per character, apart from GridFight_AvatarDressEquipNum
       equipment slots */
    if(r.EquipType==='Implants'){
      const n=constInt('GridFight_AvatarDressImplantsNum'),eq=constInt('GridFight_AvatarDressEquipNum');
      f('Slot',h('span',null,'Component slot',h('span',{class:'mute small'},' ('+[n!==undefined?n+' per character':null,eq!==undefined?'apart from the '+eq+' equipment slots':null,'EquipType Implants'].filter(Boolean).join(', ')+')')));
    }else f('EquipType',r.EquipType);
    f('Wear rule (DressRule)',r.DressRule?h('span',{class:'mono'},r.DressRule+((r.DressRuleParamList||[]).length?' '+list(r.DressRuleParamList):'')):undefined);
    f('Function (EquipFunc)',r.EquipFunc?h('span',{class:'mono'},r.EquipFunc+((r.EquipFuncParamList||[]).length?' '+list(r.EquipFuncParamList):'')):undefined);
    f('Ability',r.AbilityName?h('button',{class:'link mono',title:'Open it on the Abilities tab',onclick:()=>showDef(null)},r.AbilityName):h('span',{class:'mute'},'none'));
    f('Level config (JsonPath)',r.JsonPath?h('span',null,h('span',{class:'mono'},stem(r.JsonPath)+'.json'),h('span',{class:'mute small'},' (not in the data folder)')):undefined);
  }else{
    f('Rule (ConsumableRule)',r.ConsumableRule?h('span',{class:'mono'},r.ConsumableRule):undefined);
    f('IfStack',flag(r.IfStack));f('IfConsume',flag(r.IfConsume));
  }
  f('Parameters ('+(cons?'ConsumableParamList':'ParamList')+')',params.length?h('span',{class:'mono'},list(params)):undefined);
  /* Plot Armor that names this equipment in its description or parameters (the Components it gives, equipment it counts) */
  const naming=plotEnts().filter(p=>plotItems(p.row).includes(en.id)).sort(byId);
  f('Plot Armor naming it',naming.length?h('span',null,naming.map((p,i)=>[i?', ':'',h('button',{class:'link',title:'Plot Armor '+p.id,onclick:()=>openCw(p)},imgEl(p.icon,'','thumb'),p.label)])):undefined);
  /* characters: the ones recommended for it (GridFightEquipRecommendRole, Season 2), and the ones it is recommended for */
  const recRoles=rows('cwEquipRecRole').filter(x=>x.EquipID===en.id&&(!x.Season||x.Season===season)).flatMap(x=>x.RecommendRoleIDList||[]);
  f('Recommended characters',recRoles.length?h('span',null,roleList(recRoles.map(role=>({role}))),from('GridFightEquipRecommendRole')):undefined);
  const recBy=equipRecommendedBy(en.id,season);
  f('In recommended equipment of',recBy.length?h('span',null,roleList(recBy,UNTYPED),from('GridFightRoleRecommendEquip, first lists')):undefined);
  out.append(h('dl',{class:'facts'},facts));
  const made=madeBy(en.id,season);
  out.append(h('h3',null,'Synthesis (Season '+season+')'),made.length?recipeList(made,en):noRecipe(en,season),
    h('div',{class:'small mute'},'The Recipes tab also lists what this is used to make.'));
  const it=itemRow(en);
  out.append(tableData([[cons?'GridFightConsumables row':'GridFightEquipment row',r],['GridFightItems row',it]]));
  return out;
}
function recipesTab(en,season){
  const made=madeBy(en.id,season),used=usedIn(en.id,season);
  const other=cwSeasons().filter(n=>n!==season).map(n=>[n,madeBy(en.id,n).length,usedIn(en.id,n).length]).filter(x=>x[1]||x[2]);
  return h('div',null,h('p',{class:'small mute'},'Season '+season+'. Recipes from GridFightCraftConfig, seasons from GridFightSeasonCraft.'),
    h('h3',null,'Synthesized from'),made.length?recipeList(made,en):noRecipe(en,season),
    h('h3',null,'Used to synthesize'),used.length?recipeList(used,en):h('p',{class:'mute'},'Not used in any recipe in Season '+season+'.'),
    other.length?h('p',{class:'small mute'},other.map(([n,a,b])=>'Season '+n+': '+[a?plural(a,'recipe makes it','recipes make it'):null,b?'used in '+plural(b,'recipe','recipes'):null].filter(Boolean).join(', ')).join('; ')+' (choose the season at the top of the sidebar).'):null);
}
function cwAbilities(en){
  const r=en.row||{};
  if(en.cw.cat==='Consumable')return h('div',{class:'note'},'Consumables name no ability in the data (GridFightConsumables has no ability field).');
  if(!r.AbilityName)return h('div',{class:'note'},'No ability: AbilityName is empty in GridFightEquipment.'+(r.JsonPath?' Its level config, '+stem(r.JsonPath)+'.json, is not in the data folder.':''));
  return h('div',null,r.JsonPath?h('div',{class:'note small'},'Its level config, '+stem(r.JsonPath)+'.json, is not in the data folder, so anything it does there is not shown.'):null,abilitiesTab(en));
}
function cwPage(){
  const en=S.sel&&S.sel.cw?S.sel:null;if(!en)return cwHome();
  if(en.cw.plot)return plotPage(en);
  if(en.cw.char)return rolePage(en);
  if(isServantEntry(en))return servantPage(en);
  if(en.cw.kind)return kindPage(en);
  const season=seasonOf(en),it=itemRow(en),head=h('div',{class:'head'});
  const pic=it&&(it.IconPath||it.SmallIconPath);if(pic){const i=imgEl(pic,en.label,'portrait');if(i)head.append(i)}
  head.append(h('div',null,h('h2',null,en.label),h('div',{class:'mute small'},[TAB_NAME[en.cw.tab],en.sub,en.cw.seasons.length?(en.cw.seasons.length>1?'Seasons ':'Season ')+en.cw.seasons.join(', '):null].filter(Boolean).join(' · '))));
  const tabs=h('div',{class:'tabs',role:'tablist'},[['overview','Overview'],['abilities','Abilities'],['recipes','Recipes']].map(([k,l])=>h('button',{class:S.tab===k?'on':'',role:'tab','aria-selected':String(S.tab===k),onclick:()=>{S.tab=k;render()}},l)));
  return h('div',null,head,pairPicker(en),tabs,S.tab==='abilities'?cwAbilities(en):S.tab==='recipes'?recipesTab(en,season):overviewTab(en,season));
}

/* ----- search page (#/cw/search): every match in the season (or every season), with what matched, and filters -----
   The search box's text (Enter opens the page, also with an empty box) is looked for in names, IDs, types, tags,
   internal names and descriptions, and for Plot Armor in its related characters: compatible, and recommended as the
   game shows it (user, 2026-12-11: "Anaxa" finds the Plot Armor for Anaxa). Filters: the season, what to show (all,
   equipment, Plot Armor), for equipment its index tabs and tags, for Plot Armor its tags and enemy difficulty. A kind's
   filters narrow only its own list. With an empty box and no filter nothing is listed; the season alone lists
   nothing either. */
const equipTagName=id=>{const t=rows('cwTag').find(x=>x.TagID===id);return (t&&plainText(t.EquipTagDesc))||'Tag '+id};
const matchTags=(have,want,mode)=>!want.length||(mode==='all'?want.every(t=>have.includes(t)):want.some(t=>have.includes(t)));
/* a description as plain text, for searching */
const plainDesc=(hash,params)=>{const t=hash?text(hash):undefined;return t===undefined?'':cwText(t,params).replace(/<[^>]*>/g,'').replace(/#\d+\[\w+\]%?/g,'')};
function filterBox(f,equip,plots,chars,kinds){
  const set=patch=>{S.cwFilter={...f,...patch};render()};
  const seasons=cwSeasons(),season=cwSeason();
  const toggle=(l,x)=>l.includes(x)?l.filter(y=>y!==x):[...l,x].sort((a,b)=>a<b?-1:a>b?1:0);
  const btn=(kids,on,onclick,title)=>h('button',{class:on?'on':'','aria-pressed':String(on),onclick,title},kids);
  const count=(list,g)=>h('span',{class:'mute'},' '+list.filter(g).length);
  const anyAll=(n,mode,key,what)=>n>1?h('div',{class:'chips small',role:'group','aria-label':'Tags to match'},h('span',{class:'mute'},what+' with'),
    btn('any',mode!=='all',()=>set({[key]:'any'}),'At least one of the chosen tags'),btn('all',mode==='all',()=>set({[key]:'all'}),'Every chosen tag'),h('span',{class:'mute'},'of the chosen tags')):null;
  /* with "All", each kind's filters fold away until opened or set; "Equipment" or "Plot Armor" shows only that kind's */
  const section=(key,title,set,kids)=>{
    if(f.show!=='all')return h('div',{class:'fsec'},kids);
    let was=set>0||!!S.cwFilterOpen[key];
    const d=h('details',{class:'fsec',open:was},h('summary',{class:'cap'},title+(set?' · '+set+' set':'')),kids);
    d.addEventListener('toggle',()=>{if(d.open!==was){was=d.open;S.cwFilterOpen[key]=d.open}});
    return d;
  };
  const etags=[...new Set(equip.flatMap(e=>e.cw.tags||[]))].sort((a,b)=>a-b),tabs=CW_TABS.filter(([t])=>equip.some(e=>e.cw.tab===t));
  const ptags=[...new Set(plots.flatMap(e=>e.cw.tags))].sort((a,b)=>a-b),diffs=[...new Set(plots.map(e=>e.cw.diff))].sort((a,b)=>a-b);
  const planeChips=()=>[h('div',{class:'cap'},'Plane of Appearance'),
    h('div',{class:'chips',role:'group','aria-label':'Plane of Appearance'},PLANES.filter(([n])=>kinds.strategy.some(e=>e.cw.planes.includes(n))).map(([n,name])=>
      btn([name,count(kinds.strategy,e=>e.cw.planes.includes(n))],f.splane.includes(n),()=>set({splane:toggle(f.splane,n)}),'Investment Strategies that can appear in the '+name+' (ChapterLimitList, or every plane where it is empty); several chosen: any of them'))),
    f.splane.length>1?h('div',{class:'small mute'},'Several planes: the strategies that can appear in any of them.'):null];
  return h('div',{class:'filters'},
    /* the sidebar's season, so choosing one here changes it there too */
    seasons.length>1?h('div',{class:'row'},h('span',{class:'cap'},'Season'),h('div',{class:'chips',role:'group','aria-label':'Season'},
      seasons.map(n=>btn(String(n),n===season,()=>{S.cwSeason=n;render()},'Season '+n+' (also chosen at the top of the sidebar)')),
      btn('All seasons',season===ALL_SEASONS,()=>{S.cwSeason=ALL_SEASONS;render()},'Every season (also chosen at the top of the sidebar)'))):null,
    h('div',{class:'row'},h('span',{class:'cap'},'Show'),h('div',{class:'chips',role:'group','aria-label':'Show'},
      SHOW.filter(([k])=>k==='all'||k===f.show||(k==='chars'?chars:k==='plot'?plots:k==='equipment'?equip:kinds[k]||[]).length).map(([k,l])=>btn(l,f.show===k,()=>set({show:k}))))),
    (f.show==='all'||f.show==='equipment')&&equip.length?section('equip','Equipment filters',f.index.length+f.etags.length,[
      h('div',{class:'cap'},'Equipment Index'),
      h('div',{class:'chips',role:'group','aria-label':'Equipment Index'},tabs.map(([t,name])=>btn([name,count(equip,e=>e.cw.tab===t)],f.index.includes(t),()=>set({index:toggle(f.index,t)}),'Equipment in this group of the sidebar'))),
      h('div',{class:'cap'},'Equipment tags'),
      h('div',{class:'chips',role:'group','aria-label':'Equipment tags'},etags.map(id=>btn([equipTagName(id),count(equip,e=>(e.cw.tags||[]).includes(id))],f.etags.includes(id),()=>set({etags:toggle(f.etags,id)}),'Equipment with this tag (GridFightEquipTag)'))),
      anyAll(f.etags.length,f.ematch,'ematch','Equipment')]):null,
    (f.show==='all'||f.show==='plot')&&plots.length?section('plot','Plot Armor filters',f.tags.length+f.diff.length,[
      h('div',{class:'cap'},'Plot Armor tags'),
      h('div',{class:'chips',role:'group','aria-label':'Plot Armor tags'},ptags.map(id=>btn([plotTagName(id),count(plots,e=>e.cw.tags.includes(id))],f.tags.includes(id),()=>set({tags:toggle(f.tags,id)}),'Plot Armor with this tag'))),
      anyAll(f.tags.length,f.match,'match','Plot Armor'),
      h('div',{class:'cap'},'Enemy difficulty'),
      h('div',{class:'chips',role:'group','aria-label':'Enemy difficulty'},diffs.map(n=>btn([diffText(n),count(plots,e=>e.cw.diff===n)],f.diff.includes(n),()=>set({diff:toggle(f.diff,n)}),n?'EnemyDiffLvAdd '+n:'No EnemyDiffLvAdd')))]):null,
    /* every other category: its groups (costs, index tabs, qualities, types, stores) where there are several to choose
       from; Investment Strategies also have Plane of Appearance */
    Object.keys(GROUP_TABS).map(k=>{
      const l=k==='chars'?chars:kinds[k],groups=GROUP_TABS[k].filter(([t])=>l.some(e=>tabOf(e)===t)||f.groups.includes(t)),label=GROUP_LABEL[k]||'Index';
      if(f.show!=='all'&&f.show!==k||groups.length<2&&!groupFiltering(f,k))return null;
      return section(k,(k==='chars'?'Character':KIND[k].one)+' filters',groupFiltering(f,k),[h('div',{class:'cap'},label),
        h('div',{class:'chips',role:'group','aria-label':label},groups.map(([t,name])=>btn([name,count(l,e=>tabOf(e)===t)],f.groups.includes(t),()=>set({groups:toggle(f.groups,t)}),'Only this group of the sidebar; several chosen: any of them'))),
        k==='strategy'?planeChips():null]);
    }),
    filtering(f)?h('button',{class:'link small',title:'The season stays',onclick:()=>set({...NO_FILTER})},'Clear filters'):null);
}
function cwSearchPage(){
  const q=(S.query||'').trim(),low=q.toLowerCase(),f={...NO_FILTER,...S.cwFilter},season=cwSeason(),where=seasonName(season);
  const scope=e=>inSeason(e,season),equipAll=equipEnts().filter(scope),plotsAll=plotEnts().filter(scope),charsAll=roleEnts().filter(scope);
  const kindsAll=Object.fromEntries(KINDS.map(k=>[k,kindEnts(k).filter(scope)]));
  const head=h('h2',null,'Search Currency Wars',q?[': ',h('span',{class:'mono'},q)]:null),box=filterBox(f,equipAll,plotsAll,charsAll,kindsAll);
  if(!q&&!filtering(f))return h('div',{class:'searchpage'},head,box,h('p',{class:'mute'},'Type in the search box and press Enter, or choose a filter. Names, IDs, types, tags, Bonds, titles, internal names and descriptions are searched, and servants’ characters, Plot Armor’s related characters, Bonds’ members, what Investment Environments show and Opponents’ enemies, in '+where+'.'));
  if(q&&!isLoaded('search'))throw new Pending(['search']);
  const extra=q?need('search'):[],has=t=>!!t&&String(t).toLowerCase().includes(low);
  const inner=e=>(extra[e.no]||'').split(' ').find(has);
  const isId=e=>!!q&&(String(e.id)===q||String(shownId(e))===q),rank=e=>isId(e)?0:e.label.toLowerCase().startsWith(low)?1:2;
  /* equipment: by the search text and its filters; with an empty box when "Equipment" or one of its filters is chosen */
  const equipKeep=e=>(!f.index.length||f.index.includes(e.cw.tab))&&matchTags(e.cw.tags||[],f.etags,f.ematch);
  const equipWhy=e=>{
    if(!q)return '';
    if(has(e.label))return 'name';if(String(e.id).includes(low))return 'ID';if(has(e.sub))return 'type';
    const tag=(e.cw.tags||[]).map(equipTagName).find(has);if(tag)return 'tag '+tag;
    const i=inner(e);if(i)return 'internal name '+i;
    const r=e.row||{},cons=e.cw.cat==='Consumable';
    return has(plainDesc(r[cons?'ConsumableDesc':'EquipDesc'],r[cons?'ConsumableParamList':'ParamList']||[]))?'description':null;
  };
  const listEquip=(f.show==='all'||f.show==='equipment')&&(q||f.show==='equipment'||equipFiltering(f));
  /* mapAll: the rows (for descriptions) of every entry are fetched together */
  const equip=listEquip?mapAll(equipAll.filter(equipKeep),e=>{const why=equipWhy(e);return why!==null&&{e,why,exact:isId(e),rank:q?rank(e):2}})
    .filter(Boolean).sort((a,b)=>a.rank-b.rank||CW_TABS.findIndex(t=>t[0]===a.e.cw.tab)-CW_TABS.findIndex(t=>t[0]===b.e.cw.tab)||cwOrder(a.e,b.e)):[];
  /* Plot Armor: by the search text and its filters; with an empty box when "Plot Armor" or one of its filters is chosen */
  const plotKeep=e=>matchTags(e.cw.tags,f.tags,f.match)&&(!f.diff.length||f.diff.includes(e.cw.diff));
  const plotWhy=e=>{
    if(!q)return '';
    if(has(e.label))return 'name';if(String(e.id).includes(low))return 'ID';
    const tag=e.cw.tags.map(plotTagName).find(has);if(tag)return 'tag '+tag;
    const rel=relatedRoles(e).find(([,role])=>has(roleName(role)));if(rel)return rel[0]+' '+roleName(rel[1]);
    const i=inner(e);if(i)return 'internal name '+i;
    return has(plainDesc(e.row.Desc,e.row.EffectParamList||[]))?'description':null;
  };
  const listPlot=(f.show==='all'||f.show==='plot')&&(q||f.show==='plot'||plotFiltering(f));
  const plots=listPlot?mapAll(plotsAll.filter(plotKeep),e=>{const why=plotWhy(e);return why!==null&&{e,why,exact:isId(e),rank:q?rank(e):2}})
    .filter(Boolean).sort((a,b)=>a.rank-b.rank||a.e.id-b.e.id):[];
  /* characters (every version): by name, ID, Bonds and title; with an empty box when "Characters" or a cost is chosen */
  const charWhy=e=>{
    if(!q)return '';
    if(has(e.label))return 'name';if(String(e.id).includes(low))return 'ID';
    const b=bonds(e).find(x=>has(x.name));if(b)return 'Bond '+b.name;
    const t=e.cw.versions.map(v=>{const d=versionRow('cwRoleDisplay',e,v);return d&&plainText(d.Name)}).find(has);if(t)return 'title '+t;
    /* its config and ability files (Avatar_GridFight_S2_Klara_00_Config, …) */
    const i=inner(e);if(i)return 'internal name '+i;
    return null;
  };
  const listChars=(f.show==='all'||f.show==='chars')&&(q||f.show==='chars'||groupFiltering(f,'chars')>0);
  const chars=listChars?mapAll(charsAll.filter(groupKeep(f,'chars')),e=>{const why=charWhy(e);return why!==null&&{e,why,exact:isId(e),rank:q?rank(e):2}})
    .filter(Boolean).sort((a,b)=>a.rank-b.rank||a.e.cw.cost-b.e.cw.cost||a.e.id-b.e.id):[];
  /* Bonds, Investment Strategies, … (ui/cwmore.js kindWhy); with an empty box when the kind or one of its filters is chosen */
  const kinds=KINDS.map(k=>{
    const listK=(f.show==='all'||f.show===k)&&(q||f.show===k||groupFiltering(f,k)>0);if(!listK)return [k,[]];
    const keep=groupKeep(f,k),tabs=KIND[k].tabs.map(([t])=>t);
    return [k,mapAll(kindsAll[k].filter(keep),e=>{const why=kindWhy(e,q,has,inner,plainDesc);return why!==null&&{e,why,exact:isId(e),rank:q?rank(e):2}})
      .filter(Boolean).sort((a,b)=>a.rank-b.rank||tabs.indexOf(tabOf(a.e))-tabs.indexOf(tabOf(b.e))||kindOrder(a.e,b.e))];
  });
  /* the pages that are not lists of entries, by title */
  const pages=q&&f.show==='all'?PAGES.filter(p=>has(PAGE[p].title)):[];
  const kindCount=([k,l])=>[l.length,KIND[k].one,KIND[k].many],ofServants=kinds.filter(([k])=>k==='servant'),others=kinds.filter(([k])=>k!=='servant');
  const kindPart=([k,l])=>l.length?h('section',{class:'results'},h('h3',null,KIND[k].title+' ('+l.length+')'),kindTable(k,l,!!q,true)):null;
  const counts=[[chars.length,'character','characters'],...ofServants.map(kindCount),[equip.length,'equipment entry','equipment entries'],[plots.length,'Plot Armor','Plot Armors'],...others.map(kindCount),[pages.length,'page','pages']].filter(x=>x[0]).map(([n,a,b])=>plural(n,a,b)).join(' · ');
  return h('div',{class:'searchpage'},head,box,
    h('p',{class:'mute small'},capital(where)+': '+(counts?counts+(/^\d+$/.test(q)?'. Rows with a shaded background have exactly this ID.':'.'):'no matches.')),
    chars.length?h('section',{class:'results'},h('h3',null,'Characters ('+chars.length+')'),h('table',null,h('thead',null,h('tr',null,['Name','Cost','On-Field / Off-Field','Bonds','Seasons','ID',q?'Matched':null].filter(Boolean).map(x=>h('th',null,x)))),
      h('tbody',null,chars.map(x=>h('tr',{class:x.exact?'idmatch':null},h('td',null,h('button',{class:'link',title:'ID '+x.e.id,onclick:()=>openCw(x.e)},imgEl(x.e.icon,'','thumb'),x.e.label)),
        h('td',null,x.e.cw.cost+'-Cost'),h('td',null,versionsText(x.e)),h('td',null,bondList(x.e)),h('td',null,seasonCell(x.e)),h('td',{class:'mono'},String(x.e.id)),q?h('td',{class:'mute small'},x.why):null))))):null,
    ofServants.map(kindPart),
    equip.length?h('section',{class:'results'},h('h3',null,'Equipment ('+equip.length+')'),h('table',null,h('thead',null,h('tr',null,['Name','Group','Type','Seasons','ID',q?'Matched':null].filter(Boolean).map(x=>h('th',null,x)))),
      h('tbody',null,equip.map(x=>h('tr',{class:x.exact?'idmatch':null},h('td',null,h('button',{class:'link',title:'ID '+x.e.id,onclick:()=>openCw(x.e)},imgEl(x.e.icon,'','thumb'),x.e.label)),
        h('td',null,TAB_NAME[x.e.cw.tab]),h('td',{class:'mute'},x.e.sub||''),h('td',null,seasonCell(x.e)),h('td',{class:'mono'},String(x.e.id)),q?h('td',{class:'mute small'},x.why):null))))):null,
    plots.length?h('section',{class:'results'},h('h3',null,'Plot Armor ('+plots.length+')'),plotTable(plots,!!q,true)):null,
    others.map(kindPart),
    pages.length?h('section',{class:'results'},h('h3',null,'Pages ('+pages.length+')'),pages.map(p=>h('div',null,h('button',{class:'link',onclick:()=>openCw(null,false,p)},PAGE[p].title),h('span',{class:'mute small'},' '+PAGE[p].hint)))):null);
}

export {conditionBlock, shortCondition, offFieldSource, offFieldLacks, shownId, openVersion, openCwView, VERSION_NAME, versionsText, roleVersion, roleStar, roleSwitches, cwSkillArticles, skillTable, OTHER_KINDS, CW_TAB_KEYS, VIEWS, NO_FILTER, isCwMode, openCw, openAbility, defLink, chooseSeason, advancedSearch, filterParams, filterKey, readFilter, renderCwList, cwHome, cwPage, cwSearchPage,
  description, descriptionText, plainText, plainDesc, chip, roleLink, plotChip, from, plural, capital, seasonTag, seasonCell, cwText, stat, constInt, showGroup, filterBy};
