/* Voracity Corrosion ("Gluttony" in the files; user, 2026-12-14). On the killing blow in its last phase the enemy gets a new max
   HP and is healed to full. From then on damage takes the same amount of HP again (ElationDamage 3 times as much at levels 3 and 4)
   and adds it as Dirty HP, which cannot be healed. A killing blow that leaves the Dirty HP below the threshold heals it to what is
   left of its max HP; otherwise it dies. Modifiers MCommon_Gluttony_LV1 to LV4 (GlobalModifier_Common_Gluttony).
   Who has it: StageInvasionConfig, per stage a level (InvasionID) and monsters, each with a list that is empty (all of them)
   or says which of them in turn, over and over (1 or 0): with [1, 0] the 1st, 3rd, 5th, … (confirmed in game by the user, 2026-12-14:
   the third Security Doggo and Comediologist of Pure Fiction 2028). Its field names are scrambled: the number is the MonsterID.
   The values: StageMonsterInvasionParam ParamList, also confirmed in game (King Pom-Pom in Memory of Chaos 1037 comes back with
   23,568,152 HP); the task that reads them has a scrambled name. MazeBuff's list for the same abilities has other numbers.
   Divine Skull of Indulgence has a version of its own, MCommon_Gluttony_Unique, in phase 2, with values from its PassiveSkill01. */
import {S} from './state.js';
import {rows} from './text.js';
import {val, evaluate, stableHash} from './decode.js';
import {ownCorrosion} from './scans.js';
import {paramMap} from './queries.js';
import {namedValues} from './entities.js';

const ROMAN={1:'I',2:'II',3:'III',4:'IV'},SIGN={1:'①',2:'②',3:'③',4:'④'};
/* ParamList in order, as the modifiers read it (MDF_Param1 to 5) */
const PARAM_MEANING=['Dirty HP threshold, as a part of the new max HP','New max HP of an enemy with one phase, as a part of its max HP','HP lost on top of other damage','HP lost on top of Elation DMG','New max HP of an enemy with several phases, as a part of its last phase’s max HP'];
/* the body that fights in the last phase, where that is another enemy: one that the stage's list also has and that this enemy's
   CustomValues name, but that is none of its summons (SummonIDList). So far Asat Pramad's "Decay": in phase 3 his own body loses the
   modifier and "Decay" fights (Monster_W5_AsatPramad_00_PassiveSkill_Phase02toPhase03) */
const bodyOf=(row,ids)=>namedValues(row.CustomValues).map(([,v])=>v).find(v=>ids.includes(v)&&v!==row.MonsterID&&!(row.SummonIDList||[]).includes(v));
function stageEntry(stageId,monsterId){
  const r=rows('invasion').find(x=>x.StageID===stageId);if(!r)return null;
  const list=(r.MonsterInvasionList||[]).map(x=>Object.values(x)),m=list.find(v=>v.includes(monsterId));
  return m?{level:r.InvasionID,turns:m.find(Array.isArray)||[],ids:list.map(v=>v.find(x=>typeof x==='number'))}:null;
}
const phaseCount=en=>{const c=en.config&&S.configs.get(en.config);return c?Math.max(c.d.MaxMonsterPhase||0,(c.d.PhaseList||[]).length,1):1};
/* what an enemy (its entry and variant row) has in a stage, or Divine Skull's own anywhere; null for none. phase: the one it
   comes in; ratio: the new max HP as a part of that phase's */
function corrosionOf(en,row,ctx){
  if(!en||en.group!=='Monsters'||!row)return null;
  const own=ownCorrosion(en)[0];
  if(own){
    const pm=paramMap(Object.assign({},en,{row}),null),params=[1,2,3,4,5].map(n=>own.values['MDF_Param'+n]?evaluate(own.values['MDF_Param'+n],pm):undefined);
    return params.some(x=>x===undefined)?null:{own:true,modifier:own.modifier,params,phase:2,ratio:params[4],source:'PassiveSkill01 (MonsterSkillConfig)',turns:[]};
  }
  const e=ctx&&stageEntry(ctx.stageId,row.MonsterID);if(!e)return null;
  const l=levelOf(rows('invasionParam').find(x=>x.InvasionID===e.level));if(!l)return null;
  const phases=phaseCount(en);
  return {...l,phase:phases,ratio:l.params[phases>1?4:1],turns:e.turns,body:bodyOf(row,e.ids)};
}
/* one Corruption Level: its values, its modifier and the stage ability that adds it */
function levelOf(p){
  if(!p)return null;
  const level=p.InvasionID,desc=(rows('invasionBuff').find(x=>x.InvasionID===level)||{}).InvasionDesc;
  return {level,roman:ROMAN[level]||String(level),sign:SIGN[level]||'('+level+')',modifier:'MCommon_Gluttony_LV'+level,ability:'ChallengePeakBattle_GluttonyAbility_LV'+level,
    params:p.ParamList.map(x=>Number(val(x))),source:'StageMonsterInvasionParam, InvasionID '+level,desc};
}
const corrosionLevels=()=>[...rows('invasionParam')].sort((a,b)=>a.InvasionID-b.InvasionID).map(levelOf);
/* the damage that empties the new HP until the enemy dies, as a part of the new max HP, when every hit takes `extra` times its
   damage on top: each bar of HP splits into damage and Dirty HP, and the next bar is what is not dirty. Overkill is not counted,
   and neither is Dirty HP from elsewhere (Aha's) */
function damagePart(threshold,extra){
  let dirty=0,damage=0,refills=0;
  for(;;){const bar=1-dirty;damage+=bar/(1+extra);dirty+=bar*extra/(1+extra);if(dirty>=threshold||refills>50)return {damage,refills};refills++}
}
/* new max HP, and the damage needed if all of it is Elation DMG and if none is */
function corrosionDamage(c,hp){
  const max=hp*c.ratio,[threshold,,extra,elation]=c.params,e=damagePart(threshold,elation),r=damagePart(threshold,extra);
  return {max,elation:max*e.damage,regular:max*r.damage,elationRefills:e.refills,regularRefills:r.refills};
}
/* the modifier's inputs MDF_Param1 to 5 with their values, for its page (as queries.js paramMap) */
function corrosionInputs(c,def,pm){
  if(def&&c&&def.name===c.modifier)c.params.forEach((value,i)=>pm.set(stableHash('MDF_Param'+(i+1)),{label:(c.own?'PassiveSkill01':'Corruption Level '+c.roman)+'['+i+']',where:PARAM_MEANING[i]+' ('+c.source+')',value,given:true,known:true}));
  return pm;
}
export {PARAM_MEANING, corrosionOf, corrosionLevels, corrosionDamage, corrosionInputs};
