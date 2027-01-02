/* The search page (#/search?q=…), opened with Enter in the search box. Where the sidebar shows a short list, this
   shows every match with its IDs: entries (and what matched), skills and status effects by ID or name, and ability definitions by name.
   Entries the lists hide (e.hidden: FateRin and GridFight skill pools) are left out unless the box is ticked (&hidden=1). */
import {S} from '../core/state.js';
import {h} from './dom.js';
import {isLoaded, need, Pending} from '../core/remote.js';
import {imgEl} from './images.js';
import {openEntity, openTrace} from './text.js';
import {GROUPS} from './sidebar.js';
import {render} from './app.js';
import {isCw} from '../core/cw.js';
import {isUni, uniEnts} from '../core/universe.js';
import {rows, text} from '../core/text.js';
import {characterOrder, pathText} from '../core/entities.js';
import {factionsOf} from '../core/lore.js';
import {stats} from '../core/queries.js';
import {elementName, pathName, ELEMENT} from './format.js';
import {$, stat3} from './dom.js';
import {SLUG} from './router.js';
import {unremovable} from './monster.js';
import {openAbility, shownId} from './cw.js';
import {openUniAbility} from './universe.js';
import {hasItems, itemCats} from '../core/items.js';
import {ITEM_SORT, itemFilter, itemTable} from './items.js';

const FIRST=100,MOST=2000;
const KIND_NAME={ability:'Ability',modifier:'Modifier',template:'Task template',pool:'Skill pool',made:'Modifier made from a template'};
/* ----- filters (user, 2026-12-15: "add advanced search to Viewer …, sorting by base hp/atk/def/spd for characters and light cones"):
   what to show (a group of entries, skills, status effects or ability definitions), and for characters and Light Cones type, rarity, Path, element,
   faction (user, 2026-12-26; type, element and faction: characters only) and the base stat to sort by. With any of the latter, or one of the two chosen, they are listed with their base stats, also without a text.
   The items have a table and filters of their own (ui/items.js): category, type, effect (food), world and bookshelf (readables), rarity, visibility, and what to sort by.
   Battle events have theirs, too: team and subtype (user, 2027-01-02: "add to Advanced search filtering of battle events by team and bysubtype") -----*/
const NO_SEARCH_FILTER={show:'all',category:[],type:[],effect:[],world:[],bookshelf:[],rarity:[],visible:[],path:[],element:[],faction:[],team:[],subtype:[],sort:'',dir:'desc'};
const STAT_KEYS=['hp','atk','def','spd'],STAT_GROUPS={characters:'Characters','light-cones':'Light Cones'};
/* the kinds of characters, in the order of characterOrder (user, 2026-12-15: "filtering by regular event or trial") */
const TYPES=['regular','event','trial'],LISTS=['category','type','effect','world','bookshelf','rarity','visible','path','element','faction','team','subtype'],ONLY_CHARACTERS=['type','element','faction'];
/* what else than a group of entries can be shown alone: found by its name (status effects: user, 2026-12-24) */
const NAMED={skills:'Skills','status-effects':'Status effects',definitions:'Ability definitions'};
/* [key, name, field of BattleEventConfig], named as on their Overview. One that only BattleEventData has has neither */
const EVENTS='battle-events',EVENT_FILTERS=[['team','Team','Team'],['subtype','Subtype','EventSubType']],eventValue=(e,field)=>(e.cfgRow||{})[field];
/* these filters mean nothing to other entries: they go when something else is shown, and clearing them stays there */
const OWN_FILTERS=['items',EVENTS];
const narrowing=f=>LISTS.some(k=>f[k].length);
/* numbers in names as numbers: Battle Event 2 before Battle Event 100 */
const byName=new Intl.Collator(undefined,{numeric:true}).compare;
const searchParams=x=>{const f=x||NO_SEARCH_FILTER;return [f.show!=='all'?'show='+f.show:null,...LISTS.map(k=>f[k].length?k+'='+f[k].join(','):null),f.sort?'sort='+f.sort:null,f.sort&&f.dir==='asc'?'dir=asc':null].filter(Boolean)};
function readSearchFilter(q){
  const words=s=>[...new Set(String(s||'').split(',').filter(x=>/^\w+$/.test(x)))],yesNo=l=>l.filter(x=>['yes','no'].includes(x)).slice(0,1);
  const show=[...Object.values(SLUG),...Object.keys(NAMED)].includes(q.show)&&(q.show!=='items'||hasItems())?q.show:'all',stat=show==='all'||!!STAT_GROUPS[show];
  /* the types, effects and worlds are those of the chosen categories, so without one there is none to choose */
  const category=show==='items'?words(q.category).filter(k=>itemCats().some(c=>c.key===k)):[],ofCategory=s=>category.length?words(s):[];
  if(show==='items')return {...NO_SEARCH_FILTER,show,category,type:ofCategory(q.type),effect:ofCategory(q.effect),world:ofCategory(q.world),bookshelf:yesNo(ofCategory(q.bookshelf)),rarity:words(q.rarity),visible:yesNo(words(q.visible)),sort:ITEM_SORT.some(([k])=>k===q.sort)?q.sort:'',dir:q.dir==='asc'?'asc':'desc'};
  if(show===EVENTS)return {...NO_SEARCH_FILTER,show,team:words(q.team),subtype:words(q.subtype)};
  return !stat?{...NO_SEARCH_FILTER,show}:{...NO_SEARCH_FILTER,show,type:show==='light-cones'?[]:words(q.type).filter(x=>TYPES.includes(x)),rarity:words(q.rarity),path:words(q.path),element:show==='light-cones'?[]:words(q.element),faction:show==='light-cones'?[]:words(q.faction),sort:STAT_KEYS.includes(q.sort)&&!(show==='light-cones'&&q.sort==='spd')?q.sort:'',dir:q.dir==='asc'?'asc':'desc'};
}
/* Enter in the search box, and the sidebar's link. On the search page the filters stay; from elsewhere it starts without them */
function viewerSearch(){
  if(S.mode!=='search')S.searchFilter={...NO_SEARCH_FILTER};
  Object.assign(S,{mode:'search',query:$('search').value.trim(),notFound:null,searchAll:{}});render();
}
/* Characters and Light Cones with their base stats at the highest level, made once */
const stars=r=>(/\d+$/.exec(String(r.Rarity||''))||[''])[0];
function statRows(group){
  const key='searchStats|'+group,had=S.idx.get(key);if(had)return had;
  const cone=group==='Light Cones',by=new Map(),id=cone?'EquipmentID':'AvatarID';
  for(const r of rows(cone?'equipPromo':'avatarPromo')){if(!by.has(r[id]))by.set(r[id],[]);by.get(r[id]).push(r)}
  const list=S.ents.filter(e=>e.group===group).map(e=>{
    const promo=by.get(e.id),level=promo?Math.max(...promo.map(r=>r.MaxLevel)):0,v=promo?stats(promo,level).values:{},r=e.row||{};
    /* by the game's numbers for them, also those that a character gets during the story; event and trial characters have none in the data */
    const factions=(cone?[]:factionsOf(e)).map(x=>({id:String(x.camp),name:x.faction?text(x.faction):'Number '+x.camp}));
    return {e,level,type:cone?undefined:TYPES[characterOrder(e)],rarity:stars(r),path:r.AvatarBaseType,element:r.DamageType,factions,hp:v.HP,atk:v.ATK,def:v.DEF,spd:cone?undefined:v.SPD};
  });
  S.idx.set(key,list);return list;
}
function filterBox(f){
  const set=patch=>{S.searchFilter={...f,...patch};render()};
  const btn=(kids,on,onclick,title)=>h('button',{class:on?'on':'','aria-pressed':String(on),onclick,title},kids);
  const line=(label,kids)=>h('div',{class:'fline'},h('span',{class:'cap'},label),h('div',{class:'chips',role:'group','aria-label':label},kids));
  /* a button for each value that there is, by name */
  const chips=(key,label,all)=>[...new Set(all.filter(Boolean))].sort((a,b)=>String(label(a)).localeCompare(String(label(b)))).map(v=>btn(label(v),f[key].includes(v),()=>set({[key]:f[key].includes(v)?f[key].filter(x=>x!==v):[...f[key],v].sort()})));
  const show=s=>set(!OWN_FILTERS.includes(f.show)&&(s==='all'||STAT_GROUPS[s])?{show:s,...(s==='light-cones'?{type:[],element:[],faction:[],sort:f.sort==='spd'?'':f.sort}:{})}:{...NO_SEARCH_FILTER,show:s});
  const here=GROUPS.filter(g=>g==='Items'?hasItems():S.ents.some(e=>e.group===g)),out=h('div',{class:'filters'},
    line('Show',[['all','All'],...here.map(g=>[SLUG[g],g]),...Object.entries(NAMED)].map(([k,l])=>btn(l,f.show===k,()=>show(k)))));
  if(f.show==='all'||STAT_GROUPS[f.show]){
    const list=(f.show==='all'?Object.values(STAT_GROUPS):[STAT_GROUPS[f.show]]).flatMap(statRows),cones=f.show==='light-cones',every=key=>list.map(x=>x[key]);
    const names=new Map(list.flatMap(x=>x.factions).map(x=>[x.id,x.name])),factions=chips('faction',v=>names.get(v),[...names.keys()]);
    out.append(cones?'':line('Type',TYPES.map(t=>btn(t[0].toUpperCase()+t.slice(1),f.type.includes(t),()=>set({type:f.type.includes(t)?f.type.filter(x=>x!==t):[...f.type,t].sort()})))),line('Rarity',chips('rarity',v=>v+'★',every('rarity')).reverse()),line('Path',chips('path',pathText,every('path'))),cones?'':line('Element',chips('element',v=>ELEMENT[v]||v,every('element'))),factions.length?line('Faction',factions):'',
      line('Sort by base',STAT_KEYS.filter(k=>!(cones&&k==='spd')).map(k=>sortButton(f,k))));
  }
  if(f.show==='items')out.append(...itemFilter(f,{line,btn,set},line('Sort by',ITEM_SORT.map(([k,label,first])=>sortButton(f,k,label,first)))).filter(Boolean));
  if(f.show===EVENTS)out.append(...EVENT_FILTERS.map(([key,label,field])=>{const l=chips(key,v=>v,S.ents.filter(e=>SLUG[e.group]===EVENTS).map(e=>eventValue(e,field)));return l.length?line(label,l):''}));
  /* the items and the battle events stay on screen: "All" is one click away */
  const own=OWN_FILTERS.includes(f.show);
  if(searchParams(f).length>(own?1:0))out.append(h('button',{class:'link small',onclick:()=>set({...NO_SEARCH_FILTER,show:own?f.show:'all'})},'Clear filters'));
  return out;
}
/* highest first (first: 'asc' for lowest first, as names and IDs are); again: the other way round; a third time: not sorted */
function sortButton(f,k,label=k.toUpperCase(),first='desc'){
  const on=f.sort===k,other=first==='desc'?'asc':'desc',say=k==='name'?{asc:'A to Z',desc:'Z to A'}:{asc:'lowest first',desc:'highest first'};
  const next=!on?{sort:k,dir:first}:f.dir===first?{sort:k,dir:other}:{sort:'',dir:'desc'};
  return h('button',{class:on?'on':'','aria-pressed':String(on),title:!on?say[first][0].toUpperCase()+say[first].slice(1):f.dir===first?'Now '+say[first]+'; click for '+say[other]:'Now '+say[other]+'; click to stop sorting',onclick:()=>{S.searchFilter={...f,...next};render()}},label+(on?f.dir==='asc'?' ▲':' ▼':''));
}
const ariaSort=(f,k)=>f.sort===k?f.dir==='asc'?'ascending':'descending':null;
function statTable(group,f,keep){
  const cone=group==='Light Cones',keys=STAT_KEYS.filter(k=>!(cone&&k==='spd')),hit=(k,v)=>!f[k].length||f[k].includes(v);
  const list=statRows(group).filter(x=>hit('type',x.type)&&hit('rarity',x.rarity)&&hit('path',x.path)&&hit('element',x.element)&&(!f.faction.length||x.factions.some(y=>f.faction.includes(y.id)))&&keep(x.e)),sign=f.dir==='asc'?1:-1;
  /* event and trial characters stay below the others, as in the sidebar; no value comes last */
  list.sort((a,b)=>characterOrder(a.e)-characterOrder(b.e)||(f.sort?(a[f.sort]===undefined)-(b[f.sort]===undefined)||sign*((a[f.sort]||0)-(b[f.sort]||0)):0)||a.e.id-b.e.id);
  if(!list.length)return null;
  const levels=[...new Set(list.map(x=>x.level).filter(Boolean))],factions=statRows(group).some(x=>x.factions.length),later=l=>l.length?h('div',{class:'mute small'},'later '+l.map(x=>x.name).join(', then ')):null;
  return h('section',{class:'results stattable'},h('h3',null,group+' ('+list.length+')'),h('div',{class:'small mute'},'Base stats at Lv. '+levels.join(', ')+', without anything added to them.'),
    h('div',{class:'scroll'},h('table',null,h('thead',null,h('tr',null,['Name','Rarity','Path',...(cone?[]:['Element']),...(factions?['Faction']:[])].map(x=>h('th',null,x)),keys.map(k=>h('th',{class:'chips','aria-sort':ariaSort(f,k)},sortButton(f,k))),h('th',null,'ID'))),
      h('tbody',null,list.map(x=>h('tr',null,h('td',null,entry(x.e),x.e.sub?h('span',{class:'mute small'},' '+x.e.sub):null),h('td',null,x.rarity?x.rarity+'★':'–'),h('td',{class:'nw'},pathName(x.path)||'–'),cone?null:h('td',{class:'nw'},elementName(x.element)||'–'),factions?h('td',null,x.factions.length?[x.factions[0].name,later(x.factions.slice(1))]:'–'):null,
        keys.map(k=>h('td',{class:f.sort===k?'formula sorted':'formula'},x[k]===undefined?'–':stat3(x[k]))),h('td',{class:'mono'},String(x.e.id))))))));
}
/* the skills each entry shows, by entry number; made once per skills file */
let skillsBy=null,skillsFrom=null;
function skillsOf(no){
  const x=need('skills');
  if(skillsFrom!==x){skillsBy=new Map();for(const s of x.list)for(const o of s[4]){if(!skillsBy.has(o))skillsBy.set(o,[]);skillsBy.get(o).push(s)}skillsFrom=x}
  return skillsBy.get(no)||[];
}
/* a section with its first rows, and a button for the rest */
function section(key,title,rows,head,row){
  if(!rows.length)return null;
  const all=!!S.searchAll[key],shown=rows.slice(0,all?MOST:FIRST);
  return h('section',{class:'results '+key},h('h3',null,title+' ('+rows.length.toLocaleString('en-US')+')'),
    h('table',null,h('thead',null,h('tr',null,head.map(x=>h('th',null,x)))),h('tbody',null,shown.map(row))),
    rows.length>shown.length?h('p',{class:'small'},all?h('span',{class:'mute'},'The first '+MOST.toLocaleString('en-US')+' are shown; a longer search narrows the list.')
      :h('button',{class:'link',onclick:()=>{S.searchAll[key]=true;render()}},'Show '+(rows.length>MOST?'the first '+MOST.toLocaleString('en-US'):'all '+rows.length.toLocaleString('en-US')))):null);
}
/* an ability definition opens on its file's page; a pool opens as the pool; a modifier made from a template opens the template */
function openDefinition(d){
  if(d.kind==='made'){const t=(S.defs.get(d.from[0])||[])[0];if(t)openDefinition(t);return}
  if(d.kind==='pool'){const en=S.ents.find(x=>x.group==='Skill pools'&&x.id===d.name);if(en)return openEntity(en)}
  const file=S.ents.find(x=>x.group==='Ability files'&&x.file===d.file);if(!file)return;
  Object.assign(S,{mode:'viewer',sel:file,tab:'abilities',def:d,wantDef:null,skillLevel:null,stageCtx:null,wantStage:null,notFound:null});render();
}
/* an entry's Abilities tab at a definition. version: the one of its versions or variants that lists it, where its page starts with another */
function openAt(e,def,version){
  if(isCw(e))return openAbility(e,def,version||(e.cw.versions||[])[0]);
  if(isUni(e))return openUniAbility(e,def);
  const at={Characters:S.nova,Monsters:S.variant}[e.group];if(at){if(version===undefined)delete at[e.key];else at[e.key]=version}
  Object.assign(S,{mode:'viewer',sel:e,tab:'abilities',def,wantDef:null,skillLevel:null,stageCtx:null,wantStage:null,notFound:null});render();
}
const fileName=f=>f.split('/').pop().replace(/\.json$/i,'');
const entry=e=>h('button',{class:'link',title:e.group+' '+e.id,onclick:()=>openEntity(e)},imgEl(e.icon,'','thumb'),e.label);

function searchPage(){
  /* a visit's place can name the items when the data no longer has any */
  const q=(S.query||'').trim(),low=q.toLowerCase(),was=S.searchFilter||NO_SEARCH_FILTER,f=was.show==='items'&&!hasItems()?NO_SEARCH_FILTER:was;
  if(f.show==='items'){
    const missing=['items','itemtexts'].filter(k=>!isLoaded(k));if(missing.length)throw new Pending(missing);
    const head=k=>{const [,label,first]=ITEM_SORT.find(x=>x[0]===k);return h('th',{class:'chips','aria-sort':ariaSort(f,k)},sortButton(f,k,label,first))};
    return h('div',{class:'searchpage'},h('h2',null,'Items',q?[': ',h('span',{class:'mono'},q)]:null),filterBox(f),h('p',{class:'mute'},'Type in the search box and press Enter to find items by name, ID, type or description.'),itemTable(f,q,head));
  }
  const title=h('h2',null,'Search',q?[': ',h('span',{class:'mono'},q)]:null),box=filterBox(f);
  const hint=h('p',{class:'mute'},'Type in the search box and press Enter'+(NAMED[f.show]?'.':', or choose a filter.')+' Names and IDs (also of skills and status effects), file names and ability definition names are searched.');
  const events=f.show===EVENTS,withStats=!!STAT_GROUPS[f.show]||!events&&(narrowing(f)||!!f.sort);
  if(!q&&!withStats&&(f.show==='all'||NAMED[f.show]))return h('div',{class:'searchpage'},title,box,hint);
  const missing=(q?['search','skills','defs',...(['all','status-effects'].includes(f.show)?['statuses']:[]),...(f.show==='all'&&hasItems()?['items']:[])]:[]).filter(k=>!isLoaded(k));if(missing.length)throw new Pending(missing);
  if(withStats){
    const words=q?need('search'):null,keep=e=>!q||(e.label+' '+(e.sub||'')+' '+e.id+' '+(words[e.no]||'')).toLowerCase().includes(low);
    /* Light Cones have no type, no element, no faction and no SPD */
    const tables=Object.entries(STAT_GROUPS).filter(([k])=>(f.show==='all'||f.show===k)&&!(k==='light-cones'&&(ONLY_CHARACTERS.some(x=>f[x].length)||f.sort==='spd'))).map(([,g])=>statTable(g,f,keep)).filter(Boolean);
    return h('div',{class:'searchpage'},title,box,tables.length?tables:h('p',{class:'mute'},'No matches.'));
  }
  const inShow=g=>f.show==='all'||f.show===g;
  const extra=q?need('search'):[],num=/^\d+$/.test(q),withHidden=!!S.searchHidden;
  const matches=e=>(e.label+' '+(e.sub||'')+' '+e.id+' '+(extra[e.no]||'')).toLowerCase().includes(low);
  /* the entries of Currency Wars and of Simulated and Divergent Universe have their own section and search page */
  const shown=e=>inShow(SLUG[e.group]);
  /* hidden ones matter to their own list and to the lists that name who uses something: not to the battle events, which have none */
  const hidden=S.ents.filter(e=>e.hidden&&!isCw(e)&&(shown(e)||['skills','status-effects','definitions'].includes(f.show))),hiddenMatches=hidden.filter(e=>shown(e)&&matches(e)).length;
  const hiddenPools=new Set(hidden.filter(e=>e.group==='Skill pools').map(e=>e.id));

  /* entries: what the sidebar finds, all of it, with the reason */
  const chosen=e=>!events||EVENT_FILTERS.every(([k,,field])=>!f[k].length||f[k].includes(eventValue(e,field)));
  const ents=S.ents.filter(e=>!isCw(e)&&!isUni(e)&&shown(e)&&(withHidden||!e.hidden)&&chosen(e)&&matches(e)).map(e=>{
    if(!q)return {e,exact:false,why:'',rank:0};
    const exact=String(e.id)===q||(e.ids||[]).some(x=>String(x)===q)||skillsOf(e.no).some(s=>String(s[0])===q);
    const variant=e.group==='Monsters'&&(e.ids||[]).find(x=>String(x).includes(low)&&x!==e.id);
    const skill=skillsOf(e.no).find(s=>String(s[0])===q)||skillsOf(e.no).find(s=>String(s[0]).includes(low));
    const why=e.label.toLowerCase().includes(low)?'name':String(e.id).includes(low)?'ID':(e.sub||'').toLowerCase().includes(low)?'subtitle'
      :variant?'variant '+variant:skill?'skill '+skill[0]+(skill[3]?' ('+skill[3]+')':''):'file name';
    return {e,exact,why,rank:exact?0:e.label.toLowerCase().startsWith(low)?1:2};
  }).sort((a,b)=>a.rank-b.rank||GROUPS.indexOf(a.e.group)-GROUPS.indexOf(b.e.group)||byName(a.e.label,b.e.label));

  /* skills, by ID or name */
  const sk=q?need('skills'):{list:[],files:[]},skills=!inShow('skills')?[]:sk.list.filter(s=>String(s[0]).includes(low)||s[3].toLowerCase().includes(low))
    .sort((a,b)=>(String(b[0])===q)-(String(a[0])===q)||(b[3].toLowerCase().startsWith(low))-(a[3].toLowerCase().startsWith(low))||a[0]-b[0]);

  /* status effects, by ID, name or what their effect is called (StatusEffect), names first */
  const effects=!q||!inShow('status-effects')?[]:need('statuses').map(s=>{const name=s.name.toLowerCase(),id=String(s.id);
    return {...s,rank:id===q?0:name===low?1:name.startsWith(low)?2:name.includes(low)||id.includes(low)?3:s.effect.toLowerCase().includes(low)?4:5}}).filter(s=>s.rank<5).sort((a,b)=>a.rank-b.rank||a.id-b.id);

  /* ability definitions, by name */
  const defs=!q||!inShow('definitions')?[]:need('defs').all.filter(d=>(withHidden||!(d.kind==='pool'&&hiddenPools.has(d.name)))&&d.name.toLowerCase().includes(low))
    /* modifiers AddModifier makes from a template (ReferenceModifierName) have no definition of their own */
    .concat([...S.instances].filter(([n])=>!S.defs.has(n)&&n.toLowerCase().includes(low)).map(([name,from])=>({name,kind:'made',file:'from '+from.join(', '),parent:'',from})))
    .sort((a,b)=>(b.name.toLowerCase()===low)-(a.name.toLowerCase()===low)||(b.name.toLowerCase().startsWith(low))-(a.name.toLowerCase().startsWith(low))||a.name.localeCompare(b.name));

  const byNo=new Map(S.ents.map(e=>[e.no,e]));
  const owners=s=>{const all=s[4].map(n=>byNo.get(n)).filter(Boolean),list=withHidden?all:all.filter(e=>!e.hidden),left=all.length-list.length;
    if(!all.length)return h('span',{class:'mute'},'none found');
    return [list.slice(0,6).map((e,i)=>[i?', ':'',h('button',{class:'link',title:'Opens its Skill text at this skill',onclick:()=>{const v=e.group==='Monsters'&&e.variants.find(r=>(r.SkillList||[]).includes(s[0]));if(v)S.variant[e.key]=v.MonsterID;openTrace(e,s[0])}},e.label)]),list.length>6?h('span',{class:'mute'},' and '+(list.length-6)+' more'):null,left?h('span',{class:'mute'},(list.length?' · ':'')+left+' hidden'):null]};
  /* the entries whose Abilities tab lists the modifier of a status effect, by group; an ID beside a name that several of them have. Where none does:
     those that list what mentions it, or what mentions that, and so on (s.ways: the definitions in between) */
  const listedBy=s=>{
    const all=need('defs').all,own=x=>typeof s.modifier==='number'&&all[x.at].name===all[s.modifier].name,way=x=>[x.at,...((s.ways||{})[x.at]||[])].map(n=>all[n].name).join(', which mentions ');
    /* those of Simulated and Divergent Universe stand in an index of their own: -1 is its first (tools/build-data.mjs) */
    const by=s.by.map(([n,at,version])=>({e:n<0?uniEnts()[-1-n]:byNo.get(n),at,version})).filter(x=>x.e),list=withHidden?by:by.filter(x=>!x.e.hidden),left=by.length-list.length;
    if(!by.length)return h('span',{class:'mute'},'none found');
    /* mostly all of one kind; those of the Universe can be nearer than the others */
    const kindOf=x=>own(x)?'':(s.ways||{})[x.at]?'mentioned indirectly by':'mentioned by',of=l=>{const m=new Map();for(const x of l){if(!m.has(x.e.group))m.set(x.e.group,[]);m.get(x.e.group).push(x)}return [...m]};
    return [['','mentioned by','mentioned indirectly by'].map(k=>[k,list.filter(x=>kindOf(x)===k)]).map(([k,part])=>[k&&(part.length||!list.length&&by.some(x=>kindOf(x)===k))?h('div',{class:'mute small'},k):null,of(part).map(([g,l])=>h('div',null,h('span',{class:'mute small'},g+': '),l.slice(0,6).map((x,i)=>[i?', ':'',h('button',{class:'link',title:'Opens its Abilities tab at '+(own(x)?'this modifier':way(x)+', which mentions this modifier'),onclick:()=>openAt(x.e,all[x.at],x.version)},x.e.label),
      l.some(y=>y!==x&&y.e.label===x.e.label)?h('span',{class:'mute small'},' '+(x.e.cw?shownId(x.e):x.e.id)):null]),l.length>6?h('span',{class:'mute'},' and '+(l.length-6)+' more'):null))]),left?h('span',{class:'mute'},left+' hidden'):null];
  };
  /* its modifier: the definitions, or the templates it is made from (S.instances), and their files */
  const effectRow=s=>{
    const d=need('defs').all[s.modifier],same=d?S.defs.get(d.name).filter(x=>x.kind==='modifier'):[],from=d?null:S.instances.get(s.modifier);
    return h('tr',{class:String(s.id)===q?'idmatch':null},h('td',{class:'mono nw',title:s.table},String(s.id)),h('td',null,h('div',{class:'named'},imgEl(s.icon,'','icon'),h('div',null,s.name||h('span',{class:'mute'},'no name'),s.effect&&s.effect!==s.name?h('div',{class:'mute small'},'effect “'+s.effect+'”'):null))),
      h('td',null,s.type,s.dispel?null:[s.type?', ':'',unremovable()]),
      h('td',{class:'mono'},d||from?h('button',{class:'link',onclick:()=>openDefinition(d||{kind:'made',from})},d?d.name:s.modifier):[s.modifier,h('span',{class:'badge nw'},'not defined')],same.length>1?h('span',{class:'badge nw'},same.length+' definitions'):null),
      h('td',{class:'mono small'},from?'from '+from.join(', '):[...new Set(same.map(x=>fileName(x.file)))].join(', ')||'–'),h('td',null,listedBy(s)));
  };
  const parts=[
    /* battle events alone: what they can be filtered by instead of their type, which is the same for all */
    section('ents','Entries',ents,['Name',...(events?EVENT_FILTERS.map(x=>x[1]):['Type','Subtitle']),'ID','Matched'],x=>h('tr',{class:x.exact?'idmatch':null},h('td',null,entry(x.e)),
      events?EVENT_FILTERS.map(([,,field])=>h('td',null,eventValue(x.e,field)||'–')):[h('td',null,x.e.group,x.e.typeName?h('span',{class:'mute small'},' '+x.e.typeName):null,x.e.hidden?h('span',{class:'mute small'},' (hidden)'):null),h('td',{class:'mute'},x.e.sub||'')],h('td',{class:'mono'},String(x.e.id)),h('td',{class:'mute small'},x.why))),
    section('skills','Skills',skills,['Skill ID','Name','Trigger','Table','Used by'],s=>h('tr',{class:String(s[0])===q?'idmatch':null},h('td',{class:'mono'},String(s[0])),h('td',null,s[3]||h('span',{class:'mute'},'no name')),h('td',{class:'mono'},s[2]),h('td',{class:'mute small'},sk.files[s[1]]),h('td',null,owners(s)))),
    section('statuses','Status effects',effects,['Status ID','Name','Type','Modifier','File','Used by'],effectRow),
    section('defs','Ability definitions',defs,['Name','Kind','File','Inside'],d=>h('tr',null,h('td',{class:'mono'},h('button',{class:'link',onclick:()=>openDefinition(d)},d.name)),h('td',null,KIND_NAME[d.kind]||d.kind),h('td',{class:'mono small'},fileName(d.file)),h('td',{class:'mono small'},d.parent||''))),
  ].filter(Boolean);
  const counts=[[ents.length,'entry','entries'],[skills.length,'skill','skills'],[effects.length,'status effect','status effects'],[defs.length,'definition','definitions']].filter(x=>x[0]).map(([n,a,b])=>n.toLocaleString('en-US')+' '+(n===1?a:b)).join(' · ');
  /* what the lists hide, e.g. "59 skill pools" */
  const kinds=Object.entries(hidden.reduce((a,e)=>(a[e.group]=(a[e.group]||0)+1,a),{})).map(([g,n])=>n+' '+g.toLowerCase()).join(', ');
  const toggle=hidden.length?h('label',{class:'small'},h('input',{type:'checkbox',checked:withHidden,onchange:e=>{S.searchHidden=e.target.checked;render()}}),' Include hidden entries',
    h('span',{class:'mute'},' ('+kinds+' that the lists leave out'+(!withHidden&&hiddenMatches?'; '+hiddenMatches+' match this search':'')+')')):null;
  return h('div',{class:'searchpage'},title,box,toggle,
    h('p',{class:'mute small'},counts?counts+(num?'. Rows with a shaded background have exactly this ID.':'.'):'No matches.'),...parts);
}
export {searchPage, viewerSearch, NO_SEARCH_FILTER, searchParams, readSearchFilter};
