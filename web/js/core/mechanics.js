/* Mechanics: the tables of the game's rules, each a page of its own in the Viewer (user, 2026-12-15). The pages: ui/mechanics.js */
import {S} from './state.js';
import {rows} from './text.js';
import {gameName} from './entities.js';
/* id (in the address), name, the table it needs (or a test for what else it needs), and other words the search finds it by (or a function that gives them) */
const PAGES=[
  ['battle-rules','Battle Rules',()=>!!S.constants,'Action Value, AV, SPD, DEF formula, RES cap, max RES, vulnerability, damage caps, CRIT, Skill Points, Punchline, Weakness Break, action delay, turns, immunity, immune, Crowd Control, CC, Endurance, BehaviorFlag, memosprite stats, ServantSyncPropertyList, constants, GameCoreConstValue'],
  ['voracity-corrosion','Voracity Corrosion','invasionParam','Gluttony, Corruption Level, Dirty HP, Aha'],
  ['break-level-multiplier','Break Level Multiplier','breakDamage','Weakness Break DMG, Super Break, base damage'],
  ['elation-level-multiplier','Elation Level Multiplier','elationDamage','Elation DMG, base damage'],
  ['trailblaze-level','Trailblaze Level EXP','playerLevel','Player Level EXP, Trailblaze EXP, level rewards, PlayerLevelConfig'],
  ['autoplay','Autoplay',()=>!!S.priorities&&S.stageTemplates.size>0,'Auto-battle, auto battle, AI, AI tags, DamageCarry, order of Ultimates, priority, Battle Events, spawn order, start of a fight, StageCommonTemplate, PriorityConfig'],
  ['names-for-the-code','Names for the Code',()=>!!S.constants,'MDF_ShieldValue, MDF_CurrentShield, ElationEchoPoint, Certified Banger, Repellency, _StanceLock, Level_SpecialWin, events, calls, custom events, TriggerModifierCustomEvent, OnCustomEvent, DoTs, constants, GameCoreConstValue'],
  ['scoring','Scoring',()=>rows('scoringGroup').length+rows('scoringRule').length>0,()=>'ScoringGroup, ScoringConfig, BattleScoringGroup, SetBattleScoringItem, points, score, Pure Fiction, Apocalyptic Shadow, Remaining Action Value, Excessive Conversion, HPScore, KillScore, RemainingScore, StageConst, '+
    [...new Set(rows('scoringGroup').map(r=>gameName(r.ScoreName)).filter(Boolean))].join(', ')+', '+rows('scoringRule').map(r=>r.AbilityName).filter(Boolean).join(', ')],
  /* every setting on it, by name */
  ['constants','Constants','constValue',()=>'ConstValueCommon, settings, limits, maximum, costs, cooldowns, Combat Power, '+[...new Set(rows('constValue').map(r=>r.ConstValueName))].join(', ')]];
/* only the pages whose table is in the data folder */
const mechanicEntities=()=>PAGES.filter(([,,kind])=>typeof kind==='function'?kind():rows(kind).length).map(([id,label,,search])=>({group:'Mechanics',id,label,search:typeof search==='function'?search():search,row:{}}));
export {mechanicEntities};
