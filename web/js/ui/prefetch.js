/* What each kind of page is known to read, fetched together up front. Only a speed hint: anything missing here is
   still found by the renderer, just one step later. */
import {S} from '../core/state.js';
import {prefetch} from '../core/remote.js';
const T=s=>s.split(' ').map(k=>'table:'+k);
const CHARACTER=T('avatar baseType avatarSkill skillTree'),LINKS=T('skillLink servantSkillLink seriesSkill extraEffect servant beData');
const BY_GROUP={
  Characters:{overview:[...CHARACTER,...T('avatarComefrom avatarPromo servant beData')],abilities:[...CHARACTER,...T('globalBuff mazeBuff mazeDefault avatarExRank avatarRank commonSkill servant servantSkill monsterStatus elationSkill')],text:[...CHARACTER,...LINKS,...T('servantSkill globalBuff mazeBuff mazeDefault avatarRank avatarExRank elationSkill')]},
  Monsters:{overview:[...T('monster monsterTemplate monsterSkill monsterCamp eliteGroup hardLevel'),'scans'],abilities:T('monster monsterTemplate monsterSkill monsterStatus'),text:T('monster monsterTemplate monsterSkill guide guidePhase guideSkill guideSkillText guideTag guideDifficulty guideText extraEffect')},
  'Battle Events':{overview:[...T('beConfig beData'),'scans'],abilities:T('beConfig beData beSkill monsterStatus elationSkill'),text:T('beConfig beData beSkill extraEffect elationSkill')},
  Servants:{overview:T('servant avatar'),abilities:T('servant servantSkill avatar avatarSkill avatarRank avatarExRank skillTree monsterStatus'),text:T('servant servantSkill avatar skillLink servantSkillLink seriesSkill extraEffect avatarRank skillTree')},
  'Light Cones':{overview:T('equip equipPromo equipSkill baseType'),abilities:T('equip equipSkill monsterStatus'),text:T('equip equipSkill extraEffect seriesSkill skillLink servantSkillLink')},
  Relics:{overview:T('relicSet relicPiece relicSkill'),abilities:T('relicSkill monsterStatus'),text:T('relicSkill extraEffect')},
  'Skill pools':{overview:T('commonSkill'),abilities:T('commonSkill monsterStatus elationSkill'),text:T('commonSkill extraEffect elationSkill')},
  'Ability files':{overview:[],abilities:T('monsterStatus avatar avatarSkill'),text:[]},
  'Currency Wars equipment':{overview:T('cwEquip cwConsumable cwItem cwCategory cwTag cwCraft cwSeasonCraft cwProperty avatarProperty extraEffect cwConst'),abilities:T('cwEquip cwItem monsterStatus'),recipes:T('cwEquip cwConsumable cwItem cwCraft cwSeasonCraft')},
};
const STAGE=[...T('stageBuff monster monsterTemplate hardLevel eliteGroup infElite monsterSkill'),'stages','scans'];
const BY_SECTION={eow:T('cocoon mappingInfo'),aa:T('peakGroup peakLevel peakBoss infGroup infWave infMonsters'),pf:T('infGroup infWave infMonsters')};
const CHALLENGE=T('chGroup chMaze schedule chGroupExtra chMazeExtra chTierce');
function prefetchFor(){
  const keys=['defs','names','enums'];
  if(S.mode==='search')keys.push('search','skills');
  else if(S.mode==='stages')keys.push(...STAGE,...(BY_SECTION[S.stageNav.section]||[]),...(['eow','aa'].includes(S.stageNav.section)?[]:CHALLENGE));
  else if(S.mode==='cwsearch')keys.push('search');
  else if(S.mode==='cw'&&S.sel&&S.sel.cw)keys.push(...BY_GROUP[S.sel.group][S.tab]||[]);
  else if(S.mode==='viewer'&&S.sel){
    const e=S.sel;keys.push(...BY_GROUP[e.group][S.tab]||[]);
    if(e.config&&S.configNo.has(e.config))keys.push('config:'+S.configNo.get(e.config));
  }
  prefetch(keys);
}
export {prefetchFor};
