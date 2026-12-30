/* The Items of the Viewer (core/items.js): a page for each, without tabs (#/items/ID), a table of all of them with filters on the
   search page (#/search?show=items, also #/items), and their part of the sidebar and of the home page. The items are 5,600, more than all
   other entries together, so they are only loaded when one of these is used. */
import {S} from '../core/state.js';
import {need, isLoaded, load, getBoot} from '../core/remote.js';
import {richText} from '../core/text.js';
import {gameName} from '../core/entities.js';
import {stem} from '../core/decode.js';
import {keptFrom} from '../core/classify.js';
import {hasItems, itemCats, itemEnts, itemById, itemData, inWords} from '../core/items.js';
import {h, $} from './dom.js';
import {imgEl, imageFor} from './images.js';
import {textBody, openEntity} from './text.js';
import {tableData, keptNote} from './format.js';
import {prose} from './prose.js';
import {hasBook, bookOf} from '../core/books.js';
import {same, bookFacts, bookAbout, bookText} from './books.js';
import {NO_SEARCH_FILTER} from './search.js';
import {PREVIEW, renderList} from './sidebar.js';
import {render, rememberBox} from './app.js';
import {afterRender, openStagePath} from './router.js';
import {stars} from './farm.js';
import {SECTIONS} from './stages.js';

const num=n=>n.toLocaleString('en-US'),total=()=>itemCats().reduce((n,c)=>n+c.count,0);
/* the table, with only these filters */
function openItems(category,query=''){
  Object.assign(S,{mode:'search',query,notFound:null,searchAll:{},stageCtx:null,wantStage:null,searchFilter:{...NO_SEARCH_FILTER,show:'items',category:category?[category]:[]}});
  $('search').value=query;rememberBox();
  render();afterRender(()=>{$('main').scrollTop=0});
}
/* the address of the table, for the path above a page's title */
const itemsAddress=category=>'#/search?show=items'+(category?'&category='+category:'');
/* a link to an item by its ID, where its name is known without the items: they are loaded when it is clicked. An item that is not
   among them (its table can be missing) gets the page that says so */
const itemLink=(id,label,icon)=>{
  const kids=[imgEl(icon,'','thumb'),label||'Item '+id];
  return hasItems()?h('button',{class:'link',title:'Item '+id,onclick:()=>{const e=itemById(id);if(e)openEntity(e);else location.hash='#/items/'+id}},kids):h('span',{title:'Item '+id},kids);
};
/* an item of a reward (RewardData: core/cwseason.js questReader, core/items.js rewardReader): a link with how many; the stars, level and
   Superimposition where they say something */
const rewardItem=x=>h('span',{class:'nw'},itemLink(x.id,gameName(x.name),x.icon),h('span',{class:'mute'},[x.stars?' '+x.stars+'★':'',x.level>1?' Lv. '+x.level:'',x.rank>1?' S'+x.rank:'',' ×'+num(x.count)].join('')));

/* ----- an item's page ----- */
/* What "Use" does, by UseMethod (core/items.js). In words where the items' descriptions, the method's name or a table say it (each item with
   TreasureMap has a page with a picture in ItemCureInfoData); a method without a line here, such as those of a single item, is shown by its name, in words */
const USES={FixedRewardGift:'Gives what is inside',PlayerSelectedReward:'Gives one thing of your choice',PlayerSelectedRewardPack:'Gives what is inside, part of it your choice',RandomRewardGift:'Gives something at random',
  TeamSpecificFoodBenefit:'Acts on one ally of your choice',ExternalSystemFoodBenefit:'Acts without choosing an ally',Recipe:'Unlocks its recipe',FindChest:'Shows treasure on the map',TreasureMap:'Opens its picture',
  PetSummonRecall:'Summons the pet or sends it back',ClientGoto:'Leads to another page of the game',TravelBrochurePasterUse:'In the Dreamtour Handbook',AutoConversionItem:'Unlocked as soon as you get it'};
/* what using it gives (core/items.js giftReader) */
function gift(g){
  const line=r=>r.missing?h('span',{class:'missing'},'RewardData has no row '+r.id):r.items.map((x,i)=>[i?' + ':'',rewardItem(x)]);
  /* two of a pack's lists have one reward twice */
  const choice=l=>{const by=new Map();for(const r of l){const k=JSON.stringify(r.items||r.id);if(by.has(k))by.get(k).n++;else by.set(k,{r,n:1})}
    return h('ul',{class:'gives'},[...by.values()].map(({r,n})=>h('li',null,line(r),n>1?h('span',{class:'mute small'},' (in the list '+(n===2?'twice':n+' times')+')'):null)))};
  const part=[];
  if(g.how==='all'){const l=g.rewards.flatMap(r=>r.missing?[r]:r.items.map(x=>({items:[x]})));part.push(l.length===1?h('p',null,line(l[0])):[h('p',null,'Everything here:'),choice(l)])}
  else if(g.how==='one')part.push(h('p',null,'One of these, your choice:'),choice(g.rewards));
  else if(g.how==='random')part.push(h('p',null,'Something at random: the data has only the number of its pool ('+g.pool.join(', ')+'), which is in no table.'));
  else{
    /* the same list several times in a row is one with several choices */
    const lists=[],named=x=>gameName(x.name)||'List';for(const x of g.groups){const k=named(x)+JSON.stringify(x.rewards),l=lists[lists.length-1];if(l&&l.k===k)l.n++;else lists.push({...x,k,n:1})}
    const often=lists.filter(x=>x.rewards.length>1&&x.n>1);
    part.push(lists.map(x=>x.rewards.length>1?[h('p',null,h('b',null,named(x)),': '+(x.n>1?x.n+' times one of these':'one of these')+', your choice:'),choice(x.rewards)]:h('p',null,h('b',null,named(x)),': ',x.rewards.map(line))),
      often.length?h('p',{class:'small mute'},'The data has this list '+often[0].n+' times. That each one is a choice of one thing is concluded from that; no field says so.'):null);
  }
  return [h('h3',null,'What it gives'),part];
}
/* a source of the item; those that lead to a stage or the page of a mode (core/farm.js stageFinder) are links to it */
function source(desc,to){
  const name=to&&gameName(desc);if(!name)return textBody(desc);
  const sec=SECTIONS.find(x=>x.key===to.path.split('/')[0]),stage=gameName(to.name);
  return h('button',{class:'link',title:'Stages: '+(sec?(sec.of?sec.of+', ':'')+sec.name:'')+(stage?', '+stage:''),onclick:()=>openStagePath(to.path,to.at)},name);
}
/* a character by its ID, as a link to its page */
const characterOf=id=>S.ents.find(x=>x.group==='Characters'&&x.id===id);
function characterLink(id){const e=characterOf(id);return e?h('button',{class:'link',title:'Character '+id,onclick:()=>openEntity(e)},imgEl(e.icon,'','thumb'),e.label):'Character '+id}
/* the characters that need it for their ascensions or their traces (core/materials.js); the Paths of one are together where they pay once */
function neededBy({kind,by}){
  const shared=by.some(([ids])=>ids.length>1);
  return h('div',null,h('h3',null,'Characters that need it'),
    by.length?h('div',{class:'loot'},by.map(([ids,n,s])=>h('span',{class:'lootitem'},ids.map((id,i)=>[i?', ':'',characterLink(id)]),s?[' ',stars(s)]:null,h('span',{class:'nw'},' ×'+num(n))))):h('p',{class:'mute'},'No character in the data needs it.'),
    by.length?h('p',{class:'small mute'},kind==='ascension'?'For all ascensions of a character together (AvatarPromotionConfig).'+(shared?' The Paths of one character share their ascension, so it is needed only once.':''):'For all traces of a character together, at their highest levels (AvatarSkillTreeConfig).'):null);
}
function itemPage(en){
  const {row:r,from,stages,past,pastStages,needed,gives,salvage,family,tab:shownIn,set,avatar,sale,choices}=itemData(en),book=hasBook(en)?bookOf(en):null,c=en.cat,tab=/^tab\d/.test(c.key);
  const pic=[r.ItemFigureIconPath,r.ItemIconPath].find(imageFor);
  const out=h('div',{class:'itempage'},h('div',{class:'head'},pic?imgEl(pic,en.label,'portrait'):null,h('div',null,h('h2',null,en.label),h('div',{class:'mute small'},['Items',en.typeName,en.sub].filter(Boolean).join(' · ')))));
  const kept=keptNote(keptFrom(r.__file));if(kept)out.append(kept);
  const facts=[],f=(k,v)=>facts.push(h('dt',null,k),h('dd',null,v)),raw=v=>h('span',{class:'mute small'},' '+v);
  f('ID',en.id);
  f('Rarity',[en.sub||'–',raw(r.Rarity)]);
  const kind=[...new Set([r.ItemMainType,r.ItemSubType])].join(' / ');f('Type',[en.typeName,kind===en.typeName?null:raw(kind)]);
  f('Category',[h('button',{class:'link',title:'All of them, in a table',onclick:()=>openItems(c.key)},c.label),tab?raw('tab of the inventory'+(r.isVisible?'':', which does not show this item')):shownIn?raw('in the inventory under '+itemCats().find(x=>x.key===shownIn)?.label):null]);
  if(book)for(const [k,v] of bookFacts(book,en.label))f(k,v);
  f('Max held',en.max===null?'–':[num(en.max),c.limit?raw('of each one; this tab of the inventory holds '+num(c.limit)+' in all'):null]);
  if(tab&&r.isVisible||r.SellType)f('Salvage or destroy',salvage?['Salvaging gives ',salvage.map((l,i)=>[i?' or ':'',l.map((x,k)=>[k?' + ':'',rewardItem(x)])]),raw(r.SellType)]:r.SellType==='Destroy'?['Can be destroyed, which gives nothing',raw(r.SellType)]:r.SellType?raw(r.SellType):'Not possible');
  if(r.UseMethod)f('Use',USES[r.UseMethod]?[USES[r.UseMethod],raw(r.UseMethod)]:h('span',{class:'tip',title:'UseMethod '+r.UseMethod},inWords(r.UseMethod)));
  if(family)f('Other rarities',family.map((x,i)=>[i?', ':'',h('span',{class:'nw'},itemLink(x.id,gameName(x.name),x.icon),h('span',{class:'mute'},' '+x.stars+'★'))]));
  /* the entry it stands for: a Light Cone and a character have the ID of their item, a relic piece belongs to a set */
  const other=(group,id,label)=>{const e=id!==undefined&&S.ents.find(x=>x.group===group&&x.id===id);if(e)f(label,h('button',{class:'link',title:e.group+' '+e.id,onclick:()=>openEntity(e)},imgEl(e.icon,'','thumb'),e.label))};
  if(r.ItemMainType==='Equipment')other('Light Cones',en.id,'Light Cone');
  if(r.ItemMainType==='AvatarCard')other('Characters',en.id,'Character');
  /* CustomDataList: only the entries for "any piece of a relic set" have one, the set's ID (all 256 have its name too) */
  other('Characters',avatar,'Eidolons of');other('Relics',set??(r.ItemSubType==='RelicSetShowOnly'?(r.CustomDataList||[])[0]:undefined),'Relic set');
  out.append(h('dl',{class:'facts'},facts));
  /* the texts: the same twice says nothing new, nor does a readable's name again */
  const own=k=>{const t=r[k]?richText(r[k]):undefined;return book&&same(t,en.label)?undefined:t},desc=own('ItemDesc'),lore=own('ItemBGDesc'),about=book&&bookAbout(book,en.label,desc!==undefined);
  if(desc!==undefined)out.append(h('div',{class:'cap'},desc===lore?'Description and lore':'Description'),textBody(r.ItemDesc));
  if(lore!==undefined&&lore!==desc)out.append(h('div',{class:'cap'},'Lore'),prose(lore));
  if(about)out.append(...about);
  if(desc===undefined&&lore===undefined&&!about)out.append(h('p',{class:'mute'},book&&!Object.hasOwn(getBoot().counts,'bookSeries')?'Its description is in BookSeriesConfig, which is not in the data folder.':'It has no description in the data.'));
  if(choices)out.append(h('p',{class:'small mute'},'The player chooses a wording in these texts. Shown is the first; there '+(choices.length>1||choices[0].length>2?'are':'is')+': '+choices.map(l=>l.map(gameName).filter(Boolean).map(t=>'“'+t+'”').join(', ')).join('; ')+'.'));
  if(book)out.append(h('div',null,bookText(book)));
  if(gives)out.append(h('div',null,gift(gives)));
  if(needed)out.append(neededBy(needed));
  out.append(h('h3',null,'Where to get it'));
  if(!from)out.append(h('p',{class:'mute'},Object.hasOwn(getBoot().counts,'itemFrom')?'The data names '+(past?'no source for it any more':'no source for it')+' (ItemComefrom).':'ItemComefrom is not in the data folder, so there are no sources.'));
  if(from||past)out.append(h('ul',{class:'sources'},(from||[]).map((x,i)=>h('li',null,source(x.Desc,stages&&stages[i]))),(past||[]).map((x,i)=>h('li',null,source(x.row.Desc,pastStages&&pastStages[i]),h('span',{class:'small mute'},' (in the data until version '+x.until+')')))));
  if(sale)out.append(refills(sale));
  const {__file,...row}=r;
  const each=(l,name)=>(l||[]).map((x,i)=>[name+' row'+(l.length>1?' '+(i+1):''),x]);
  out.append(tableData([[stem(__file||'')+' row',row],...each(from,'ItemComefrom'),...(past||[]).map(x=>['ItemComefrom row of version '+x.until,x.row]),...each(gives&&gives.raw,gives&&gives.how==='groups'?'ItemGiftPackData':'ItemUseData'),
    ...(book?[['LocalbookConfig row',book.row],['BookSeriesConfig row',book.series],['BookSeriesWorld row',book.world]]:[])]));
  return out;
}
/* Trailblaze Power: what each refill of a day costs (StaminaSaleConfig: Times, Price as item -> number, ToStamina) */
function refills(sale){
  const price=r=>Object.entries(r.Price||{}).map(([id,n])=>[Number(id),n]),items=[...new Set(sale.flatMap(r=>price(r).map(([id])=>id)))],cost=(r,id)=>(price(r).find(([x])=>x===id)||[0,0])[1],sum=f=>sale.reduce((n,r)=>n+f(r),0);
  const name=id=>{const e=itemById(id);return e?h('button',{class:'link',title:'Item '+id,onclick:()=>openEntity(e)},e.label):'Item '+id};
  const row=(label,costs,power,cls)=>h('tr',{class:cls},h('td',null,label),costs.map(n=>h('td',{class:'formula'},num(n))),h('td',{class:'formula'},num(power)));
  return h('div',null,h('h3',null,'Refills'),h('div',{class:'scroll'},h('table',null,h('tr',null,h('th',null,'Refill'),items.map(id=>h('th',null,name(id))),h('th',null,'Trailblaze Power')),
    sale.map(r=>row(r.Times,items.map(id=>cost(r,id)),r.ToStamina)),row('All '+sale.length,items.map(id=>sum(r=>cost(r,id))),sum(r=>r.ToStamina),'cwpart'))),
    h('p',{class:'small mute'},'From StaminaSaleConfig. It does not say that the prices start over each day; the game\'s message for the last one does: “Today\'s Trailblaze Power purchase limit reached!”'));
}

/* ----- the table (ui/search.js searchPage) ----- */
const FIRST=100,MOST=2000;
/* what it can be sorted by: address, label, the direction of the first click */
const ITEM_SORT=[['name','Name','asc'],['rarity','Rarity','desc'],['max','Max held','desc'],['id','ID','asc']];
/* how an item fits a search text (lower case): 0 its ID, 1 its name starts with it, 2 name or ID contain it, undefined not at all */
const fit=(e,q)=>{if(String(e.id)===q)return 0;const l=e.label.toLowerCase();return l.startsWith(q)?1:l.includes(q)||String(e.id).includes(q)?2:undefined};
/* filters that only some items have: [name in the address and of an item's value, label, the value's name, its place in the line, whether only one can be chosen].
   Food has an effect (core/items.js foodEffects), a readable a world, and the game's bookshelf lists its series or not (core/books.js) */
const PARTLY=[['effect','Effect',e=>e.effectName,Number],['world','World',e=>e.worldName,Number],['bookshelf','Bookshelf',e=>e.bookshelf==='yes'?'Yes':'No',v=>v==='yes'?0:1,true]];
/* whether a filter lets a value through; one without a choice lets everything through */
const passes=(f,k,v)=>!f[k].length||f[k].includes(String(v));
/* the filter lines; line, btn and set come from ui/search.js filterBox. Types only of the chosen categories: all are 60. A number on a button
   counts the items that the other filters let through, but for the categories', which have all of theirs */
function itemFilter(f,{line,btn,set},sortLine){
  const flip=(k,v)=>({[k]:f[k].includes(v)?f[k].filter(x=>x!==v):[...f[k],v]}),ents=itemEnts(),inCats=ents.filter(e=>f.category.includes(e.cat.key));
  const others=(k,e)=>[...PARTLY.map(p=>p[0]),'visible'].every(o=>o===k||passes(f,o,e[o]))&&passes(f,'rarity',e.stars);
  /* types with one name go together */
  const types=new Map();for(const e of inCats){if(!types.has(e.typeName))types.set(e.typeName,new Set());types.get(e.typeName).add(e.type)}
  const typeButton=([label,own])=>{const keys=[...own],on=keys.every(k=>f.type.includes(k));return btn(label,on,()=>{const type=[...f.type.filter(k=>!own.has(k)),...(on?[]:keys)];set({type,...left(type)})})};
  /* a filter of PARTLY where the chosen categories and types have any: name -> its values and how many items, of those that the others let through */
  const valuesOf=([k,,name],types)=>{
    const by=new Map();
    for(const e of inCats)if(e[k]&&(!types.length||types.includes(e.type))){
      if(!by.has(name(e)))by.set(name(e),{keys:new Set(),n:0});
      const x=by.get(name(e));x.keys.add(String(e[k]));if(others(k,e))x.n++;
    }
    return by;
  };
  /* a type that has none of the chosen values drops them, or they would go on filtering without being seen */
  const left=types=>Object.fromEntries(PARTLY.map(p=>{const all=[...valuesOf(p,types).values()].flatMap(x=>[...x.keys]);return [p[0],f[p[0]].filter(v=>all.includes(v))]}));
  const partLine=p=>{
    const [k,label,,order,single]=p,values=valuesOf(p,f.type),first=([,x])=>Math.min(...[...x.keys].map(order));if(values.size<2)return null;
    return line(label,[...values].sort((a,b)=>first(a)-first(b)).map(([name,{keys:own,n}])=>{const keys=[...own],on=keys.every(v=>f[k].includes(v));
      return btn([name,h('span',{class:'mute'},' '+num(n))],on,()=>set({[k]:[...(single?[]:f[k].filter(v=>!own.has(v))),...(on?[]:keys)]}))}));
  };
  const stars=[...new Set(ents.map(e=>e.stars))].filter(Boolean).sort((a,b)=>b-a);
  /* whether the inventory shows them (isVisible): of all items, so it is always there and stays when a category is chosen */
  const visibleLine=()=>{
    if(!ents.some(e=>e.visible))return null;
    const from=(f.category.length?inCats:ents).filter(e=>passes(f,'type',e.type)&&others('visible',e));
    return line('Visibility',[['yes','Visible'],['no','Hidden']].map(([v,label])=>{const on=f.visible.includes(v);
      return btn([label,h('span',{class:'mute'},' '+num(from.filter(e=>e.visible===v).length))],on,()=>set({visible:on?[]:[v]}))}));
  };
  return [line('Category',itemCats().map(c=>btn([c.label,h('span',{class:'mute'},' '+num(c.count))],f.category.includes(c.key),()=>set({...flip('category',c.key),type:[],effect:[],world:[],bookshelf:[]})))),
    types.size>1?line('Type',[...types].map(typeButton)):null,
    ...PARTLY.map(partLine),
    line('Rarity',stars.map(n=>btn(n+'★',f.rarity.includes(String(n)),()=>set(flip('rarity',String(n)))))),visibleLine(),sortLine];
}
function itemTable(f,q,sortHead){
  const low=q.toLowerCase(),texts=need('itemtexts'),said=e=>{const n=texts.at[e.n];return n?{text:texts.texts[Math.abs(n)-1],lore:n<0}:null};
  /* searched in this order: ID, name, then type and text */
  const found=new Set();if(q)texts.texts.forEach((t,i)=>{if(t.toLowerCase().includes(low))found.add(i+1)});
  const rank=e=>q?fit(e,low)??(e.typeName.toLowerCase().includes(low)||found.has(Math.abs(texts.at[e.n]))?3:undefined):0;
  const sign=f.dir==='asc'?1:-1;
  const list=itemEnts().filter(e=>passes(f,'category',e.cat.key)&&passes(f,'type',e.type)&&PARTLY.every(([k])=>passes(f,k,e[k]))&&passes(f,'rarity',e.stars)&&passes(f,'visible',e.visible)).map(e=>({e,rank:rank(e)})).filter(x=>x.rank!==undefined);
  /* without a value (no name, no rarity) always last; equal ones stay in the order of the categories */
  const words=new Intl.Collator(undefined,{numeric:true}),value={name:e=>e.unnamed?null:e.label,rarity:e=>e.stars||null,max:e=>e.max,id:e=>e.id}[f.sort];
  const order=!value?(a,b)=>a.rank-b.rank:(a,b)=>{const x=value(a.e),y=value(b.e);return (x===null)-(y===null)||(x===null?0:sign*(typeof x==='string'?words.compare(x,y):x-y))};
  list.sort((a,b)=>order(a,b)||a.e.n-b.e.n);
  if(!list.length)return h('p',{class:'mute'},'No matches.');
  /* headings while nothing is sorted: the categories, or with a text what it was found in */
  const part=value?()=>null:q?x=>x.rank<3?'By name or ID':'By type or description':x=>x.e.cat.key;
  const heading=x=>{const k=part(x),n=num(list.filter(y=>part(y)===k).length),c=x.e.cat;
    return h('tr',null,h('th',{colspan:'6',class:'itemcat'},q?k:c.label,h('span',{class:'mute small'},' '+n+(!q&&c.limit?' · this tab of the inventory holds '+num(c.limit)+' in all':''))))};
  const all=!!S.searchAll.items,shown=list.slice(0,all?MOST:FIRST);let last=null;
  const body=shown.flatMap(x=>{
    const {e}=x,k=part(x),t=said(e),head=k!==null&&k!==last?heading(x):null;last=k;
    return [head,h('tr',{class:q&&x.rank===0?'idmatch':null},h('td',null,h('button',{class:'link',onclick:()=>openEntity(e)},imgEl(e.icon,'','thumb'),e.label)),h('td',{class:'nw'},e.sub||'–'),h('td',{class:'formula'},e.max===null?'–':num(e.max)),h('td',null,e.typeName),
      h('td',{class:'itemtext'},t?h('div',{class:'clamp'+(t.lore?' mute':''),title:t.text.length>160?t.text:null},t.text):'–'),h('td',{class:'mono'},String(e.id)))];
  });
  return h('section',{class:'results itemtable'},h('h3',null,num(list.length)+(list.length===1?' item':' items')),
    h('div',{class:'small mute'},'Max held (PileLimit): how many of one item an account can have. Grey text: the item has no description, so its lore is shown.'+
      (itemEnts().some(e=>e.visible)?' Visibility (isVisible): whether the inventory shows the item. Items that have no tab there, such as Readables, have the field too.':'')+
      (f.category.length&&list.some(x=>x.e.bookshelf)?' Bookshelf (IsShowInBookshelf): whether the game\'s bookshelf lists the series. Where it does not, the World can be wrong.':'')),
    h('div',{class:'scroll'},h('table',null,h('thead',null,h('tr',null,sortHead('name'),sortHead('rarity'),sortHead('max'),h('th',null,'Type'),h('th',null,'Description'),sortHead('id'))),h('tbody',null,body))),
    list.length>shown.length?h('p',{class:'small'},all?h('span',{class:'mute'},'The first '+num(MOST)+' are shown; the filters or a search narrow the list.')
      :h('button',{class:'link',onclick:()=>{S.searchAll.items=true;render()}},'Show '+(list.length>MOST?'the first '+num(MOST):'all '+num(list.length)))):null);
}

/* ----- sidebar ----- */
const MATCHES=40;
const listed=(e,type)=>h('button',{class:'item'+(S.mode==='viewer'&&e===S.sel?' on':''),title:e.typeName+' · ID '+e.id,onclick:()=>openEntity(e)},imgEl(e.icon,'','thumb'),e.label,h('span',{class:'mute small'},' '+[e.sub,type?e.typeName:null,e.unnamed?null:e.id].filter(Boolean).join(' ')));
/* a category, folded; its items are loaded and listed when it is opened */
function categoryList(c){
  const box=h('div'),sec=h('details',{class:'grp cwgrp',open:!!S.itemOpen[c.key]},h('summary',{class:'cap'},c.label+' ('+num(c.count)+')'),box);
  const fill=()=>{
    if(!isLoaded('items')){box.replaceChildren(h('p',{class:'mute small'},'Loading…'));load('items').then(fill,()=>box.replaceChildren(h('p',{class:'mute small'},'The items could not be loaded.')));return}
    const list=itemEnts().filter(e=>e.cat===c),all=!!S.expanded['Items:'+c.key];
    box.replaceChildren(...list.slice(0,all?list.length:MATCHES).map(e=>listed(e)),...(list.length>MATCHES?[h('button',{class:'link small',onclick:()=>{S.expanded['Items:'+c.key]=!all;fill()}},all?'Show fewer':'Show all '+num(list.length))]:[]));
  };
  sec.addEventListener('toggle',()=>{S.itemOpen[c.key]=sec.open;if(sec.open&&!box.firstChild)fill()});
  if(sec.open)fill();
  return sec;
}
/* the group in the sidebar: the categories, or with a text the items it finds, the best first */
function itemList(q){
  if(!hasItems())return null;
  const sec=(n,...kids)=>{const d=h('details',{class:'grp',open:!!q||!S.closed.Items},h('summary',{class:'cap'},'Items'+(n===null?'':' ('+num(n)+')')),kids);d.addEventListener('toggle',()=>{if(!q)S.closed.Items=!d.open});return d};
  if(q){
    if(!isLoaded('items')){load('items').then(renderList,()=>{});return sec(null,h('p',{class:'mute small'},'Searching…'))}
    const found=itemEnts().map(e=>({e,rank:fit(e,q)})).filter(x=>x.rank!==undefined).sort((a,b)=>a.rank-b.rank||a.e.n-b.e.n);
    return found.length?sec(found.length,found.slice(0,MATCHES).map(x=>listed(x.e,true)),found.length>MATCHES?h('button',{class:'link small',onclick:()=>openItems(null,$('search').value.trim())},'All '+num(found.length)+' in a table'):null):null;
  }
  const cats=itemCats(),open=!!S.expanded.Items;
  return sec(total(),h('button',{class:'link small',title:'With filters for category, type, rarity and visibility',onclick:()=>openItems()},'All items in a table'),(open?cats:cats.slice(0,PREVIEW)).map(categoryList),
    cats.length>PREVIEW?h('button',{class:'link small',onclick:()=>{S.expanded.Items=!open;if(S.mode==='home')render();else renderList()}},open?'Show fewer':'Show all '+cats.length+' categories'):null);
}
/* the card on the home page */
function itemCard(){
  if(!hasItems())return null;
  return h('section',{class:'card'},h('h3',null,'Items'),h('div',{class:'mute small'},num(total())+' entries'),
    h('div',null,itemCats().slice(0,6).map(c=>h('button',{class:'item',onclick:()=>openItems(c.key)},c.label,h('span',{class:'mute small'},' '+num(c.count))))),
    h('button',{class:'link small',onclick:()=>openItems()},'All items in a table'));
}

export {openItems, itemsAddress, itemLink, characterOf, characterLink, rewardItem, itemPage, ITEM_SORT, itemFilter, itemTable, itemList, itemCard};
