/* Items: every item of the game by ID, with its rarity, how many can be held, its texts and where to get it (user, 2026-12-22:
   "add an Item section to the viewer, it should have the rarities, max held, descriptions, ids etc."). Pages: ui/items.js.
   The game's item tables (ItemConfig, ItemConfigRelic, ItemConfigBook, …) have one layout, so they are one kind, "item", found by
   that layout (classify.js): a table a later version adds joins by itself. Together they are 5,600 rows and 4.6 MB, so the
   browser gets them in parts, each when a page needs it:
     items, text/<lang>/items   the index: what lists, search and links need, and the names
     text/<lang>/itemtexts      a text for each item, for the table on the search page
     item/<n>                   the rows, PIECE items each, with what belongs to them: where to get them, a relic's set, what a gift holds
     book/<n>                   the texts of readables, with their series (core/books.js)
   Other tables, by name (classify.js ITEM_TABLES): ItemPurpose (itemPurpose: the game's label of an item, "Rare currency"), InventoryTabData (itemTab: the
   tabs of the game's inventory), ItemComefrom (itemFrom; itemFromOld: rows an update removed, from the version folders), RelicConfig (relicItem: a relic's set), PlayerLevelConfig (playerLevel),
   StaminaSaleConfig (staminaSale: the refills of Trailblaze Power), TextJoinConfig and TextJoinItem (textJoin, textJoinItem: wordings
   the player chooses, see indexer.js fillIn), ItemUseData and ItemGiftPackData (itemUse, giftPack: what using an item gives), ItemComposeConfig
   and ItemComposeTag (compose, composeTag: the names of the kinds of food), and those of core/books.js. All of them are read by the build only (build-data.mjs BUILD_ONLY). */
import {S} from './state.js';
import {rows, text, keyText, wordings, noTags} from './text.js';
import {versionOf, newestFirst} from './classify.js';
import {gameName} from './entities.js';
import {need} from './remote.js';
import {questReader} from './cwseason.js';
import {stageFinder} from './farm.js';
import {neededBy} from './materials.js';

const PIECE=100;
/* the number of stars of a Rarity: ItemRarityConfig gives each its star picture (ItemRarityStar1.png to 5) */
const STARS={Normal:1,NotNormal:2,Rare:3,VeryRare:4,SuperRare:5};

/* ----- categories -----
   An item the game's inventory can show is in the category of its tab: the tab that lists its ItemSubType and has its
   InventoryDisplayTag (each item fits one tab at most), with the tab's own name and in the inventory's order. Currencies, points
   and EXP are items without being in the inventory, and come first. The rest goes by ItemSubType, else by ItemMainType, so a type
   that a later version adds has its place without an entry here. Names in English; only the tabs' are game text */
const BEFORE=[['currencies','Currencies',['Virtual']]];
const AFTER=[
  ['readables','Readables',['Book']],
  ['music','Music',['MusicAlbum']],
  ['characters','Characters',['AvatarCard']],
  ['eidolons','Eidolons',['Eidolon','AvatarExRankMaterial']],
  ['profile','Profile',['HeadIcon','HeadIconFrame','PersonalCard','Badge']],
  ['phone','Phone',['ChatBubble','PhoneTheme','PhoneCase']],
  ['outfits','Outfits',['PlayerOutfit','AvatarSkin','PamSkin']],
  ['stickers','Stickers',['TravelBrochurePaster']],
  ['decorations','Decorations',['TrainPartyDiyMaterial']],
  ['modes','Event and mode items',['Material','RogueMedal','ChessRogueDiceSurface']],
  ['usable','Other usable items',['Usable']],
  ['previews','Relic sets in reward previews',['Display']],
  /* only without InventoryTabData: the types that have a tab of their own */
  ['cones','Light Cones',['Equipment']],['relics','Relics',['Relic']],['missions','Mission items',['Mission']],['pets','Pets',['Pet']],
  ['other','Other',[]]];
const CATEGORY=new Map([...BEFORE,...AFTER].flatMap(([key,,types])=>types.map(t=>[t,key])));
/* the tabs of the normal inventory (Simulated Universe has one of its own), in its order */
const tabs=()=>rows('itemTab').filter(t=>t.DisplayInventoryType==='Normal').sort((a,b)=>b.TabSortWeight-a.TabSortWeight);
const tabOf=(r,list)=>list.find(t=>t.InventoryDisplayTag===r.InventoryDisplayTag&&(t.DisplayItemSubType||[]).includes(r.ItemSubType));
function categoryOf(r,list){
  if(CATEGORY.get(r.ItemMainType)==='currencies')return 'currencies';
  const tab=tabOf(r,list);
  return tab?'tab'+tab.ID:CATEGORY.get(r.ItemSubType)||CATEGORY.get(r.ItemMainType)||'other';
}

/* ----- types -----
   What the game calls an item: its purpose (ItemPurpose), which half of the items have. For the others the ItemSubType, in the
   game's words where its texts have some, else its own name with spaces (Planet Fes Item) */
const TYPE_NAME={Virtual:'Currency or points',Fiat:'Currency',AvatarCard:'Character',Equipment:'Light Cone',AvatarExRankMaterial:'Affinitive Eidolon',
  HeadIcon:'Profile picture',HeadIconFrame:'Avatar frame',PersonalCard:'Namecard',Badge:'Medal',ChatBubble:'Chat box',PhoneTheme:'Phone wallpaper',PhoneCase:'Phone case',
  PlayerOutfit:'Trailblaze Fashion',AvatarSkin:'Character outfit',PamSkin:'Pom-Pom outfit',TravelBrochurePaster:'Dreamtour Handbook sticker',TrainPartyDiyMaterial:'Room decoration',
  RogueMedal:'Divergent Universe medal',ChessRogueDiceSurface:'Dice Face',Gift:'Gift',ForceOpitonalGift:'Gift of your choice',PlatformBoundGift:'Gift',NormalPet:'Pet',BlindBoxPet:'Pet from a mystery box',
  RelicSetShowOnly:'Any piece of a relic set',RelicRarityShowOnly:'Any Planar Ornament'};
/* a name of the game's code in words: "PlanetFesItem" -> "Planet Fes Item" */
const inWords=name=>String(name||'').replace(/([a-z\d])([A-Z])/g,'$1 $2');
const typeName=sub=>TYPE_NAME[sub]||inWords(sub);
const typeKey=r=>r.PurposeType?'p'+r.PurposeType:String(r.ItemSubType||r.ItemMainType||'');

/* ----- food by its effect ----- (user, 2026-12-22: "yeah add it as a filter")
   A food's ItemGroup is its kind of effect, but only a number. The Omni-Synthesizer has the words: it sorts its recipes (ItemComposeConfig)
   by tags (ItemComposeTag), and the recipes for foods of one group all have the same tag, each group its own ("Attack Consumables"). So a
   group has the name of the tag that most of its recipes have, and one without any is shown by its number.
   [[group, text key of its name or null], …]; none without the two tables */
function foodEffects(list){
  const tags=new Map(rows('composeTag').map(t=>[t.ItemComposeTagID,t.TagTextmapID])),group=new Map(list.filter(({row:r})=>r.ItemSubType==='Food'&&r.ItemGroup).map(({row:r})=>[r.ID,r.ItemGroup])),made=new Map();
  for(const c of rows('compose'))if(group.has(c.ItemID))for(const t of c.ItemComposeTag||[])if(tags.has(t)){
    const g=group.get(c.ItemID);if(!made.has(g))made.set(g,new Map());made.get(g).set(t,(made.get(g).get(t)||0)+1);
  }
  const name=g=>made.has(g)?tags.get([...made.get(g)].sort((a,b)=>b[1]-a[1])[0][0]):null;
  return made.size?[...new Set(group.values())].sort((a,b)=>a-b).map(g=>[g,name(g)]):[];
}

/* ----- made by the build ----- */
/* every item by its ID; of two rows with one ID the one with a name (ItemConfigTrainDynamic repeats 52 of the decorations without) */
function itemsByID(){
  const by=new Map(),named=r=>text(r.ItemName)!==undefined;
  for(const r of rows('item'))if(r.ID!==undefined&&(!by.has(r.ID)||!named(by.get(r.ID))&&named(r)))by.set(r.ID,r);
  return by;
}
/* every item once, by category, then by ID */
function itemRows(){
  const list=tabs(),by=itemsByID();
  const order=[...BEFORE.map(c=>c[0]),...list.map(t=>'tab'+t.ID),...AFTER.map(c=>c[0])];
  return [...by.values()].map(row=>({row,cat:categoryOf(row,list)})).sort((a,b)=>order.indexOf(a.cat)-order.indexOf(b.cat)||a.row.ID-b.row.ID);
}
/* the index: one list per field, all in the order of itemRows; books: the same with each item's text, or null (core/books.js) */
function itemIndex(list,books){
  const cats=[...new Set(list.map(x=>x.cat))],types=[...new Set(list.map(x=>typeKey(x.row)))],limit=new Map(tabs().map(t=>['tab'+t.ID,t.DisplayCapacityLimit])),effects=foodEffects(list).map(([g])=>g),worldOf=b=>b?.world?.BookSeriesWorld,worlds=[...new Set(books.map(worldOf).filter(Boolean))].sort((a,b)=>a-b);
  return {piece:PIECE,cats:cats.map(key=>[key,list.filter(x=>x.cat===key).length,limit.get(key)||0]),types,id:list.map(x=>x.row.ID),cat:list.map(x=>cats.indexOf(x.cat)),type:list.map(x=>types.indexOf(typeKey(x.row))),
    stars:list.map(x=>STARS[x.row.Rarity]||0).join(''),max:list.map(x=>x.row.PileLimit??null),icon:list.map(x=>x.row.ItemIconPath||''),
    /* whether the inventory shows it, 1 or 0; empty where the data does not say it of any */
    visible:list.some(x=>x.row.isVisible)?list.map(x=>x.row.isVisible?1:0).join(''):'',
    /* of a food the number of its effect in effects, from 1 */
    effects,effect:list.map(({row:r})=>r.ItemSubType==='Food'?effects.indexOf(r.ItemGroup)+1:0),
    /* 1: it has a text to read. Of one that has, the number of its world in worlds, from 1, and whether the game's bookshelf lists its series: 1 yes, 2 no, 0 not known */
    book:books.map(b=>b?1:0).join(''),worlds,world:books.map(b=>worlds.indexOf(worldOf(b))+1),bookshelf:books.map(b=>!b?.series?0:b.series.IsShowInBookshelf?1:2).join('')};
}
/* in the language of the TextMap at hand: the categories' and types' names, and the items' */
function categoryNames(cats){
  const own=new Map([...BEFORE,...AFTER].map(([key,label])=>[key,label])),tab=new Map(rows('itemTab').map(t=>['tab'+t.ID,t]));
  return cats.map(([key])=>own.get(key)||gameName(tab.get(key).TabName)||'Inventory tab '+key.slice(3));
}
function itemNames(list,{types,worlds}){
  const purpose=new Map(rows('itemPurpose').map(p=>['p'+p.ID,p])),world=new Map(rows('bookWorld').map(w=>[w.BookSeriesWorld,w])),sub=new Map(list.map(x=>[typeKey(x.row),x.row.ItemSubType]));
  /* a purpose can have two lines: "Trace Material" over "Light Cone Ascension Material" */
  return {types:types.map(k=>purpose.has(k)&&(gameName(purpose.get(k).PurposeText)||'').split(/\s*(?:\\n|\n)\s*/).filter(Boolean).join(', ')||typeName(sub.get(k))),
    effects:foodEffects(list).map(([g,key])=>key&&keyText(key)||'Group '+g),worlds:worlds.map(w=>worldName(world.get(w))),
    names:list.map(x=>lineName(x.row.ItemName)||'')};
}
/* a few names are broken into two lines (German "Memchelin-4-Sterne-", "Auszeichnung") */
const lineName=x=>gameName(x)?.replace(/-\\n/g,'-').replace(/\s*\\n\s*/g,' ');
/* the world of a readable (BookSeriesWorld) */
const worldName=w=>lineName(w.BookSeriesWorldTextmapID)||'World '+w.BookSeriesWorld;
/* a series of readables -> what it is about, or undefined. Many that the game's bookshelf leaves out have a mere "None" or "N/A" there: a
   few letters that three or more of them share, in every language */
function aboutReader(){
  const plain=s=>s.IsShowInBookshelf?'':noTags(text(s.BookSeriesComments)).trim(),shared=new Map();
  for(const s of rows('bookSeries')){const t=plain(s);shared.set(t,(shared.get(t)||0)+1)}
  const none=t=>t&&t.length<10&&shared.get(t)>2;
  return s=>s&&text(s.BookSeriesComments)!==undefined&&!none(plain(s))?s.BookSeriesComments:undefined;
}
/* each item's description, or its lore where it has none, as plain text: at[i] is 0 (no text), n (texts[n-1]) or -n (the same, but lore).
   A readable's own is its title again, so it has that of its series */
function itemTexts(list){
  /* without what is struck through ("a renowned <s>chef</s>healer") */
  const texts=[],no=new Map(),plain=x=>noTags(String(text(x)??'').replace(/<s>[\s\S]*?<\/s>/g,'')).replace(/\{NICKNAME\}/g,'Trailblazer').replace(/(?:\\n|\s)+/g,' ').trim();
  const read=aboutReader(),series=new Map(rows('bookSeries').map(s=>[s.BookSeriesID,read(s)])),about=new Map(rows('book').map(b=>[b.BookID,series.get(b.BookSeriesID)]));
  const at=list.map(({row})=>{const desc=plain(about.get(row.ID))||plain(row.ItemDesc),t=desc||plain(row.ItemBGDesc);if(!t)return 0;if(!no.has(t))no.set(t,texts.push(t));return desc?no.get(t):-no.get(t)});
  return {texts,at};
}
/* a reward (RewardData), its items by name and picture; relics and Light Cones also with their stars, as the pieces of one set have the
   same names in every rarity */
function rewardReader(){
  const {reward}=questReader(),by=itemsByID();
  const stars=x=>{const r=by.get(x.id);return r&&['Relic','Equipment'].includes(r.ItemMainType)?{...x,stars:STARS[r.Rarity]}:x};
  return id=>{const x=reward(id);return x.items?{...x,items:x.items.map(stars)}:x};
}
/* What using an item gives (user, 2026-12-22: "items that can be Used and then contain selectors for characters/LC or 1 or more items").
   ItemUseData has a row with the item's ID, and the item's UseMethod says what its UseParam is:
     FixedRewardGift           RewardData IDs, all of them given: the three gifts with several rows whose descriptions list what is
                               inside name the items of every row
     PlayerSelectedReward      RewardData IDs, of which the player takes one ("Select one Light Cone of your choice")
     PlayerSelectedRewardPack  the contents are in ItemGiftPackData: groups with names ("Fixed Items", "Selectable Items") and RewardData IDs
     RandomRewardGift          the number of a pool that is in no table. Six of these numbers are also in RewardData, but as rewards that
                               other tables give (missions, shops, Divergent Universe, …), so they are not looked up there */
const GIVES={FixedRewardGift:'all',PlayerSelectedReward:'one',PlayerSelectedRewardPack:'groups',RandomRewardGift:'random'};
function giftReader(){
  const use=new Map(rows('itemUse').map(r=>[r.UseDataID,r])),packs=new Map(),reward=rewardReader(),own=({__file,...x})=>x;
  for(const r of rows('giftPack')){if(!packs.has(r.ID))packs.set(r.ID,[]);packs.get(r.ID).push(r)}
  return r=>{
    const how=Object.hasOwn(GIVES,r.UseMethod||'')?GIVES[r.UseMethod]:null,u=how==='groups'?(packs.get(r.ID)||[]).slice().sort((a,b)=>a.GroupID-b.GroupID):[use.get(r.ID)].filter(Boolean);
    if(!how||!u.length)return undefined;
    const param=u[0].UseParam||[];
    return {how,...(how==='groups'?{groups:u.map(g=>({name:g.GroupDesc,rewards:(g.RewardList||[]).map(reward)}))}:how==='random'?{pool:param}:{rewards:param.map(reward)}),raw:u.map(own)};
  };
}
/* What fields of an item's row mean (user, 2026-12-22, from the game; then compared with all items):
     SellType    Sell: it can be salvaged, which gives its ReturnItemIDList (every item with Sell has one, no other item does);
                 Destroy: it can be destroyed, which gives nothing; without a value it can be neither ("This item cannot be destroyed")
     isVisible   whether the inventory shows it. The proof are Stellar Jade and Credits: the tab "Upgrade Materials" takes their type,
                 they do not have isVisible, and the game does not list them there. Items without a tab have it too, which changes nothing
     UseMethod   what "Use" does, each value one kind of action (ui/items.js USES)
     ItemGroup   what belongs together: the rarities of one material (each is synthesized from the one below, ItemComposeConfig), food
                 by its effect, all Character Ascension Materials, …; 1001 is everything of events and modes */
/* what salvaging an item gives: lists of items, of which the player takes one. A 5-star relic can become Relic Remains instead of what its
   row says ("you can now select between salvaging them into Relic Remains or Relic EXP Materials"); how many is in ConstValueCommon */
function salvageReader(){
  const {item}=questReader(),constant=name=>rows('constValue').find(r=>r.ConstValueName===name)?.Value?.IntValue;
  const remains=n=>{const k='Relic_Rank'+n+'_ReturnItem_RelicRemains_Item',id=constant(k+'ID');return id?[[item(id,constant(k+'Num')||1)]]:[]};
  return r=>r.SellType==='Sell'&&(r.ReturnItemIDList||[]).length?[r.ReturnItemIDList.map(x=>item(x.ItemID,x.ItemNum)),...(r.ItemMainType==='Relic'?remains(STARS[r.Rarity]):[])]:undefined;
}
/* the other rarities of a material: the rest of its ItemGroup, where the items of the group differ in rarity */
function familyReader(){
  const groups=new Map();
  for(const r of itemsByID().values())if(r.ItemGroup){if(!groups.has(r.ItemGroup))groups.set(r.ItemGroup,[]);groups.get(r.ItemGroup).push(r)}
  return r=>{
    const l=r.ItemGroup?groups.get(r.ItemGroup):[];
    if(l.length<2||new Set(l.map(x=>x.Rarity)).size<l.length)return undefined;
    return l.filter(x=>x.ID!==r.ID).sort((a,b)=>STARS[a.Rarity]-STARS[b.Rarity]).map(x=>({id:x.ID,name:x.ItemName,icon:x.ItemIconPath,stars:STARS[x.Rarity]}));
  };
}
/* texts -> the wordings their varying parts can have ({TEXTJOIN#n}, text.js): a list for each part, the one shown first */
function wordingReader(){
  const join=new Map(rows('textJoin').map(r=>[r.TextJoinID,r])),part=new Map(rows('textJoinItem').map(r=>[r.TextJoinItemID,r.TextJoinText]));
  return texts=>[...new Set(texts.flatMap(t=>t&&S.joined?.get(String(t.Hash))||[]))].map(id=>wordings(join.get(id),x=>text(part.get(x))).map(x=>part.get(x)).filter(Boolean));
}
/* what belongs to an item beside its row: where to get it (ItemComefrom; past: where it once was; stages, pastStages: where these lead, core/farm.js), the characters that need it (core/materials.js), what using or salvaging it gives, its other rarities, the tab that shows a currency, a relic's set, the character whose Eidolons it unlocks
   (AvatarRankConfig UnlockCost, and AvatarExRankConfig, whose field names are scrambled), the refills of Trailblaze Power (StaminaSaleConfig), and the wordings the player can choose from
   where its texts have one ({TEXTJOIN#n}). POWER is the one ID written here: no table says which item StaminaSaleConfig refills */
const POWER=11;
function itemMore(){
  const from=new Map(),avatar=new Map(),gives=giftReader(),salvage=salvageReader(),family=familyReader(),list=tabs(),sale=rows('staminaSale').map(({__file,...x})=>x).sort((a,b)=>a.Times-b.Times),
    set=new Map(rows('relicItem').map(r=>[r.ID,r.SetID])),vary=wordingReader(),stageOf=stageFinder(),needed=neededBy();
  for(const r of rows('itemFrom')){if(!from.has(r.ID))from.set(r.ID,[]);from.get(r.ID).push(r)}
  /* updates also take sources out of the table (4.8: that of the Phantasia Showstage event): from the folders of older versions, each text once,
     with the last version that had it (classify.js OLD_TABLES) */
  const past=new Map(),said=r=>text(r.Desc)??JSON.stringify(r.Desc);
  for(const r of rows('itemFromOld').slice().sort((a,b)=>newestFirst(versionOf(a.__file),versionOf(b.__file)))){
    if(!past.has(r.ID))past.set(r.ID,[]);
    if(![...(from.get(r.ID)||[]),...past.get(r.ID)].some(x=>said(x)===said(r)))past.get(r.ID).push(r);
  }
  /* the first row of a character counts: trial characters, whose rows come later, name the same items, and the IDs of Novaflare's ranks
     (1121701) are of no character */
  const known=new Set(rows('avatar').map(k=>k.AvatarID)),unlocks=(id,who)=>{if(!avatar.has(id)&&known.has(who))avatar.set(id,who)};
  for(const k of rows('avatarRank'))for(const x of k.UnlockCost||[])unlocks(x.ItemID,Math.floor(k.RankID/100));
  for(const k of rows('avatarExRank'))for(const x of Object.values(k.__raw||{}))if(x&&x.ItemID)unlocks(x.ItemID,k.AvatarID);
  return r=>{
    const f=(from.get(r.ID)||[]).slice().sort((a,b)=>a.Sort-b.Sort).map(({__file,...x})=>x),gone=(past.get(r.ID)||[]).map(({__file,...x})=>({until:versionOf(__file),row:x}));
    const chosen=vary([r.ItemName,r.ItemDesc,r.ItemBGDesc]),leads=l=>{const to=l.map(x=>stageOf(r,x)||0);return to.some(Boolean)?to:undefined};
    /* the category of all others is their tab */
    const tab=r.isVisible&&categoryOf(r,list)==='currencies'?tabOf(r,list):undefined;
    const more={from:f.length?f:undefined,stages:leads(f),past:gone.length?gone:undefined,pastStages:leads(gone.map(x=>x.row)),needed:needed(r),gives:gives(r),salvage:salvage(r),family:family(r),tab:tab&&'tab'+tab.ID,set:r.ItemMainType==='Relic'?set.get(r.ID):undefined,avatar:avatar.get(r.ID),sale:r.ID===POWER&&sale.length?sale:undefined,choices:chosen.length?chosen:undefined};
    return Object.values(more).some(x=>x!==undefined)?more:undefined;
  };
}
/* Trailblaze Levels (PlayerLevelConfig) with what reaching each gives (LevelRewardID -> RewardData), and the last one with how many
   Credits an EXP past it becomes (Convert: PlayerExp_Scoin_ConvertRate of ConstValueCommon) */
function playerLevels(){
  const reward=rewardReader(),list=rows('playerLevel'),max=Math.max(...list.map(r=>r.Level)),rate=rows('constValue').find(r=>r.ConstValueName==='PlayerExp_Scoin_ConvertRate')?.Value?.IntValue;
  return list.map(r=>({...r,...r.LevelRewardID?{Reward:reward(r.LevelRewardID)}:null,...rate&&r.Level===max?{Convert:rate}:null}));
}

/* ----- in the browser ----- */
/* whether the data has items; the categories with their numbers are known from the start, the items once something needs them */
const hasItems=()=>!!S.itemCats;
const itemCats=()=>S.itemCats||[];
const itemEnts=()=>need('items');
const itemById=id=>itemEnts().find(e=>e.id===id);
function itemData(en){const p=need('item:'+en.piece);return {row:p.rows[en.at],...(p.more[en.at]||{})}}

export {PIECE, STARS, inWords, itemsByID, itemRows, itemIndex, categoryNames, itemNames, lineName, worldName, aboutReader, itemTexts, wordingReader, itemMore, playerLevels, hasItems, itemCats, itemEnts, itemById, itemData};
