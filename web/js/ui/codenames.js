/* The page Mechanics: Names for the Code (user, 2026-12-27: "names for the code i meant add this to the mechanics too"). What it shows is collected by the
   build: core/codenames.js. A name, setting or call that is not in the lists here, as of a later version, is shown all the same, only without a text */
import {S} from '../core/state.js';
import {need} from '../core/remote.js';
import {stem} from '../core/decode.js';
import {h} from './dom.js';
import {ELEMENT} from './format.js';
import {folded, showDef} from './ability.js';
import {mechanicLink} from './mechanics.js';
import {openEntity} from './text.js';

/* names break at their parts */
const parts=n=>typeof n==='string'?n.split('_').flatMap((p,i)=>i?['_',h('wbr'),p]:[p]):n,mono=x=>h('span',{class:'mono'},parts(x)),mute=(...x)=>h('span',{class:'mute'},x),lost=(...x)=>h('span',{class:'missing'},x);
const listed=l=>l.map((x,i)=>[i?', ':'',x]),and=l=>l.map((x,i)=>[i?i===l.length-1?' and ':', ':'',x]),plural=(n,one,more)=>n.toLocaleString('en-US')+' '+(n===1?one:more||one+'s');
const LOST=()=>lost('not known: this version of the file has it in a form that the site can’t read');
/* what nothing uses. Without ability files, or for a condition of stages without StageConfig, nobody can say so (set by the page) */
let noDefs=false,noStages=false;
const NONE=(event)=>mute(noDefs||event&&noStages?'not known':'nothing in the files');

/* ----- what the names are for ----- */
/* by the key in the setting, or by the name where there is none. [text, true]: seen in how the files use it; else it is only the key that says so. Each text
   stands on its own: a name that comes into use moves up in its table, so none may lean on the row before it (user, 2026-12-27, on “The same, when a character is
   knocked down”: "don't put things that reference other entries like this it makes no sense in general, especially if new data comes in") */
const WHAT={
  KeyHashShield:['How strong the shield is that an effect gives',true],KeyHashCurrentShield:['What is left of the shield that an effect gives',true],KeyHashCommonResistanced:['Resistance of a shield itself to all DMG'],
  KeyBlockValue:['What is left of a block that takes DMG off all allies, such as Pearl’s Repellency',true],KeyBlockPercent:['Which part of the DMG a block for all allies takes off'],
  KeyHashMaxValue:['How strong a block of one unit is at first, such as “Blood-Brain Barrier”',true],KeyHashCurrentValue:['What is left of a block of one unit, such as “Blood-Brain Barrier”',true],KeyHashStyle:['The look of a block of one unit'],
  KeyHashElationEchoPoint:['Certified Banger',true],
  '@CurrentHP':['Current HP',true],'@MaxHP':['Max HP',true],'@ChangeValue':['How much HP has just changed; a loss is negative',true],
  '@CurrentSP':['Current Energy'],'@MaxSP':['Max Energy'],'@CurrentSpecialSP':['Current points of a character that has a kind of its own in place of Energy'],'@MaxSpecialSP':['Max points of a character that has a kind of its own in place of Energy'],
  _StanceLock:['How many effects keep the unit’s Toughness from being reduced',true],
  ScepterID:['The ID of a Scepter',true],ScepterActiveUnitTriggerCount:['How often a Component of a Scepter has been triggered'],MagicUnitLevel:['The level of a Component of a Scepter',true],MagicUnitIndex:['The place of a Component in its Scepter'],
  MonsterBossTag:['A tag for the boss of a stage',true],AutoFightCustomize_BP:['A setting of autoplay for Skill Points'],AutoFightCustomize_UltraSkill:['A setting of autoplay for Ultimates'],
  PerformanceIDTag:['Which scene of a story is played',true],PerformanceTypeTag:['Which kind of scene of a story is played',true],PerformanceInstanceGuidTag:['The number of a scene of a story while it is played'],
  LevelSpecialWinEvent:['An ability ends the fight as won',true],LevelBattleQuitEvent:['The player leaves the fight',true],LevelWinEvent:['The fight is won'],LevelLoseEvent:['The fight is lost'],
  PlayerTeamReviveStartEvent:['The team is revived'],PlayerTeamReviveFailedEvent:['The team can’t be revived'],LastKillStartEvent:['The last kill of a fight begins'],
  UltraKillFinalMonsterOfWave:['An Ultimate defeats the last enemy of a wave'],KillFinalMonsterOfStage:['The last enemy of a stage is defeated'],AllEnemyDeadButWaveContinue:['All enemies are defeated, but the wave goes on: the camera goes back to normal'],
  ShowDefaultCameraAfterTimeline:['An animation has ended: the camera goes back to normal',true],ShowDefaultCameraAfterTimelineOnAvatarDying:['A character was knocked down, and the animation of it has ended: the camera goes back to normal'],
  MainCharacterID:['The Trailblazer: the ID that stands for all versions of them',true],StoryPlayerBoyID:['The male Trailblazer in scenes of the story',true],StoryPlayerGirlID:['The female Trailblazer in scenes of the story',true],
  MainMonsterUniqueName:['The main enemy of a fight'],NpcMonsterInvasionCommonAbility:['What contaminated enemies have on the map (Voracity)',true],SkillComboValueDeltaHash:['Points of each skill for a combo counter'],
  ActivitySummon_Challenge_JunkDead:['How many minicans were defeated',true],ActivitySummon_Challenge_JunkSummon:['How many minicans were summoned',true],ActivitySummon_Challenge_JunkScale:['The size of a minican',true],
  ActivitySummon_Challenge_NormalBombTimes:['How often a normal bomb went off'],ActivitySummon_Challenge_BonusBombTimes:['How often a bonus bomb went off'],ActivitySummon_Challenge_Delay:['A delay; of what, the name does not say']};
const SHIELD=/^KeyHash(Physical|Fire|Ice|Thunder|Wind|Quantum|Imaginary)(Damage)?Resistance/;
const whatOf=x=>{const m=SHIELD.exec(x.key||''),k=[x.key,x.name,x.set].find(k=>k&&Object.hasOwn(WHAT,k)),w=k?WHAT[k]:m?['Resistance of a shield itself to '+ELEMENT[m[1]]+' DMG']:null;return w?[w[0],'.',w[1]?null:mute(' (by its '+(x.key||x.set?'key':'name')+')')]:mute('not known')};
const TITLE={ShieldConstKeys:'Shields',TeamBlockConstKeys:'Blocks for all allies',SingleBlockConstKeys:'Blocks of one unit',ElationConstKeys:'Elation',GlobalAliasLookup:'Values that any formula can read',
  AllCharacterDynamicValues:'Values that every unit has',RogueMagicConstDynamicValueKeys:'Unknowable Domain',ConstKeys:'Tags and other names'},ORDER=Object.keys(TITLE);
/* events by the kind of their stages; the name is in ActivityPanel */
const EVENTS={SummonActivity:'Trailblaze: Friendship Is Magic!'};
const CALL={DOT:'All DoTs deal DMG',DOT_Burn:'Burn deals DMG',DOT_Electric:'Shock deals DMG',DOT_Poison:'Wind Shear deals DMG',DOT_Bleed:'Bleed deals DMG',DOT_Entangle:'Entanglement deals DMG',
  InfiniteRefresh:'New enemies come into a fight in which they keep coming, as in Pure Fiction',InfiniteDoSummon:'An enemy calls more enemies into a fight in which new ones keep coming, as in Pure Fiction',MonsterChangePhaseTriggerBegin:'An enemy is about to go into its next phase',MonsterChangePhaseTrigger:'An enemy goes into its next phase',
  BattleScoreChange:'The score of the fight changes',RogueMagicDelayUnit:'A delayed attack of a Component strikes (Unknowable Domain)',SetBossPluralityHP:'A boss gets several HP bars',BattleBGMStateChange:'The music changes',TargetStancePreshow:'The Toughness DMG on a target is previewed'};

/* ----- who uses them ----- */
const KINDS=[['ability','ability','abilities'],['modifier','effect'],['template','task list']];
/* definitions by their names: up to three stand open, more are in a box. Two of one name are told apart by their files */
function defs(list,key,label){
  const l=(list||[]).map(i=>S.index.all[i]).filter(Boolean).sort((a,b)=>a.name.localeCompare(b.name)||a.file.localeCompare(b.file)),twice=new Set(l.map(d=>d.name).filter((n,i,a)=>a.indexOf(n)!==i));
  if(!l.length)return null;
  const link=d=>[h('button',{class:'link',title:d.file,onclick:()=>showDef(d)},parts(d.name)),twice.has(d.name)?mute(' ('+stem(d.file)+')'):null];
  if(l.length<=3)return h('div',{class:'small'},label?mute(label+' '):null,l.map(d=>h('div',{class:'mono'},link(d))));
  return folded('cn-'+key,(label?label+' ':'')+and(KINDS.map(([k,one,more])=>[l.filter(d=>d.kind===k).length,one,more]).filter(([n])=>n).map(([n,one,more])=>plural(n,one,more))).flat().join(''),()=>h('ul',{class:'ailist small mono'},l.map(d=>h('li',null,link(d)))));
}
const files=l=>l&&l.length?h('div',{class:'small mono'},listed(l)):null,PROGRAM=does=>[NONE(),': the game’s program '+does+' it'];
/* read, but set by nothing: then it is the program that sets it. Not so for the names of ConstKeys, where it can be a tag that nobody has */
function setCell(x,key,does){
  const l=[defs(x.sets,key+'-set'),files((x.files||{}).sets),x.units?h('div',{class:'small'},'In the config of ',listed(x.units.map(mono))):null].filter(Boolean);
  return l.length?l:does&&(x.reads||x.stat||(x.files||{}).reads)?PROGRAM(does):NONE();
}
function readCell(x,key){
  const st=x.stages,l=[defs(x.reads,key+'-read'),files((x.files||{}).reads),st?h('div',{class:'small'},and([st.win?'the win condition of '+plural(st.win,'stage'):null,st.lose?'the lose condition of '+plural(st.lose,'stage'):null].filter(Boolean))):null].filter(Boolean);
  return l.length?l:NONE(isEvent(x));
}
/* effects that have it among their own values from the start; the same word as a stat, as a mark of effects, or anywhere else */
const more=(x,key)=>[defs(x.has,key+'-own','Declared by'),defs(x.stat,key+'-stat','Also a stat, used by'),defs(x.marked,key+'-has','Also a mark, on'),defs(x.mark,key+'-mark','As a mark, asked for or used by'),defs(x.other,key+'-other','Also named in')];
const unitedDefs=x=>[...new Set(['sets','reads','has','other','stat','mark','marked'].flatMap(w=>x[w]||[]))];

const table=(head,cls,...rows)=>h('table',{class:'aitable ordertable '+cls},h('tr',{class:'aphead'},head.map(t=>h('th',null,t))),rows);
const cells=(head,...c)=>h('tr',null,c.map((x,i)=>h('td',i?{'data-head':head[i]}:null,x)));
const part=(n,title)=>h('tr',{class:'cwpart'},h('td',{colspan:String(n)},h('b',null,title)));
/* the name, and below it the key in the file; one that nobody knows is a number */
const nameCell=x=>[h('div',{class:'mono'},/^-?\d+$/.test(x.name)?mute(x.name):parts(x.name)),x.key?h('div',{class:'small mono mute'},parts(x.key)):null,/^-?\d+$/.test(x.name)?h('div',{class:'small mute'},'the number (hash) of a name that is not known'):null];

const HEAD=['Name','What it is for','Set by','Read by'],EVENT=['Name','When','Sent by','Waited for by'],REACT=['Call','Effects that it reaches','Effects that react','Called by'],USED=['Name','What it is for','Used by'];
const isEvent=x=>/^(Stage|Level)_/.test(x.name||'');
const row=(x,head,does)=>x.unread?cells(head,mono(x.key),LOST(),'',''):cells(head,nameCell(x),[h('div',null,whatOf(x)),more(x,x.name)],setCell(x,x.name,does),readCell(x,x.name));
/* those in use first, then as they are listed in WHAT (declared values are in the order of their numbers in the file), and last a number without a name */
const USES=['sets','reads','has','stat','mark','marked','units','files','stages'],listedAt=x=>{const i=Object.keys(WHAT).indexOf(x.name);return i<0?1e3:i};
const inUse=l=>[...l].sort((a,b)=>USES.some(w=>b[w])-USES.some(w=>a[w])||/^-?\d+$/.test(a.name)-/^-?\d+$/.test(b.name)||listedAt(a)-listedAt(b));
function values(x){
  const at=g=>{const i=ORDER.indexOf(g.set);return i<0?ORDER.length:i},l=x.groups.map(g=>({...g,list:g.list.filter(y=>!isEvent(y))})).filter(g=>g.list.length||g.unread).sort((a,b)=>at(a)-at(b));
  return table(HEAD,'nametable',l.map(g=>[part(4,TITLE[g.set]||mono(g.set)),g.unread?h('tr',null,h('td',{colspan:'4'},LOST())):null,(g.list.some(y=>y.key)?g.list:inUse(g.list)).map(y=>row(y,HEAD,g.set==='ConstKeys'?null:'sets'))]));
}
const events=x=>table(EVENT,'nametable',inUse(x.groups.flatMap(g=>g.list.filter(isEvent))).map(y=>row(y,EVENT,'sends')));
function calls(x){
  if(!x.calls)return h('p',null,lost('not known: this version of the file has no list of them, or in a form that the site can’t read'));
  const some=(l,key,none)=>l===undefined?noDefs?NONE():lost('not known: no ability file has calls in a form that the site can read'):defs(l,key)||none||NONE();
  return table(REACT,'nametable',x.calls.map((c,i)=>c.unread?cells(REACT,c.no===undefined?'?':String(c.no),LOST(),'',''):
    cells(REACT,[h('div',null,Object.hasOwn(CALL,c.name||'')?[CALL[c.name],'.',(c.reacts||[]).length||(c.callers||[]).length?null:mute(' (by its name)')]:mute('not known')),h('div',{class:'small mono mute'},(c.name||'')+' ('+c.no+')')],h('div',{class:'small'},'With the mark'+(c.marks.length>1?'s ':' '),and(c.marks.map(mono))),some(c.reacts,'call'+i+'-react'),some(c.callers,'call'+i+'-from',(c.reacts||[]).length?PROGRAM('does'):null))));
}
/* used by files that the site does not have */
const OFF_SITE={StoryPlayerBoyID:'Scripts of the story, which are not on this site',StoryPlayerGirlID:'Scripts of the story, which are not on this site'};
/* the versions of a character whose ID is a setting; those with one name together, as the two Trailblazers of a Path */
function versions(y,noTable){
  if(noTable)return lost('MultiplePathAvatarConfig is not in the data folder, so it is not known which characters it stands for');
  const by=new Map();for(const id of y.versions||[]){const e=S.ents.find(e=>e.group==='Characters'&&e.id===id),k=e?e.label:'Not on this site';if(!by.has(k))by.set(k,[]);by.get(k).push(e?h('button',{class:'link',onclick:()=>openEntity(e)},String(id)):String(id))}
  return by.size?h('div',{class:'small'},'The ',mono('BaseAvatarID'),' of these characters:',[...by].map(([k,l])=>h('div',null,k+': ',listed(l)))):NONE();
}
function others(x){
  const use=(y,key)=>{const l=[y.def!==undefined?defs([y.def],key,'It is this ability:'):null,y.columns?h('div',{class:'small'},'A column of ',listed(y.columns.map(mono)),unitedDefs(y).length||noDefs?'':'. Nothing in the files reads it'):null,defs(unitedDefs(y),key+'-use'),OFF_SITE[y.set]?h('div',{class:'small'},OFF_SITE[y.set]):null].filter(Boolean);return l.length?l:NONE()};
  const line=y=>y.unread?cells(USED,mono(y.set),LOST(),''):y.id!==undefined?cells(USED,[h('div',{class:'mono'},String(y.id)),h('div',{class:'small mono mute'},parts(y.set))],whatOf(y),versions(y,x.noVersions.length)):cells(USED,nameCell({...y,key:y.key||y.set}),whatOf(y),use(y,y.name));
  return table(USED,'usedtable',x.single.map(line),x.reports.map(r=>[part(3,['Counted in stages of the kind ',mono(r.type),Object.hasOwn(EVENTS,r.type)?': the event “'+EVENTS[r.type]+'”':'']),r.unread?h('tr',null,h('td',{colspan:'3'},LOST())):r.list.map(line)]));
}

/* ----- the page ----- */
const NOTES=[
  ['Read from the files','the names and their keys (GameCoreConstValue), and which abilities, effects and task lists of this site set, read, send or name them. “Nothing in the files” is about these. For 4.8 the whole game data was searched as well; where more was found there, it is said below.'],
  ['By their keys','what a name is for, where “(by its key)” stands behind it. The file has a key for each name, such as KeyHashFireDamageResistance, but explains none of them.'],
  ['The game’s program does it','concluded, for values that are read but that nothing in the files sets. For the strength of a shield there is more: two effects take it over from whatever shield has just been added, and most shields do not have this value themselves (StageAbility_612046_Modifier_Sub and MAvatar_GridFight_S2_Ren_00_AntiHealShield, 4.8). So the program writes it there.'],
  ['Certified Banger','certain: the effect MAvatar_PlayerGirl_40_ElationEchoPointBuff reads ElationEchoPoint for its text “Certified Banger increases by …”.'],
  ['Blocks','the effect with the mark TeamBlock is Pearl’s and works as the text of Repellency says. Those with the mark SingleBlock are “Blood-Brain Barrier” (Blood of the Fallen God: Yabuli) and “Impediment” (4.8).'],
  ['_StanceLock','a general effect adds 1 when it begins and takes it away when it ends, and in between Toughness can’t be reduced (MCommon_StanceBreakResistanceAll).'],
  ['Events that nothing here waits for','StagePerformance, the file that moves the camera at the end of a fight, waits for Stage_LastKillStart, Stage_UltraKillFinalMonster, Stage_KillFinalMonsterOfStage, Stage_ShowDefaultCameraAfterTimeline, Stage_ShowDefaultCameraAfterTimelineOnAvatarDying and Stage_ShowDefaultCameraWhenAllEnemyDeadButWaveContinue. It is not on this site. Stage_LocalWin, Stage_LocalLose, Stage_PlayerTeamReviveStart and Stage_PlayerTeamReviveFailed are only in levels made for tests (all 4.8).'],
  ['Scenes of a story','PerformanceID and PerformanceType are used in the scripts of missions, not in fights (4.8).'],
  ['The Trailblazer','MainCharacterID is the ID of the first version, and MultiplePathAvatarConfig gives it as BaseAvatarID to every version, whichever Path and gender. What the program does with it is not in the files.'],
  ['The Trailblazer in the story','a scene has a list of everyone who can appear in it, and of the 4,255 scenes with one of the two names 4,252 have both (4.8). Only one of them is the player’s, so the program has to know which two these are to show the right one: concluded.'],
  ['Calls','their numbers have names in JsonEnumDefineConfig (ModifierCustomEventType), and these fit the marks. An effect reacts with what it has under OnCustomEvent. A call can say how strong the reaction is, as for the part of its DMG that a DoT deals.']];
function codeNamesPage(){
  const x=need('codenames');if(!x)return h('p',{class:'mute'},'GameCoreConstValue, which has them, is not in the data folder.');
  noDefs=!!x.noDefs;noStages=!!x.noStages.length;
  const rules=mechanicLink('battle-rules'),dot=(x.calls||[]).find(c=>c.name==='DOT'&&c.marks),missing=[...x.noNames,...x.noStages];
  const note=t=>h('p',{class:'small'},t);
  return h('div',{class:'ai'},h('p',{class:'desc'},'Names that the game’s program looks for itself: it fills in the value, reads it or waits for the event. Any other name of a value only means something to the abilities that use it.'),
    x.noDefs?h('p',{class:'note small'},'No ability files are in the data folder, so nothing here can say what uses the names.'):null,
    missing.length?h('p',{class:'note small'},and(missing),missing.length===1?' is':' are',' not in the data folder, so ',and([x.noNames.length?'some marks and calls are shown by their number':null,x.noStages.length?'conditions of stages are missing here':null].filter(Boolean)),'.'):null,
    h('section',null,h('h3',null,'Values'),note('Set by: what gives it a number. Read by: what calculates with it, compares it or waits for it to change.'),values(x)),
    h('section',null,h('h3',null,'Events of a fight'),note('An ability can send an event or wait for one, and so can the program.'),events(x)),
    h('section',null,h('h3',null,'Calls to effects'),note(['A call reaches all effects with a mark at once, and each does what it has for that: a DoT deals its DMG.',dot&&!dot.marks.includes('STAT_Entangle')&&x.calls.some(c=>c.name==='DOT_Entangle')?' A call to all DoTs does not reach Entanglement, which has one of its own.':'']),calls(x)),
    x.single.length||x.reports.length?h('section',null,h('h3',null,'Other names'),others(x)):null,
    rules?h('p',{class:'small'},'The program knows many marks of effects, too: those that keep effects away or let them stay are in ',rules,'.'):null,
    h('div',{class:'aifoot'},folded('cn-notes','How this is read, and how sure it is',()=>h('ul',{class:'ailist small'},NOTES.map(([a,b])=>h('li',null,h('b',null,a+': '),b)))),
      h('p',{class:'small mute'},'From GameCoreConstValue, JsonEnumDefineConfig, StageConfig, StageCommonTemplate, MultiplePathAvatarConfig and the ability files.')));
}
export {codeNamesPage};
