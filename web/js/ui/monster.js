import {hpChanges, monsterEventInfo, monsterCharacters} from '../core/scans.js';
import {withIcon, imgEl} from './images.js';
import {guard} from '../core/remote.js';
import {evaluate, val, stableHash} from '../core/decode.js';
import {S} from '../core/state.js';
import {rows, currentRows, text, richText} from '../core/text.js';
import {gameName, asVariant, OVERRIDE_NOTE, overrideNote, namedValues} from '../core/entities.js';
import {keptFrom} from '../core/classify.js';
import {skillRows, paramMap} from '../core/queries.js';
import {h, fmt, list, round2, stat3} from './dom.js';
import {elementName, percent, dict, array, tableData, monsterLink} from './format.js';
import {ref, inline, inputValue, customLink, idLink, folded} from './ability.js';
import {textBody, textBlock, shortBlock, termIds, paramLine, skillHeading, gameText} from './text.js';
import {monsterEntry, eventLink, hpNote, hpMark} from './stages.js';
import {stageSign, corrosionBlock} from './corrosion.js';
import {dropsBlock} from './drops.js';

/* stat = template value × variant ratio × elite group ratio × level ratio; undefined if the template has no such value.
   The variant's flat values are confirmed in game: "flat" (toughness) is added right after the variant ratio,
   "last" (speed) after the level ratio. No variant with either has a variant or elite ratio other than 1.
   With a stage context, the stage's elite group (and a wave bonus, if any) multiply in as well; they are coloured. */
const factor=(text,label,cls)=>h('span',{class:'factor'+(cls?' '+cls:''),title:label},text);
function monsterStat(r,t,levelRow,base,ratio,scale,flat,last,ctx){
  if(t[base]===undefined)return;
  const missing=[];let value=Number(val(t[base]));
  let shown=[factor(fmt(value),'Template '+base)];
  const mul=(x,label,cls)=>{value*=x;shown.push(' × ',factor(fmt(x),label,cls))};
  const add=key=>{const x=Number(val(r[key]));value+=x;shown.push(x<0?' − ':' + ',factor(fmt(Math.abs(x)),'Variant '+key))};
  if(r[ratio]===undefined)missing.push('no '+ratio+' in the variant row');else mul(Number(val(r[ratio])),'Variant '+ratio);
  if(flat&&r[flat]!==undefined){add(flat);shown=['(',...shown,')']}
  const own=eliteInfo(r.EliteGroup);
  if(own&&own.row){if(own.row[scale]===undefined)missing.push('no '+scale+' in the elite group row');else mul(Number(val(own.row[scale])),'Monster’s own elite ratio (group '+own.id+')')}
  if(ctx){
    const se=eliteInfo(ctx.elite);
    if(se&&!se.row)missing.push('stage elite group '+ctx.elite+' not found');
    else if(se&&se.row[scale]!==undefined)mul(Number(val(se.row[scale])),'Stage elite ratio (group '+se.id+(se.table==='InfiniteEliteGroup'?', InfiniteEliteGroup':'')+')','stagef');
  }
  if(levelRow){
    if(levelRow[scale]===undefined)missing.push('no '+scale+' in the level row');
    else{const fromStage=ctx&&levelRow.HardLevelGroup===ctx.hardLevelGroup&&levelRow.Level===ctx.level;
      mul(Number(val(levelRow[scale])),'Level ratio (Lv. '+levelRow.Level+', hard level group '+levelRow.HardLevelGroup+')'+(fromStage?', the stage’s level':''),fromStage?'stagef':'')}
  }
  /* Pure Fiction's wave ability: HP and ATK × (1 + AddedRatio); confirmed by the user (Gepard 62M HP) */
  const wb=ctx&&ctx.waveBonus&&{HPRatio:ctx.waveBonus.hp,AttackRatio:ctx.waveBonus.atk}[scale];
  if(wb)mul(1+wb,'Wave ability bonus: '+(scale==='HPRatio'?'HP':'ATK')+' +'+fmt(wb*100)+'% ('+ctx.waveBonus.ability+(ctx.wave?', wave '+ctx.wave:'')+')','stagef');
  if(last&&r[last]!==undefined)add(last);
  return {value,shown,missing};
}
/* elite groups are in EliteGroup, or for waves of some modes in InfiniteEliteGroup (no ID is in both) */
function eliteInfo(id){
  if(id===undefined||id===null)return null;
  const e=byKey('eliteGroup','EliteGroup').get(id);if(e)return {id,row:e,table:'EliteGroup'};
  const i=byKey('infElite','EliteGroup').get(id);if(i)return {id,row:i,table:'InfiniteEliteGroup'};
  return {id,row:null,table:null};
}
/* first row per key, built once per load; for a past version of an endgame rotation the rows of then (core/endgame.js) */
function byKey(kind,key){
  const k=kind+'|'+key;let m=S.idx.get(k);
  if(!m){m=new Map();for(const r of currentRows(kind))if(!m.has(r[key]))m.set(r[key],r);S.idx.set(k,m)}
  return S.old&&S.old.has(kind)?S.old.map(kind,m):m;
}
/* marks a stat that leaves out a flat modifier */
const warnMark=notes=>h('span',{class:'warn',title:'May differ in game: '+notes.join('; '),'aria-label':'Warning: '+notes.join('; ')},'!');
/* the flat modifiers that are not applied: those set on the template */
const unapplied=(t,key)=>t[key]===undefined?[]:[key+' '+fmt(val(t[key]))+' (template) ignored'];
function monsterStats(r,t,levelRow,ctx){
  const box=h('div',{class:'stats'});
  for(const [label,base,ratio,scale,extra] of [['HP','HPBase','HPModifyRatio','HPRatio'],['ATK','AttackBase','AttackModifyRatio','AttackRatio'],['DEF','DefenceBase','DefenceModifyRatio','DefenceRatio'],['SPD','SpeedBase','SpeedModifyRatio','SpeedRatio','SpeedModifyValue'],['Toughness','StanceBase','StanceModifyRatio','StanceRatio','StanceModifyValue']]){
    const stat=monsterStat(r,t,levelRow,base,ratio,scale,label==='Toughness'?extra:undefined,label==='SPD'?extra:undefined,ctx);if(!stat)continue;
    const {value:x,shown,missing}=stat;
    /* template-level flat values have not been confirmed, so they are ignored and marked */
    const flat=extra?unapplied(t,extra):[];
    /* max HP changed by the monster's abilities: phase-tagged ones are flagged in the phase table when there is one */
    if(label==='HP'){const m=monsterEntry(r.MonsterID),en=m&&m.en;
      if(en){const cfg=en.config&&S.configs.get(en.config),table=(cfg&&cfg.d.PhaseList||[]).some(p=>PHASE_KEYS.some(k=>p[k]));
        flat.push(...hpChanges(asVariant(en,r)).filter(c=>c.phase===null||!table).map(c=>(c.phase?'Phase '+c.phase+': ':'')+hpNote(c)))}}
    box.append(h('div',{class:'stat'},label,h('b',null,label==='Toughness'?round2(x):stat3(x),flat.length?warnMark(flat):null),label==='Toughness'?h('div',{class:'small'},'(',round2(x/3),' displayed)'):null,
      h('div',{class:'small mute'},shown),[...missing,...flat].map(f=>h('div',{class:'small missing'},f))));
  }
  if(t.CriticalDamageBase!==undefined)box.append(h('div',{class:'stat'},'CRIT DMG',h('b',null,percent(t.CriticalDamageBase))));
  /* Effect RES = template value + level value; Effect Hit Rate only comes from the level. An absent value counts as 0. */
  const part=(o,k)=>o&&o[k]!==undefined?Number(val(o[k])):0,pct=x=>round2(x*100,'%');
  const card=(label,total,from,missing)=>box.append(h('div',{class:'stat'},label,h('b',null,pct(total)),h('div',{class:'small mute'},from),missing?h('div',{class:'small missing'},missing):null));
  const base=part(t,'StatusResistanceBase'),res=part(levelRow,'StatusResistance');
  if(levelRow){
    card('Effect Hit Rate',part(levelRow,'StatusProbability'),'from level');
    card('Effect RES',base+res,[pct(base),' base + ',pct(res),' level']);
  }else card('Effect RES',base,[pct(base),' base'],'no level row, so the level part is not added');
  return box;
}
/* the config's per-phase overrides of toughness and max HP; a phase without one uses the value above */
const PHASE_KEYS=['PhaseStanceCount','PhaseStanceRatio','PhaseMaxHPRatio'];
function phaseTable(en,r,t,levelRow,ctx){
  const cfg=en.config&&S.configs.get(en.config),phases=cfg&&cfg.d.PhaseList||[];
  /* shown whenever there is more than one phase, even if no phase changes a value */
  if(phases.length<2&&!phases.some(p=>PHASE_KEYS.some(k=>p[k])))return null;
  const pm=paramMap(en,null),hp=monsterStat(r,t,levelRow,'HPBase','HPModifyRatio','HPRatio',undefined,undefined,ctx),tough=monsterStat(r,t,levelRow,'StanceBase','StanceModifyRatio','StanceRatio','StanceModifyValue',undefined,ctx);
  const shown=x=>inline(x,'',{pm})||'?';
  /* base × the phase ratio, with the ratio underneath */
  const scaled=(base,ratio,show)=>{
    if(!base)return '—';
    const x=ratio===undefined?1:evaluate(ratio,pm);
    return [x===undefined?h('div',null,show(base.value),' × ',shown(ratio)):h('div',null,show(base.value*x)),
      ratio!==undefined&&x!==undefined?h('div',{class:'small mute'},'ratio ',shown(ratio)):null];
  };
  const body=phases.map(p=>h('tr',null,h('td',null,p.PhaseNum),
    h('td',null,p.PhaseStanceCount?shown(p.PhaseStanceCount):t.StanceCount!==undefined?t.StanceCount:'—'),
    h('td',null,scaled(tough,p.PhaseStanceRatio,x=>[round2(x),' (',round2(x/3),' displayed)'])),
    h('td',null,scaled(hp,p.PhaseMaxHPRatio,x=>stat3(x)),hpMark(en,p.PhaseNum))));
  const left=unapplied(t,'StanceModifyValue');
  return h('div',null,h('div',{class:'cap'},'By phase'),h('div',{class:'scroll'},h('table',null,h('tr',null,['Phase','Toughness bars',['Toughness per bar',left.length?warnMark(left):null],'Max HP'].map(x=>h('th',null,x))),body)),
    h('div',{class:'small mute'},'From the config’s PhaseList. A phase without its own setting uses the normal value, as shown in the cards.'));
}
function monsterStatBlock(en,r,t){
  /* opened from a stage: the stage's hard level group and level, plus its elite group; the level can still be changed */
  const ctx=S.stageCtx,group=ctx?ctx.hardLevelGroup:r.HardLevelGroup;
  const out=h('div'),elite=rows('eliteGroup').some(x=>x.EliteGroup===r.EliteGroup);
  const byLevel=new Map(rows('hardLevel').filter(x=>x.HardLevelGroup===group).map(x=>[x.Level,x])),levels=[...byLevel.keys()].sort((a,b)=>a-b);
  const used=['template','variant',elite?'elite group':null,ctx?'stage elite group':null,levels.length?'level':null].filter(Boolean).join(' × ')+[r.StanceModifyValue!==undefined?' (toughness adds the variant’s StanceModifyValue)':'',r.SpeedModifyValue!==undefined?' (speed adds the variant’s SpeedModifyValue after the level ratio)':''].join('');
  const missing=[elite?null:[r.EliteGroup===undefined?'The variant has no EliteGroup':'EliteGroup has no row for elite group '+r.EliteGroup,'elite'],
    levels.length?null:[group===undefined?'The variant has no HardLevelGroup':'HardLevelGroup has no rows for hard level group '+group,'level']].filter(Boolean);
  const box=h('div'),lab=h('b'),caption=()=>h('div',{class:'small mute'},used+(ctx?', using the stage’s hard level group ('+group+'). Coloured numbers come from the stage; hover any number for its source.':', using the variant’s elite group and hard level group. Hover any number for its source.'));
  out.append(h('h3',null,ctx?'Stats in this stage':levels.length&&elite?'Stats by level':'Base stats (scaling incomplete)'));
  if(missing.length)out.append(h('div',{class:'note small'},missing.map(x=>x[0]).join(' and ')+', so '+missing.map(x=>x[1]).join(' and ')+' scaling '+(missing.length>1?'are':'is')+' not applied.'));
  if(levels.length){
    /* the slider steps through the levels the table has, which can have gaps */
    let at=levels.indexOf(S.levels[en.key]);if(at<0)at=ctx?levels.indexOf(ctx.level):-1;if(at<0)at=levels.length-1;
    const slider=h('input',{type:'range',id:'mlv',min:0,max:levels.length-1,value:at,'aria-label':'Level'});
    const draw=()=>{const level=levels[+slider.value],row=byLevel.get(level);lab.textContent='Lv. '+level+(ctx&&level===ctx.level?' (stage level)':'');box.replaceChildren(...[monsterStats(r,t,row,ctx),caption(),phaseTable(en,r,t,row,ctx),corrosionBlock(en,r,t,row,ctx)].filter(Boolean))};
    slider.addEventListener('input',guard(()=>{S.levels[en.key]=levels[+slider.value];draw()}));
    out.append(h('div',{class:'row'},slider,lab),box);draw();
  }else out.append(...[monsterStats(r,t,undefined,ctx),caption(),phaseTable(en,r,t,undefined,ctx),corrosionBlock(en,r,t,undefined,ctx)].filter(Boolean));
  return out;
}
/* the first action comes after ratio × base action value, so a ratio below 1 is an advance at the start */
function delayRatio(v){
  const x=Number(val(v)),change=fmt(Math.abs(1-x)*100)+'%';
  return fmt(x)+(x<1?' (first action advanced '+change+')':x>1?' (first action delayed '+change+')':'');
}
/* a skill's DelayRatio: after the skill, its user's next action comes at ratio × base action value (confirmed by the
   user), so 1.25 reads "Next action delay: 25%" and 0.5 "Next action AA: 50%". [label, amount, ratio], or null for 1. */
function nextAction(v){
  const x=Number(val(v));if(!(x>0)||x===1)return null;
  return [x>1?'Next action delay':'Next action AA',fmt(Math.abs(x-1)*100)+'%',fmt(x)];
}
/* the same as a line of a skill's Skill text (class add: an addition over the single-file viewer, ARCHITECTURE.md) */
function nextActionLine(row){
  const n=row&&row.DelayRatio!==undefined?nextAction(row.DelayRatio):null;
  return n?h('div',{class:'small add'},h('span',{class:'k'},n[0]+': '),n[1],h('span',{class:'mute'},' (DelayRatio '+n[2]+')')):null;
}
/* CustomValues and DynamicValues, the monsters among them linked */
/* a value that the table leaves out is 0 (core/entities.js namedValues). Class add: the single-file viewer shows nothing there */
const customValues=list=>dict(namedValues(list).map(([k,v])=>[k,v===undefined?h('span',{class:'add tip',title:'The table has no value here. It never writes a 0 in this field, so this is taken as 0 (concluded).'},'0'):[v,customLink(v)]]));
/* the characters an enemy turns the player's characters into (an addition over the single-file viewer: class add), each with the
   abilities that lead to it on hover; ids: with its ID */
const characterLinks=(en,ids)=>monsterCharacters(en).map((x,i)=>[i?', ':'',h('span',{title:'Through: '+x.chains.join('; ')},idLink('NewAvatarID',x.id)||'Avatar '+x.id,ids?h('span',{class:'mute small'},' '+x.id):null)]);
function monsterOverview(en){
  const out=h('div'),r=en.row||{},t=en.template;
  const intro=textBlock(r,'Introduction','MonsterIntroduction');if(intro)out.append(intro);
  const facts=[];const f=(k,v)=>{if(v!==undefined&&v!==''&&v!==null)facts.push(h('dt',null,k),h('dd',null,v))};
  const camp=t&&rows('monsterCamp').find(x=>x.ID===t.MonsterCampID);
  f('Monster ID',r.MonsterID);f('Template ID',en.id);f('Rank',t&&t.Rank);f('Toughness bars',t&&t.StanceCount);f('Initial delay ratio',t&&t.InitialDelayRatio!==undefined?delayRatio(t.InitialDelayRatio):undefined);f('Camp',camp&&gameName(camp.Name));f('Config file',en.config&&en.config+(S.configs.has(en.config)?'':' (not in the data folder)'));
  f('Elite group / hard level group',r.EliteGroup!==undefined?r.EliteGroup+' / '+r.HardLevelGroup:undefined);
  {const cfg=en.config&&S.configs.get(en.config),n=cfg&&Math.max((cfg.d.PhaseList||[]).length,cfg.d.MaxMonsterPhase||0);if(n)f('Phases',String(n)+(n>1&&!(cfg.d.PhaseList||[]).some(p=>PHASE_KEYS.some(k=>p[k]))?' (no phase changes HP or toughness)':''))}
  if((r.StanceWeakList||[]).length)f('Weaknesses',array(r.StanceWeakList.map(elementName)));
  if((r.DamageTypeResistance||[]).length)f('Damage RES',h('span',null,r.DamageTypeResistance.map((x,i)=>[i?', ':'',elementName(x.DamageType),' ',h('span',{class:'formula'},percent(x.Value))])));
  if((r.DebuffResist||[]).length)f('Debuff RES',dict(r.DebuffResist.map(x=>[x.Key,percent(x.Value)])));
  if((r.SummonIDList||[]).length)f('Summon list (SummonIDList)',array(r.SummonIDList.map(id=>[stageSign(id),monsterLink(id)])));
  {const evs=monsterEventInfo(en);if(evs.length)f('Battle Events it creates',h('span',null,evs.map((x,i)=>[i?', ':'',h('span',{title:'Created by: '+x.chains.join('; ')},eventLink(x.id),h('span',{class:'mute small'},' '+x.id))])))}
  {const links=characterLinks(en,true);if(links.length)facts.push(h('dt',{class:'add'},'Turns a character into'),h('dd',{class:'add'},links))}
  if((r.AbilityNameList||[]).length)f('Extra abilities (AbilityNameList)',array(r.AbilityNameList.map(n=>ref(n,null,true))));
  if((r.CustomValues||[]).length)f('CustomValues',customValues(r.CustomValues));
  if((r.DynamicValues||[]).length)f('DynamicValues',customValues(r.DynamicValues));
  if((r.CustomValueTags||[]).length)f('CustomValueTags',array(r.CustomValueTags));
  out.append(h('dl',{class:'facts'},facts));
  if(t)out.append(monsterStatBlock(en,r,t));
  else out.append(h('div',{class:'note'},'MonsterTemplateConfig has no row for this template, so stats, rank and the config file are unknown.'));
  if(!en.variants.length)out.append(h('div',{class:'note'},'MonsterConfig has no rows for this template, so weaknesses, resistances and skills are unknown.'));
  const drops=dropsBlock(en,keptFrom((t||{}).__file));if(drops)out.append(drops);
  if(skillRows(en).some(x=>x.overriddenAt))out.append(h('div',{class:'note small'},OVERRIDE_NOTE));
  out.append(tableData([['Raw variant data (MonsterConfig)',r],['Raw template data (MonsterTemplateConfig)',t]]));
  return out;
}
/* the in-game guide that some bosses have */
function monsterGuide(r){
  const guide=rows('guide').find(x=>x.MonsterID===r.MonsterID);if(!guide)return null;
  const pickAll=(ids,kind,key)=>(ids||[]).map(id=>rows(kind).find(x=>x[key]===id)).filter(Boolean);
  const out=h('details',null,h('summary',{class:'cap'},'In-game guide'));
  for(const p of pickAll(guide.PhaseList,'guidePhase','PhaseID'))out.append(h('article',{class:'skill'},h('h3',null,gameName(p.PhaseName)||'Phase '+p.PhaseID),textBlock(p,'Description','PhaseDescription'),shortBlock(p,'PhaseAnswer',undefined,'guide:'+p.PhaseID,'Strategy tip'),
    pickAll(p.SkillList,'guideSkill','SkillID').map(k=>h('div',null,h('div',{class:'cap nm'},gameName(k.SkillName)||'Skill '+k.SkillID),pickAll(k.SkillTextIDList,'guideSkillText','SkillTextID').map(x=>textBody(x.SkillDescription,x.ParameterList))))));
  for(const x of pickAll(guide.TagList,'guideTag','TagID'))out.append(h('div',null,h('div',{class:'cap nm'},gameName(x.TagName)||'Tag '+x.TagID),textBody(x.TagBriefDescription,x.ParameterList,x.EffectID)));
  const notes=[...pickAll(guide.DifficultyGuideList,'guideDifficulty','DifficultyGuideID').map(x=>textBody(x.DifficultyGuideDescription,x.ParameterList)),...pickAll(guide.TextGuideList,'guideText','TextGuideID').map(x=>textBody(x.TextGuideDescription,x.ParameterList))];
  if(notes.length)out.append(h('div',{class:'cap'},'Notes'),...notes);
  return out;
}
/* a variant with a description of its own (core/entities.js withOverride), which stands in place of the skill's; class add: the single-file viewer shows the skill's.
   Nothing where both say the same in the chosen language, such as Pollux's in Chinese */
const ownText=(en,row)=>row.BaseSkillDesc&&richText(row.BaseSkillDesc)!==richText(row.SkillDesc)?h('div',{class:'small add'},h('span',{class:'mute'},'This variant has a description of its own for this skill (OverrideSkillParams in MonsterConfig).'),
  folded('general|'+en.key+':'+row.SkillID,'The skill’s general description',()=>h('div',{class:'inset'},textBody(row.BaseSkillDesc,row.BaseParamList||row.ParamList,termIds(row,'SkillDesc'),row)))):null;
function monsterText(en){
  const r=en.row||{},sr=skillRows(en),out=h('div');
  if(!S.textmap)out.append(h('div',{class:'note'},'TextMapEN.json is not loaded, so text appears as hashes.'));
  if(!sr.length)out.append(h('div',{class:'note'},'No MonsterSkillConfig rows for this monster.'));
  for(const row of sr)out.append(h('article',{class:'skill','data-skill':row.SkillID},h('h3',null,withIcon(row.IconPath,'icon',skillHeading(en,row,gameName(row.SkillName)||row.SkillTriggerKey||'Skill '+row.SkillID))),
    h('div',{class:'small mute'},['ID '+row.SkillID,row.SkillTriggerKey,text(row.SkillTypeDesc),text(row.SkillTag),(row.PhaseList||[]).length?'Phases '+row.PhaseList.join(', '):null].filter(Boolean).join(' · ')),
    row.DamageType||row.SPHitBase?h('div',{class:'small'},row.DamageType?[h('span',{class:'k'},'Element: '),elementName(row.DamageType),' ']:null,row.SPHitBase?[h('span',{class:'k'},' SPHitBase: '),h('span',{class:'formula'},fmt(val(row.SPHitBase)))]:null):null,
    nextActionLine(row),overrideNote(row),
    textBlock(row,'Description','SkillDesc',row.ParamList),ownText(en,row),paramLine(row.ParamList||[])));
  const missing=(r.SkillList||[]).filter(id=>!sr.some(x=>x.SkillID===id));
  if(sr.length&&missing.length)out.append(h('div',{class:'note small'},'Skill IDs without a MonsterSkillConfig row: '+list(missing)));
  const guide=monsterGuide(r);if(guide)out.append(guide);
  return out;
}
/* the in-battle status text attached to a modifier of the same name. The build finds it (remote.js Def.status) in
   MonsterStatusConfig, AvatarStatusConfig or StatusConfig (user, 2026-12-12: every modifier's description, in every part
   of the site). The single-file viewer showed MonsterStatusConfig's only: the others, and the table and effect notes,
   carry class add (ARCHITECTURE.md) */
/* a status's text with the parameters a table row gives (#ADF_n: paramMap) filled in; ReadParamList names what its #1, #2
   are. With several rows each value is written: 10%/20%. The rest keeps its placeholder */
function statusText(hash,given){
  const t=hash&&given.some(Boolean)?richText(hash):undefined;if(t===undefined)return textBody(hash);
  const each=String(t).replace(/#(\d+)\[(?:i|f\d)\](%?)/g,(m,n,pct)=>{const p=given[n-1];return p&&p.values?p.values.map(v=>fmt(pct?v*100:v)+pct).join('/'):m});
  return gameText(each,given.map(p=>p?p.value:undefined),[]);
}
/* an effect that cannot be dispelled (user, 2026-12-24): its row has no CanDispel, which the tables leave out where it is false. In battle the game
   writes “(Unremovable)” before the text of such an effect. Certain: what dispels (DispelStatus) only takes off what has it, unless it says
   OnlyCanDispel false, as three abilities do in 4.8 */
const unremovable=()=>h('span',{class:'tip',title:'Cannot be dispelled: its row has no CanDispel. It can still run out, or be removed by an ability that names it.'},'Unremovable');
function statusBox(def,pm){
  const s=def.kind==='modifier'?def.status:undefined;if(!s)return null;
  const given=(s.ReadParamList||[]).map(n=>{const p=pm&&typeof n==='string'?pm.get(stableHash(n)):undefined;return p&&p.given?p:undefined});
  const name=gameName(s.StatusName),effect=s.StatusEffect?gameName(s.StatusEffect):'',type=s.StatusType;
  return h('div',{class:'ref'+(s.kind==='monsterStatus'?'':' add')},imgEl(s.StatusIconPath,'','icon'),h('b',null,'Status effect: '+(name||s.StatusID)+(type?' ('+type:''),s.CanDispel?null:h('span',{class:'add'},type?', ':' (',unremovable(),type?null:')'),type?')':null),
    h('span',{class:'mute small add'},' · '+[effect&&effect!==name?'effect “'+effect+'”':null,s.table+' '+s.StatusID].filter(Boolean).join(' · ')),statusText(s.StatusDesc,given),
    (s.ReadParamList||[]).length?h('div',{class:'small'},h('span',{class:'k'},'ReadParamList: '),array(s.ReadParamList.map((n,i)=>given[i]?inputValue(given[i]):n))):null);
}

export {factor, monsterStat, eliteInfo, byKey, warnMark, unapplied, monsterStats, PHASE_KEYS, phaseTable, monsterStatBlock, delayRatio, nextAction, nextActionLine, characterLinks, monsterOverview, monsterGuide, monsterText, statusBox, unremovable};
