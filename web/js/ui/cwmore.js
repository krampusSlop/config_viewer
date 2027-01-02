/* Currency Wars pages for Bonds, Investment Strategies, Investment Environments, Voyage Companions, Opponents, Affixes
   and Items (user, 2026-12-12): landing pages (#/cw/bonds, …), entry pages
   (#/cw/bond/ID, …), their tables on the search page. Model: core/cwmore.js; the section's other pages: ui/cw.js. */
import {S} from '../core/state.js';
import {need} from '../core/remote.js';
import {rows, text, keyText, richText, richKeyText} from '../core/text.js';
import {val, stem} from '../core/decode.js';
import {STORE_BOND, affixRow, affixBuffsLeft, SEASON1_CAMPS, KIND, KIND_ABILITIES, PLANES, BOND_TYPE, opponentEnemies} from '../core/cwmore.js';
import {ALL_SEASONS, cwSeasons, tabOf, seasonName, kindEnts, kindById, cwById, roleById, roleEnts, plotEnts, equipEnts, cwSeason, inSeason, seasonOf, COST_TABS, TAB_NAME} from '../core/cw.js';
import {versionOf} from '../core/classify.js';
import {h, fmt, list} from './dom.js';
import {imgEl} from './images.js';
import {tableData, monsterLink, elementName} from './format.js';
import {openEntity} from './text.js';
import {abilitiesTab, showDef} from './ability.js';
import {render} from './app.js';
import {ADVANTAGE_HEAD, advantageCells, advantageHome, advantageOverview} from './cwadvantages.js';
import {itemLink} from './items.js';
import {hasItems} from '../core/items.js';
import {goodsOverview, goodsText, goodsWhy, costText, storeName, tableLink, tableName, roleTablePage} from './cwtables.js';
import {shownId, openVersion, VERSION_NAME, versionsText, openCw, openAbility, defLink, description, descriptionText, plainText, chip, roleLink, plotChip, from, plural, cwText, stat, showGroup, filterBy, capital, seasonTag, seasonCell} from './cw.js';

/* the source table of each kind, for notes */
const TABLE={servant:'AvatarServantConfig, GridFightServantStar, GridFightBackServant',bond:'GridFightTraitBasicInfo',strategy:'GridFightAugment',environment:'GridFightPortalBuff',companion:'GridFightPetPal',opponent:'GridFightCamp',affix:'GridFightAffixConfig',item:'GridFightForge, GridFightGamePlayResource',goods:'GridFightSpecialGoods, GridFightTrailblazeGoods, GridFightJadeUniqueTrait',npc:'GridFightNpcConfig',advantage:'GridFightTalent, GridFightSeasonTalent'};
const tabName=(k,tab)=>(KIND[k].tabs.find(([t])=>t===tab)||[])[1]||tab;
/* Bonds, Voyage Companions and Items by their own order (core/cwmore.js: cw.order), the rest by ID */
const kindOrder=(a,b)=>(a.cw.order??1e9)-(b.cw.order??1e9)||a.id-b.id;
const QUALITY_NAME={Prismatic:'Prismatic',Gold:'Golden',Silver:'Silver'};
const planeName=n=>(PLANES.find(([p])=>p===n)||[])[1]||'Plane '+n;
const planesText=l=>l.length?l.map(planeName).join(', '):'none listed';
/* a link to an entry of one of these kinds */
function kindLink(k,id,label){
  const e=kindById(k,id);if(!e)return h('span',{class:'missing',title:'Not in '+TABLE[k]},label||String(id));
  return h('button',{class:'link',title:KIND[k].one+' '+id,onclick:()=>openCw(e)},imgEl(e.icon,'','thumb'),label||e.label);
}
const links=(ids,make)=>ids.map((id,i)=>[i?', ':'',make(id)]);
/* a character by its character ID (AvatarID) in a season: the season's Currency Wars character (the version the index
   lists), else the Currency Wars character of that ID, else the Viewer's character */
function avatarLink(avatar,season,star){
  const l=roleEnts().filter(e=>e.cw.avatar===avatar&&inSeason(e,season)),e=l.find(x=>x.cw.main)||l[0]||roleById(avatar);
  const tail=star?h('span',{class:'mute small'},' '+star+'★'):null;
  if(e)return h('span',null,h('button',{class:'link',title:'Currency Wars character '+e.id+(inSeason(e,season)?'':' (Season '+e.cw.seasons.join(', ')+')'),onclick:()=>openCw(e)},imgEl(e.icon,'','thumb'),e.label),tail);
  const c=S.ents.find(x=>x.group==='Characters'&&x.id===avatar);
  return c?h('span',null,h('button',{class:'link',title:'Its page in the Viewer (no Currency Wars character of this ID)',onclick:()=>openEntity(c)},c.label),tail):h('span',{class:'missing'},'character '+avatar);
}
const facts=()=>{const out=[],f=(k,v)=>{if(v!==undefined&&v!==''&&v!==null)out.push(h('dt',null,k),h('dd',null,v))};return [out,f]};
const flag=x=>x===undefined?h('span',{class:'mute'},'not set'):String(x);
const levelConfig=r=>r&&r.JsonPath?h('span',null,h('span',{class:'mono'},stem(r.JsonPath)+'.json'),h('span',{class:'mute small'},' (not in the game data)')):undefined;
const params=l=>(l||[]).length?h('span',{class:'mono'},list(l)):undefined;
/* as in the line below a page's title: Season 2; nothing if the data gives none */
const seasonsLabel=en=>en.cw.seasons.length?(en.cw.seasons.length>1?'Seasons ':'Season ')+en.cw.seasons.join(', '):null;
const seasonsText=en=>en.cw.seasons.length?en.cw.seasons.join(', '):h('span',{class:'mute'},'every season (the data gives none)');
/* the equipment and items a text names (<gridfightinfo type=item id=…>) */
function itemsNamed(...hashes){
  const ids=new Set();
  for(const x of hashes){const t=x?richText(x):undefined;if(t)for(const m of String(t).matchAll(/<gridfightinfo\b[^>]*\btype=item\b[^>]*\bid=(\d+)/gi))ids.add(+m[1])}
  return [...ids];
}
/* a Bond remark's text. With a ParamSource its values are the Bond's level's, not its TraitRemarkParamList: TraitMazeBuff,
   the level's stage buff (GridFightTraitMazebuff ParamList); TraitMazeBuffPlus, GridFightTraitMazebuffPlus BEParamList.
   The game writes <layerparam format=N> as that value at every level, e.g. 200/200/200/400 SPD (user's screenshot of
   Xianzhou Fleet, 2026-12-12); a plain #N that differs between the levels is written the same way here */
const REMARK_SOURCE={TraitMazeBuff:['cwTraitBuff','ID','ParamList'],TraitMazeBuffPlus:['cwTraitBuffPlus','MazebuffID','BEParamList']};
function remarkText(x,layers){
  const t=richText(x.TraitRemark),src=REMARK_SOURCE[x.ParamSource];
  if(t===undefined||!src)return description(x.TraitRemark,x.TraitRemarkParamList||[]);
  const [kind,key,field]=src,byId=new Map(rows(kind).map(r=>[r[key],r])),lists=layers.map(l=>((byId.get(l.MazebuffID)||{})[field]||[]).map(v=>Number(val(v))));
  const at=n=>lists.map(l=>l[n-1]),show=(v,pct)=>v===undefined?'–':fmt(pct?v*100:v)+(pct?'%':'');
  return descriptionText(String(t).replace(/<layerparam\s+format=(\d+)(%?)>/gi,(m,n,pct)=>at(n).map(v=>show(v,pct)).join('/'))
    .replace(/#(\d+)(?:\[\w+\])?(%?)/g,(m,n,pct)=>{const vs=at(n);return new Set(vs).size>1?vs.map(v=>show(v,pct)).join('/'):m}),lists[0]||[]);
}

/* ----- landing pages ----- */
const INTRO={
  servant:()=>'The memosprites of the season’s characters, one per character. On-Field, a character’s servant is the one of the normal game; for some, Currency Wars gives it skills of its own at each star. Off-Field, it is a Battle Event of its own with its own skills.',
  bond:(all,season)=>'The Bond Index has two tabs, Faction Bond and School Bond (user); GridFightSeasonTraitShow lists the Bonds it shows. In the index’s order (TraitSortPriority; user). Other Bonds: a single character’s (Unique) and Plot Armor’s, which the index leaves out.',
  strategy:()=>'By quality, as the game names them (Golden is “Gold” in the data). Plane of Appearance: ChapterLimitList; an empty one means all three planes. The search page filters by quality and Plane of Appearance.',
  environment:()=>'The index’s one tab, All Investment Environments; one of the season’s is left out of it (IfInBook not set). Starting supplies: everything a run starts with in it, but for what Gold Blessing and Sustained Combat of the Advantage Layout add.',
  companion:all=>'In the order of GridFightPetPal Sort.'+(l=>l.length?' '+l.map(e=>e.label).join(', ')+(l.length>1?' have':' has')+' no description and no effects; the index leaves such ones out (in version 4.7 the user counted 11 there).':'')(all.filter(e=>e.cw.tab==='palother'))+' The data gives Voyage Companions no season: they are listed in the season their images are filed under (Season2), which is inferred.'+(x=>x.length?' With a battle ability: '+x.map(e=>e.label).join(', ')+'.':'')(all.filter(e=>(e.cw.abilities||[]).length)),
  opponent:(all,season)=>'The Opponent Index: the season’s opponents with IfRandomEnabled (inferred: in version 4.7 the user counted 20, as many as had it), by ID; the game puts the ones you have met first.'+(l=>l.length?' '+l.map(e=>e.label).join(', ')+' had it only in '+[...new Set(l.flatMap(e=>e.cw.seasons))].map(seasonName).join(', ')+'.':'')(all.filter(e=>e.cw.tab==='opp'&&!e.row.IfRandomEnabled))+(l=>l.length?' Reward Nodes: '+plural(l.length,'opponent','opponents')+' that '+(l.length>1?'are':'is')+' not in that pool; that they are the enemies of Reward Nodes is inferred (their pages say how).':'')(all.filter(e=>e.cw.tab==='oppreward'))+' Each page lists its Boss Enemy, Elite Enemies and Normal Enemies (GridFightMonster MonsterTier) and the boss’s story.',
  affix:(all,season)=>{
    const seasons=(season===ALL_SEASONS?cwSeasons().reverse():[season]).filter(s=>all.some(e=>e.cw.seasons.includes(s))),gone=l=>l.filter(e=>versionOf(e.row.__file)).length;
    /* a season's pool: the version its table is from, if not the current one */
    const say=s=>{const l=all.filter(e=>e.cw.seasons.includes(s)&&!isGone(e,s)),v=l.length&&(l[0].cw.rowOf||{})[s];
      return 'Season '+s+'’s are those of '+(v?'version '+v+', the last of that season, with its values'+(gone(l)?'; '+gone(l)+' of them are not in the current table any more':'')
        :s!==1?'the current table':'the current table without those that came with Season 2. What it had of its own, and its values, are in the table of version 4.6, which the data folder does not have')};
    return 'In the game one tab, All Affixes. The data gives Affixes no season: '+seasons.map(say).join('. ')+'.'+(all.some(e=>seasons.some(s=>isGone(e,s)))?' Not in pool: the season’s table had them in an earlier version and has them no more, so they should not appear in a run (inferred). The game’s index leaves them out too: in version 4.8 it had 52, as many as the table (user).':'');
  },
  item:()=>'Not in the game’s Equipment Index: the items that let you choose one of several things (GridFightForge), by the game’s type, and the resources of a run. Resources have no season in the data: Plot Armor’s and the Trailblaze Store’s are listed in Season 2, which brought both, the others in every season.',
  goods:()=>'What the special stores of a run sell, by store: each belongs to a Bond (and, but for the Trailblaze Store, to its character, whose page has the same list on a tab of its own). The seasons are the Bonds’.',
  npc:()=>'The members of a squad that are not characters. The data says which Investment Environment or Voyage Companion brings one; for Investment Strategies it is told from names and descriptions, as the NPC’s page says. The seasons are those of what brings it.',
};
/* mixed: groups together in one list (the search page), so a Store Item's store needs a column, and every entry's seasons
   (user, 2026-12-12: "in the advanced search, add the season column in CW wherever it's missing") */
function kindTable(k,items,matched,mixed){
  const head={servant:['Name','Character','On-Field / Off-Field','Different from the normal game','ID'],bond:['Name','Levels','Members','ID'],strategy:['Name','Quality','Plane of Appearance','Description','ID'],environment:['Name','Description','Starting supplies','ID'],
    companion:['Name','Description','Effects','ID'],opponent:['Name','Boss Enemy','Seasons','ID'],affix:['Name','Description','ID'],item:['Name','Type','Description','ID'],goods:['Name',...(mixed?['Store']:[]),'Cost','Effect','ID'],npc:['Name','Description','Comes from','ID'],advantage:['Name',...ADVANTAGE_HEAD]}[k];
  /* an Advantage's ID stands with its name, as in the links to it: several share a name */
  const ids=head.includes('ID'),seasons=mixed&&!head.includes('Seasons');if(seasons)head.splice(ids?head.indexOf('ID'):head.length,0,'Seasons');
  const cells=e=>{
    if(k==='servant')return [h('td',null,roleLink(e.id)),h('td',null,versionsText(e)),h('td',null,e.cw.own.length?e.cw.own.map(v=>VERSION_NAME[v]).join(', '):h('span',{class:'mute'},'no'))];
    const r=e.row||{};
    if(k==='bond'){const season=seasonOf(e);return [h('td',null,(e.cw.layers||[]).join(' / ')),h('td',null,String(bondMembers(e,season).length))]}
    if(k==='strategy')return [h('td',null,QUALITY_NAME[r.Quality]||r.Quality||''),h('td',null,planesText(e.cw.planes)),h('td',{class:'small'},r.HexDesc?description(r.HexDesc,r.EffectParamList||[]):null)];
    if(k==='environment')return [h('td',{class:'small'},r.PortalBuffDesc?description(r.PortalBuffDesc,r.EffectParamList||[]):null),h('td',{class:'small'},suppliesCell(e))];
    if(k==='companion')return [h('td',{class:'small'},r.Desc?description(r.Desc,[]):null),h('td',null,String((r.EffIDList||[]).length))];
    if(k==='opponent'){const b=opponentEnemies(e,seasonOf(e)).boss;return [h('td',null,b.length?links([...new Map(b.map(x=>[plainText((rows('monster').find(m=>m.MonsterID===x.id)||{}).MonsterName)||x.id,x.id])).values()],monsterLink):h('span',{class:'mute'},'none')),h('td',null,seasonCell(e))]}
    if(k==='goods')return [...(mixed?[h('td',{class:'small'},storeName(e))]:[]),h('td',null,costText(e)),h('td',{class:'small'},goodsText(e))];
    if(k==='npc')return [h('td',{class:'small'},r.NpcDesc?description(r.NpcDesc,[]):null),h('td',null,npcFrom(e))];
    if(k==='advantage')return advantageCells(e);
    if(k==='item')return [h('td',{class:'nw'},itemType(e)),h('td',{class:'small'},itemText(e))];
    const x=affixRow(e,seasonOf(e))||{};return [h('td',{class:'small'},x.AffixDesc?description(x.AffixDesc,x.EffectParamList||[]):null,isGone(e,seasonOf(e))?h('div',{class:'mute'},'Last in version '+versionOf(x.__file)):null)];
  };
  return h('table',null,h('thead',null,h('tr',null,[...head,matched?'Matched':null].filter(Boolean).map(x=>h('th',null,x)))),
    h('tbody',null,items.map(x=>{const e=x.e||x;return h('tr',{class:[x.exact?'idmatch':null,k==='advantage'&&!mixed&&e.row.IsImportant?'cwpart':null].filter(Boolean).join(' ')||null},h('td',{class:ids?null:'nw'},h('button',{class:'link',title:'ID '+shownId(e),onclick:()=>openCw(e)},imgEl(e.icon,'','thumb'),e.label),
      e.sub&&k!=='servant'&&k!=='npc'?h('span',{class:'mute small'},' '+e.sub):null,mixed?null:seasonTag(e)),...cells(e),seasons?h('td',null,seasonCell(e)):null,ids?h('td',{class:'mono nw'},String(shownId(e))):null,matched?h('td',{class:'mute small'},x.why):null)})));
}
function kindHome(k){
  if(k==='advantage')return advantageHome();
  const K=KIND[k],season=cwSeason(),all=kindEnts(k).filter(e=>inSeason(e,season));
  if(!all.length)return h('div',null,h('h2',null,K.title),h('p',{class:'mute'},'No '+K.many+' in '+seasonName(season)+'.'));
  const parts=K.tabs.map(([tab,name])=>[tab,name,all.filter(e=>tabOf(e)===tab).sort(kindOrder)]).filter(x=>x[2].length);
  return h('div',null,h('h2',null,K.title),
    h('p',{class:'mute'},plural(all.length,K.one,K.many)+' in '+seasonName(season)+' ('+TABLE[k]+')'+(k==='servant'||k==='npc'?'':': '+parts.map(([,name,l])=>l.length+' '+name).join(', '))+'. '+INTRO[k](all,season),' ',h('button',{class:'link',onclick:()=>filterBy({show:k})},'Filter them on the search page'),'.'),
    parts.map(([tab,name,l])=>[h('h3',{class:'plothead'},name+' ('+l.length+')',' ',h('button',{class:'link small',onclick:()=>showGroup(tab)},'in the sidebar')),kindTable(k,l)]),k==='affix'?buffsLeft():null);
}
/* the stage buffs of Affixes that no Affix here has (core/cwmore.js affixBuffs) */
function buffsLeft(){
  const [open,none]=affixBuffsLeft(kindEnts('affix'),n=>need('defs').defs.has(n));
  return open.length||none.length?h('p',{class:'small mute'},open.length?['Stage buffs of no Affix here (GridFightAffixMazebuff): ',open.map((b,i)=>[i?', ':'',b.ID+' ',defLink(b.InBattleBindingKey),(b.ParamList||[]).length?' '+list(b.ParamList):'']),'. ']:null,
    none.length?plural(none.length,'other names an ability','others name abilities')+' of no file of the game data: '+none.map(b=>b.ID).join(', ')+'.':null):null;
}

/* ----- entry pages ----- */
function kindPage(en){
  const k=en.cw.kind,K=KIND[k],season=seasonOf(en),head=h('div',{class:'head'}),pic=imgEl(k==='bond'?en.row.IconPath||en.icon:en.icon,en.label,'portrait');if(pic)head.append(pic);
  head.append(h('div',null,h('h2',null,en.label),h('div',{class:'mute small'},[K.one,tabName(k,tabOf(en))!==K.one?tabName(k,tabOf(en)):null,en.sub||null,
    seasonsLabel(en)].filter(Boolean).join(' · '))));
  /* some Bonds and a Voyage Companion have a special table too (ui/cwtables.js) */
  const special=tableName(en),keys=[['overview','Overview'],...(KIND_ABILITIES.has(k)?[['abilities','Abilities']]:[]),...(special?[['table',special]]:[])],tab=keys.some(([t])=>t===S.tab)?S.tab:'overview';
  const tabs=keys.length>1?h('div',{class:'tabs',role:'tablist'},keys.map(([t,l])=>h('button',{class:tab===t?'on':'',role:'tab','aria-selected':String(tab===t),onclick:()=>{S.tab=t;render()}},l))):null;
  const body=tab==='abilities'?kindAbilities(en):tab==='table'?roleTablePage(en,season):{bond:bondOverview,strategy:strategyOverview,environment:environmentOverview,companion:companionOverview,opponent:opponentOverview,affix:affixOverview,item:itemOverview,goods:goodsOverview,npc:npcOverview,advantage:advantageOverview}[k](en,season);
  return h('div',null,head,tabs,body);
}
function kindAbilities(en){
  /* Investment Strategies: linked through their parameters (core/cwmore.js strategyAbilities), noted like Plot Armor's */
  if(en.cw.kind==='strategy')return (en.cw.abilities||[]).length?abilitiesTab(en):h('div',{class:'note'},'No battle ability is linked to this Investment Strategy: its parameters name no stage buff (GridFightAugmentMazebuff). What it does in a run is in its level config'+(en.row&&en.row.JsonPath?', '+stem(en.row.JsonPath)+'.json':'')+', which is not in the game data.');
  if(en.cw.kind==='goods'&&!(en.cw.abilities||[]).length)return h('div',{class:'note'},'No battle ability: '+(en.cw.tab==='trail'?'only the Trailblaze Store’s items of Type MazeBuff have one.':en.cw.tab==='market'?'the black market sells things, not effects.':'its parameters name no stage buff (GridFightEhanceMazebuff). What it does is in its level config, '+stem(en.row.JsonPath||'')+'.json, which is not in the game data.'));
  if(en.cw.kind==='advantage'&&!(en.cw.abilities||[]).length)return h('div',{class:'note'},'No battle ability is linked to this Advantage: none of the few stage buffs for Advantages (GridFightTalentMazebuff) is known to be its. What it does is in its level config'+(en.row&&en.row.JsonPath?', '+stem(en.row.JsonPath)+'.json':'')+', which is not in the game data.');
  if(en.cw.kind==='companion'&&!(en.cw.abilities||[]).length)return h('div',{class:'note'},'No battle ability: none of its effects, and no option of their Tea Break events, has the ID of a stage buff among its parameters. What they do is in their level configs (GridFightPetPalEff JsonPath), which are not in the game data.');
  if(!(en.cw.abilities||[]).length)return h('div',{class:'note'},'No stage ability: '+(en.cw.kind==='bond'?'the stage buffs of its levels (GridFightTraitMazebuff) name none (InBattleBindingKey is empty), and no ability is named after its ID.':'no stage buff (GridFightAffixMazebuff) has its name or its values. What it does is outside of battle.')+(en.row&&en.row.JsonPath?' Its level config, '+stem(en.row.JsonPath)+'.json, is not in the game data.':''));
  return h('div',null,h('p',{class:'small mute'},'#ADF_1, #ADF_2, … are the parameters of the stage buff that starts the ability, so they show as numbers. Other inputs are named values that are set in battle and show as names.'),abilitiesTab(en));
}
/* --- Bonds --- */
const bondMembers=(en,season)=>roleEnts().filter(e=>inSeason(e,season)&&(e.row.TraitList||[]).includes(en.id)).sort((a,b)=>a.cw.cost-b.cw.cost||a.id-b.id);
const ACTIVATION={GreaterEqualThan:'at least as many members as the level',Equal:'exactly as many members as the level'};
/* a level's text as the game writes it: the stat line (PropertyDesc), then the text of its stage buff (BuffDesc), e.g.
   "20% On-Field/Off-Field Strength. 3 point(s) of "Wishpower"." (user's screenshot, 2026-12-12); many levels have only one
   of the two. Each has values of its own, so the buff's #N move up behind the stat line's */
function levelText(l,b){
  const own=l.PropertyParamList||[],a=l.PropertyDesc?richText(l.PropertyDesc):undefined,t=b&&b.BuffDesc?richText(b.BuffDesc):undefined;
  if(a===undefined&&t===undefined)return null;
  return descriptionText([a,t===undefined?undefined:String(t).replace(/(<[^>]*>)|#(\d+)/g,(m,tag,n)=>tag||'#'+(+n+own.length))].filter(x=>x!==undefined).join(' '),[...own,...(b&&b.ParamList||[])]);
}
const bondLayers=id=>rows('cwTraitLayer').filter(x=>x.TraitID===id).sort((a,b)=>a.Layer-b.Layer);
/* the levels of a Bond or of one of its versions: members needed, quality, text and stats */
function bondLevels(layers){
  const buffs=new Map(rows('cwTraitBuff').map(x=>[x.ID,x]));
  return layers.map(l=>{const b=buffs.get(l.MazebuffID),t=levelText(l,b),stats=[...(l.TraitMemberPropertyList||[]).map(p=>['members',p]),...(l.AllMemberPropertyList||[]).map(p=>['squad',p])];
    return h('article',{class:'skill'},h('h4',null,plural(l.Layer,'member','members'),l.Quality?h('span',{class:'mute small'},' · '+l.Quality):null,h('span',{class:'mute small sid'},' · buff '+l.MazebuffID)),
      t||h('div',{class:'mute small'},b&&b.BuffDesc?'No text: its BuffDesc ('+val(b.BuffDesc)+') is not in the TextMap.':'No text.'),
      stats.length?h('div',{class:'small'},stats.map(([who,p],i)=>[i?h('br'):null,h('span',{class:'k'},who==='members'?'Members: ':'Squad: '),stat(p)])):null,
      b&&(b.ParamList||[]).length?h('div',{class:'small mute'},'ParamList: ',h('span',{class:'mono'},list(b.ParamList))):null)});
}
const LEVELS_NOTE='Members needed (Layer), quality, the level’s text (GridFightTraitLayer PropertyDesc, then GridFightTraitMazebuff BuffDesc) and stats.';
/* the version of a Bond on its page (S.cwVersion, version= in the address): the first unless another was picked */
const bondVersion=en=>{const l=en.cw.versions||[],v=S.cwVersion[en.key];return l.includes(v)?v:l[0]};
function bondOverview(en,season){
  const r=en.row||{},out=h('div'),show=rows('cwTraitShow').find(x=>x.TraitID===en.id&&x.SeasonID===season);
  /* its versions, as the game's index shows them: a tab each, with its own effect and levels */
  const subs=(en.cw.versions||[]).map(id=>rows('cwSubTrait').find(x=>x.ID===id)).filter(Boolean),sub=subs.find(x=>x.ID===bondVersion(en));
  if(r.TraitBaseDesc)out.append(h('div',{class:'cap'},sub?'Description':'Bond Basic Effect'),description(r.TraitBaseDesc,r.BaseDescParamList||[]));
  const layers=bondLayers(en.id);
  if(sub){
    const own=bondLayers(sub.ID);
    out.append(h('div',{class:'row versions bondversions',role:'group','aria-label':'Version'},subs.map(x=>{const on=x===sub;return h('button',{class:on?'on':'','aria-pressed':String(on),title:'ID '+x.ID,onclick:()=>{if(!on){S.cwVersion[en.key]=x.ID;render()}}},plainText(x.SubTraitName)||'Version '+x.ID)})),
      h('h3',{class:'plothead'},plainText(sub.SubTraitName)||'Version '+sub.ID,h('span',{class:'mute small'},' '+own.map(l=>l.Layer).join(' / ')+' · ID '+sub.ID)));
    if(sub.TraitBaseDesc)out.append(h('div',{class:'cap'},'Bond Basic Effect'),description(sub.TraitBaseDesc,sub.BaseDescParamList||[]));
    out.append(h('div',{class:'cap'},'Bond Level Effects'),h('div',{class:'small mute'},LEVELS_NOTE),...bondLevels(own));
    /* Phantasmoon Games' own levels only repeat its name */
    if(layers.length)out.append(h('details',null,h('summary',null,'The Bond’s own levels ('+layers.map(l=>l.Layer).join(' / ')+')'),bondLevels(layers)));
  }else if(layers.length)out.append(h('h3',{class:'plothead'},'Bond Level Effects'),h('div',{class:'small mute'},LEVELS_NOTE),...bondLevels(layers));
  /* Astropolis Merchant Guild: its effects go by the number of 3-star members, not by level (GridFightTraitAstropolis) */
  const guild=en.id===100602?rows('cwAstropolis'):[];
  if(guild.length)out.append(h('h3',{class:'plothead'},'By the number of 3-star members'),h('div',{class:'small mute'},'GridFightTraitAstropolis.'),h('table',null,h('tbody',null,guild.map(x=>h('tr',null,h('td',{class:'nw'},fmt(x.ThreeStarNum)),h('td',{class:'mute small'},x.TraitQuality||''),h('td',null,description(x.DetailDesc,x.EffectParamList||[])))))));
  /* remarks (GridFightTraitRemark): more text, some only once a member or level is there (ConditionType) */
  const remarks=rows('cwTraitRemark').filter(x=>x.ID===en.id).sort((a,b)=>(a.TextOrder||0)-(b.TextOrder||0));
  if(remarks.length)out.append(h('h3',null,'Remarks'),h('div',{class:'small mute'},'GridFightTraitRemark, in TextOrder. Values like 200/200/200/400 are those of each level in turn; [name]: a value from the run.'),
    ...remarks.map(x=>h('article',{class:'skill'},remarkText(x,layers),
      h('div',{class:'small mute'},[x.Position?'Position '+x.Position:null,x.ConditionType?'ConditionType '+x.ConditionType+((x.ConditionParamList||[]).length?' '+list(x.ConditionParamList):''):null,x.Format?'Format '+x.Format:null,x.ParamSource?'ParamSource '+x.ParamSource:null,x.IsInBook?null:'IsInBook not set'].filter(Boolean).join(' · ')))));
  const [list1,f]=facts();
  f('ID',String(en.id));
  f('Bond Index',show?h('span',null,tabName('bond',en.cw.tab),from('GridFightSeasonTraitShow, Priority '+show.Priority+'; TraitSortPriority '+r.TraitSortPriority)):h('span',null,'not listed',from(r.TraitType==='Unique'?'a Unique Bond: TraitType Unique':r.TraitType==='Spotlight'?'a Plot Armor Bond: TraitType Spotlight':'not in GridFightSeasonTraitShow')));
  f('TraitType',r.TraitType?h('span',null,r.TraitType,from(BOND_TYPE[r.TraitType]||'')):h('span',{class:'mute'},'not set (Faction Bonds have none)'));
  f('Activation',r.ActivationType?h('span',null,ACTIVATION[r.ActivationType]||r.ActivationType,from('ActivationType '+r.ActivationType)):undefined);
  const members=bondMembers(en,season);
  f('Members',members.length?h('span',null,members.map((e,i)=>[i?', ':'',h('button',{class:'link',title:'Currency Wars character '+e.id,onclick:()=>openCw(e)},imgEl(e.icon,'','thumb'),e.label),h('span',{class:'mute small'},' '+e.cw.cost)]),from('characters of Season '+season+' with it in TraitList; cost after the name')):h('span',{class:'mute'},'no character of Season '+season));
  const plots=plotEnts().filter(p=>p.row.TraitID===en.id);
  f('Plot Armor',plots.length?h('span',null,links(plots.map(p=>p.id),plotChip),from('TraitID of GridFightSpotLight')):undefined);
  const bes=r.BEIDList||[],beEnt=id=>S.ents.find(x=>x.group==='Battle Events'&&x.id===id);
  f('Battle Events',bes.length?h('span',null,bes.map((id,i)=>{const b=beEnt(id);return [i?', ':'',b?h('button',{class:'link',title:'Its page in the Viewer',onclick:()=>openEntity(b)},b.label+' ('+id+')'):String(id)]}),from('BEIDList')):undefined);
  f('Stage ability',(en.cw.abilities||[]).length?h('button',{class:'link mono',onclick:()=>showDef(null)},en.cw.abilities.map(a=>a.name).join(', ')):undefined);
  /* its store, and the tables of its characters (ui/cwtables.js) */
  const stores=Object.keys(STORE_BOND).filter(t=>STORE_BOND[t]===en.id),withTable=members.filter(e=>e.cw.main&&e.cw.table&&r.TraitType==='Unique');
  f('Store',stores.length?h('span',null,stores.map((t,i)=>[i?', ':'',h('button',{class:'link',title:'Its group in the sidebar',onclick:()=>showGroup(t)},tabName('goods',t))]),' · ',h('button',{class:'link',onclick:()=>openCw(null,false,'goods')},'Store Items page')):undefined);
  f('Table',en.cw.table||withTable.length?h('span',null,[...(en.cw.table?[en]:[]),...withTable].map((e,i)=>[i?', ':'',tableLink(e)])):undefined);
  f('Quests',show?h('span',{class:'mono small'},list([...(show.QuestList||[]),...(show.StandardQuestList||[])])):undefined);
  f('Search key',r.TraitSearchKey?h('span',{class:'mono'},r.TraitSearchKey):undefined);
  f('Seasons',seasonsText(en));
  out.append(h('dl',{class:'facts'},list1),tableData([['GridFightTraitBasicInfo row',r],['GridFightSeasonTraitShow row',show],...(sub?[['GridFightSubTraitBasicInfo row '+sub.ID,sub]]:[])]));
  return out;
}
/* --- Investment Strategies --- */
function strategyOverview(en,season){
  const r=en.row||{},out=h('div'),remark=rows('cwAugmentRemark').find(x=>x.AugmentID===en.id);
  if(r.HexDesc)out.append(h('div',{class:'cap'},'Description'),description(r.HexDesc,r.EffectParamList||[]));
  if(remark&&remark.AugmentRemark)out.append(h('div',{class:'cap'},'Remark ',h('span',{class:'nm mute small'},'(GridFightAugmentRemark; [name]: a value from the run)')),description(remark.AugmentRemark,[]));
  const [l,f]=facts();
  f('ID',String(en.id));
  f('Quality',h('span',null,QUALITY_NAME[r.Quality]||r.Quality,from('Quality '+r.Quality)));
  f('Plane of Appearance',h('span',null,planesText(en.cw.planes),from((r.ChapterLimitList||[]).length?'ChapterLimitList':'ChapterLimitList is empty: every plane, as the game shows it')));
  const same=kindEnts('strategy').filter(x=>x!==en&&x.row.CategoryID===r.CategoryID&&inSeason(x,season)).sort((a,b)=>a.id-b.id);
  f('CategoryID',r.CategoryID!==undefined?h('span',null,String(r.CategoryID),same.length?h('details',{class:'small'},h('summary',{class:'mute'},plural(same.length,'other strategy','other strategies')+' of Season '+season+' with it'),h('div',null,links(same.map(x=>x.id),id=>kindLink('strategy',id)))):null):undefined);
  f('Bonds',(r.AugmentGameRefTrait||[]).length?h('span',null,links(r.AugmentGameRefTrait,id=>kindLink('bond',id)),from('AugmentGameRefTrait')):undefined);
  const items=itemsNamed(r.HexDesc);
  f('Equipment and items named',items.length?h('span',null,links(items,id=>chip(id))):undefined);
  const npcs=npcsOf('strategy',en.id),named=kindEnts('npc').filter(n=>(n.cw.maybe||[]).includes(en.id)),
    names=l=>links([...new Set(l.map(n=>n.label))],n=>h('button',{class:'link',onclick:()=>openCw(null,false,'npc')},n));
  f('NPCs',npcs.some(n=>n.cw.from.some(x=>x.how==='copy'&&x.id===en.id))?h('span',null,names(npcs),from('a copy of the one you have, along with all its equipment, confirmed in game'))
    :npcs.length?h('span',null,links(npcs,n=>kindLink('npc',n.id)),from('told from names and descriptions, see their pages'))
    :named.length?h('span',null,names(named),from('the data does not say which of the '+named.length+' with that name')):undefined);
  f('Search key',r.AugmentSearchKey?h('span',{class:'mono'},r.AugmentSearchKey):undefined);
  f('IsOCEffective',flag(r.IsOCEffective));
  f('Level config (JsonPath)',levelConfig(r));
  f('Parameters (EffectParamList)',params(r.EffectParamList));
  f('Seasons',seasonsText(en));
  out.append(h('dl',{class:'facts'},l),h('div',{class:'small mute'},(en.cw.abilities||[]).length?'The Abilities tab shows the battle ability linked to it (inferred from its parameters; its level config is not in the game data).':'No battle ability is linked to it (see the Abilities tab).'),
    tableData([['GridFightAugment row',r],['GridFightAugmentRemark row',remark]]));
  return out;
}
/* --- Investment Environments --- */
/* one thing an environment gives (core/cwmore.js bonusItems, environmentSupplies): equipment, a character, or another kind of bonus */
function shownItem(x,season){
  const n=x.n||x.note?h('span',{class:'mute small'},(x.n?' ×'+fmt(x.n):'')+(x.note?' ('+x.note+')':'')):null,row=what=>x.bonus?'GridFightBasicBonusPoolV2 row '+x.bonus+': '+what:null;
  if(x.t==='either')return h('span',null,x.of.map((l,i)=>[h('b',null,i?' or ':'either '),l.map((y,j)=>[j?' + ':'',shownItem(y,season)])]),n);
  if(x.t==='npc')return h('span',null,kindLink('npc',x.id),n);
  if(x.t==='text')return h('span',null,x.text,n);
  if(x.t==='item')return h('span',null,chip(x.id),n);
  if(x.t==='role')return h('span',null,avatarLink(x.id,season,x.star),n,x.type&&x.type!=='SpecificAvatar'?h('span',{class:'mute small'},' ('+x.type+')'):null);
  if(x.t==='gold')return h('span',{title:'GridFightBasicBonusPoolV2 row 1 (no BonusType): Gold Coins, as the quest “Claim the 99 Gold Coins” (7310139) grants 99 of it'},kindEnts('item').some(e=>e.cw.coin)?kindLink('item',kindEnts('item').find(e=>e.cw.coin).id):'Gold Coin',n);
  if(x.t==='res')return h('span',null,kindLink('item',x.id),n);
  if(x.t==='cwrole')return h('span',null,roleLink(x.id),x.star?h('span',{class:'mute small'},' '+x.star+'★'):null,n);
  if(x.t==='equipcat')return h('span',{title:row('RandomEquipByCategory '+x.cat)},'random '+(plainText((rows('cwCategory')[x.cat-1]||{}).CategoryName)||'equipment of type '+x.cat),n);
  if(x.t==='random')return h('span',{title:row('RandomAvatar '+[x.cost,x.star].join(', '))},(x.some?'':'random ')+x.cost+'-Cost Character',x.star?h('span',{class:'mute small'},' '+x.star+'★'):null,n);
  if(x.t==='other')return h('span',{class:'small',title:'GridFightBasicBonusPoolV2 row '+x.bonus},h('span',{class:'mono'},x.type==='none'?'bonus '+x.bonus:x.type),
    h('span',{class:'mute'},' ('+[x.type==='none'?'no BonusType':null,x.param!==undefined?'BonusTypeParam '+x.param:null,x.params?'BonusTypeParamList '+list(x.params):null].filter(Boolean).join(', ')+')'),n);
  return h('span',{class:'missing',title:'Not in GridFightBasicBonusPoolV2 or GridFightCombinationBonus'},'bonus '+x.id);
}
/* the supplies a run starts with in an environment (core/cwmore.js environmentSupplies, suppliesTable): what it gives itself, the
   normal ones unless its own are there in their place, and the wrench of the rank. Without what two Advantages add (user) */
function suppliesOf(e,season){
  const s=rows('cwSupplies'),normal=s.find(r=>r.Of==='normal');
  return {own:e.cw.supplies||[],normal:e.cw.whole||!normal?[]:normal.Items,list:normal&&normal.List,wrench:s.filter(r=>r.Of==='wrench'&&r.SeasonID===season),later:e.cw.later||[]};
}
/* a reward the game data only has a number for (Talent Reserve's 30000) stays that number (user) */
const supply=(x,season)=>x.t==='unknown'?h('span',{class:'missing',title:'Reward '+x.id+': only its number is in the game data, not what it is'},String(x.id)):shownItem(x,season);
const wrenchText=l=>h('span',null,l.map((w,i)=>[i?' (from rank '+(plainText(w.Rank)||w.Level)+' on: ':'',chip(w.Item),i?')':'']));
/* all of it in every row (user, 2026-12-20, of a table that left out what all rows had in common: "why didnt you put everything in the table") */
function suppliesCell(e){
  const season=seasonOf(e),x=suppliesOf(e,season),line=(l,cls,lead,tail)=>l.length?h('div',{class:cls},lead,l.map((y,i)=>[i?', ':'',supply(y,season)]),tail):null;
  return [line(x.own),line(x.normal,null,null,e.cw.picks?h('span',{class:'mute'},' (not if that environment has its own in their place, like an Index Funds)'):null),x.wrench.length?h('div',null,wrenchText(x.wrench)):null,line(x.later,'mute','Later: ')];
}
function environmentOverview(en,season){
  const r=en.row||{},out=h('div'),remark=rows('cwPortalRemark').find(x=>x.PortalID===en.id);
  if(r.PortalBuffDesc)out.append(h('div',{class:'cap'},'Description'),description(r.PortalBuffDesc,r.EffectParamList||[]));
  if(remark&&remark.PortalRemark)out.append(h('div',{class:'cap'},'Remark ',h('span',{class:'nm mute small'},'(GridFightPortalRemark; [name]: a value from the run)')),description(remark.PortalRemark,[]));
  /* characters by character ID: in Season 2 that is not the Currency Wars ID (1221 Yunli is 122102) */
  const x=suppliesOf(en,season),whole=en.cw.whole,shown=(r.ShowBonusIDList||[]).length,[sl,sf]=facts(),lines=(xs,source)=>h('span',null,xs.map(y=>h('div',null,supply(y,season))),h('div',{class:'mute small'},source));
  sf('From this environment',x.own.length?lines(x.own,whole?'In place of the normal supplies. '+(shown?'ShowBonusIDList '+whole+'.':'GridFightCombinationBonus '+whole+', inferred: no table names that list, but it fits the description.')
    :shown?'ShowBonusIDList '+list(r.ShowBonusIDList)+(en.cw.said?', as many as its description says.':'.'):en.cw.said?'From its description.':'ShowNpcIDList '+list(r.ShowNpcIDList)+'.'):undefined);
  sf('Normal supplies',x.normal.length?lines(x.normal,(en.cw.picks?'Not if that environment has its own in their place, like an Index Funds (assumed). ':'')+'GridFightCombinationBonus '+x.list+', as seen in game. How often each side of the “or” comes up is not in the data.'):undefined);
  sf('By rank',x.wrench.length?h('span',null,wrenchText(x.wrench),h('div',{class:'mute small'},'GridFightDivisionStage.')):undefined);
  sf('Given later',x.later.length?lines(x.later,'DelayedShowBonus '+list(r.DelayedShowBonus||[])+'.'):undefined);
  const adds=[1031,1081].map(id=>kindById('advantage',id)).filter(Boolean);
  if(sl.length)out.append(h('h3',{class:'plothead'},'Starting supplies'),h('dl',{class:'facts'},sl),adds.length?h('p',{class:'small mute'},'Not counted: what ',adds.map((e,i)=>[i?' and ':'',kindLink('advantage',e.id)]),' of the Advantage Layout add.'):'');
  const [l,f]=facts();
  f('ID',String(en.id));
  f('Investment Environment Index',r.IfInBook?'All Investment Environments':h('span',null,'not listed',from('IfInBook not set')));
  const npcs=(r.ShowNpcIDList||[]).map(id=>rows('cwNpc').find(x=>x.ID===id)||{ID:id});
  f('Shows NPC',npcs.length?h('span',null,npcs.map((n,i)=>[i?h('br'):null,kindLink('npc',n.ID),n.NpcDesc?h('span',{class:'small'},': ',description(n.NpcDesc,[])):null]),from('ShowNpcIDList: GridFightNpcConfig')):undefined);
  f('Bonds',(r.PortalGameRefTrait||[]).length?h('span',null,links(r.PortalGameRefTrait,id=>kindLink('bond',id)),from('PortalGameRefTrait')):undefined);
  const items=itemsNamed(r.PortalBuffDesc);
  f('Equipment and items named',items.length?h('span',null,links(items,id=>chip(id))):undefined);
  f('IsOCEffective',flag(r.IsOCEffective));
  const trotters=kindEnts('opponent').find(x=>x.cw.portal===en.id);
  f('Enemies of its Reward Nodes',trotters?h('span',null,kindLink('opponent',trotters.id),from('inferred, see its page')):undefined);
  f('Level config (JsonPath)',levelConfig(r));
  f('Parameters (EffectParamList)',params(r.EffectParamList));
  f('Seasons',seasonsText(en));
  out.append(h('dl',{class:'facts'},l),tableData([['GridFightPortalBuff row',r],['GridFightPortalRemark row',remark]]));
  return out;
}
/* --- NPCs (core/cwmore.js npcEntities) --- */
const npcsOf=(kind,id,effect)=>kindEnts('npc').filter(n=>n.cw.from.some(x=>x.kind===kind&&x.id===id&&(effect===undefined||x.effect===effect)));
/* for the tables. Two sources of the same name (Owlbert, Emissary of Emblems, a strategy of each season) with their seasons */
const npcFrom=e=>{
  const l=[...new Map(e.cw.from.map(x=>[x.kind+x.id,x])).values()],of=x=>kindById(x.kind,x.id),same=x=>l.filter(y=>of(y).label===of(x).label).length>1;
  const parts=[l.every(x=>x.how==='copy')?h('span',{class:'mute'},'not known'):null,...l.map(x=>h('span',null,kindLink(x.kind,x.id),x.how==='copy'?from('a copy'):same(x)?from(seasonsLabel(of(x))):null)),
    ...(e.cw.maybe||[]).map(id=>h('span',null,h('span',{class:'mute'},'perhaps '),kindLink('strategy',id)))].filter(Boolean);
  return links(parts,x=>x);
};
const NPC_HOW={list:()=>'From the data: the environment’s ShowNpcIDList has this NPC.',effect:()=>'From the data: the effect’s first parameter is this NPC’s ID, and both have the same name.',
  name:()=>'Told from the name: the strategy has it, and no other NPC is called that.',text:x=>'Told from the two descriptions, as the data does not name the NPC: '+x.why+'.',
  copy:()=>'Duplicates the one you have, along with all its equipment (confirmed in game).'};
function npcOverview(en){
  const r=en.row||{},out=h('div'),[l,f]=facts();
  if(r.NpcDesc)out.append(h('div',{class:'cap'},'Description'),description(r.NpcDesc,[]));
  /* what brings it, with its own description: a companion's is that of the effect */
  const says=x=>{const s=x.kind==='companion'?rows('cwPalEff').find(e=>e.ID===x.effect):(kindById(x.kind,x.id)||{}).row,t=s&&(x.kind==='companion'?s.SwitchDesc:x.kind==='strategy'?s.HexDesc:s.PortalBuffDesc);return t?description(t,s.EffectParamList||[]):null};
  const known=en.cw.from.some(x=>x.how!=='copy');
  out.append(h('h3',{class:'plothead'},'Comes from'),known?'':h('p',{class:'mute'},'Not known: the data does not say, and no description was found that fits.'),
    ...en.cw.from.map(x=>h('section',{class:'note'},h('div',null,kindLink(x.kind,x.id),h('span',{class:'mute small'},' '+[KIND[x.kind].one+(x.effect?', effect '+x.effect:''),seasonsLabel(kindById(x.kind,x.id))].filter(Boolean).join(' · '))),says(x),h('div',{class:'mute small'},NPC_HOW[x.how](x)))));
  const maybe=en.cw.maybe||[];
  if(maybe.length)out.append(h('p',{class:'small mute'},known?'Perhaps also from ':'Perhaps from ',links(maybe,id=>kindLink('strategy',id)),maybe.length>1?', which bring a ':', which brings a ',en.label+'; the data does not say which one.'));
  f('ID',String(en.id));
  f('Position',r.PositionRegion?h('span',null,{Back:'Off-Field',Front:'On-Field'}[r.PositionRegion]||r.PositionRegion,from('PositionRegion '+r.PositionRegion)):undefined);
  f('NpcType',r.NpcType!==undefined?String(r.NpcType):undefined);
  /* only the quests of a season it is in: the furbos' type is also the Voyage Companions', who came later */
  const quests=rows('cwNpcQuest').filter(q=>q.NpcType===r.NpcType&&(!q.Seasons.length||q.Seasons.some(s=>inSeason(en,s))));
  f('Counts for quests',quests.length?h('div',null,quests.map(q=>h('div',null,description(q.QuestTitle,q.Params.map(v=>v===null?undefined:{Value:v})),h('div',{class:'mute small'},'Quest '+q.QuestID+', which counts NpcType '+r.NpcType,
    q.Seasons.length?[', in ',h('button',{class:'link',onclick:()=>{S.cwSeason=q.Seasons[0];openCw(null,false,'profit')}},'Expected Profit'),' of Season '+q.Seasons.join(', ')]:null,'.')))):undefined);
  f('Seasons',en.cw.seasons.length?h('span',null,en.cw.seasons.join(', '),from('those of what brings it')):h('span',null,'every season',from('the data gives it none')));
  out.append(h('dl',{class:'facts'},l),tableData([['GridFightNpcConfig row',r]]));
  return out;
}
/* --- Voyage Companions --- */
function companionOverview(en){
  const r=en.row||{},out=h('div'),effs=new Map(rows('cwPalEff').map(x=>[x.ID,x])),book=rows('cwPalBook').filter(x=>x.PetPalID===en.id);
  if(r.Desc)out.append(h('div',{class:'cap'},'Description'),description(r.Desc,[]));
  /* effects, as GridFightPetPalEffHandBook groups them: category (CategoryDesc), group (GroupDesc), effects */
  const eff=id=>{const x=effs.get(id);if(!x)return h('div',{class:'missing'},'Effect '+id+': not in GridFightPetPalEff');
    return h('div',{class:'small paleff'},h('span',{class:'mono mute'},id+' '),x.SwitchDesc?description(x.SwitchDesc,x.EffectParamList||[]):null,
      x.AddDesc?h('div',{class:'mute'},description(x.AddDesc,x.EffectParamList||[])):null,
      h('div',{class:'mute'},[(x.EffectParamList||[]).length?'EffectParamList '+list(x.EffectParamList):null,x.JsonPath?stem(x.JsonPath)+'.json (not in the game data)':null,x.IsOCEffective?'IsOCEffective':null].filter(Boolean).join(' · ')),leadsTo(en,x))};
  const cats=[...new Set(book.map(x=>x.CategoryID))],inBook=new Set(book.flatMap(x=>x.PetPalEffList||[]));
  if(cats.length)out.append(h('h3',{class:'plothead'},'Effects'),h('div',{class:'small mute'},'Grouped as GridFightPetPalEffHandBook groups them (category, then group); each effect’s text is its SwitchDesc (GridFightPetPalEff). The boxes below the effects open: they hold what the parameters (EffectParamList) lead to. The level configs named here (JsonPath) are in no version of the game data, so more than that is not known. The numbers after a Tea Break option are mostly a reward’s number, how many, and the squad HP it costs.'),
    ...cats.map(c=>{const g=book.filter(x=>x.CategoryID===c);return h('article',{class:'skill palcat'},h('h4',null,plainText(g[0].CategoryDesc)||'Category '+c),
      ...g.map(x=>h('div',{class:'palgroup'},h('div',null,h('b',null,description(x.GroupDesc,[]))),...(x.PetPalEffList||[]).map(eff))))}));
  const rest=(r.EffIDList||[]).filter(id=>!inBook.has(id));
  if(rest.length)out.append(h('h3',{class:'plothead'},'Other effects'),...rest.map(eff));
  const [l,f]=facts();
  f('ID',String(en.id));
  f('Voyage Companion Index',en.cw.tab==='pal'?h('span',null,'#'+(kindEnts('companion').filter(x=>x.cw.tab==='pal').sort(kindOrder).indexOf(en)+1),from('Sort '+r.Sort)):h('span',null,'not counted',from('no description and no effects')));
  f('Effects',String((r.EffIDList||[]).length));
  f('Seasons',en.cw.seasons.length?h('span',null,en.cw.seasons.join(', '),from('inferred from its image paths (…/Season2/…); the data gives none')):h('span',{class:'mute'},'none known'));
  out.append(h('dl',{class:'facts'},l),tableData([['GridFightPetPal row',r]]));
  return out;
}
/* what the parameters of a Voyage Companion's effect lead to, where the data says so: events of the Backstage Tea Break with their
   options, assignments, a treasury, an item, the companion as an NPC, a battle ability (core/cwmore.js companionAbilities).
   Below the effect, indented, in a box that says what is in it (user, 2026-12-22, from screenshots of two layouts: "collapsible
   and indented"). A box the reader opened is open again when they come back to the page */
const palOpen=new Set();
const numbers=l=>(l||[]).map(p=>Number(val(p))),ownTab=(tab,label)=>h('button',{class:'link',onclick:()=>{S.tab=tab;S.def=null;render()}},label);
const battle=(en,of)=>{const l=(en.cw.abilities||[]).filter(of);return l.length?h('div',null,h('span',{class:'mute'},'Battle ability: '),l.map((a,i)=>[i?', ':'',h('button',{class:'link mono',title:'Open it on the Abilities tab',onclick:()=>openAbility(en,a.name)},a.name)])):null};
function leadsTo(en,x){
  const l=numbers(x.EffectParamList),events=l.map(n=>rows('cwTeaEvent').find(e=>e.ID===n)).filter(Boolean),mine=events.filter(e=>!e.PetPalID||e.PetPalID===en.id),others=events.filter(e=>!mine.includes(e));
  /* an event and an assignment can have the same number (10800401): in an effect it is the event */
  const trials=l.filter(n=>!events.some(e=>e.ID===n)&&rows('cwTrial').some(r=>r.PrayType==='PetPal'&&r.ID===n)),treasury=l.length===1&&rows('cwTreasury').find(r=>r.ID===l[0]),items=l.filter(n=>cwById(n)||kindById('item',n)),npc=npcsOf('companion',en.id,x.ID)[0];
  /* [what it is, in the heading, its line or lines] */
  const fight=battle(en,a=>a.effect===x.ID&&!a.option),parts=[
    npc?['NPC',h('div',null,h('span',{class:'mute'},'It appears in the run as an NPC: '),kindLink('npc',npc.id),h('span',{class:'mute'},' '+npc.id+(plainText(npc.row.NpcDesc)?': “'+plainText(npc.row.NpcDesc)+'”':'')))]:null,items.length?[(items.length>1?'Items: ':'Item: ')+items.map(n=>(cwById(n)||kindById('item',n)).label).join(', '),h('div',null,h('span',{class:'mute'},'Item: '),items.map((n,i)=>[i?', ':'',shownItem({t:'item',id:n})]))]:null,
    treasury?['Treasury: '+(plainText(treasury.TreasuryTitle)||treasury.ID),h('div',null,h('span',{class:'mute'},'Opens: '),plainText(treasury.TreasuryTitle)||'treasury '+treasury.ID,h('span',{class:'mute'},' (GridFightTreasuryInfo '+treasury.ID+'; what it holds is not in the data)'))]:null,
    trials.length?[plural(trials.length,'assignment','assignments'),h('div',null,h('span',{class:'mute'},'One of its '),ownTab('table','assignments'),h('span',{class:'mute'},': '+trials.join(', ')))]:null,fight?['Battle ability',fight]:null,
    mine.length?[plural(mine.length,'Tea Break event','Tea Break events')+': '+[...new Set(mine.map(e=>plainText(e.EventCardTitle)||e.ID))].join(', '),mine.map(e=>teaEvent(en,e))]:null,
    others.length?[plural(others.length,'event of other Voyage Companions','events of other Voyage Companions'),h('div',{class:'tea'},h('span',{class:'mute'},'Events of other Voyage Companions: '),[...new Set(others.map(e=>e.PetPalID))].map((id,i)=>[i?', ':'',kindLink('companion',id),h('span',{class:'mute'},' ('+others.filter(e=>e.PetPalID===id).map(e=>e.ID).join(', ')+')')]))]:null].filter(Boolean);
  if(!parts.length)return null;
  const k=en.id+' '+x.ID;
  return h('details',{class:'palmore',open:palOpen.has(k),ontoggle:e=>{if(e.target.open)palOpen.add(k);else palOpen.delete(k)}},h('summary',null,parts.map(p=>p[0]).join(' · ').replace(/^./,c=>c.toUpperCase())),parts.map(p=>h('div',null,p[1])));
}
/* an event of the Backstage Tea Break (GridFightBonfireEvent) and what one can choose there (GridFightBonfireEventOption) */
function teaEvent(en,e){
  const options=rows('cwTeaOption').filter(o=>o.EventID===e.ID);
  return h('div',{class:'tea'},h('div',null,h('span',{class:'mute'},'Tea Break event '),h('b',null,plainText(e.EventCardTitle)||''),h('span',{class:'mute mono'},' '+e.ID)),plainText(e.EventCardDesc)?h('div',{class:'mute'},plainText(e.EventCardDesc)):null,
    options.length?h('ul',null,options.map(o=>{
      const l=numbers(o.EffectParamList),trials=l.filter(n=>rows('cwTrial').some(r=>r.PrayType==='PetPal'&&r.ID===n));
      return h('li',null,h('b',null,plainText(o.Title)||'Option '+o.OptionID),': ',trials.length?['assignment '+trials.join(', ')+' (',ownTab('table','its details'),')']:[o.Desc?description(o.Desc,o.EffectParamList||[]):null,l.length?h('span',{class:'mute mono'},' '+list(o.EffectParamList)):null],
        battle(en,a=>a.option&&a.option[0]===e.ID&&a.option[1]===o.OptionID))})):h('div',{class:'mute'},'No options in GridFightBonfireEventOption.'));
}
/* --- Opponents --- */
function enemyRow(x){
  const m=rows('monster').find(r=>r.MonsterID===x.id),weak=m?m.StanceWeakList||[]:[];
  return h('div',null,monsterLink(x.id),weak.length?h('span',{class:'mute small'},' · weak to ',weak.map((w,i)=>[i?', ':'',elementName(w)])):null,h('span',{class:'mute small sid'},' · '+x.id+(x.tier!==undefined?', tier '+x.tier:'')));
}
/* which nodes of a run are Reward Nodes, if they are the same at every rank */
function rewardNodes(){
  const x=need('cwpage:gambit'),of=mode=>{const l=x?x.routes.filter(r=>x.ranks.some(k=>r.ids.includes(k.route[mode]))).map(r=>r.nodes.filter(n=>n.type==='Monster').map(n=>n.c+'-'+n.s).join(', ')):[];return new Set(l).size===1&&l[0]};
  const text=[['standard','a Standard Gambit'],['overclock','an Overclock Gambit']].map(([m,name])=>[of(m),name]).filter(([l])=>l).map(([l,name])=>'nodes '+l+' of '+name);
  return text.length?text.join('; '):'which nodes these are is on the pages of the gambits';
}
function opponentOverview(en,season){
  const r=en.row||{},out=h('div'),x=opponentEnemies(en,season);
  const block=(title,l,note)=>l.length?h('div',null,h('h3',null,title+(l.length>1?' ('+l.length+')':'')),note?h('div',{class:'small mute'},note):null,h('div',null,l.map(enemyRow))):'';
  out.append(h('p',{class:'small mute'},'Season '+season+': '+x.from+' MonsterList, by GridFightMonster MonsterTier (6 Boss Enemy, 3 Elite Enemy, 1 and 2 Normal Enemy).'+(x.boss.some(b=>b.tier===5)?' Both bosses appear in the same fight; the index’s screen shows the first.':'')),
    block('Boss Enemy',x.boss),block('Elite Enemy',x.elite),block('Normal Enemy',x.normal),en.cw.tab==='oppreward'?block('Trotters',x.tier4,'MonsterTier 4.'):'');
  const boss=x.boss[0]&&rows('monster').find(m=>m.MonsterID===x.boss[0].id);
  if(boss&&boss.MonsterIntroduction)out.append(h('div',{class:'cap'},'Story ',h('span',{class:'nm mute small'},'(the Boss Enemy’s MonsterIntroduction, MonsterConfig)')),description(boss.MonsterIntroduction,[]));
  const others=[...x.boss5,...(en.cw.tab==='oppreward'?[]:x.tier4),...x.other];
  if(others.length)out.append(h('details',{class:'small'},h('summary',{class:'cap'},'Not on the index’s screen ('+others.length+')'),
    h('div',{class:'mute'},'MonsterTier 5 (another version of the boss), 4, or no GridFightMonster row.'),h('div',null,others.map(enemyRow))));
  const [l,f]=facts();
  f('ID',String(en.id));
  f('Opponent Index',r.IfRandomEnabled?h('span',null,'listed',from('IfRandomEnabled')):SEASON1_CAMPS.has(en.id)?h('span',null,'listed in Season 1',from('IfRandomEnabled was set in every version from 3.7 to 4.6 and is not since 4.7, which brought Season 2; GridFightCampSeason still has a Season 2 row for it')):en.cw.tab==='opp'?h('span',null,'listed in '+en.cw.seasons.map(seasonName).join(', '),from('IfRandomEnabled is not set any more, which is taken to mean that the newest season is without it')):h('span',null,'not listed',from('IfRandomEnabled is not set')));
  /* Reward Nodes: how this is known is in core/cwmore.js opponentEntities */
  const portal=en.cw.portal&&kindById('environment',en.cw.portal);
  if(en.cw.tab==='oppreward')f('Appears in',h('span',null,portal?['The Reward Nodes of a run with the Investment Environment ',kindLink('environment',portal.id)]:['Reward Nodes: ',rewardNodes()],
    h('div',{class:'small mute'},'Inferred, from version 4.7: no table names the enemies of a node. Reward Nodes (GridFightNodeTemplate, NodeType Monster) have the codes 900 to 904, and the five opponents that are never picked at random share InitialRandomCode 9. '+(portal?'This one’s enemies are Trotters, '+(en.id===22?'faster than Updraft Capital’s (Sequence Trotter SPD 166 against 83), as that environment says.':'as that environment says; Updraft Ventures’ are the fast ones of Economic Hyperheat.'):'Which of the three Independent Ventures a node has is not in the data.'))));
  f('InitialRandomCode',r.InitialRandomCode!==undefined?String(r.InitialRandomCode):undefined);
  f('BattleAreaList',params(r.BattleAreaList));
  f('BossBattleArea',r.BossBattleArea!==undefined?String(r.BossBattleArea):undefined);
  f('Seasons',seasonsText(en));
  out.append(h('dl',{class:'facts'},l),tableData([['GridFightCamp row',r],['GridFightCampSeason row (Season '+season+')',rows('cwCampSeason').find(c=>c.CampID===en.id&&c.SeasonID===season)]]));
  return out;
}
/* --- Affixes --- */
/* out of a season's pool: only an earlier version of that season has it (core/cwmore.js) */
const isGone=(en,season)=>((en.cw.tabIn||{})[season]??en.cw.tab)==='affixgone';
function affixOverview(en,season){
  /* in a past season, the row of its last version */
  const r=affixRow(en,season)||{},version=versionOf(r.__file),last=versionOf(en.row.__file),gone=isGone(en,season),out=h('div'),buffs=(en.cw.abilities||[]).flatMap(a=>a.buffs).map(id=>rows('cwAffixBuff').find(x=>x.ID===id)||{ID:id,missing:true});
  if(r.AffixDesc)out.append(h('div',{class:'cap'},'Description'),description(r.AffixDesc,r.EffectParamList||[]));
  const [l,f]=facts();
  f('ID',String(en.id));
  f('Affix Index',gone?h('span',null,'Not in pool',from('its row is gone from the table of Season '+season+' after version '+version+'; that it no longer appears in a run is inferred from that')):'All Affixes');
  f('Version',version?h('span',null,version,from((gone?'the last one that has it':'the last of Season '+season)+': GridFightAffixConfig of that version'+(last&&!gone?'; no version after '+last+' has it':''))):undefined);
  f('Stage buffs',buffs.length?h('span',null,buffs.map((b,i)=>[i?h('br'):null,h('span',{class:'mono'},String(b.ID)),b.missing?h('span',{class:'missing'},' not in GridFightAffixMazebuff'):h('span',null,' → ',h('button',{class:'link mono',onclick:()=>showDef(null)},b.InBattleBindingKey||'no ability'),(b.ParamList||[]).length?h('span',{class:'mute small'},' ParamList '+list(b.ParamList)):null)]),from('GridFightAffixMazebuff; no table names it: how it was found is on the Abilities tab')):h('span',{class:'mute'},'none: it does nothing in battle'));
  f('Added to the battle by',buffs.length?h('span',null,levelConfig(r)||'nothing in the game data',h('div',{class:'small mute'},'An Affix’s level config gets no ID of a stage buff as a parameter, as those of Investment Strategies do; so it must be written in the file itself.')):undefined);
  /* 1006 to 1009: new values in 4.7, but the buffs still have the old ones */
  const had=buffs.flatMap(b=>b.ParamList||[]);
  f('Values',en.cw.link&&en.cw.link.values!=='now'&&list(r.EffectParamList)!==list(had)?h('span',{class:'missing'},'The text has '+list(r.EffectParamList)+', the stage buff '+list(had)+(en.cw.link.values?', which the text had in version '+en.cw.link.values:'')+'. Which one the game uses can only be seen in a run.'):undefined);
  f('RuleParamList',(r.RuleParamList||[]).length?h('span',null,params(r.RuleParamList),from('as it is: for many Affixes another one’s buff')):undefined);
  f('Level config (JsonPath)',levelConfig(r));
  f('Parameters (EffectParamList)',params(r.EffectParamList));
  for(const s of en.cw.seasons)if(s!==season){const x=affixRow(en,s);f('In Season '+s,list(x.EffectParamList)!==list(r.EffectParamList)?h('span',null,h('span',{class:'mono'},list(x.EffectParamList)),from('other values')):undefined)}
  f('Seasons',seasonsText(en));
  out.append(h('dl',{class:'facts'},l),tableData([['GridFightAffixConfig row'+(version?' ('+version+')':''),r],...buffs.filter(b=>!b.missing).map(b=>['GridFightAffixMazebuff row '+b.ID,b])]));
  return out;
}

/* --- Items --- */
const isForge=en=>en.row&&en.row.FuncType!==undefined,itemType=en=>isForge(en)?plainText(en.row.ForgeTypeDesc)||tabName('item',en.cw.tab):'Resource';
/* an item's description: GridFightForge ForgeDesc, the Gold Coin's ItemConfig ItemDesc, a resource's text key */
function itemText(en){
  const r=en.row||{};if(isForge(en))return r.ForgeDesc?description(r.ForgeDesc,[]):null;
  if(en.cw.coin)return r.ItemDesc?description(r.ItemDesc,[]):null;
  const t=richKeyText(r.Desc);return t?descriptionText(t,[]):null;
}
const itemPlain=en=>{const r=en.row||{};return isForge(en)?plainText(r.ForgeDesc):en.cw.coin?plainText(r.ItemDesc):(keyText(r.Desc)||'').replace(/<[^>]*>/g,'')};
/* what one is opened for: EquipNum things of its kind, one to choose. The data does not say which can come up, so the
   season's equipment of the type, or characters of the cost, are listed as a help */
const EQUIP_TAB={Basic:'basic',Craftable:'advanced',Radiant:'privileged',Emblem:'emblem'};
function itemChoice(en,season){
  const r=en.row,n=r.EquipNum;
  if(r.FuncType==='Equip'){const tab=EQUIP_TAB[r.EquipCategory],l=equipEnts().filter(e=>inSeason(e,season)&&e.cw.tab===tab).sort((a,b)=>a.id-b.id);return ['one of '+n+' pieces of '+(TAB_NAME[tab]||r.EquipCategory),tab,TAB_NAME[tab],l,e=>chip(e.id)]}
  if(r.FuncType==='Role'){const [cost,star]=r.ParamList||[],tab='cost'+cost,name=(COST_TABS.find(([t])=>t===tab)||[])[1]||cost+'-Cost Character',l=roleEnts().filter(e=>inSeason(e,season)&&e.cw.cost===cost).sort((a,b)=>a.id-b.id);return ['one of '+n+' '+cost+'-Cost characters'+(star?', '+star+'★':''),tab,name,l,e=>roleLink(e.id)]}
  return ['one of up to '+n+' Expert Advisors or Gold Coins',null,null,[],null];
}
const USE_KINDS=[...Object.keys(KIND).filter(k=>k!=='item'),'plot'];
function itemOverview(en,season){
  const r=en.row||{},out=h('div'),text1=itemText(en);
  if(text1)out.append(h('div',{class:'cap'},'Description'),text1);
  const [l,f]=facts();
  f('ID',en.cw.coin&&hasItems()?h('span',null,String(en.id)+' ',h('span',{class:'small'},'(',itemLink(en.id,'its page in the Viewer'),')')):String(en.id));
  f('Type',h('span',null,itemType(en),from(isForge(en)?'GridFightForge ForgeTypeDesc':en.cw.coin?'ItemConfig':'GridFightGamePlayResource')));
  if(isForge(en)){
    const [what,tab,name,list1,make]=itemChoice(en,season);
    f('Lets you choose',h('span',null,what,from('FuncType '+r.FuncType+', EquipCategory '+r.EquipCategory+', EquipNum '+r.EquipNum+', ParamList '+list(r.ParamList||[]))));
    f(name?'Season '+season+' '+name:'',name&&list1.length?h('details',null,h('summary',null,plural(list1.length,'entry','entries'),from('the season’s; which of them can come up is not in the data')),h('div',null,links(list1,make)),h('div',{class:'small'},h('button',{class:'link',onclick:()=>showGroup(tab)},'Show in the sidebar'))):undefined);
  }
  f('Equipment Index','not listed');
  f('Seasons',seasonsText(en));
  /* the entries that mention it (core/cwmore.js itemUses): this season's, and a count of the others' */
  const uses=en.cw.uses||[],label=k=>k==='plot'?'Plot Armor':KIND[k].title,ent=(k,id)=>k==='plot'?plotEnts().find(p=>p.id===id):kindById(k,id);
  for(const k of USE_KINDS){
    const ids=uses.filter(([x])=>x===k).map(([,id])=>id).sort((a,b)=>a-b);if(!ids.length)continue;
    const now=ids.filter(id=>{const e=ent(k,id);return e&&inSeason(e,season)}),rest=ids.filter(id=>!now.includes(id)),one=id=>k==='plot'?plotChip(id):kindLink(k,id);
    f(label(k),h('span',null,now.length?links(now,one):h('span',{class:'mute'},'none of Season '+season),from(k==='environment'?'shows it or names it':'names it'),
      rest.length?h('details',{class:'small'},h('summary',{class:'mute'},plural(rest.length,'entry','entries')+' of other seasons'),h('div',null,links(rest,one))):null));
  }
  const it=rows('cwItem').find(x=>x.ID===en.id);
  out.append(h('dl',{class:'facts'},l),tableData(isForge(en)?[['GridFightForge row',r],['GridFightItems row',it]]:[[en.cw.coin?'ItemConfig row':'GridFightGamePlayResource row',r]]));
  return out;
}

/* ----- search page: the kinds' text matches and filters (ui/cw.js cwSearchPage) ----- */
/* what a search text matched in an entry of these kinds, or null */
function kindWhy(e,q,has,inner,plainDesc){
  if(!q)return '';
  if(has(e.label))return 'name';if([shownId(e),e.id].some(x=>String(x).includes(q.toLowerCase())))return 'ID';if(e.sub&&has(e.sub))return (e.cw.kind==='servant'?'character ':'type ')+e.sub;
  const r=e.row||{},k=e.cw.kind,season=seasonOf(e);
  if(k==='strategy'){const n=QUALITY_NAME[r.Quality];if(has(n))return 'quality '+n;const p=e.cw.planes.map(planeName).find(has);if(p)return 'plane '+p}
  if(k==='bond'){const m=bondMembers(e,season).find(x=>has(x.label));if(m)return 'member '+m.label;
    const v=(e.cw.versions||[]).map(id=>plainText((rows('cwSubTrait').find(x=>x.ID===id)||{}).SubTraitName)).find(has);if(v)return 'version '+v}
  if(k==='environment'){const n=[...(e.cw.supplies||[]),...(e.cw.later||[])].map(x=>x.t==='item'?(cwById(x.id)||kindById('item',x.id)||{}).label:x.t==='role'?(roleEnts().find(c=>c.cw.avatar===x.id&&inSeason(c,season))||roleById(x.id)||{}).label:null).find(has);if(n)return 'gives '+n}
  if(k==='opponent'){const m=(r.MonsterList||[]).map(id=>{const x=rows('monster').find(y=>y.MonsterID===id);return x&&plainText(x.MonsterName)}).find(has);if(m)return 'enemy '+m}
  if(k==='npc')for(const x of e.cw.from){const l=(kindById(x.kind,x.id)||{}).label;if(has(l))return (x.how==='copy'?'copied by ':'comes from ')+l}
  const i=inner(e);if(i)return 'internal name '+i;
  const desc={bond:[r.TraitBaseDesc,r.BaseDescParamList],strategy:[r.HexDesc,r.EffectParamList],environment:[r.PortalBuffDesc,r.EffectParamList],companion:[r.Desc,[]],affix:[r.AffixDesc,r.EffectParamList],npc:[r.NpcDesc,[]],advantage:[r.EffectDesc,r.EffectParamList]}[k];
  if(k==='goods')return goodsWhy(e,has,plainDesc);
  if(k==='item'){if(has(itemType(e)))return 'type '+itemType(e);return has(itemPlain(e))?'description':null}
  if(desc&&has(plainDesc(desc[0],desc[1]||[])))return 'description';
  if(k==='companion'){const effs=new Map(rows('cwPalEff').map(x=>[x.ID,x]));if((r.EffIDList||[]).some(id=>{const x=effs.get(id);return x&&has(plainDesc(x.SwitchDesc,x.EffectParamList||[]))}))return 'effect'}
  return null;
}

export {shownItem, levelConfig, facts, flag, itemsNamed, TABLE, kindOrder, kindHome, kindPage, kindTable, kindWhy, kindLink, QUALITY_NAME, planeName};
