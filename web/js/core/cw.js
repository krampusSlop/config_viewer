/* Currency Wars (GridFight) equipment and Plot Armor: the entries, the Equipment Index's tabs, seasons, synthesis
   recipes and Plot Armor's tags. Runs in the build (buildEntities) and in the browser. Tables: GridFightEquipment
   (cwEquip), GridFightConsumables (cwConsumable), GridFightItems (cwItem: names and icons), GridFightEquipCategoryInfo
   (cwCategory: type names), GridFightSeasonItem / GridFightSeasonCraft (seasons), GridFightCraftConfig (cwCraft:
   recipes), GridFightEquipUpgrade (cwUpgrade: Advanced -> Privileged), GridFightEquipTag (cwTag), GridFightConstCommon
   (cwConst: the index's ban list), GridFightRolePropertyConfig (cwProperty: stat names; AvatarPropertyConfig for the
   one it lacks). Plot Armor: GridFightSpotLight (cwPlot), GridFightSpotLightTag (cwPlotTag), GridFightSpotLightRemark
   (cwPlotRemark), GridFightRoleRecomSpotLight (cwPlotRecom: the Plot Armor recommended for each character),
   GridFightRoleBasicInfo (cwRole: Currency Wars characters, their character ID and season), GridFightTraitBasicInfo
   (cwTrait: Bonds), GridFightSpotLightMazebuff (cwPlotBuff: the stage buffs that add Plot Armor's battle abilities);
   StatusConfig (status: read by the build only, to link those abilities) and ActivityAvatarConfig (activityAvatar:
   King Pom-Pom's name). Characters: GridFightRoleBasicInfo (cwRole), GridFightRoleStar (cwRoleStar: per star; the
   descriptions of each version), GridFightRoleSkillDisplay (cwRoleDisplay: each version's title and role tags),
   GridFightRoleRecommendEquip (cwRecEquip) and GridFightRoleRecomSpotLight (cwPlotRecom): recommended equipment and Plot
   Armor per version; GridFightEquipRecommendRole (cwEquipRecRole: the characters recommended for an equipment);
   GridFightFrontSkill (cwFrontSkill: On-Field skills, in pieces by skill ID, frontSkillRows); their servants:
   GridFightServantStar (cwServantStar), GridFightServantSkill (cwServantSkill), GridFightBackServant (cwBackServant);
   SpecialAvatar
   (specialAvatar) and SkillTreePointPreset_*.json (skillPreset): default skill levels, read by the build only. */
import {S} from './state.js';
import {rows, text} from './text.js';
import {stem, val} from './decode.js';
import {need} from './remote.js';
import {bonusItems, KIND} from './cwmore.js';
import {novaIds} from './queries.js';

const CW_GROUP='Currency Wars equipment',PLOT_GROUP='Currency Wars Plot Armor',ROLE_GROUP='Currency Wars characters';
/* the Equipment Index's tabs as the game shows them (user, 2026-12-06), and one for equipment the index leaves out */
const CW_TABS=[['basic','Basic Equipment'],['advanced','Advanced Equipment'],['privileged','Privileged Equipment'],['emblem','Faction Emblem'],
  ['consumable','Consumables'],['other','Other Equipment'],['unindexed','Unindexed Equipment']];
const TAB_NAME=Object.fromEntries(CW_TABS);
/* EquipCategory -> tab. "Other Equipment" holds the types the user listed from the game: Diamond, ?, ???, Treasure Gem,
   Other, Meal Component, Express Component, Hacking Component, Fixed Equipment. With the 6 consumables on
   GridFight_EquipAtlas_BanList left out, Season 2 has exactly the 154 entries the user counted in the index. The data
   has no list of the index's tabs (the client draws them), and the ban list only exists since 4.7 (Season 2).
   The type Plot Armor (SpotLightEquip: the Components that Plot Armor gives, e.g. Blade Collector's Starcleaver Blade) is
   not in the index; Plot Armor itself has an index of its own (GridFightSpotLight below; GridFightHandBookReward
   HandBookSpotLight).
   Season 1 (no longer playable): its Bond Equipment (TraitSpecial) is in Other Equipment (user); its Destiny Components
   (FateEquip) too, unconfirmed (TAB_NOTE): the user remembers them as indexed, probably in Other. */
const TAB_OF={Basic:'basic',Craftable:'advanced',Radiant:'privileged',Emblem:'emblem',Consumable:'consumable',
  Material:'other',Trash:'other',GoldTrash:'other',Crown:'other',Other:'other',Food:'other',Trailblaze:'other',Hack:'other',Intrinsic:'other',FateEquip:'other',TraitSpecial:'other'};
/* why an entry is (or is taken to be) where it is, where that is not certain */
const TAB_NOTE={FateEquip:'assumed: Season 1’s index can no longer be checked',SpotLightEquip:'a Component that Plot Armor gives; Plot Armor has an index of its own'};

const plain=h=>{const t=text(h);return t===undefined?undefined:String(t).replace(/<[^>]*>/g,'')};
/* every Currency Wars group starts so: equipment, Plot Armor, characters and the kinds of core/cwmore.js (Bonds, …) */
const isCw=en=>!!en&&typeof en.group==='string'&&en.group.startsWith('Currency Wars ');
const isPlot=en=>!!en&&en.group===PLOT_GROUP;
/* the category's name in game (Diamond, Hacking Component, …); consumables have no category row */
function typeName(cat){
  if(cat==='Consumable')return 'Consumables';
  const r=rows('cwCategory').find(x=>x.EquipCategory===cat);
  return r&&plain(r.CategoryName)||cat;
}
/* a list of IDs from GridFightConstCommon */
function constIds(name){
  const r=rows('cwConst').find(x=>x.ConstValueName===name);
  return new Set(((r&&r.Value&&r.Value.ArrayValue)||[]).map(x=>x.IntValue));
}
/* entries left out of the index by GridFightConstCommon's GridFight_EquipAtlas_BanList */
const atlasBanList=()=>constIds('GridFight_EquipAtlas_BanList');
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
    /* tags: GridFightEquipTag IDs, for the search page's filters */
    out.push({group:CW_GROUP,id:row.ID,label:plain(it.ItemName)||'Equipment '+row.ID,sub:tab==='other'||tab==='unindexed'?typeName(cat):'',row,
      cw:{cat,tab,seasons:seasons.get(row.ID)||[],pair:pair.get(row.ID),up:upgraded.has(row.ID)||undefined,banned:ban.has(row.ID)||undefined,tags:(row.EquipmentTagList||[]).length?row.EquipmentTagList:undefined},
      icon:it.SmallIconPath||it.IconPath||undefined,search:[row.AbilityName,cat].filter(Boolean).join(' ')});
  }
  return out;
}

/* ----- Plot Armor (GridFightSpotLight) -----
   Its own index in game, with one tab, All Plot Armors; the table has the 82 the user counted there (2026-12-11). */
const plotTag=id=>rows('cwPlotTag').find(r=>r.ID===id);
const plotTagName=id=>{const r=plotTag(id);return (r&&plain(r.Name))||'Tag '+id};
/* The data gives Plot Armor no season. Every character its tables name (SuitableAvatarList, GridFightRoleRecomSpotLight)
   is a Season 2 character (GridFightRoleBasicInfo SeasonID), and the tables first appear in 4.7, the update that brought
   Season 2; so Plot Armor is listed in the seasons of the characters its tables name (inferred) */
function plotSeasons(){
  const season=new Map(rows('cwRole').map(r=>[r.ID,r.SeasonID]));
  const named=[...rows('cwPlot').flatMap(r=>r.SuitableAvatarList||[]),...rows('cwPlotRecom').map(r=>r.RoleID)];
  return [...new Set(named.map(id=>season.get(id)).filter(x=>x!==undefined))].sort((a,b)=>a-b);
}
/* Plot Armor's battle abilities. GridFight_SpotLight_01.json holds StageAbility_GridFight_SpotLight_<ID> for 30 of the
   31 GridFightSpotLightMazebuff IDs (the buff's InBattleBindingKey; 131000031 has none anywhere in the game data). No
   table ties them to Plot Armor: the Plot Armor's level config (JsonPath) would, and no version of the game data has one. So
   an ability is linked by what the data shows of it, the surest first (user, 2026-12-22: find out what the Plot Armors do, and
   say how; the first links were by name and values only):
   1. icon: StatusConfig gives the in-battle status of one of its modifiers (MStageAbility_GridFight_SpotLight_<ID>…) the
      Plot Armor's own icon (StatusIconPath = GridFightSpotLight Icon, …/MainCharacterBuff/<Plot Armor ID>.png): 24 of them;
   2. name: that status has the Plot Armor's name;
   3. params: its buff's ParamList equals the EffectParamList of exactly one Plot Armor not linked yet (Soul Striker [0.5],
      Joint Follow-Up ATK [0.15, 1, 2]);
   4. part: its values are among those of exactly one Plot Armor not linked yet (Rushing Partygoer, 50);
   5. order: the two stage buffs before it and the two after it belong to Plot Armors with ascending IDs, and exactly one
      Plot Armor between them is not linked yet (Drysea Walker 110302, between 110301 and 110303; its ability blocks Energy
      Regeneration, as its text says);
   6. read: READ_PLOT, read by hand, the only fixed IDs here: what the ability does is in one Plot Armor's text only.
   A check of the result: all 14 Plot Armors without a level config get an ability, none is left without anything.
   Plot Armor ID -> [{buff, name, more (its sub-abilities: …_FireBall), by, also (what else agrees), status, statusName, modifier,
   near, params}]. Build only: the browser gets the result in the entries (cw.abilities), so it never loads StatusConfig. A buff
   that stays open, but whose status has a Plot Armor's icon that is not in the table, keeps that in its row (__left) */
const READ_PLOT={131000029:[100110,'it multiplies the character’s DMG by 2 (ModifyDamageData), and only this Plot Armor’s description says so']}; /* Arrogant Giant: "deals 200% of the original DMG" */
function plotAbilities(){
  const out=new Map(),plots=rows('cwPlot'),buffs=rows('cwPlotBuff').slice().sort((a,b)=>a.ID-b.ID);if(!plots.length||!buffs.length||!S.index)return out;
  const names=new Set(S.index.abilities.map(d=>d.name)),all=[...names],found=new Map(),nums=l=>(l||[]).map(x=>Number(val(x))),equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const statuses=rows('status').filter(r=>/^M?StageAbility_GridFight_SpotLight_\d/.test(r.ModifierName||'')),byIcon=new Map(plots.filter(r=>r.Icon).map(r=>[r.Icon,r]));
  /* the statuses of a buff's ability: its name, not one that only starts with the same digits */
  const own=b=>statuses.filter(x=>{const n=x.ModifierName.replace(/^M/,'');return n.startsWith(b.InBattleBindingKey)&&!/^\d/.test(n.slice(b.InBattleBindingKey.length))});
  const sameName=(r,st)=>!!plain(r.Name)&&plain(r.Name)===plain(st.StatusName),only=l=>l.length===1?l[0]:undefined;
  const open=buffs.filter(b=>b.InBattleBindingKey&&names.has(b.InBattleBindingKey)),left=()=>open.filter(b=>!found.has(b.ID)),free=()=>{const used=new Set([...found.values()].map(f=>f.row));return plots.filter(r=>!used.has(r))};
  for(const b of open){
    const l=own(b),icon=l.find(st=>byIcon.has(st.StatusIconPath)),named=l.map(st=>[st,only(plots.filter(r=>sameName(r,st)))]).find(([,r])=>r);
    if(icon)found.set(b.ID,{row:byIcon.get(icon.StatusIconPath),by:'icon',st:icon});else if(named)found.set(b.ID,{row:named[1],by:'name',st:named[0]});
    else{const st=l.find(x=>/\/MainCharacterBuff\//.test(x.StatusIconPath||''));if(st)b.__left={icon:(/(\d+)\.\w+$/.exec(st.StatusIconPath)||[])[1],status:st.StatusID,name:st.StatusName}}
  }
  const rule=(by,pick)=>{for(const b of left()){if(b.__left)continue;const r=pick(b);if(r)found.set(b.ID,{by,...(r.row?r:{row:r})})}};
  const has=b=>(b.ParamList||[]).length>0;
  rule('params',b=>has(b)&&only(free().filter(r=>equal(nums(r.EffectParamList),nums(b.ParamList)))));
  rule('part',b=>has(b)&&only(free().filter(r=>{const l=nums(r.EffectParamList);return nums(b.ParamList).every(n=>l.includes(n))})));
  rule('order',b=>{const n=[-2,-1,1,2].map(d=>(found.get(b.ID+d)||{row:{}}).row.ID);if(n.some((x,i)=>x===undefined||i&&x<=n[i-1]))return null;const row=only(free().filter(r=>r.ID>n[1]&&r.ID<n[2]));return row&&{row,near:[n[1],n[2]]}});
  rule('read',b=>free().find(r=>r.ID===(READ_PLOT[b.ID]||[])[0]));
  for(const [id,f] of [...found].sort((a,b)=>a[0]-b[0])){
    const b=buffs.find(x=>x.ID===id),l=nums(f.row.EffectParamList),mine=nums(b.ParamList),also=[];
    if(f.by==='icon'&&own(b).some(st=>sameName(f.row,st)))also.push('name');
    if(mine.length&&f.by!=='params'&&equal(l,mine))also.push('params');
    const list=out.get(f.row.ID)||[];list.push({buff:id,name:b.InBattleBindingKey,more:all.filter(n=>n.startsWith(b.InBattleBindingKey+'_')).sort(),by:f.by,also:also.length?also:undefined,
      status:f.st?f.st.StatusID:undefined,statusName:f.st?f.st.StatusName:undefined,modifier:f.st?f.st.ModifierName:undefined,near:f.near,params:mine});out.set(f.row.ID,list);
  }
  return out;
}
/* one entry per GridFightSpotLight ID; the subtitle is its tags in game order, e.g. "1-Cost · DPS" */
function plotEntities(){
  const list=rows('cwPlot');if(!list.length)return [];
  const seasons=plotSeasons(),abilities=plotAbilities(),seen=new Set(),out=[];
  for(const r of list){
    if(seen.has(r.ID))continue;seen.add(r.ID);
    out.push({group:PLOT_GROUP,id:r.ID,label:plain(r.Name)||'Plot Armor '+r.ID,sub:(r.Tag||[]).map(plotTagName).join(' · '),row:r,
      cw:{plot:true,tab:'plot',tags:r.Tag||[],diff:r.EnemyDiffLvAdd||0,seasons,abilities:abilities.get(r.ID)},icon:r.Icon||undefined,search:r.JsonPath?stem(r.JsonPath):''});
  }
  return out;
}
/* why the Abilities tab shows these abilities, and what is missing (queries.js abilityGroups) */
function plotAbilityBasis(en){
  const list=en.cw.abilities||[],config=en.row&&en.row.JsonPath?stem(en.row.JsonPath)+'.json':null;
  const status=a=>'the in-battle status of its modifier '+a.modifier+' (StatusConfig '+a.status+(plain(a.statusName)?', “'+plain(a.statusName)+'”':'')+')';
  const why=a=>({icon:()=>status(a)+' has this Plot Armor’s icon',name:()=>status(a)+' has this Plot Armor’s name',
    params:()=>'its values are exactly this Plot Armor’s parameters, and those of no other whose ability is not known otherwise',
    part:()=>'its values are among this Plot Armor’s parameters, and among those of no other whose ability is not known otherwise',
    order:()=>'the stage buffs follow the IDs of their Plot Armors here, and between those of the buffs before and after it ('+(a.near||[]).join(' and ')+') this is the only one without an ability',
    read:()=>'read by hand: '+(READ_PLOT[a.buff]||[])[1]}[a.by]||(()=>'linked'))()
    +(a.also||[]).map(k=>k==='name'?'; the status also has its name':'; the values are its parameters too').join('');
  return list.map(a=>a.name+' (stage buff GridFightSpotLightMazebuff '+a.buff+(a.params.length?', ParamList ['+a.params.join(', ')+']':', no parameters')+') is this Plot Armor’s: '+why(a)+'.').join(' ')
    +' Inferred, as no table ties the two together. '+(config?'The ability is the part that has to be worked out in battle; the rest is in its level config '+config+', which is not in the game data.':'This Plot Armor has no level config, so all of it is here.')
    +' role_id is the character that has the Plot Armor: the ability looks for the ally with that ID. #ADF_1, #ADF_2, … are the buff’s parameters; other inputs are set in battle and show as names.';
}
/* ----- characters (GridFightRoleBasicInfo) -----
   A Currency Wars character's ID is the character ID in Season 1 (1001…; a few versions add a digit: 11011, 12041),
   character ID × 100 + 2 in Season 2 (140502 = Anaxa), with versions before the 2 (Aeon ★ Aha 151112, 151122, 151132).
   Named as its character in the Viewer, else in ActivityAvatarConfig (6042, IsFakeAvatar: King Pom-Pom, as the user saw
   it in the index), else by its ID. */
const COSTS=[1,2,3,4,5,7];
/* the character index's categories as the game names them (user, 2026-12-11): N-Cost Character, 1 to 7 without 6 */
const COST_TABS=COSTS.map(n=>['cost'+n,n+'-Cost Character']);
/* cost: Rarity (1 to 5, GridFight_AvatarRarity), but 7 for GridFight_SevenPriceRoleIdList (Aeon ★ Aha 151132; user: its
   versions cost 4, 5 and 7) */
function roleCost(){const seven=constIds('GridFight_SevenPriceRoleIdList');return r=>seven.has(r.ID)?7:r.Rarity}
/* On-Field and Off-Field versions: a character with an on- or off-field type (FrontBackType) has only that one, one
   without has both; GridFightRoleStar has Front… and Back… data exactly so (1409, Season 1, has neither) */
const roleVersions=r=>r.FrontBackType?[r.FrontBackType]:['Front','Back'];
/* one entry per GridFightRoleBasicInfo ID. prev: the entries so far, for the Viewer's character names and icons.
   Versions of one character in a season (Aeon ★ Aha: costs 4, 5, 7; Season 1: Bronya, Jing Yuan, Silver Wolf LV.999)
   are entries of their own with a switch between them (family); the index lists the character once (main), as its
   highest cost (user: Aha only under 7-Cost Character), then the one not on GridFight_InitialExceptRoleIdList */
/* the DMG Amplification a character gets per Eidolon, 1 to 6 (GridFightRankAttachment: a row per character, Eidolon and
   star, the same at every star; Clara 10% to 60%); undefined for the ones whose values are all 0. Build only: the
   table is large and mostly zeros */
let rankBonus=null,rankBonusOf=null;
function eidolonBonus(id){
  const list=rows('cwRankBonus');
  if(rankBonusOf!==list){rankBonusOf=list;rankBonus=new Map();for(const r of list){const p=(r.GeneralPropertyModifyList||[]).find(x=>x.PropertyType==='ExtraAllDamageTypeAddedRatio4');if(!rankBonus.has(r.RoleID))rankBonus.set(r.RoleID,[]);rankBonus.get(r.RoleID)[r.Rank-1]=p&&p.Value?Number(val(p.Value)):0}}
  const l=rankBonus.get(id);return l&&l.some(Boolean)?l:undefined;
}
/* the special table a character has, shown on a tab of its own (ui/cwtables.js; user, 2026-12-12: Phainon's Torchflame "should
   be another tab"; do others have one?). GridFightTraitEffect says what kind of effect each Bond has, and these kinds are
   one character's (their Bonds are Unique): Phainon, Clara, Jade and Aha in Season 2, Black Swan (30021) and Silver Wolf
   LV.999 (30061 to 30063) in Season 1. Two more by other means: Cyrene (Season 1), whose Bond Beloved One (3004) brings her
   Poems, and Season 2's Silver Wolf LV.999, the only one who can wear what GridFightSPSilverWolfChoose offers */
const EFFECT_TABLE={PhanionUnique:'torchflame',ClaraEnhance:'modifications',JadeShop:'market',AhaUnique:'miracles'},ENHANCE_TABLE={30021:'cards',30061:'hacking',30062:'hacking',30063:'hacking'};
function roleTable(r){
  const effects=(r.TraitList||[]).flatMap(id=>(rows('cwTrait').find(x=>x.ID===id)||{}).TraitEffectList||[]);
  for(const id of effects){const e=rows('cwTraitEffect').find(x=>x.ID===id),k=e&&(e.TraitEffectType==='SelectEnhance'?ENHANCE_TABLE[id]:EFFECT_TABLE[e.TraitEffectType]);if(k)return k}
  if((r.TraitList||[]).includes(3004)&&rows('cwGoods').length)return 'poems';
  const offered=new Set(rows('cwWolfChoice').map(x=>x.EquipID));
  return rows('cwEquip').some(x=>offered.has(x.ID)&&(x.DressRuleParamList||[]).includes(r.ID))?'components':undefined;
}
/* Torchflame: also what absorbing each kind of character gives at max star (MaxStarBonusID: a crystal ore), in the order
   of the table's rows */
const tableOf=r=>{const table=roleTable(r);return {table,torch:table==='torchflame'?rows('cwTorch').map(x=>bonusItems([x.MaxStarBonusID])||null):undefined}};
function roleEntities(prev){
  const list=rows('cwRole');if(!list.length)return [];
  const cost=roleCost(),later=constIds('GridFight_InitialExceptRoleIdList');
  const chars=new Map((prev||[]).filter(e=>e.group==='Characters').map(e=>[e.id,e])),act=new Map(rows('activityAvatar').map(r=>[r.AvatarID,r]));
  const families=new Map();for(const r of list){const k=r.SeasonID+'|'+r.AvatarID;if(!families.has(k))families.set(k,[]);families.get(k).push(r)}
  const seen=new Set(),out=[];
  for(const r of list){
    if(seen.has(r.ID))continue;seen.add(r.ID);
    const fam=families.get(r.SeasonID+'|'+r.AvatarID).slice().sort((a,b)=>cost(b)-cost(a)||later.has(a.ID)-later.has(b.ID)||a.ID-b.ID);
    const c=chars.get(r.AvatarID),a=act.get(r.AvatarID),icon=c&&c.row?c.row.AvatarSideIconPath||c.row.DefaultAvatarHeadIconPath:a&&(a.AvatarSideIconPath||a.DefaultAvatarHeadIconPath);
    out.push({group:ROLE_GROUP,id:r.ID,label:(c&&c.label)||(a&&plain(a.AvatarName))||'Character '+r.ID,sub:'',row:r,
      cw:{char:true,tab:'cost'+cost(r),cost:cost(r),seasons:r.SeasonID?[r.SeasonID]:[],versions:roleVersions(r),avatar:r.AvatarID,
        family:fam.length>1?fam.map(x=>x.ID):undefined,main:fam[0].ID===r.ID||undefined,levels:roleLevels(r),nova:(trialRow(r)||{}).EnhancedID?true:undefined,eidolons:eidolonBonus(r.ID),...tableOf(r),
        stars:rows('cwRoleStar').filter(x=>x.ID===r.ID).map(x=>x.Star).sort((a,b)=>a-b)},icon:icon||undefined,search:''});
  }
  return out;
}
/* default skill levels: Currency Wars characters are trial characters (SpecialAvatarID) at world level
   GridFight_SpecialAvatarWorldLevel (6), whose CustomSkillTreeKey names a skill-tree preset: W5_Standard_70-80 for 135
   of the 140 (Basic ATK 5, Skill, Ultimate and Talent 8); 4 have MaxWithInLevel and 1 None, which no preset file
   holds. The preset's points by skill (AvatarSkillTreeConfig's anchors: Point01 levels Basic ATK, 02 Skill, 03
   Ultimate, 04 Talent and Assist, 19 memosprite skills, 20 memosprite talents, 22 Elation Skill, 23 SkillAeon) */
const PRESET_SKILL={Point01:'basic',Point02:'skill',Point03:'ultimate',Point04:'talent',Point19:'memoSkill',Point20:'memoTalent',Point22:'elation',Point23:'aeon'};
const trialLevel=()=>{const c=rows('cwConst').find(x=>x.ConstValueName==='GridFight_SpecialAvatarWorldLevel');return c&&c.Value?c.Value.IntValue:undefined};
/* its EnhancedID says that the trial character is the Novaflare version (cw.nova): such a character has all else from that one, too, as its
   GridFightRoleStar rows replace Novaflare skills (SkillOverrideSrc 1100402, …) and its config uses Novaflare abilities */
const trialRow=r=>rows('specialAvatar').find(x=>x.SpecialAvatarID===r.SpecialAvatarID&&(x.WorldLevel||0)===(trialLevel()||0));
function roleLevels(r){
  const wl=trialLevel(),sa=trialRow(r);if(!sa)return undefined;
  const p=rows('skillPreset').find(x=>x.Name===sa.CustomSkillTreeKey);
  /* a point is a level, or LevelType MaxWithCharacterLevel: the highest the character's level allows (MaxWithInLevel) */
  const pts=p?p.PresetList.filter(x=>PRESET_SKILL[x.Anchor]):[];
  return {special:sa.SpecialAvatarID,worldLevel:wl,key:sa.CustomSkillTreeKey||undefined,level:sa.Level,
    skills:pts.some(x=>x.Level)?Object.fromEntries(pts.filter(x=>x.Level).map(x=>[PRESET_SKILL[x.Anchor],x.Level])):undefined,
    max:pts.some(x=>x.LevelType==='MaxWithCharacterLevel')||undefined};
}
/* the default level of one of its skills, or undefined where the preset does not say */
function roleSkillLevel(en,row){
  const L=en.cw.levels&&en.cw.levels.skills;if(!L)return undefined;
  const a=row.AttackType,t=row.SkillTriggerKey||'';
  if(isServantEntry(en))return a==='Servant'?L.memoSkill:/^SkillP/.test(t)?L.memoTalent:undefined;
  return a==='Normal'?L.basic:a==='BPSkill'?L.skill:a==='Ultra'?L.ultimate:a==='ElationDamage'?L.elation:a==='Assist'?L.talent:a==='Servant'?L.memoSkill:/^SkillAeon/.test(t)?L.aeon:/^SkillP/.test(t)?L.talent:undefined;
}
/* how the default skill levels of a character come about, for its Abilities and Skill text tabs. Off-Field skills have
   none (no row of GridFightBackBESkillConfig has a Level, and each skill has one row): every star has skills of its own
   instead, with other values (all 84 Off-Field versions), so there is no level picker either (user, 2026-12-12: March
   7th (Preservation)'s page said to pick a level) */
function roleLevelNote(en){
  if(en.cwv&&en.cwv.v==='Back')return 'Off-Field skills have no levels (GridFightBackBESkillConfig has one row for each), so there is none to pick: their values go by the star level, chosen above.';
  const l=en.cw.levels;if(!l)return 'Defaults: the Viewer’s, as no trial character (SpecialAvatar) was found for it.';
  const servant=isServantEntry(en),memo=s=>[['memosprite skills',s.memoSkill],['memosprite talents',s.memoTalent]];
  const s=l.skills,list=s?(servant?memo(s):[['Basic ATK',s.basic],['Skill',s.skill],['Ultimate',s.ultimate],['Talent',s.talent],['Elation Skill',s.elation],...memo(s)]).filter(x=>x[1]).map(x=>x[0]+' '+x[1]).join(', '):'';
  return 'Defaults: Currency Wars characters are trial characters. '+(servant?'Its character':'This one')+' is SpecialAvatar '+l.special+' at world level '+l.worldLevel+' (GridFight_SpecialAvatarWorldLevel): level '+l.level+', skill-tree preset '+(l.key||'none')+
    (s?' (SkillTreePointPreset): '+list+'.':l.max?' (SkillTreePointPreset): the highest its level allows, which the Viewer’s defaults are ('+(servant?'6':'Basic ATK 6, Skill, Ultimate and Talent 10')+').':', which sets no skill levels, so the Viewer’s defaults apply.')+' Skills with a lower maximum are capped.'+
    /* user, 2026-12-12 */
    (s?' In game these are the levels of the trial character, and of your own character where Mapping raises its traces to them; where your own character’s trace is at a higher level, the game uses that level (pick it above).':'');
}
/* the skills a version has only in Currency Wars: rows with a name or text of their own in GridFightFrontSkill (or the
   Off-Field skills, all Currency Wars' own), as against replacing rows with parameters only, which borrow the replaced
   skill's name and text, and the character's own skills (user, 2026-12-12: these first) */
function cwOwnSkill(view,row){
  const w=view.cwv;if(!w||!row)return false;
  if(w.v==='Back')return true;
  if((w.own||[]).includes(row.SkillID))return false;
  return !!(row.SkillDesc||row.SkillName&&!row.borrowed);
}
/* ----- servants (memosprites) -----
   One entry per character that has one (user, 2026-12-14: "add servants to CW section"). The abilities of 12 characters'
   On-Field versions, 6 a season, create the normal game's servant (CreateServant; AvatarServantConfig, ServantID 10000 +
   character ID). GridFightServantStar holds what Currency Wars changes about it, per star: its config
   (JsonOverrideConfig) and skills (SkillOverrideSrc -> SkillOverrideDest, 0 for a new one: GridFightServantSkill). Where the
   row names neither (Castorice's; in Season 2 also Hyacine's and Robin • Summeretto's) or there is no row (Evernight's,
   Cyrene's), it is as in the normal game. Off-Field, five have one too: a Battle Event of its own (GridFightBackServant
   ServantBEID) with the skills BESkillIDList, which its character's list in GridFightRoleStar holds as well.
   ID: the character's, as in both tables (ID, RoleID). The ServantID (cw.sid) could not be the address: Evernight's and
   Cyrene's have none of their own, so both seasons' have the same, and Season 2's (1000000 + character ID) are skill IDs
   too. cw.own: the versions that differ from the normal game. GridFightServantStar also has five IDs that are no
   character's (9156, 9162, 9174, 9177, 9187; nor is there a config, skill or ability for them): left out */
const isServantEntry=en=>!!en&&!!en.cw&&en.cw.kind==='servant';
/* the entries with On-Field and Off-Field versions, stars and skills: characters and their servants */
const hasVersions=en=>!!en&&!!en.cw&&(!!en.cw.char||isServantEntry(en));
const frontServantRows=id=>rows('cwServantStar').filter(r=>r.ID===id),backServantRows=id=>rows('cwBackServant').filter(r=>r.RoleID===id&&r.ServantBEID);
const changesServant=r=>!!r.JsonOverrideConfig||(r.SkillOverrideDest||[]).some(Boolean);
/* prev: the entries so far, for the characters and the servants' names */
function servantEntities(prev){
  const normal=new Map(rows('servant').map(r=>[r.ServantID,r])),viewer=new Map((prev||[]).filter(e=>e.group==='Servants').map(e=>[e.id,e])),out=[];
  for(const e of (prev||[]).filter(x=>x.cw&&x.cw.char)){
    const r=normal.get(10000+e.cw.avatar);if(!r)continue;
    const front=frontServantRows(e.id),versions=[...(rows('cwServantStar').length&&e.cw.versions.includes('Front')?['Front']:[]),...(backServantRows(e.id).length?['Back']:[])];
    if(!versions.length)continue;
    const sid=front.length?front[0].ServantID:r.ServantID;
    out.push({group:KIND.servant.group,id:e.id,label:(viewer.get(r.ServantID)||{}).label||'Servant '+r.ServantID,sub:e.label,row:r,
      cw:{kind:'servant',tab:'servants',seasons:e.cw.seasons,versions,stars:e.cw.stars,avatar:e.cw.avatar,levels:e.cw.levels,sid,normal:r.ServantID,
        own:[...(front.some(changesServant)?['Front']:[]),...(versions.includes('Back')?['Back']:[])]},
      icon:r.HeadIcon||undefined,search:[...new Set([sid,r.ServantID])].join(' ')});
  }
  return out;
}
/* a servant's version at one star, an entry as roleView's. On-Field: its config, the skills GridFightServantStar gives it at
   that star and those of the normal game it keeps (own). Off-Field: its Battle Event with its config and skills */
function servantView(en,v,star){
  const ids=l=>[...new Set((l||[]).filter(Boolean))];
  if(v==='Back'){
    const all=backServantRows(en.id),r=all.find(x=>x.Star===star)||all[0]||{},role=roleStars(en).find(x=>x.Star===r.Star)||{};
    const data=rows('beData').find(x=>x.BattleEventID===r.ServantBEID),cfgRow=rows('beConfig').find(x=>x.BattleEventID===r.ServantBEID);
    return Object.assign(Object.create(en),{config:data&&data.Config?stem(data.Config):undefined,cwv:{v,star,r,be:r.ServantBEID,cfgRow,data,ids:ids(r.BESkillIDList),shown:role.BackShowSkillIDList||[]}});
  }
  const r=frontServantRows(en.id).find(x=>x.Star===star)||{},replaced=new Set(ids(r.SkillOverrideSrc));
  return Object.assign(Object.create(en),{config:stem(r.JsonOverrideConfig||en.row.Config||''),
    /* the field's name is the game's own */
    cwv:{v,star,r,ids:ids([...(r.SkillOverrideDest||[]),...(r.ServantShowSkiilIDList||[])]),shown:r.ServantShowSkiilIDList||[],own:(en.row.SkillIDList||[]).filter(id=>!replaced.has(id))}});
}
/* the Battle Event of an Off-Field version (Lingsha's row at 4 stars names none, those at 1 to 3 do) */
const offFieldEvent=en=>(isServantEntry(en)?backServantRows(en.id).map(r=>r.ServantBEID):roleStars(en).map(r=>r.BEID)).find(Boolean);
const cwView=(en,v,star)=>isServantEntry(en)?servantView(en,v,star):roleView(en,v,star);
/* a character's servant and a servant's character, as entries (both have the character's ID) */
const servantOf=en=>kindById('servant',en.id);
const otherHalf=en=>isServantEntry(en)?roleById(en.id):servantOf(en);
/* for a view, the other half's view in the same version and star: each lists the other's abilities, and a character's Skill text
   ends with its servant's skills, as in the Viewer (queries.js linkedEntities) */
function linkedView(view){
  const e=otherHalf(view),{v,star}=view.cwv;
  return e&&e.cw.versions.includes(v)?[{relation:isServantEntry(view)?'Summoner':'Servant',en:cwView(e,v,star)}]:[];
}
/* a character's version (Front: On-Field, Back: Off-Field) at one star (GridFightRoleStar), for its Abilities and Skill
   text tabs: an entry like the character's, with the config its abilities come from and the skills it has (cwv).
   On-Field: JsonOverrideConfig, the skills SkillOverrideDest (the character's own skills, replaced) and
   FrontShowSkillIDList (GridFightFrontSkill). Off-Field: its Battle Event (BEID: GridFightBackBEConfig and
   GridFightBackBEData, which are Battle Events in the Viewer) with its config, BackAbilityName, and the skills
   BESkillIDList and BackShowSkillIDList (GridFightBackBESkillConfig), but its servant's, which its servant's view has
   (Hyacine's and Little Ica's talents are both SkillP01). On-Field also keeps the character's own skills
   (AvatarConfig SkillList, AvatarSkillConfig) that SkillOverrideSrc does not replace (own): Anaxa replaces none of
   hers and only adds a talent */
const roleStars=en=>rows('cwRoleStar').filter(x=>x.ID===en.id).sort((a,b)=>a.Star-b.Star);
function roleView(en,v,star){
  const all=roleStars(en),r=all.find(x=>x.Star===star)||all[0]||{},ids=l=>[...new Set(l.filter(Boolean))];
  if(v==='Back'){
    const data=rows('beData').find(x=>x.BattleEventID===r.BEID),cfgRow=rows('beConfig').find(x=>x.BattleEventID===r.BEID);
    const servant=servantOf(en),theirs=servant&&servant.cw.versions.includes('Back')?servantView(servant,v,r.Star).cwv.ids:[];
    return Object.assign(Object.create(en),{config:data&&data.Config?stem(data.Config):undefined,cwv:{v,star:r.Star,r,be:r.BEID,cfgRow,data,ids:ids([...(r.BESkillIDList||[]),...(r.BackShowSkillIDList||[])]).filter(id=>!theirs.includes(id)),shown:r.BackShowSkillIDList||[]}});
  }
  const avatar=rows('avatar').find(x=>x.AvatarID===en.cw.avatar),replaced=new Set((r.SkillOverrideSrc||[]).filter(Boolean));
  return Object.assign(Object.create(en),{config:r.JsonOverrideConfig?stem(r.JsonOverrideConfig):undefined,cwv:{v,star:r.Star,r,ids:ids([...(r.SkillOverrideDest||[]),...(r.FrontShowSkillIDList||[])]),shown:r.FrontShowSkillIDList||[],
    /* the skills it keeps: its character's, or that one's Novaflare version's */
    own:avatar?(en.cw.nova?novaIds(avatar.SkillList,'avatarSkill','SkillID'):avatar.SkillList||[]).filter(id=>!replaced.has(id)):[]}});
}
/* GridFightFrontSkill rows (every level) of these skill IDs: the whole table in the build, its pieces in the browser */
function frontSkillRows(ids){
  if(!S.remote){const want=new Set(ids);return rows('cwFrontSkill').filter(r=>want.has(r.SkillID))}
  const x=need('cwskills'),out=[];
  for(const id of ids){let n=x.shards.length-1;while(n>0&&x.shards[n]>id)n--;out.push(...(need('cwskill:'+n).get(id)||[]))}
  return out;
}
function roleName(id){
  const e=roleById(id);if(e)return e.label;
  const r=rows('cwRole').find(x=>x.ID===id),avatar=r?r.AvatarID:id,c=S.ents.find(x=>x.group==='Characters'&&x.id===avatar);
  if(c)return c.label;
  const a=rows('activityAvatar').find(x=>x.AvatarID===avatar);
  return (a&&plain(a.AvatarName))||'Character '+id;
}

/* ----- seasons ----- */
let entsOf=null,ents=[],equip=[],plots=[],roles=[],byId=new Map(),plotIds=new Map(),roleIds=new Map(),kindLists=new Map(),kindIds=new Map();
const cwEnts=()=>{
  if(entsOf!==S.ents){entsOf=S.ents;ents=(S.ents||[]).filter(isCw);equip=ents.filter(e=>!e.cw.plot&&!e.cw.char&&!e.cw.kind);plots=ents.filter(e=>e.cw.plot);roles=ents.filter(e=>e.cw.char);
    byId=new Map(equip.map(e=>[e.id,e]));plotIds=new Map(plots.map(e=>[e.id,e]));roleIds=new Map(roles.map(e=>[e.id,e]));
    /* Bonds, Investment Strategies, … (core/cwmore.js): cw.kind */
    kindLists=new Map();kindIds=new Map();
    for(const e of ents)if(e.cw.kind){if(!kindLists.has(e.cw.kind))kindLists.set(e.cw.kind,[]);kindLists.get(e.cw.kind).push(e);kindIds.set(e.cw.kind+'|'+e.id,e)}}
  return ents;
};
const kindEnts=k=>(cwEnts(),kindLists.get(k)||[]);
const kindById=(k,id)=>(cwEnts(),kindIds.get(k+'|'+id));
const equipEnts=()=>(cwEnts(),equip),plotEnts=()=>(cwEnts(),plots),roleEnts=()=>(cwEnts(),roles);
/* equipment or a consumable by ID; Plot Armor and characters by ID (numberings of their own) */
const cwById=id=>(cwEnts(),byId.get(id));
const plotById=id=>(cwEnts(),plotIds.get(id));
const roleById=id=>(cwEnts(),roleIds.get(id));
function cwSeasons(){const s=new Set();for(const e of cwEnts())for(const n of e.cw.seasons)s.add(n);return [...s].sort((a,b)=>a-b)}
const latestSeason=()=>{const s=cwSeasons();return s.length?s[s.length-1]:undefined};
/* the season chosen in the sidebar or on the search page: a number, or ALL_SEASONS (user, 2026-12-12: "add All seasons to
   the Season toggle in CW sidebar (season 2 still default)"); the latest one unless another was picked. season= in the
   address */
const ALL_SEASONS='all';
const cwSeason=()=>{const s=cwSeasons();return S.cwSeason===ALL_SEASONS||s.includes(S.cwSeason)?S.cwSeason:s[s.length-1]};
const seasonName=s=>s===ALL_SEASONS?'all seasons':'Season '+s;
/* an entry without a season row is listed in every season */
const inSeason=(en,season)=>season===ALL_SEASONS||!en.cw.seasons.length||en.cw.seasons.includes(season);
/* the group of the sidebar an entry is in: its tab, which can be another one in the chosen season (tabIn: an Affix that is out of
   the pool in one season and was in it in another) */
const tabOf=en=>en.cw.tabIn?en.cw.tabIn[cwSeason()]??en.cw.tab:en.cw.tab;
/* the season an entry's page shows, always a number: the chosen one if the entry is in it, otherwise (and with all
   seasons) the entry's latest */
const seasonOf=en=>{const s=cwSeason();return s!==ALL_SEASONS&&inSeason(en,s)?s:en.cw.seasons[en.cw.seasons.length-1]??latestSeason()};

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

export {tabOf, ALL_SEASONS, seasonName, kindEnts, kindById, CW_GROUP, PLOT_GROUP, ROLE_GROUP, COST_TABS, CW_TABS, TAB_NAME, TAB_OF, TAB_NOTE, isCw, isPlot, typeName, atlasBanList, cwEntities, plotEntities, plotAbilityBasis, plotTag, plotTagName, roleName, roleEntities, roleById, roleEnts, constIds, roleView, roleStars, isServantEntry, hasVersions, servantEntities, servantView, cwView, offFieldEvent, servantOf, linkedView, roleSkillLevel, roleLevelNote, cwOwnSkill, frontSkillRows, cwEnts, equipEnts, plotEnts, cwById, plotById, cwSeasons, latestSeason, cwSeason, inSeason, seasonOf, cwRecipes, madeBy, usedIn};
