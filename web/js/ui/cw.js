/* The Currency Wars section (#/cw): a season picker and the Equipment Index's tabs in the sidebar, a landing page,
   equipment pages (Overview, Abilities, Recipes) and its own search page (#/cw/search?q=). Model: core/cw.js. */
import {S} from '../core/state.js';
import {rows, text, richText} from '../core/text.js';
import {val, stem} from '../core/decode.js';
import {isLoaded, need, load, Pending} from '../core/remote.js';
import {CW_TABS, TAB_NAME, TAB_NOTE, typeName, cwEnts, cwById, cwSeasons, cwSeason, inSeason, seasonOf, madeBy, usedIn} from '../core/cw.js';
import {h, $, fmt, list} from './dom.js';
import {imgEl} from './images.js';
import {tableData} from './format.js';
import {gameText, termsOf} from './text.js';
import {abilitiesTab} from './ability.js';
import {render} from './app.js';
import {afterRender} from './router.js';

const CW_TAB_KEYS=['overview','abilities','recipes'];
const isCwMode=()=>S.mode==='cw'||S.mode==='cwsearch';
/* Advanced and Privileged Equipment in recipe order (the last four digits name the two Basic Equipment), the rest by ID */
const cwOrder=(a,b)=>{const k=e=>e.cw.tab==='advanced'||e.cw.tab==='privileged'?e.id%10000:0;return k(a)-k(b)||a.id-b.id};

/* opens an entry (null: the section's landing page). keep: the other version of the same equipment (Advanced /
   Privileged), which stays on the same tab, definition and scroll position */
function openCw(e,keep){
  Object.assign(S,{mode:'cw',sel:e||null,notFound:null,wantDef:null,skillLevel:null,stageCtx:null,wantStage:null});
  if(!keep)S.def=null;
  if(!CW_TAB_KEYS.includes(S.tab))S.tab='overview';
  if(e&&!inSeason(e,cwSeason()))S.cwSeason=e.cw.seasons[e.cw.seasons.length-1];
  render();
  if(!keep)afterRender(()=>{$('main').scrollTop=0});
}
function chooseSeason(n){
  S.cwSeason=n;
  /* an entry the new season does not have gives way to the season's landing page */
  if(S.mode==='cw'&&S.sel&&!inSeason(S.sel,n)){S.sel=null;S.def=null}
  render();
}

/* ----- sidebar ----- */
/* a tab is open while searching, when opened by hand, or (until closed by hand) when it holds the entry on screen */
const tabOpen=(tab,q)=>!!q||(S.cwOpen[tab]??(S.mode==='cw'&&!!S.sel&&!!S.sel.cw&&S.sel.cw.tab===tab));
function renderCwList(){
  const q=$('search').value.trim().toLowerCase(),box=$('list'),side=box.parentElement,top=side.scrollTop;
  /* names and IDs are searched at once; ability and internal names once the search list has arrived */
  const extra=isLoaded('search')?need('search'):null;
  if(q&&!extra)load('search').then(()=>{if(isCwMode())renderCwList()},()=>{});
  box.replaceChildren();
  if(!cwEnts().length){box.append(h('p',{class:'mute small'},'The data folder has no Currency Wars equipment tables (GridFightEquipment, GridFightItems, …).'));return}
  const seasons=cwSeasons(),season=cwSeason();
  if(seasons.length>1)box.append(h('div',{class:'row versions cwseason',role:'group','aria-label':'Season'},h('span',{class:'small mute'},'Season'),
    seasons.map(n=>{const on=n===season;return h('button',{class:on?'on':'','aria-pressed':String(on),title:'Season '+n+' (GridFightSeasonItem)',onclick:()=>{if(!on)chooseSeason(n)}},String(n))})));
  const matches=e=>!q||(e.label+' '+(e.sub||'')+' '+e.id+' '+(extra?extra[e.no]:e.search||'')).toLowerCase().includes(q);
  const all=cwEnts().filter(e=>inSeason(e,season)&&matches(e));
  box.append(h('button',{class:'item cwtop'+(S.mode==='cw'&&!S.sel?' on':''),title:'All equipment of Season '+season,onclick:()=>openCw(null)},'Equipment',h('span',{class:'mute small'},' ('+all.length+')')));
  for(const [tab,name] of CW_TABS){
    const items=all.filter(e=>e.cw.tab===tab).sort(cwOrder);if(!items.length)continue;
    let was=tabOpen(tab,q);
    const sec=h('details',{class:'grp cwgrp',id:'cwgrp-'+tab,open:was},h('summary',{class:'cap'},name+' ('+items.length+')'));
    /* only a change counts: a section made open also fires "toggle" */
    sec.addEventListener('toggle',()=>{if(!q&&sec.open!==was){was=sec.open;S.cwOpen[tab]=sec.open}});
    for(const e of items)sec.append(h('button',{class:'item'+(S.mode==='cw'&&e===S.sel?' on':''),title:'ID '+e.id,onclick:()=>openCw(e)},imgEl(e.icon,'','thumb'),e.label,e.sub?h('span',{class:'mute small'},' '+e.sub):null));
    box.append(sec);
  }
  if(q&&!all.length)box.append(h('p',{class:'mute small'},extra?'No matches for “'+$('search').value.trim()+'” in Season '+season+'.':'Searching…'));
  side.scrollTop=top;
}

/* ----- landing page ----- */
function cwHome(){
  if(!cwEnts().length)return h('div',null,h('h2',null,'Currency Wars'),h('div',{class:'note'},'The data folder has no Currency Wars equipment tables (GridFightEquipment, GridFightItems, GridFightSeasonItem, …).'));
  const season=cwSeason(),all=cwEnts().filter(e=>inSeason(e,season)),indexed=all.filter(e=>e.cw.tab!=='unindexed').length;
  const show=tab=>{S.cwOpen=Object.fromEntries(CW_TABS.map(([t])=>[t,t===tab]));renderCwList();const g=document.getElementById('cwgrp-'+tab);if(g)g.scrollIntoView({block:'start'})};
  const card=([tab,name])=>{
    const items=all.filter(e=>e.cw.tab===tab).sort(cwOrder);if(!items.length)return null;
    return h('section',{class:'card'},h('h3',null,name),h('div',{class:'mute small'},items.length+(items.length===1?' entry':' entries')),
      h('div',null,items.slice(0,6).map(e=>h('button',{class:'item',onclick:()=>openCw(e)},imgEl(e.icon,'','thumb'),e.label))),
      h('button',{class:'link small',onclick:()=>show(tab)},'Show all in the sidebar'));
  };
  return h('div',null,h('h2',null,'Currency Wars'),
    h('p',{class:'mute'},'Equipment of Season '+season+'. Pick an entry in the sidebar or search for one (Enter shows every match, in every season). The season is chosen at the top of the sidebar.'),
    h('div',{class:'cards'},CW_TABS.map(card)),
    h('p',{class:'small mute'},'The first six groups are the tabs of the game’s Equipment Index ('+indexed+' entries in Season '+season+'). Unindexed Equipment: this season’s equipment and consumables the index leaves out (the consumables on GridFight_EquipAtlas_BanList, and types the index does not show, such as Plot Armor, which has its own handbook). Season 1 cannot be checked in game any more: its Destiny Components are placed in Other Equipment, which is assumed.'));
}

/* ----- equipment pages ----- */
/* <textswitch …>…</textswitch> marks text the game highlights once a condition holds (a Bond's level); it is shown as it
   is. <variable name=X …> is a value from the run, shown as [X]. A placeholder without a format (#1 in Awesome Shades'
   "#1/#2/#3[i]") is filled too: the game shows 180/240/300 there (user, 2026-12-06). Only here: elsewhere game text
   also uses #1 as plain text ("Genius Society member #1"). */
const cwText=s=>String(s).replace(/<textswitch\b[^>]*>|<\/textswitch>/gi,'').replace(/<variable name=([\w.]+)[^>]*>/gi,'[$1]')
  .replace(/(<[^>]*>)|#(\d+)(?![\d[])/g,(m,tag,n)=>tag||'#'+n+'[i]');
function description(hash,params){
  const t=richText(hash);
  return t!==undefined?gameText(cwText(t),params,[]):h('div',{class:'mono mute'},'hash '+val(hash)+(S.textmap?' (not in TextMap)':''));
}
const itemRow=en=>rows('cwItem').find(x=>x.ID===en.id);
/* an integer from GridFightConstCommon */
const constInt=name=>{const r=rows('cwConst').find(x=>x.ConstValueName===name);return r&&r.Value?r.Value.IntValue:undefined};
/* a stat's name: Currency Wars' own (GridFightRolePropertyConfig), else the game's (AvatarPropertyConfig: Break Effect) */
const statRow=type=>rows('cwProperty').find(x=>x.PropertyType===type)||rows('avatarProperty').find(x=>x.PropertyType===type);
/* stats are ratios shown as percentages, except flat amounts: Initial Energy (15 to 60) and the game's *Delta stats */
const flatStat=type=>/Delta$|SP$/.test(type);
function stat(p){
  const v=Number(val(p.Value)),r=statRow(p.PropertyType),name=r&&text(r.PropertyName),term=r&&r.ExtraEffectID?termsOf([r.ExtraEffectID])[0]:null;
  return h('span',null,h('span',term&&term.plain?{class:'tip',title:term.plain}:{},name||p.PropertyType),' ',h('b',null,flatStat(p.PropertyType)?fmt(v):fmt(v*100)+'%'),
    name?h('span',{class:'mute small mono'},' '+p.PropertyType):null);
}
/* an entry in a recipe: a link, or bold for the page's own */
function chip(id,cur){
  const e=cwById(id);
  if(!e)return h('span',{class:'missing',title:'Not in GridFightEquipment or GridFightConsumables'},String(id));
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
    f('Ability',r.AbilityName?h('button',{class:'link mono',title:'Open it on the Abilities tab',onclick:()=>{S.tab='abilities';S.def=null;render()}},r.AbilityName):h('span',{class:'mute'},'none'));
    f('Level config (JsonPath)',r.JsonPath?h('span',null,h('span',{class:'mono'},stem(r.JsonPath)+'.json'),h('span',{class:'mute small'},' (not in the data folder)')):undefined);
  }else{
    f('Rule (ConsumableRule)',r.ConsumableRule?h('span',{class:'mono'},r.ConsumableRule):undefined);
    f('IfStack',flag(r.IfStack));f('IfConsume',flag(r.IfConsume));
  }
  f('Parameters ('+(cons?'ConsumableParamList':'ParamList')+')',params.length?h('span',{class:'mono'},list(params)):undefined);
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
  const plural=(n,a,b)=>n+' '+(n===1?a:b);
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
  const season=seasonOf(en),it=itemRow(en),head=h('div',{class:'head'});
  const pic=it&&(it.IconPath||it.SmallIconPath);if(pic){const i=imgEl(pic,en.label,'portrait');if(i)head.append(i)}
  head.append(h('div',null,h('h2',null,en.label),h('div',{class:'mute small'},['Currency Wars',TAB_NAME[en.cw.tab],en.sub,en.cw.seasons.length?(en.cw.seasons.length>1?'Seasons ':'Season ')+en.cw.seasons.join(', '):null].filter(Boolean).join(' · '))));
  const tabs=h('div',{class:'tabs',role:'tablist'},[['overview','Overview'],['abilities','Abilities'],['recipes','Recipes']].map(([k,l])=>h('button',{class:S.tab===k?'on':'',role:'tab','aria-selected':String(S.tab===k),onclick:()=>{S.tab=k;render()}},l)));
  return h('div',null,head,pairPicker(en),tabs,S.tab==='abilities'?cwAbilities(en):S.tab==='recipes'?recipesTab(en,season):overviewTab(en,season));
}

/* ----- search page: every match in every season, with what matched ----- */
function cwSearchPage(){
  const q=(S.query||'').trim(),low=q.toLowerCase();
  if(!q)return h('div',null,h('h2',null,'Search Currency Wars'),h('p',{class:'mute'},'Type in the search box and press Enter. Equipment names, IDs, types and ability names are searched, in every season.'));
  if(!isLoaded('search'))throw new Pending(['search']);
  const extra=need('search');
  const found=cwEnts().map(e=>{
    const name=e.label.toLowerCase(),inner=(extra[e.no]||'').split(' ').find(t=>t.toLowerCase().includes(low));
    const why=name.includes(low)?'name':String(e.id).includes(low)?'ID':(e.sub||'').toLowerCase().includes(low)?'type':inner?'internal name '+inner:null;
    return why&&{e,why,exact:String(e.id)===q,rank:String(e.id)===q?0:name.startsWith(low)?1:2};
  }).filter(Boolean).sort((a,b)=>a.rank-b.rank||CW_TABS.findIndex(t=>t[0]===a.e.cw.tab)-CW_TABS.findIndex(t=>t[0]===b.e.cw.tab)||cwOrder(a.e,b.e));
  return h('div',{class:'searchpage'},h('h2',null,'Search Currency Wars: ',h('span',{class:'mono'},q)),
    h('p',{class:'mute small'},found.length?found.length+(found.length===1?' entry':' entries')+(/^\d+$/.test(q)?'. Rows with a shaded background have exactly this ID.':'.'):'No matches.'),
    found.length?h('section',{class:'results'},h('table',null,h('thead',null,h('tr',null,['Name','Group','Type','Seasons','ID','Matched'].map(x=>h('th',null,x)))),
      h('tbody',null,found.map(x=>h('tr',{class:x.exact?'idmatch':null},h('td',null,h('button',{class:'link',title:'ID '+x.e.id,onclick:()=>openCw(x.e)},imgEl(x.e.icon,'','thumb'),x.e.label)),
        h('td',null,TAB_NAME[x.e.cw.tab]),h('td',{class:'mute'},x.e.sub||''),h('td',null,x.e.cw.seasons.join(', ')),h('td',{class:'mono'},String(x.e.id)),h('td',{class:'mute small'},x.why)))))):null);
}

export {CW_TAB_KEYS, isCwMode, openCw, chooseSeason, renderCwList, cwHome, cwPage, cwSearchPage};
