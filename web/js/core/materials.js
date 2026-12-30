/* The two materials that a character needs for upgrades and that only one stage gives (user, 2026-12-25: "for the Stagnant Shadows and Echoes of
   War-specific drops … to their item pages add a list of characters that use them for upgrades and also add links to them to the character pages").
   Found in the costs themselves, by the game's own types of items (ItemSubType):
     ascension   AvatarRank, in the costs of AvatarPromotionConfig: a Stagnant Shadow's; the Trailblazer's, whom no other shares it with, is from none
     traces      WeeklyMonsterDrop, in those of AvatarSkillTreeConfig, if an Echo of War gives it: Tracks of Destiny, which every character needs, has
                 this type, too, but no stage
   A table of the game names both for each character (AvatarUseMaterialData) and says the same for all 101 (4.8). The amounts are the sums of all costs.
   The Paths of one character, and both Trailblazers (MultiplePathAvatarConfig BaseAvatarID), pay for one ascension: "When the same character switches across
   different Paths, they will inherit their respective character levels and character ascensions, but Traces and Eidolons remain independent" (the game's
   help on switching Paths) */
import {S} from './state.js';
import {rows} from './text.js';
import {itemsByID, STARS} from './items.js';
import {farmData} from './farm.js';

const TYPE={AvatarRank:'ascension',WeeklyMonsterDrop:'traces'};
/* a character of the game, not one that only a trial or an event has */
const playable=e=>e.group==='Characters'&&!/^(Trial|Event)$/.test(e.sub);
/* made by the build: {kindOf(item ID), own: character -> kind -> [[item, how many]], from: item -> the kind of stage that gives it} */
function upgrades(){
  const item=itemsByID(),from=new Map(),own=new Map();
  for(const key of ['shadow','eow'])for(const s of (farmData(key)||{stages:[]}).stages)for(const l of s.levels)for(const [id] of l.gives.mats)from.set(id,key);
  const kindOf=id=>{const k=TYPE[(item.get(id)||{}).ItemSubType];return k==='traces'&&from.get(id)!=='eow'?undefined:k};
  for(const e of S.ents)if(playable(e))own.set(e.id,{ascension:[],traces:[]});
  const add=(who,kind,costs)=>{const l=own.get(who)?.[kind];if(l)for(const {ItemID:id,ItemNum:n} of costs||[])if(kindOf(id)===kind){const x=l.find(y=>y[0]===id);if(x)x[1]+=n||0;else l.push([id,n||0])}};
  for(const r of rows('avatarPromo'))add(r.AvatarID,'ascension',r.PromotionCostList);
  /* Novaflare's traces (EnhancedID) are there instead of the others, at the same cost */
  for(const r of rows('skillTree'))if(!r.EnhancedID)add(r.AvatarID,'traces',r.MaterialList);
  return {kindOf,own,from};
}
/* the versions of one character: ID -> the IDs of all, one for each Path (both Trailblazers have the same) */
function versionReader(){
  const base=new Map(rows('pathAvatar').map(r=>[r.AvatarID,r.BaseAvatarID])),path=new Map(rows('avatar').map(r=>[r.AvatarID,r.AvatarBaseType]));
  return id=>{const seen=new Set();return base.has(id)?[...base].filter(([,b])=>b===base.get(id)).map(([x])=>x).filter(x=>path.has(x)&&!seen.has(path.get(x))&&seen.add(path.get(x))):[id]};
}
/* an item's row -> {kind, by: [[IDs of the versions of a character, how many, its stars], …]}, the characters with more stars first; undefined for all other items */
function neededBy(){
  const {kindOf,own}=upgrades(),versions=versionReader(),stars=new Map(rows('avatar').map(r=>[r.AvatarID,Number((String(r.Rarity||'').match(/\d+$/)||[0])[0])]));
  return r=>{
    const kind=kindOf(r.ID);if(!kind)return undefined;
    const by=new Map();
    for(const [who,x] of own)for(const [id,n] of x[kind])if(id===r.ID){
      /* one ascension for all versions, traces for each: of two that are the same Path, the first */
      const all=versions(who),ids=kind==='ascension'?all:[all.find(v=>v===who)],key=ids.join();if(ids[0]!==undefined&&!by.has(key))by.set(key,[ids,n,stars.get(ids[0])||undefined]);
    }
    return {kind,by:[...by.values()].sort((a,b)=>(b[2]||0)-(a[2]||0)||a[0][0]-b[0][0])};
  };
}
/* for the characters' pages: {items: ID -> {name, icon, stars, from}, of: character -> [[kind, item, how many, 1 if its Paths share it], …]} */
function materialsData(){
  const {own,from}=upgrades(),item=itemsByID(),versions=versionReader(),items={},of={};
  for(const [who,x] of own){
    const l=['ascension','traces'].flatMap(kind=>x[kind].map(([id,n])=>{const r=item.get(id);items[id]={name:r.ItemName,icon:r.ItemIconPath,stars:STARS[r.Rarity],from:from.get(id)};return [kind,id,n,...(kind==='ascension'&&versions(who).length>1?[1]:[])]}));
    if(l.length)of[who]=l;
  }
  return Object.keys(of).length?{items,of}:null;
}
export {playable, versionReader, neededBy, materialsData};
