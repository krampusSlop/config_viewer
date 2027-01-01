/* Voracity Corrosion ("Gluttony" in the files; user, 2026-12-14). On the killing blow in its last phase the enemy gets a new max
   HP and is healed to full. From then on damage takes the same amount of HP again (ElationDamage 3 times as much at levels 3 and 4)
   and adds it as Dirty HP, which cannot be healed. A killing blow that leaves the Dirty HP below the threshold heals it to what is
   left of its max HP; otherwise it dies. Modifiers MCommon_Gluttony_LV1 to LV4 (GlobalModifier_Common_Gluttony).
   Who has it: StageInvasionConfig, per stage a level (InvasionID) and monsters, each with a list that is empty (all of them)
   or says which of them in turn, over and over (1 or 0): with [1, 0] the 1st, 3rd, 5th, … (confirmed in game by the user, 2026-12-14:
   the third Security Doggo and Comediologist of Pure Fiction 2028). Its field names are scrambled: the number is the MonsterID.
   The values: StageMonsterInvasionParam ParamList, also confirmed in game (King Pom-Pom in Memory of Chaos 1037 comes back with
   23,568,152 HP); the task that reads them has a scrambled name. MazeBuff's list for the same abilities has other numbers.
   Divine Skull of Indulgence has a version of its own, MCommon_Gluttony_Unique, in phase 2, with values from its PassiveSkill01. It
   stops taking extra HP and adding Dirty HP once the threshold is reached (corrosionStops; user, 2026-12-16): the rest takes damage only. */
import {S} from './state.js';
import {rows} from './text.js';
import {val, evaluate, stableHash} from './decode.js';
import {ownCorrosion, corrosionStops} from './scans.js';
import {paramMap} from './queries.js';
import {namedValues, asVariant} from './entities.js';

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
  const me=asVariant(en,row),own=ownCorrosion(me)[0];
  if(own){
    const pm=paramMap(me,null),params=[1,2,3,4,5].map(n=>own.values['MDF_Param'+n]?evaluate(own.values['MDF_Param'+n],pm):undefined);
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
   and neither is Dirty HP from elsewhere but debt: Nihilux's Elation Debt, start (there when the new HP begins) and ratio (of the HP
   that hits take, not of the extra HP; user, 2026-12-16). worst: the same with a version that stops at the threshold (stops), where the hit
   that reaches it still counts in full: at best it is the killing blow (damage), at worst tiny hits reach the threshold exactly, and
   all HP but the extra HP taken until then takes damage */
function damagePart(threshold,extra,stops,debt={start:0,ratio:0}){
  let dirty=debt.start,damage=0,refills=0,total=0;
  if(stops&&dirty>=threshold)return {damage:1-dirty,refills,worst:1-dirty};
  for(;;){const bar=1-dirty;total+=bar;damage+=bar/(1+extra);dirty+=bar*(extra+debt.ratio)/(1+extra);if(dirty>=threshold||refills>50)return {damage,refills,worst:stops?total-extra*(threshold-debt.start)/(extra+debt.ratio):damage};refills++}
}
/* new max HP, and the damage needed if all of it is Elation DMG and if none is, each at best and at worst (the same without stops) */
function corrosionDamage(c,hp,debt){
  const max=hp*c.ratio,[threshold,,extra,elation]=c.params,stops=corrosionStops().includes(c.modifier),e=damagePart(threshold,elation,stops,debt),r=damagePart(threshold,extra,stops,debt);
  return {max,stops,elation:max*e.damage,regular:max*r.damage,elationWorst:max*e.worst,regularWorst:max*r.worst,elationRefills:e.refills,regularRefills:r.refills};
}
/* Elation Debt, the only Dirty HP that a character adds (Nihilux, found by the names of the inputs; user, 2026-12-16): ratio of the HP
   lost to the player's hits, keep: the most that stays through a phase change, e6: what Eidolon 6 always has at least and keeps at
   most (its modifier sets both). The scan of the build has it finished; null without such a character */
function elationDebt(){
  if(S.idx.has('elationDebt'))return S.idx.get('elationDebt');
  const at=n=>stableHash('#'+n+'Ratio');let out=null;
  for(const en of S.ents){
    const cfg=en.group==='Characters'&&en.config&&S.configs.get(en.config);if(!cfg||!Object.hasOwn((cfg.d.DynamicValues||{}).Floats||{},at('SkillAeon_P1_DirtyHPConvert')))continue;
    const pm=paramMap(en,null),read=n=>Number((pm.get(at(n))||{}).value),x={key:en.key,ratio:read('SkillAeon_P1_DirtyHPConvert'),keep:read('SkillAeon_P3_DirtyHPPhaseKeepMax'),e6:read('SkillRank_Rank06_P1_DirtyHPMin')};
    if(x.ratio>0&&x.keep>=0&&x.e6>=0){out=x;break}
  }
  S.idx.set('elationDebt',out);return out;
}
/* the most Elation Debt when the corrosion begins: a phase change keeps some, hits that take the rest of the HP add to it, and the
   new HP is no phase change: the debt stays as a part of it (confirmed in game by the user, 2026-12-16: 25% and 32.5%) */
const fullDebt=(d,phases,e6)=>{const first=e6?d.e6:phases>1?Math.min(d.ratio,d.keep):0;return {start:first+d.ratio*(1-first),ratio:d.ratio}};
/* the modifier's inputs MDF_Param1 to 5 with their values, for its page (as queries.js paramMap) */
function corrosionInputs(c,def,pm){
  if(def&&c&&def.name===c.modifier)c.params.forEach((value,i)=>pm.set(stableHash('MDF_Param'+(i+1)),{label:(c.own?'PassiveSkill01':'Corruption Level '+c.roman)+'['+i+']',where:PARAM_MEANING[i]+' ('+c.source+')',value,given:true,known:true}));
  return pm;
}
export {PARAM_MEANING, corrosionOf, corrosionLevels, corrosionDamage, corrosionInputs, elationDebt, fullDebt};
