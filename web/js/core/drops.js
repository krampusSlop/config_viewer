/* What enemies give when they are beaten (user, 2026-12-25: "yes, add it"). Page: ui/drops.js. The build makes one small file of it, drops, as
   PlaneEvent has 12 MB and all enemies together only a few dozen different lists. By table (classify.js):
     monsterDrop   MonsterDrop: for each enemy (MonsterTemplateID) and world level, which the game calls Equilibrium Level, the EXP for the characters
                   and the items. How many of an item, and how often, is not in the data
     planeEvent    PlaneEvent: the fights of maps and missions. Only those with IsUseMonsterDrop give what their enemies have in MonsterDrop, so
                   the page says how many of them an enemy is in: more than half of the enemies with drops are in none (4.8)
   Without the first there is nothing to show; without the second the page does not speak of fights */
import {rows} from './text.js';
import {keptFrom} from './classify.js';
import {itemsByID, STARS} from './items.js';

const levelOf=r=>r.WorldLevel||0;
/* the fights of the current files that give their enemies' own drops: enemy -> kind of stage (StageType) -> how many. An event has a stage for each
   world level; it counts once */
function dropFights(){
  const stage=new Map(rows('stage').map(r=>[r.StageID,r])),template=new Map(rows('monster').map(r=>[r.MonsterID,r.MonsterTemplateID])),seen=new Set(),fights=new Map();
  for(const r of rows('planeEvent'))if(r.IsUseMonsterDrop&&stage.has(r.StageID)&&!keptFrom(r.__file)){
    const s=stage.get(r.StageID);
    for(const w of s.MonsterList||[])for(const m of Object.values(w)){const id=template.get(m),k=r.EventID+' '+id;if(id===undefined||seen.has(k))continue;seen.add(k);if(!fights.has(id))fights.set(id,{});const n=fights.get(id);n[s.StageType]=(n[s.StageType]||0)+1}
  }
  return id=>fights.get(id)||{};
}
/* {levels: the world levels, items: ID -> name, icon and stars, lists: [[EXP, items], …] by level, of: enemy -> its list (null: nothing at any level),
   the fights that give it and the version its rows are kept from; of such an enemy no fights, as those of its time can be gone from the files, too} */
function dropsData(){
  const list=rows('monsterDrop');if(!list.length)return null;
  const levels=[...new Set(list.map(levelOf))].sort((a,b)=>a-b),own=new Map(),lists=[],place=new Map(),of={},used=new Set(),fights=rows('planeEvent').length?dropFights():null;
  for(const r of list){if(!own.has(r.MonsterTemplateID))own.set(r.MonsterTemplateID,new Map());own.get(r.MonsterTemplateID).set(levelOf(r),r)}
  for(const [id,by] of own){
    const x=levels.map(l=>{const r=by.get(l)||{};return [r.AvatarExpReward||0,(r.DisplayItemList||[]).map(i=>i.ItemID)]}),key=JSON.stringify(x),kept=keptFrom([...by.values()][0].__file),any=x.some(([exp,ids])=>exp||ids.length);
    if(any&&!place.has(key)){place.set(key,lists.length);lists.push(x);x.forEach(([,ids])=>ids.forEach(i=>used.add(i)))}
    of[id]={list:any?place.get(key):null,fights:fights&&!kept?fights(id):undefined,kept};
  }
  const by=itemsByID();
  return {levels,items:Object.fromEntries([...used].filter(id=>by.has(id)).map(id=>{const r=by.get(id);return [id,{name:r.ItemName,icon:r.ItemIconPath,stars:STARS[r.Rarity]}]})),lists,of};
}
export {dropsData};
