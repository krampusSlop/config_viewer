/* Currency Wars: Store Items (their cells in tables, and their pages) and the special tables some characters, Bonds and
   Voyage Companions have, each on a tab of its own on the page (tab=table; user, 2026-12-12: Phainon's Torchflame "should
   be another tab like the Overview/Abilities/Skill text", whether others have one, and the Bonds' too). Model:
   core/cwmore.js goodsEntities and bondTable, core/cw.js roleTable. The section's other pages: ui/cw.js, ui/cwmore.js. */
import {S} from '../core/state.js';
import {rows, richText} from '../core/text.js';
import {val, stem} from '../core/decode.js';
import {KIND, STORE_BOND, palQuest} from '../core/cwmore.js';
import {kindEnts, kindById, cwById, roleById, roleEnts, cwSeason, inSeason, seasonOf, COST_TABS} from '../core/cw.js';
import {h, fmt, list} from './dom.js';
import {imgEl} from './images.js';
import {tableData} from './format.js';
import {openCw, openAbility, defLink, description, descriptionText, plainText, chip, roleLink, from, plural, stat, showGroup} from './cw.js';
import {showDef} from './ability.js';
import {kindLink, shownItem, levelConfig, facts, itemsNamed, kindOrder} from './cwmore.js';

/* ----- Store Items ----- */
const UNIT={gold:'Gold Coins',hp:'Squad HP',power:'Trailblaze Power'};
const storeName=e=>(KIND.goods.tabs.find(([t])=>t===e.cw.tab)||[])[1]||'';
/* what one costs: [amount, currency], or null where the table gives none (the Trailblaze Store's first item and last
   upgrade). Poems and Miracles are in the Store, so for Gold Coins; without a Cost they are free */
function goodsCost(e){
  const r=e.row||{},t=e.cw.tab;
  return t==='market'?[Number(val(r.CostParam)),r.CostType==='Hp'?'hp':'gold']:t==='trail'?r.Cost===undefined?null:[r.Cost,'power']:[r.Cost||0,'gold'];
}
const costText=e=>{const c=goodsCost(e);return !c?h('span',{class:'mute',title:'No Cost in GridFightTrailblazeGoods'},'–'):c[0]===0?h('span',{class:'mute',title:'No Cost in GridFightSpecialGoods'},'free'):h('span',{class:'nw'},fmt(c[0])+' '+(c[0]===1&&c[1]==='gold'?'Gold Coin':UNIT[c[1]]))};
/* what one does: its text, or what it gives */
const goodsHash=r=>r.GoodDesc||r.TrailGoodDesc;
function goodsText(e){
  const r=e.row||{},x=goodsHash(r);
  if(x)return description(x,r.EffectParamList||[]);
  return (e.cw.gives||[]).length?h('span',null,e.cw.gives.map((g,i)=>[i?', ':'',shownItem(g,seasonOf(e))])):null;
}
/* the characters a store is of: Cyrene, Aeon ★ Aha, Jade (the Trailblaze Store is a Bond's) */
const STORE_TABLE={poems:'poems',miracles:'miracles',miracles7:'miracles',market:'market'};
const storeRole=tab=>STORE_TABLE[tab]&&roleEnts().find(e=>e.cw.main&&e.cw.table===STORE_TABLE[tab]);
function goodsTable(items){
  return h('table',null,h('thead',null,h('tr',null,['Name','Cost','Effect','ID'].map(x=>h('th',null,x)))),h('tbody',null,items.map(e=>h('tr',null,
    h('td',null,h('button',{class:'link',title:'ID '+e.id,onclick:()=>openCw(e)},imgEl(e.icon,'','thumb'),e.label)),h('td',null,costText(e)),h('td',{class:'small'},goodsText(e)),h('td',{class:'mono'},String(e.id))))));
}
function goodsOverview(en){
  const r=en.row||{},out=h('div'),x=goodsHash(r),tab=en.cw.tab,table=tab==='trail'?'GridFightTrailblazeGoods':tab==='market'?'GridFightJadeUniqueTrait':'GridFightSpecialGoods';
  if(x)out.append(h('div',{class:'cap'},'Description'),description(x,r.EffectParamList||[]));
  const [l,f]=facts(),role=storeRole(tab),bond=kindById('bond',STORE_BOND[tab]),other=id=>{const e=kindById('goods',id);return e?h('span',null,kindLink('goods',id),h('span',{class:'mute small'},' ',costText(e))):String(id)};
  f('ID',h('span',null,String(r.ID),from(table)));
  f('Store',h('span',null,h('button',{class:'link',title:'Its group in the sidebar',onclick:()=>showGroup(tab)},storeName(en)),' · ',role?[tableLink(role),' · ']:null,bond?['Bond ',kindLink('bond',bond.id)]:null));
  f('Cost',h('span',null,costText(en),from(tab==='market'?'CostType '+r.CostType+', CostParam '+list([r.CostParam]):tab==='trail'?'Cost':'in Gold Coins, like everything in the Store; the table names no currency')));
  f('Gives',(en.cw.gives||[]).length?h('span',null,en.cw.gives.map((g,i)=>[i?h('br'):null,shownItem(g,seasonOf(en))]),r.BonusID?from('BonusID '+r.BonusID):null):undefined);
  f('Quality',tab==='poems'&&r.Quality?String(r.Quality):undefined);
  f('Type',r.Type?h('span',{class:'mono'},r.Type+((r.ParamList||[]).length?' '+list(r.ParamList):'')):undefined);
  if(r.LowerGoodID)f('Before Aha’s ascension',h('span',null,other(r.LowerGoodID),from('LowerGoodID')));
  if(tab==='miracles')f('Once ascended',en.cw.upper?h('span',null,other(en.cw.upper),from('the 7-Cost Aha’s version: its LowerGoodID is this one')):h('span',{class:'mute'},'no version of its own'));
  if(r.FatherGoodID)f('Upgrade of',h('span',null,other('trailblaze-'+r.FatherGoodID),from('FatherGoodID')));
  if(tab==='trail'&&en.cw.upper)f('Its upgrade',other(en.cw.upper));
  const items=itemsNamed(x);f('Equipment and items named',items.length?h('span',null,items.map((id,i)=>[i?', ':'',chip(id)])):undefined);
  f('Battle ability',(en.cw.abilities||[]).length?h('button',{class:'link mono',onclick:()=>showDef(null)},en.cw.abilities[0].name):undefined);
  f('Level config (JsonPath)',levelConfig(r));
  f('Parameters (EffectParamList)',(r.EffectParamList||[]).length?h('span',{class:'mono'},list(r.EffectParamList)):undefined);
  f('Seasons',h('span',null,en.cw.seasons.join(', ')||'none known',from('the Bond’s; the table gives none')));
  out.append(h('dl',{class:'facts'},l),tableData([[table+' row',r]]));
  return out;
}
/* what a search text matched in one (ui/cwmore.js kindWhy) */
function goodsWhy(e,has,plainDesc){
  if(has(storeName(e)))return 'store '+storeName(e);
  const r=e.row||{},x=goodsHash(r);if(x&&has(plainDesc(x,r.EffectParamList||[])))return 'description';
  return (e.cw.gives||[]).some(g=>has(g.t==='item'?(cwById(g.id)||kindById('item',g.id)||{}).label:g.t==='res'?(kindById('item',g.id)||{}).label:null))?'what it gives':null;
}

/* ----- the characters' tables ----- */
const TABLES={
  torchflame:['Torchflame',torchflame],modifications:['Modifications',modifications],market:['Black Market',market],components:['Hacking Components',components],
  hacking:['Hacking Components',hacking],cards:['Revelation Cards',cards],miracles:['Miracles',miracles],poems:['Poems',poems],
  /* Bonds and a Voyage Companion */
  chimeras:['Chimeras',chimeras],evolutions:['Borisin',evolutions],trials:['Wish Trials',trials],rewards:['Rewards',rewards],assignments:['Assignments',assignments]};
const tableName=en=>(TABLES[en.cw.table]||[])[0];
const roleTablePage=(en,season)=>TABLES[en.cw.table][1](en,season);
/* a link to a character's table, and the character of a season who has a table (the version the index lists) */
function tableLink(en){return h('button',{class:'link',title:'Its '+tableName(en)+' tab',onclick:()=>{S.tab='table';S.def=null;openCw(en)}},imgEl(en.icon,'','thumb'),en.label+': '+tableName(en))}
const tableRole=(table,season)=>roleEnts().find(e=>e.cw.main&&e.cw.table===table&&inSeason(e,season));
const simpleTable=(head,body)=>h('table',null,h('thead',null,h('tr',null,head.map(x=>h('th',null,x)))),h('tbody',null,body.map(cells=>h('tr',null,cells.map(c=>c instanceof Node&&c.tagName==='TD'?c:h('td',null,c))))));
const small=x=>h('td',{class:'small'},x),id=x=>h('td',{class:'mono nw'},String(x));
/* the character's own Bond, whose text says what the table is for */
const ownBond=en=>(en.row.TraitList||[]).map(x=>kindById('bond',x)).find(b=>b&&b.row.TraitType==='Unique');
function intro(en){const b=ownBond(en);return b?h('div',null,h('div',{class:'cap'},'From the Bond ',kindLink('bond',b.id)),b.row.TraitBaseDesc?description(b.row.TraitBaseDesc,b.row.BaseDescParamList||[]):null):null}

/* --- Phainon (Season 2): Torchflame for each character he absorbs, by its cost and star (GridFightPhanionUniqueTrait;
   SavedValueAddList, and SpecialSavedValueAddList for Chrysos Heirs: GridFight_PhanionEffectSpecialRoleIDList) --- */
function torchflame(en,season){
  const l=rows('cwTorch'),costs=[...new Set(l.map(r=>r.Rarity))].sort((a,b)=>a-b),stars=[...new Set(l.map(r=>r.Star))].sort((a,b)=>a-b),one=o=>Object.values(o||{})[0];
  const grid=cell=>h('table',null,h('thead',null,h('tr',null,h('th',{class:'nw'},'Absorbed'),stars.map(s=>h('th',null,s+'★')))),
    h('tbody',null,costs.map(c=>h('tr',null,h('td',{class:'nw'},c+'-Cost'),stars.map(s=>{const i=l.findIndex(r=>r.Rarity===c&&r.Star===s);return h('td',null,i<0?h('span',{class:'mute'},'–'):cell(l[i],i))})))));
  const heirs=((rows('cwTraitConst').find(r=>r.ConstValueName==='GridFight_PhanionEffectSpecialRoleIDList')||{}).Value||{}).ArrayValue||[];
  const remark=rows('cwTraitRemark').filter(x=>x.ID===(ownBond(en)||{}).id&&x.ConditionType==='Default').sort((a,b)=>a.TextOrder-b.TextOrder);
  return h('div',null,intro(en),h('h3',{class:'plothead'},'Torchflame per character absorbed'),
    h('div',{class:'small mute'},'First number: any character; second: a Chrysos Heir. GridFightPhanionUniqueTrait.'),
    grid(r=>[fmt(one(r.SavedValueAddList)),h('span',{class:'mute'},' / '+fmt(one(r.SpecialSavedValueAddList)))]),
    heirs.length?h('p',{class:'small'},h('span',{class:'k'},'Chrysos Heirs: '),heirs.map((x,i)=>[i?', ':'',roleLink(x.IntValue)]),from('GridFight_PhanionEffectSpecialRoleIDList')):null,
    (en.cw.torch||[]).some(Boolean)?[h('h3',{class:'plothead'},'Also given at max star'),
      h('div',{class:'small mute'},'A crystal ore holding this, once Phainon is at max star: so says the column’s name, MaxStarBonusID.'),
      grid((r,i)=>(en.cw.torch[i]||[]).map((x,j)=>[j?', ':'',shownItem(x,season),x.orb?h('span',{class:'mute small'},' ('+(x.orb==='Glod'?'Gold':x.orb==='Colorful'?'Prismatic':x.orb)+')'):null]))]:null,
    remark.length?[h('h3',{class:'plothead'},'What it does'),remark.map(x=>h('article',{class:'skill'},description(x.TraitRemark,x.TraitRemarkParamList||[])))]:null);
}
/* --- Clara (Season 2): the enhanced modifications of Svarog (GridFightClaraEnhance), by module; their battle abilities are
   her Bond's (BuffID → GridFightTraitMazebuffS2) --- */
function modifications(en){
  const l=rows('cwClara'),bond=ownBond(en),buffs=new Map(rows('cwTraitBuffS2').map(r=>[r.ID,r])),cats=[...new Set(l.map(r=>r.Category||''))];
  const link=rows('cwClaraLink')[0],name=x=>plainText((l.find(r=>r.ID===x)||{}).EnhanceName)||String(x);
  const title=c=>{const first=l.find(r=>(r.Category||'')===c&&r.EnhanceSelectName);return first?plainText(first.EnhanceSelectName):c==='Ultra'?'Destiny Module':'Any module'};
  return h('div',null,intro(en),cats.map(c=>[h('h3',{class:'plothead'},title(c),c?h('span',{class:'mute small'},' '+c):null),
    c==='Summon'&&link?h('div',{class:'small mute'},name(link.ID)+' becomes '+link.EnhanceConvert.map(name).join(', ')+' as '+link.ValidEnhanceList.map(name).join(', ')+' are added (GridFightClaraLinkRelation).'):null,
    simpleTable(['Name','Cost','Effect','Battle ability','ID'],l.filter(r=>(r.Category||'')===c).map(r=>{const b=buffs.get(r.BuffID),a=b&&b.InBattleBindingKey;
      return [plainText(r.EnhanceName),r.CostCoin?h('td',{class:'nw'},fmt(r.CostCoin)+' Gold Coin'+(r.CostCoin>1?'s':'')):h('span',{class:'mute'},'–'),small(description(r.EnhanceDesc,r.ParamList||[])),small(a&&bond?abilityLink(bond,a):null),id(r.ID)]}))]),
    h('p',{class:'small mute'},'GridFightClaraEnhance; cost: CostCoin. Each can be taken once (Limit 1)'+(x=>x.length?', except '+x.map(r=>plainText(r.EnhanceName)).join(', '):'')(l.filter(r=>r.Limit!==1))+'.'));
}
const abilityLink=(e,name)=>h('button',{class:'link mono',title:'Open it on the Abilities tab of '+e.label,onclick:()=>openAbility(e,name)},name);
/* --- Jade (Season 2): her black market (GridFightJadeUniqueTrait). The effect of her Bond names three pools, 1, 2 and 3,
   the first digit of the IDs. What they are is inferred: the Bond's text has "a signature item that can be purchased an
   unlimited number of times, alongside some rotating items"; pool 1's are the dearer (a Basic Equipment 8, not 6) --- */
function market(en){
  const l=kindEnts('goods').filter(e=>e.cw.tab==='market').sort(kindOrder);
  return h('div',null,intro(en),[[1,'Signature items','different from game to game, purchasable without limit (inferred)'],[2,'Rotating items','changing with the Nodes (inferred)'],[3,'Pool 3','']].map(([n,title,note])=>[
    h('h3',{class:'plothead'},title,h('span',{class:'mute small'},' IDs '+n+'0001 and up'+(note?' · '+note:''))),goodsTable(l.filter(e=>Math.floor(e.id/10000)===n))]));
}
/* --- Silver Wolf LV.999 (Season 2): the components to choose from on her console, by star (GridFightSPSilverWolfChoose;
   her skill Banned Top Player: when first deployed and on reaching 2 and 3 stars) --- */
function components(en){
  const l=rows('cwWolfChoice'),eq=new Map(rows('cwEquip').map(r=>[r.ID,r]));
  return h('div',null,h('p',{class:'small mute'},'What her console offers when she is first deployed, and again when she reaches 2 and 3 stars (GridFightSPSilverWolfChoose). Each is a Hacking Component only she can wear.'),
    [...new Set(l.map(r=>r.Star))].map(s=>[h('h3',{class:'plothead'},s+'★'),simpleTable(['Component','In short','Effect','ID'],l.filter(r=>r.Star===s).map(r=>{const e=eq.get(r.EquipID)||{};
      return [chip(r.EquipID),small(description(r.SimpleDesc,[])),small(e.EquipDesc?description(e.EquipDesc,e.ParamList||[]):null),id(r.EquipID)]}))]));
}
/* GridFightEnhance: what Black Swan and Season 1's Silver Wolf LV.999 let you choose, by the Bond effect it belongs to */
const enhancements=group=>rows('cwEnhance').filter(r=>r.GroupID===group);
/* what an enhancement's first parameter is, where that is an entry: the component it gives, or the version it makes her */
function enhanced(r){const v=Number(val((r.EffectParamList||[])[0]));return cwById(v)?chip(v):roleById(v)&&v>1000?roleLink(v,null,roleById(v).cw.cost+'-Cost version'):null}
/* when one is offered, as the table says it */
const WHEN={Permanent:'Permanent',MaxStar:'MaxStar'};
/* --- Silver Wolf LV.999 (Season 1), by version: 30061, 30062 and 30063 are the 3-, 4- and 5-Cost ones --- */
function hacking(en){
  const versions=roleEnts().filter(e=>e.cw.table==='hacking').sort((a,b)=>a.id-b.id);
  return h('div',null,intro(en),versions.map((e,i)=>[h('h3',{class:'plothead'},e.cw.cost+'-Cost version',e===en?h('span',{class:'mute small'},' this one'):h('span',{class:'mute small'},' ',roleLink(e.id,null,'its page'))),
    simpleTable(['Name','Gives','Effect','SelectCondition','ID'],enhancements(30061+i).map(r=>[plainText(r.EnhanceName),enhanced(r),small(description(r.EnhanceDesc,r.EffectParamList||[])),small(WHEN[r.SelectCondition]||r.SelectCondition||''),id(r.ID)]))]),
    h('p',{class:'small mute'},'GridFightEnhance, groups 30061 to 30063: the effects of her Bond.'));
}
/* --- Black Swan (Season 1): the Revelation Cards of her Fortunetelling Room --- */
function cards(en){
  return h('div',null,intro(en),simpleTable(['Card','Cost','Effect','SelectCondition','ID'],enhancements(30021).map(r=>[h('span',null,imgEl(r.IconPath,'','thumb'),plainText(r.EnhanceName)),r.Cost?fmt(r.Cost):h('span',{class:'mute'},'–'),small(description(r.EnhanceDesc,r.EffectParamList||[])),small(r.SelectCondition||''),id(r.ID)])),
  h('p',{class:'small mute'},'GridFightEnhance, group 30021: the effect of her Bond. The table does not say what Cost is paid in.'));
}
/* changes to other characters' skills (cwModify, made from GridFightSpecialModify), values counted from 1 like the #N of a
   skill's text */
const OP={Add:'+',Mul:'×',Set:'='},SIDE={FrontSkill:'On-Field',BESkill:'Off-Field',ServantSkill:'memosprite'};
const changes=(list1,season)=>simpleTable(['Character','Skill','Change','Skill IDs'],list1.map(r=>[roleLink(r.Role),h('span',null,plainText(r.SkillName)||'skill',h('span',{class:'mute small'},' '+(SIDE[r.Type]||r.Type))),
  r.Indexs.map((n,i)=>[i?', ':'','value '+n+' '+(OP[r.Ops[i]]||r.Ops[i])+' '+fmt(r.Values[i])]),h('td',{class:'mono small'},r.SkillIDs.join(', '))]));
/* --- Aeon ★ Aha (Season 2): THEIR Miracles, before and after the 7-Cost version makes them ascend; the choice at max star;
   what THEIR Eidolon 2 changes; what equipment does on Aha --- */
function miracles(en,season){
  const goods=kindEnts('goods').filter(e=>e.cw.tab==='miracles'||e.cw.tab==='miracles7').sort(kindOrder),up=goods.filter(e=>e.cw.tab==='miracles7'),seen=new Set(goods.map(e=>e.cw.upper).filter(Boolean));
  const cell=e=>e?[h('td',null,costText(e)),small(goodsText(e))]:[h('span',{class:'mute'},'–'),null],name=e=>h('button',{class:'link',title:'ID '+e.id,onclick:()=>openCw(e)},e.label);
  const mod=rows('cwModify').filter(r=>r.By.includes(en.id)),max=rows('cwAhaMax'),eq=rows('cwAhaEquip').filter(r=>r.ElationEquipDesc&&richText(r.ElationEquipDesc)!==undefined&&cwById(r.ID));
  return h('div',null,intro(en),h('h3',{class:'plothead'},'Miracles'),h('div',{class:'small mute'},'In the Store from the 4-Cost Aha on; with the 7-Cost Aha they ascend (GridFightSpecialGoods, groups 2 and 3). For Gold Coins.'),
    simpleTable(['Name','Cost','Effect','Ascended: cost','Ascended: effect'],[...goods.filter(e=>e.cw.tab==='miracles').map(e=>{const u=e.cw.upper&&kindById('goods',e.cw.upper);return [u&&u.label!==e.label?h('span',null,name(e),h('span',{class:'mute small'},' ascended: ',name(u))):name(e),...cell(e),...cell(u)]}),
      ...up.filter(e=>!seen.has(e.id)).map(e=>[name(e),...cell(null),...cell(e)])]),
    max.length?[h('h3',{class:'plothead'},'At max star'),simpleTable(['Name','Effect'],max.map(r=>[plainText(r.Name),small(description(r.Desc,r.ParamList||[]))])),h('p',{class:'small mute'},'GridFightAhaMaxStar.')]:null,
    mod.length?[h('h3',{class:'plothead'},'With Aha’s Eidolon 2'),h('div',{class:'small mute'},'Values of other characters’ skills it sets (GridFightSpecialModify, condition AvatarRank '+[...new Set(mod.map(r=>r.Rank))].join(', ')+').'),changes(mod,season)]:null,
    eq.length?h('details',{class:'plothead'},h('summary',null,'Equipment on Aha ('+eq.length+')'),h('div',{class:'small mute'},'What equipment additionally does when Aha wears it (GridFightElationEquip); '+(rows('cwAhaEquip').length-eq.length)+' more have values but no text.'),
      simpleTable(['Equipment','On Aha'],eq.map(r=>[chip(r.ID),small(description(r.ElationEquipDesc,r.ParamList||[]))]))):null);
}
/* --- Cyrene (Season 1): her Poems, and what each stack of "Epic of Chrysos" adds to the Chrysos Heirs' skills --- */
function poems(en,season){
  const mod=rows('cwModify').filter(r=>r.By.includes(en.id));
  return h('div',null,intro(en),h('h3',{class:'plothead'},'Cyrene’s Poems'),h('div',{class:'small mute'},'GridFightSpecialGoods, group 1; for Gold Coins, one purchase per Node.'),goodsTable(kindEnts('goods').filter(e=>e.cw.tab==='poems').sort(kindOrder)),
    mod.length?[h('h3',{class:'plothead'},'Per stack of “Epic of Chrysos”'),h('div',{class:'small mute'},'What each stack adds to the Chrysos Heirs’ skills (GridFightSpecialModify; its run value is '+[...new Set(mod.map(r=>r.Key))].join(', ')+'). Value N is the N-th of the skill’s parameters, its text’s #N.'),changes(mod,season)]:null);
}

/* --- Bonds and a Voyage Companion --- */
/* a text whose values differ by star, written for each: 10%/20%/30%. lists: the parameters at each star */
function starText(hash,lists){
  const t=richText(hash);if(t===undefined)return null;
  const show=(v,pct)=>v===undefined?'–':fmt(pct?v*100:v)+(pct?'%':'');
  return descriptionText(String(t).replace(/#(\d+)(?:\[\w+\])?(%?)/g,(m,n,pct)=>{const vs=lists.map(l=>l[n-1]);return new Set(vs).size>1?vs.map(v=>show(v,pct)).join('/'):m}),lists[0]||[]);
}
const numbers=l=>(l||[]).map(x=>Number(val(x))),none=()=>h('span',{class:'mute'},'–');
/* what a reward holds, with the colour of its crystal ore */
const ORE={White:'White',Blue:'Blue',Glod:'Gold',Colorful:'Prismatic'};
const gives=(l,season)=>(l||[]).length?h('span',null,l.map((x,i)=>[i?h('br'):null,shownItem(x,season),x.orb?h('span',{class:'mute small'},' ('+(ORE[x.orb]||x.orb)+' ore)'):null])):none();
/* Beast Garden (Season 2): its chimeras, by star; seven grow to 3 stars and do more for one Chrysos Heir (DescRole) */
function chimeras(en,season){
  const l=rows('cwChimera'),by=[...new Set(l.map(r=>r.ID))].map(x=>l.filter(r=>r.ID===x).sort((a,b)=>a.Star-b.Star)),first=x=>x[0],lists=x=>x.map(r=>numbers(r.EffectParamList));
  const name=x=>h('td',null,imgEl(first(x).IconPath,'','thumb'),h('b',null,plainText(first(x).NameDesc)),first(x).FunDesc?h('div',{class:'mute small'},plainText(first(x).FunDesc)):null);
  const grow=by.filter(x=>x.length>1),single=by.filter(x=>x.length===1),more=rows('cwChimeraPool').filter(r=>r.Type!=='Chimera');
  return h('div',null,h('h3',{class:'plothead'},'Chimeras of a Chrysos Heir ('+grow.length+')'),h('div',{class:'small mute'},'Two of the same combine into one of a higher star. Values: 1★/2★/3★ (GridFightChimeraInfo). At most one of each at 3★ (LimitNum).'),
    simpleTable(['Chimera','Effect','Chrysos Heir','With them','ID'],grow.map(x=>[name(x),small(starText(first(x).Desc,lists(x))),small(roleLink(first(x).RoleID)),small(starText(first(x).DescRole,lists(x))),id(first(x).ID)])),
    h('h3',{class:'plothead'},'Others ('+single.length+')'),h('div',{class:'small mute'},'One star, at most one of each.'),
    simpleTable(['Chimera','Effect','ID'],single.map(x=>[name(x),small(starText(first(x).Desc,lists(x))),id(first(x).ID)])),
    more.length?h('p',{class:'small'},h('span',{class:'k'},'Also in the recruitment pool: '),more.map((r,i)=>[i?', ':'',r.Type==='Gold'?shownItem({t:'gold',n:r.Param},season):chip(r.Param)]),from('GridFightChimeraShopPool')):null);
}
/* Wolf Hunt (Season 1): what the Borisin becomes as it gains Experience (GridFightTraitBonus: Enhance names the form in
   GridFightMazeBuffEnhance, TraitMemberPropertyRatio the factor on the members' Strength) */
function evolutions(en){
  const own=rows('cwTraitBonus').filter(r=>r.ID===en.cw.effect),at=r=>r.BonusThreshold||0,forms=own.filter(r=>r.BonusType==='Enhance').sort((a,b)=>at(a)-at(b)),info=new Map(rows('cwEvolution').map(r=>[r.ID,r]));
  const listed=new Set((en.cw.abilities||[]).flatMap(a=>[a.name,...a.more]));
  return h('div',null,h('div',{class:'small mute'},'The Experience each form needs, and what the members’ On/Off-Field Strength from this Bond is multiplied by from then on (GridFightTraitBonus, GridFightMazeBuffEnhance).'),
    simpleTable(['Level','Experience','Form','Effect','Strength','Battle ability'],forms.map((r,i)=>{const x=info.get(numbers(r.TraitBonusParamList)[0])||{},k=own.find(y=>y.BonusType==='TraitMemberPropertyRatio'&&at(y)===at(r));
      return [String(i+1),fmt(at(r)),h('b',null,plainText(x.EnhanceName)||'–'),small(x.EnhanceDesc?description(x.EnhanceDesc,x.ParamList||[]):null),k?'×'+fmt(Number(val(k.TraitBonusParamList[0]))):none(),small(x.AbilityName?listed.has(x.AbilityName)?abilityLink(en,x.AbilityName):defLink(x.AbilityName):null)]})));
}
/* GridFightPrayQuest rows as a table; the same quest under several IDs is one line */
function quests(list1,season,cost){
  const given=new Map(rows('cwGives').filter(r=>r.Of==='trial').map(r=>[r.ID,r])),by=new Map();
  for(const r of list1){const g=given.get(r.ID)||{},k=[r.PrayTitle,r.PrayDesc,r.PrayPriceDesc].map(x=>x?richText(x):'').join('|')+JSON.stringify([g.Accept,g.Finish]);if(!by.has(k))by.set(k,{r,g,ids:[]});by.get(k).ids.push(r.ID)}
  const l=[...by.values()],once=l.some(x=>x.g.Accept),text=(r,f)=>r[f]?description(r[f],r.AcceptEffectParamList&&r.AcceptEffectParamList.length?r.AcceptEffectParamList:r.EffectParamList||[]):null;
  return simpleTable(['Name','Task',cost?'Cost':null,once?'Given at once':null,'Reward','ID'].filter(Boolean),l.map(({r,g,ids})=>[h('td',null,h('b',null,plainText(r.PrayTitle)||'–')),small(text(r,'PrayDesc')),...(cost?[small(text(r,'PrayPriceDesc'))]:[]),...(once?[small(g.Accept?gives(g.Accept,season):null)]:[]),small(g.Finish?gives(g.Finish,season):g.Accept?null:none()),h('td',{class:'mono small'},ids.join(', '))]));
}
const UNKNOWN_REWARD='“bonus N”: a reward by its number only; these numbers are in no table of the game data.';
/* Holy Grail of Destiny (Season 1): its Wish Trials, and the Curse Trials ("better rewards and higher difficulty": the rows
   of type FateBlack, the ones with a cost) */
function trials(en,season){
  const l=rows('cwTrial'),part=(type,title,note,cost)=>{const x=l.filter(r=>r.PrayType===type);return x.length?[h('h3',{class:'plothead'},title+' ('+x.length+')'),h('div',{class:'small mute'},note),quests(x,season,cost)]:null};
  return h('div',null,h('div',{class:'small mute'},'GridFightPrayQuest. The Bond’s levels offer them in turn: a first Wish Trial, then a Curse Trial, a third and a final one. '+UNKNOWN_REWARD),
    part('FateWhite','Wish Trials','PrayType FateWhite.',false),part('FateBlack','Curse Trials','PrayType FateBlack (taken to be the Curse Trials: these have a cost).',true));
}
/* Ashwolf (Voyage Companion): the assignments of its effects */
function assignments(en,season){
  const l=rows('cwTrial').filter(r=>r.PrayType==='PetPal'&&(en.row.EffIDList||[]).includes(palQuest(r.ID))),effs=new Map(rows('cwPalEff').map(r=>[r.ID,r]));
  return h('div',null,h('div',{class:'small mute'},'GridFightPrayQuest, by the effect each is numbered after. '+UNKNOWN_REWARD+' Those of “Backstage Tea Break” name no reward in the table.'),
    [...new Set(l.map(r=>palQuest(r.ID)))].map(e=>{const x=effs.get(e)||{};return [h('h3',{class:'plothead'},'Effect '+e),x.Desc?h('div',{class:'small'},description(x.Desc,x.EffectParamList||[])):null,x.SimpleDesc&&x.SwitchDesc?h('div',{class:'small mute'},description(x.SwitchDesc,x.EffectParamList||[])):null,quests(l.filter(r=>palQuest(r.ID)===e),season,false)]}));
}
/* what a Bond gives at given amounts of what it collects (GridFightTraitBonus). The names are from the Bonds' texts; for
   Cosmic Scholar that it is the "DNA" of its remarks is inferred */
const AMOUNT={10121:['“Moonlight Essence”',''],10030211:['“Wishpower”',''],10031:['“DNA”',' That these amounts are the “DNA” of the Bond’s remarks is inferred.']};
function rewards(en,season){
  const l=rows('cwGives').filter(r=>r.Of==='bonus'&&r.ID===en.cw.effect).sort((a,b)=>a.At-b.At),[what,note]=AMOUNT[en.cw.effect]||['the Bond’s points',''];
  const v=en.cw.of&&rows('cwSubTrait').find(x=>x.ID===en.cw.of);
  return h('div',null,h('div',{class:'small mute'},(v?plainText(v.SubTraitName)+'. ':'')+'What it gives once you have collected this much '+what+' (GridFightTraitBonus).'+note),
    simpleTable(['Amount','Crystal ore'],l.map(r=>[fmt(r.At),h('td',null,gives(r.Gives,season))])));
}

export {goodsOverview, goodsText, goodsWhy, costText, storeName, tableName, roleTablePage, tableLink, tableRole};
