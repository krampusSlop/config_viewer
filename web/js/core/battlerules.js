/* Mechanics: Battle Rules (user, 2026-12-26: "ooh we could make this another page on mechanics / the damage stuff, turns stuff, immunities, and the 114
   stats"): settings that hold in every fight. Page: ui/battlerules.js. Read from
     GameCoreConstValue.json  109 settings (4.8), one object (S.constants)
     the marks of effects     BehaviorFlagList of each modifier: text, or a number whose name is in JsonEnumDefineConfig (ModifierBehaviorFlag)
     MonsterTemplateConfig, MonsterConfig, HardLevelGroup, StageConfig   the enemies' DEF
   This is all for the build; the browser gets one piece, "rules", which is null without the first file. A setting that the file lacks or has in another form is
   left out of the piece, and the page says so. The names in it (…ConstKeys and so on) have a page of their own: core/codenames.js. Not shown, as their names
   do not tell enough: LowHPFlagRatio, DamageToLowHPRatio, RoundAddBoostPoint, MonsterHitAdditiveWeightBase, ComboConstConfig, MonsterInvasionSeq and others;
   and what is only looks. */
import {isObj, short, stem} from './decode.js';
import {versionOf} from './classify.js';
import {S} from './state.js';
import {rows} from './text.js';

const NUMBERS=['DefenceAdd','DefenceMultipe','DamageRandomMin','DamageRandomMax','OverallResistanceMin','OverallResistanceMax','AllDamageReduceMax','DamageTakenRatioMax',
  'TeamBPFloatStart','TeamBPFloatMax','ElationPointMax','StanceBreakActionDelayChangeRatio','MaxTurnCount','SpeedToDelayDistance'];
/* those of these files that the data folder does not have (a kind can also have rows of another file: AvatarStatusConfigLD) */
const lacking=(...names)=>{const have=new Set([...S.files.keys()].filter(p=>!versionOf(p)).map(stem));return names.filter(n=>!have.has(n))};
/* 3, {"Value": 3}, or {} for 0; undefined for anything else */
const number=x=>{const v=isObj(x)?'Value' in x?x.Value:Object.keys(x).length?undefined:0:x;return typeof v==='number'?v:undefined};
const words=l=>Array.isArray(l)&&l.length&&l.every(x=>typeof x==='string')?l:undefined;

/* ----- the marks of effects ----- */
/* a mark by its name; one that is written as a number gets the name of the list */
const markName=f=>typeof f==='number'?(S.enums.get('ModifierBehaviorFlag')||new Map()).get(f)||String(f):f;
const marksOf=l=>Array.isArray(l)&&l.length&&l.every(x=>typeof x==='string'||typeof x==='number')?l.map(markName):undefined;
/* {mark: {BehaviorFlags: marks of the effects it keeps away}} or {mark: {StatusTypes: kinds of effects}}; one that reads otherwise is "unread" */
const blocks=(map,field,as)=>isObj(map)?Object.entries(map).map(([mark,x])=>{const l=isObj(x)&&Object.keys(x).length===1&&marksOf(x[field]);return l?{mark,[as]:l}:{mark,unread:true}}):[];
/* ModifierBehaviorFlagEventMap: what a mark does once its effect is there. In 4.8 two, which remove effects from the one who has it: DispelStatus on the
   owner, unless he has an effect with some mark (ByContainBehaviorFlag, Inverse), and of one of them only what an enemy caused (ByIsEnemy) */
function removal([no,x]){
  const mark=markName(Number(no)),l=isObj(x)&&Array.isArray(x.ModifierBehaviorFlagEventConfigs)?x.ModifierBehaviorFlagEventConfigs:[],unread={mark,no:Number(no),unread:true};
  const t=l.length===1&&isObj(l[0])&&Object.keys(l[0]).length===1&&Array.isArray(l[0].CallbackConfig)&&l[0].CallbackConfig.length===1&&isObj(l[0].CallbackConfig[0])?l[0].CallbackConfig[0]:null,owner=o=>isObj(o)&&o.Alias==='ModifierOwnerEntity';
  const marks=t&&short(t.$type)==='DispelStatus'&&owner(t.TargetType)&&marksOf(t.BehaviorFlags);
  if(!marks||Object.keys(t).some(k=>!['$type','TargetType','OnlyCanDispel','BehaviorFlags','Condition'].includes(k)))return unread;
  const out={mark,no:Number(no),marks,all:t.OnlyCanDispel===false},c=t.Condition;
  for(const p of c===undefined?[]:isObj(c)&&short(c.$type)==='ByAnd'&&Array.isArray(c.PredicateList)?c.PredicateList:[c]){
    if(!isObj(p))return unread;
    const k=short(p.$type);
    if(k==='ByContainBehaviorFlag'&&p.Inverse&&owner(p.TargetType)&&marksOf(p.Flags))out.not=marksOf(p.Flags);
    else if(k==='ByIsEnemy'&&!p.Inverse&&owner(p.TargetTypeA)&&isObj(p.TargetTypeB)&&p.TargetTypeB.Alias==='CallBackModifierCaster')out.enemies=true;
    else return unread;
  }
  return out;
}
/* the effects with each of these marks: mark -> [[name in the game (null: none), [modifier, …]], …]. One made from a template (AddModifier with a
   ReferenceModifierName) has the template's marks; it is [name, template] */
function effectsWith(wanted,statusOf){
  const out=new Map(wanted.map(m=>[m,new Map()])),names=new Map();
  const add=(mark,name,entry)=>{const s=statusOf.get(name),n=s&&s.StatusName,k=n?String(n.Hash):'';if(!names.has(k))names.set(k,n||null);const by=out.get(mark);if(!by.has(k))by.set(k,[]);by.get(k).push(entry)};
  const has=new Map();
  for(const [name,list] of S.defs){
    const l=[...new Set(list.filter(d=>d.kind==='modifier').flatMap(d=>[].concat(d.body.BehaviorFlagList||[])).map(markName))].filter(m=>out.has(m));if(!l.length)continue;
    has.set(name,l);for(const m of l)add(m,name,name);
  }
  for(const [name,from] of S.instances)if(!S.defs.has(name)&&statusOf.has(name))for(const t of from)for(const m of has.get(t)||[])if(!(out.get(m).get(String((statusOf.get(name).StatusName||{}).Hash))||[]).some(e=>e[0]===name))add(m,name,[name,t]);
  return Object.fromEntries([...out].map(([m,by])=>[m,[...by].map(([k,l])=>[names.get(k),l])]));
}

/* ----- the enemies' DEF ----- */
/* base DEF of the enemy (MonsterTemplateConfig) × the ratio of its level (HardLevelGroup): the same 200 + 10 × level for nearly all. Told by the user, 2026-12-26,
   and so in the data: Trotters have another DEF, and Level 120 does not go by it. All of it is worked out here, so that it holds for the next version */
function enemyDef(add,times){
  const templates=rows('monsterTemplate'),count=new Map(),groups=new Map(),lost=lacking('MonsterTemplateConfig','HardLevelGroup');
  if(add===undefined||times===undefined)return undefined;
  if(lost.length)return {lost};
  /* fields of other names: not known */
  if(!templates.some(r=>number(r.DefenceBase))||!rows('hardLevel').some(r=>number(r.DefenceRatio)!==undefined))return undefined;
  for(const r of templates){const b=number(r.DefenceBase);if(b)count.set(b,(count.get(b)||0)+1)}
  const base=[...count].sort((a,b)=>b[1]-a[1])[0][0],near=(L,v)=>Math.abs(v*base-(add+times*L))<.6;
  for(const r of rows('hardLevel')){const v=number(r.DefenceRatio);if(!groups.has(r.HardLevelGroup))groups.set(r.HardLevelGroup,[]);groups.get(r.HardLevelGroup).push([r.Level,v])}
  /* a level table goes by it when nine of ten of its levels do */
  const fits=[...groups].filter(([,l])=>l.filter(([L,v])=>v!==undefined&&near(L,v)).length>=l.length*.9),levels=fits.flatMap(([,l])=>l.filter(([L,v])=>v!==undefined&&near(L,v)).map(x=>x[0]));
  if(!fits.length)return {base,none:true};
  const odd=[...new Map(fits.flatMap(([,l])=>l.filter(([L,v])=>v!==undefined&&!near(L,v)).map(([L,v])=>[L+'|'+v,{level:L,def:Math.round(v*base)}]))).values()].sort((a,b)=>a.level-b.level);
  for(const o of odd){const L=(o.def-add)/times;if(Number.isInteger(L)&&levels.includes(L))o.as=L}
  const by=new Map();for(const r of templates){const b=number(r.DefenceBase);if(b&&b!==base){if(!by.has(b))by.set(b,new Map());by.get(b).set(String((r.MonsterName||{}).Hash),r.MonsterName)}}
  /* the tables with other values, and the kinds of stages (StageType) that use them: in 4.8 three events */
  const own=[...groups.keys()].filter(g=>!fits.some(([k])=>k===g)),types=[...new Set(rows('stage').filter(s=>own.includes(s.HardLevelGroup)&&s.StageType).map(s=>s.StageType))].sort();
  return {base,from:Math.min(...levels),to:Math.max(...levels),odd,own,types,lost:lacking('MonsterConfig'),others:[...by].map(([b,m])=>({times:b/base,names:[...m.values()]})),
    single:rows('monster').filter(r=>number(r.DefenceModifyRatio)!==undefined&&number(r.DefenceModifyRatio)!==1).map(r=>({id:r.MonsterID,name:r.MonsterName,times:number(r.DefenceModifyRatio)}))};
}

/* the piece. statusOf: modifier -> the status it shows in the game (build-data.mjs) */
function battleRules(statusOf){
  const c=S.constants;if(!c)return null;
  const numbers={};for(const k of NUMBERS){const v=number(c[k]);if(v!==undefined)numbers[k]=v}
  /* the turn order's preview of a Weakness Break: by element, how far the action goes back and what happens to SPD */
  const PREVIEW={StanceBreakActionDelayChangeRatio:'delay',StanceBreakActionSpeedChangeRatio:'speed'};
  const preview=isObj(c.SkillDamageTypePreshowConfigs)?Object.entries(c.SkillDamageTypePreshowConfigs).map(([element,x])=>{
    const out={element};if(!isObj(x))return {element,unread:true};
    for(const [k,v] of Object.entries(x)){const n=number(v);if(!PREVIEW[k]||n===undefined)return {element,unread:true};out[PREVIEW[k]]=n}
    return out}):undefined;
  const immune=[...blocks(c.ModifierBehaviorFlagImmuneMap,'BehaviorFlags','marks'),...blocks(c.ModifierStatusTypeImmuneMap,'StatusTypes','types')];
  const ignores=(Array.isArray(c.ModifierBehaviorFlagAntiDebuffResistList)?c.ModifierBehaviorFlagAntiDebuffResistList:[]).map(x=>{const l=isObj(x)&&marksOf(x.BehaviorFlags);return l&&typeof x.Key==='string'?{mark:x.Key,marks:l}:{mark:String(isObj(x)?x.Key:x),unread:true}});
  const removes=isObj(c.ModifierBehaviorFlagEventMap)?Object.entries(c.ModifierBehaviorFlagEventMap).map(removal):[],keeps=marksOf(c.ModifierBehaviorFlagKeepOnDeathrattle);
  /* what is marked by those that they keep away, ignore or leave alone */
  const kinds=[...new Set([...immune,...ignores,...removes].flatMap(x=>[...(x.marks||[]),...(x.not||[])]))];
  const sync=words(c.ServantSyncPropertyList);
  return {lost:lacking('MonsterStatusConfig','AvatarStatusConfig','StatusConfig'),noNames:lacking('JsonEnumDefineConfig'),numbers,noCrit:words(c.AttackTypeForbidCriticalList),noLuck:words(c.AttackTypeForbidLuckCriticalList),preview,def:enemyDef(numbers.DefenceAdd,numbers.DefenceMultipe),
    immune,ignores,removes,keeps,kinds,effects:effectsWith([...new Set([...[...immune,...ignores,...removes].map(x=>x.mark),...kinds,...(keeps||[])])],statusOf),
    sync:sync&&[...new Set(sync)],entries:sync&&sync.length,twice:sync&&[...new Set(sync.filter((f,i)=>sync.indexOf(f)!==i))]};
}

export {battleRules, lacking, marksOf};
