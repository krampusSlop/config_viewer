/* Addresses and history. Every page has an address after "#"; the browser's own Back and Forward move between places.
   The address holds what a shared link needs. history.state also holds what only matters within a visit
   (the stage a monster was opened from, sliders, scroll). */
import {S} from '../core/state.js';
import {need, Pending, loadAll} from '../core/remote.js';
import {$} from './dom.js';
import {render} from './app.js';
import {ctxFromLink} from './stages.js';
import {ALL_SEASONS, cwById, plotById, roleById, kindById, hasVersions, cwSeason, latestSeason, inSeason} from '../core/cw.js';
import {KIND, KINDS, KIND_ABILITIES, KIND_TEXT} from '../core/cwmore.js';
import {hasAutoTabs} from '../core/autoplay.js';
import {PAGE, PAGES} from '../core/cwseason.js';
import {CW_TAB_KEYS, VIEWS, NO_FILTER, filterParams, filterKey, readFilter} from './cw.js';
import {NO_SEARCH_FILTER, searchParams, readSearchFilter} from './search.js';
import {hasItems, itemEnts} from '../core/items.js';
import {KIND as UNI, KINDS as UNI_KINDS, ALL_MODES, hasUniverse, uniEnts, uniById, uniModes, uniMode, setUniMode, inMode} from '../core/universe.js';
import {NO_UNI_FILTER, uniFilterParams, readUniFilter} from './universe.js';
import {ENDGAME} from '../core/endgame.js';
import {FARM} from '../core/farm.js';
import {tabOn} from './lore.js';
import {fitList} from './deflist.js';
import {partInView, placeOf} from './aifile.js';
import {rowInView} from './farm.js';
/* Currency Wars landing pages by address: #/cw (the section's, view "home"), #/cw/equipment, #/cw/plot-armor,
   #/cw/characters, #/cw/bonds, …, #/cw/standard-gambit, …, #/cw/expected-profit */
const VIEW_PATH={equipment:'equipment',plot:'plot-armor',chars:'characters',...Object.fromEntries([...KINDS.map(k=>[k,KIND[k].landing]),...PAGES.map(p=>[p,PAGE[p].path])])};
/* the gambits' pages show the nodes of a rank: rank= when one was picked */
const hasRank=view=>!!PAGE[view]&&PAGE[view].data==='gambit';
const PATH_VIEW=Object.fromEntries(Object.entries(VIEW_PATH).map(([v,p])=>[p,v]));

const SLUG={'Characters':'characters','Monsters':'monsters','Battle Events':'battle-events','Servants':'servants','Light Cones':'light-cones','Relics':'relics','Items':'items','Mechanics':'mechanics','Skill pools':'skill-pools','Ability files':'files'};
const GROUP=Object.fromEntries(Object.entries(SLUG).map(([g,s])=>[s,g]));
const SECTION_KEYS=[...ENDGAME,...FARM].map(k=>k.key);
/* a version in an address (core/endgame.js versionId) */
const VERSION=/^(current|\d+\.\d+(v\d+)?)$/;
const enc=x=>encodeURIComponent(x).replace(/%2F/g,'/').replace(/%20/g,'+');
const dec=x=>{try{return decodeURIComponent(x.replace(/\+/g,' '))}catch{return x}};

/* the stage page as it is now, e.g. "as/3022/1", or "as/3008/30108012/3.2" with a version of a past rotation (core/endgame.js); "cavern/all/4": a table
   of stages (ui/farm.js) at a difficulty, none of its rows open */
function stagePath(){
  const sec=S.stageNav.section,g=S.stageNav.group[sec],k=sec+':'+g,d=g===undefined?undefined:S.stageNav.diff[k],v=d===undefined?undefined:S.stageNav.version[k];
  return sec+(g===undefined?'':'/'+g)+(d===undefined?'':'/'+d)+(v===undefined?'':'/'+v);
}
/* ability files are addressed by path, which holds slashes, so the tab goes in the query for every entity */
function urlOf(){
  /* "Nothing here" keeps the address it could not show, so it can be corrected */
  if(S.notFound)return S.notFound;
  if(S.mode==='home')return '#/';
  if(S.mode==='search'){const p=[S.query?'q='+enc(S.query):null,...searchParams(S.searchFilter),S.searchHidden?'hidden=1':null].filter(Boolean);return '#/search'+(p.length?'?'+p.join('&'):'')}
  if(S.mode==='stages')return '#/stages/'+stagePath();
  /* Currency Wars: #/cw, #/cw/characters and #/cw/plot-armor (landing pages), #/cw/character/ID (version=off-field for
     the Off-Field version of a character with both), #/cw/equipment/ID, #/cw/plot-armor/ID, #/cw/search?q= with its
     filters; season= when it is not the latest */
  if(S.mode==='cwsearch'){const p=[S.query?'q='+enc(S.query):null,...filterParams(S.cwFilter),cwSeason()!==latestSeason()?'season='+cwSeason():null].filter(Boolean);return '#/cw/search'+(p.length?'?'+p.join('&'):'')}
  if(S.mode==='cw'){
    /* Plot Armor has Overview and Abilities */
    /* tabs: equipment Overview, Abilities, Recipes; Plot Armor Overview, Abilities; characters Overview, Abilities, Skill
       text, with points for autoplay Autoplay and AI file and, with an Off-Field version, Off-Field Eidolon/Light Cone; some a table of their own (cw.table) */
    /* Bonds, Investment Strategies, Affixes and Store Items (KIND_ABILITIES) have Overview and Abilities, servants (KIND_TEXT)
       also Skill text, Autoplay and AI file, the other kinds of core/cwmore.js Overview only; some Bonds and a Voyage Companion a table of their own too (cw.table) */
    const q=[],e=S.sel&&S.sel.cw?S.sel:null,equip=e&&!e.cw.plot&&!e.cw.char&&!e.cw.kind;
    const tab=!e?'overview':(equip?['abilities','recipes']:e.cw.plot?['abilities']:e.cw.kind?[...(KIND_ABILITIES.has(e.cw.kind)?['abilities']:[]),...(KIND_TEXT.has(e.cw.kind)?['text']:[]),...(hasAutoTabs(e)?['autoplay','aifile']:[]),...(e.cw.table?['table']:[])]:['abilities','text',...(hasAutoTabs(e)?['autoplay','aifile']:[]),...(e.cw.versions.includes('Back')?['offfield']:[]),...(e.cw.table?['table']:[])]).includes(S.tab)?S.tab:'overview';
    if(e&&tab!=='overview')q.push('tab='+tab);
    if(hasVersions(e)&&e.cw.versions.length>1&&S.cwVersion[e.key]===e.cw.versions[1])q.push('version=off-field');
    /* a Bond's version (Phantasmoon Games: Experience), the first unless another was picked */
    if(e&&e.cw.kind==='bond'&&(e.cw.versions||[]).indexOf(S.cwVersion[e.key])>0&&tab==='overview')q.push('version='+S.cwVersion[e.key]);
    if(hasVersions(e)&&(['abilities','text'].includes(tab)||['autoplay','aifile'].includes(tab)&&typeof e.auto==='object')&&S.cwStar[e.key]&&S.cwStar[e.key]!==e.cw.stars[0]&&e.cw.stars.includes(S.cwStar[e.key]))q.push('star='+S.cwStar[e.key]);
    if(e&&tab==='abilities'&&S.def){q.push('def='+enc(S.def.name));const same=S.defs.get(S.def.name)||[];if(same.length>1)q.push('n='+(same.indexOf(S.def)+1))}
    if(!e&&hasRank(S.cwView)&&S.cwRank)q.push('rank='+S.cwRank);
    if(cwSeason()!==latestSeason())q.push('season='+cwSeason());
    return '#/cw'+(e?(equip?'/equipment/':e.cw.char?'/character/':e.cw.kind?'/'+KIND[e.cw.kind].path+'/':'/plot-armor/')+e.id:VIEW_PATH[S.cwView]?'/'+VIEW_PATH[S.cwView]:'')+(q.length?'?'+q.join('&'):'');
  }
  /* Simulated and Divergent Universe: #/universe, #/universe/curios (landing pages), #/universe/curios/ID, #/universe/search?q= with its filters */
  if(S.mode==='unisearch'){const p=[S.query?'q='+enc(S.query):null,...uniFilterParams(S.uniFilter),modeParam()].filter(Boolean);return '#/universe/search'+(p.length?'?'+p.join('&'):'')}
  if(S.mode==='uni'){
    const e=S.sel&&S.sel.un?S.sel:null,q=[];
    if(e&&S.tab==='abilities'&&e.un.abilities){q.push('tab=abilities');if(S.def){q.push('def='+enc(S.def.name));const same=S.defs.get(S.def.name)||[];if(same.length>1)q.push('n='+(same.indexOf(S.def)+1))}}
    const m=modeParam(e);if(m)q.push(m);
    return '#/universe'+(e?'/'+UNI[e.un.kind].path+'/'+enc(String(e.id)):UNI[S.uniView]?'/'+UNI[S.uniView].path:'')+(q.length?'?'+q.join('&'):'');
  }
  const q=[];
  const e=S.sel;if(!e)return '#/';
  if(tabOn(e,S.tab)!=='overview')q.push('tab='+S.tab);
  if(S.variant[e.key]&&S.variant[e.key]!==e.id)q.push('variant='+S.variant[e.key]);
  if(S.nova[e.key]===false)q.push('version=normal');else if(S.nova[e.key]===true&&e.sub==='Trial')q.push('version=novaflare');
  if(S.tab==='abilities'&&S.def){
    q.push('def='+enc(S.def.name));
    const same=S.defs.get(S.def.name)||[];
    if(same.length>1)q.push('n='+(same.indexOf(S.def)+1));
  }
  /* the decision that is picked on an enemy's AI file tab (ui/aifile.js) */
  if(S.tab==='aifile'&&S.aiAt&&S.aiAt.of===placeOf(e))q.push('at='+enc(S.aiAt.id));
  /* the stage a monster was opened from; "Show without stage" removes it */
  const c=S.stageCtx||S.wantStage;
  if(c&&e.group==='Monsters'){q.push('stage='+(c.stageId??c.stage));if(c.wave)q.push('wave='+c.wave);if(c.group)q.push('group='+c.group);if(c.from)q.push('from='+c.from.replace(/\//g,'-'))}
  return '#/'+SLUG[e.group]+'/'+enc(e.group==='Ability files'?e.file:String(e.id))+(q.length?'?'+q.join('&'):'');
}
/* the chosen mode of Simulated and Divergent Universe, where it is not the one that the address opens by itself: the newest season, for an entry that
   this one does not have its own first mode */
const openMode=e=>{const first=uniModes()[0].key;return e&&!inMode(e,first)?e.un.modes[0]||ALL_MODES:first};
const modeParam=e=>hasUniverse()&&uniMode()!==openMode(e)?'mode='+uniMode():null;
const uniAddress=view=>{const m=modeParam();return '#/universe'+(UNI[view]?'/'+UNI[view].path:'')+(m?'?'+m:'')};
/* the address of a Currency Wars landing page (a view of ui/cw.js VIEWS; without one, the section's) in the chosen season */
const cwAddress=view=>'#/cw'+(VIEW_PATH[view]?'/'+VIEW_PATH[view]:'')+(cwSeason()!==latestSeason()?'?season='+cwSeason():'');
/* sets S from an address; false if it names nothing known */
function readUrl(hash){
  const [path,query='']=hash.replace(/^#\/?/,'').split('?'),parts=path.split('/').filter(Boolean).map(dec);
  const q=Object.fromEntries(query.split('&').filter(Boolean).map(x=>{const i=x.indexOf('=');return i<0?[x,'']:[x.slice(0,i),dec(x.slice(i+1))]}));
  S.stageCtx=null;S.wantStage=null;S.def=null;S.skillLevel=null;S.wantDef=null;
  if(!parts.length){S.mode='home';S.sel=null;return true}
  if(parts[0]==='search'&&parts.length===1){S.mode='search';S.query=q.q||'';S.searchHidden=q.hidden==='1';S.searchFilter=readSearchFilter(q);S.searchAll={};return true}
  if(parts[0]==='cw'){
    const season=q.season===ALL_SEASONS?ALL_SEASONS:/^\d+$/.test(q.season||'')?+q.season:undefined;
    if(parts[1]==='search'&&parts.length===2){S.mode='cwsearch';S.query=q.q||'';S.cwFilter=readFilter(q);S.cwSeason=season;return true}
    const view=PATH_VIEW[parts[1]];
    if(parts.length===1||view&&parts.length===2){S.mode='cw';S.sel=null;S.cwView=view||'home';S.cwSeason=season;if(hasRank(view))S.cwRank=/^\d+$/.test(q.rank||'')?+q.rank:undefined;return true}
    const kind=KINDS.find(k=>KIND[k].path===parts[1]);
    /* IDs are numbers, but the resources among the Items have words (Exp, GlobalHP, …), the Trailblaze Store's items
       are trailblaze-101, … and the Seasonal Advantages s2-2011, … */
    const id=parts.length!==3?null:/^\d+$/.test(parts[2])?+parts[2]:['item','goods','advantage'].includes(kind)?parts[2]:null;
    const e=id===null?null:parts[1]==='equipment'?cwById(id):parts[1]==='plot-armor'?plotById(id):parts[1]==='character'?roleById(id):kind?kindById(kind,id):null;if(!e)return false;
    if(hasVersions(e)){
      if(q.version==='off-field'&&e.cw.versions.includes('Back'))S.cwVersion[e.key]='Back';else delete S.cwVersion[e.key];
      if(/^\d+$/.test(q.star||'')&&e.cw.stars.includes(+q.star))S.cwStar[e.key]=+q.star;else delete S.cwStar[e.key];
    }
    if(e.cw.kind==='bond'&&e.cw.versions){if(e.cw.versions.includes(+q.version))S.cwVersion[e.key]=+q.version;else delete S.cwVersion[e.key]}
    S.mode='cw';S.sel=e;S.tab=CW_TAB_KEYS.includes(q.tab)?q.tab:'overview';S.cwSeason=season;
    /* an entry of another season opens in its own (latest) season */
    if(!inSeason(e,cwSeason()))S.cwSeason=e.cw.seasons[e.cw.seasons.length-1];
    if(q.def)S.wantDef={name:q.def,n:+q.n||1};
    return true;
  }
  if(parts[0]==='universe'){
    /* the modes and entries are loaded first (go below) */
    if(hasUniverse())uniEnts();
    const mode=hasUniverse()&&[ALL_MODES,...uniModes().slice(1).map(m=>m.key)].includes(q.mode)?q.mode:undefined;
    if(parts[1]==='search'&&parts.length===2){Object.assign(S,{mode:'unisearch',query:q.q||'',uniFilter:readUniFilter(q),uniMode:mode,searchAll:{}});return true}
    const kind=UNI_KINDS.find(k=>UNI[k].path===parts[1]);
    if(parts.length===1||kind&&parts.length===2){Object.assign(S,{mode:'uni',sel:null,uniView:kind||'home',uniMode:mode});return true}
    const e=kind&&parts.length===3?uniById(kind,parts[2]):null;if(!e)return false;
    Object.assign(S,{mode:'uni',sel:e,tab:q.tab==='abilities'&&e.un.abilities?'abilities':'overview',uniMode:mode});
    if(!inMode(e))setUniMode(e.un.modes[0]||ALL_MODES);
    if(q.def)S.wantDef={name:q.def,n:+q.n||1};
    return true;
  }
  if(parts[0]==='stages'){
    const num=x=>/^\d+$/.test(x)?+x:x;
    if(parts[1]&&!SECTION_KEYS.includes(parts[1]))return false;
    S.mode='stages';const sec=parts[1]||S.stageNav.section;S.stageNav.section=sec;
    if(parts[2]!==undefined){
      const k=sec+':'+parts[2];S.stageNav.group[sec]=num(parts[2]);if(parts[3]!==undefined)S.stageNav.diff[k]=num(parts[3]);
      /* without a version: the one the page shows by itself */
      if(VERSION.test(parts[4]||''))S.stageNav.version[k]=parts[4];else delete S.stageNav.version[k];
    }
    return true;
  }
  const group=GROUP[parts[0]],id=parts.slice(1).join('/');if(!group)return false;
  /* the items: without an ID their table on the search page; an entry is there once they are loaded */
  if(group==='Items'){if(!hasItems())return false;if(!id)return readUrl('#/search?show=items');itemEnts()}
  const e=S.ents.find(x=>x.group===group&&(group==='Ability files'?x.file===id:String(x.id)===id));if(!e)return false;
  S.mode='viewer';S.sel=e;S.tab=tabOn(e,q.tab);
  if(/^\d+$/.test(q.variant||''))S.variant[e.key]=+q.variant;else delete S.variant[e.key];
  S.aiAt=/^(\d+|list)$/.test(q.at||'')?{of:placeOf(e),id:q.at}:null;
  if(q.version)S.nova[e.key]=q.version==='novaflare';else delete S.nova[e.key];
  if(q.def)S.wantDef={name:q.def,n:+q.n||1};
  const num=x=>/^\d+$/.test(x||'')?+x:undefined;
  if(group==='Monsters'&&num(q.stage))S.wantStage={stage:num(q.stage),wave:num(q.wave),group:num(q.group),from:/^[a-z]+(-\w+){0,2}(-[\w.]+)?$/.test(q.from||'')?q.from.replace(/-/g,'/'):undefined};
  return true;
}

/* the version in the address of a stage page */
const versionIn=from=>String(from||'').split('/')[3]||'';
const placeKey=()=>JSON.stringify(S.mode==='home'?['home']:S.mode==='unisearch'?['unisearch',S.query,uniFilterParams(S.uniFilter).join('&'),S.uniMode]:S.mode==='uni'?['uni',S.sel&&S.sel.key,S.sel?S.tab:S.uniView,S.def&&S.def.id,S.uniMode]:S.mode==='search'?['search',S.query,!!S.searchHidden,searchParams(S.searchFilter).join('&')]:S.mode==='cwsearch'?['cwsearch',S.query,filterKey(S.cwFilter),cwSeason()]
  :S.mode==='cw'?['cw',S.sel&&S.sel.key,S.sel?S.tab:S.cwView,S.def&&S.def.id,cwSeason(),!S.sel&&hasRank(S.cwView)?S.cwRank:undefined]:S.mode==='viewer'?['viewer',S.sel&&S.sel.key,S.tab,S.tab==='aifile'&&S.aiAt?S.aiAt.of+S.aiAt.id:S.def&&S.def.id,S.stageCtx&&S.stageCtx.stageId+'|'+S.stageCtx.title+'|'+versionIn(S.stageCtx.from),S.sel&&S.variant[S.sel.key]]
  :['stages',S.stageNav.section,S.stageNav.group[S.stageNav.section],S.stageNav.diff,S.stageNav.version]);
const copy=x=>JSON.parse(JSON.stringify(x));
/* plain data only, so it survives a reload */
const snap=()=>({mode:S.mode,sel:S.sel&&S.sel.key,tab:S.tab,def:S.def?{name:S.def.name,id:S.def.id}:null,aiAt:S.aiAt||null,stageCtx:S.stageCtx?copy(S.stageCtx):null,stageNav:copy(S.stageNav),variant:{...S.variant},levels:{...S.levels},nova:{...S.nova},query:S.query||'',searchHidden:!!S.searchHidden,searchFilter:copy(S.searchFilter||NO_SEARCH_FILTER),cwSeason:S.cwSeason,cwView:S.cwView,cwRank:S.cwRank,cwFilter:copy(S.cwFilter),cwVersion:{...S.cwVersion},cwStar:{...S.cwStar},uniMode:S.uniMode,uniView:S.uniView,uniFilter:copy(S.uniFilter)});
function applySnap(p){
  if(/^Items:/.test(p.sel||'')&&hasItems())itemEnts();
  if(/^Universe:/.test(p.sel||'')&&hasUniverse())uniEnts();
  Object.assign(S,{mode:p.mode,sel:p.sel?S.ents.find(e=>e.key===p.sel)||null:null,tab:p.tab,def:null,wantDef:p.def,aiAt:p.aiAt||null,stageCtx:p.stageCtx,wantStage:null,stageNav:{version:{},...copy(p.stageNav)},variant:{...p.variant},levels:{...p.levels},nova:{...p.nova},skillLevel:null,query:p.query||'',searchHidden:!!p.searchHidden,/* a visit from before an update can lack a filter that came with it */
    searchFilter:copy({...NO_SEARCH_FILTER,...p.searchFilter}),searchAll:{},cwSeason:p.cwSeason,
    cwView:VIEWS.includes(p.cwView)?p.cwView:'home',cwRank:p.cwRank,cwFilter:p.cwFilter?copy(p.cwFilter):copy(NO_FILTER),cwVersion:{...(p.cwVersion||{})},cwStar:{...(p.cwStar||{})},
    uniMode:p.uniMode,uniView:UNI[p.uniView]?p.uniView:'home',uniFilter:copy({...NO_UNI_FILTER,...p.uniFilter})});
}
/* the stage page an address names ("as/3022/1"); without one, the last stage page. at: a stage to scroll to in a table of them */
function openStagePath(from,at){
  if(!from||!readUrl('#/stages/'+from))S.mode='stages';
  render();afterRender(()=>rowInView(at));
}
/* called inside the page render, where waiting for stage data is fine; a linked stage sets the level slider like a click does */
function resolveStage(){
  const w=S.wantStage;if(!w)return;
  const ctx=ctxFromLink(w);S.wantStage=null;S.stageCtx=ctx;if(!ctx||!S.sel)return;
  /* was: the same place in another version (ui/endgame.js); its title stays, and so does another level picked on the slider */
  const k=S.sel.key,was=w.was;if(was)ctx.title=was.title;
  if(!was||S.levels[k]===was.level)S.levels[k]=ctx.level;
}
/* called inside the page render, where waiting for the index is fine */
function resolveDef(){
  const w=S.wantDef;if(!w)return;
  const list=need('defs').defs.get(w.name)||[];
  S.def=(w.id?list.find(d=>d.id===w.id):list[w.n-1])||list[0]||null;S.wantDef=null;
}

/* at: this place's position in the visit; max: the furthest one, kept across reloads for the Forward button */
let at=0,max=0,place=null,restoring=false,pendingScroll=null;
const buttons=()=>{$('back').disabled=at<=0;$('forward').disabled=at>=max};
const state=(scroll)=>({at,scroll,snap:snap()});
function remember(){try{sessionStorage.setItem('hsr-max',String(max))}catch{}}

/* before a render: a new place becomes a new history entry, and the old one keeps its scroll */
function trackPlace(){
  const k=placeKey();
  if(place!==null&&k!==place&&!restoring){
    history.replaceState({...history.state,scroll:$('main').scrollTop},'');
    at++;max=at;remember();history.pushState(state(0),'',urlSafe());
  }
  place=k;buttons();
}
/* the index may not be here yet while only the definition's number in the address depends on it */
function urlSafe(){try{return urlOf()}catch{return location.hash||'#/'}}
/* after a finished render: choices the render made itself (e.g. the first ability) belong to the same place */
function settlePlace(){
  place=placeKey();history.replaceState(state(pendingScroll??$('main').scrollTop),'',urlSafe());
  if(restoring){restoring=false;if(pendingScroll!==null){fitList(pendingScroll);$('main').scrollTop=pendingScroll}}
  pendingScroll=null;buttons();
}
const after=[];
/* runs fn once the current page is on screen */
let rendering=false;
function afterRender(fn){if(rendering)after.push(fn);else fn()}
const setRendering=on=>{rendering=on;if(!on)for(const f of after.splice(0))f()};
/* a newer render replaces one that is still waiting */
const dropAfter=()=>{after.length=0};

function go(st){
  restoring=true;dropAfter();
  /* an ability file is found by its path, which is in the definitions index; an item comes with the items */
  try{
    if(st&&st.snap){at=st.at;pendingScroll=st.scroll||0;applySnap(st.snap)}
    else{const found=readUrl(location.hash);pendingScroll=0;S.notFound=found?null:location.hash}
  }catch(e){if(!(e instanceof Pending))throw e;loadAll(e.keys).then(()=>go(st),err=>{console.error(err);render()});return}
  /* the search box shows what a search page searched for */
  if(S.mode==='search'||S.mode==='cwsearch'||S.mode==='unisearch')$('search').value=S.query;
  render();
  /* an address that names a decision of an AI file: from there on */
  if(!(st&&st.snap)&&S.aiAt)afterRender(partInView);
  if(!(st&&st.snap)&&S.mode==='stages')afterRender(()=>rowInView());
}
function startRouter(){
  history.scrollRestoration='manual';
  addEventListener('popstate',e=>{S.notFound=null;if(!e.state){at++;max=at;remember()}go(e.state)});
  const st=history.state;
  if(st&&st.snap){at=st.at;max=Math.max(at,Number(sessionStorage.getItem('hsr-max'))||0)}
  /* a reload keeps the place; an address typed by hand has no state and is read as it stands */
  go(st);
}
const goBack=()=>history.back(),goForward=()=>history.forward();
export {stagePath, openStagePath, resolveStage, startRouter,trackPlace,settlePlace,afterRender,setRendering,dropAfter,resolveDef,goBack,goForward,urlOf,cwAddress,uniAddress,SLUG};
