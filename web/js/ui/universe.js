/* The section of Simulated Universe and Divergent Universe (user, 2026-12-26: "a simulated/divergent universe section, similar to currency wars / it
   should have categories such as blessings, curios, occurences etc."): a landing page (#/universe), a table for each category (#/universe/blessings), a
   page for each entry (#/universe/blessings/612130) and a search (#/universe/search?q=…). As the season in Currency Wars, a mode is chosen at the top of
   the sidebar: a season of Divergent Universe, or one of the four modes of Simulated Universe. What the pages show is made by the build
   (core/universe.js); nothing here reads a table of the game but for terms, Paths and abilities */
import {S} from '../core/state.js';
import {need, load, isLoaded, mapAll} from '../core/remote.js';
import {richText, noTags} from '../core/text.js';
import {val} from '../core/decode.js';
import {gameName} from '../core/entities.js';
import {KIND, KINDS, ALL_MODES, hasUniverse, uniEnts, uniInfo, uniModes, uniMode, setUniMode, uniById, inMode, pageOf, rawOf} from '../core/universe.js';
import {$, h, cut, round2, fmt} from './dom.js';
import {imgEl} from './images.js';
import {gameText, withTerms, popup} from './text.js';
import {pathName, elementName, tableData} from './format.js';
import {abilitiesTab, folded} from './ability.js';
import {itemLink} from './items.js';
import {render} from './app.js';
import {sideSwitch, syncSwitches, keepInSight} from './sidebar.js';
import {afterRender} from './router.js';

const TITLE='Simulated Universe and Divergent Universe',TABS=[['overview','Overview'],['abilities','Abilities']];
const isUniMode=()=>S.mode==='uni'||S.mode==='unisearch';
const plural=(n,a,b)=>n.toLocaleString('en-US')+' '+(n===1?a:b);
/* a text of the game as plain words */
const plain=x=>noTags(gameName(x)||'').replace(/\\n/g,' ');

/* ----- modes ----- */
const modeOf=key=>uniModes().find(m=>m.key===key),modeName=key=>key===ALL_MODES?'all modes':modeOf(key).name,longName=key=>key===ALL_MODES?'All modes':modeOf(key).long;
/* a season's long name with its number, which a season without a name has already (core/universe.js modeNames) */
const withSeason=m=>m.season&&!m.long.endsWith(' '+m.season)?m.long+' (season '+m.season+')':m.long;
/* short forms for the entries' lines when all modes are together */
const SHORT={su:'SU',sd:'SD',gg:'G&G',ud:'UD'},shortOf=key=>SHORT[key]||(modeOf(key).season?'DU '+modeOf(key).season:key);
const modesText=e=>e.un.modes.length?e.un.modes.map(modeName).join(', '):'no mode given';
const modeTag=e=>uniMode()!==ALL_MODES?null:h('span',{class:'badge nw',title:e.un.modes.map(longName).join('\n')||'The data does not say which mode it belongs to'},e.un.modes.map(shortOf).join(' ')||'?');
function openUni(e,keep,view){
  Object.assign(S,{mode:'uni',sel:e||null,notFound:null,wantDef:null,skillLevel:null,stageCtx:null,wantStage:null});
  if(!e)S.uniView=KINDS.includes(view)?view:'home';
  if(!keep)S.def=null;
  if(S.tab!=='abilities'||!e||!e.un.abilities)S.tab='overview';
  /* an entry of another mode opens in its own */
  if(e&&!inMode(e))setUniMode(e.un.modes[0]||ALL_MODES);
  render();
  if(!keep)afterRender(()=>{$('main').scrollTop=0});
}
/* an entry's Abilities tab at a definition */
function openUniAbility(e,def){S.tab='abilities';openUni(e,true);S.def=def;render()}
/* another mode: an entry that it does not have gives way to its category, a category that it does not have to the landing page */
function chooseMode(key){
  setUniMode(key);S.notFound=null;
  if(S.mode==='uni'&&S.sel&&!inMode(S.sel)){S.uniView=S.sel.un.kind;S.sel=null;S.def=null}
  if(S.mode==='uni'&&!S.sel&&KINDS.includes(S.uniView)&&!uniEnts().some(e=>e.un.kind===S.uniView&&inMode(e)))S.uniView='home';
  render();
}
/* the modes in the sidebar: one line, as eight buttons would fill the list of a phone */
function modeSelect(){
  const now=uniMode(),all=uniModes(),option=m=>h('option',{value:m.key,selected:m.key===now,title:m.long},m.name),group=(label,l)=>l.length?h('optgroup',{label},l.map(option)):null;
  return h('select',{id:'unimode',class:'unimode','aria-label':'Mode',title:'Mode',onchange:e=>{chooseMode(e.target.value);$('unimode')?.focus()}},group('Divergent Universe',all.filter(m=>m.season)),group('Simulated Universe',all.filter(m=>!m.season)),h('option',{value:ALL_MODES,selected:now===ALL_MODES},'All modes'));
}
/* the modes as buttons: the seasons of Divergent Universe, the modes of Simulated Universe, and all together */
function modePicker(){
  const now=uniMode(),all=uniModes(),btn=(key,label,title)=>h('button',{class:now===key?'on':'','aria-pressed':String(now===key),title,onclick:()=>{if(now!==key)chooseMode(key)}},label);
  const line=(label,kids)=>kids.length?h('div',{class:'row versions unimodes',role:'group','aria-label':label},h('span',{class:'small mute'},label),kids):null,of=l=>l.map(m=>btn(m.key,m.name,withSeason(m)));
  return [line('Divergent Universe',of(all.filter(m=>m.season))),line('Simulated Universe',of(all.filter(m=>!m.season))),line('Both',[btn(ALL_MODES,'All modes','Everything together; short forms say which mode an entry belongs to')])];
}

/* ----- texts ----- */
/* What stands in a text for something else is taken out before the site's general code for texts (ui/text.js gameText) sees it, and put in again
   afterwards as an element: an entry it names (#{miracle:9258}), a number that differs between levels (20%/30%), and one that no table has.
   levels: the values at each level, forms: how the text of each level rounds them, where they differ; values: those of a choice by their number, or the names of which it is one; refs: what the build found for the
   names (core/universe.js) */
const OPEN='\uE020',CLOSE='\uE021';
const unknownNumber=(what,why)=>h('span',{class:'tip',title:why},'[…]');
const IN_RUN='This number is set during the run; the files do not have it';
/* a word that the game puts in during the run, one of these; more than three open in a list of their own */
function oneOf(l){
  if(l.length<2)return h('span',null,l[0]||'');
  const paths=new Set(Object.values(uniInfo().types).map(t=>t.name)),what='one of '+l.length+(l.every(x=>paths.has(x))?' Paths':'');
  return l.length<4?h('span',{class:'tip',title:'One of these, which depends on the run'},l.join(' / ')):h('button',{class:'link',title:l.join(', '),onclick:ev=>{ev.preventDefault();ev.stopPropagation();popup('Depends on the run: '+what,[h('ul',null,l.map(x=>h('li',null,x)))])}},'['+what+']');
}
/* how a text rounds its numbers, in their order (#1[i], #2[f1]) */
const formsOf=t=>[...String(richText(t)).matchAll(/#\d+(?:\[(i|f\d)\])?/g)].map(m=>m[1]);
function uniText(hash,{levels=[[]],forms,values,terms,refs}={}){
  const raw=richText(hash);if(raw===undefined)return h('div',{class:'mono mute'},'hash '+val(hash)+(S.textmap?' (not in TextMap)':''));
  const make=found=>{
    let at=-1;const parts=[],put=x=>OPEN+(parts.push(x)-1)+CLOSE;
    const shown=(v,form,pct)=>{const x=Number(v)*(pct?100:1);return !form?fmt(x)+(pct||''):form==='i'?round2(x,pct):cut(x.toFixed(+form.slice(1)),x,pct)};
    /* a picture in the line, such as that of Cosmic Fragments */
    const s=String(raw).replace(/<icon\b[^>]*?SpriteName=(\w+)[^>]*>/gi,(m,name)=>put(h('span',{class:'mute small',title:'The game shows a picture here'},' '+name+' '))).replace(/#\{(\w+):([^}]*)\}(?:\[(?:i|f\d)\])?/g,(m,k,id)=>{const r=refs&&refs[k+':'+id];return put(r?entryLink(r[0],r[1],plain(r[2])):unknownNumber(m,k==='blackboard'||k==='gblackboard'?IN_RUN+' ('+id+')':'The data names something here that is on no page: '+k+' '+id))})
      .replace(/#(\d+)(?:\[(i|f\d)\])?(%?)/g,(m,n,form,pct)=>{
        at++;
        if(values){
          const v=values[n];if(v===undefined)return put(unknownNumber(m,IN_RUN+' (#'+n+')'))+(form?'':pct);
          if(Array.isArray(v))return put(oneOf(v.map(plain)))+pct;
          return put(h('mark',null,shown(v,form,form?pct:'')))+(form?'':pct);
        }
        const l=levels.map(p=>p[n-1]),own=[...new Set(l)];
        /* a number sign in a text without such a value is just that; with brackets it is a place for a value that the data does not have */
        if(own.every(v=>v===undefined))return form?put(unknownNumber(m,'The data has no value for this number ('+m+')')):m;
        return put(h('mark',null,(own.length>1?l:own).map((v,i)=>[i?'/':'',v===undefined?'–':shown(v,own.length>1&&forms?forms[i][at]:form,pct)])));
      });
    const box=gameText(s,[],found);
    if(parts.length){
      const walk=document.createTreeWalker(box,NodeFilter.SHOW_TEXT),nodes=[];while(walk.nextNode())if(walk.currentNode.data.includes(OPEN))nodes.push(walk.currentNode);
      for(const n of nodes)n.replaceWith(...n.data.split(/\uE020(\d+)\uE021/).map((x,i)=>i%2?parts[x]:x));
    }
    return box;
  };
  return withTerms(raw,terms,make);
}
/* A text with its levels: with the same words at each, once, with the values of all (20%/30%); else one after another. The words can be the same while
   one level's text rounds a number otherwise (1%, 1.5%) */
const words=t=>String(richText(t)).replace(/(#\d+)\[(i|f\d)\]/g,'$1');
function levelsText(t,refs){
  const l=t.levels.filter(x=>x.text);if(!l.length)return null;
  if(l.length>1&&l.every(x=>words(x.text)===words(l[0].text)))return uniText(l[0].text,{levels:l.map(x=>x.params||[]),forms:l.map(x=>formsOf(x.text)),terms:l[0].terms,refs});
  return l.length===1?uniText(l[0].text,{levels:[l[0].params||[]],terms:l[0].terms,refs}):h('div',null,l.map(x=>h('div',{class:'unilevel'},h('span',{class:'small mute'},x.name),uniText(x.text,{levels:[x.params||[]],terms:x.terms,refs}))));
}

/* ----- links and values ----- */
function entryLink(kind,id,label){
  const e=uniById(kind,id);if(!e)return h('span',{class:'missing',title:'No '+KIND[kind].one+' '+id+' in the data'},label||KIND[kind].one+' '+id);
  /* inside a text that opens its terms, a click on the link is only that */
  return h('button',{class:'link',title:KIND[kind].one+' '+id+(e.un.modes.length?' · '+modesText(e):''),onclick:ev=>{ev.stopPropagation();openUni(e)}},imgEl(e.icon,'','thumb'),label||e.label);
}
/* a Path of the Blessings, and how many of them */
const typeName=(id,n)=>{const t=uniInfo().types[id];return h('span',{class:'nw',title:'RogueBuffType '+id},imgEl(t&&t.icon,'','inlineicon'),t?t.name:'Path '+id,n?h('span',{class:'mute'},' ×'+n):null)};
const itemOf=x=>h('span',{class:'nw'},itemLink(x.item,gameName(x.name),x.icon),h('span',{class:'mute'},' ×'+Number(x.n).toLocaleString('en-US')));
/* a value as the build writes it (core/universe.js universeData) */
function value(v){
  if(v===undefined||v===null)return null;
  if(Array.isArray(v)){const l=v.filter((x,i)=>!(x&&x.small&&x.small===v[i-1]));return l.length?l.map((x,i)=>[i?x&&x.small?' ':', ':'',value(x)]):h('span',{class:'mute'},'none')}
  if(typeof v!=='object')return String(v);
  if(v.t)return plain(v.t);
  if(v.small)return h('span',{class:'mute small'},v.small);
  if(v.k)return [entryLink(v.k,v.id),v.after?h('span',{class:'mute'},v.after):null];
  if(v.item)return itemOf(v);
  if(v.path)return pathName(v.path);
  if(v.element)return elementName(v.element);
  if('type' in v)return typeName(v.type,v.n);
  if(v.text)return uniText(v.text,{levels:[v.params||[]]});
  return null;
}
const link=(e,label)=>h('button',{class:'link',title:'ID '+e.id,onclick:()=>openUni(e)},imgEl(e.icon,'','thumb'),label||e.label);

/* ----- lists ----- */
/* the groups of a category, in the order the build gave them; one without a name of its own is "All Curios" */
const tabsOf=kind=>uniInfo().tabs.filter(t=>t.kind===kind),tabName=(kind,tab)=>{const t=tabsOf(kind).find(t=>t.tab===tab);return t&&t.name||'All '+KIND[kind].title};
const entriesOf=(kind,mode=uniMode())=>uniEnts().filter(e=>e.un.kind===kind&&inMode(e,mode));
/* several with one name in a list (43 are an “Ordinary Miracle”): their IDs stand beside it */
const twice=list=>{const n=new Map();for(const e of list)n.set(e.label,(n.get(e.label)||0)+1);return e=>n.get(e.label)>1};
const groupId=(kind,tab)=>'unigrp-'+kind+'-'+tab;
function renderUniList(){
  const box=$('list'),side=box.parentElement,top=side.scrollTop,q=$('search').value.trim().toLowerCase();
  if(!hasUniverse()){box.replaceChildren(h('p',{class:'mute small'},'The data folder has no tables of Simulated or Divergent Universe (RogueBuff, RogueTournBuff, RogueNPC, …).'));return}
  if(!isLoaded('universe')){box.replaceChildren(h('p',{class:'mute small'},'Loading…'));load('universe').then(()=>{if(isUniMode())renderUniList()},()=>{});return}
  box.replaceChildren(h('div',{class:'cwadv small'},h('button',{class:'link',title:'The search page, which also looks in descriptions and dialogues, with filters (Enter in the search box opens it too)',onclick:uniSearch},'Advanced search')),modeSelect());
  let any=false;
  for(const kind of KINDS){
    const all=entriesOf(kind),found=q?all.filter(e=>(e.label+' '+e.id).toLowerCase().includes(q)):all;if(!found.length)continue;
    any=true;
    box.append(h('button',{class:'item cwtop cwnext'+(S.mode==='uni'&&!S.sel&&S.uniView===kind?' on':''),title:'All of '+longName(uniMode())+', in a table',onclick:()=>openUni(null,false,kind)},KIND[kind].title,h('span',{class:'mute small'},' ('+found.length+')')));
    const same=twice(all);
    for(const t of tabsOf(kind)){
      const list=found.filter(e=>e.un.tab===t.tab);if(!list.length)continue;
      const key=kind+'-'+t.tab;let was=!!q||(S.uniOpen[key]??(S.mode==='uni'&&!!S.sel&&!!S.sel.un&&S.sel.un.kind===kind&&S.sel.un.tab===t.tab));
      const sec=h('details',{class:'grp cwgrp',id:groupId(kind,t.tab),open:was},h('summary',{class:'cap'},tabName(kind,t.tab)+' ('+list.length+')'));
      /* all modes together have over 3,000 entries: a group is filled when it opens */
      const fill=()=>{if(sec.children.length<2)sec.append(...list.map(e=>h('button',{class:'item'+(S.mode==='uni'&&e===S.sel?' on':''),title:'ID '+e.id,onclick:()=>openUni(e)},imgEl(e.icon,'','thumb'),e.label,same(e)?h('span',{class:'mute small'},' '+e.id):null,modeTag(e))))};
      if(was)fill();
      sec.addEventListener('toggle',()=>{if(sec.open)fill();if(!q&&sec.open!==was){was=sec.open;S.uniOpen[key]=sec.open;syncSwitches()}});
      box.append(sec);
    }
  }
  if(q&&!any)box.append(h('p',{class:'mute small'},'No name or ID matches “'+$('search').value.trim()+'” in '+longName(uniMode())+'. ',h('button',{class:'link',onclick:uniSearch},'Search descriptions and dialogues too'),'.'));
  side.scrollTop=top;
}
/* opens groups of a category in the sidebar and shuts the others */
function showGroups(kind,tabs){
  S.uniOpen=Object.fromEntries(uniInfo().tabs.map(t=>[t.kind+'-'+t.tab,t.kind===kind&&tabs.includes(t.tab)]));renderUniList();syncSwitches();
  const g=document.getElementById(groupId(kind,tabs[0]));if(g)g.scrollIntoView({block:'start'});
}
function showGroup(kind,tab){showGroups(kind,[tab])}
/* shuts them again. Only what is open stays noted, so that an entry's page opens its own group as before */
function hideGroups(kind,tabs){
  const shut=new Set(tabs.map(t=>kind+'-'+t));
  S.uniOpen=Object.fromEntries(Object.entries(S.uniOpen).filter(([k,open])=>open&&!shut.has(k)));renderUniList();syncSwitches();keepInSight(groupId(kind,tabs[0]));
}

/* ----- tables ----- */
const starsText=e=>e.un.stars?e.un.stars+'★':h('span',{class:'mute'},'–');
const factOf=(d,label)=>value(((d.facts||[]).find(f=>f[0]===label)||[])[1]);
/* the texts of an entry but for the short ones, which say the same in other words */
const effects=(d,cap)=>h('div',null,(d.texts||[]).filter(t=>!t.short&&(cap?t.cap===cap:true)).map(t=>levelsText(t,d.refs)));
/* the columns of each category between the name and the ID: heading, what stands there (e: the entry, d: what its page shows) */
const EFFECT=['Effect',(e,d)=>effects(d),'small'],RARITY=['Rarity',starsText,'nw'];
const COLUMNS={
  blessing:[RARITY,['Path',(e,d)=>factOf(d,'Path'),'nw'],EFFECT],
  resonance:[['Paths',(e,d)=>factOf(d,'Path')||factOf(d,'Paths')],EFFECT],
  equation:[RARITY,['Blessings it needs',(e,d)=>value(d.needs)],EFFECT],
  curio:[RARITY,EFFECT],
  weighted:[['For characters of',(e,d)=>[factOf(d,'Path of characters'),factOf(d,'Type of characters')]],EFFECT],
  occurrence:[['Type',(e,d)=>factOf(d,'Type')||h('span',{class:'mute'},'–')],['Begins with',(e,d)=>{const s=(d.parts||[]).map(p=>p.story).find(x=>x.steps),l=s&&s.start.length&&s.steps[s.start[0]].say[0];return l&&!l[0].missing?h('div',{class:'clamp'},uniText(l[0],{values:{},refs:d.refs})):null},'small']],
  boon:[['Level',e=>String(e.un.stars)],['Titan',(e,d)=>factOf(d,'Titan'),'nw'],EFFECT],
  titan:[['Character',(e,d)=>factOf(d,'Character')],['Side',(e,d)=>factOf(d,'Side')],['Golden Blood’s Boons',(e,d)=>(d.links[0]||[,[]])[1].map((v,i)=>[i?', ':'',value(v)]),'small']],
  mask:[EFFECT],
  miracle:[['Rarity',(e,d)=>tabName('miracle',e.un.tab).replace(/ Miracles$/,'')],EFFECT,['Masks it is listed for',(e,d)=>factOf(d,'Masks it is listed for'),'small']],
  domain:[['Highest level',(e,d)=>factOf(d,'Highest level')],['What it is',(e,d)=>effects(d,'What it is'),'small'],['Levels',(e,d)=>effects(d,'Levels'),'small']],
  beacon:[['Kind',(e,d)=>factOf(d,'Kind')],EFFECT],
  scepter:[['Style',(e,d)=>tabName('scepter',e.un.tab)],['Attack',(e,d)=>factOf(d,'Attack'),'nw'],['When it attacks',(e,d)=>effects(d),'small']],
  component:[['Kind',(e,d)=>tabName('component',e.un.tab)],EFFECT],
  die:[EFFECT],
  face:[RARITY,EFFECT],
  talent:[['Nodes',(e,d)=>String((d.nodes||[]).length)]],
};
/* found: rows of the search page, {e, why, exact}, which also say what matched */
function uniTable(kind,items,found){
  const list=items.map(x=>x.e||x),details=new Map(mapAll(list,e=>[e,pageOf(e)])),cols=COLUMNS[kind].filter(([label])=>label!=='Rarity'||list.some(e=>e.un.stars)),all=uniMode()===ALL_MODES;
  return h('table',{class:'unitable'},h('thead',null,h('tr',null,['Name',...cols.map(c=>c[0]),all?'Modes':null,'ID',found?'Matched':null].filter(Boolean).map(x=>h('th',null,x)))),
    h('tbody',null,items.map(x=>{const e=x.e||x,d=details.get(e);return h('tr',{class:x.exact?'idmatch':null},h('td',null,link(e),d.versions?h('div',{class:'mute small'},d.versions.length+' versions'):null),
      cols.map(([,cell,cls])=>h('td',{class:cls},cell(e,d))),all?h('td',{class:'small'},modesText(e)):null,h('td',{class:'mono nw'},String(e.id)),found?h('td',{class:'mute small'},x.why):null)})));
}

/* ----- landing pages ----- */
/* the dialogues that no page has, as nothing names them: how many, by the type their files give */
function nameless(){
  const l=Object.entries(uniInfo().nameless||{}),n=l.reduce((a,[,c])=>a+c,0);
  return n?' '+n+' more in the files of all modes have no name there and no page here ('+l.map(([k,c])=>c+(k?' of the type “'+k+'”':' without a type')).join(', ')+').':'';
}
/* what of the section's files the data folder lacks (core/universe.js lacksOf); nothing where it has all */
function lacking(){
  const l=uniInfo().lacks;if(!l)return null;const n=l.files.reduce((a,x)=>a+x[1],0),what=[l.tables.length?plural(l.tables.length,'table','tables'):null,n?plural(n,'file','files')+' that the tables name':null].filter(Boolean).join(' and ');
  return folded('unilacks','Not in the data folder: '+what+'. What needs them is left out or incomplete',()=>h('div',{class:'inset small'},l.tables.length?h('p',null,'Tables: ',l.tables.join(', '),'.'):null,n?h('p',null,'Files in ',l.files.map(([d,c])=>d+' ('+c+')').join(', '),'.'):null));
}
/* what a category's page says above its table; how it is known which mode an entry belongs to is on the landing page */
const INTRO={
  blessing:()=>'Where a value has two numbers (20%/30%), the second is that of the enhanced Blessing.',
  resonance:()=>'What each Path of the mode names in its table (RogueAeon, RogueDLCAeon, RogueNousAeon): its Path Resonance and Resonance Formations. A Resonance Interplay is that of two Paths.',
  equation:()=>'A Boundary Equation needs Blessings of one Path only; the game’s index leaves them out.',
  curio:l=>l.some(e=>e.un.tab==='other')?'Those that the game’s index leaves out are in a group of their own.':'',
  weighted:()=>'Curios that act on the characters of a Path or type.',
  occurrence:()=>'Each page shows the dialogue with its choices. The type is the one the game’s index gives; whether an occurrence can appear in other kinds of Domains is not in the files that the site has.'+nameless(),
  /* how many of each level a Titan has, where all have the same */
  boon:l=>{const n=new Map();for(const e of l){const t=n.get(e.un.tab)||{};t[e.un.stars]=(t[e.un.stars]||0)+1;n.set(e.un.tab,t)}const all=[...new Set([...n.values()].map(t=>JSON.stringify(t)))];return all.length===1?'Each Titan has '+Object.entries(JSON.parse(all[0])).map(([k,c])=>c+' of Level '+k).join(', ')+'.':''},
  titan:()=>'With the nodes of their ability trees and the stories these unlock.',
  mask:()=>'',
  miracle:()=>'The rarities are Common, Rare, Epic and Core in the data. The game names the first three as here; that Core ones are its “Grand Miracles” is concluded: it is the only kind left. The list of Masks is one of numbers in the data: they are the Masks’, as the Miracles whose own text names a Mask have exactly its number.',
  domain:()=>'',beacon:()=>'',
  scepter:()=>'A Scepter’s effect is that of the component it always has. The numbers here are the Charge it gains and needs.',
  component:()=>'Where a value has three numbers, they are those of Lv. 1, 2 and 3. Active components have no name in the data: they are named here after the Scepter that has them.',
  die:()=>'',face:()=>'',
  talent:()=>'The upgrades that stay between runs, one page for each tree.',
};
function kindHome(kind){
  const list=entriesOf(kind),K=KIND[kind];if(!list.length)return h('div',null,h('h2',null,K.title),h('p',{class:'mute'},uniEnts().some(e=>e.un.kind===kind)?'None in '+longName(uniMode())+'.':'The site has none: their tables or files are not in the data folder, or it can’t read them.'),lacking());
  const groups=tabsOf(kind).map(t=>[t,list.filter(e=>e.un.tab===t.tab)]).filter(x=>x[1].length);
  /* the pieces of every table at once */
  mapAll(list,pageOf);
  return h('div',null,h('h2',null,K.title),h('p',{class:'mute'},plural(list.length,K.one,K.title)+' in '+longName(uniMode())+(groups.length>1?' ('+groups.map(([t,l])=>tabName(kind,t.tab)+' '+l.length).join(', ')+')':'')+'. ',INTRO[kind](list),' ',h('button',{class:'link',onclick:()=>filterBy({show:kind})},'Filter them on the search page'),'.'),lacking(),
    groups.map(([t,l])=>[h('h3',{class:'plothead'},tabName(kind,t.tab)+' ('+l.length+')',' ',h('button',{class:'link small',onclick:()=>showGroup(kind,t.tab)},'in the sidebar')),uniTable(kind,l)]));
}
/* how the pages were made, and how sure each part is (the user wants every conclusion with its reason) */
function basis(){
  const li=(...x)=>h('li',null,x);
  return h('ul',{class:'small'},
    li('Everything here is from the game’s own tables and dialogue files (their names begin with Rogue). They do not hold what is random or decided during a run: chances, costs in Cosmic Fragments that a Domain sets, or how often something can still be used. Such a number is shown as ',unknownNumber('',IN_RUN),'.'),
    li(h('b',null,'Which mode an entry belongs to. '),'Divergent Universe: the season its table row names; for Blessings, the seasons whose pools list them; for Occurrences, the season in whose folder most dialogues with IDs like theirs are. Simulated Universe: Curios and Occurrences by the range of their IDs; what range is which mode’s follows from the game’s index, which names the modes of each entry. Certain for what is in the index, concluded for what is not.'),
    li(h('b',null,'Blessings of Simulated Universe '),'have no mode in the data. They are shown in the modes that have their Path. That Swarm Disaster has none of Erudition is concluded from that.'),
    li(h('b',null,'Choices in dialogues. '),'Most name what follows them. For some, mostly those with odds, the files hold the possible outcomes but not which choice leads to which. The page then says so and lists the outcomes.'),
    li(h('b',null,'Tables with scrambled column names '),'(Masks, Miracles, Domains, Beacons): what each column is was told from its contents. If an update changes these tables in a way the site does not know, it leaves them out instead of guessing.'));
}
function uniHome(){
  if(!hasUniverse())return h('div',null,h('h2',null,TITLE),h('div',{class:'note'},'The data folder has no tables of these modes (RogueBuff, RogueTournBuff, RogueNPC, …).'));
  const mode=uniMode();
  if(KINDS.includes(S.uniView))return kindHome(S.uniView);
  const M=mode===ALL_MODES?null:modeOf(mode),kinds=KINDS.map(k=>[k,entriesOf(k)]).filter(x=>x[1].length),go=k=>()=>openUni(null,false,k);
  const card=([k,l])=>{const same=twice(l),tabs=tabsOf(k).map(t=>t.tab).filter(t=>l.some(e=>e.un.tab===t));return h('section',{class:'card'},h('h3',null,h('button',{class:'link',onclick:go(k)},KIND[k].title)),h('div',{class:'mute small'},plural(l.length,'entry','entries')),
    h('div',null,l.slice(0,6).map(e=>h('button',{class:'item',onclick:()=>openUni(e)},imgEl(e.icon,'','thumb'),e.label,same(e)?h('span',{class:'mute small'},' '+e.id):null,modeTag(e)))),
    sideSwitch(()=>tabs.every(t=>!!S.uniOpen[k+'-'+t]),open=>open?showGroups(k,tabs):hideGroups(k,tabs)))};
  return h('div',null,h('h2',null,TITLE),modePicker(),
    h('p',{class:'mute'},(M?withSeason(M):longName(mode))+'. Pick a category or an entry, or search for one: Enter shows every match on the ',h('button',{class:'link',onclick:uniSearch},'search page'),', also in descriptions and dialogues.'),
    h('nav',{class:'chips cwcats','aria-label':'Categories'},kinds.map(([k,l])=>h('button',{title:'All of '+longName(mode)+', in a table',onclick:go(k)},KIND[k].title,h('span',{class:'mute'},' '+l.length)))),
    M&&M.intro?folded('uniintro|'+mode,'What the game says about '+M.long,()=>gameText(M.intro,[],[])):null,
    lacking(),folded('unibasis','How this is read, and how sure it is',basis),
    h('div',{class:'cards'},kinds.map(card)));
}

/* ----- a dialogue ----- */
/* What is said, the choices, and under each what follows it. Choices that all lead to the same are listed together, and it goes on below them. What a
   choice leads back to is not repeated */
function storyView(story,key,refs){
  if(story.missing)return h('div',{class:'note'},'Its dialogue is not in the data folder ('+story.missing+'.json).');
  /* the narrator, who says nearly everything, goes without a name: it is the mode's */
  const narrator=new Set(uniModes().flatMap(m=>[m.name,m.long])),speaker=x=>{const n=x&&plain(x);return n&&!narrator.has(n)&&![...narrator].some(w=>w.startsWith(n))?n:null};
  const say=l=>l.map(([t,who])=>t.missing?h('p',{class:'missing'},'A line that is not in the data (sentence '+t.missing+')'):h('div',{class:'say'},speaker(who)?h('b',null,speaker(who)+': '):null,uniText(t,{values:{},refs})));
  const {steps}=story,first=i=>{const t=(steps[i].say[0]||[])[0];const s=t&&!t.missing?plain(t):'';return s.length>70?s.slice(0,70)+'…':s};
  const head=o=>[o.special?h('span',{class:'badge',title:'The game marks this choice with the sign of '+(o.special.name?'a Path':'someone')+' (RogueEventSpecialOption); when it is offered is not in the data'},imgEl(o.special.icon,'','inlineicon'),o.special.name?plain(o.special.name):'special'):null,
    o.missing?h('span',{class:'missing'},'A choice that is not in the data ('+o.missing+')'):h('span',{class:'title'},o.title?inline(uniText(o.title,{values:o.v||{},refs})):'(a choice without a text)'),
    o.once?h('span',{class:'mute small'},' (once)'):null,o.desc?h('div',{class:'small'},uniText(o.desc,{values:o.v||{},refs})):null];
  const NOT_SAID='What follows is not in the files.',open=o=>(o.to===undefined||o.to==='?')&&o.fail===undefined;
  /* seen: the steps above; place: the key of what is open */
  const step=(i,seen,place)=>{
    if(i==='end')return h('p',{class:'mute small'},'The dialogue ends.');
    if(i==='?')return h('p',{class:'mute small'},NOT_SAID);
    if(seen.includes(i))return h('p',{class:'mute small'},'Back to “'+first(i)+'”.');
    const s=steps[i],now=[...seen,i],out=[say(s.say)];
    if(s.ask){
      const same=s.ask.length>1&&s.ask.every(o=>typeof o.to==='number'&&o.to===s.ask[0].to&&o.fail===undefined);
      if(same)out.push(h('div',{class:'choices'},s.ask.map(o=>h('div',{class:'choice'},head(o)))),h('p',{class:'mute small'},'Whichever is chosen:'),step(s.ask[0].to,now,place+'.'));
      else out.push(h('div',{class:'choices'},s.ask.map((o,n)=>{
        const at=place+'.'+n;
        if(open(o))return h('div',{class:'choice'},head(o),h('div',{class:'mute small'},NOT_SAID));
        if(o.to==='end'&&o.fail===undefined)return h('div',{class:'choice'},head(o),h('div',{class:'mute small'},'The dialogue ends.'));
        return folded(at,h('span',{class:'choice'},head(o)),()=>h('div',{class:'inset'},o.fail===undefined?step(o.to,now,at):[h('div',{class:'cap'},'If it succeeds'),step(o.to??'end',now,at+'s'),h('div',{class:'cap'},'If it fails'),step(o.fail,now,at+'f')]));
      })));
    }
    if(s.to!==undefined&&!s.ask)out.push(s.to==='end'?null:step(s.to,now,place+'>'));
    return out;
  };
  const list=(l,name)=>l.map((i,n)=>h('div',{class:'inset'},step(i,[],key+name+n)));
  return h('div',{class:'story'},story.start.length?story.start.map(i=>step(i,[],key)):h('p',{class:'mute'},'The file has no beginning that the site can read.'),
    story.free?folded(key+'free',plural(story.free.length,'outcome','outcomes')+' without a choice that leads there',()=>h('div',null,h('p',{class:'small mute'},'The files have these outcomes, but do not say after which choice they come, or how likely each is.'),list(story.free,'free'))):null,
    story.loose?folded(key+'loose',plural(story.loose.length,'part','parts')+' that nothing in the file leads to',()=>h('div',null,list(story.loose,'loose'))):null,
    story.unknown?h('p',{class:'small mute'},'The file also has tasks that the site does not know and does not show: '+story.unknown.join(', ')+'.'):null);
}
/* a description's box as part of a line */
const inline=box=>{const s=h('span',null);s.append(...box.childNodes);return s};
const partTitle=(p,e)=>{const n=p.name&&plain(p.name),sub=p.sub&&plain(p.sub);return [n&&n!==e.label?n:null,sub].filter(Boolean).join(' · ')};
function storyParts(e,d){
  const parts=d.parts||[],own=parts.filter(p=>!p.extra),extra=parts.filter(p=>p.extra),many=parts.length>1||e.un.kind!=='occurrence';
  const files=p=>h('div',{class:'small mute'},[p.npc?'Occurrence '+p.npc+(p.progress!==undefined?', dialogue '+p.progress:''):null,p.story.file?p.story.file+'.json':null].filter(Boolean).join(' · '));
  const one=(p,i)=>{
    const title=p.node?'Story “'+(p.name?plain(p.name):plain(p.node))+'” (node “'+plain(p.node)+'”)':many?partTitle(p,e)||(e.un.kind==='occurrence'?'Dialogue '+(p.progress??(i+1)):'Story'):null,key='story|'+e.key+'|'+i;
    /* several dialogues, or a story beside other things: each folds away; the first dialogue of an occurrence is open */
    const body=()=>h('div',{class:'inset'},files(p),storyView(p.story,key,d.refs));
    return many?folded(key,title,body):h('section',null,files(p),storyView(p.story,key,d.refs));
  };
  if(!parts.length)return null;
  return [h('h3',null,e.un.kind==='occurrence'?own.length>1?'Dialogues ('+own.length+')':'Dialogue':parts.length>1?'Stories':'Story'),own.map(one),
    extra.length?[h('p',{class:'small mute'},'Dialogues of the same occurrence that the game’s index does not name:'),extra.map((p,i)=>one(p,own.length+i))]:null];
}

/* ----- an entry's page ----- */
const facts=list=>{const l=list.filter(x=>x[1]!==undefined&&x[1]!==null);return l.length?h('dl',{class:'facts'},l.map(([k,v])=>[h('dt',null,k),h('dd',null,v)])):null};
/* the same name in the same category in another mode, whose effect can be another; not for the Miracles and nodes, many of which share a name */
const SAME=['blessing','equation','curio','weighted','occurrence'];
const namesakes=e=>SAME.includes(e.un.kind)?uniEnts().filter(x=>x!==e&&x.un.kind===e.un.kind&&x.label===e.label&&x.un.modes.join()!==e.un.modes.join()):[];
/* the entries that belong to this one, with what each does; a long list folds away */
const LONG=12;
function listed(e,label,list){
  const l=list.map(v=>uniById(v.k,v.id)).filter(Boolean),title=label+' ('+list.length+')';if(!l.length)return null;
  return l.length>LONG?folded('unilist|'+e.key+'|'+label,title,()=>h('div',{class:'inset'},uniTable(l[0].un.kind,l))):[h('h3',null,title),uniTable(l[0].un.kind,l)];
}
function nodesTable(nodes,refs){
  const has=k=>nodes.some(n=>n[k]!==undefined&&!(Array.isArray(n[k])&&!n[k].length)),byId=new Map(nodes.map(n=>[n.id,n])),name=n=>n.name?plain(n.name):'Node '+n.id;
  /* what comes before a node: named by it, or by the one before it (NextTalentIDList) */
  const before=n=>n.after!==undefined?[n.after]:nodes.filter(x=>(x.next||[]).includes(n.id)).map(x=>x.id),chain=has('after')||has('next');
  return h('table',{class:'unitable'},h('thead',null,h('tr',null,[has('level')?'Level':null,has('points')?'Points':null,'Name','Effect',has('cost')?'Cost':null,chain?'After':null,'ID'].filter(Boolean).map(x=>h('th',null,x)))),
    h('tbody',null,nodes.map(n=>h('tr',null,has('level')?h('td',null,String(n.level??'–')):null,has('points')?h('td',null,String(n.points??0)):null,h('td',null,imgEl(n.icon,'','thumb'),name(n),n.tag&&plain(n.tag)&&plain(n.tag)!==name(n)?h('div',{class:'mute small'},plain(n.tag)):null,n.important?h('div',{class:'mute small'},'marked as important'):null),
      h('td',{class:'small'},n.text?uniText(n.text,{levels:[n.params||[]],refs}):null),has('cost')?h('td',null,value(n.cost||[])):null,chain?h('td',{class:'small'},n.afterOf?[value(n.afterOf),' ']:null,before(n).map((id,i)=>[i?', ':'',byId.has(id)?name(byId.get(id))+' ':'',h('span',{class:'mute'},String(id))])):null,h('td',{class:'mono nw'},String(n.id))))));
}
const grid=(t,refs)=>h('table',null,h('thead',null,h('tr',null,t.head.map(x=>h('th',null,x)))),h('tbody',null,t.rows.map(r=>h('tr',null,r.map(v=>h('td',{class:v&&v.text?'small':null},v&&v.text?uniText(v.text,{levels:[v.params||[]],refs}):value(v)))))));
function overview(e,d){
  const texts=(d.texts||[]).filter(t=>t.levels.some(l=>l.text)),long=texts.filter(t=>!t.short),short=texts.filter(t=>t.short);
  /* on its own page each level stands for itself, but for those that say the same */
  const block=t=>{
    const l=[];for(const x of t.levels.filter(x=>x.text)){const box=uniText(x.text,{levels:[x.params||[]],terms:x.terms,refs:d.refs}),last=l[l.length-1];if(last&&last.box.textContent===box.textContent)last.names.push(x.name);else l.push({box,names:[x.name]})}
    return l.map(x=>h('div',{class:l.length>1?'unilevel':null},x.names[0]&&(l.length>1||x.names.length>1)?h('div',{class:'small mute'},x.names.join(', ')):null,x.box))};
  const titled=l=>l.map((t,i)=>[i&&l[i-1].cap===t.cap?null:h('div',{class:'cap'},t.cap),block(t)]);
  const same=namesakes(e),pic=imgEl(d.picture,e.label,'unipic');
  return h('div',null,pic,titled(long),short.length?folded('unishort|'+e.key,'Short description',()=>h('div',null,short.map(block))):null,
    facts([['Mode',e.un.modes.length?e.un.modes.map(longName).join(', '):'The data does not say which'],...(d.needs?[['Blessings it needs',value(d.needs)]]:[]),...(d.facts||[]).map(([k,v])=>[k,value(v)]),['ID',h('span',{class:'mono'},String(e.id))],
      same.length?['Same name in other modes',same.map((x,i)=>[i?', ':'',link(x,modesText(x)),same.some(y=>y!==x&&modesText(y)===modesText(x))?h('span',{class:'mute small'},' '+x.id):null])]:[undefined]]),
    d.grid?grid(d.grid,d.refs):null,(d.links||[]).map(([k,l])=>listed(e,k,l)),d.table?[h('h3',null,d.table.head[1]),grid(d.table,d.refs)]:null,
    d.versions?[h('h3',null,'Its versions ('+d.versions.length+')'),h('p',{class:'small mute'},'The game’s index has one entry for all of these.'),h('table',{class:'unitable'},h('thead',null,h('tr',null,['Name','Effect','ID'].map(x=>h('th',null,x)))),
      h('tbody',null,d.versions.map(v=>h('tr',null,h('td',null,imgEl(v.icon,'','thumb'),plain(v.name)),h('td',{class:'small'},v.texts.filter(t=>!t.short).map(t=>levelsText(t,d.refs))),h('td',{class:'mono nw'},String(v.id))))))]:null,
    d.nodes&&d.nodes.length?[h('h3',null,'Nodes ('+d.nodes.length+')'),nodesTable(d.nodes,d.refs)]:null,
    d.lore?[h('h3',null,'Story'),uniText(d.lore,{refs:d.refs})]:null,storyParts(e,d),
    folded('uniraw|'+e.key,'Raw data',()=>tableData(rawOf(e))));
}
function uniPage(){
  if(!hasUniverse())return uniHome();
  uniEnts();if(!S.sel)return uniHome();
  const e=S.sel,d=pageOf(e),K=KIND[e.un.kind],head=h('div',{class:'head'}),pic=imgEl(e.icon,e.label,'portrait');if(pic)head.append(pic);
  const tab=tabName(e.un.kind,e.un.tab),mode=e.un.modes.length>1&&e.un.modes.length===uniModes().filter(m=>m.season).length&&e.un.modes.every(k=>modeOf(k).season)?'every season':modesText(e);
  head.append(h('div',null,h('h2',null,e.label),h('div',{class:'mute small'},[K.one,/^All /.test(tab)||tab===K.one?null:tab,mode].filter(Boolean).join(' · '))));
  const tabs=e.un.abilities?h('div',{class:'tabs',role:'tablist'},TABS.map(([t,l])=>{const on=S.tab==='abilities'?t==='abilities':t==='overview';return h('button',{class:on?'on':'',role:'tab','aria-selected':String(on),onclick:()=>{S.tab=t;render()}},l)})):null;
  const abilities=()=>h('div',null,h('p',{class:'small mute'},'#ADF_1, #ADF_2, … are the parameters of the stage buff that starts the ability, so they show as numbers; 0.4/0.6 are those of its levels.'),abilitiesTab(e));
  return h('div',{class:'unipage'},head,tabs,e.un.abilities&&S.tab==='abilities'?abilities():overview(e,d));
}

/* ----- search page (#/universe/search): names, IDs and texts, with filters: the mode, the category, and in one category its groups and rarity ----- */
const NO_UNI_FILTER={show:'all',groups:[],rarity:[]};
const uniFiltering=f=>f.show!=='all'||f.groups.length+f.rarity.length>0;
const uniFilterParams=x=>{const f=x||NO_UNI_FILTER;return [f.show!=='all'?'show='+KIND[f.show].path:null,f.groups.length?'group='+f.groups.join(','):null,f.rarity.length?'rarity='+f.rarity.join(','):null].filter(Boolean)};
function readUniFilter(q){
  const show=KINDS.find(k=>KIND[k].path===q.show),words=s=>show?[...new Set(String(s||'').split(',').filter(x=>/^\w+$/.test(x)))]:[];
  return {show:show||'all',groups:words(q.group),rarity:words(q.rarity).filter(x=>/^\d$/.test(x))};
}
/* Enter in the search box, and the sidebar's link: the filters stay only while the page does */
function uniSearch(){
  if(S.mode!=='unisearch')S.uniFilter={...NO_UNI_FILTER};
  Object.assign(S,{mode:'unisearch',query:$('search').value.trim(),notFound:null});render();
}
function filterBy(f){Object.assign(S,{mode:'unisearch',query:'',notFound:null,uniFilter:{...NO_UNI_FILTER,...f}});$('search').value='';render();afterRender(()=>{$('main').scrollTop=0})}
function filterBox(f){
  const set=patch=>{S.uniFilter={...f,...patch};render()},toggle=(l,x)=>l.includes(x)?l.filter(y=>y!==x):[...l,x].sort();
  const btn=(kids,on,onclick,title)=>h('button',{class:on?'on':'','aria-pressed':String(on),onclick,title},kids),line=(label,kids)=>h('div',{class:'fline'},h('span',{class:'cap'},label),h('div',{class:'chips',role:'group','aria-label':label},kids));
  const kinds=KINDS.filter(k=>k===f.show||uniEnts().some(e=>e.un.kind===k&&inMode(e))),list=f.show==='all'?[]:entriesOf(f.show),count=g=>h('span',{class:'mute'},' '+list.filter(g).length);
  const groups=f.show==='all'?[]:tabsOf(f.show).filter(t=>f.groups.includes(t.tab)||list.some(e=>e.un.tab===t.tab)),rarity=[...new Set(list.map(e=>e.un.stars).filter(Boolean))].sort((a,b)=>b-a);
  return h('div',{class:'filters'},line('Mode',[...uniModes().map(m=>btn(m.name,uniMode()===m.key,()=>chooseMode(m.key),m.long)),btn('All',uniMode()===ALL_MODES,()=>chooseMode(ALL_MODES),'All modes together')]),
    line('Show',[btn('All',f.show==='all',()=>set({...NO_UNI_FILTER})),...kinds.map(k=>btn(KIND[k].title,f.show===k,()=>set({...NO_UNI_FILTER,show:k})))]),
    groups.length>1?line('Group',groups.map(t=>btn([tabName(f.show,t.tab),count(e=>e.un.tab===t.tab)],f.groups.includes(t.tab),()=>set({groups:toggle(f.groups,t.tab)}),'Several chosen: any of them'))):null,
    /* where the groups are the rarities, they are filter enough */
    rarity.length>1&&!groups.some(t=>/^(stars|rarity)\d/.test(t.tab))?line(f.show==='boon'?'Level':'Rarity',rarity.map(n=>btn([f.show==='boon'?String(n):n+'★',count(e=>e.un.stars===n)],f.rarity.includes(String(n)),()=>set({rarity:toggle(f.rarity,String(n))})))):null,
    uniFiltering(f)?h('button',{class:'link small',title:'The mode stays',onclick:()=>set({...NO_UNI_FILTER})},'Clear filters'):null);
}
/* where a text has the words that were looked for, with a few before and after them */
const around=(t,low)=>{const i=t.toLowerCase().indexOf(low),a=Math.max(0,i-30),b=Math.min(t.length,i+low.length+40);return (a?'…':'')+t.slice(a,b)+(b<t.length?'…':'')};
const FIRST=100;
function uniSearchPage(){
  if(!hasUniverse())return uniHome();
  const q=(S.query||'').trim(),low=q.toLowerCase(),f={...NO_UNI_FILTER,...S.uniFilter},mode=uniMode(),head=h('h2',null,'Search '+(mode===ALL_MODES?TITLE:longName(mode)),q?[': ',h('span',{class:'mono'},q)]:null),box=filterBox(f);
  if(!q&&!uniFiltering(f))return h('div',{class:'searchpage'},head,box,h('p',{class:'mute'},'Type in the search box and press Enter, or choose a filter. Names, IDs, descriptions, stories and dialogues are searched, in the chosen mode.'));
  const words=q?need('uniwords'):null,hits=words&&new Set(words.words.flatMap((t,i)=>t.toLowerCase().includes(low)?[i]:[]));
  const keep=e=>inMode(e)&&(f.show==='all'||e.un.kind===f.show)&&(!f.groups.length||f.groups.includes(e.un.tab))&&(!f.rarity.length||f.rarity.includes(String(e.un.stars)));
  const why=e=>{
    if(!q)return {why:'',rank:0};
    const name=e.label.toLowerCase(),id=String(e.id);
    if(id===q)return {why:'ID',exact:true,rank:0};
    if(name.includes(low))return {why:'name',rank:name===low?1:name.startsWith(low)?2:3};
    if(id.includes(low))return {why:'ID',rank:4};
    const n=words.of[e.un.n].find(x=>hits.has(x));return n===undefined?null:{why:'“'+around(words.words[n],low)+'”',rank:5};
  };
  const found=uniEnts().filter(keep).map(e=>({e,...why(e)})).filter(x=>x.rank!==undefined),by=KINDS.map(k=>[k,found.filter(x=>x.e.un.kind===k).sort((a,b)=>a.rank-b.rank||a.e.un.n-b.e.un.n)]).filter(x=>x[1].length);
  const shown=by.map(([k,l])=>[k,l,S.searchAll['uni-'+k]||l.length<=FIRST?l:l.slice(0,FIRST)]);
  mapAll(shown.flatMap(x=>x[2]),x=>pageOf(x.e));
  return h('div',{class:'searchpage'},head,box,h('p',{class:'mute small'},longName(mode)+': '+(by.length?by.map(([k,l])=>plural(l.length,KIND[k].one,KIND[k].title)).join(' · ')+(/^\d+$/.test(q)?'. Rows with a shaded background have exactly this ID.':'.'):'no matches.')),
    shown.map(([k,l,part])=>h('section',{class:'results'},h('h3',null,KIND[k].title+' ('+l.length+')'),uniTable(k,part,!!q),part.length<l.length?h('p',{class:'small'},h('button',{class:'link',onclick:()=>{S.searchAll['uni-'+k]=true;render()}},'Show all '+l.length.toLocaleString('en-US'))):null)));
}

export {TITLE, isUniMode, openUni, openUniAbility, chooseMode, renderUniList, uniPage, uniSearchPage, uniSearch, tabName, longName, entryLink, NO_UNI_FILTER, uniFilterParams, readUniFilter};
