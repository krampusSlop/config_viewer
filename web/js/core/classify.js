import {stem, isObj} from './decode.js';

const STAGE_TABLES={StageConfig:'stage',StageInfiniteGroup:'infGroup',StageInfiniteWaveConfig:'infWave',StageInfiniteMonsterGroup:'infMonsters',InfiniteEliteGroup:'infElite',
  ChallengeGroupConfig:'chGroup',ChallengeStoryGroupConfig:'chGroup',ChallengeBossGroupConfig:'chGroup',ChallengeMazeConfig:'chMaze',ChallengeStoryMazeConfig:'chMaze',ChallengeBossMazeConfig:'chMaze',
  ChallengeStoryGroupExtra:'chGroupExtra',ChallengeBossGroupExtra:'chGroupExtra',ChallengeStoryMazeExtra:'chMazeExtra',ChallengeBossMazeExtra:'chMazeExtra',
  ChallengeMazeTierce:'chTierce',ChallengeStoryMazeTierce:'chTierce',ChallengeBossMazeTierce:'chTierce',ChallengePeakGroupConfig:'peakGroup',ChallengePeakConfig:'peakLevel',ChallengePeakBossConfig:'peakBoss',
  ScheduleDataChallengeMaze:'schedule',ScheduleDataChallengeStory:'schedule',ScheduleDataChallengeBoss:'schedule',MazeBuff:'stageBuff',CocoonConfig:'cocoon',MappingInfo:'mappingInfo'};
/* Currency Wars (GridFight) equipment tables; the game has about 200 GridFight tables, many of the same shapes, so
   these are matched by exact file name too */
const CW_TABLES={GridFightEquipment:'cwEquip',GridFightItems:'cwItem',GridFightConsumables:'cwConsumable',GridFightEquipCategoryInfo:'cwCategory',
  GridFightSeasonItem:'cwSeasonItem',GridFightCraftConfig:'cwCraft',GridFightSeasonCraft:'cwSeasonCraft',GridFightEquipUpgrade:'cwUpgrade',
  GridFightEquipTag:'cwTag',GridFightConstCommon:'cwConst',GridFightRolePropertyConfig:'cwProperty'};
function classify(name,d){
  if(/\.layout$/i.test(stem(name)))return 'layout';
  if(isObj(d)){
    /* ConfigCommonSkillPool: named pools of skills that abilities grant by name */
    if(Array.isArray(d.PoolList)&&d.PoolList.some(p=>isObj(p)&&p.UniqueName))return 'pool';
    /* JsonEnumDefineConfig: {"ConfigList":{enum name:{"Values":{name:number}}}} */
    if(isObj(d.ConfigList)&&isObj(d.ConfigList.DamageTag)&&isObj(d.ConfigList.DamageTag.Values))return 'enums';
    if(Array.isArray(d.AbilityList)&&d.AbilityList.some(a=>isObj(a)&&a.Name)||d.GlobalModifiers)return 'ability';
    /* global modifier files hold only {"ModifierMap":{name: modifier}} */
    if(isObj(d.ModifierMap)&&Object.keys(d.ModifierMap).length)return 'ability';
    /* a few character configs have no SkillAbilityList, only each skill's entry ability */
    if(Array.isArray(d.SkillList)&&(Array.isArray(d.SkillAbilityList)||/(Character|BattleEvent)Config$/.test(d.$type||'')))return 'config';
    const e=Object.entries(d).slice(0,30);
    if(e.length&&e.every(([k,v])=>/^-?\d+$/.test(k)&&typeof v==='string'))return 'textmap';
    /* output of resolve_hashes.py: {"hash":["name", ...]} */
    if(e.length&&e.every(([k,v])=>/^-?\d+$/.test(k)&&Array.isArray(v)&&v.length&&v.every(x=>typeof x==='string')))return 'hashes';
  }
  if(Array.isArray(d)&&isObj(d[0])){
    const has=(...k)=>k.every(x=>d.slice(0,50).some(r=>x in r)),table=stem(name);
    /* same shape as the normal tables but a different set of data, so mixing them in duplicates or overwrites rows */
    if(/^(AvatarConfigEnhanced|GridFightBackRoleRank)$/.test(table)||/^Monster\w*(Unique|Test)\w*Config$/.test(table))return 'other';
    /* only these two exact tables; other modes have their own tables of the same shape */
    if(table==='EliteGroup')return 'eliteGroup';
    /* skills granted through skill pools; by shape it would pass for character skills */
    if(table==='CommonAvatarSkillConfig')return 'commonSkill';
    if(table==='HardLevelGroup')return 'hardLevel';
    /* ElationSkill: each Elation Skill's Participant ID (PriorityValue) */
    if(has('ElationSkillID'))return 'elationSkill';
    /* stage and endgame tables: several share a shape, so they are matched by exact file name */
    if(Object.hasOwn(STAGE_TABLES,table))return STAGE_TABLES[table];
    if(Object.hasOwn(CW_TABLES,table))return CW_TABLES[table];
    /* the game's names of character stats (Break Effect, …) */
    if(table==='AvatarPropertyConfig')return 'avatarProperty';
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

export {STAGE_TABLES, CW_TABLES, classify};
