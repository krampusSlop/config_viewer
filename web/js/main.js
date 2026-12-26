import {start, onBusy, onFailure, load, languages, chooseLanguage} from './core/remote.js';
import {S} from './core/state.js';
import {$, h} from './ui/dom.js';
import {render, rememberBox} from './ui/app.js';
import {isCwMode, advancedSearch, openCw} from './ui/cw.js';
import {goHome} from './ui/crumbs.js';
import {isCw} from './core/cw.js';
import {isUniMode, uniSearch, openUni} from './ui/universe.js';
import {isUni} from './core/universe.js';
import {renderList} from './ui/sidebar.js';
import {viewerSearch} from './ui/search.js';
import {startRouter, goBack, goForward} from './ui/router.js';
import {watchList} from './ui/deflist.js';

const status=(...x)=>$('status').replaceChildren(...x);
onBusy.add(n=>{document.body.classList.toggle('busy',n>0)});
onFailure(e=>{console.error(e);status('Could not load data: '+(e.message||e))});

let typing;
$('search').addEventListener('input',()=>{rememberBox();clearTimeout(typing);typing=setTimeout(renderList,80)});
$('search').addEventListener('focus',()=>{load('search').catch(()=>{})},{once:true});
/* Enter: every match, with IDs, on the search page */
/* in Currency Wars and in Simulated and Divergent Universe, its own search page, with filters (also with an empty box) */
$('search').addEventListener('keydown',e=>{if(e.key!=='Enter')return;e.preventDefault();if(isCwMode())advancedSearch();else if(isUniMode())uniSearch();else viewerSearch()});
watchList();
$('back').addEventListener('click',goBack);
$('forward').addEventListener('click',goForward);
$('home').addEventListener('click',e=>{e.preventDefault();goHome()});
/* each section's button returns to where that section was last; inside its own section it goes to the section's landing
   page (user, 2026-12-12; the path above each page's title does too: ui/crumbs.js) */
$('modeViewer').addEventListener('click',()=>{if((S.mode==='viewer'||S.mode==='search')&&!S.notFound)return goHome();const l=S.last.viewer;if(S.mode!=='viewer'&&l)Object.assign(S,{sel:l.sel,tab:l.tab,def:l.def,wantDef:null,skillLevel:null});S.mode=S.sel&&!isCw(S.sel)&&!isUni(S.sel)?'viewer':'home';S.notFound=null;render()});
$('modeStages').addEventListener('click',()=>{S.mode='stages';S.notFound=null;render()});
$('modeCW').addEventListener('click',()=>{if(isCwMode())return openCw(null);const l=S.last.cw;Object.assign(S,{mode:'cw',sel:l?l.sel:null,tab:l?l.tab:'overview',def:l?l.def:null,cwView:l&&l.view||'home',wantDef:null,skillLevel:null,notFound:null,stageCtx:null,wantStage:null});render()});
$('modeUni').addEventListener('click',()=>{if(isUniMode())return openUni(null);const l=S.last.uni;Object.assign(S,{mode:'uni',sel:l?l.sel:null,tab:l?l.tab:'overview',def:l?l.def:null,uniView:l&&l.view||'home',wantDef:null,skillLevel:null,notFound:null,stageCtx:null,wantStage:null});render()});
/* "/" goes to the search box */
document.addEventListener('keydown',e=>{if(e.key==='/'&&!/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)&&!$('search').hidden){e.preventDefault();$('search').focus()}});
/* span buttons: Enter and Space press them; a disabled one does nothing; a click that ends a text selection
   inside one (dragging over the name to copy it) does not navigate */
document.addEventListener('keydown',e=>{const b=e.target;if((e.key==='Enter'||e.key===' ')&&b instanceof HTMLElement&&b.matches('span[role=button]')){e.preventDefault();b.click()}});
document.addEventListener('click',e=>{
  const b=e.target instanceof Element&&e.target.closest('span[role=button]');if(!b)return;
  const sel=getSelection(),selecting=sel&&!sel.isCollapsed&&sel.toString().trim()&&sel.containsNode(b,true);
  if(b.getAttribute('aria-disabled')==='true'||selecting){e.stopPropagation();e.preventDefault()}
},true);

try{
  await start('data/');
  /* the language of the game text: one per TextMap in the data folder */
  const L=languages(),NAMES={en:'English',jp:'日本語',chs:'简体中文',cht:'繁體中文',kr:'한국어',de:'Deutsch',es:'Español',fr:'Français',id:'Bahasa Indonesia',pt:'Português',ru:'Русский',th:'ไทย',vi:'Tiếng Việt'};
  document.documentElement.lang={jp:'ja',chs:'zh-Hans',cht:'zh-Hant',kr:'ko'}[L.current]||L.current;
  if(L.all.length>1){const sel=$('lang');sel.replaceChildren(...L.all.map(l=>h('option',{value:l,selected:l===L.current},NAMES[l]||l.toUpperCase())));sel.hidden=false;sel.addEventListener('change',()=>chooseLanguage(sel.value))}
  /* the index that nearly every page needs comes early, without holding up the first page */
  load('defs').catch(()=>{});
  if(location.hash.startsWith('#/files/'))await load('defs');
  startRouter();
}catch(e){
  console.error(e);
  $('main').replaceChildren(h('div',{class:'note error',role:'alert'},h('b',null,'The data could not be loaded. '),'Reload the page to try again. ('+e.message+') If you run the site yourself: ',h('code',null,'npm run dev'),' builds the data.'));
}
