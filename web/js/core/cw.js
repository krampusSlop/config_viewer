/* Currency Wars (GridFight) equipment: the entries, the Equipment Index's tabs, seasons and synthesis recipes.
   Runs in the build (buildEntities) and in the browser. Tables: GridFightEquipment (cwEquip), GridFightConsumables
   (cwConsumable), GridFightItems (cwItem: names and icons), GridFightEquipCategoryInfo (cwCategory: type names),
   GridFightSeasonItem / GridFightSeasonCraft (seasons), GridFightCraftConfig (cwCraft: recipes), GridFightEquipUpgrade
   (cwUpgrade: Advanced -> Privileged), GridFightEquipTag (cwTag), GridFightConstCommon (cwConst: the index's ban list),
   GridFightRolePropertyConfig (cwProperty: stat names; AvatarPropertyConfig for the one it lacks). */
import {S} from './state.js';
import {rows, text} from './text.js';

const CW_GROUP='Currency Wars equipment';
/* the Equipment Index's tabs as the game shows them (user, 2026-12-06), and one for equipment the index leaves out */
const CW_TABS=[['basic','Basic Equipment'],['advanced','Advanced Equipment'],['privileged','Privileged Equipment'],['emblem','Faction Emblem'],
  ['consumable','Consumables'],['other','Other Equipment'],['unindexed','Unindexed Equipment']];
const TAB_NAME=Object.fromEntries(CW_TABS);
/* EquipCategory -> tab. "Other Equipment" holds the types the user listed from the game: Diamond, ?, ???, Treasure Gem,
   Other, Meal Component, Express Component, Hacking Component, Fixed Equipment. With the 6 consumables on
   GridFight_EquipAtlas_BanList left out, Season 2 has exactly the 154 entries the user counted in the index. The data
   has no list of the index's tabs (the client draws them), and the ban list only exists since 4.7 (Season 2).
   Plot Armor (SpotLightEquip) is not in the index: it has its own handbook (GridFightHandBookReward HandBookSpotLight).
   Season 1 (no longer playable): its Bond Equipment (TraitSpecial) is in Other Equipment (user); its Destiny Components
   (FateEquip) too, unconfirmed (TAB_NOTE): the user remembers them as indexed, probably in Other. */
const TAB_OF={Basic:'basic',Craftable:'advanced',Radiant:'privileged',Emblem:'emblem',Consumable:'consumable',
  Material:'other',Trash:'other',GoldTrash:'other',Crown:'other',Other:'other',Food:'other',Trailblaze:'other',Hack:'other',Intrinsic:'other',FateEquip:'other',TraitSpecial:'other'};
/* why an entry is (or is taken to be) where it is, where that is not certain */
const TAB_NOTE={FateEquip:'assumed: Season 1’s index can no longer be checked',SpotLightEquip:'Plot Armor has its own handbook'};

const plain=h=>{const t=text(h);return t===undefined?undefined:String(t).replace(/<[^>]*>/g,'')};
const isCw=en=>!!en&&en.group===CW_GROUP;
/* the category's name in game (Diamond, Hacking Component, …); consumables have no category row */
function typeName(cat){
  if(cat==='Consumable')return 'Consumables';
  const r=rows('cwCategory').find(x=>x.EquipCategory===cat);
  return r&&plain(r.CategoryName)||cat;
}
/* entries left out of the index by GridFightConstCommon's GridFight_EquipAtlas_BanList */
function atlasBanList(){
  const r=rows('cwConst').find(x=>x.ConstValueName==='GridFight_EquipAtlas_BanList');
  return new Set(((r&&r.Value&&r.Value.ArrayValue)||[]).map(x=>x.IntValue));
}
/* ID -> the seasons it is in, from a season table */
function seasonMap(kind,key){
  const k='cw|seasons|'+kind;let m=S.idx.get(k);
  if(!m){m=new Map();for(const r of rows(kind)){if(!m.has(r[key]))m.set(r[key],[]);const l=m.get(r[key]);if(!l.includes(r.SeasonID))l.push(r.SeasonID)}for(const l of m.values())l.sort((a,b)=>a-b);S.idx.set(k,m)}
  return m;
}
/* one entry per equipment or consumable ID */
function cwEntities(){
  const equip=rows('cwEquip'),cons=rows('cwConsumable');if(!equip.length&&!cons.length)return [];
  const items=new Map(rows('cwItem').map(r=>[r.ID,r])),seasons=seasonMap('cwSeasonItem','ConfigID'),ban=atlasBanList();
  /* Advanced -> Privileged (and Trash Bag -> Golden Trash Bag) */
  const pair=new Map(),upgraded=new Set();for(const r of rows('cwUpgrade')){pair.set(r.PreID,r.UpgradeID);pair.set(r.UpgradeID,r.PreID);upgraded.add(r.UpgradeID)}
  const seen=new Set(),out=[];
  for(const [row,cat] of [...equip.map(r=>[r,r.EquipCategory]),...cons.map(r=>[r,'Consumable'])]){
    if(seen.has(row.ID))continue;seen.add(row.ID);
    const it=items.get(row.ID)||{},tab=ban.has(row.ID)?'unindexed':TAB_OF[cat]||'unindexed';
    out.push({group:CW_GROUP,id:row.ID,label:plain(it.ItemName)||'Equipment '+row.ID,sub:tab==='other'||tab==='unindexed'?typeName(cat):'',row,
      cw:{cat,tab,seasons:seasons.get(row.ID)||[],pair:pair.get(row.ID),up:upgraded.has(row.ID)||undefined,banned:ban.has(row.ID)||undefined},
      icon:it.SmallIconPath||it.IconPath||undefined,search:[row.AbilityName,cat].filter(Boolean).join(' ')});
  }
  return out;
}

/* ----- seasons ----- */
let entsOf=null,ents=[],byId=new Map();
const cwEnts=()=>{if(entsOf!==S.ents){entsOf=S.ents;ents=(S.ents||[]).filter(isCw);byId=new Map(ents.map(e=>[e.id,e]))}return ents};
const cwById=id=>(cwEnts(),byId.get(id));
function cwSeasons(){const s=new Set();for(const e of cwEnts())for(const n of e.cw.seasons)s.add(n);return [...s].sort((a,b)=>a-b)}
const latestSeason=()=>{const s=cwSeasons();return s.length?s[s.length-1]:undefined};
/* the season chosen in the sidebar; the latest one unless another was picked */
const cwSeason=()=>{const s=cwSeasons();return s.includes(S.cwSeason)?S.cwSeason:s[s.length-1]};
/* an entry without a season row is listed in every season */
const inSeason=(en,season)=>!en.cw.seasons.length||en.cw.seasons.includes(season);
/* the season an entry's page shows: the chosen one if the entry is in it, otherwise the entry's latest */
const seasonOf=en=>inSeason(en,cwSeason())?cwSeason():en.cw.seasons[en.cw.seasons.length-1];

/* ----- recipes (GridFightCraftConfig; seasons from GridFightSeasonCraft) ----- */
function cwRecipes(){
  let x=S.idx.get('cw|recipes');if(x)return x;
  const seasons=seasonMap('cwSeasonCraft','CraftID');
  x=rows('cwCraft').map(r=>({id:r.CraftID,out:r.CraftEquipID,cost:r.CostEquipList||[],seasons:seasons.get(r.CraftID)||[],row:r}));
  S.idx.set('cw|recipes',x);return x;
}
const inRecipeSeason=(r,season)=>season===undefined||!r.seasons.length||r.seasons.includes(season);
const madeBy=(id,season)=>cwRecipes().filter(r=>r.out===id&&inRecipeSeason(r,season));
const usedIn=(id,season)=>cwRecipes().filter(r=>r.cost.includes(id)&&inRecipeSeason(r,season));

export {CW_GROUP, CW_TABS, TAB_NAME, TAB_OF, TAB_NOTE, isCw, typeName, atlasBanList, cwEntities, cwEnts, cwById, cwSeasons, latestSeason, cwSeason, inSeason, seasonOf, cwRecipes, madeBy, usedIn};
