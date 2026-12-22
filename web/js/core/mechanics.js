/* Mechanics: the tables of the game's rules, each a page of its own in the Viewer (user, 2026-12-15). The pages: ui/mechanics.js */
import {rows} from './text.js';
/* id (in the address), name, the table it needs, and other words the search finds it by */
const PAGES=[
  ['voracity-corrosion','Voracity Corrosion','invasionParam','Gluttony, Corruption Level, Dirty HP, Aha'],
  ['break-level-multiplier','Break Level Multiplier','breakDamage','Weakness Break DMG, Super Break, base damage'],
  ['elation-level-multiplier','Elation Level Multiplier','elationDamage','Elation DMG, base damage'],
  ['trailblaze-level','Trailblaze Level EXP','playerLevel','Player Level EXP, Trailblaze EXP, level rewards, PlayerLevelConfig']];
/* only the pages whose table is in the data folder */
const mechanicEntities=()=>PAGES.filter(([,,kind])=>rows(kind).length).map(([id,label,,search])=>({group:'Mechanics',id,label,search,row:{}}));
export {mechanicEntities};
