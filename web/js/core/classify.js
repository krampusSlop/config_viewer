import {stem, isObj} from './decode.js';

const STAGE_TABLES={StageConfig:'stage',StageInfiniteGroup:'infGroup',StageInfiniteWaveConfig:'infWave',StageInfiniteMonsterGroup:'infMonsters',InfiniteEliteGroup:'infElite',
  ChallengeGroupConfig:'chGroup',ChallengeStoryGroupConfig:'chGroup',ChallengeBossGroupConfig:'chGroup',ChallengeMazeConfig:'chMaze',ChallengeStoryMazeConfig:'chMaze',ChallengeBossMazeConfig:'chMaze',
  ChallengeStoryGroupExtra:'chGroupExtra',ChallengeBossGroupExtra:'chGroupExtra',ChallengeStoryMazeExtra:'chMazeExtra',ChallengeBossMazeExtra:'chMazeExtra',
  ChallengeMazeTierce:'chTierce',ChallengeStoryMazeTierce:'chTierce',ChallengeBossMazeTierce:'chTierce',ChallengePeakGroupConfig:'peakGroup',ChallengePeakConfig:'peakLevel',ChallengePeakBossConfig:'peakBoss',
  ScheduleDataChallengeMaze:'schedule',ScheduleDataChallengeStory:'schedule',ScheduleDataChallengeBoss:'schedule',ScheduleDataGlobal:'scheduleGlobal',MazeBuff:'stageBuff',CocoonConfig:'cocoon',MappingInfo:'mappingInfo',
  /* with the last two, the stages of the Survival Index (core/farm.js) */
  FarmElementConfig:'farmElement',RogueTournCocoonConfig:'ornament',FarmStageUnlockConfig:'farmOpen',GameplayGuideTab:'farmTab',GameplayGuideData:'farmGuide',GameplayGuideSubTypeData:'farmGroup',MazePlane:'mazePlane',WorldDataConfig:'world',
  /* what enemies give, and which fights give it (core/drops.js) */
  MonsterDrop:'monsterDrop',PlaneEvent:'planeEvent',
  /* Voracity Corrosion (core/corrosion.js): the enemies that have it per stage, the values and the text of each level */
  StageInvasionConfig:'invasion',StageMonsterInvasionParam:'invasionParam',StageInvasionBuff:'invasionBuff',
  /* Aha's support against it: the buff for each progress of the event (ui/mechanics.js) */
  ActivityVoracityInvasionBuf:'invasionSupport',
  /* level multipliers and Trailblaze Levels (ui/mechanics.js) */
  AvatarBreakDamage:'breakDamage',ElationBasicLevelDamage:'elationDamage',PlayerLevelConfig:'playerLevel'};
/* the points that a fight counts (core/battlescore.js): its two tables, and for the names of where that is the tables with the fights of an event, the settings of
   events that name a scoring group, and the achievements */
const SCORING_TABLES={ScoringGroup:'scoringGroup',ScoringConfig:'scoringRule',FantasticStoryBattleID:'stageEvent',ActivityRogueAreaConfig:'stageEvent',StrongChallengeStage:'stageEvent',ActivityTelevisionLevel:'stageEvent',ActivityTelevisionStage:'stageEvent',
  EvolveBuildConstValueCommon:'eventConst',EvoBdSCConstValueCommon:'eventConst',AchievementData:'achievement'};
/* what belongs to the items (core/items.js); the item tables themselves are found by their layout, below. RelicConfig: the set of
   each relic piece */
const ITEM_TABLES={ItemPurpose:'itemPurpose',InventoryTabData:'itemTab',ItemComefrom:'itemFrom',RelicConfig:'relicItem',StaminaSaleConfig:'staminaSale',TextJoinConfig:'textJoin',TextJoinItem:'textJoinItem',
  /* the pictures of the icons in texts, by name (core/text.js) */
  TextSpriteConfig:'textSprite',
  /* what using an item gives */
  ItemUseData:'itemUse',ItemGiftPackData:'giftPack',
  /* the recipes of the Omni-Synthesizer and the tags it sorts them by: names for the kinds of food */
  ItemComposeConfig:'compose',ItemComposeTag:'composeTag',
  /* the texts of readables, their series and the worlds these are from (core/books.js) */
  LocalbookConfig:'book',BookSeriesConfig:'bookSeries',BookSeriesWorld:'bookWorld'};
/* the stories of characters, their factions (core/lore.js); of MainMission only names of missions are used */
const LORE_TABLES={AvatarAtlas:'avatarAtlas',AvatarCamp:'avatarCamp',AtlasAvatarChangeInfo:'factionChange',StoryAtlas:'story',StoryAtlasTextmap:'storyName',AtlasUnlockData:'storyUnlock',AtlasUnlockTextmap:'storyUnlockText',MultiplePathAvatarAtlas:'pathAtlas',MultiplePathAvatarConfig:'pathAvatar',MainMission:'mission'};
/* what characters are in the overworld: the config that each has there (PlayerJsonPath), and that of its Novaflare version (core/entities.js). By name, as the
   game has tables of the same layout for tests and for an event's two Trailblazers */
const OVERWORLD_TABLES={AdventurePlayer:'overworld',AdventurePlayerLD:'overworld',AdventurePlayerEnhanced:'overworldNova'};
/* Currency Wars (GridFight) equipment and Plot Armor tables; the game has about 200 GridFight tables, many of the same
   shapes, so these are matched by exact file name too */
const CW_TABLES={GridFightEquipment:'cwEquip',GridFightItems:'cwItem',GridFightConsumables:'cwConsumable',GridFightEquipCategoryInfo:'cwCategory',
  GridFightSeasonItem:'cwSeasonItem',GridFightCraftConfig:'cwCraft',GridFightSeasonCraft:'cwSeasonCraft',GridFightEquipUpgrade:'cwUpgrade',
  GridFightEquipTag:'cwTag',GridFightConstCommon:'cwConst',GridFightRolePropertyConfig:'cwProperty',
  GridFightSpotLight:'cwPlot',GridFightSpotLightTag:'cwPlotTag',GridFightSpotLightRemark:'cwPlotRemark',GridFightRoleRecomSpotLight:'cwPlotRecom',
  GridFightRoleBasicInfo:'cwRole',GridFightTraitBasicInfo:'cwTrait',GridFightSpotLightMazebuff:'cwPlotBuff',
  GridFightRoleStar:'cwRoleStar',GridFightRoleSkillDisplay:'cwRoleDisplay',GridFightRoleRecommendEquip:'cwRecEquip',GridFightEquipRecommendRole:'cwEquipRecRole',
  /* characters' servants: what Currency Wars changes about the On-Field ones per star (config, skills) and those skills, which
     by shape would join the Viewer's servant skills; the Off-Field ones' Battle Event and skills (core/cw.js servantEntities) */
  GridFightServantStar:'cwServantStar',GridFightServantSkill:'cwServantSkill',GridFightBackServant:'cwBackServant',
  /* characters' On-Field skills, all levels (12.8 MB): split by the build into pieces by skill ID (cwskill/<n>). By shape
     it would join the Viewer's character skills */
  GridFightFrontSkill:'cwFrontSkill',
  /* trial characters (Currency Wars characters are trial characters: their skill-tree preset gives the skill levels).
     By shape it would join AvatarConfig; only the build reads it */
  SpecialAvatar:'specialAvatar',
  /* the game's in-battle statuses (names and texts of modifiers) of everything but characters and monsters: stage and
     mode abilities, Currency Wars, Battle Events, … By shape it would join MonsterStatusConfig. Only the build reads it:
     to link Plot Armor to its battle abilities, and to give each modifier its status (the abilities tab) */
  StatusConfig:'status',
  /* event characters (ActivityAvatarSkillConfig and ActivityAvatarPromotion join the normal skills and stats by shape). By shape it
     would join AvatarConfig and add 20 characters to the Viewer; six of them are Characters there (core/entities.js), and King
     Pom-Pom (6042) is a Currency Wars character without an AvatarConfig row */
  ActivityAvatarConfig:'activityAvatar',
  /* Bonds, Investment Strategies, Investment Environments, Voyage Companions, Opponents and Affixes (core/cwmore.js). The
     Mazebuff tables would join the Viewer's technique buffs (AvatarMazeBuff) by shape */
  GridFightTraitLayer:'cwTraitLayer',GridFightTraitMazebuff:'cwTraitBuff',GridFightTraitMazebuffPlus:'cwTraitBuffPlus',GridFightTraitRemark:'cwTraitRemark',GridFightSubTraitBasicInfo:'cwSubTrait',GridFightSeasonTraitShow:'cwTraitShow',
  GridFightAugment:'cwAugment',GridFightSeasonAugment:'cwSeasonAugment',GridFightAugmentRemark:'cwAugmentRemark',GridFightAugmentMazebuff:'cwAugmentBuff',
  GridFightPortalBuff:'cwPortal',GridFightSeasonPortal:'cwSeasonPortal',GridFightPortalRemark:'cwPortalRemark',GridFightNpcConfig:'cwNpc',
  /* what an Investment Environment shows: read by the build only */
  GridFightBasicBonusPoolV2:'cwBonus',GridFightCombinationBonus:'cwComboBonus',
  GridFightPetPal:'cwPal',GridFightPetPalEff:'cwPalEff',GridFightPetPalEffHandBook:'cwPalBook',
  GridFightCamp:'cwCamp',GridFightCampSeason:'cwCampSeason',GridFightMonster:'cwMonster',
  GridFightAffixConfig:'cwAffix',GridFightAffixMazebuff:'cwAffixBuff',
  /* the Advantage Layout (core/cwmore.js advantageEntities); the ranks, which decide the wrench a run starts with: read by
     the build only (suppliesTable) */
  GridFightTalent:'cwTalent',GridFightSeasonTalent:'cwSeasonTalent',
  GridFightDivisionStage:'cwRankStage',GridFightDivisionInfo:'cwRankInfo',GridFightDivisionLevelShow:'cwRankName',
  /* items that are not equipment (weapon boxes, contracts, …) and the resources of a run (core/cwmore.js itemEntities) */
  GridFightForge:'cwForge',GridFightGamePlayResource:'cwResource',
  /* Store Items: Cyrene's Poems and Aha's Miracles, the Trailblaze Store, Jade's black market (core/cwmore.js
     goodsEntities); the buffs behind some (by shape they would join AvatarMazeBuff) */
  GridFightSpecialGoods:'cwGoods',GridFightTrailblazeGoods:'cwTrailGoods',GridFightJadeUniqueTrait:'cwJadeGoods',
  GridFightEhanceMazebuff:'cwGoodsBuff',GridFightTraitMazebuffS2:'cwTraitBuffS2',GridFightOrb:'cwOrb',
  /* characters with a table of their own (ui/cwtables.js): the Bonds' effect types tell whose they are */
  GridFightTraitEffect:'cwTraitEffect',GridFightTraitConstValueS2:'cwTraitConst',GridFightPhanionUniqueTrait:'cwTorch',
  GridFightClaraEnhance:'cwClara',GridFightClaraLinkRelation:'cwClaraLink',GridFightSPSilverWolfChoose:'cwWolfChoice',
  GridFightEnhance:'cwEnhance',GridFightSpecialModify:'cwSpecialModify',GridFightAhaMaxStar:'cwAhaMax',GridFightElationEquip:'cwAhaEquip',
  /* Astropolis Merchant Guild's effects, by its number of 3-star characters */
  GridFightTraitAstropolis:'cwAstropolis',GridFightChimeraInfo:'cwChimera',GridFightChimeraShopPool:'cwChimeraPool',GridFightMazeBuffEnhance:'cwEvolution',GridFightPrayQuest:'cwTrial',GridFightTraitBonus:'cwTraitBonus',
  /* characters: role tags, and what applies while one is off-field: Eidolons (GridFightBackRoleRank must not join
     AvatarRankConfig, whose shape and, for 42 characters, IDs it shares) and the Light Cone; Eidolons' DMG Amplification; special energy on-field;
     what belongs to the texts of the Off-Field skills: their terms and the condition for their use (joined to the skills, indexer.js addExtra) */
  GridFightBackSkillExtraDesc:'cwBackExtra',
  GridFightRoleTagInfo:'cwRoleTag',GridFightBackRoleRank:'cwBackRank',GridFightBackRoleExRank:'cwBackExRank',GridFightBackEquipment:'cwBackCone',
  GridFightRankSkillModify:'cwRankSkill',GridFightRankAttachment:'cwRankBonus',GridFightFrontSpecialSP:'cwFrontSP',
  /* the section's pages that are not lists of entries: the gambits, Ascension Levels, the guides, Expected Profit
     (core/cwseason.js): read by the build only, which writes what each page shows (cwpage/…). The quest and reward tables are the
     game's (every mode's quests); the names of what they give come from the items (core/items.js) */
  GridFightSeasonModule:'cwSeasonModule',ActivityQuestRewardConfig:'questRewardConfig',ActivityQuestRewardTab:'questTabGroup',ActivityQuestRewardData:'questTab',
  QuestData:'quest',FinishWay:'finishWay',RewardData:'reward',BattleAchievement:'battleAchievement',
  OfferingTypeConfig:'offeringType',OfferingLevelConfig:'offeringLevel',GridFightGuideQuest:'cwGuide',GridFightSeasonGuideQuest:'cwSeasonGuide',
  GridFightStageRoute:'cwRoute',GridFightNodeTemplate:'cwNode',GridFightNodeTypeShow:'cwNodeType',GridFightNodePlugInShow:'cwNodePlugIn',GridFightPenaltyRule:'cwPenalty',GridFightBonusRule:'cwBonusRule',
  GridFightBinaryNodeRule:'cwBranchRule',GridFightBinaryDiffAddRule:'cwBranchAdd',GridFightOrbDisplay:'cwOrbShow',GridFightAugmentMonster:'cwAugmentAdd',GridFightBonfireHeal:'cwTeaHeal',
  GridFightSeasonExpScore:'cwExpScore',CycleScoreReward:'cycleReward',GridFightScoreReward:'cwScoreReward',ConstValueCommon:'constValue',GridFightVictoryBonus:'cwStreak',GridFightSettleRank:'cwRating',GridFightTutorialStage:'cwTutorial',
  /* the Backstage Tea Break's events with their options, and Pearliefin's treasury: what effects of Voyage Companions lead to */
  GridFightBonfireEvent:'cwTeaEvent',GridFightBonfireEventOption:'cwTeaOption',GridFightTreasuryInfo:'cwTreasury'};
/* Simulated Universe and Divergent Universe (core/universe.js): the game has 226 tables named Rogue…, many of the shape of others, so these go by
   name; their kind is their name. Read by the build only. With them the dialogues of occurrences, by their layout (classify):
     rogueNpc      Config/Level/Rogue/RogueNPC/…: an occurrence, and the files of its dialogues
     rogueOptions  …/Opt/…: the choices of a dialogue
     graph         …/Act/…: what is said, and which choice leads where */
const UNIVERSE_TABLES=Object.fromEntries(`RogueCommonModeTitle RogueTournModule ActivityConfig ActivityPanel
  RogueBuff RogueBuffType RogueAeon RogueDLCAeon RogueNousAeon RogueAeonDisplay RogueDLCAeonCross RogueNousAeonCross RogueBuffGroup RogueTournBuff RogueTournBuffGroup RogueTournBuffType
  RogueTournFormula RogueTournFormulaDisplay RogueTournFormulaAeonIcon
  RogueMiracle RogueMagicMiracle RogueTournMiracle RogueHandbookMiracle RogueTournHandbookMiracle RogueMiracleDisplay RogueTournMiracleDisplay RogueMiracleEffect RogueMiracleEffectDisplay
  RogueTournHexAvatarBaseType RogueTournHex RogueTournHexDisplay
  RogueHandBookEvent RogueHandBookEventType RogueTournHandBookEvent RogueTournContentDisplay RogueNPC RogueMagicNPC RogueTournNPC RogueTalkNameConfig RogueImage
  RogueDialogueOption RogueDialogueOptionDisplay RogueDialogueDynamicDisplay RogueEventSpecialOption TalkSentenceConfig
  RogueTournTitanBless RogueTournTitanType RogueTournTitanTalent
  RoguePersonaStyle RoguePersonaStyleGift RoguePersonaRoomCompType RoguePersonaRoomAttribute RoguePersonaTalent RoguePersonaTalentGroup RoguePersonaRoomPreset RoguePersonaConstClient
  RogueMagicScepter RogueMagicScepterDisplay RogueMagicUnit RogueMagicUnitDisplay RogueMagicTalent RogueMagicContentDisplay
  RogueDLCAeonDice RogueDLCAeonDiceSurface RogueDLCAeonTalent RogueDLCAeonDimension
  RogueNousDiceBranch RogueNousDiceBranchTag RogueNousDiceBranchValue RogueNousDiceSurface RogueNousSurfaceTag
  RogueTalent RogueNousTalent RogueTournPermanentTalent`.split(/\s+/).map(n=>[n,n]));
/* A folder at the top of the data folder named after a game version ("4.6") holds files of that version, for what the
   current one no longer has (user, 2026-12-12: "any files that are not from current version put them in a separate folder
   … with the version name"; tools/update_data.mjs makes them). Nothing in it takes the place of something current:
     tables       only the rows whose ID no current row has join the current ones (indexer.js addKept), and the page of what is shown
                  from there says so (ui/app.js). OLD_TABLES are also kept apart, for pages of their own that need more than that:
                  the Affixes and Seasonal Advantages of a season, whose IDs a later one uses again; items whose name or icon was
                  another then; the sources of items, which come and go one by one; and the settings of ConstValueCommon, of which
                  those with another value now are here too
     other files  (configs, abilities, skill pools) are read if no current file has their name
     TextMaps     fill in texts the current ones lack (the current ones win: build-data.mjs reads this folder first), and the
                  folder's tables have their texts from them (indexer.js addTexts)
   Deeper folders named like this (Config/ConfigAbility/GridFight/4.7) are the game's own */
const OLD_TABLES={GridFightAffixConfig:'cwAffixOld',GridFightSeasonTalent:'cwSeasonTalentOld',ItemConfig:'itemOld',ItemComefrom:'itemFromOld',ConstValueCommon:'constValueOld'};
const versionOf=path=>(/^(\d+\.\d+)\//.exec(path||'')||[])[1],newestFirst=(a,b)=>b.split('.').map(Number).reduce((n,x,i)=>n||x-a.split('.')[i],0);
/* the version from whose folder a row or a file is shown because the current files lack it; the Currency Wars tables above explain
   themselves on their pages */
const keptFrom=path=>/^cw/.test(OLD_TABLES[stem(path||'')]||'')?undefined:versionOf(path);
/* tables that only tell the build which parameters a stage ability gets (#ADF_n, see build-data.mjs): the buffs of
   Simulated Universe and other modes, raid targets, … Several share AvatarMazeBuff's shape, so they go by name */
const PARAM_TABLES=new Set(['RogueMazeBuff','RogueMagicMazeBuff','FateMazeBuff','EvoBdSCMazeBuff','EvolveBuildMazeBuff','RaidTargetConfig','AetherDividePassiveSkill','BattleActionEventConfig',
  'GridFightEquipMazebuff','GridFightPortalMazebuff','GridFightTalentMazebuff','GridFightProjMazebuff']);
/* past endgame rotations with what was different while they ran, and the tables these were compared with (core/endgame.js); by their
   layout, as they are not the game's files */
const oldRotationKind=d=>!isObj(d)?null:typeof d.Rotation==='string'&&Array.isArray(d.Versions)?'oldRotation':isObj(d.ComparedWith)?'oldRotationTables':null;
/* the names of all abilities that a config lists */
const abilitiesIn=d=>[...(d.SkillAbilityList||[]).flatMap(s=>s.AbilityList||[]),...(d.SkillList||[]).flatMap(s=>[s.EntryAbility,s.PrepareAbility]),...(d.AbilityList||[]).map(a=>typeof a==='string'?a:a&&a.Name)].filter(Boolean);
function classify(name,d){
  if(oldRotationKind(d))return oldRotationKind(d);
  if(versionOf(name)&&Array.isArray(d))return OLD_TABLES[stem(name)]||'kept';
  if(Array.isArray(d)&&PARAM_TABLES.has(stem(name)))return 'abilityParams';
  if(/\.layout$/i.test(stem(name)))return 'layout';
  if(isObj(d)){
    /* ConfigCommonSkillPool: named pools of skills that abilities grant by name */
    if(Array.isArray(d.PoolList)&&d.PoolList.some(p=>isObj(p)&&p.UniqueName))return 'pool';
    /* what enemies do on their turn (core/ai.js): Config/ConfigAI, a file per enemy; ComplexSkillAIGlobalGroup, scores by which a skill's
       target is picked; TargetAliasConfig, what the names of targets stand for */
    if(typeof d.AIName==='string'&&Array.isArray(d.DecisionList))return 'ai';
    if(isObj(d.GroupsMap)&&Object.values(d.GroupsMap).some(g=>isObj(g)&&Array.isArray(g.Factors)))return 'aiScore';
    /* the points of a character's abilities on autoplay (core/autoplay.js): SkillMap, with or without rules of its own; a Novaflare version's can be empty,
       and one of Currency Wars can have an empty GroupsMap alone */
    if(isObj(d.SkillMap||d.GroupsMap)&&Object.keys(d).every(k=>k==='SkillMap'||k==='GroupsMap'))return 'aiScore';
    /* PriorityConfig: which kind of Ultimate goes first; StageCommonTemplate: how a fight begins, task by task */
    if(isObj(d.ConfigList)&&isObj(d.ConfigList.AIUltraSkillPriority)&&isObj(d.ConfigList.AIUltraSkillPriority.PriorityKeys))return 'priorities';
    /* GameCoreConstValue: the settings that hold in every fight (core/battlerules.js), and who belongs to which group of characters (core/autoplay.js) */
    if(Array.isArray(d.CharacterIDGroups)&&d.CharacterIDGroups.some(g=>isObj(g)&&g.Group&&Array.isArray(g.IDList))||'DefenceAdd' in d&&'TeamBPFloatMax' in d)return 'constants';
    if(Array.isArray(d.OnStartSequece)&&JSON.stringify(d.OnStartSequece).includes('.CreatePlayerTeam"'))return 'stageTemplate';
    /* occurrences of Simulated and Divergent Universe (UNIVERSE_TABLES) */
    if(Array.isArray(d.DialogueList))return 'rogueNpc';
    if(Array.isArray(d.OptionList))return 'rogueOptions';
    if(Array.isArray(d.OnStartSequece))return 'graph';
    if(isObj(d.AliasDict))return 'targetAlias';
    /* JsonEnumDefineConfig: {"ConfigList":{enum name:{"Values":{name:number}}}} */
    if(isObj(d.ConfigList)&&isObj(d.ConfigList.DamageTag)&&isObj(d.ConfigList.DamageTag.Values))return 'enums';
    if(Array.isArray(d.AbilityList)&&d.AbilityList.some(a=>isObj(a)&&a.Name)||d.GlobalModifiers)return 'ability';
    /* global modifier files hold only {"ModifierMap":{name: modifier}} */
    if(isObj(d.ModifierMap)&&Object.keys(d.ModifierMap).length)return 'ability';
    /* GlobalTaskListTemplate_*.json: task lists that definitions of other files include by name */
    if(Array.isArray(d.TaskListTemplate)&&d.TaskListTemplate.some(t=>isObj(t)&&t.Name))return 'ability';
    /* SkillTreePointPreset_*.json: a skill-tree preset of trial characters, the level of each skill-tree point (one row) */
    if(typeof d.Name==='string'&&Array.isArray(d.PresetList))return 'skillPreset';
    /* a few character configs have no SkillAbilityList, only each skill's entry ability */
    if(Array.isArray(d.SkillList)&&(Array.isArray(d.SkillAbilityList)||/(Character|BattleEvent)Config$/.test(d.$type||'')))return 'config';
    /* a character's config in the overworld (Config/ConfigCharacter/LocalPlayer): the ability that each skill starts with, and the names of all */
    if(Array.isArray(d.SkillList)&&d.SkillList.length&&d.SkillList.every(s=>isObj(s)&&s.EntryAbility)&&Array.isArray(d.AbilityList)&&d.AbilityList.every(a=>typeof a==='string'))return 'config';
    const e=Object.entries(d).slice(0,30);
    if(e.length&&e.every(([k,v])=>/^-?\d+$/.test(k)&&typeof v==='string'))return 'textmap';
    /* output of resolve_hashes.py: {"hash":["name", ...]}; an empty list: no name fits */
    if(e.some(([,v])=>Array.isArray(v)&&v.length)&&e.every(([k,v])=>/^-?\d+$/.test(k)&&Array.isArray(v)&&v.every(x=>typeof x==='string')))return 'hashes';
  }
  if(Array.isArray(d)&&isObj(d[0])){
    const has=(...k)=>k.every(x=>d.slice(0,50).some(r=>x in r)),table=stem(name);
    /* same shape as the normal tables but a different set of data, so mixing them in duplicates or overwrites rows */
    /* Novaflare versions: by shape these rows would join AvatarConfig; only their AIPath is read (core/autoplay.js) */
    if(table==='AvatarConfigEnhanced')return 'avatarNova';
    if(/^Monster\w*(Unique|Test)\w*Config$/.test(table))return 'other';
    /* only these two exact tables; other modes have their own tables of the same shape */
    if(table==='EliteGroup')return 'eliteGroup';
    /* skills granted through skill pools; by shape it would pass for character skills */
    if(table==='CommonAvatarSkillConfig')return 'commonSkill';
    if(table==='HardLevelGroup')return 'hardLevel';
    /* ElationSkill: each Elation Skill's Participant ID (PriorityValue) */
    if(has('ElationSkillID'))return 'elationSkill';
    /* stage and endgame tables: several share a shape, so they are matched by exact file name */
    if(Object.hasOwn(STAGE_TABLES,table))return STAGE_TABLES[table];
    if(Object.hasOwn(SCORING_TABLES,table))return SCORING_TABLES[table];
    if(Object.hasOwn(CW_TABLES,table))return CW_TABLES[table];
    if(Object.hasOwn(ITEM_TABLES,table))return ITEM_TABLES[table];
    if(Object.hasOwn(LORE_TABLES,table))return LORE_TABLES[table];
    if(Object.hasOwn(OVERWORLD_TABLES,table))return OVERWORLD_TABLES[table];
    if(Object.hasOwn(UNIVERSE_TABLES,table))return UNIVERSE_TABLES[table];
    /* every item table: ItemConfig, ItemConfigRelic, ItemConfigBook, ItemPlayerCard, … */
    if(has('ID','ItemMainType','ItemSubType'))return 'item';
    /* the game's names of character stats (Break Effect, …) */
    if(table==='AvatarPropertyConfig')return 'avatarProperty';
    /* characters' in-battle statuses (names and texts of their modifiers). By shape they would join MonsterStatusConfig;
       only the build reads them, to give each modifier its status (user, 2026-12-12: show every modifier's description) */
    if(table==='AvatarStatusConfig'||table==='AvatarStatusConfigLD')return 'avatarStatus';
    /* monster tables come first: their skill rows would otherwise pass for Battle Event skills */
    if(has('MonsterID','MonsterTemplateID','SkillList'))return 'monster';
    if(has('MonsterTemplateID','JsonConfig'))return 'monsterTemplate';
    if(has('SkillID','SkillTriggerKey','PhaseList','AI_CD'))return 'monsterSkill';
    if(has('StatusID','ModifierName','StatusDesc'))return 'monsterStatus';
    if(has('ID','CampType'))return 'monsterCamp';
    if(has('MonsterID','PhaseList','TagList'))return 'guide';
    if(has('PhaseID','PhaseName','SkillList'))return 'guidePhase';
    if(has('SkillID','SkillTextIDList'))return 'guideSkill';
    if(has('SkillTextID','SkillDescription'))return 'guideSkillText';
    if(has('TagID','TagName'))return 'guideTag';
    if(has('DifficultyGuideID'))return 'guideDifficulty';
    if(has('TextGuideID'))return 'guideText';
    /* AvatarExRankConfig has scrambled field names, so it is recognised by its values */
    if(Object.values(d[0]).some(v=>typeof v==='string'&&/^AvatarExRankName_\d+$/.test(v)))return 'avatarExRank';
    if(has('AvatarID','SkillID','MazeBuffID'))return 'globalBuff';
    if(has('SkillID','LinkToAvatarIDList'))return 'skillLink';
    if(has('SkillID','LinkToAvatarID','Order'))return 'servantSkillLink';
    if(has('SkillID','RelateAvatarIDList'))return 'seriesSkill';
    if(has('ExtraEffectID','ExtraEffectDesc'))return 'extraEffect';
    if(has('SetID','Type','RelicName'))return 'relicPiece';
    if(has('SetID','SetSkillList','SetName'))return 'relicSet';
    if(has('SetID','RequireNum','SkillDesc'))return 'relicSkill';
    if(has('ID','BaseTypeText'))return 'baseType';
    if(has('AvatarID','JsonPath'))return 'avatar';
    if(has('RankID','Rank','Param'))return 'avatarRank';
    if(has('ID','ModifierName','InBattleBindingKey'))return 'mazeBuff';
    if(has('ID','DefaultMazeBuffIDList'))return 'mazeDefault';
    if(has('ID','ComefromID','GotoParam'))return /Avatar/i.test(name)?'avatarComefrom':'other';
    if(has('PointID','PointTriggerKey'))return 'skillTree';
    if(has('AvatarID','MaxLevel'))return 'avatarPromo';
    if(has('EquipmentID','SkillID','EquipmentName'))return 'equip';
    if(has('EquipmentID','MaxLevel'))return 'equipPromo';
    if(has('SkillID','AbilityName'))return 'equipSkill';
    if(has('SkillID','SkillTriggerKey'))return /Servant/i.test(name)?'servantSkill':/BattleEvent/i.test(name)?'beSkill':has('SPMultipleRatio','Level')||/AvatarSkill/i.test(name)?'avatarSkill':'beSkill';
    if(has('BattleEventID','AbilityList'))return 'beConfig';
    if(has('BattleEventID','SkillIDList'))return 'beData';
    if(has('ServantID','SkillIDList'))return 'servant';
  }
  return 'other';
}

export {STAGE_TABLES, SCORING_TABLES, CW_TABLES, ITEM_TABLES, LORE_TABLES, OVERWORLD_TABLES, UNIVERSE_TABLES, PARAM_TABLES, OLD_TABLES, versionOf, newestFirst, keptFrom, abilitiesIn, classify};
