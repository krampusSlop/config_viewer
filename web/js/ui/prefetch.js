/* What each kind of page is known to read, fetched together up front. Only a speed hint: anything missing here is
   still found by the renderer, just one step later. */
import {S} from '../core/state.js';
import {prefetch} from '../core/remote.js';
import {PAGE, PAGES} from '../core/cwseason.js';
import {hasItems} from '../core/items.js';
import {ENDGAME} from '../core/endgame.js';
import {FARM} from '../core/farm.js';
import {hasLore, loreKey} from '../core/lore.js';
import {hasAi, aiKey} from '../core/ai.js';
import {isAiTab} from './aitabs.js';
import {hasAuto, hasAutoTabs, autoKey} from '../core/autoplay.js';
import {isAutoTab} from './autoplay.js';
import {roleVersion} from './cw.js';
import {hasBook, bookKey} from '../core/books.js';
import {hasUniverse, pageKey} from '../core/universe.js';
const T=s=>s.split(' ').map(k=>'table:'+k);
const CHARACTER=T('avatar baseType avatarSkill skillTree'),LINKS=T('skillLink servantSkillLink pathAvatar seriesSkill extraEffect servant beData');
const BY_GROUP={
  Characters:{overview:[...CHARACTER,...T('avatarComefrom avatarPromo servant beData'),'materials','profiles'],abilities:[...CHARACTER,...T('globalBuff mazeBuff mazeDefault avatarExRank avatarRank commonSkill servant servantSkill elationSkill')],text:[...CHARACTER,...LINKS,...T('servantSkill globalBuff mazeBuff mazeDefault avatarRank avatarExRank elationSkill')]},
  Monsters:{overview:[...T('monster monsterTemplate monsterSkill monsterCamp eliteGroup hardLevel'),'scans','drops'],abilities:T('monster monsterTemplate monsterSkill'),text:T('monster monsterTemplate monsterSkill guide guidePhase guideSkill guideSkillText guideTag guideDifficulty guideText extraEffect')},
  'Battle Events':{overview:[...T('beConfig beData'),'creators','autoplay'],abilities:T('beConfig beData beSkill elationSkill'),text:T('beConfig beData beSkill extraEffect elationSkill')},
  Servants:{overview:T('servant avatar'),abilities:T('servant servantSkill avatar avatarSkill avatarRank avatarExRank skillTree'),text:T('servant servantSkill avatar skillLink servantSkillLink pathAvatar seriesSkill extraEffect avatarRank skillTree')},
  'Light Cones':{overview:T('equip equipPromo equipSkill baseType'),abilities:T('equip equipSkill'),text:T('equip equipSkill extraEffect seriesSkill skillLink servantSkillLink pathAvatar')},
  Relics:{overview:T('relicSet relicPiece relicSkill'),abilities:T('relicSkill'),text:T('relicSkill extraEffect')},
  /* by page (core/mechanics.js) */
  Mechanics:{'voracity-corrosion':T('invasion invasionParam invasionBuff invasionSupport stageBuff'),'break-level-multiplier':T('breakDamage'),'elation-level-multiplier':T('elationDamage'),'trailblaze-level':T('playerLevel'),autoplay:['autoplay'],'battle-rules':['rules',...T('avatarProperty cwProperty')],'names-for-the-code':['codenames'],constants:['constants'],scoring:['scoring',...T('chGroup chMaze chGroupExtra chMazeExtra chTierce peakGroup peakLevel peakBoss')]},
  'Skill pools':{overview:T('commonSkill'),abilities:T('commonSkill elationSkill'),text:T('commonSkill extraEffect elationSkill')},
  'Ability files':{overview:[],abilities:T('avatar avatarSkill'),text:[]},
  'Currency Wars equipment':{overview:T('cwEquip cwConsumable cwItem cwCategory cwTag cwCraft cwSeasonCraft cwProperty avatarProperty extraEffect cwConst cwPlot cwEquipRecRole cwRecEquip cwRole'),abilities:T('cwEquip cwItem'),recipes:T('cwEquip cwConsumable cwItem cwCraft cwSeasonCraft')},
  'Currency Wars characters':{overview:[...T('cwRole cwRoleStar cwRoleDisplay cwRoleTag cwFrontSP cwRecEquip cwPlotRecom cwPlot cwTrait beConfig beData beSkill mazeBuff mazeDefault avatar avatarSkill cwProperty avatarProperty extraEffect cwCraft cwSeasonCraft'),'cwskills'],
    offfield:T('cwRole cwBackRank cwBackExRank cwBackCone cwRankSkill cwRoleStar cwProperty avatarProperty extraEffect beSkill cwItem'),
    abilities:[...T('cwRoleStar beConfig beData beSkill cwConst avatar avatarSkill'),'cwskills'],text:[...T('cwRoleStar beConfig beData beSkill extraEffect avatar avatarSkill cwProperty avatarProperty cwItem'),'cwskills']},
  'Currency Wars servants':{overview:[...T('servant cwServantStar cwServantSkill cwBackServant cwRoleStar beConfig beData beSkill avatar avatarSkill servantSkill'),'cwskills'],
    abilities:[...T('servant cwServantStar cwServantSkill cwBackServant cwRoleStar cwConst beConfig beData beSkill avatar avatarSkill servantSkill'),'cwskills'],text:T('servant cwServantStar cwServantSkill cwBackServant cwRoleStar beConfig beData beSkill servantSkill servantSkillLink skillLink pathAvatar extraEffect cwProperty avatarProperty cwItem')},
  'Currency Wars Plot Armor':{overview:T('cwPlot cwPlotTag cwPlotRemark cwPlotRecom cwRole cwTrait cwItem activityAvatar'),abilities:T('cwPlot cwPlotBuff')},
  'Currency Wars Bonds':{overview:T('cwTrait cwTraitShow cwTraitLayer cwTraitBuff cwTraitBuffPlus cwTraitRemark cwSubTrait cwRole cwPlot cwProperty avatarProperty cwItem beConfig beData'),abilities:T('cwTrait cwSubTrait')},
  'Currency Wars Investment Strategies':{overview:T('cwAugment cwAugmentRemark cwTrait cwItem cwProperty avatarProperty'),abilities:T('cwAugment')},
  'Currency Wars Investment Environments':{overview:T('cwPortal cwPortalRemark cwSupplies cwNpc cwItem cwEquip cwConsumable cwRole cwTrait cwProperty avatarProperty')},
  'Currency Wars Voyage Companions':{overview:T('cwPal cwPalEff cwPalBook cwTeaEvent cwTeaOption cwTreasury cwTrial cwNpc cwItem cwProperty avatarProperty'),abilities:T('cwPal')},
  'Currency Wars Opponents':{overview:T('cwCamp cwCampSeason cwMonster monster')},
  'Currency Wars Affixes':{overview:T('cwAffix cwAffixOld cwAffixBuff cwItem cwProperty avatarProperty'),abilities:T('cwAffix cwAffixBuff')},
  'Currency Wars Items':{overview:T('cwForge cwResource cwCoin cwItem cwRole')},
  'Currency Wars NPCs':{overview:T('cwNpc cwNpcQuest cwAugment cwPortal cwPal cwPalEff cwItem cwProperty avatarProperty')},
  'Currency Wars Advantages':{overview:T('cwTalent cwSeasonTalent cwSeasonTalentOld cwTalentItem'),abilities:T('cwTalent cwSeasonTalent cwSeasonTalentOld')},
  'Currency Wars Store Items':{overview:T('cwGoods cwTrailGoods cwJadeGoods cwTrait cwItem cwCategory cwProperty avatarProperty cwRole'),abilities:T('cwGoods cwTrailGoods')},
};
/* the landing pages of Currency Wars' other indexes (ui/cwmore.js), and the pages of ui/cwseason.js */
const CW_VIEW={servant:T('servant'),equipment:T('cwEquip cwConsumable cwItem cwTag cwCraft cwSeasonCraft cwProperty avatarProperty'),bond:T('cwTrait cwTraitShow cwRole'),strategy:T('cwAugment cwItem cwProperty avatarProperty'),environment:T('cwPortal cwSupplies cwNpc cwItem cwEquip cwConsumable cwRole'),
  companion:T('cwPal'),opponent:T('cwCamp cwCampSeason cwMonster monster'),affix:T('cwAffix cwAffixOld cwAffixBuff cwItem cwProperty avatarProperty'),item:T('cwForge cwResource cwCoin'),goods:T('cwGoods cwTrailGoods cwJadeGoods cwItem cwCategory cwProperty avatarProperty'),npc:T('cwNpc'),advantage:T('cwTalent cwSeasonTalent cwSeasonTalentOld cwTalentItem cwConst'),...Object.fromEntries(PAGES.map(p=>[p,['cwpage:'+PAGE[p].data,...(p==='profit'?T('cwTorch'):[])]]))};
/* the special tables of characters, Bonds and a Voyage Companion (ui/cwtables.js), by cw.table */
const TABLE_READS={torchflame:'cwTorch cwTraitConst cwTraitRemark',modifications:'cwClara cwClaraLink cwTraitBuffS2',market:'cwJadeGoods cwCategory',components:'cwWolfChoice cwEquip',hacking:'cwEnhance',cards:'cwEnhance',miracles:'cwGoods cwModify cwAhaMax cwAhaEquip',poems:'cwGoods cwModify',
  chimeras:'cwChimera cwChimeraPool',evolutions:'cwTraitBonus cwEvolution',trials:'cwTrial cwGives',rewards:'cwGives cwSubTrait',assignments:'cwTrial cwGives cwPal cwPalEff'};
const STAGE=[...T('invasion invasionParam invasionBuff stageBuff monster monsterTemplate hardLevel eliteGroup infElite monsterSkill'),'stages','scans'];
const BY_SECTION={...Object.fromEntries(FARM.map(({key})=>[key,['farm:'+key]])),aa:T('peakGroup peakLevel peakBoss infGroup infWave infMonsters oldRotation'),pf:T('infGroup infWave infMonsters')};
const CHALLENGE=T('chGroup chMaze schedule scheduleGlobal chGroupExtra chMazeExtra chTierce oldRotation');
function prefetchFor(){
  const keys=['defs','names','enums'];
  /* the table of the items needs nothing else; a search in everything also finds items */
  if(S.mode==='search'){const show=(S.searchFilter||{}).show||'all';if(show==='items')keys.push(...(hasItems()?['items','itemtexts']:[]));else keys.push('search','skills',...(['all','characters'].includes(show)?['profiles']:[]),...(show==='battle-events'?T('beConfig'):[]),...(S.query&&['all','status-effects'].includes(show)?['statuses']:[]),...(show==='all'&&S.query&&hasItems()?['items']:[]))}
  else if(S.mode==='stages')keys.push(...STAGE,...(BY_SECTION[S.stageNav.section]||[]),...(ENDGAME.some(m=>m.type&&m.key===S.stageNav.section)?CHALLENGE:[]));
  /* with a search text, also what descriptions and related characters are searched in */
  else if(S.mode==='cwsearch')keys.push('search',...T('cwPlotTag cwTag'),...(S.query?T('cwEquip cwConsumable cwItem cwPlot cwPlotRecom cwRole cwTrait cwRoleDisplay activityAvatar cwAugment cwPortal cwPal cwCamp cwAffix cwForge cwResource cwCoin cwSubTrait cwGoods cwTrailGoods cwJadeGoods cwNpc cwTalent cwSeasonTalent cwSeasonTalentOld'):[]));
  /* what an entry's page shows is in a file whose number its index has */
  else if(S.mode==='uni'&&hasUniverse())keys.push('universe',...(S.sel&&S.sel.un?[pageKey(S.sel)]:[]),...T('extraEffect'));
  else if(S.mode==='unisearch'&&hasUniverse())keys.push('universe',...(S.query?['uniwords']:[]));
  else if(S.mode==='cw'&&S.sel&&S.sel.cw&&S.tab==='table'&&S.sel.cw.table)keys.push(...T('cwRole cwTrait cwItem cwProperty avatarProperty '+TABLE_READS[S.sel.cw.table]));
  /* Off-Field it is a battle event */
  else if(S.mode==='cw'&&S.sel&&S.sel.cw&&hasAutoTabs(S.sel)&&isAutoTab(S.tab)){
    const e=S.sel,back=roleVersion(e)==='Back',be=back&&S.ents.find(x=>x.group==='Battle Events'&&x.id===e.autoBack);
    keys.push('autoplay',...(back?be?[autoKey(be)]:[]:typeof e.auto==='number'?[autoKey(e)]:[]),...(back?T('beConfig beData beSkill'):[...T('cwRoleStar avatar avatarSkill cwServantStar cwServantSkill servant servantSkill'),'cwskills']));
  }
  else if(S.mode==='cw'&&S.sel&&S.sel.cw)keys.push(...BY_GROUP[S.sel.group][S.tab]||BY_GROUP[S.sel.group].overview);
  else if(S.mode==='cw'&&S.cwView==='plot')keys.push(...T('cwPlotTag cwPlotBuff'));
  else if(S.mode==='cw'&&S.cwView==='chars')keys.push(...T('cwRole cwTrait cwRoleDisplay cwRoleTag'));
  else if(S.mode==='cw'&&CW_VIEW[S.cwView])keys.push(...CW_VIEW[S.cwView]);
  else if(S.mode==='viewer'&&S.sel){
    const e=S.sel;keys.push(...(e.group==='Items'?['item:'+e.piece,...(hasBook(e)?[bookKey(e)]:[])]:S.tab==='lore'&&hasLore(e)?[loreKey(e)]:hasAi(e)&&isAiTab(S.tab)?[aiKey(e),...T('monster monsterTemplate monsterSkill')]:hasAuto(e)&&isAutoTab(S.tab)?[autoKey(e),'autoplay',...T({Characters:'avatar avatarSkill skillTree',Servants:'servant servantSkill avatar','Battle Events':'beConfig beData beSkill'}[e.group])]:BY_GROUP[e.group][e.group==='Mechanics'?e.id:S.tab]||[]));
    for(const c of [e.config,/^(abilities|text)$/.test(S.tab)?e.overworld:null])if(c&&S.configNo.has(c))keys.push('config:'+S.configNo.get(c));
    if(e.group==='Monsters'&&(S.stageCtx||S.wantStage))keys.push(...T('oldRotation'));
  }
  prefetch(keys);
}
export {prefetchFor};
