/* Addresses and history. Every page has an address after "#"; the browser's own Back and Forward move between places.
   The address holds what a shared link needs. history.state also holds what only matters within a visit
   (the stage a monster was opened from, sliders, scroll). */
import {S} from '../core/state.js';
import {need, Pending, loadAll} from '../core/remote.js';
import {$} from './dom.js';
import {render} from './app.js';
import {ctxFromLink} from './stages.js';
import {cwById, cwSeason, latestSeason, inSeason} from '../core/cw.js';
import {CW_TAB_KEYS} from './cw.js';

const SLUG={'Characters':'characters','Monsters':'monsters','Battle Events':'battle-events','Servants':'servants','Light Cones':'light-cones','Relics':'relics','Skill pools':'skill-pools','Ability files':'files'};
const GROUP=Object.fromEntries(Object.entries(SLUG).map(([g,s])=>[s,g]));
const SECTION_KEYS=['eow','moc','pf','as','aa'];
const TABS=['overview','abilities','text'];
const enc=x=>encodeURIComponent(x).replace(/%2F/g,'/').replace(/%20/g,'+');
const dec=x=>{try{return decodeURIComponent(x.replace(/\+/g,' '))}catch{return x}};

/* the stage page as it is now, e.g. "as/3022/1" */
function stagePath(){
  const sec=S.stageNav.section,g=S.stageNav.group[sec],d=g===undefined?undefined:S.stageNav.diff[sec+':'+g];
  return sec+(g===undefined?'':'/'+g)+(d===undefined?'':'/'+d);
}
/* ability files are addressed by path, which holds slashes, so the tab goes in the query for every entity */
function urlOf(){
  /* "Nothing here" keeps the address it could not show, so it can be corrected */
  if(S.notFound)return S.notFound;
  if(S.mode==='home')return '#/';
  if(S.mode==='search'){const p=[S.query?'q='+enc(S.query):null,S.searchHidden?'hidden=1':null].filter(Boolean);return '#/search'+(p.length?'?'+p.join('&'):'')}
  if(S.mode==='stages')return '#/stages/'+stagePath();
  /* Currency Wars: #/cw (landing page), #/cw/equipment/ID, #/cw/search?q=; season= when it is not the latest */
  if(S.mode==='cwsearch')return '#/cw/search'+(S.query?'?q='+enc(S.query):'');
  if(S.mode==='cw'){
    const q=[],e=S.sel&&S.sel.cw?S.sel:null;
    if(e&&S.tab!=='overview')q.push('tab='+S.tab);
    if(e&&S.tab==='abilities'&&S.def){q.push('def='+enc(S.def.name));const same=S.defs.get(S.def.name)||[];if(same.length>1)q.push('n='+(same.indexOf(S.def)+1))}
    if(cwSeason()!==latestSeason())q.push('season='+cwSeason());
    return '#/cw'+(e?'/equipment/'+e.id:'')+(q.length?'?'+q.join('&'):'');
  }
  const q=[];
  const e=S.sel;if(!e)return '#/';
  if(S.tab!=='overview')q.push('tab='+S.tab);
  if(S.variant[e.key]&&S.variant[e.key]!==e.id)q.push('variant='+S.variant[e.key]);
  if(S.nova[e.key]===false)q.push('version=normal');else if(S.nova[e.key]===true&&e.sub==='Trial')q.push('version=novaflare');
  if(S.tab==='abilities'&&S.def){
    q.push('def='+enc(S.def.name));
    const same=S.defs.get(S.def.name)||[];
    if(same.length>1)q.push('n='+(same.indexOf(S.def)+1));
  }
  /* the stage a monster was opened from; "Show without stage" removes it */
  const c=S.stageCtx||S.wantStage;
  if(c&&e.group==='Monsters'){q.push('stage='+(c.stageId??c.stage));if(c.wave)q.push('wave='+c.wave);if(c.group)q.push('group='+c.group);if(c.from)q.push('from='+c.from.replace(/\//g,'-'))}
  return '#/'+SLUG[e.group]+'/'+enc(e.group==='Ability files'?e.file:String(e.id))+(q.length?'?'+q.join('&'):'');
}
/* sets S from an address; false if it names nothing known */
function readUrl(hash){
  const [path,query='']=hash.replace(/^#\/?/,'').split('?'),parts=path.split('/').filter(Boolean).map(dec);
  const q=Object.fromEntries(query.split('&').filter(Boolean).map(x=>{const i=x.indexOf('=');return i<0?[x,'']:[x.slice(0,i),dec(x.slice(i+1))]}));
  S.stageCtx=null;S.wantStage=null;S.def=null;S.skillLevel=null;S.wantDef=null;
  if(!parts.length){S.mode='home';S.sel=null;return true}
  if(parts[0]==='search'&&parts.length===1){S.mode='search';S.query=q.q||'';S.searchHidden=q.hidden==='1';S.searchAll={};return true}
  if(parts[0]==='cw'){
    const season=/^\d+$/.test(q.season||'')?+q.season:undefined;
    if(parts[1]==='search'&&parts.length===2){S.mode='cwsearch';S.query=q.q||'';return true}
    if(parts.length===1){S.mode='cw';S.sel=null;S.cwSeason=season;return true}
    const e=parts[1]==='equipment'&&parts.length===3&&/^\d+$/.test(parts[2])?cwById(+parts[2]):null;if(!e)return false;
    S.mode='cw';S.sel=e;S.tab=CW_TAB_KEYS.includes(q.tab)?q.tab:'overview';S.cwSeason=season;
    /* an entry of another season opens in its own (latest) season */
    if(!inSeason(e,cwSeason()))S.cwSeason=e.cw.seasons[e.cw.seasons.length-1];
    if(q.def)S.wantDef={name:q.def,n:+q.n||1};
    return true;
  }
  if(parts[0]==='stages'){
    const num=x=>/^\d+$/.test(x)?+x:x;
    if(parts[1]&&!SECTION_KEYS.includes(parts[1]))return false;
    S.mode='stages';const sec=parts[1]||S.stageNav.section;S.stageNav.section=sec;
    if(parts[2]!==undefined){S.stageNav.group[sec]=num(parts[2]);if(parts[3]!==undefined)S.stageNav.diff[sec+':'+parts[2]]=num(parts[3])}
    return true;
  }
  const group=GROUP[parts[0]],id=parts.slice(1).join('/');if(!group)return false;
  const e=S.ents.find(x=>x.group===group&&(group==='Ability files'?x.file===id:String(x.id)===id));if(!e)return false;
  S.mode='viewer';S.sel=e;S.tab=TABS.includes(q.tab)?q.tab:'overview';
  if(/^\d+$/.test(q.variant||''))S.variant[e.key]=+q.variant;else delete S.variant[e.key];
  if(q.version)S.nova[e.key]=q.version==='novaflare';else delete S.nova[e.key];
  if(q.def)S.wantDef={name:q.def,n:+q.n||1};
  const num=x=>/^\d+$/.test(x||'')?+x:undefined;
  if(group==='Monsters'&&num(q.stage))S.wantStage={stage:num(q.stage),wave:num(q.wave),group:num(q.group),from:/^[a-z]+(-\w+){0,2}$/.test(q.from||'')?q.from.replace(/-/g,'/'):undefined};
  return true;
}

const placeKey=()=>JSON.stringify(S.mode==='home'?['home']:S.mode==='search'?['search',S.query,!!S.searchHidden]:S.mode==='cwsearch'?['cwsearch',S.query]
  :S.mode==='cw'?['cw',S.sel&&S.sel.key,S.tab,S.def&&S.def.id,cwSeason()]:S.mode==='viewer'?['viewer',S.sel&&S.sel.key,S.tab,S.def&&S.def.id,S.stageCtx&&S.stageCtx.stageId+'|'+S.stageCtx.title,S.sel&&S.variant[S.sel.key]]
  :['stages',S.stageNav.section,S.stageNav.group[S.stageNav.section],S.stageNav.diff]);
const copy=x=>JSON.parse(JSON.stringify(x));
/* plain data only, so it survives a reload */
const snap=()=>({mode:S.mode,sel:S.sel&&S.sel.key,tab:S.tab,def:S.def?{name:S.def.name,id:S.def.id}:null,stageCtx:S.stageCtx?copy(S.stageCtx):null,stageNav:copy(S.stageNav),variant:{...S.variant},levels:{...S.levels},nova:{...S.nova},query:S.query||'',searchHidden:!!S.searchHidden,cwSeason:S.cwSeason});
function applySnap(p){
  Object.assign(S,{mode:p.mode,sel:p.sel?S.ents.find(e=>e.key===p.sel)||null:null,tab:p.tab,def:null,wantDef:p.def,stageCtx:p.stageCtx,wantStage:null,stageNav:copy(p.stageNav),variant:{...p.variant},levels:{...p.levels},nova:{...p.nova},skillLevel:null,query:p.query||'',searchHidden:!!p.searchHidden,searchAll:{},cwSeason:p.cwSeason});
}
/* the stage page an address names ("as/3022/1"); without one, the last stage page */
function openStagePath(from){
  if(!from||!readUrl('#/stages/'+from))S.mode='stages';
  render();
}
/* called inside the page render, where waiting for stage data is fine; a linked stage sets the level slider like a click does */
function resolveStage(){
  const w=S.wantStage;if(!w)return;
  const ctx=ctxFromLink(w);S.wantStage=null;S.stageCtx=ctx;
  if(ctx&&S.sel)S.levels[S.sel.key]=ctx.level;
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
  if(restoring){restoring=false;if(pendingScroll!==null)$('main').scrollTop=pendingScroll}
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
  if(st&&st.snap){at=st.at;pendingScroll=st.scroll||0;applySnap(st.snap)}
  else{
    /* an ability file is found by its path, which is in the definitions index */
    let found;try{found=readUrl(location.hash)}catch(e){if(!(e instanceof Pending))throw e;loadAll(e.keys).then(()=>go(st),err=>{console.error(err);render()});return}
    pendingScroll=0;S.notFound=found?null:location.hash;
  }
  /* the search box shows what a search page searched for */
  if(S.mode==='search'||S.mode==='cwsearch')$('search').value=S.query;
  render();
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
export {stagePath, openStagePath, resolveStage, startRouter,trackPlace,settlePlace,afterRender,setRendering,dropAfter,resolveDef,goBack,goForward,urlOf,SLUG};
