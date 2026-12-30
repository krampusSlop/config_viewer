/* Currency Wars: Bonds, Investment Strategies, Investment Environments, Voyage Companions, Opponents and Affixes (user,
   2026-12-12: add these categories), Items (the same day: what the game's index leaves out, such as the Basic Weapon
   Box). Runs in the build (buildEntities) and in the browser, like core/cw.js. The pages that are not lists of entries
   (Expected Profit, the gambits, …) are in core/cwseason.js. Tables, by exact file name (classify.js CW_TABLES):
   Bonds: GridFightTraitBasicInfo (cwTrait), GridFightSeasonTraitShow (cwTraitShow: the Bond Index, per season, in its
     order), GridFightTraitLayer (cwTraitLayer: the levels), GridFightTraitMazebuff (cwTraitBuff: each level's text and
     its stage ability), GridFightTraitMazebuffPlus (cwTraitBuffPlus: more values of a level), GridFightTraitRemark
     (cwTraitRemark), GridFightSubTraitBasicInfo (cwSubTrait: the versions of four Bonds).
   Investment Strategies: GridFightAugment (cwAugment), GridFightSeasonAugment (cwSeasonAugment), GridFightAugmentRemark
     (cwAugmentRemark), GridFightAugmentMazebuff (cwAugmentBuff: the stage buffs that add their battle abilities).
   Investment Environments: GridFightPortalBuff (cwPortal), GridFightSeasonPortal (cwSeasonPortal), GridFightPortalRemark
     (cwPortalRemark); the supplies a run starts with: GridFightBasicBonusPoolV2 (cwBonus) and GridFightCombinationBonus
     (cwComboBonus), by rank GridFightDivisionStage (cwRankStage), GridFightDivisionInfo (cwRankInfo) and
     GridFightDivisionLevelShow (cwRankName), read by the build only (cwSupplies), and GridFightNpcConfig (cwNpc).
   Advantage Layout: GridFightTalent (cwTalent), GridFightSeasonTalent (cwSeasonTalent; Season 1's: cwSeasonTalentOld), and
     the item they cost from ItemConfig (cwTalentItem, made here like cwCoin).
   Voyage Companions: GridFightPetPal (cwPal), GridFightPetPalEff (cwPalEff), GridFightPetPalEffHandBook (cwPalBook).
   Opponents: GridFightCamp (cwCamp), GridFightCampSeason (cwCampSeason: each season's enemies), GridFightMonster
     (cwMonster: each enemy's MonsterTier); the enemies are the Viewer's monsters (MonsterConfig).
   Affixes: GridFightAffixConfig (cwAffix), GridFightAffixMazebuff (cwAffixBuff: its stage ability).
   Items: GridFightForge (cwForge: what each lets you choose), GridFightItems (cwItem: name and icon), GridFightSeasonItem
     (cwSeasonItem), GridFightGamePlayResource (cwResource: the resources of a run), and Gold Coins from ItemConfig
     (cwCoin, a one-row table made here, as the browser never gets ItemConfig).
   Store Items: GridFightSpecialGoods (cwGoods), GridFightTrailblazeGoods (cwTrailGoods), GridFightJadeUniqueTrait
     (cwJadeGoods), and their stage buffs GridFightEhanceMazebuff (cwGoodsBuff) and GridFightTraitMazebuffS2
     (cwTraitBuffS2). */
import {S} from './state.js';
import {rows, text, keyText} from './text.js';
import {stem, val} from './decode.js';
import {versionOf} from './classify.js';

const plain=h=>{const t=text(h);return t===undefined?undefined:String(t).replace(/<[^>]*>/g,'')};
/* the kinds: their group, address, names and the index's tabs (the sidebar's groups). Tab names are the game's where
   it has them: Faction Bond, School Bond, Prismatic, Golden, Silver, All Investment Environments, Voyage Companion Index,
   All Affixes (TextMap); "Opponent Index" names the game's screen (it has no tabs); the "Other …" / "Not in the index"
   groups are the site's, for entries the index leaves out, and so is "Not in pool" (user, 2026-12-23), for Affixes that an
   update took out in the middle of a season */
const KIND={
  /* characters' memosprites, called Servants as in the Viewer. They stand next to the characters, and their pages are like
     the characters' (model: core/cw.js servantEntities; pages: ui/cwservants.js) */
  servant:{group:'Currency Wars servants',path:'servant',landing:'servants',title:'Servants',one:'Servant',many:'Servants',
    tabs:[['servants','All Servants']]},
  bond:{group:'Currency Wars Bonds',path:'bond',landing:'bonds',title:'Bonds',one:'Bond',many:'Bonds',
    tabs:[['faction','Faction Bond'],['school','School Bond'],['bondother','Other Bonds']]},
  strategy:{group:'Currency Wars Investment Strategies',path:'investment-strategy',landing:'investment-strategies',title:'Investment Strategies',one:'Investment Strategy',many:'Investment Strategies',
    tabs:[['prismatic','Prismatic'],['gold','Golden'],['silver','Silver'],['strategyother','Other']]},
  environment:{group:'Currency Wars Investment Environments',path:'investment-environment',landing:'investment-environments',title:'Investment Environments',one:'Investment Environment',many:'Investment Environments',
    tabs:[['env','All Investment Environments'],['envother','Not in the index']]},
  companion:{group:'Currency Wars Voyage Companions',path:'voyage-companion',landing:'voyage-companions',title:'Voyage Companions',one:'Voyage Companion',many:'Voyage Companions',
    tabs:[['pal','Voyage Companion Index'],['palother','Not in the index']]},
  opponent:{group:'Currency Wars Opponents',path:'opponent',landing:'opponents',title:'Opponents',one:'Opponent',many:'Opponents',
    tabs:[['opp','Opponent Index'],['oppreward','Reward Nodes']]},
  affix:{group:'Currency Wars Affixes',path:'affix',landing:'affixes',title:'Affixes',one:'Affix',many:'Affixes',
    tabs:[['affix','All Affixes'],['affixgone','Not in pool']]},
  /* not an index of the game. The first four tabs are the items' types (GridFightForge ForgeTypeDesc) */
  item:{group:'Currency Wars Items',path:'item',landing:'items',title:'Items',one:'Item',many:'Items',
    tabs:[['weaponbox','Weapon Box'],['contract','Employment Contract'],['codex','Codex'],['invitation','Invitation'],['resource','Resources']]},
  /* a group per store. The names are from the game's texts: "Aha's Miracles", "Trailblaze Store", Jade's "black market
     store", "Cyrene's Poems" */
  goods:{group:'Currency Wars Store Items',path:'store-item',landing:'store-items',title:'Store Items',one:'Store Item',many:'Store Items',
    tabs:[['miracles','Aha’s Miracles'],['miracles7','Aha’s ascended Miracles'],['trail','Trailblaze Store'],['market','Jade’s black market'],['poems','Cyrene’s Poems']]},
  /* not an index: the members of a squad that are not characters (GridFightNpcConfig). One group, like the Affixes (user) */
  npc:{group:'Currency Wars NPCs',path:'npc',landing:'npcs',title:'NPCs',one:'NPC',many:'NPCs',
    tabs:[['npc','All NPCs']]},
  /* not an index: the game's Advantage Layout screen, with its two tabs */
  advantage:{group:'Currency Wars Advantages',path:'advantage',landing:'advantage-layout',title:'Advantage Layout',one:'Advantage',many:'Advantages',
    tabs:[['permanent','Permanent Advantage'],['seasonal','Seasonal Advantage']]},
};
const KINDS=Object.keys(KIND);
/* the kinds whose pages have an Abilities tab, and a Skill text tab */
const KIND_ABILITIES=new Set(['servant','bond','strategy','companion','affix','goods','advantage']),KIND_TEXT=new Set(['servant']);
const KIND_TABS=KINDS.flatMap(k=>KIND[k].tabs);
const kindOfGroup=g=>KINDS.find(k=>KIND[k].group===g);
/* the first row of each ID */
const firstRows=(list,key='ID')=>{const seen=new Set(),out=[];for(const r of list)if(!seen.has(r[key])){seen.add(r[key]);out.push(r)}return out};
/* ID -> the seasons it is in, from a season table */
function seasonsOf(kind,key){
  const m=new Map();for(const r of rows(kind)){if(!m.has(r[key]))m.set(r[key],[]);const l=m.get(r[key]);if(!l.includes(r.SeasonID))l.push(r.SeasonID)}
  for(const l of m.values())l.sort((a,b)=>a-b);return m;
}
/* the stage abilities named by buffs (InBattleBindingKey), with their sub-abilities (…_BE_Basic), for the Abilities tab.
   Build only: the browser gets the result in the entries (cw.abilities) */
function stageAbilities(buffs){
  if(!S.index)return undefined;
  const names=new Set(S.index.abilities.map(d=>d.name)),all=[...names],out=[];
  for(const b of buffs){
    const n=b&&b.InBattleBindingKey;if(!n||out.some(x=>x.name===n))continue;
    out.push({name:n,more:all.filter(x=>x.startsWith(n+'_')).sort(),buffs:buffs.filter(x=>x&&x.InBattleBindingKey===n).map(x=>x.ID),missing:names.has(n)?undefined:true});
  }
  return out.length?out:undefined;
}

/* 18 Bonds' level buffs name no ability (InBattleBindingKey is empty). Every Bond whose buffs name one names
   StageAbility_GridFight_Origin_<its ID>, and 8 of the 18 have abilities of that name too (Phantasmoon Games, Ingenious
   Artificer, six of Season 1), so those are linked by name; the other 10 have none. Build only */
function bondNamedAbilities(id,taken){
  if(!S.index)return undefined;
  const n='StageAbility_GridFight_Origin_'+id,l=[...new Set(S.index.abilities.map(d=>d.name))].filter(x=>(x===n||x.startsWith(n+'_'))&&!taken.has(x)).sort();
  return l.length?[{name:l[0],more:l.slice(1),byName:true}]:undefined;
}
/* the abilities of a Bond: its levels' (or by name), then those its versions' levels name (of: the version) */
function bondAbilities(id,subs,buffsOf){
  const versions=subs.flatMap(v=>(stageAbilities(buffsOf(v))||[]).map(a=>({...a,of:v}))),taken=new Set(versions.flatMap(a=>[a.name,...a.more]));
  const own=stageAbilities(buffsOf(id))||bondNamedAbilities(id,taken)||[];
  return own.length||versions.length?[...own,...versions]:undefined;
}

/* ----- Bonds (GridFightTraitBasicInfo) -----
   The game's Bond Index has two tabs, Faction Bond and School Bond (user, 2026-12-12). GridFightSeasonTraitShow lists the
   Bonds it shows per season: TraitType Class (School Bond) and none (Faction Bond). Order (user, 2026-12-12):
   TraitSortPriority, which gives the user's Faction list exactly (Phantasmoon Games, Beast Garden, Xianzhou Fleet, …
   Little Giant, Girls Band) and puts Summon after Counter among the School Bonds; GridFightSeasonTraitShow's own
   Priority does neither.
   Unique Bonds (one character's) and Plot Armor's Bonds (TraitType Spotlight) are not in it: "Other Bonds".
   Four Bonds have versions (GridFightSubTraitBasicInfo, by FatherTraitID), each with a name, effect and levels of its own
   (GridFightTraitLayer rows of the version's ID): Phantasmoon Games' three rules, tabs of the game's index (user's
   screenshot, 2026-12-12: Wishpower 3/5/7/9, Experience, Roll-Call), Season 1's Planet of Festivities (a "Giant Star"
   each) and Navigator (a character each), and Holy Grail of Destiny (before and after its release). */
/* the special table of a Bond, drawn by ui/cwtables.js on a tab of its own like the characters' (user, 2026-12-12), by the
   type of its effects (TraitEffectList of the Bond or of one of its versions, GridFightTraitEffect): Chimera (Beast Garden:
   GridFightChimeraInfo), HolyGrailPray (Holy Grail of Destiny: GridFightPrayQuest) and TraitBonus (GridFightTraitBonus:
   Wolf Hunt's Borisin grows at given amounts, type Enhance; Cosmic Scholar, Night Demigod and Phantasmoon Games' Wishpower
   give rewards at them, type Bonus). effect: its ID; of: the version it is of */
function bondTable(r,subs){
  const types=new Map(rows('cwTraitEffect').map(x=>[x.ID,x.TraitEffectType])),bonus=rows('cwTraitBonus');
  for(const v of [r,...subs])for(const id of v.TraitEffectList||[]){
    const type=types.get(id),has=t=>bonus.some(x=>x.ID===id&&x.BonusType===t);
    const table=type==='Chimera'?'chimeras':type==='HolyGrailPray'?'trials':type==='TraitBonus'&&has('Enhance')?'evolutions':type==='TraitBonus'&&has('Bonus')?'rewards':null;
    if(table)return {table,effect:id,of:v===r?undefined:v.ID};
  }
  return {};
}
/* build only: what the rewards of those tables hold, as the bonus tables are not sent (cwGives). Per GridFightPrayQuest row
   what it gives at once (AcceptBonus) and when completed (FinishBonus); per amount of a GridFightTraitBonus effect its
   rewards: TraitBonusParamList, as for Wolf Hunt that list agrees with the game's text (each level +50%) and BonusParamList
   does not, and for Phantasmoon Games BonusParamList repeats Night Demigod's */
function givesTable(){
  if(S.tables.cwGives)return;
  const trials=rows('cwTrial').filter(r=>r.AcceptBonus||r.FinishBonus),bonus=rows('cwTraitBonus').filter(r=>r.BonusType==='Bonus');if(!trials.length&&!bonus.length)return;
  S.tables.cwGives=[...trials.map(r=>({Of:'trial',ID:r.ID,Accept:r.AcceptBonus?bonusItems([r.AcceptBonus]):undefined,Finish:r.FinishBonus?bonusItems([r.FinishBonus]):undefined})),
    ...bonus.map(r=>({Of:'bonus',ID:r.ID,At:r.BonusThreshold||0,Gives:bonusItems((r.TraitBonusParamList||[]).map(x=>Number(val(x))))}))];
}
const BOND_TYPE={Class:'School Bond',Unique:'Unique',Spotlight:'Plot Armor'};
function bondEntities(){
  const list=rows('cwTrait');if(!list.length)return [];
  const show=new Map(rows('cwTraitShow').map(r=>[r.SeasonID+'|'+r.TraitID,r]));
  const layers=rows('cwTraitLayer'),buffs=new Map(rows('cwTraitBuff').map(r=>[r.ID,r]));
  const layersOf=id=>layers.filter(x=>x.TraitID===id).sort((a,b)=>a.Layer-b.Layer),buffsOf=id=>layersOf(id).map(x=>buffs.get(x.MazebuffID)).filter(Boolean);
  return firstRows(list).map(r=>{
    const s=show.get(r.SeasonID+'|'+r.ID),tab=s?(r.TraitType==='Class'?'school':!r.TraitType?'faction':'bondother'):'bondother';
    const own=layersOf(r.ID),subs=rows('cwSubTrait').filter(x=>x.FatherTraitID===r.ID);
    return {group:KIND.bond.group,id:r.ID,label:plain(r.TraitName)||'Bond '+r.ID,sub:tab==='bondother'?BOND_TYPE[r.TraitType]||r.TraitType||'':'',row:r,
      cw:{kind:'bond',tab,seasons:r.SeasonID?[r.SeasonID]:[],order:s?r.TraitSortPriority:undefined,type:r.TraitType||undefined,layers:own.map(x=>x.Layer),
        versions:subs.length?subs.map(x=>x.ID):undefined,abilities:bondAbilities(r.ID,subs.map(x=>x.ID),buffsOf),...bondTable(r,subs)},
      icon:r.MiniIconPath||r.IconPath||undefined,search:[r.TraitSearchKey,...subs.map(x=>x.TraitSearchKey)].filter(Boolean).join(' ')};
  });
}
/* ----- Investment Strategies (GridFightAugment) -----
   298 in Season 2: 109 Prismatic, 113 Golden ("Gold" in the data) and 76 Silver, as the user counts them. Plane of
   Appearance: ChapterLimitList (1 First Plane, 2 Second Plane, 3 Third Plane); empty means all three (user, 2026-12-12:
   the game lists all three for Crossover Bundle, whose list is empty). */
const QUALITY_TAB={Prismatic:'prismatic',Gold:'gold',Silver:'silver'};
const PLANES=[[1,'First Plane'],[2,'Second Plane'],[3,'Third Plane']];
/* An Investment Strategy's battle ability (user, 2026-12-12: link them, with the same note as Plot Armor's). 53
   strategies start their EffectParamList with the ID of a stage buff (GridFightAugmentMazebuff; its InBattleBindingKey
   is the ability), but as a 32-bit float, which at that size only holds multiples of 4: Fan Club's 35402000 is 35402002,
   Lucky One's 35402010 is 35402006 (both round to the same float). So the number leaves 2 to 5 buffs, of which it is, in
   this order:
   1. status: the one whose modifier's in-battle status StatusConfig names exactly as the strategy (21);
   2. params: the only one whose ParamList values are all among the strategy's other parameters (26);
   3. read: the one whose ability does what the description says (6, AUGMENT_READ).
   Strategy ID -> [{buff, name, more, by, why, ref, among}]. Build only, as Plot Armor's (cw.js plotAbilities). */
const AUGMENT_READ={150301:[35402003,'it gives the squad Energy at the first wave'],201001:[35402005,'it compares the attacker’s stars with the enemy’s and deals True DMG'],
  204101:[35402054,'it switches the battle to auto-battle'],352501:[35402045,'its ParamList holds the strategy’s values (200, 2, 100, 0.02) and no other candidate’s does'],
  252701:[35402029,'its status is “Super Battery”, which the description names'],203801:[35402052,'its ParamList starts with the strategy’s values (400, 20)']};
function strategyAbilities(){
  const out=new Map(),buffs=firstRows(rows('cwAugmentBuff'));if(!buffs.length||!S.index)return out;
  const names=new Set(S.index.abilities.map(d=>d.name)),all=[...names],nums=l=>(l||[]).map(x=>Number(val(x)));
  const ids=new Set(buffs.map(b=>Math.fround(b.ID)));
  const statuses=rows('status').filter(r=>/^MStageAbility_GridFight_Augment_\d+/.test(r.ModifierName||''));
  const within=(a,b)=>{const l=b.slice();return a.length>0&&a.every(x=>{const i=l.findIndex(y=>Math.abs(y-x)<1e-6);if(i<0)return false;l.splice(i,1);return true})};
  for(const r of firstRows(rows('cwAugment'))){
    const [ref,...rest]=nums(r.EffectParamList);if(ref===undefined||!ids.has(Math.fround(ref)))continue;
    const open=buffs.filter(b=>Math.fround(b.ID)===Math.fround(ref)),name=plain(r.HexName);
    const status=b=>statuses.find(x=>x.ModifierName.startsWith('M'+b.InBattleBindingKey+'_')&&plain(x.StatusName)===name);
    const byName=open.filter(b=>name&&status(b)),byParams=open.filter(b=>within(nums(b.ParamList),rest)),read=AUGMENT_READ[r.ID],byRead=read?open.filter(b=>b.ID===read[0]):[];
    const [b,by]=byName.length===1?[byName[0],'status']:byRead.length?[byRead[0],'read']:byParams.length===1?[byParams[0],'params']:[];
    if(!b||!names.has(b.InBattleBindingKey))continue;
    const st=by==='status'?status(b):undefined;
    out.set(r.ID,[{buff:b.ID,name:b.InBattleBindingKey,more:all.filter(n=>n.startsWith(b.InBattleBindingKey+'_')).sort(),by,ref,among:open.map(x=>x.ID),
      status:st?st.StatusID:undefined,modifier:st?st.ModifierName:undefined,why:by==='read'?read[1]:undefined,params:nums(b.ParamList)}]);
  }
  return out;
}
/* why the Abilities tab shows a strategy's ability */
function strategyAbilityBasis(en){
  const config=en.row&&en.row.JsonPath?stem(en.row.JsonPath)+'.json':'its level config';
  return (en.cw.abilities||[]).map(a=>a.name+' (stage buff GridFightAugmentMazebuff '+a.buff+', ParamList ['+a.params.join(', ')+']): the strategy’s first parameter, '+a.ref+
    ', is a stage buff’s ID rounded to a 32-bit float, so one of '+a.among.join(', ')+'; this one because '+(a.by==='status'?'StatusConfig names the in-battle status of its modifier '+a.modifier+' (status '+a.status+') as this strategy.'
    :a.by==='params'?'it is the only one whose ParamList values are all among the strategy’s other parameters.':a.why+'.')).join(' ')+
    ' Inferred: what starts the ability is in '+config+', which is not in the game data. #ADF_1, #ADF_2, … are the buff’s parameters; other inputs are set in battle and show as names.';
}
function strategyEntities(){
  const list=rows('cwAugment');if(!list.length)return [];
  const seasons=seasonsOf('cwSeasonAugment','AugmentID'),abilities=strategyAbilities(),anywhere=PLANES.map(([n])=>n);
  return firstRows(list).map(r=>({group:KIND.strategy.group,id:r.ID,label:plain(r.HexName)||'Investment Strategy '+r.ID,sub:'',row:r,
    cw:{kind:'strategy',tab:QUALITY_TAB[r.Quality]||'strategyother',seasons:seasons.get(r.ID)||[],quality:r.Quality,planes:(r.ChapterLimitList||[]).length?r.ChapterLimitList.slice().sort((a,b)=>a-b):anywhere,
      abilities:abilities.get(r.ID)},
    icon:r.MiniIconPath||r.IconPath||undefined,search:[r.AugmentSearchKey,r.JsonPath?stem(r.JsonPath):''].filter(Boolean).join(' ')}));
}
/* ----- Investment Environments (GridFightPortalBuff) -----
   72 in Season 2's index (user): the season's 73 but one with IfInBook unset. What one shows in game, ShowBonusIDList
   (at once) and DelayedShowBonus (later), are bonuses: GridFightBasicBonusPoolV2 rows (BonusType Item: GridFightItems IDs;
   SpecificAvatar: a character and its star; …) or GridFightCombinationBonus rows (several bonuses, BonusNumberList /
   10000 of each: Scent of Gunpowder's 20000 Basic Weapon Box = its "#1 Basic Weapon Box(es)", 2). Two are named here:
   BonusID 1, the only one these use without a BonusType, is Gold Coins: the quest "Claim the 99 Gold Coins" (7310139,
   GridFightGrantBonus 11166) is for a bonus of 99 of it. In 28 of the 30 Index Funds its amount and the costs of the two
   characters shown add up to 8 (Bloodflame's 9, and 7 for the one not in the index);
   RandomAvatar [cost, star] is a random character of that cost (its Value is the cost). Build only: the result is in
   the entries (cw.supplies, cw.later).
   Starting supplies (user, 2026-12-20: "add the full starting supplies except for the ones from Gold Blessing and Sustained
   Combat"; Talent Reserve's description calls them so). A run starts with list 90000, which no table names: 3 Gold Coins, 2
   random 1-Cost characters and one of a random pool (SUPPLY_POOL), as the user sees it in game; and with what its
   environment gives. Some environments have supplies of their own in place of that list (cw.whole): the Index Funds, whose
   ShowBonusIDList is all there is (checked in game by the user), told by its Gold Coins, which no other environment's list
   has; and Talent Reserve ("Starting supplies are replaced with …"), by list 40028 (OWN_SUPPLIES; inferred: nothing names
   it, but both came in 4.2 and it has the 3 random 3-Cost characters; its reward 30000 is in no table).
   What an environment gives at the start is its ShowBonusIDList and ShowNpcIDList, or only in its description (ENV_GIVES, by
   hand; a new environment does without: its description is on the same page).
   The wrench goes by rank: GridFightDivisionStage names the text "The match starts with a "Precision Disassembly Wrench"" at
   the first rank and "… but instead starts with a "Disassembly Wrench"" at Investment Master (WRENCH, by text key) */
/* the random pool of list 90000 is not in the repo, so without odds. What it gives is inferred: the lists 11901 and 11902,
   next to 11900 (the 2 random 1-Cost characters) and named by nothing, are the two things the user has seen in its place */
const SUPPLIES=90000,SUPPLY_POOL={20012:[11902,11901]},OWN_SUPPLIES={144:40028};
const WRENCH={GridFight_EnvironmentDesc_Spanner_Active:350102,GridFight_EnvironmentDesc_Spanner_InActive:350101};
/* the bonus types that are a resource of a run, as GridFightGamePlayResource calls them */
const BONUS_RESOURCE={Refresh:'ShopRefresh',Exp:'Exp',GlobalHp:'GlobalHP',TrailblazeShopCoin:'TrailblazeShopCoin',SpotLightReplaceCnt:'SpotLightResetPoint',SpotLightFreeRefreshCnt:'SpotLightRefreshPoint'};
function bonusItems(ids){
  const basic=new Map();for(const r of rows('cwBonus')){if(!basic.has(r.BonusID))basic.set(r.BonusID,[]);basic.get(r.BonusID).push(r)}
  const combo=new Map(rows('cwComboBonus').map(r=>[r.BonusID,r]));
  const out=[],add=(id,n,depth)=>{
    if(basic.has(id)){for(const b of basic.get(id)){
      const p=b.BonusTypeParamList||[],t=b.BonusType;
      if(t==='Item')for(const x of p.length?p:[b.BonusTypeParam])out.push({t:'item',id:x,n,bonus:id});
      else if(/^SpecificAvatar/.test(t||''))out.push({t:'role',id:p[0]??b.BonusTypeParam,star:p[1],n,bonus:id,type:t});
      else if(!t&&b.BonusID===1)out.push({t:'gold',n,bonus:id});
      else if(t==='RandomAvatar'&&p.length)out.push({t:'random',cost:p[0],star:p[1],n,bonus:id});
      else if(BONUS_RESOURCE[t])out.push({t:'res',id:BONUS_RESOURCE[t],n,bonus:id});
      /* numbered as in GridFightEquipCategoryInfo, from 1 (2 Advanced, 3 Emblem, 7 Privileged; its order: WORD_ORDER in indexer.js) */
      else if(t==='RandomEquipByCategory'&&p.length)out.push({t:'equipcat',cat:p[0],n,bonus:id});
      /* a crystal ore: what is in it, with the ore's color */
      else if(t==='Orb')for(const o of p){const r=rows('cwOrb').find(x=>x.OrbID===o),l=r?bonusItems([r.BonusID]):undefined;
        if(l)for(const x of l)out.push({...x,n:(x.n||1)*(n||1),orb:r.Type});else out.push({t:'unknown',id:o,n})}
      else out.push({t:'other',type:t||'none',param:b.BonusTypeParam,params:p.length?p:undefined,n,bonus:id});
    }return}
    if(combo.has(id)&&depth<4){const c=combo.get(id);(c.CombinationBonusList||[]).forEach((x,i)=>add(x,(n||1)*((c.BonusNumberList||[])[i]||10000)/10000,depth+1));return}
    if(SUPPLY_POOL[id]&&SUPPLY_POOL[id].every(x=>combo.has(x))){out.push({t:'either',of:SUPPLY_POOL[id].map(x=>bonusItems([x])),n,bonus:id});return}
    out.push({t:'unknown',id,n});
  };
  /* DelayedShowBonus was one ID in 3.7 */
  for(const id of Array.isArray(ids)?ids:ids?[ids]:[])add(id,undefined,0);
  return out.length?out.map(x=>x.n===1||x.n===undefined?Object.assign(x,{n:undefined}):x):undefined;
}
/* what an environment gives at the start by its description alone. p: its EffectParamList (the description's #1, …); l: what its
   list shows (Rookie Veterans' shows its Intern Projector once, the description gives 2) */
const ENV_GIVES={103:p=>[{t:'gold',n:p[0],note:'a crystal ore'}],109:p=>[{t:'random',cost:4,n:p[0]}],113:p=>[{t:'gold',n:p[0]},{t:'text',text:'what the random Investment Environment gives'}],118:()=>[{t:'equipcat',cat:3}],
  133:p=>[{t:'random',some:true,cost:5,star:2,note:'can be deployed after '+p[0]+' Nodes'}],134:p=>[{t:'text',text:'“Surprise Box”',note:'opens after '+p[0]+' Nodes'}],
  136:p=>[{t:'random',cost:1,star:p[0],note:'damage-dealing'}],137:p=>[{t:'random',cost:2,star:p[0]}],150:p=>[{t:'res',id:'ShopRefresh',n:p[0]}],151:p=>[{t:'res',id:'SpotLightRefreshPoint',n:p[1]}],
  152:(p,l)=>l.map(x=>({...x,n:p[0]}))};
/* an environment's part of the starting supplies; whole: the list that is there in place of the normal ones */
function environmentSupplies(r){
  const list=OWN_SUPPLIES[r.ID],shown=bonusItems(r.ShowBonusIDList)||[];
  if(list&&rows('cwComboBonus').some(x=>x.BonusID===list))return {supplies:bonusItems([list]),whole:list};
  if(shown.some(x=>x.t==='gold'))return {supplies:shown,whole:r.ShowBonusIDList[0]};
  const own=[...(ENV_GIVES[r.ID]?ENV_GIVES[r.ID]((r.EffectParamList||[]).map(x=>Number(val(x))),shown):shown),...(r.ShowNpcIDList||[]).map(id=>({t:'npc',id}))];
  /* said: by its description. picks: Blue Ocean, which enters a random environment: if that one has supplies of its own in place of
     the normal ones, like an Index Funds, those are what it gives (assumed by the user, 2026-12-20, until seen in game) */
  return own.length?{supplies:own.map(x=>x.n===1?{...x,n:undefined}:x),said:ENV_GIVES[r.ID]?true:undefined,picks:r.ID===113||undefined}:{};
}
/* build only: the supplies every run starts with, as the tables they are in are not sent: {Of:'normal', List, Items} (the either-or
   last), and per season {Of:'wrench', Level, Rank (its name), Key, Item} from the rank each wrench is given at on */
function suppliesTable(){
  if(S.tables.cwSupplies||!rows('cwPortal').length)return;
  const info=new Map(rows('cwRankInfo').map(r=>[r.ID,r])),normal=rows('cwComboBonus').some(r=>r.BonusID===SUPPLIES)?bonusItems([SUPPLIES]):null;
  const wrench=rows('cwRankStage').flatMap(r=>{
    const i=info.get(r.DivisionID)||{},key=(r.UniqueEnvironmentDescList||[]).find(k=>WRENCH[k]),name=rows('cwRankName').find(x=>x.SeasonID===i.SeasonID&&x.DivisionLevel===i.DivisionLevel);
    return key&&i.DivisionLevel?[{Of:'wrench',SeasonID:i.SeasonID,Level:i.DivisionLevel,Rank:name&&name.DivisionName,Key:key,Item:WRENCH[key]}]:[]});
  S.tables.cwSupplies=[...(normal?[{Of:'normal',List:SUPPLIES,Items:normal.sort((a,b)=>(a.t==='either')-(b.t==='either'))}]:[]),...wrench.sort((a,b)=>a.SeasonID-b.SeasonID||a.Level-b.Level)];
}
function environmentEntities(){
  const list=rows('cwPortal');if(!list.length)return [];
  const seasons=seasonsOf('cwSeasonPortal','PortalID');
  return firstRows(list).map(r=>({group:KIND.environment.group,id:r.ID,label:plain(r.PortalBuffTitle)||'Investment Environment '+r.ID,sub:'',row:r,
    cw:{kind:'environment',tab:r.IfInBook?'env':'envother',seasons:seasons.get(r.ID)||[],...environmentSupplies(r),later:bonusItems(r.DelayedShowBonus)},
    icon:r.IconPath||undefined,search:r.JsonPath?stem(r.JsonPath):''}));
}
/* ----- Voyage Companions (GridFightPetPal) -----
   11 in game (user): the 12 rows but Little Raccoon (ID 1), which has no description and no effects. In the order of
   Sort. The data gives them no season: they are listed in the season their images are filed under
   (SpriteOutput/GridFight/Season2/…; the tables came with 4.7, which brought Season 2), which is inferred. */
function imageSeasons(r){const s=new Set();for(const v of Object.values(r))if(typeof v==='string')for(const m of v.matchAll(/\/Season(\d+)\//g))s.add(+m[1]);return [...s].sort((a,b)=>a-b)}
/* assignments (a special table, like the Bonds'): the GridFightPrayQuest rows of type PetPal, numbered after a companion's
   effects (10800101: the first of effect 108001). All 32 are Ashwolf's */
const palQuest=id=>Math.floor(id/100);
/* What a Voyage Companion's effects do in battle (user, 2026-12-22: find out what they do, and how it is known). An effect runs the
   level config its row names (GridFightPetPalEff JsonPath, petpal/GridFightPetPalEff<ID>.json; a Tea Break option likewise), and no
   version of the game data has one. But the level config gets the effect's parameters, and two effects and one Tea Break option
   have the ID of a stage buff among them, whose ability is then theirs. As with the Investment Strategies the ID is a 32-bit
   float; of the ten-digit IDs it is that float divided by 128: 105005 (Belobog Robot) has 28047696, and × 128 that is the float of
   3590105005 and of no other stage buff. Where several IDs have the same float, PAL_READ tells which one, read from what their
   abilities do; one that is not among them is not used.
   Voyage Companion ID -> [{name, more, buffs, effect, option: [event, option], ref, among, why, params}]. Build only */
const PAL_READ={111002:[3570352303,'the only one that weakens Nodes, being the ability of the equipment Cracking Chip (“multiple Nodes will enter a Weakened state”)'],
  '11100301|1':[3580352506,'the only one that turns enemies into Trotters, being the ability of the equipment Trotter Virus']};
function companionAbilities(){
  const out=new Map();if(!S.index)return out;
  const names=new Set(S.index.abilities.map(d=>d.name)),all=[...names],effs=new Map(rows('cwPalEff').map(r=>[r.ID,r])),options=rows('cwTeaOption');
  const buffs=firstRows(rows('abilityParams').filter(r=>/^GridFight/.test(stem(r.__file||'')))),ofFloat=n=>Number.isInteger(n)&&n>=2**24?buffs.filter(b=>Math.fround(b.ID)===n||Math.fround(b.ID)===n*128):[];
  for(const r of firstRows(rows('cwPal'))){
    const list=[],take=(params,key,more)=>{for(const p of params||[]){
      const n=Number(val(p)),fit=ofFloat(n),read=PAL_READ[key],b=fit.length>1?read&&fit.find(x=>x.ID===read[0]):fit[0],name=b&&b.InBattleBindingKey;if(!name||!names.has(name))continue;
      list.push({name,more:all.filter(x=>x!==name&&x.includes(name)).sort(),buffs:[b.ID],table:stem(b.__file),...more,ref:n,among:fit.map(x=>x.ID),why:fit.length>1?read[1]:undefined,params:(b.ParamList||[]).map(x=>Number(val(x)))})}};
    for(const id of r.EffIDList||[]){const x=effs.get(id);if(!x)continue;
      take(x.EffectParamList,id,{effect:id});
      for(const o of options.filter(o=>(x.EffectParamList||[]).some(p=>Number(val(p))===o.EventID)))take(o.EffectParamList,o.EventID+'|'+o.OptionID,{effect:id,option:[o.EventID,o.OptionID]})}
    if(list.length)out.set(r.ID,list);
  }
  return out;
}
function companionEntities(){
  const list=rows('cwPal');if(!list.length)return [];
  const quests=new Set(rows('cwTrial').filter(x=>x.PrayType==='PetPal').map(x=>palQuest(x.ID))),abilities=companionAbilities();
  return firstRows(list).map(r=>({group:KIND.companion.group,id:r.ID,label:plain(r.Name)||'Voyage Companion '+r.ID,sub:'',row:r,
    cw:{kind:'companion',tab:r.Desc||(r.EffIDList||[]).length?'pal':'palother',seasons:imageSeasons(r),order:r.Sort,table:(r.EffIDList||[]).some(id=>quests.has(id))?'assignments':undefined,abilities:abilities.get(r.ID)},icon:r.SmallIcon||r.Icon||undefined,search:''}));
}
/* ----- Opponents (GridFightCamp) -----
   20 in Season 2's Opponent Index (user): the season's 28 (GridFightCampSeason) with IfRandomEnabled, which is inferred
   from the count. In ID order: the game puts the ones the player has met first, and the order the user sees fits ID order
   (user, 2026-12-12). Enemies: the season's MonsterList, by GridFightMonster MonsterTier: 6 the Boss Enemy (the game shows
   Strifront Legion's tier 6 boss, Savage God, Mad King, Incarnation of Strife, with that monster's story), 3 Elite
   Enemies, 1 and 2 Normal Enemies. Tier 5 is another version of the boss, except Strifront Legion's, another monster
   (The Giver, Master of Legions, Lance of Fury) of the same fight, so a Boss Enemy too (user, 2026-12-12: list both):
   one with a name of its own is listed with the bosses. Tier 4: three Trotters of two Reward Node opponents.
   Seasons: GridFightCampSeason, but for three it still has Season 2 rows of although they are Season 1's only (user,
   2026-12-12: "they were only available as opponents in season 1"): they had IfRandomEnabled in every version of
   GridFightCamp from 3.7 to 4.6 and lost it in 4.7, which brought Season 2 (history of turnbasedgamedata). An opponent that
   loses it with a later season is likewise one of the seasons before.
   Reward Nodes: five others never had IfRandomEnabled in any version up to 4.8. Inferred (no table in
   the repo names the enemies of a node): they are who you meet in Reward Nodes ("Low-difficulty Node … Enemies will randomly drop loot
   crystal ore"). They are those without it that have InitialRandomCode 9 (in every version since 3.7; in 4.0 and 4.1 four
   opponents with it had that code too), and the Reward Nodes of GridFightNodeTemplate (NodeType Monster)
   are the five whose ParamList starts with 9 (900 to 904). Two are lists of Trotters, and two Investment Environments
   replace all Reward Nodes with Trotters: Economic Overheat (105, "a Warp Trotter theme") and Economic Hyperheat (119, "a
   Super Warp Trotter theme … they run super fast"); Updraft Ventures' are the fast ones (Sequence Trotter SPD 166 against
   Updraft Capital's 83, the giant one 270 against 180). The three Independent Ventures have ordinary enemies */
const SEASON1_CAMPS=new Set([11,16,23]),REWARD_PORTAL={21:105,22:119};
function opponentEntities(){
  const list=rows('cwCamp');if(!list.length)return [];
  const seasons=seasonsOf('cwCampSeason','CampID'),last=Math.max(...[...seasons.values()].flat()),node=r=>!r.IfRandomEnabled&&r.InitialRandomCode===9;
  const own=r=>{const l=seasons.get(r.ID)||[];return SEASON1_CAMPS.has(r.ID)?[1]:r.IfRandomEnabled||node(r)||l.length<2?l:l.filter(s=>s!==last)};
  return firstRows(list).map(r=>({group:KIND.opponent.group,id:r.ID,label:plain(r.CampName)||'Opponent '+r.ID,sub:'',row:r,
    cw:{kind:'opponent',tab:node(r)?'oppreward':'opp',seasons:own(r),portal:REWARD_PORTAL[r.ID]},icon:r.ShowPicPath||r.IconPath||undefined,search:(r.MonsterList||[]).join(' ')}));
}
const TIER_ROLE={6:'boss',5:'boss5',4:'tier4',3:'elite',2:'normal',1:'normal'};
/* an opponent's enemies in a season (its GridFightCampSeason row, else its own MonsterList), by role */
function opponentEnemies(en,season){
  const s=rows('cwCampSeason').find(x=>x.CampID===en.id&&x.SeasonID===season),list=(s?s.MonsterList:en.row.MonsterList)||[];
  const tier=new Map(rows('cwMonster').map(r=>[r.MonsterID,r.MonsterTier]));
  const out={boss:[],boss5:[],tier4:[],elite:[],normal:[],other:[],from:s?'GridFightCampSeason':'GridFightCamp'};
  for(const id of list)out[TIER_ROLE[tier.get(id)]||'other'].push({id,tier:tier.get(id)});
  /* a tier 5 monster named unlike the tier 6 one is a second boss, not another version of it (Vanguard Kinetics Mechs'
     are the same but for capitals: SAM, Sam) */
  const name=x=>{const m=rows('monster').find(r=>r.MonsterID===x.id);return m&&(plain(m.MonsterName)||'').toLowerCase()},first=new Set(out.boss.map(name));
  if(out.boss.length){const own=out.boss5.filter(x=>name(x)&&!first.has(name(x)));out.boss.push(...own);out.boss5=out.boss5.filter(x=>!own.includes(x))}
  return out;
}
/* ----- Affixes (GridFightAffixConfig) -----
   In the game one tab, All Affixes: 53 in version 4.7 and 52 in 4.8 (the user's counts), as many as the table has rows. No season
   in the data. A season's are those of the last table of it that there is: the current one, or for a past season that of an older
   version (cwAffixOld: the data folder's 4.6/GridFightAffixConfig.json; user, 2026-12-12: "pull the 4.6 affixes": 55 in Season 1).
   One that only an earlier table of the same season has is out of its pool: Blazing Vengeance (2004), gone with 4.8 (user,
   2026-12-23: "i still want it to be shown … with 4.7 version files in a 4.7 folder and there can be a new category called not in
   pool"). A version's season is that of its own GridFightSeasonTalent, which only ever has the season it is from. All these files are
   optional (user: "make sure this doesn't fall apart if old files are not included"): a version without one of the two is left out,
   and without a past season's Season 1 has the current Affixes that did not come with 4.7, with today's values.
   Its stage buff (GridFightAffixMazebuff, whose InBattleBindingKey is the ability): no table names it. RuleParamList looks like it,
   but is a number of an early version (right for 1001 to 1005 and 4041 only). What adds the buff is the Affix's level config
   (JsonPath), which no version of the game data has: other level configs get the ID of the buff they add as a parameter (53
   Investment Strategies, the Store Items, two Voyage Companions' effects), an Affix's gets none, so it must be written in the file.
   Until 2026-12-22 the buffs were a hand-made list (user: "you did not tell me how you got to those conclusions … same for
   whatever applies affixes' stage buffs"); affixBuffs finds the same ones by rules, for all 67 Affixes of both seasons:
   1. name: the in-battle status (StatusConfig) of one of the ability's modifiers has the Affix's name (48). Where two abilities do, the
      one whose buff has the Affix's values, today's or those of version 4.6;
   2. part: the status's name is part of the Affix's (1006 to 1009, "Corrosion: …", use the abilities of 1002 to 1005, but have buffs
      of their own), and the buff is not another Affix's;
   3. values: the buff's ParamList is the Affix's EffectParamList, and only one buff is left that has it;
   4. parts: buffs that follow each other have its values one after the other (3004 and 3005 have two each, one countdown 20
      longer, one 30 shorter: which pair is whose is by their order, so assumed);
   5. order: several buffs have its values, and one of them is between the buffs of the Affixes before and after it.
   Only buffs whose ability is in the files count: 15 name one that is not. An Affix that no rule finds one for does nothing in
   battle (4018, 4019, 4020, 4039, 4040: the Store, squad HP).
   -> Affix ID -> {buffs, by, status, statusName, modifier, icon (the status has the Affix's icon, too), values: whose values the buff has
   ('now': its latest; else the older version that had them, "4.6"; else none), order: which of two alike it is goes by the order} */
function affixBuffs(versions){
  const out=new Map(),taken=new Set();if(!S.index)return out;
  const names=new Set(S.index.abilities.map(d=>d.name)),buffs=firstRows(rows('cwAffixBuff')).filter(b=>names.has(b.InBattleBindingKey)).sort((a,b)=>a.ID-b.ID);
  const nums=l=>(l||[]).map(x=>Number(val(x))),same=(a,b)=>a.length===b.length&&a.every((x,i)=>Math.abs(x-b[i])<1e-6),ids=[...versions.keys()].sort((a,b)=>a-b);
  const valuesOf=new Map(ids.map(id=>[id,versions.get(id).map(r=>nums(r.EffectParamList))])),has=(id,b)=>valuesOf.get(id).some(v=>same(v,nums(b.ParamList))),name=id=>plain(versions.get(id)[0].AffixName);
  /* MGridFight_MonsterTag_1002_…, MStageAbility_GridFight_MonsterTag_…_…: a modifier of the ability StageAbility_GridFight_MonsterTag_1002 */
  const statuses=rows('status').filter(r=>/GridFight/.test(r.ModifierName||'')).map(r=>[r.ModifierName.replace(/^M?(StageAbility_)?/,''),r]);
  const statusesOf=new Map(buffs.map(b=>{const k=b.InBattleBindingKey.replace(/^StageAbility_/,'')+'_';return [b,statuses.filter(([n])=>n.startsWith(k)).map(([,r])=>r)]}));
  const link=(id,list,by,st,order)=>{
    const now=nums(versions.get(id)[0].EffectParamList),all=list.flatMap(b=>nums(b.ParamList));list.forEach(b=>taken.add(b));
    out.set(id,{buffs:list,by,status:st&&st.StatusID,statusName:st&&st.StatusName,modifier:st&&st.ModifierName,icon:st&&st.StatusIconPath&&st.StatusIconPath===versions.get(id)[0].IconPath||undefined,values:same(now,all)?'now':versionOf((versions.get(id).find((r,i)=>same(valuesOf.get(id)[i],all))||{}).__file),order});
  };
  const open=()=>ids.filter(id=>!out.has(id)),free=()=>buffs.filter(b=>!taken.has(b)),one=l=>l.length===1?l[0]:undefined;
  const byStatus=(by,fits,pool)=>{for(const id of open()){const n=name(id);if(!n)continue;
    const l=pool().map(b=>[b,statusesOf.get(b).find(s=>{const x=plain(s.StatusName);return x&&fits(n,x)})]).filter(([,s])=>s),x=one(l.filter(([b])=>has(id,b)))||one(l);if(x)link(id,[x[0]],by,x[1])}};
  byStatus('name',(n,x)=>n===x,()=>buffs);
  byStatus('part',(n,x)=>x.length>3&&n.endsWith(x),free);
  const single=open().map(id=>[id,(valuesOf.get(id).some(v=>v.length)&&one(free().filter(b=>has(id,b))))||null]).filter(([,b])=>b);
  for(const [id,b] of single)if(!taken.has(b)&&single.filter(([,x])=>x===b).length===1)link(id,[b],'values');
  /* the runs of buffs that make up an Affix's values, among all that are left before this step: more than one if two Affixes have the same */
  const rest0=free();
  for(const id of open()){
    const v=valuesOf.get(id)[0],l=rest0;if(v.length<2)continue;
    const runs=l.map((_,i)=>{const run=[];let rest=v;for(let j=i;j<l.length&&rest.length;j++){const p=nums(l[j].ParamList);if(!p.length||!same(p,rest.slice(0,p.length)))return null;rest=rest.slice(p.length);run.push(l[j])}return !rest.length&&run.length>1?run:null}).filter(Boolean);
    const mine=runs.find(r=>r.every(b=>!taken.has(b)));if(mine)link(id,mine,'parts',undefined,runs.length>1||undefined);
  }
  for(const id of open()){
    const known=ids.filter(x=>out.has(x)),low=known.filter(x=>x<id).pop(),high=known.find(x=>x>id);if(low===undefined||high===undefined||!valuesOf.get(id).some(v=>v.length))continue;
    const from=Math.max(...out.get(low).buffs.map(b=>b.ID)),to=Math.min(...out.get(high).buffs.map(b=>b.ID)),b=one(free().filter(b=>has(id,b)&&b.ID>from&&b.ID<to));if(b)link(id,[b],'order');
  }
  return out;
}
/* the ones that came with Season 2 (version 4.7), for a data folder without Season 1's table */
const SEASON2_AFFIXES=new Set([4029,4030,4031,4032,4033,4034,4035,4036,4037,4039,4040,4041]);
/* the versions whose Affixes there are, the newest first: {v (none: the current tables), season, rows} */
function affixVersions(){
  const at=(kind,v)=>rows(kind).filter(r=>versionOf(r.__file)===v),season=l=>l.length?Math.max(...l.map(r=>r.SeasonID)):undefined,number=v=>v.split('.').reduce((a,x)=>a*1000+Number(x),0);
  return [{season:season(rows('cwSeasonTalent'))??season(rows('cwSeasonItem')),rows:rows('cwAffix')},
    ...[...new Set(rows('cwAffixOld').map(r=>versionOf(r.__file)))].sort((a,b)=>number(b)-number(a)).map(v=>({v,season:season(at('cwSeasonTalentOld',v)),rows:at('cwAffixOld',v)})).filter(x=>x.season!==undefined)];
}
function affixEntities(){
  const all=affixVersions();if(!all[0].rows.length)return [];
  const versions=new Map();for(const r of all.flatMap(x=>x.rows)){if(!versions.has(r.ID))versions.set(r.ID,[]);versions.get(r.ID).push(r)}
  const buffs=affixBuffs(versions),linkOf=id=>{const f=buffs.get(id);if(!f)return undefined;const {buffs:_,...why}=f;return why};
  const seasons=[...new Set(all.map(x=>x.season))].sort((a,b)=>a-b),tables=new Map(seasons.map(s=>[s,all.filter(x=>x.season===s)]));
  return [...versions.values()].map(([r])=>{
    /* per season it was in: the older version its row is from (rowOf; none: the current one), and its group */
    const rowOf={},tabIn={};
    for(const s of seasons){const l=tables.get(s),at=l.findIndex(x=>x.rows.some(y=>y.ID===r.ID));if(at<0)continue;tabIn[s]=at?'affixgone':'affix';if(l[at].v)rowOf[s]=l[at].v}
    if(!tables.has(1)&&!SEASON2_AFFIXES.has(r.ID))tabIn[1]='affix';
    const own=Object.keys(tabIn).map(Number),tab=tabIn[own[own.length-1]];
    return {group:KIND.affix.group,id:r.ID,label:plain(r.AffixName)||'Affix '+r.ID,sub:'',row:r,
      cw:{kind:'affix',tab,tabIn:own.some(s=>tabIn[s]!==tab)?tabIn:undefined,rowOf:Object.keys(rowOf).length?rowOf:undefined,seasons:own,abilities:stageAbilities((buffs.get(r.ID)||{buffs:[]}).buffs),link:linkOf(r.ID)},
      icon:r.IconPath||undefined,search:r.JsonPath?stem(r.JsonPath):''};
  });
}
/* the stage buffs that are no Affix's: [those with an ability in the files, those without]. has: is there such an ability */
function affixBuffsLeft(ents,has){
  const used=new Set(ents.flatMap(e=>(e.cw.abilities||[]).flatMap(a=>a.buffs||[]))),left=firstRows(rows('cwAffixBuff')).filter(b=>!used.has(b.ID)).sort((a,b)=>a.ID-b.ID);
  return [left.filter(b=>has(b.InBattleBindingKey)),left.filter(b=>!has(b.InBattleBindingKey))];
}
/* an Affix's row in a season: its values can differ */
const affixRow=(en,season)=>{const v=(en.cw.rowOf||{})[season];return v&&rows('cwAffixOld').find(r=>r.ID===en.id&&versionOf(r.__file)===v)||en.row};
/* ----- Items (GridFightForge) -----
   GridFightItems names 269 things: 240 equipment, 18 consumables and 11 that are neither, which the game's Equipment Index
   leaves out (user, 2026-12-12: "Basic Weapons Box and various invitations": they want them in the viewer). Those 11 are
   GridFightForge's: opened, each offers EquipNum things to choose one from, by FuncType: Equip (equipment of
   EquipCategory), Role (characters, ParamList [cost, star]) or Expert (Expert Advisors or Gold Coins). Seasons from
   GridFightSeasonItem: Expert Invitation only Season 1, Aha Basic Weapon Box only Season 2.
   Resources: GridFightGamePlayResource's 6 (names and texts by text key; their IDs are words: Exp, GlobalHP, …) and Gold
   Coins (ItemConfig 281031, "The core economic resource in Currency Wars gameplay"). The data gives them no season; three
   belong to what Season 2 brought (Plot Armor, the Trailblaze Store: their tables came with 4.7), the others are listed
   in every season. */
const SEASON2_RESOURCES=new Set(['SpotLightResetPoint','SpotLightRefreshPoint','TrailblazeShopCoin']);
const ITEM_TAB={Role:'contract',Expert:'invitation'},COIN=281031;
function itemEntities(){
  const forge=firstRows(rows('cwForge')),res=rows('cwResource').slice().sort((a,b)=>String(a.Name).localeCompare(String(b.Name),'en',{numeric:true}));if(!forge.length&&!res.length)return [];
  /* build only: the Gold Coin's ItemConfig row, as a table of its own */
  const coin=rows('item').find(r=>r.ID===COIN);if(coin&&!S.tables.cwCoin)S.tables.cwCoin=[{...coin}];
  const items=new Map(rows('cwItem').map(r=>[r.ID,r])),seasons=seasonsOf('cwSeasonItem','ConfigID'),uses=itemUses(forge.map(r=>[r.ID,plain((items.get(r.ID)||{}).ItemName)]));
  return [...forge.slice().sort((a,b)=>b.ID-a.ID).map((r,i)=>{const it=items.get(r.ID)||{};
      return {group:KIND.item.group,id:r.ID,label:plain(it.ItemName)||'Item '+r.ID,sub:'',row:r,
        cw:{kind:'item',tab:ITEM_TAB[r.FuncType]||(r.EquipCategory==='Emblem'?'codex':'weaponbox'),seasons:seasons.get(r.ID)||[],order:i,uses:uses.get(r.ID)},icon:it.IconPath||undefined,search:''}}),
    ...rows('cwCoin').map(r=>({group:KIND.item.group,id:r.ID,label:plain(r.ItemName)||'Gold Coin',sub:'',row:r,cw:{kind:'item',tab:'resource',seasons:[],order:100,coin:true},icon:r.ItemIconPath||undefined,search:''})),
    ...res.map((r,i)=>({group:KIND.item.group,id:r.ID,label:keyText(r.Name)||String(r.ID),sub:'',row:r,cw:{kind:'item',tab:'resource',seasons:SEASON2_RESOURCES.has(r.ID)?[2]:[],order:101+i},icon:r.IconPath||undefined,search:''}))];
}
/* which entries mention each item: by the marker <gridfightinfo type=item id=N>, by its name in the text, or (Investment
   Environments) among what one shows. [[ID, name], …] -> item ID -> [[kind, entry ID], …], kind as in KIND or "plot" (Plot
   Armor). Texts write some names another way: "Aha: Basic Weapon Box", "4-Cost Employment Contract". Build only */
function itemUses(items){
  const out=new Map(),byLength=items.filter(([,n])=>n).sort((a,b)=>b[1].length-a[1].length),ids=new Set(items.map(([id])=>id));
  const add=(id,kind,entry)=>{if(!ids.has(id))return;if(!out.has(id))out.set(id,[]);const l=out.get(id);if(!l.some(([k,e])=>k===kind&&e===entry))l.push([kind,entry])};
  const scan=(kind,entry,...hashes)=>{for(const x of hashes){
    let t=x&&text(x);if(!t)continue;t=String(t);
    for(const m of t.matchAll(/<gridfightinfo\b[^>]*\btype=item\b[^>]*\bid=(\d+)/gi))add(+m[1],kind,entry);
    t=t.replace(/<[^>]*>/g,'').replace(/Aha: /g,'Aha ').replace(/Contract\(s\)/g,'Contract').replace(/(\d)-Cost Employment Contract/g,'Employment Contract: Cost $1');
    /* longest names first, each taken out once found: "Aha Basic Weapon Box" holds "Basic Weapon Box" */
    for(const [id,name] of byLength)if(t.includes(name)){add(id,kind,entry);t=t.split(name).join(' ')}
  }};
  for(const r of firstRows(rows('cwAugment')))scan('strategy',r.ID,r.HexDesc);
  for(const r of firstRows(rows('cwPortal'))){scan('environment',r.ID,r.PortalBuffDesc);for(const x of [...bonusItems(r.ShowBonusIDList)||[],...bonusItems(r.DelayedShowBonus)||[]])if(x.t==='item')add(x.id,'environment',r.ID)}
  const effs=new Map(rows('cwPalEff').map(r=>[r.ID,r]));
  for(const r of firstRows(rows('cwPal'))){scan('companion',r.ID,r.Desc);for(const id of r.EffIDList||[]){const x=effs.get(id);if(x)scan('companion',r.ID,x.SwitchDesc,x.AddDesc,x.Desc)}}
  const buffs=new Map(rows('cwTraitBuff').map(r=>[r.ID,r]));
  for(const r of firstRows(rows('cwTrait')))for(const v of [r,...rows('cwSubTrait').filter(x=>x.FatherTraitID===r.ID)])scan('bond',r.ID,v.TraitBaseDesc,...rows('cwTraitLayer').filter(x=>x.TraitID===v.ID).flatMap(x=>[(buffs.get(x.MazebuffID)||{}).BuffDesc,x.PropertyDesc]),...rows('cwTraitRemark').filter(x=>x.ID===v.ID).map(x=>x.TraitRemark));
  for(const r of firstRows(rows('cwPlot')))scan('plot',r.ID,r.Desc);
  for(const r of firstRows(rows('cwGoods')))scan('goods',r.ID,r.GoodDesc);
  for(const r of firstRows(rows('cwJadeGoods')))for(const x of bonusItems([r.BonusID])||[])if(x.t==='item')add(x.id,'goods',r.ID);
  return out;
}
/* ----- Store Items -----
   What the special stores of a run sell (user, 2026-12-12: "a separate category for store items"), each store being a
   Bond's: Cyrene's Poems (Beloved One, Season 1) and Aha's Miracles (Master of Phantasia), both GridFightSpecialGoods,
   offered in the Store for Gold Coins (GroupID 1; 2, and 3 once the 7-Cost Aha makes them "ascend": LowerGoodID is the
   version before); the Trailblaze Store (Trailblaze Silver Rail; GridFightTrailblazeGoods, for Trailblaze Power, some the
   upgrade of another: FatherGoodID); Jade's black market (Black Market Manager; GridFightJadeUniqueTrait, for Gold Coins
   or Squad HP). The Trailblaze Store's IDs repeat those of the Poems and Miracles, so its entries are "trailblaze-101". */
const STORE_BOND={miracles:300602,miracles7:300602,trail:100502,market:300402,poems:3004};
const GOODS_GROUP={1:'poems',2:'miracles',3:'miracles7'},TRAIL='trailblaze-';
function goodsEntities(prev){
  const goods=firstRows(rows('cwGoods')),trail=firstRows(rows('cwTrailGoods')),jade=firstRows(rows('cwJadeGoods'));if(!goods.length&&!trail.length&&!jade.length)return [];
  const items=new Map(rows('cwItem').map(r=>[r.ID,r])),bonds=new Map(rows('cwTrait').map(r=>[r.ID,r])),roles=new Map((prev||[]).filter(e=>e.cw&&e.cw.char).map(e=>[e.id,e]));
  const item=id=>items.get(id)||{},upper=new Map(goods.filter(r=>r.LowerGoodID).map(r=>[r.LowerGoodID,r.ID])),next=new Map(trail.filter(r=>r.FatherGoodID).map(r=>[r.FatherGoodID,r.ID]));
  const season=tab=>{const b=bonds.get(STORE_BOND[tab]);return b&&b.SeasonID?[b.SeasonID]:[]};
  const make=(id,label,row,tab,order,more,icon)=>({group:KIND.goods.group,id,label:label||'Store item '+id,sub:'',row,cw:{kind:'goods',tab,seasons:season(tab),order,...more},icon:icon||undefined,search:row.JsonPath?stem(row.JsonPath):''});
  /* a name with values: "#1[i] Gold Coin(s)" */
  const fill=(x,ps)=>{const t=plain(x);return t&&t.replace(/#(\d+)(?:\[\w+\])?/g,(m,n)=>(ps||[])[n-1]??m)};
  const resource=id=>{const r=rows('cwResource').find(x=>x.ID===id);return r&&keyText(r.Name)};
  /* without a name of its own, a thing has the name of what it gives */
  const given=x=>!x?undefined:x.t==='item'?plain(item(x.id).ItemName):x.t==='res'?resource(x.id):x.t==='equipcat'?plain((rows('cwCategory')[x.cat-1]||{}).CategoryName)+' (random)':undefined;
  return [
    ...goods.map((r,i)=>make(r.ID,plain(r.GoodName),r,GOODS_GROUP[r.GroupID]||'miracles',i,{upper:upper.get(r.ID),abilities:goodsAbility(r)},r.IconPath)),
    ...trail.map((r,i)=>{const role=r.Type==='Role'?roles.get((r.ParamList||[])[0]):null,gives=r.Type?role?[{t:'cwrole',id:role.id,star:r.ParamList[1]}]:undefined:(r.ParamList||[]).map(id=>({t:'item',id}));
      return make(TRAIL+r.ID,plain(r.TrailGoodTitle)||(role?role.label:given((gives||[])[0])),r,'trail',i,{gives:gives&&gives.length?gives:undefined,upper:next.has(r.ID)?TRAIL+next.get(r.ID):undefined,
        abilities:r.Type==='MazeBuff'?stageAbilities(rows('cwTraitBuffS2').filter(b=>(r.ParamList||[]).includes(b.ID))):undefined},r.Icon||(role?role.icon:item((r.ParamList||[])[0]).IconPath))}),
    ...jade.map((r,i)=>{const gives=bonusItems([r.BonusID]),n=(r.ParamList||[])[0];if(gives&&n&&n!==1)gives[0].n=n;
      return make(r.ID,fill(r.JadeGoodName,r.ParamList)||given((gives||[])[0]),r,'market',i,{gives},gives&&gives[0].t==='item'?item(gives[0].id).IconPath:undefined)}),
  ];
}
/* a Poem's or Miracle's battle ability: like the Investment Strategies (strategyAbilities), 14 Miracles start their
   EffectParamList with a stage buff's ID (GridFightEhanceMazebuff) stored as a 32-bit float; it is the buff whose
   ParamList the other parameters start with (the longest such). Build only */
function goodsAbility(r){
  if(!S.index)return undefined;
  const nums=l=>(l||[]).map(x=>Number(val(x))),[ref,...rest]=nums(r.EffectParamList);if(!(ref>1e6))return undefined;
  const fits=rows('cwGoodsBuff').filter(b=>Math.fround(b.ID)===Math.fround(ref)&&nums(b.ParamList).every((x,i)=>Math.abs(x-rest[i])<1e-6)).sort((a,b)=>b.ParamList.length-a.ParamList.length);
  return fits.length?stageAbilities([fits[0]]):undefined;
}
/* ----- NPCs (GridFightNpcConfig) -----
   User, 2026-12-23: "make an NPC section in CW", above the Advantage Layout. Their table says nothing of where they come from, so
   that is put together here (cw.from: [{kind, id, how, effect, why}]):
   - list: an Investment Environment's ShowNpcIDList has the NPC
   - effect: the first parameter of a Voyage Companion's effect is the ID of an NPC with the companion's name
   - name: an Investment Strategy's title or text has the NPC's name, and no other NPC, character or Voyage Companion is called that
     ("Bruce Furlee"; the same in all 13 languages)
   - text: NPC_OF, by hand: the strategy and the NPC's description tell of the same thing. What creates the NPC is in the strategy's
     level config, which no version of the game data has
   - copy: NPC_COPY, by hand: the strategy duplicates the one the player has, along with all its equipment (user, in game, 2026-12-23)
   A strategy that names several NPCs' common name, and is in neither list, brings a Peppy, but the data does not say which: cw.maybe.
   Nothing in 3.7 to 4.7 fits NPC 3, a Peppy with two Emblems. Seasons: those of what brings the NPC, copies aside; every one if nothing known does.
   NpcType: 1 is Peppy, 2 a furbo or a Voyage Companion, 9 Owlbert. Two quests count NPCs by it (npcQuests). Build only */
const NPC_OF={103401:[[1],'both raise the squad’s On-Field and Off-Field Strength'],103402:[[1],'both raise the squad’s On-Field and Off-Field Strength'],
  231101:[[2],'both are about the diamond Peppy brings, the Wealth Gem'],350601:[[4],'both have three Emblems; the strategy’s are permanently attached, so it is not NPC 7, whose Emblems might fall off'],
  103501:[[5],'both give Gold Coins after a battle won well'],331001:[[6],'both come with advanced equipment for battles won perfectly, which is yours in the end'],203801:[[8],'both are Asta’s Hellhound'],
  203901:[[101],'the strategy is called Mystery of Furbosin Village'],204001:[[102],'both resign and leave their equipment behind'],
  204101:[[112],'both refresh the Store, buy characters and fight by themselves; NPC 111, also called Gemibo, has an Emblem instead'],
  304201:[[104,105,106,107,110,111,113],'the strategy brings 7 furbos and gives them Emblems, and in version 4.7 exactly seven NPCs had the line about the Emblem pinned to their chest'],
  303201:[[901],'both throw out Gold Coins'],303301:[[902],'both throw out Emblems'],305201:[[902],'both throw out Emblems'],332401:[[903],'both throw out Golden Trash Bags']};
const NPC_COPY=new Set([302501]);
/* the quests that count NPCs, with the seasons whose Expected Profit has them (cwseason.js profitData): "Have 3 Peppys when clearing
   a run" (7300141: type 1, 3 of them), "Encountered a total of 10 different furbos" (7300190: type 2). A table of its own, as
   QuestData and FinishWay are too large for the browser */
const NPC_FINISH={GridFightSettleWithNpcCnt:'ParamInt2',GridFightAddDiffNpc:'ParamInt1'};
function npcQuests(){
  if(S.tables.cwNpcQuest)return;
  const by=(kind,key)=>new Map(rows(kind).map(r=>[r[key],r])),finish=new Map(rows('finishWay').filter(r=>NPC_FINISH[r.FinishType]).map(r=>[r.ID,r])),list=rows('quest').filter(q=>finish.has(q.FinishWayID));if(!list.length)return;
  const cfg=by('questRewardConfig','ActivityRewardID'),groups=by('questTabGroup','QuestTabGroupID'),tabs=by('questTab','QuestTabID'),l=(m,id,field)=>(m.get(id)||{})[field]||[];
  const has=(m,id)=>l(cfg,m.ActivityQuestConfigID,'QuestTabGroupList').some(g=>l(groups,g,'QuestTabList').some(t=>l(tabs,t,'QuestList').includes(id)));
  S.tables.cwNpcQuest=list.map(q=>{const f=finish.get(q.FinishWayID);return {__file:q.__file,QuestID:q.QuestID,NpcType:f[NPC_FINISH[f.FinishType]],QuestTitle:q.QuestTitle,Params:[f.ParamInt1,f.ParamInt2,f.ParamInt3,f.Progress].map(v=>v??null),
    Seasons:[...new Set(rows('cwSeasonModule').filter(m=>has(m,q.QuestID)).map(m=>m.SeasonID))].sort((a,b)=>a-b)}});
}
function npcEntities(others,prev){
  const list=firstRows(rows('cwNpc'));if(!list.length)return [];
  npcQuests();
  const of=k=>others.filter(e=>e.cw.kind===k),name=new Map(list.map(r=>[r.ID,plain(r.NpcName)||''])),same=n=>list.filter(r=>name.get(r.ID)===n).length,from=new Map(list.map(r=>[r.ID,[]])),maybe=new Map();
  const taken=new Set([...prev.filter(e=>e.cw&&e.cw.char),...of('companion')].map(e=>e.label));
  const add=(id,e,more)=>{if(from.has(id))from.get(id).push({kind:e.cw.kind,id:e.id,...more,seasons:e.cw.seasons})};
  for(const e of of('environment'))for(const id of e.row.ShowNpcIDList||[])add(id,e,{how:'list'});
  for(const e of of('strategy')){
    const [ids,why]=NPC_OF[e.id]||[],said=e.label+'\n'+(plain(e.row.HexDesc)||'');
    if(ids)for(const id of ids)add(id,e,{how:'text',why});
    else for(const [id,n] of name)if(n&&!taken.has(n)&&said.includes(n)){if(same(n)===1)add(id,e,{how:'name'});else if(NPC_COPY.has(e.id))add(id,e,{how:'copy'});else maybe.set(id,[...maybe.get(id)||[],e.id])}
  }
  const effs=new Map(rows('cwPalEff').map(r=>[r.ID,r]));
  for(const e of of('companion'))for(const effect of e.row.EffIDList||[]){const id=Number(val(((effs.get(effect)||{}).EffectParamList||[])[0]));if(name.get(id)===e.label)add(id,e,{how:'effect',effect})}
  /* copies last: they need the NPC to be there already */
  return list.map(r=>{const n=name.get(r.ID),all=from.get(r.ID),l=all.filter(x=>x.how!=='copy');
    return {group:KIND.npc.group,id:r.ID,label:n||'NPC '+r.ID,sub:same(n)>1?String(r.ID):'',row:r,
      cw:{kind:'npc',tab:'npc',seasons:l.every(x=>x.seasons.length)?[...new Set(l.flatMap(x=>x.seasons))].sort((a,b)=>a-b):[],from:[...l,...all.filter(x=>x.how==='copy')].map(({seasons,...x})=>x),maybe:maybe.get(r.ID)},icon:r.RoundIcon||r.Icon||undefined,search:''}});
}
/* ----- Advantage Layout (GridFightTalent, GridFightSeasonTalent) -----
   User, 2026-12-20: "add an Advantage Layout section to CW, there is a Permanent Advantage and Seasonal Advantage". The 13
   permanent ones stay from season to season; a season's 40 can be deployed once all of those are ("Please complete the layout
   of all permanent Advantages first") and start anew each season (the season's notes). PreTalentIDList: what must be deployed
   first. One of them is enough, but an Advantage with IsImportant needs them all: the user's screenshot has Break Boost (2041)
   deployed without DEF Boost (2031), and Victory Commendation (3011) locked with two of its three. NextTalentIDList is empty.
   The IDs follow the game's screen: 2032 is part 2, column 3, the 2nd from the top.
   4.7 replaced Season 1's and gave their text keys to Season 2's, so Season 1's are version 4.6's, with the texts of that
   version (4.6/GridFightSeasonTalent.json and its TextMaps; core/indexer.js addTexts). Both are optional: without one of them
   Season 1 has the permanent ones only, as today's texts would describe Season 2's.
   Battle abilities: the three stage buffs of GridFightTalentMazebuff, numbered after Season 1's Advantages (35602011: 2011).
   Season 2's are linked by hand: the ability does what the description says, with its values */
const ADVANTAGE_BUFF={1:{2011:[35602011],2061:[35602061],4031:[35604031]},2:{2011:[35602011,35602061],4031:[35604031]}};
function advantageEntities(){
  const now=rows('cwSeasonTalent'),seasons=new Set(now.map(r=>r.SeasonID)),old=rows('cwSeasonTalentOld').filter(r=>!seasons.has(r.SeasonID)&&String(val(r.EffectTitle)).includes('|'));
  const list=[...new Map([...rows('cwTalent'),...old,...now].map(r=>[(r.SeasonID||'')+'|'+r.ID,r])).values()];if(!list.length)return [];
  advantageItem(old);
  const buffs=rows('abilityParams').filter(r=>stem(r.__file)==='GridFightTalentMazebuff');
  return list.map(r=>{const s=r.SeasonID;return {group:KIND.advantage.group,id:s?'s'+s+'-'+r.ID:r.ID,label:plain(r.EffectTitle)||'Advantage '+r.ID,sub:String(r.ID),row:r,
    cw:{kind:'advantage',tab:s?'seasonal':'permanent',seasons:s?[s]:[],sid:r.ID,order:(s?1e4*(100-s):0)+r.ID,abilities:stageAbilities(((ADVANTAGE_BUFF[s]||{})[r.ID]||[]).map(id=>buffs.find(b=>b.ID===id)).filter(Boolean))},
    icon:r.IconPath||undefined,search:r.JsonPath?stem(r.JsonPath):''}});
}
/* build only: the item Advantages cost (GridFight_TalentPointItemID: Phantasmal Orb, called Equivalent Banknote in Season 1) as a
   table of its own, as the browser never gets ItemConfig: its row now, then older versions', each with the seasons it is of */
function advantageItem(old){
  if(S.tables.cwTalentItem)return;
  const c=rows('cwConst').find(r=>r.ConstValueName==='GridFight_TalentPointItemID'),is=r=>c&&c.Value&&r.ID===c.Value.IntValue,of=l=>[...new Set(l.map(r=>r.SeasonID))];
  S.tables.cwTalentItem=[...rows('item').filter(is).map(r=>({...r,Seasons:of(rows('cwSeasonTalent'))})),
    ...rows('itemOld').filter(is).map(r=>({...r,Seasons:of(old.filter(x=>versionOf(x.__file)===versionOf(r.__file)))}))];
}
/* the least each Advantage of a layout costs together with everything it needs: ID -> sum. It looks at every set that can be
   deployed, in parts: from the first Advantage, or one that needs all before it, up to the next such one (691 sets at most in
   today's layouts). A layout too branched for that gets none */
function advantageTotals(list){
  const out=new Map(),pre=r=>r.PreTalentIDList||[],cost=r=>r.Cost||0;
  for(let part=list.find(r=>!pre(r).length),base=0;part&&!out.has(part.ID);){
    const sets=new Map([[String(part.ID),[[part.ID],base+cost(part)]]]);let next,nextBase=Infinity;
    /* sets found on the way are visited too */
    for(const [ids,sum] of sets.values()){
      if(sets.size>2e4)return new Map();
      for(const id of ids)if(!(out.get(id)<=sum))out.set(id,sum);
      for(const r of list){
        if(!pre(r).length||ids.includes(r.ID))continue;
        if(r.IsImportant){if(sum<nextBase&&pre(r).every(p=>ids.includes(p))){next=r;nextBase=sum}continue}
        if(!pre(r).some(p=>ids.includes(p)))continue;
        const more=[...ids,r.ID].sort((a,b)=>a-b),k=more.join();if(!sets.has(k))sets.set(k,[more,sum+cost(r)]);
      }
    }
    part=next;base=nextBase;
  }
  return out;
}
/* the Off-Field, On-Field and memosprite skills that another character changes (GridFightSpecialModify: Cyrene per stack of
   "Epic of Chrysos", Aha with THEIR Eidolon 2), one row per change instead of one per star, with the skill's name. Build
   only: the result is a table of its own, cwModify, as the names are in tables too large for one page */
function modifyTable(){
  const list=rows('cwSpecialModify');if(!list.length||S.tables.cwModify)return;
  const first=kind=>{const m=new Map();for(const r of rows(kind))if(!m.has(r.SkillID))m.set(r.SkillID,r);return m},front=first('cwFrontSkill'),back=first('beSkill'),own=first('avatarSkill'),servant=first('servantSkill');
  const source=new Map();for(const r of rows('cwRoleStar'))(r.SkillOverrideDest||[]).forEach((d,i)=>{const s=(r.SkillOverrideSrc||[])[i];if(d&&s)source.set(d,s)});
  const name=(type,id)=>type==='BESkill'?(back.get(id)||{}).SkillName:type==='ServantSkill'?(servant.get(Math.floor(id/100))||{}).SkillName:(front.get(id)||{}).SkillName||(own.get(source.get(id))||{}).SkillName;
  const by=new Map();
  for(const r of list){
    const key=JSON.stringify([r.DependRoleID,r.ModifyRoleID,r.ModifySkillType,r.ModifySkillIndexs,r.ModifyOps,(r.ModifyValues||[]).map(val),r.ParamList,Math.floor(r.ModifySkillID/100)]);
    if(!by.has(key))by.set(key,{__file:r.__file,By:r.DependRoleIDList&&r.DependRoleIDList.length?r.DependRoleIDList:[r.DependRoleID],Role:r.ModifyRoleID,Type:r.ModifySkillType||'FrontSkill',SkillName:name(r.ModifySkillType,r.ModifySkillID),SkillIDs:[],
      Indexs:r.ModifySkillIndexs||[],Ops:r.ModifyOps||[],Values:(r.ModifyValues||[]).map(val),Key:r.MultipleValueKey||undefined,Rank:r.ConditionType==='AvatarRank'?(r.ParamList||[])[0]:undefined});
    by.get(key).SkillIDs.push(r.ModifySkillID);
  }
  for(const r of by.values())r.SkillIDs.sort((a,b)=>a-b);
  S.tables.cwModify=[...by.values()].sort((a,b)=>a.Role-b.Role||a.SkillIDs[0]-b.SkillIDs[0]||(a.Indexs[0]||0)-(b.Indexs[0]||0));
}
function moreEntities(prev){modifyTable();givesTable();suppliesTable();const l=[...bondEntities(),...strategyEntities(),...environmentEntities(),...companionEntities(),...opponentEntities(),...affixEntities(),...itemEntities(),...goodsEntities(prev)];return [...l,...npcEntities(l,prev||[]),...advantageEntities()]}
/* why the Abilities tab shows these abilities (queries.js abilityGroups) */
function kindAbilityBasis(en){
  if(en.cw.kind==='strategy')return strategyAbilityBasis(en);
  const k=en.cw.kind,list=en.cw.abilities||[],missing=list.filter(a=>a.missing).map(a=>a.name);
  if(k==='goods')return en.cw.tab==='trail'?'Its ParamList names the stage buff (GridFightTraitMazebuffS2 '+(list[0]?list[0].buffs.join(', '):'')+') whose InBattleBindingKey is the ability.'
    :'Its first parameter, '+val((en.row.EffectParamList||[])[0])+', is the ID of a stage buff (GridFightEhanceMazebuff '+(list[0]?list[0].buffs.join(', '):'')+') rounded to a 32-bit float; it is the buff whose ParamList its other parameters start with. What starts it is in its level config, '+stem(en.row.JsonPath||'')+'.json, which is not in the game data.';
  const own=list.filter(a=>!a.of),versions=list.length>own.length?' Its versions’ abilities are the ones the stage buffs of their own levels name.':'';
  const why=k==='bond'&&!own.length?versions.trim():k==='bond'&&own.some(a=>a.byName)?'Linked by name: the stage buffs of its levels (GridFightTraitMazebuff) name no ability (InBattleBindingKey is empty), but '+own[0].name+' is named after its ID, as the abilities of the Bonds whose buffs name one are.'+versions
    :k==='bond'?'Each Bond level (GridFightTraitLayer) names a stage buff (MazebuffID, GridFightTraitMazebuff) whose InBattleBindingKey is the stage ability.'+versions
    :k==='advantage'?'Stage buff '+own.flatMap(a=>a.buffs).join(', ')+' (GridFightTalentMazebuff; its InBattleBindingKey is the ability). The buffs are numbered after Season 1’s Advantages; no table ties them to Season 2’s, but the ability does what the description says, with its values.'
    :k==='affix'&&own.length?affixBasis(en,own):k==='companion'?own.map(companionBasis).join(' '):'';
  return why+(missing.length?' Not in the data folder: '+missing.join(', ')+'.':'')+(k!=='affix'&&en.row&&en.row.JsonPath?' Its level config, '+stem(en.row.JsonPath)+'.json, is not in the game data.':'');
}
/* how an Affix's stage buff was found (affixBuffs), and what adds it to the battle */
function affixBasis(en,own){
  const w=en.cw.link||{},buffs=own.flatMap(a=>a.buffs),one=buffs.length===1,config=en.row&&en.row.JsonPath?stem(en.row.JsonPath)+'.json':null;
  const status='the in-battle status of its ability’s modifier '+w.modifier+' (StatusConfig '+w.status+(plain(w.statusName)?', “'+plain(w.statusName)+'”':'')+')';
  const values=w.values==='now'?'its ParamList has the Affix’s values':w.values?'its ParamList has the values the Affix had in version '+w.values:'its ParamList has other values than the Affix';
  const why={name:()=>status+' has the Affix’s name'+(w.icon?' and icon':'')+', and '+values,part:()=>status+' has a name that is part of the Affix’s'+(w.icon?', and its icon':'')+'; '+values,
    values:()=>values+', and no other buff that is left does',parts:()=>'their ParamLists, one after the other, are the Affix’s values'+(w.order?'. Another Affix has the same values and two buffs like these: which are whose is by their order, so assumed':''),
    order:()=>values+', and of the buffs that do it is the one between those of the Affixes before and after this one'}[w.by];
  return 'Stage buff'+(one?' ':'s ')+buffs.join(', ')+' (GridFightAffixMazebuff; '+(one?'its InBattleBindingKey is the ability':'their InBattleBindingKeys are the abilities')+'). No table names '+(one?'it':'them')+' for the Affix: found because '+(why?why():values)+'.'
    +' What adds '+(one?'it':'them')+' to the battle is the Affix’s level config'+(config?', '+config:'')+', which is not in the game data. Other level configs get the ID of the buff they add as a parameter (Investment Strategies, Store Items); an Affix’s gets none, so the ID must be written in the file itself.';
}
/* how a stage buff was found for an effect of a Voyage Companion (companionAbilities) */
const companionBasis=a=>a.name+': '+(a.option?'option '+a.option[1]+' of the Tea Break event '+a.option[0]+' (effect '+a.effect+')':'effect '+a.effect)+' has '+a.ref+' among its parameters. That is the ID of a stage buff as a 32-bit float'+(Math.fround(a.buffs[0])===a.ref?'':', divided by 128')+': '
  +(a.among.length>1?'one of '+a.among.join(', ')+', and of these '+a.buffs[0]+' is '+a.why:a.buffs[0]+', the only one it fits')+' ('+a.table+(a.params.length?', ParamList ['+a.params.join(', ')+']':'')+'; its InBattleBindingKey is the ability).';

export {stageAbilities, affixBuffsLeft, advantageTotals, STORE_BOND, affixRow, SEASON1_CAMPS, palQuest, bonusItems, KIND, KINDS, KIND_TABS, KIND_ABILITIES, KIND_TEXT, PLANES, BOND_TYPE, kindOfGroup, moreEntities, kindAbilityBasis, opponentEnemies, WRENCH};
