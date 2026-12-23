/* Currency Wars' pages that are not lists of entries: Standard Gambit, Overclock Gambit, Ascension Levels, Startup Guide and
   Season Guide (user, 2026-12-22: "add Ascension level rewards (per level and also in the end the total for that season. also
   add standard gambit and overclock gambit, along with nodes and their rewards. add startup guide and season guide"), and
   Expected Profit (2026-12-12). What they show is made by the build (seasonData), as it comes from tables too large to send
   (QuestData, FinishWay, RewardData, ItemConfig) or of no use alone, and written as one file per name in PAGE[…].data,
   cwpage/<name>; the browser reads that. Pages: ui/cwseason.js. Without its tables a page's data is null, and the page says so.
   Tables, by exact file name (classify.js CW_TABLES):
   Quests: QuestData (quest), FinishWay (finishWay), RewardData (reward) and the item tables (item, core/items.js).
   Ascension Levels: GridFightSeasonModule (cwSeasonModule: OfferingID) -> OfferingTypeConfig (offeringType: the item and the
     highest level) -> OfferingLevelConfig (offeringLevel) -> RewardData.
   Guides: GridFightGuideQuest (cwGuide), GridFightSeasonGuideQuest (cwSeasonGuide).
   Gambits: see gambitData. */
import {S} from './state.js';
import {rows} from './text.js';
import {val} from './decode.js';
import {bonusItems} from './cwmore.js';
import {itemsByID} from './items.js';

/* the pages, in the order of the sidebar: address, title, the data file, what the page holds */
const PAGE={
  standard:{path:'standard-gambit',title:'Standard Gambit',data:'gambit',hint:'Its nodes and their rewards, its ranks and theirs'},
  overclock:{path:'overclock-gambit',title:'Overclock Gambit',data:'gambit',hint:'Its nodes and their rewards, by rank'},
  levels:{path:'ascension-levels',title:'Ascension Levels',data:'levels',hint:'What each Ascension Level gives, and a season’s total'},
  startup:{path:'startup-guide',title:'Startup Guide',data:'guides',hint:'Its quests by chapter: what completes each, and its reward'},
  guide:{path:'season-guide',title:'Season Guide',data:'guides',hint:'The season’s own quests: what completes each, and its reward'},
  profit:{path:'expected-profit',title:'Expected Profit',data:'profit',hint:'The season’s quests: what completes each, and its reward'},
};
const PAGES=Object.keys(PAGE),SEASON_DATA=[...new Set(PAGES.map(p=>PAGE[p].data))];

const mapOf=(kind,key)=>new Map(rows(kind).map(r=>[r[key],r]));
/* a value of GridFightConstCommon or ConstValueCommon */
const constOf=v=>!v?undefined:v.ArrayValue?v.ArrayValue.map(constOf):v.IntValue??v.DoubleValue??v.StringValue;
const constant=(name,kind='cwConst')=>constOf((rows(kind).find(r=>r.ConstValueName===name)||{}).Value);

/* ----- quests and rewards ----- */
/* a quest: QuestData (QuestTitle, whose #1, #2, #3 and #4 are FinishWay ParamInt1, ParamInt2, ParamInt3 and Progress;
   UnlockType / UnlockParamList; RewardID; FinishWayID), its FinishWay (the completion condition: FinishType and parameters)
   and its RewardData (Hcoin: Stellar Jade, ItemConfig 1; ItemID_n / Count_n; IsSpecial) */
const FINISH_FIELDS=['FinishType','ParamType','ParamInt1','ParamInt2','ParamInt3','ParamStr1','ParamIntList','ParamItemList','Progress','IsBackTrack'];
/* where the game's data shows how a quest counts (user, 2026-12-12: link it, without explaining the numbers). The checks
   are in the game's code (no FinishType is named anywhere but in FinishWay), but two kinds lead further:
   BattleChallenge (Season 1's Punchline and Gem Energy): BattleAchievement names the ability that sets the achievement;
   …SavedValue (Evanescia's DMG Amplification, Phainon's Torchflame): a value of the run by name (ParamStr1, the enum
   GridFightCustomType), raised by ModifyGridFightCustomProperty tasks. Names of definitions; ownerOf: whose they are */
function finishSources(f,writers,ownerOf){
  let names=[];
  if(f.FinishType==='BattleChallenge')names=(f.ParamIntList||[]).map(id=>(rows('battleAchievement').find(r=>r.BattleAchievementID===id)||{}).AbilityName);
  else if(/SavedValue$/.test(f.FinishType||'')&&f.ParamStr1){const n=[...(S.enums.get('GridFightCustomType')||new Map())].find(([,k])=>k===f.ParamStr1);if(n)names=[...writers().get(n[0])||[]]}
  const l=names.filter(n=>n&&S.defs.has(n)).map(name=>({name,...(ownerOf?ownerOf(name):{})}));
  return l.length?l:undefined;
}
/* run value (GridFightCustomType number) -> the definitions with a task that changes it */
function valueWriters(){
  const out=new Map();
  const visit=(o,add)=>{if(Array.isArray(o)){o.forEach(x=>visit(x,add));return}if(!o||typeof o!=='object')return;if(/\.ModifyGridFightCustomProperty$/.test(o.$type||'')&&o.CustomType)add(o.CustomType.Value??0);
    /* an ability's modifiers are definitions of their own */
    for(const k in o)if(k!=='Modifiers')visit(o[k],add)};
  for(const d of S.index.all)visit(d.body,n=>{if(!out.has(n))out.set(n,new Set());out.get(n).add(d.name)});
  return out;
}
function questReader(ownerOf){
  const quests=mapOf('quest','QuestID'),finish=mapOf('finishWay','ID'),rewards=mapOf('reward','RewardID'),items=itemsByID();
  const pick=(r,fields)=>{if(!r)return undefined;const o={};for(const f of fields)if(r[f]!==undefined&&r[f]!==''&&!(Array.isArray(r[f])&&!r[f].length))o[f]=r[f];return o};
  const item=(id,count,r,i)=>({id,count,name:(items.get(id)||{}).ItemName,icon:(items.get(id)||{}).ItemIconPath,level:r&&r['Level_'+i]||undefined,rank:r&&r['Rank_'+i]||undefined});
  const reward=id=>{const r=rewards.get(id);if(!r)return {id,missing:true};const out=[];if(r.Hcoin)out.push(item(1,r.Hcoin));for(let i=1;i<=6;i++)if(r['ItemID_'+i])out.push(item(r['ItemID_'+i],r['Count_'+i],r,i));return {id,items:out,special:r.IsSpecial||undefined}};
  let found=null;const writers=()=>found||(found=valueWriters());
  const quest=id=>{const q=quests.get(id);if(!q)return {id,missing:true};const f=pick(finish.get(q.FinishWayID),FINISH_FIELDS),by=f&&finishSources(f,writers,ownerOf);
    return {id,title:q.QuestTitle,type:q.QuestType,unlock:q.UnlockType?{type:q.UnlockType,params:q.UnlockParamList||[]}:undefined,finishId:q.FinishWayID,finish:f,by,reward:q.RewardID?reward(q.RewardID):undefined}};
  return {quest,reward,item};
}
/* the quests that must be completed before these, but are not among them: {ID: quest} */
function unlockersOf(quests,quest){
  const out={},own=new Set(quests.map(q=>q.id));
  for(const q of quests)if(q.unlock&&q.unlock.type==='FinishQuest')for(const id of q.unlock.params)if(!own.has(id)&&!out[id])out[id]=quest(id);
  return out;
}
/* several rewards together: every item once, with its sum, in the order they first come up */
function sumRewards(list){
  const out=new Map();
  for(const r of list)for(const x of r&&r.items||[]){const k=[x.id,x.level,x.rank].join();if(out.has(k))out.get(k).count+=x.count;else out.set(k,{...x})}
  return {items:[...out.values()]};
}

/* ----- Expected Profit (the season's quests) -----
   GridFightSeasonModule: per season (and sub-season) an ActivityQuestConfigID -> ActivityQuestRewardConfig
   (QuestTabGroupList) -> ActivityQuestRewardTab ("Expected Profit": QuestTabList) -> ActivityQuestRewardData (a tab:
   QuestTabName, QuestList) -> QuestData */
function profitData(ownerOf){
  const mods=rows('cwSeasonModule');if(!mods.length||!rows('quest').length)return null;
  const cfg=mapOf('questRewardConfig','ActivityRewardID'),groups=mapOf('questTabGroup','QuestTabGroupID'),tabs=mapOf('questTab','QuestTabID'),{quest}=questReader(ownerOf);
  const seasons=[],unlockers={};
  for(const season of [...new Set(mods.map(m=>m.SeasonID))].sort((a,b)=>a-b)){
    const ids=[...new Set(mods.filter(m=>m.SeasonID===season).map(m=>m.ActivityQuestConfigID).filter(Boolean))];
    for(const cid of ids){
      const c=cfg.get(cid);if(!c)continue;
      for(const gid of c.QuestTabGroupList||[]){
        const g=groups.get(gid);if(!g)continue;
        const list=(g.QuestTabList||[]).map(tid=>{const t=tabs.get(tid);if(!t)return {id:tid,missing:true,quests:[]};
          const qs=(t.QuestList||[]).map(quest);
          for(const q of qs)if(q.unlock&&q.unlock.type==='FinishQuest')for(const u of q.unlock.params)if(!unlockers[u])unlockers[u]=quest(u);
          return {id:tid,name:t.QuestTabName,quests:qs}});
        seasons.push({season,config:cid,module:c.ActivityModule,group:gid,name:g.QuestTabGroupName,tabs:list});
      }
    }
  }
  return {seasons,unlockers};
}

/* ----- Ascension Levels ----- the levels that Ascension Points (item 281033, in Season 2 281042) raise, a season's own.
   Season 1's highest level grew with the versions: 80 (3.7), 110 (4.0), 140 (4.2), 170 (4.4) */
function levelsData(){
  const types=mapOf('offeringType','ID'),{reward,item}=questReader(),seasons=[];
  for(const m of rows('cwSeasonModule')){
    const t=types.get(m.OfferingID);if(!t||seasons.some(s=>s.season===m.SeasonID&&s.offering===t.ID))continue;
    const levels=rows('offeringLevel').filter(r=>r.TypeID===t.ID&&r.Level<=t.MaxLevel).sort((a,b)=>a.Level-b.Level).map(r=>({level:r.Level,cost:r.ItemCost||0,reward:reward(r.RewardID)}));
    if(levels.length)seasons.push({season:m.SeasonID,offering:t.ID,max:t.MaxLevel,item:item(t.ItemID),levels});
  }
  return seasons.length?{seasons}:null;
}

/* ----- Startup Guide and Season Guide ----- chapters of quests; ChapterAimQuest is the chapter's own quest ("Complete 5
   missions in this chapter"), with the chapter's reward. The Startup Guide has no season and is as old as the mode (3.7) */
function guidesData(ownerOf){
  if(!rows('cwGuide').length&&!rows('cwSeasonGuide').length||!rows('quest').length)return null;
  const {quest}=questReader(ownerOf),chapters=list=>list.slice().sort((a,b)=>(a.SeasonID||0)-(b.SeasonID||0)||a.ChapterID-b.ChapterID)
    .map(r=>({id:r.ChapterID,season:r.SeasonID,aim:r.ChapterAimQuest?quest(r.ChapterAimQuest):undefined,quests:(r.QuestList||[]).map(quest)}));
  const startup=chapters(rows('cwGuide')),season=chapters(rows('cwSeasonGuide'));
  return {startup,season,unlockers:unlockersOf([...startup,...season].flatMap(c=>[...c.quests,...(c.aim?[c.aim]:[])]),quest)};
}

/* ----- Standard Gambit and Overclock Gambit -----
   Nodes: GridFightStageRoute (cwRoute: a route's nodes, chapter = plane) -> GridFightNodeTemplate (cwNode: NodeType, IsAugment,
   BasicGoldRewardNum, PenaltyBonusRuleID). With that rule's number: GridFightPenaltyRule (cwPenalty: the countdown, what not
   winning costs) and GridFightCombinationBonus (cwComboBonus: what a Reward Node drops). What the types are:
   GridFightNodeTypeShow (cwNodeType), GridFightNodePlugInShow (cwNodePlugIn).
   Ranks: GridFightDivisionLevelShow (cwRankName: name, icon, the quests of its rewards), GridFightDivisionInfo (cwRankInfo: a
   rank's levels) and GridFightDivisionStage (cwRankStage: their difficulty, Affixes, Ascension Points in percent, what is new).
   Points: GridFightSeasonExpScore (cwExpScore), by node and score rule; what the points of a period give: CycleScoreReward
   (cycleReward: since 4.2, one table for Currency Wars, Divergent Universe and Simulated Universe), before that
   GridFightScoreReward (cwScoreReward).

   No table says which route a rank takes. ROUTE is inferred: a rank's score rule (ScoreRule 1 in a Standard Gambit, OCScoreRule 2
   in an Overclock Gambit) × 1000 + 100 for every rank above the first. The two beginner stages' score rules, 801 and 802, are
   their routes' IDs too, and the routes change where the ranks' texts say so: Encounter Nodes from the 3rd rank on, more squad HP
   lost below the minimum progress from the 4th on, no reward below it from the 5th on, the other wrench and one ore more from
   the 7th on */
const ROUTE=(rule,level)=>rule*1000+100*(level-1);
/* an Encounter Node's difficulties (GridFightBinaryNodeRule, cwBranchRule: ParamList × 100 + 1 to 4) have rules of their own, one
   each: 91000 + 100 × plane + a set + 1 to 4. No table ties them to the node either; the sets differ as the ranks' texts say, so
   the set is told by the tens digit of the node's ParamList (103 at the 3rd rank, 123 at the 4th, 113 from the 5th on, 333 in
   route 1801). Another digit gets no set, and the page says less */
const ENCOUNTER_SET={0:0,2:4,1:10,3:10};
function gambitData(){
  const templates=mapOf('cwNode','NodeTemplateID'),routeRows=new Map();
  for(const r of rows('cwRoute')){if(!routeRows.has(r.ID))routeRows.set(r.ID,[]);routeRows.get(r.ID).push(r)}
  if(!routeRows.size||!templates.size||!rows('cwRankStage').length)return null;
  const {reward,quest}=questReader(),basic=mapOf('cwBonus','BonusID'),combo=mapOf('cwComboBonus','BonusID'),orbs=mapOf('cwOrb','OrbID'),penalty=mapOf('cwPenalty','ID'),bonus=mapOf('cwBonusRule','ID');
  const num=x=>x===undefined?undefined:Number(val(x)),questReward=id=>{const q=id?quest(id):null;return q&&q.reward};
  /* a list of rewards that is in the data (many are only a number) */
  const known=id=>{const l=bonusItems([id]);return l&&l.some(x=>x.t!=='unknown')?l:undefined};
  /* an ore: its color, the list of what is in it, and what the bonus table rates it at (Value) */
  const ores={},ore=(o,b)=>{if(!ores[o.OrbID])ores[o.OrbID]={type:o.Type,list:o.BonusID,worth:b.Value,items:known(o.BonusID)};return o.OrbID};
  /* BonusNumberList: 10000 is one; 11000 is read as one and a 10% chance of another */
  const drops=id=>{const c=combo.get(id);return c&&(c.CombinationBonusList||[]).map((b,i)=>{
    const n=((c.BonusNumberList||[])[i]??10000)/10000,x=basic.get(b),o=x&&x.BonusType==='Orb'?orbs.get((x.BonusTypeParamList||[])[0]):undefined;
    return o?{ore:ore(o,x),n}:{list:b,n,items:known(b)}})};
  /* what the bonus table rates things at (Value): some simple ones to compare with, and how far an ore's own rating is from that of what is
     in it, where that is known (user looks for the content of the others) */
  const sample=(type,params)=>{const b=rows('cwBonus').find(b=>(b.BonusType||'')===type&&JSON.stringify(b.BonusTypeParamList||[])===JSON.stringify(params)),items=b&&b.Value?known(b.BonusID):undefined;return items&&{worth:b.Value,items}};
  const worthOf=id=>{const b=basic.get(id),c=combo.get(id);if(b)return b.BonusType==='Orb'?undefined:b.Value;
    return c&&(c.CombinationBonusList||[]).reduce((n,x,i)=>{const v=worthOf(x);return n===undefined||v===undefined?undefined:n+v*((c.BonusNumberList||[])[i]??10000)/10000},0)};
  const ratios=rows('cwBonus').filter(b=>b.BonusType==='Orb'&&b.Value).map(b=>b.Value/worthOf((orbs.get((b.BonusTypeParamList||[])[0])||{}).BonusID)).filter(n=>n>0&&n<Infinity);
  const lost=id=>{const p=penalty.get(id);return p?{turns:num(p.TotalTurn),pass:p.ThresholdPassBasicPlayerHPPenalty||0,part:p.ProgressPenaltyCoefficient||0,least:p.ThresholdPosition,fail:p.ThresholdFailPlayerHPPenalty}:{}};
  const encounter=(plane,param)=>{
    const levels=rows('cwBranchRule').filter(r=>Math.floor(r.ID/100)===param).map(r=>r.ID%100).sort((a,b)=>a-b),set=ENCOUNTER_SET[Math.floor(param/10)%10];
    const ids=set===undefined?[]:levels.map(q=>91000+100*plane+set+q).filter(id=>penalty.has(id));if(!ids.length)return levels.length?{levels}:undefined;
    const rule=bonus.get(ids[0])||{};return {levels,rules:ids,lists:ids.map(id=>((bonus.get(id)||{}).ProgressBonusList||[])[0]),need:rule.ProgressRatio||undefined};
  };
  const nodesOf=id=>routeRows.get(id).slice().sort((a,b)=>a.ChapterID-b.ChapterID||a.SectionID-b.SectionID).map(r=>{
    const t=templates.get(r.NodeTemplateID)||{},param=(t.ParamList||[])[0],e=t.NodeType==='EliteBranch'?encounter(r.ChapterID,param):undefined;
    return {c:r.ChapterID,s:r.SectionID,type:t.NodeType,param,strategy:t.IsAugment?true:undefined,gold:t.BasicGoldRewardNum,rule:t.PenaltyBonusRuleID,...lost(e&&e.rules?e.rules[0]:t.PenaltyBonusRuleID),drops:drops(t.PenaltyBonusRuleID),encounter:e}});
  /* each different list of nodes once, with the IDs of its routes */
  const routes=[],add=id=>{if(!routeRows.has(id)||routes.some(x=>x.ids.includes(id)))return;const nodes=nodesOf(id),k=JSON.stringify(nodes),same=routes.find(x=>JSON.stringify(x.nodes)===k);if(same)same.ids.push(id);else routes.push({ids:[id],nodes})};

  const stage=mapOf('cwRankStage','DivisionID'),ranks=[],adds=rows('cwBranchAdd'),strategies=rows('cwAugmentAdd');
  /* the qualities of Investment Strategies from the lowest; one that a later version adds comes last */
  const QUALITIES=['Silver','Gold','Prismatic'],quality=x=>(QUALITIES.indexOf(x.Quality)+4)%4;
  for(const name of rows('cwRankName')){
    const levels=rows('cwRankInfo').filter(r=>r.SeasonID===name.SeasonID&&r.DivisionLevel===name.DivisionLevel).sort((a,b)=>a.ID-b.ID).map(r=>[r,stage.get(r.ID)||{}]);if(!name.DivisionLevel||!levels.length)continue;
    const first=levels[0][1],keys=f=>[...new Set(levels.flatMap(([,s])=>s[f]||[]))],route={standard:ROUTE(first.ScoreRule,name.DivisionLevel),overclock:ROUTE(first.OCScoreRule,name.DivisionLevel)};
    add(route.standard);add(route.overclock);
    ranks.push({season:name.SeasonID,level:name.DivisionLevel,name:name.DivisionName,abbr:name.DivisionAbbr,icon:name.DivisionIcon,route,rule:{standard:first.ScoreRule,overclock:first.OCScoreRule},
      levels:levels.map(([r,s])=>({difficulty:s.EnemyDifficultyLevel,points:s.ExpModify,weekly:s.WeeklyScoreModify,promotion:r.IsPromotion||undefined})),affixes:(first.AffixChooseNumList||[]).reduce((n,x)=>n+num(x),0),
      news:keys('UniqueEnvironmentDescList'),notes:keys('EnvironmentDescList'),encounter:adds.filter(x=>x.ID===first.BinaryNodeDiffAddRule).sort((a,b)=>a.Quality-b.Quality).map(x=>x.EnemyDifficultyAddValue||0),
      strategies:Object.fromEntries(strategies.filter(x=>x.DivisionLevel===name.DivisionLevel&&x.EnemyDiffLvAdd).sort((a,b)=>quality(a)-quality(b)).map(x=>[x.Quality,x.EnemyDiffLvAdd])),
      reward:questReward(name.DivisionRewardQuest),special:questReward(name.DivisionSPRewardQuest)});
  }
  ranks.sort((a,b)=>a.season-b.season||a.level-b.level);
  /* routes of the two modes that no rank takes by ROUTE: 1801 and 2801, next to the last rank's */
  const taken=new Set(ranks.flatMap(r=>[r.route.standard,r.route.overclock])),rules=new Set(ranks.flatMap(r=>[r.rule.standard,r.rule.overclock]));
  const more=[...routeRows.keys()].filter(id=>rules.has(Math.floor(id/1000))&&!taken.has(id)).sort((a,b)=>a-b);more.forEach(add);
  /* the beginner stages (GridFightTutorialStage), whose score rule is their route, and the first run of all */
  const beginner=rows('cwTutorial').map(r=>({id:r.DivisionID,name:r.TutorialStageName,route:(stage.get(r.DivisionID)||{}).ScoreRule,reward:questReward(r.RewardQuest)})),firstRun=constant('GridFight_FirstPlay_StageRouteID');
  beginner.forEach(b=>add(b.route));if(firstRun)add(firstRun);
  const points={};for(const r of rows('cwExpScore')){if(!points[r.ScoreRuleID])points[r.ScoreRuleID]={};points[r.ScoreRuleID][r.ChapterID+'-'+r.SectionID]??=[r.WeeklyScore||0,r.Exp||0]}
  const scores=kind=>rows(kind).slice().sort((a,b)=>a.Score-b.Score).map(r=>({score:r.Score,reward:reward(r.Reward)}));
  const up=constant('GridFight_SettleRankDivisionUpConfig')||[],from=constant('GridFight_SettleRankHpConfig')||[],three=x=>[x,x,x];
  return {ranks,routes,more,beginner,firstRun,points,ores,rated:{samples:[sample('',[]),sample('Refresh',[]),sample('RandomAvatar',[3,1]),sample('RandomEquipByCategory',[1]),sample('RandomEquipByCategory',[2])].filter(Boolean),ores:ratios.length?[Math.min(...ratios),Math.max(...ratios),ratios.length]:undefined},
    types:rows('cwNodeType').map(r=>({type:r.NodeType,name:r.NodeDetailName||r.NodeName,desc:r.NodeDesc,icon:r.NodePic||undefined})),
    plugIns:rows('cwNodePlugIn').map(r=>({type:r.NodePlugInType,name:r.DetailName||r.Name,desc:r.Desc,icon:r.IconPath||undefined})),
    oreIcons:Object.fromEntries(rows('cwOrbShow').map(r=>[r.OrbType,r.IconPath])),
    heal:rows('cwTeaHeal').map(r=>r.HealNum),
    /* the rating by the squad HP left after a win, and how many levels it raises the rank by */
    ratings:rows('cwRating').map(r=>({name:r.RankName,from:r.Rank_LeftInterval||0,to:r.Rank_RightInterval,up:from.reduce((n,hp,i)=>(r.Rank_LeftInterval||0)>=hp?up[i]:n,0)})),
    streak:rows('cwStreak').map(r=>[r.VictoryCount||0,r.GoldBonus||0]),
    interest:{per:constant('GridFight_DepositPerInterest'),standard:constant('GridFight_GainInterestMax'),overclock:constant('GridFight_OCGainInterestMax')},
    exp:{standard:{node:three(constant('GridFight_GainExpWhenWaveEnd')),boss:three(constant('GridFight_GainExpWhenBossWaveEnd'))},overclock:{node:constant('GridFight_OCGainExpWhenWaveEndList')||[],boss:constant('GridFight_OCGainExpWhenBossWaveEndList')||[]}},
    /* whether the points table's lower values for an Overclock Gambit are cut to this percentage as well is not known */
    hp:constant('GridFight_InitGlobalPlayerHP'),extra:constant('GridFight_ExtraSeasonExp_Limit'),overclockExp:constant('GridFight_OCSeasonExpRatio'),
    cycle:{days:constant('CycleScore_Refresh','constValue'),scores:scores('cycleReward')},
    before:{days:constant('GridFight_WeeklyScore_Refresh'),until:constant('GridFight_WeeklyScore_PreEndDate'),scores:scores('cwScoreReward')}};
}

const seasonData=(name,ownerOf)=>({profit:profitData,levels:levelsData,guides:guidesData,gambit:gambitData})[name](ownerOf);

export {PAGE, PAGES, SEASON_DATA, seasonData, sumRewards, questReader};
