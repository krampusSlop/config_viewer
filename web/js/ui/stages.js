import {$, h, fmt, brief, stat3} from './dom.js';
import {mapAll} from '../core/remote.js';
import {imgEl} from './images.js';
import {afterRender, stagePath, openStagePath} from './router.js';
import {evaluate, val} from '../core/decode.js';
import {S} from '../core/state.js';
import {rows} from '../core/text.js';
import {keptFrom} from '../core/classify.js';
import {uniqueBy, gameName, asVariant} from '../core/entities.js';
import {paramMap} from '../core/queries.js';
import {monsterEvents, sharedHP, hpChanges} from '../core/scans.js';
import {elementName, percent, array, ownHash, keptNote} from './format.js';
import {monsterStat, eliteInfo, byKey, warnMark, characterLinks} from './monster.js';
import {textBody, openEntity} from './text.js';
import {render} from './app.js';
import {corrosionSign, nameClass, inStage, corrosionLine} from './corrosion.js';
import {ENDGAME, modeOf, rotationOf, pickVersion, oldValues, versionId, CURRENT} from '../core/endgame.js';
import {versionRow, versionBanner} from './endgame.js';
import {FARM, farmKind} from '../core/farm.js';
import {farmPage} from './farm.js';

/* ---------- stages: endgame modes, and those of the Survival Index (ui/farm.js) ---------- */
const SECTIONS=[...ENDGAME,...FARM];
/* What the sidebar and the home page list, under their headings: {name, keys: of its sections}. Forgotten Hall is there once and opens with the first of its two,
   Memory of Chaos; its page has a toggle between them (user, 2026-12-26: "change the endgame name to Forgotten Hall and then when you click on it, it has a toggle
   between Memory and Memory of Chaos, with Memory of Chaos being default") */
const entriesOf=l=>[...new Set(l.map(x=>x.of||x.name))].map(name=>({name,keys:l.filter(x=>(x.of||x.name)===name).map(x=>x.key)}));
const LISTS=[['Endgame',entriesOf(ENDGAME)],['Survival Index',entriesOf(FARM)]];
const STAGE_FILES='StageConfig, StageInfiniteGroup, StageInfiniteWaveConfig, StageInfiniteMonsterGroup, InfiniteEliteGroup, the Challenge… tables, ScheduleDataChallenge… and MazeBuff';
function renderStageList(){
  const item=e=>h('button',{class:'item'+(e.keys.includes(S.stageNav.section)?' on':''),onclick:()=>{S.stageNav.section=e.keys[0];render()}},e.name);
  $('list').replaceChildren(...LISTS.flatMap(([name,l])=>[h('div',{class:'cap'},name),...l.map(item)]));
}
/* StageConfigData is a list of {key, value} pairs under scrambled field names; the key starts with "_" */
function stageData(s){
  const o={},pairs=(s.StageConfigData||[]).map(x=>{const v=Object.values(x),k=v.find(y=>typeof y==='string'&&y.startsWith('_'));return [k,v.find(y=>y!==k)]}).filter(([k])=>k);
  const moved=misplacedWaves(pairs);for(const p of pairs)o[p===moved?'_StageInfiniteGroup':p[0]]=p[1];
  return o;
}
/* Waves under the wrong key: a Battle Event that does not exist, with the ID of a wave group, in a stage that names no waves. The game's
   table has this in one stage since 4.6 (30301011, Pure Fiction 2003), which would show the stage's own list instead (user, 2026-12-22) */
const misplacedWaves=pairs=>pairs.some(([k])=>k==='_StageInfiniteGroup')?null:pairs.find(([k,v])=>k==='_CreateBattleEvent'&&!eventOf(+v)&&byKey('infGroup','WaveGroupID').has(+v))||null;
/* Pure Fiction's wave ability adds ATK (#ADF_1 = ParamList[0]) and HP (#ADF_2 = ParamList[1]) as AddedRatio; inferred */
const WAVE_BONUS=/^FantasticStory_Wave_Ability_/;
const HANDLED_DATA=new Set(['_Wave','_IsEliteBattle','_StageInfiniteGroup','_CreateBattleEvent','_BindingMazeBuff','_MainMonster','_BGM']);
function stageModel(id){
  const s=byKey('stage','StageID').get(id);if(!s)return {id,missing:true};
  const cfg=stageData(s),ig=cfg._StageInfiniteGroup?byKey('infGroup','WaveGroupID').get(+cfg._StageInfiniteGroup):null;
  /* infinite waves (Pure Fiction, Anomaly Arbitration) replace the stage's own MonsterList */
  const waves=ig?ig.WaveIDList.map((wid,i)=>{
      const w=byKey('infWave','InfiniteWaveID').get(wid)||{},params=(w.ParamList||[]).map(x=>Number(val(x)));
      return {n:i+1,id:wid,infinite:true,missing:!byKey('infWave','InfiniteWaveID').has(wid),maxSpawn:w.MaxMonsterCount,maxField:w.MaxTeammateCount,ability:w.Ability||'',params,
        bonus:WAVE_BONUS.test(w.Ability||'')?{atk:params[0]||0,hp:params[1]||0,ability:w.Ability}:null,
        groups:(w.MonsterGroupIDList||[]).map(g=>{const m=byKey('infMonsters','InfiniteMonsterGroupID').get(g);return {id:g,missing:!m,monsters:m?m.MonsterList||[]:[],elite:m&&m.EliteGroup!==undefined?m.EliteGroup:s.EliteGroup,fromStage:!(m&&m.EliteGroup!==undefined)}})};
    })
    :(s.MonsterList||[]).map((w,i)=>({n:i+1,groups:[{monsters:Object.values(w).filter(x=>typeof x==='number'),elite:s.EliteGroup,fromStage:true}]}));
  return {id,row:s,cfg,level:s.Level,hardLevelGroup:s.HardLevelGroup,elite:s.EliteGroup,waves,infinite:!!ig,infiniteMissing:!!cfg._StageInfiniteGroup&&!ig,
    misplaced:!!ig&&!(s.StageConfigData||[]).some(x=>Object.values(x).includes('_StageInfiniteGroup')),
    abilities:s.StageAbilityConfig||[],events:String(cfg._CreateBattleEvent||'').split(/[^0-9]+/).filter(Boolean).map(Number),
    binding:cfg._BindingMazeBuff?+cfg._BindingMazeBuff:null,mainIds:String(cfg._MainMonster||'').split(/[^0-9]+/).filter(Boolean).map(Number),
    other:Object.entries(cfg).filter(([k])=>!HANDLED_DATA.has(k))};
}
function monsterEntry(id){
  let m=S.idx.get('monsterEnt');
  if(!m){m=new Map();for(const en of S.ents)if(en.group==='Monsters')for(const r of en.variants)m.set(r.MonsterID,{en,row:r});S.idx.set('monsterEnt',m)}
  const x=m.get(id);
  /* in a past version of an endgame rotation as it was then (core/endgame.js) */
  return x&&S.old?{en:S.old.view(x.en),row:S.old.row('monster',x.row)}:x;
}
const nameOf=id=>{const m=monsterEntry(id);return m?gameName(m.row.MonsterName)||m.en.label:'Monster '+id};
const levelRowOf=(group,level)=>rows('hardLevel').find(x=>x.HardLevelGroup===group&&x.Level===level);
/* stats of one variant in a stage, per phase (PhaseList ratios as on the monster page) */
function stageStats(id,ctx){
  const m=monsterEntry(id);if(!m||!m.en.template)return null;
  const {en,row:r}=m,t=en.template,lr=levelRowOf(ctx.hardLevelGroup,ctx.level);
  const hp=monsterStat(r,t,lr,'HPBase','HPModifyRatio','HPRatio',undefined,undefined,ctx);
  const tough=monsterStat(r,t,lr,'StanceBase','StanceModifyRatio','StanceRatio','StanceModifyValue',undefined,ctx);
  const spd=monsterStat(r,t,lr,'SpeedBase','SpeedModifyRatio','SpeedRatio',undefined,'SpeedModifyValue',ctx);
  const cfg=en.config&&S.configs.get(en.config),pm=paramMap(Object.assign({},en,{row:r}),null);
  const num=x=>x===undefined?undefined:typeof x==='number'?x:evaluate(x,pm);
  const phases=(cfg&&(cfg.d.PhaseList||[]).length?cfg.d.PhaseList:[{}]).map(p=>{
    const hr=p.PhaseMaxHPRatio===undefined?1:num(p.PhaseMaxHPRatio),sr=p.PhaseStanceRatio===undefined?1:num(p.PhaseStanceRatio);
    return {hp:hp&&hr!==undefined?hp.value*hr:undefined,tough:tough&&sr!==undefined?tough.value*sr:undefined,bars:p.PhaseStanceCount?num(p.PhaseStanceCount):t.StanceCount};
  });
  return {en,r,t,hp,tough,spd,phases,noLevel:!lr};
}
/* consecutive equal values are shown once with ×N */
function grouped(list,show,mark){
  /* an element (a value with a hover) is compared by its text and hover */
  const key=k=>k instanceof Element?k.textContent+'|'+(k.title||''):k;
  const out=[];list.forEach((x,i)=>{const k=show(x),m=mark?mark(x,i):null,last=out[out.length-1];if(last&&key(last.k)===key(k)&&!m&&!last.m)last.n++;else out.push({k,n:1,m})});
  return out.map((x,i)=>[i?' → ':'',x.k,x.m,x.n>1?h('span',{class:'mute'},' ×'+x.n):null]);
}
function stageMonsterLink(id,ctx,cls){
  const m=monsterEntry(id);if(!m)return h('span',{class:'missing',title:'Not in MonsterConfig'},'Monster '+id);
  const shared=sharedHP(asVariant(m.en,m.row)),corrosion=inStage(id,ctx);
  return [corrosionSign(corrosion),shared.length?h('span',{class:'linkhp',title:'Linked HP: main target of a DefineHPSharedGroup ('+uniqueBy(shared,x=>x.chain.join('>')).map(x=>x.chain.join(' → ')).join('; ')+')','aria-label':'Linked HP'},'\u{1F517} '):null,h('button',{class:['link',cls,nameClass(corrosion)].filter(Boolean).join(' '),title:'Monster ID '+id+' (opens with this stage’s values)',onclick:()=>{S.variant[m.en.key]=id;S.levels[m.en.key]=ctx.level;S.tab='overview';openEntity(m.en,ctx)}},nameOf(id))];
}
const eventOf=id=>S.ents.find(x=>x.group==='Battle Events'&&x.id===id);
function eventLink(id){
  const e=eventOf(id);
  return e?h('button',{class:'link',title:'Battle Event '+id,onclick:()=>openEntity(e)},e.label):h('span',{class:'missing',title:'Not in the Battle Event tables'},'Battle Event '+id);
}
/* Battle Events that a monster's own abilities create with a fixed ID */
/* opens the ability file that defines an ability, on its Abilities tab with that ability selected */
function abilityLink(name){
  const d=(S.defs.get(name)||[])[0],en=d&&S.ents.find(x=>x.group==='Ability files'&&x.file===d.file);
  if(!en)return h('span',{class:d?'mono':'missing',title:d?'Defined in '+d.file:'Not defined in the data folder'},name);
  return h('button',{class:'link',title:'Opens '+en.label+' on the Abilities tab',onclick:()=>{Object.assign(S,{sel:en,def:d,tab:'abilities',skillLevel:null,stageCtx:null,wantStage:null,mode:'viewer'});render();afterRender(()=>{$('main').scrollTop=0})}},name);
}
/* a MazeBuff; InBattleBindingKey names the ability it adds to the battle */
/* Places in a monster's own abilities (and the modifiers they add) that write a max HP property. Not calculated;
   only flagged. The phase comes from a "_P3_" or "Phase2HP"-style tag in the ability or modifier names, if there
   is one ("_Phase01", two digits, in skill names is a step of the skill, not a monster phase). */
const hpNote=x=>'An ability changes max HP ('+x.prop+'): '+x.chain.join(' → ')+(x.unsure?' (it is unclear whether this enemy or another one holds it)':'')+'; not included';
/* the "!" for one phase (phase number 1-based), or for changes with no known phase when phase is null */
const hpMark=(en,phase)=>{const l=hpChanges(en).filter(x=>x.phase===phase);return l.length?warnMark(l.map(hpNote)):null};
function buffBlock(id,note){
  const b=byKey('stageBuff','ID').get(id);
  if(!b)return h('div',{class:'buff small'},h('span',{class:'missing'},'Buff '+id),' (not in MazeBuff)');
  return h('div',{class:'buff'},imgEl(b.BuffIcon,'','icon'),h('b',null,gameName(b.BuffName)||'Buff '+id),h('span',{class:'mute small'},' '+id+(note?' · '+note:'')),textBody(b.BuffDesc,b.ParamList),
    b.InBattleBindingKey?h('div',{class:'small'},h('span',{class:'k'},'Ability: '),abilityLink(b.InBattleBindingKey)):null);
}
const elements=list=>(list||[]).length?array(list.map(elementName)):h('span',{class:'mute'},'none listed');
const eliteText=id=>{const e=eliteInfo(id);if(!e)return 'none';if(!e.row)return h('span',{class:'missing'},'group '+id+' (not found)');
  return ['HP × '+fmt(val(e.row.HPRatio))+', ATK × '+fmt(val(e.row.AttackRatio)),h('span',{class:'mute small'},' (group '+id+(e.table==='InfiniteEliteGroup'?', InfiniteEliteGroup':'')+')'),
    ['DefenceRatio','SpeedRatio','StanceRatio'].filter(k=>e.row[k]!==undefined&&Number(val(e.row[k]))!==1).map(k=>', '+k+' × '+fmt(val(e.row[k])))]};
/* the game's order (MONSTER_RANK in ui/ability.js): an Elite ranks below a LittleBoss */
const RANK_ORDER={BigBoss:5,LittleBoss:4,Elite:3,MinionLv2:2,Minion:1};
const rankOf=id=>{const m=monsterEntry(id);return m&&m.en.template?RANK_ORDER[m.en.template.Rank]||0:0};
/* the main enemy: _MainMonster if the stage names one (no endgame stage does); otherwise the highest-rank enemy of
   the last wave, but only when no other enemy in that wave has the same rank */
function mainEnemy(model){
  const all=model.waves.flatMap(w=>w.groups.flatMap(g=>g.monsters.map(id=>({id,w,g}))));
  const named=all.find(x=>model.mainIds.includes(x.id));if(named)return Object.assign(named,{why:'_MainMonster'});
  const w=model.waves[model.waves.length-1];if(!w)return null;
  const last=w.groups.flatMap(g=>g.monsters.map(id=>({id,w,g})));if(!last.length)return null;
  const top=Math.max(...last.map(x=>rankOf(x.id))),best=last.filter(x=>rankOf(x.id)===top);
  return best.length===1?Object.assign(best[0],{why:'the only highest-rank enemy in the last wave'}):null;
}
/* the address of the rotation page being built where its version matters (versionOn), else null */
let here=null;
/* from: the stage page's address, for "Back to stage"; group: the wave's monster group (infinite waves can have several, with their own elite group) */
const ctxFor=(model,title,w,g,from=here||stagePath())=>({title,stageId:model.id,level:model.level,hardLevelGroup:model.hardLevelGroup,elite:g?g.elite:model.elite,waveBonus:w&&w.bonus||null,wave:w&&w.n,group:w&&g?w.groups.indexOf(g):undefined,from});
/* The section of a stage page's address ("moc", 100). Until 2026-12-26 the permanent stages of Forgotten Hall were a part of Memory of Chaos: of an address of then
   (moc/100/15), or a page of the browser's history, it is the section that they are in now */
function modeAt(key,id){
  const sec=SECTIONS.find(x=>x.key===key);if(!sec||id===undefined||ENDGAME.filter(m=>m.type&&m.type===sec.type).length<2)return sec;
  const g=rows('chGroup').find(x=>x.GroupID===+id);return g&&g.ChallengeGroupType===sec.type?modeOf(g):sec;
}
/* a stage context from a link: what the stage page would have made, with a plainer title */
function ctxFromLink({stage,wave,group,from}){
  const model=stageModel(stage);if(model.missing)return null;
  const w=model.waves.find(x=>x.n===wave),g=w&&w.groups[group||0];
  const [key,id]=String(from||'').split('/'),sec=modeAt(key,id);
  return ctxFor(model,(sec?(sec.permanent?sec.of+': ':'')+sec.name+' · ':'')+'stage '+stage+(w?' · wave '+w.n:''),w,g,from||null);
}
/* weaknesses, toughness, SPD, HP per phase, RES of 40% or more and the first-action advance of one enemy in a stage */
function enemyFacts(id,ctx,note){
  const st=stageStats(id,ctx);if(!st)return [];
  const r=st.r,me=asVariant(st.en,r),facts=[];const f=(k,v)=>facts.push(h('div',null,h('span',{class:'k'},k+': '),v));
  f('Weaknesses',elements(r.StanceWeakList));
  f('Toughness',st.tough?grouped(st.phases,p=>p.tough===undefined?'?':((p.bars||1)>1?p.bars+' × ':'')+brief(String(Math.round(p.tough/3*100)/100),p.tough/3)):h('span',{class:'mute'},'none (no StanceBase)'));
  if(st.spd)f('SPD',stat3(st.spd.value));
  f('HP',[grouped(st.phases,p=>p.hp===undefined?'?':stat3(p.hp,true),(p,i)=>hpMark(me,i+1)),hpMark(me,null)]);
  {const c=inStage(id,ctx),line=c&&corrosionLine(c,st.en,id,ctx,st.phases);if(line)facts.push(line)}
  const res=(r.DamageTypeResistance||[]).filter(y=>Number(val(y.Value))>=0.4);
  if(res.length)f('RES 40% or more',h('span',null,res.map((y,i)=>[i?', ':'',elementName(y.DamageType),' ',percent(y.Value)])));
  /* the first action comes at InitialDelayRatio × base action value: 0.5 is shown as Initial AA: 50% (per the user) */
  const t=st.en&&st.en.template,idr=t&&t.InitialDelayRatio!==undefined?Number(val(t.InitialDelayRatio)):1;
  /* class add: an addition over the single-file viewer (ARCHITECTURE.md) */
  if(idr!==1&&idr>0)facts.push(h('div',{class:'add'},h('span',{class:'k'},(idr<1?'Initial AA':'Initial delay')+': '),fmt(Math.abs(1-idr)*100)+'%'));
  if(note&&st.phases.length>1)facts.unshift(h('div',{class:'small mute'},st.phases.length+' phases; toughness as displayed in game'));
  if(st.noLevel)facts.push(h('div',{class:'note small'},'No level row for Lv. '+ctx.level+' in hard level group '+ctx.hardLevelGroup+'; HP and speed leave out the level ratio.'));
  return facts;
}
/* each listed enemy with its count and stats in this stage, and below it what it summons and the Battle Events it
   creates; the main enemy comes first, centred, then the rest by rank */
function enemyEntries(ids,ctx,counts,main){
  const order=[],n=new Map();for(const id of ids){if(!n.has(id))order.push(id);n.set(id,(n.get(id)||0)+1)}
  order.sort((a,b)=>(main&&b===main.id)-(main&&a===main.id)||rankOf(b)-rankOf(a));
  return mapAll(order,id=>{
    const m=monsterEntry(id),rank=m&&m.en.template&&m.en.template.Rank,isMain=main&&id===main.id;
    const summons=m?(m.row.SummonIDList||[]):[],me=m&&asVariant(m.en,m.row),events=m?monsterEvents(me):[],characters=m?characterLinks(me):[];
    const facts=enemyFacts(id,ctx,true);
    return h('div',{class:isMain?'enemy boss':'enemy'},isMain?h('div',{class:'cap',title:main.why},'Main enemy'):null,
      h(isMain?'div':'span',{class:isMain?'bossname':''},m&&m.en.template?imgEl(m.en.template.RoundIconPath||m.en.template.IconPath,'',isMain?'portrait':'thumb'):null,stageMonsterLink(id,ctx),counts?h('b',null,' ×'+n.get(id)):null,rank?h('span',{class:'mute small'},' '+rank):null),
      facts.length?h('div',{class:'facts small'},facts):null,
      summons.length||events.length||characters.length?h('div',{class:'under small'},
        summons.length?h('div',null,h('span',{class:'k'},'Summons: '),summons.map((s,i)=>[i?', ':'',stageMonsterLink(s,ctx),summons.filter(x=>nameOf(x)===nameOf(s)).length>1?h('span',{class:'mute'},' '+s):null])):null,
        events.length?h('div',null,h('span',{class:'k'},'Battle Events: '),events.map((e,i)=>[i?', ':'',eventLink(e),events.filter(x=>(eventOf(x)||{}).label===(eventOf(e)||{}).label).length>1?h('span',{class:'mute add'},' '+e):null])):null,
        characters.length?h('div',{class:'add'},h('span',{class:'k'},'Turns a character into: '),characters):null):null);
  });
}
function waveBlock(model,w,title,main){
  const out=h('div',{class:'wave'},h('h4',null,'Wave '+w.n));
  const elites=uniqueBy(w.groups,g=>g.elite);
  for(const g of elites)out.append(h('div',{class:'small'},h('span',{class:'k'},'Elite ratio: '),eliteText(g.elite),g.fromStage&&w.infinite?h('span',{class:'mute'},' (from the stage)'):null));
  /* fixed waves set no limits in the data, so nothing is listed for them */
  if(w.infinite)out.append(h('div',{class:'small'},h('span',{class:'k'},'Max on field: '),String(w.maxField??'?'),h('span',{class:'k'},' · Max spawned from the list: '),String(w.maxSpawn??'?')));
  if(w.bonus)out.append(h('div',{class:'small'},h('span',{class:'k'},'Wave bonus: '),h('span',{class:'stagef'},'HP +'+fmt(w.bonus.hp*100)+'%, ATK +'+fmt(w.bonus.atk*100)+'%'),h('span',{class:'mute'},' (included in the stats; '),abilityLink(w.ability),h('span',{class:'mute'},')')));
  else if(w.ability)out.append(h('div',{class:'small'},h('span',{class:'k'},'Wave ability: '),abilityLink(w.ability),' ',h('span',{class:'mono'},'['+w.params.map(fmt).join(', ')+']'),h('span',{class:'mute'},' (not interpreted)')));
  if(w.missing)out.append(h('div',{class:'note small'},'Wave '+w.id+' is not in StageInfiniteWaveConfig.'));
  mapAll(w.groups,g=>{
    if(g.missing)out.append(h('div',{class:'note small'},'Monster group '+g.id+' is not in StageInfiniteMonsterGroup.'));
    out.append(...enemyEntries(g.monsters,ctxFor(model,title+' · wave '+w.n,w,g),true,main&&main.w===w&&main.g===g?main:null));
  });
  return out;
}
function stageBlock(id,title,shownBuffs){
  const model=stageModel(id);
  if(model.missing)return h('div',{class:'note small'},'Stage '+id+' is not in StageConfig.');
  const out=h('div');
  const name=gameName(model.row.StageName);
  out.append(h('div',{class:'small mute'},'Stage '+id+(name?' · '+name:'')));
  out.append(h('div',{class:'cap'},'Level'),h('div',null,h('b',null,'Lv. '+model.level),h('span',{class:'mute small'},' for all enemies · hard level group '+model.hardLevelGroup)));
  out.append(h('div',{class:'small'},h('span',{class:'k'},'Stage elite ratio: '),model.elite!==undefined?eliteText(model.elite):h('span',{class:'mute'},'none; set per wave')));
  if(model.binding&&!shownBuffs.has(model.binding))out.append(h('div',{class:'cap'},'Stage buff (_BindingMazeBuff)'),buffBlock(model.binding));
  const main=mainEnemy(model);
  if(model.events.length)out.append(h('div',{class:'small'},h('span',{class:'k'},'Stage Battle Events (_CreateBattleEvent): '),model.events.map((e,i)=>[i?', ':'',eventLink(e)])));
  /* abilities of the stage itself: the buffs of Caverns of Corrosion, and in a few old rotations (user, 2026-12-25: "any other stage battle events and buff") */
  if(model.abilities.length)out.append(h('div',{class:'small add'},h('span',{class:'k'},'Stage abilities (StageAbilityConfig): '),model.abilities.map((a,i)=>[i?', ':'',abilityLink(a)])));
  if(model.misplaced)out.append(h('div',{class:'mute small add'},'The current table has these waves under _CreateBattleEvent, the key of the Battle Events. No Battle Event has the ID '+model.cfg._StageInfiniteGroup+', but a group of waves has, so this is almost certainly a mistake in the table.'));
  if(model.infiniteMissing)out.append(h('div',{class:'note small'},'This stage uses StageInfiniteGroup '+model.cfg._StageInfiniteGroup+', which has no row in that table; its own MonsterList is not shown.'));
  out.append(...mapAll(model.waves,w=>waveBlock(model,w,title,main)));
  if(model.other.length)out.append(h('details',{class:'small'},h('summary',null,'Other stage settings ('+model.other.length+')'),h('div',{class:'mono'},model.other.map(([k,v])=>h('div',null,k+': '+v)))));
  /* music is a sound detail, so it follows the “Hide visual, sound, UI and timing details” box */
  if(model.cfg._BGM&&!S.hideFx)out.append(h('details',{class:'small'},h('summary',null,'Music (_BGM)'),h('div',{class:'mono'},model.cfg._BGM)));
  return out;
}
function nodeCard(node,shownBuffs){
  const out=h('div',{class:'node'},h('h3',null,node.title));
  if(node.elements)out.append(h('div',{class:'small'},h('span',{class:'k'},'Recommended elements: '),elements(node.elements)));
  if((node.buffs||[]).length)out.append(h('div',{class:'cap'},node.buffLabel||'Buffs: pick one'),...node.buffs.map(b=>buffBlock(b)));
  if((node.tags||[]).length)out.append(h('div',{class:'cap'},node.tagLabel||'Stage effects'),...node.tags.map(b=>buffBlock(b)));
  for(const id of node.events||[])out.append(stageBlock(id,node.ctxTitle||node.title,shownBuffs));
  if(!(node.events||[]).length)out.append(h('div',{class:'note small'},'No stage listed.'));
  return out;
}
/* rotation picker: previous / next wrap round; a list jumps directly, and a button to the current rotation (user, 2026-12-15) where
   there is one. current: {at: its place in the list, name: the button, why: its hover}; groupOf: for stages, the heading that one is under */
function rotationNav(list,at,label,onPick,current,groupOf){
  const go=i=>onPick(list[(i+list.length)%list.length]),option=(x,i)=>h('option',{value:i,selected:i===at},label(x)),heads=groupOf?[...new Set(list.map(groupOf))]:[];
  return h('div',{class:'rot'},h('button',{'aria-label':'Previous',onclick:()=>go(at-1)},'◀'),
    h('select',{'aria-label':groupOf||!current?'Stage':'Rotation',onchange:e=>onPick(list[+e.target.value])},heads.length>1?heads.map(g=>h('optgroup',{label:g||'Other'},list.map((x,i)=>groupOf(x)===g?option(x,i):null))):list.map(option)),
    h('button',{'aria-label':'Next',onclick:()=>go(at+1)},'▶'),
    current?h('button',{class:'add',disabled:at===current.at,title:current.why+': '+label(list[current.at]),onclick:()=>go(current.at)},current.name):null,
    h('span',{class:'mute small'},(at+1)+' of '+list.length));
}
/* When a rotation runs, in server time: from its mode's schedule table, or from ScheduleDataGlobal for the few that begin or end with an
   update. Global…Time is one moment for every server, and where it is there, it is the real one */
function scheduleOf(g){
  const s=byKey('schedule','ID').get(g.ScheduleDataID)||byKey('scheduleGlobal','ID').get(g.GlobalScheduleID);
  return s?{begin:s.GlobalBeginTime||s.BeginTime,end:s.GlobalEndTime||s.EndTime}:null;
}
/* whether a rotation runs now; Anomaly Arbitration's newest always does. One that the current files no longer have is over, whatever its dates
   say: the game has replaced its mode (user, 2026-12-23: 5.0 does that to Pure Fiction) */
function isRunning(section,id){
  const all=rows(section==='aa'?'peakGroup':'chGroup'),g=all.find(x=>(x.GroupID??x.ID)===id);if(!g||keptFrom(g.__file))return false;
  if(section==='aa')return id===Math.max(...all.map(x=>x.ID));
  const s=scheduleOf(g),now=nowText();
  return !!s&&s.begin<=now&&now<s.end;
}
/* A rotation that was never in the game, by its dates: [in a word, why], or null. The user, 2026-12-26: "it's fine to leave these in but they should be marked".
   Either it was over before the game came out, or it is far in the future (2033), although rotations with higher numbers are over already. list: all of its mode.
   The date of the launch is not in the game's data */
const LAUNCH='2023-04-26';
function neverRan(g,list){
  const s=scheduleOf(g),now=nowText();if(!s)return null;
  if(s.end<=LAUNCH)return ['before the launch','Its dates are from before the game came out ('+LAUNCH+'): it may have run in the beta, but never in the released game.'];
  if(s.begin>now&&list.some(x=>{const t=x.GroupID>g.GroupID&&scheduleOf(x);return t&&t.end<=now}))return ['never runs','Its dates are in '+s.begin.slice(0,4)+', but rotations with higher numbers are already over, so it was skipped and will never run.'];
  return null;
}
/* The version whose values a rotation shows (core/endgame.js), laid over the tables from here on: S.old. wanted: from an address, else
   the default. {r: the rotation with its versions, v: the one shown or null for the current values, id: its name in an address}, or
   null for a rotation in which nothing was different */
function versionOn(section,group,wanted){
  const r=rotationOf(section,group);if(!r)return null;
  const v=pickVersion(r,wanted,()=>isRunning(section,group));
  S.old=v?oldValues(r,v):null;
  return {r,v,id:v?versionId(v):CURRENT};
}
/* the same for an enemy opened from a stage page: from is that page's address, "aa/2/normal/3.7"; without a version the current values */
function versionFrom(from){
  const [section,group,diff,wanted]=String(from||'').split('/');
  return diff===undefined||farmKind(section)?null:versionOn(section,+group,wanted||CURRENT);
}
/* another variant picked on the page of an enemy: neither in the wave nor summoned there, so the rotation's versions say nothing about it */
function otherVariant(en,ctx){
  const w=(stageModel(ctx.stageId).waves||[]).find(x=>x.n===ctx.wave),g=w&&w.groups[ctx.group||0];if(!g)return false;
  const there=new Set(g.monsters);for(const id of there){const m=monsterEntry(id);for(const s of m&&m.row.SummonIDList||[])there.add(s)}
  return !there.has(en.row.MonsterID)&&en.variants.some(r=>there.has(r.MonsterID));
}
const nowText=()=>{const d=new Date(),p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+' '+p(d.getHours())+':'+p(d.getMinutes())+':00'};
function diffButtons(list,current,set){
  return h('div',{class:'row versions',role:'group','aria-label':'Difficulty'},list.map(([k,l])=>h('button',{class:k===current?'on':'','aria-pressed':String(k===current),onclick:()=>set(k)},l)));
}
/* the extra mode of a rotation (Starward in Apocalyptic Shadow), read by value shape: its ID is the group's TierceID */
function tierceOf(g){
  if(!g.TierceID)return null;
  const row=rows('chTierce').find(x=>Object.values(x).includes(g.TierceID));if(!row)return null;
  const v=Object.values(row),mazes=byKey('chMaze','ID'),stages=byKey('stage','StageID');
  const pre=v.find(x=>typeof x==='number'&&x!==g.TierceID&&mazes.has(x));
  const arrays=v.filter(x=>Array.isArray(x)&&x.length&&x.every(y=>typeof y==='number'));
  /* the stage list is the array of stage IDs; the monster preview list holds template IDs that are not stages */
  const events=arrays.find(a=>a.every(y=>stages.has(y))&&a.every(y=>!byKey('monsterTemplate','MonsterTemplateID').has(y)));
  const dmg=v.find(x=>Array.isArray(x)&&x.length&&x.every(y=>typeof y==='string'));
  return {id:g.TierceID,pre,events:events||[],elements:dmg,row};
}
/* a rotation's floors or difficulties in order, with their names */
const mazesOf=(g,sec)=>rows('chMaze').filter(m=>m.GroupID===g.GroupID).sort((a,b)=>(a.Floor??0)-(b.Floor??0)||a.ID-b.ID).map((maze,i)=>({maze,label:sec.permanent&&gameName(maze.Name)||(sec.type==='Memory'?'Floor ':'Difficulty ')+(maze.Floor??i+1)}));
function challengePage(sec){
  const groups=rows('chGroup').filter(g=>modeOf(g)===sec).sort((a,b)=>a.GroupID-b.GroupID);
  if(!groups.length)return h('div',{class:'note'},'No '+sec.name+' groups in the data folder. They come from '+STAGE_FILES+'.');
  const now=nowText();
  /* default, and where the button leads: the rotation running now ("Current"); without one, as the data is too old or the mode is no longer in the
     game, the newest that has started ("Newest"). Permanent stages have no such button and begin with the first */
  const started=groups.filter(g=>{const s=scheduleOf(g);return s&&s.begin<=now}),running=started.filter(g=>isRunning(sec.key,g.GroupID));
  const today=sec.permanent?groups[0]:running[running.length-1]||started[started.length-1]||groups[groups.length-1];
  let g=groups.find(x=>x.GroupID===S.stageNav.group[sec.key])||today;
  const at=groups.indexOf(g),s=scheduleOf(g),key=sec.key+':'+g.GroupID,version=versionOn(sec.key,g.GroupID,S.stageNav.version[key]);
  const never=neverRan(g,groups),mark=x=>{const n=neverRan(x,groups);return n?' – '+n[0]:''};if(S.old)g=S.old.row('chGroup',g);
  const out=h('div',null,rotationNav(groups,at,x=>(gameName(x.GroupName)||'Group '+x.GroupID)+' ('+x.GroupID+')'+mark(x),x=>{S.stageNav.group[sec.key]=x.GroupID;render()},
    sec.permanent?null:{at:groups.indexOf(today),...(running.length?{name:'Current',why:'The rotation running now'}:{name:'Newest',why:'No rotation in the data is running now; the newest that has started'})}));
  out.append(h('h3',null,gameName(g.GroupName)||'Group '+g.GroupID),h('div',{class:'small mute'},'Group '+g.GroupID+(s?' · '+s.begin.slice(0,10)+' to '+s.end.slice(0,10)+(isRunning(sec.key,g.GroupID)?' · current':never?' · '+never[0]:s.begin>now&&!keptFrom(g.__file)?' · upcoming':''):sec.permanent?' · permanent':' · no schedule')));
  const kept=keptNote(keptFrom(g.__file));if(kept)out.append(kept);if(never)out.append(h('p',{class:'note add'},never[1]));
  const named=mazesOf(g,sec),mazes=named.map(x=>x.maze);
  if(!mazes.length)return out.append(h('div',{class:'note'},'No stages for this group in the maze tables.')),out;
  const m=mazes.find(x=>x.ID===S.stageNav.diff[key])||mazes[mazes.length-1];
  here=version&&[sec.key,g.GroupID,m.ID,version.id].join('/');
  out.append(...versionRow(version,sec.key,g.GroupID,m.ID));
  out.append(diffButtons(named.map(x=>[x.maze.ID,x.label]),m.ID,id=>{S.stageNav.diff[key]=id;render()}));
  const extra=byKey('chGroupExtra','GroupID').get(g.GroupID)||{},mazeExtra=byKey('chMazeExtra','ID').get(m.ID)||{},tierce=tierceOf(g);
  const shown=new Set();
  /* buffs that hold for every stage of this difficulty */
  const common=h('div');
  if(m.MazeBuffID){shown.add(m.MazeBuffID);common.append(h('div',{class:'cap'},'All stages'),buffBlock(m.MazeBuffID))}
  if(g.MazeBuffID&&g.MazeBuffID!==m.MazeBuffID)common.append(h('div',{class:'small mute'},'The group also names buff '+g.MazeBuffID+' (MazeBuffID), which these stages do not bind.'));
  if(sec.key==='pf'){
    if((extra.SubMazeBuffList||[]).length)common.append(h('div',{class:'cap'},'Active in all 3 stages (SubMazeBuffList)'),...extra.SubMazeBuffList.map(b=>buffBlock(b)));
  }
  if(Object.keys(mazeExtra).length>1)common.append(h('div',{class:'small mute'},Object.entries(mazeExtra).filter(([k])=>!/^(ID|__file)$/.test(k)&&!/^MonsterID\d$/.test(k)).map(([k,v])=>k+': '+JSON.stringify(v,ownHash)).join(' · ')));
  out.append(common);
  /* Apocalyptic Shadow lists buffs per node; Pure Fiction has one BuffList, and one of it is picked in each node */
  const nodeBuffs=n=>sec.key==='as'?extra['BuffList'+n]||[]:sec.key==='pf'?extra.BuffList||[]:[];
  const nodes=[1,2].filter(n=>(m['EventIDList'+n]||[]).length).map(n=>({title:'Node '+n,ctxTitle:(sec.permanent?sec.of+': ':sec.name+' ')+(gameName(m.Name)||'')+' · node '+n,events:m['EventIDList'+n],elements:m['DamageType'+n],buffs:nodeBuffs(n)}));
  if(tierce&&tierce.pre===m.ID)nodes.push({title:'Node 3 · Starward',ctxTitle:sec.name+' '+(gameName(g.GroupName)||'')+' · Starward',events:tierce.events,elements:tierce.elements,buffs:nodeBuffs(3)});
  out.append(h('div',{class:'nodes'},mapAll(nodes,n=>nodeCard(n,shown))));
  out.append(h('details',{class:'small'},h('summary',null,'Raw rows'),h('pre',null,JSON.stringify({group:g,groupExtra:extra,maze:m,mazeExtra,tierce:tierce&&tierce.row},(k,v)=>k==='__file'?undefined:ownHash(k,v),2))));
  return out;
}
function peakPage(){
  const groups=[...rows('peakGroup')].sort((a,b)=>a.ID-b.ID);
  if(!groups.length)return h('div',{class:'note'},'No Anomaly Arbitration groups in the data folder. They come from ChallengePeakGroupConfig, ChallengePeakConfig and ChallengePeakBossConfig.');
  /* no schedule table is known, so the highest ID is the default; it is the current one, as each runs for one patch (user, 2026-12-15) */
  let g=groups.find(x=>x.ID===S.stageNav.group.aa)||groups[groups.length-1];const at=groups.indexOf(g),runs=isRunning('aa',groups[groups.length-1].ID);
  const out=h('div',null,rotationNav(groups,at,x=>(gameName(x.Title)||'Group '+x.ID)+' ('+x.ID+')',x=>{S.stageNav.group.aa=x.ID;render()},
    {at:groups.length-1,...(runs?{name:'Current',why:'Each runs for one patch, so the newest is the current one'}:{name:'Newest',why:'The files of the current version no longer have this mode; the newest there was'})}));
  out.append(h('h3',null,gameName(g.Title)||'Group '+g.ID),h('div',{class:'small mute'},'Group '+g.ID+' · each runs for one patch; there is no schedule table, so the newest ID is shown first'));
  const kept=keptNote(keptFrom(g.__file));if(kept)out.append(kept);
  /* in-game names: Knight (I/II/III), King in Check, King in Check: Plight; the normal King is the default */
  const mode=S.stageNav.diff['aa:'+g.ID]||'normal';
  const version=versionOn('aa',g.ID,S.stageNav.version['aa:'+g.ID]);if(S.old)g=S.old.row('peakGroup',g);
  here=version&&['aa',g.ID,mode,version.id].join('/');
  out.append(...versionRow(version,'aa',g.ID,mode));
  const kingName=gameName(byKey('peakLevel','ID').get(g.BossLevelID)?.Title)||'King',plightName=gameName(byKey('peakBoss','ID').get(g.BossLevelID)?.HardTitle)||kingName+': Plight';
  out.append(diffButtons([['normal',kingName],['plight',plightName]],mode,k=>{S.stageNav.diff['aa:'+g.ID]=k;render()}));
  const lv=byKey('peakLevel','ID'),boss=byKey('peakBoss','ID').get(g.BossLevelID)||{},king=lv.get(g.BossLevelID)||{},shown=new Set();
  const nodes=(g.PreLevelIDList||[]).map((id,i)=>{const r=lv.get(id)||{};return {title:gameName(r.Title)||'Knight '+(i+1),events:r.EventIDList,elements:r.DamageType,tags:r.TagList,tagLabel:'Stage effects (TagList)'}});
  if(mode==='plight')nodes.push({title:plightName,events:boss.HardEventIDList,elements:king.DamageType,tags:boss.HardTagList,tagLabel:'Stage effects (HardTagList)',buffs:boss.BuffList,buffLabel:'Buffs: pick one (BuffList)'});
  else nodes.push({title:kingName,events:king.EventIDList,elements:king.DamageType,tags:king.TagList,tagLabel:'Stage effects (TagList)',buffs:boss.BuffList,buffLabel:'Buffs: pick one (BuffList)'});
  for(const n of nodes)n.ctxTitle='Anomaly Arbitration '+(gameName(g.Title)||g.ID)+' · '+n.title;
  /* the Plight King's level can stand alone in its hard level group: group 3 goes from 1 to 100 and has a 120 */
  const plight=(boss.HardEventIDList||[]).length?stageModel(boss.HardEventIDList[0]):{},under=rows('hardLevel').filter(r=>r.HardLevelGroup===plight.hardLevelGroup&&r.Level<plight.level).map(r=>r.Level).sort((a,b)=>a-b),top=under[under.length-1];
  out.append(h('div',{class:'small mute'},'Both Kings share the pickable buffs; their stage effects differ (Plight has the stronger “+” versions).'+(top&&plight.level-top>1&&levelRowOf(plight.hardLevelGroup,plight.level)?' Hard level group '+plight.hardLevelGroup+' has levels '+under[0]+'–'+top+' and a single Lv. '+plight.level+' row, which the Plight King uses.':'')));
  out.append(h('div',{class:'nodes'},mapAll(nodes,n=>nodeCard(n,shown))));
  out.append(h('details',{class:'small'},h('summary',null,'Raw rows'),h('pre',null,JSON.stringify({group:g,knights:(g.PreLevelIDList||[]).map(id=>lv.get(id)),king,boss},(k,v)=>k==='__file'||/Path|PathList/.test(k)?undefined:ownHash(k,v),2))));
  return out;
}
/* leads an address from before that change (modeAt) to its section. Before the page is built: what the address bar shows follows by itself */
function toItsMode(){
  const n=S.stageNav,key=n.section,id=n.group[key],mode=modeAt(key,id);if(!mode||mode.key===key)return;
  const [from,to]=[key,mode.key].map(k=>k+':'+id);
  n.section=mode.key;n.group[mode.key]=id;if(n.diff[from]!==undefined)n.diff[to]=n.diff[from];
  delete n.group[key];delete n.diff[from];delete n.version[from];afterRender(renderStageList);
}
/* the tabs of Forgotten Hall, one for each of its two sections (the user's choice among two looks); the permanent stages stand first */
function modeTabs(sec){
  const l=ENDGAME.filter(m=>m.of&&m.of===sec.of).sort((a,b)=>!!b.permanent-!!a.permanent);if(l.length<2)return null;
  return h('div',{class:'tabs add',role:'tablist'},l.map(m=>h('button',{class:m===sec?'on':'',role:'tab','aria-selected':String(m===sec),onclick:()=>{S.stageNav.section=m.key;render()}},m.name)));
}
function stagesPage(){
  toItsMode();const sec=SECTIONS.find(x=>x.key===S.stageNav.section)||SECTIONS[0];
  if(!rows('stage').length)return h('div',null,h('h2',null,sec.of||sec.name),h('div',{class:'note'},'StageConfig and the mode tables are not in the data folder: '+STAGE_FILES+'.'));
  here=null;const page=farmKind(sec.key)?farmPage(sec):sec.key==='aa'?peakPage():challengePage(sec);
  return h('div',null,h('h2',null,sec.of||sec.name),modeTabs(sec),h('div',{class:'small mute'},'Click an enemy to open it with this stage’s level and multipliers.'),
    h('label',{class:'small'},h('input',{type:'checkbox',checked:S.hideFx,onchange:e=>{S.hideFx=e.target.checked;render()}}),' Hide visual, sound, UI and timing details'),page);
}
/* shown on a monster page opened from a stage. version: versionFrom; en: the enemy as shown */
function stageBanner(version,en){
  const c=S.stageCtx;if(!c)return null;
  return h('div',{class:'stagebanner'},h('div',null,'Opened from ',h('b',null,c.title),'. ',h('span',{class:'stagef'},'Coloured'),' numbers come from the stage.'),
    h('div',{class:'small'},'Stage '+c.stageId+' · Lv. '+c.level+' (hard level group '+c.hardLevelGroup+') · elite ratio: ',c.elite!==undefined?eliteText(c.elite):'none',
      c.waveBonus?[' · wave ability: ',h('span',{class:'stagef'},'HP +'+fmt(c.waveBonus.hp*100)+'%, ATK +'+fmt(c.waveBonus.atk*100)+'%')]:null),
    versionBanner(version,c,en),
    h('div',{class:'row'},h('button',{onclick:()=>openStagePath(c.from)},'Back to stage'),h('button',{title:'Shows the monster’s own values and removes the stage from the address',onclick:()=>{S.stageCtx=null;render()}},'Show without stage')));
}

export {ctxFromLink, ENDGAME, SECTIONS, LISTS, STAGE_FILES, renderStageList, stageData, WAVE_BONUS, HANDLED_DATA, stageModel, monsterEntry, nameOf, levelRowOf, stageStats, grouped, stageMonsterLink, eventLink, abilityLink, hpNote, hpMark, buffBlock, elements, eliteText, RANK_ORDER, rankOf, mainEnemy, ctxFor, enemyFacts, enemyEntries, waveBlock, stageBlock, nodeCard, rotationNav, nowText, diffButtons, mazesOf, tierceOf, versionFrom, otherVariant, challengePage, peakPage, stagesPage, stageBanner};
