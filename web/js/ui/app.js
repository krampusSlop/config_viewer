import {S} from '../core/state.js';
import {text} from '../core/text.js';
import {gameName, monsterView} from '../core/entities.js';
import {keptFrom} from '../core/classify.js';
import {hasNova, novaView} from '../core/queries.js';
import {h, $} from './dom.js';
import {renderList} from './sidebar.js';
import {imgEl} from './images.js';
import {keptNote} from './format.js';
import {overview} from './overview.js';
import {abilitiesTab} from './ability.js';
import {fitList, keepList} from './deflist.js';
import {textTab} from './text.js';
import {renderStageList, stagesPage, stageBanner, versionFrom, otherVariant} from './stages.js';
import {trackPlace, settlePlace, setRendering, resolveDef, resolveStage} from './router.js';
import {Pending, loadAll} from '../core/remote.js';
import {homePage} from './home.js';
import {searchPage} from './search.js';
import {prefetchFor} from './prefetch.js';
import {isCwMode, cwPage, cwSearchPage} from './cw.js';
import {KIND, KINDS} from '../core/cwmore.js';
import {PAGE, PAGES} from '../core/cwseason.js';
import {isUniMode, uniPage, uniSearchPage} from './universe.js';
import {KIND as UNI} from '../core/universe.js';
import {crumbs} from './crumbs.js';
import {mechanicsPage} from './mechanics.js';
import {itemPage} from './items.js';
import {tabsOf, tabOn, loreTab} from './lore.js';
import {isAiTab, aiPage} from './aitabs.js';
import {hasAi} from '../core/ai.js';
import {isAutoTab, autoplayPage} from './autoplay.js';
import {farmKind} from '../core/farm.js';
/* titles of the Currency Wars landing pages */
const VIEW_TITLE={equipment:'Equipment',plot:'Plot Armor',chars:'Characters',...Object.fromEntries([...KINDS.map(k=>[k,KIND[k].title]),...PAGES.map(p=>[p,PAGE[p].title])])};

/* Draws the current place. If data is missing it is fetched and the page drawn again; the old page stays visible,
   dimmed, meanwhile. A newer render makes an unfinished one stop. */
let turn=0;
/* which page is shown: another entity or stage page starts at the top; tabs, definitions and settings keep the scroll */
/* the two versions of one Currency Wars equipment (Advanced / Privileged) count as one page; so does the search page
   with other filters */
const pageOf=()=>S.notFound?'none':S.mode==='search'?'search|'+S.query:S.mode==='cwsearch'?'cwsearch|'+S.query:S.mode==='cw'?'cw|'+(S.sel&&S.sel.cw?(S.sel.cw.family?'family|'+S.sel.cw.family.join():S.sel.cw.plot||S.sel.cw.char||S.sel.cw.kind?S.sel.key:Math.min(S.sel.id,S.sel.cw.pair??S.sel.id)):'home|'+S.cwView)
  :S.mode==='unisearch'?'unisearch|'+S.query:S.mode==='uni'?'uni|'+(S.sel?S.sel.key:'home|'+S.uniView)
  /* of stages in one table (ui/farm.js) an open row is no page of its own */
  :S.mode==='stages'?'stages|'+S.stageNav.section+'|'+((farmKind(S.stageNav.section)||{}).table?'':S.stageNav.group[S.stageNav.section]):S.mode==='viewer'&&S.sel?S.sel.key:'home';
/* the Viewer, Currency Wars and Simulated and Divergent Universe share the search box; each keeps its own text */
const sectionOf=m=>m==='cw'||m==='cwsearch'?'cw':m==='uni'||m==='unisearch'?'uni':m==='stages'?'stages':'viewer';
const boxText={};let boxSection=null;
function syncSearchBox(){
  const sec=sectionOf(S.mode);if(sec===boxSection)return;boxSection=sec;
  $('search').value=['search','cwsearch','unisearch'].includes(S.mode)?S.query||'':boxText[sec]||'';
  $('search').placeholder=sec==='cw'?'Search name, ID or tag':sec==='uni'?'Search name or ID':'Search name, ID or file';
}
const rememberBox=()=>{boxText[sectionOf(S.mode)]=$('search').value};
let shown=null;
function render(){
  /* whether a definition was asked for (a link, an address); otherwise the Abilities tab shows its first one */
  const mine=++turn,asked=!!(S.def||S.wantDef);
  trackPlace();setRendering(true);
  document.querySelectorAll('dialog.popup').forEach(d=>d.close());
  prefetchFor();
  const attempt=()=>{
    if(mine!==turn)return;
    /* the current values, unless the page shows a past version of an endgame rotation (core/endgame.js) */
    let page;S.old=null;
    try{page=[crumbs(),keptEntry(),...buildPage()].filter(Boolean)}
    catch(e){
      if(e instanceof Pending){document.body.classList.add('waiting');loadAll(e.keys).then(attempt,fail);return}
      fail(e);return;
    }
    show(page);
  };
  const fail=e=>{
    if(mine!==turn)return;
    console.error(e);
    show([h('div',{class:'note error',role:'alert'},h('b',null,'This page could not be shown. '),String(e.message||e),' ',h('button',{onclick:render},'Try again'))]);
  };
  const show=page=>{
    document.body.classList.remove('waiting');
    const m=$('main'),p=pageOf(),y=p===shown?m.scrollTop:0,placeList=keepList(page,p===shown,asked);m.replaceChildren(...page);fitList(y);m.scrollTop=y;shown=p;
    $('modeViewer').className=S.mode==='viewer'?'on':'';$('modeStages').className=S.mode==='stages'?'on':'';$('modeCW').className=isCwMode()?'on':'';$('modeUni').className=isUniMode()?'on':'';
    /* what each section's button does from here (main.js) */
    $('modeViewer').title=S.mode==='viewer'||S.mode==='search'?'To the home page':'To where you were in the Viewer';$('modeCW').title=isCwMode()?'To the Currency Wars landing page':'To where you were in Currency Wars';
    $('modeUni').title=isUniMode()?'To the landing page of Simulated Universe and Divergent Universe':'Simulated Universe and Divergent Universe, where you were';
    document.title=(S.mode==='viewer'&&S.sel?S.sel.label+' · ':S.mode==='stages'?'Stages · ':S.mode==='search'?(S.searchFilter&&S.searchFilter.show==='items'?'Items'+(S.query?': '+S.query:'')+' · ':S.query?'Search: '+S.query+' · ':'Search · '):S.mode==='cw'?(S.sel?S.sel.label+' · ':(VIEW_TITLE[S.cwView]?VIEW_TITLE[S.cwView]+' · ':''))+'Currency Wars · ':S.mode==='cwsearch'?(S.query?'Search: '+S.query+' · ':'')+'Currency Wars · ':S.mode==='uni'?(S.sel?S.sel.label+' · ':UNI[S.uniView]?UNI[S.uniView].title+' · ':'')+'Universe · ':S.mode==='unisearch'?(S.query?'Search: '+S.query+' · ':'')+'Universe · ':'')+'HSR Config Viewer';
    /* where each section was last, for its button in the top bar */
    if(S.mode==='viewer'&&S.sel)S.last.viewer={sel:S.sel,tab:S.tab,def:S.def};else if(S.mode==='cw')S.last.cw={sel:S.sel,tab:S.tab,def:S.def,view:S.cwView};else if(S.mode==='uni')S.last.uni={sel:S.sel,tab:S.tab,def:S.def,view:S.uniView};
    settlePlace();setRendering(false);placeList();
  };
  $('search').hidden=S.mode==='stages';syncSearchBox();
  if(S.mode==='stages')renderStageList();else renderList();
  attempt();
}
/* the elements of the page; reads data freely and changes nothing on screen, so it can be repeated */
/* the note of an entry that the current files lack; a variant of a monster (below) and an item (ui/items.js) have their own */
const keptEntry=()=>S.sel&&!S.notFound&&S.sel.group!=='Monsters'&&(S.mode==='viewer'||S.mode==='cw'&&S.sel.cw||S.mode==='uni'&&S.sel.un)?keptNote(S.sel.kept):null;
function buildPage(){
  if(S.notFound)return [h('h2',null,'Nothing here'),h('p',null,'No page for ',h('span',{class:'mono'},S.notFound),'.')];
  if(S.mode==='stages')return [stagesPage()];
  if(S.mode==='search')return [searchPage()];
  if(S.mode==='cwsearch')return [cwSearchPage()];
  if(S.mode==='unisearch')return [uniSearchPage()];
  resolveDef();
  if(S.mode==='cw')return [cwPage()];
  if(S.mode==='uni')return [uniPage()];
  const en=S.sel;
  let version=null;
  if(en&&en.group==='Monsters'&&S.mode==='viewer'){
    version=versionFrom((S.wantStage||S.stageCtx||{}).from);resolveStage();
    if(!S.stageCtx)S.old=version=null;else if(version&&otherVariant(monsterView(en),S.stageCtx)){S.old=null;version.other=true}
  }
  if(!en||S.mode==='home')return [homePage()];
  if(en.group==='Items')return [itemPage(en)];
  if(en.group==='Mechanics')return [h('div',{class:'head'},h('div',null,h('h2',null,en.label),h('div',{class:'mute small'},en.group))),mechanicsPage(en)];
  const head=h('div',{class:'head'});
  const mv=monsterView(en),monster=en.group==='Monsters';
  const pic=monster?en.template&&(en.template.RoundIconPath||en.template.IconPath):en.row&&(en.row.DefaultAvatarHeadIconPath||en.row.HeadIcon||en.row.ThumbnailPath);
  if(pic){const i=imgEl(pic,en.label,'portrait');if(i)head.append(i)}
  head.append(h('div',null,h('h2',null,monster&&gameName(mv.row.MonsterName)||en.label),h('div',{class:'mute small'},en.group+(en.sub?' · '+en.sub:'')+(en.row&&text(en.row.AvatarFullName)?' · '+text(en.row.AvatarFullName):''))));
  const tab=tabOn(en,S.tab),tabs=h('div',{class:'tabs',role:'tablist'},tabsOf(en).map(([k,l])=>h('button',{class:(tab===k?'on':'')+(k==='lore'||isAiTab(k)||isAutoTab(k)?' add':''),role:'tab','aria-selected':String(tab===k),onclick:()=>{S.tab=k;render()}},l)));
  /* Novaflare is the default version; trial rows have no Novaflare skill or trace rows, so they start on Normal */
  const v=monster?mv:hasNova(en)&&(S.nova[en.key]??en.sub!=='Trial')?novaView(en):en;
  const versions=hasNova(en)?h('div',{class:'row versions',role:'group','aria-label':'Character version'},[[false,'Normal'],[true,'Novaflare']].map(([k,l])=>{const on=!!v.nova===k;return h('button',{class:on?'on':'','aria-pressed':String(on),onclick:()=>{if(on)return;S.nova[en.key]=k;S.def=null;S.skillLevel=null;render()}},l)})):null;
  const picker=monster&&en.variants.length>1?h('div',{class:'row versions'},h('label',null,'Variant ',h('select',{id:'variant',onchange:e=>{S.variant[en.key]=+e.target.value;render()}},
    en.variants.map(r=>h('option',{value:r.MonsterID,selected:r.MonsterID===v.row.MonsterID},r.MonsterID+' · '+(gameName(r.MonsterName)||'unnamed'))))),h('span',{class:'mute small'},en.variants.length+' variants')):null;
  if(!monster)S.stageCtx=null;
  return [head,...[versions,picker,monster?keptNote(keptFrom(mv.row.__file)):null,monster?stageBanner(version,mv):null].filter(Boolean),tabs,tab==='overview'?overview(v):tab==='abilities'?abilitiesTab(v):tab==='lore'?loreTab(en):isAiTab(tab)&&hasAi(en)?aiPage(tab,v):isAutoTab(tab)?autoplayPage(tab,v):textTab(v)];
}

export {render, rememberBox};
