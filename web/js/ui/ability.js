import {$, h, fmt, list, round2} from './dom.js';
import {iconed} from './images.js';
import {afterRender} from './router.js';
import {startInView} from './deflist.js';
import {tabsOf} from './lore.js';
import {decode, evaluate, stem, isObj, short, val, stableHash} from '../core/decode.js';
import {S} from '../core/state.js';
import {mapAll} from '../core/remote.js';
import {rows, text, keyText, noRuby, richText} from '../core/text.js';
import {gameName, OVERRIDE_NOTE, overrideNote, namedValues} from '../core/entities.js';
import {seriesRows, participantId, abilityGroups, overworldView, groupRows, lcDefault, skillRows, linkedEntities, entityLink, levelsOf, STANCE, warsRoles, offFieldOnly, skillOf, paramMap} from '../core/queries.js';
import {roleLevelNote} from '../core/cw.js';
import {ELEMENT, elementName, monsterLink} from './format.js';
import {statusBox, nextAction} from './monster.js';
import {openEntity} from './text.js';
import {render} from './app.js';
import {corrosionOf, corrosionInputs} from '../core/corrosion.js';
import {corrosionValues, corrosionNames, titleOf, stageSign} from './corrosion.js';
import {monsterEntry} from './stages.js';
import {hasAi, aiFileOf} from '../core/ai.js';

/* ----- definitions ----- */
const REF_KEYS=/^(AbilityName|ModifierName|ModifierNameList|StageAbilityName|EntryAbility|AbilityList|TemplateName)$/;
/* fields that hold an AttackType: AttackData, ByAttackType, LoseHP(ByRatio), Add/ClearRegardAsAttackType, the pre-calc
   damage tasks. (Camera and character settings have an AttackType of their own, RangeAttack / MeleeAttack; those
   values have no name, so they stay as they are.) */
const ATTACK_TYPE_KEYS=/^(AttackTypes?|OriginalAttackType|RegardAttackType|ExtraAttackTypeMask)$/;
/* AttackType -> the kind of DMG it is, as the user named them (2026-12-10). No game table names AttackTypes, and most of
   these phrases exist only inside sentences (no text of their own to translate), so they are the site's own English
   labels in every language. Checked in game text: "The Assist Skill DMG dealt is …", and the others' wording. "Overworld
   Basic ATK" is the game's name for the overworld attack in voice line titles (VoiceAtlas; its 103 skill rows are
   named "Attack"). Unknown is only on LoseHP / LoseHPByRatio (HP consumption): Consume is assumed (the game says
   "consume HP" in its character trial guides). Level and QTE have no name. */
const ATTACK_TYPE_NAME={Normal:'Basic ATK DMG',BPSkill:'Skill DMG',Ultra:'Ultimate DMG',Maze:'Technique DMG',ElationDamage:'Elation DMG',
  Assist:'Assist Skill DMG',Servant:'Memosprite Skill DMG',Insert:'Follow-Up ATK DMG',Pursued:'Additional DMG',DOT:'DoT DMG',
  ElementDamage:'Break DMG',TrueDamage:'True DMG',MazeNormal:'Overworld Basic ATK DMG',Unknown:'Consume'};
/* an AttackType by its name, with the internal name on hover; null when it has none. Class atype: not in the single-file viewer */
function attackTypeName(v){
  const name=Object.hasOwn(ATTACK_TYPE_NAME,v)?ATTACK_TYPE_NAME[v]:null;
  return name?h('span',{class:'tip atype',title:v+(v==='Unknown'?' (only in LoseHP / LoseHPByRatio; “Consume” is assumed)':''),'data-raw':v},name):null;
}
/* monster rank numbers (ByCompareMonsterRank and the like) by name. No table pairs them; the game lists the ranks in this
   order everywhere: MapRotationGlobalConfig ["Unknow","Minion","MinionLv2"] / ["Elite","LittleBoss","BigBoss"],
   GameCoreConstValue MonsterRankScore, MazeConfig WeakPointParaByMonsterRank (5 entries); matches the user's
   understanding (2026-12-10) */
const MONSTER_RANK={1:'Minion',2:'MinionLv2',3:'Elite',4:'LittleBoss',5:'BigBoss'};
const RANK_NOTE='Rank number to name: inferred from the order in which the game lists monster ranks (MapRotationGlobalConfig, GameCoreConstValue, MazeConfig); the data never pairs them';
/* an explicit list, so that anything not on it stays visible (conditions, DamagePerformFinish, SkillPerformFinish, projectiles, waits on a condition) */
const FX=new Set(`SetComponentAssetLoadState SetTargetCustomAssetPreloadState SetAttachmentVisibility TriggerEffect RemoveEffect ModifierAttachEffect ModifierDetachEffect ModifierOverrideOnHitEffect StopEffectFollow SetEffectAnimatorTrigger HideFieldEffect ShowActionBarEffect
GlobalMainIntensityEffect RadialBlurEffect RadialBlurCurveEffect LensDistortionCurveEffect RPGColorGradingCurveEffect HideCharacterFilteredEffect ShowBattleScreenEffect TriggerAutoLayoutTransferPerform
VCameraConfigChange VCameraNoiseChange SyncCharLightAndCameraDir LockCamera UnLockCamera PauseCameraUpdate ForceRefreshCamera CameraFollowEntityTimeScale AdvOverrideCameraModuleConfig ShowSkillReadyCamera EnableFreelookCameraBattleTransitionMode
TriggerAnimState TriggerAnimStateWithMove StartAim LookAt HeadLookAt ResetHeadLookAt DisableHeadLookAtOverride ScaleCharacterModel SetAttachmentScale SetEntityVisible SetCharacterVisibleInViewMode SetCharacterAnimFollow
SetColliderCenterFollowAttachPoint SetEntityFollowAttachPoint PauseEntityFollowAttach ClearEntityFollowAttachPoint HideLevelStage MoveToTargetPosition AlignTargetToTeamCenter SetEntityPosition
SetTeamFormation SetCharacterFormation SetSkillTargetFormationByPos RecordEntityFormationIndex ClearRecordEntityFormation RemoveEntityFromTeamFormation ModifyDefaultTeamFormation
WaitSecond WaitAnimState WaitFrame WaitFixedDeltaSecond WaitTimelineFinish WaitParallelTimeStamp PlayTimeline TargetTimeSlow ClearTargetTimeSlow GlobalTimeSlow
TriggerSound TriggerSoundInAnim LevelAudioState SetBattleBGMState ResetBattleBGMToStage
ShowUIPage ShowBattleUI ShowBonusUIEffect ShowSkillTextDialog ShowEntityFloatMessage ShowAttackTime ShowBattleAlert ShowBattleSkillEnhanced ShowBossInfoBar ShowSkillCutIn ShowBattleAvatarPanel SetBattleUIPanelState ChangeCharacterUIDisplay MakeCharacterHUDVisible ReleaseCharacterHUDVisibleControl SetTargetCrossHairVisible ClearEntityDamageText HideTopPage DebugLog
SetTeamRootOffset AnimSetParameter SetEffectAnimatorParameter SetEffectAnimatorState SetEffectAnimSpeed SetEffectProgress TriggerEffectList HideModifierEffect SetModifierEffectVisible ChangeTargetModifierEffectState HideEffectByCharacterType
SetAttachEffectTimeSlow StartEffectAim SetStanceHintEffect EnableFieldEffectSoftZOffset SetDynamicAttachPointEffectAdaptionConfig SetEffectFrameCaptureMatTex SetEffectAutoLayoutScale PPFilterStackEffect AvatarIntensityEffect GlobalMainIntensityEffectAutoRevert
TriggerAdditiveAnimState CharacterReplaceAnimatorController LockAnimatorSpeed SetTargetAnimSpeedScale ChangeAnimEventConfig ModifyAudienceGroupAnimType SetActionBarItemAnimatorTrigger TriggerModelShake
CharacterReplaceOriginMaterial SetCharacterEffectMaterialBlock SetCharacterMaterialEffectEnable ModifyCharacterOutlineTargetRender SetEntityForbidCameraDither BlockCameraDitherUpdate EnableHugeMonsterHalfDither SyncMonsterLightByCameraDir SetMainLightOffset
SetEntityForceVisible SetCharacterVisible SetTargetEntityFadeWithAnim HideEntityForCurrentCamera SetCharacterScaleFollow TeamLookAt CharacterDisableLookAt AddGlobalDynamicOffset AddGlobalDynamicOffsetIgnoreEntity SetBattleTargetDialogOffset
OverrideSelectDarkTeamEntityCamera SetCameraRootFollow OverrideSkillReadyCamera OverrideEntityModifierPhaseCamera SetOverrideColliderCamera StopTimeline PerformDelayExecute WaitSkillPerformAbilityFinish WaitAnimEvent
LevelAudioSwitch LevelAudioTrigger BattleAudioSwitch AudioSetRTPCValue AudioSetRTPCValueByRatio MuteEntitySound SkipTriggerSound
TriggerUINotify TriggerUINotifyWithTarget ToggleUITop TriggerUITopEffect ToggleHitCountUITop ToggleScoreCounterShow ToggleSkillPreShow TriggerEnergyBarEffect SetTargetDamageTextVisible ChangeSkillUIDisplay HideSkillDisplayInfo RefreshChangePhaseUI RefreshWeaknessUI
ShowTargetHPBar ShowBossHPValue SetMonsterHUDVisibleType ShowAvatarHUDSpecialEffect SetCharacterShowSummonUI ShowBattleTalkBGUI ShowFrameCaptureUI ShowBattleUIInTimeline ShowBattleWhiteboxText SkipPopupUIOffset SetIronTombInfinityHPUI SetBattleUIPauseEnvironmentInfo
ShowBattleEventButton PlayCrossHairPreviewFadeIn HideMonsterSkillInViewMode ShowBattleFeverTimeScreenFire ShowBattleVersusBarCountDownEffect ShowExpandElationItem FightFestShowCutIn ActivityElationShowCutIn ActivityElationHideCutIn
GridFightShowRightCutIn GridFightShowFullScreenCutIn GridFightShowTraitEffect GridFightHideTraitEffect ShowGridFightEnergyFetterEffect RogueMagicShowScepterActiveEffect FateBattleShowArcherUI FateBattleShowRiderUI
SetDawnsEyeWeatherUI DawnsEyeSunnyUIConfig DawnsEyeThunderFightUIConfig DawnsEyeThunderChargingUIConfig DawnsEyeDisasterUIConfig
MappingAttachPoint AutoMappingAttachPoint CreateAttachPoint`.split(/\s+/));
const FX_FIELDS=/^(HitAnimation|HitMotion|HitEffect|HitEffectHeight|HitEffectMinMutexTime|HitTimeSlowType|HitTimeSlowIntensity|HitPosHeight|HitAngleHorizontal|RandomHitAngleHorizontal|HitAngleVertical|DisplayData|DitherRangeX|DitherRangeY|SpecialHitSoundEvent|TriggerHitSound|SoundName|AudioSwitchGroup|AudioSwitchName|ShakeTemplateName|ShakeDir|ShakeTime|ShakeScale|ShakeRange|ShakeDistance|ShakeConfigV2|OverrideShakeConfigV2|RotCurveShakeConfigList|PosCurveShakeConfigList|IsTargetIgnoreCameraDither|ForbidCameraDither|IsForbidHugeMonsterHalfDither|IsHitAnimPerformanceDelay|CameraConfig|CameraTimelineAssetName|SyncVCameraTime|UIEffectPath|UIMiniEffectPath|ModifierBehaviorVisuals|ModifierBehaviorVisualPriority|CustomUIModelAttachPointName|CustomOffset|ForceVisible|UseFixedPosition|IsShowUIMessageOnUpdate|ShowUIMessageCanMerge|RefreshBuffUIDelayTime|IsSilenceAddAndStack|BuffPanelOffset|VisualRadius|HitBox|HudOffset|CustomHUDAttachPointName|AnimEventConfigList|AnimEventPreloadTag|EffectAdaptionList|GraphEmotionAsset|CrosshairType|HUDType|SpecialSkillButtonGroupType)$/;
/* CustomUIModelAttachPointName and CustomOffset (AddModifier, ShowEntityFloatMessage): where a modifier's on-screen marker or a
   floating message sits on the character (attach point such as SelectRoot, plus an offset); visual (user, 2026-12-10).
   Also AddModifier's other on-screen settings (user, 2026-12-10): ForceVisible (elsewhere only in DisplayData, hidden
   anyway, and SetEntityForceVisible), UseFixedPosition, IsShowUIMessageOnUpdate, ShowUIMessageCanMerge,
   RefreshBuffUIDelayTime, IsSilenceAddAndStack.
   BuffPanelOffset, HudOffset, VisualRadius and HitBox (ChangeCharacterConfigParam, …ClientOnly) and the task MappingAttachPoint: visual (user,
   2026-12-24); then also the fields after them and the tasks AutoMappingAttachPoint and CreateAttachPoint. Checked in all files of 4.8: nothing in
   battle reads them. HitBox is not only looks: it is the area to tap or aim at (choosing one of Divine Skull's hands). The event files that
   AnimEventConfigList names hold effects, sounds, faces and the like, no damage, buffs or energy. Of the same tasks, not hidden, as it is less
   sure what they do: Location, SomatoType, Resilience */
const NEST=/"(TaskList|SuccessTaskList|FailedTaskList|CallbackConfig|PerformTaskList|OnProjectileHit)"/;
/* a task that has nothing but hidden fields besides its target: nothing of it would be left to see (in 4.8 only ChangeCharacterConfigParam, …ClientOnly and SetMonsterHUDType) */
const onlyVisual=o=>{const l=Object.keys(o).filter(k=>k!=='$type'&&k!=='TargetType');return l.length>0&&l.every(k=>FX_FIELDS.test(k))};
const isFx=o=>isObj(o)&&o.$type&&(FX.has(short(o.$type))||onlyVisual(o))&&!NEST.test(JSON.stringify(o));

/* the skills of a skill pool and their abilities (entry ability first) */
const poolSkillName=id=>{const r=rows('commonSkill').find(x=>x.SkillID===id);return r&&text(r.SkillName)};
const poolSkills=pool=>(pool.SkillList||[]).map(s=>({id:s.SkillID,name:s.Config&&s.Config.Name,title:poolSkillName(s.SkillID),cfg:s.Config||{},abilities:[...new Set([s.Config&&s.Config.EntryAbility,s.Config&&s.Config.PrepareAbility,...((s.SkillAbility||{}).AbilityList||[])].filter(Boolean))]}));
/* pools named in definitions from these files */
const grantedPools=files=>S.pools.filter(p=>[...(S.back.get(p.name)||new Map()).values()].some(d=>d.kind!=='pool'&&files.has(d.file)));
/* opens a definition on the Abilities tab (null: the page's own first one); its start is then in view. A page without tabs, as those of Mechanics, has
   none to open it on: there it opens on its file's page (user, 2026-12-26: "these 2 links dont work") */
function showDef(d){
  const file=d&&S.mode==='viewer'&&S.sel&&!tabsOf(S.sel).length&&S.ents.find(x=>x.group==='Ability files'&&x.file===d.file);
  if(file)Object.assign(S,{sel:file,wantDef:null,skillLevel:null,stageCtx:null,wantStage:null});
  S.def=d;S.tab='abilities';render();afterRender(startInView);
}
function openDef(name,from){const list=S.defs.get(name)||[];if(!list.length)return;
  if(list[0].kind==='pool'){const en=S.ents.find(x=>x.group==='Skill pools'&&x.id===name);if(en){openEntity(en);return}}const d=list.find(x=>from&&x.file===from.file&&x.parent===from.name)||list.find(x=>from&&x.file===from.file)||list[0];showDef(d)}
function ref(name,def,must){
  const list=S.defs.get(name);
  if(list&&def&&name===def.name&&list.length===1)return h('span',{title:'This is the definition you are viewing'},name);
  if(list)return h('span',null,h('button',{class:'link',onclick:()=>openDef(name,def)},name),list.length>1?h('span',{class:'badge'},list.length+' definitions'):null);
  /* made by AddModifier from a template (ReferenceModifierName); class via: an addition over the single-file viewer (ARCHITECTURE.md) */
  const from=S.instances&&S.instances.get(name);
  if(from)return h('span',null,h('span',{class:'tip',title:'No definition of its own: AddModifier creates it from '+(from.length>1?'one of these templates':'the template')+' '+from.join(', ')+' (ReferenceModifierName)'},name),
    h('span',{class:'mute small via'},' (from ',from.map((t,i)=>[i?', ':'',S.defs.has(t)?h('button',{class:'link',onclick:()=>openDef(t,def)},t):t]),')'));
  return must?h('span',{class:'missing',title:'Not defined in the data folder'},name):name;
}
/* an input's hover text: what it is read from, then its name in the files where that is known (user, 2026-12-13):
   "SkillP01[3]: #SkillP01_P4_LifeTime". A title of its own has the name already (paramMap) */
function inputSource(p,hash){
  if(p.title)return p.title;
  const name=S.names.get(hash),more=[name!==p.label?name:null,p.where].filter(Boolean);
  return p.label+(more.length?': '+more.join(', '):'');
}
/* an input as its value (or values, or name) with its source on hover */
const inputValue=(p,hash)=>h('span',{class:'tip',title:inputSource(p,hash)},p.value!==undefined?fmt(p.value):p.shown||p.label);
/* where a declared input is read from, as the file says it: SkillParam · SkillP01 · 3 */
const readInfo=x=>Object.values(x.ReadInfo||{}).filter(y=>y!=='').join(' · ');
/* the same for the list of declared inputs: only what a table row gives (#ADF_n, #BattleEvent_Pn_ADF) */
const givenCell=p=>p&&p.title&&(p.value!==undefined||p.shown)?h('td',{class:'formula add'},inputValue(p)):null;
/* where the inputs of a worked-out value are from, for its hover text */
function origins(v,pm){
  const list=v&&v.PostfixExpr&&v.PostfixExpr.DynamicHashes||[];
  return [...new Set(list.map(x=>[pm.get(x),x]).filter(([p])=>p&&p.value!==undefined).map(([p,x])=>inputSource(p,x)+' = '+fmt(p.value)))].join('\n')||null;
}
function formula(v,pm){
  const e=v.PostfixExpr,unsupported=[],note=()=>{
    const tags=list=>[...new Set(list.map(x=>x.tag))],all=tags(unsupported),two=tags(unsupported.filter(x=>x.two));
    return 'unsupported opcode'+(all.length>1?'s ':' ')+all.join(', ')+(two.length?'; number of args assumed 2'+(two.length<all.length?' for '+two.join(', '):''):'');
  };
  try{
    const fixed=(e.FixedValues||[]).map(x=>fmt(x.Value||0)),known=[];
    /* an input with a value is marked here and shown below as the number, with its source on hover; so is one without a
       value whose hover text says more than is shown */
    const inputs=(e.DynamicHashes||[]).map(x=>{const p=pm.get(x);if(!p)return S.names.get(x)||'h'+x;return p.value===undefined&&inputSource(p,x)===p.label?p.label:'\uE000'+(known.push([p,x])-1)+'\uE001'});
    const parts=decode(e.OpCodes,fixed,inputs,unsupported).split(/\uE000(\d+)\uE001/);
    return h('span',{class:'formula'},parts.map((part,i)=>i%2?inputValue(...known[part]):part),
      unsupported.length?h('span',{class:'missing small'},' ('+note()+')'):null);
  }catch(err){return h('span',{class:'missing'},'Could not decode '+e.OpCodes+' ('+err.message+(unsupported.length?'; '+note():'')+')')}
}
/* fields that hold behaviour flags (HMOBDKGBECE is an unnamed one); most are text, a few are numbers */
const FLAG_FIELDS=/BehaviorFlag|^Flags?$|^HMOBDKGBECE$/;
/* the other half of a flag in brackets: the number of a name, the name of a number; null when it is not a flag */
function flagNode(v){
  const flags=S.enums.get('ModifierBehaviorFlag');if(!flags)return null;
  if(typeof v==='number')return h('span',null,h('span',{class:'formula'},fmt(v)),h('span',{class:'mute small'},' ('+(flags.get(v)||'unknown')+')'));
  if(typeof v!=='string')return null;
  for(const [n,name] of flags)if(name===v)return h('span',null,v,' ',h('span',{class:'mute small tip',title:'Assumed: matched by name with ModifierBehaviorFlag in JsonEnumDefineConfig; the data itself only has the name'},'('+n+')'));
  return null;
}
/* Fields whose set number is an ID, and what it can be the ID of; the entry is linked after the number (user, 2026-12-13;
   EventID since the single-file viewer). TargetCharacterID (ByCompareCharacterID) also compares servants and monsters; no ID
   is in two of these lists. A name that other tasks use for other IDs counts only in the tasks of ID_TASKS */
const ID_FIELDS={EventID:['Battle Events'],TargetBattleEventID:['Battle Events'],BattleEventID:['Battle Events'],ServantID:['Servants'],
  TargetMonsterID:['Monsters'],TargetMonsterTemplateID:['Monsters'],MonsterID:['Monsters'],
  TargetCharacterID:['Characters','Servants','Monsters'],AvatarID:['Characters'],NewAvatarID:['Characters'],CharacterID:['Characters']};
const ID_TASKS={BattleEventID:['PreloadBattleEventByID','ElationActivityActionBarAbilityChange'],
  MonsterID:['SummonMonster','TargetFetchMonsterByID','SetDynamicValueByTotalHPFromMonsterID','InfiniteWaveInsertMonster'],
  AvatarID:['TargetFetchAvatarByID','ByRankActivatedFromLineup'],CharacterID:['ByGridFightTraitSelectedCharacter']};
/* the link to the entry with this ID; null when there is none (event versions of characters, variants MonsterConfig lacks).
   800205000 is monster 8002050: no monster ID of any version ends in 00, and tasks summon monsters by such numbers (user) */
function idLink(key,id){
  const find=id=>S.ents.find(x=>ID_FIELDS[key].includes(x.group)&&(x.group==='Monsters'?x.ids.includes(id):x.id===id));
  const plain=id>=1e8&&id<1e9&&id%100===0?id/100:id,e=find(id)||plain!==id&&find(plain);if(!e)return null;
  if(e.group!=='Monsters')return h('button',{class:'link',title:e.group.slice(0,-1)+' '+id,onclick:()=>openEntity(e)},e.label);
  const link=monsterLink(find(id)?id:plain);if(!find(id))link.title+=' (written here with 00 added)';return link;
}
/* After a CustomValue that is a monster's ID: the link to that monster, in the same stage; null for any other (user, 2026-12-14:
   Joy Ascendant summons its SummonID1, Prelude, which is not in its SummonIDList). It goes by the number, as the names differ
   (SummonID1, SummonID_1, GluttonySummonID, AsatPramad02ID, PartEntity1_MonsterID, …): every CustomValue that long in the data is
   meant as a monster. Class add: the single-file viewer links none */
function customLink(v,name){
  const link=idLink('MonsterID',v);if(!link)return null;
  if(name)link.title+=': '+name+' at the start of the battle';
  return h('span',{class:'add'},' ',stageSign(monsterEntry(v)?v:v/100),link);
}
/* an entry's CustomValues, by the hash of the name: the config file's, and over them the table row's. A few bosses' abilities change
   them in battle (SetDynamicValue) */
function customInputs(en){
  const cfg=en.config&&S.configs.get(en.config),r=en.row||{},out=new Map();
  for(const [label,value] of [...Object.entries(cfg&&cfg.d.CustomValues||{}),...(en.group==='Monsters'?[...namedValues(r.CustomValues),...namedValues(r.DynamicValues)]:[])])out.set(stableHash(label),{label,value:value===undefined?0:value});
  return out;
}
/* SummonMonster and others take the monster from a CustomValue: by name (MonsterIDFromCustomValue: SummonID1) or in a formula */
function customNode(key,v,ctx){
  if(!ctx.custom||!isObj(v)||key!=='MonsterID'&&key!=='MonsterIDFromCustomValue')return null;
  const named=key==='MonsterID'?null:ctx.custom.get(Number(v.Hash)),hashes=v.IsDynamic===true&&v.PostfixExpr&&v.PostfixExpr.DynamicHashes||[];
  const id=named?named.value:hashes.length?evaluate(v,ctx.custom):undefined,link=customLink(id,named?named.label:hashes.map(n=>S.names.get(n)||'h'+n).join(', '));
  return link&&h('span',null,inline(v,key,ctx),link);
}
/* a number set in the file: plain, a FixedValue, or a formula that is one */
const setNumber=v=>typeof v==='number'?v:!isObj(v)?undefined:v.IsDynamic===false&&v.FixedValue?Number(v.FixedValue.Value)
  :v.IsDynamic===true&&v.PostfixExpr&&!(v.PostfixExpr.DynamicHashes||[]).length?evaluate(v,new Map()):undefined;
/* an ID field, its number or numbers each with its link; null when it is none or nothing is linked. Class add: what the
   single-file viewer did not link */
function idNode(key,v,ctx){
  const custom=customNode(key,v,ctx);if(custom)return custom;
  if(!Object.hasOwn(ID_FIELDS,key)||ID_TASKS[key]&&!ID_TASKS[key].includes(ctx.task))return null;
  if(Array.isArray(v)){const parts=v.map(x=>idNode(key,x,ctx));return parts.some(Boolean)?h('span',null,'[',v.map((x,i)=>[i?', ':'',parts[i]||inline(x,key,ctx)]),']'):null}
  const id=setNumber(v),link=id===undefined?null:idLink(key,id);if(!link)return null;
  return h('span',null,inline(v,key,ctx),key==='EventID'&&v.IsDynamic===false?[' ',link]:h('span',{class:'add'},' ',link));
}
/* returns an inline node for simple values, or null when the value needs its own block */
function inline(v,key,ctx){
  if(v===null||typeof v!=='object'){
    /* overworld files use a different flag enum, which shares a few names (Stealth, Taunt) */
    const flag=FLAG_FIELDS.test(key)&&!/^(LocalPlayer|SummonUnit)/.test(stem(ctx.def&&ctx.def.file||''))?flagNode(v):null;if(flag)return flag;
    if(typeof v==='string'){
      if(/DamageType$/.test(key)&&Object.hasOwn(ELEMENT,v))return elementName(v);
      const named=ATTACK_TYPE_KEYS.test(key||'')?attackTypeName(v):null;
      return named||ref(v,ctx.def,REF_KEYS.test(key));
    }
    return h('span',{class:typeof v==='number'?'formula':''},fmt(v));
  }
  if(Array.isArray(v)){
    if(!v.length)return '[]';
    const parts=v.map(x=>inline(x,key,ctx));
    return parts.every(x=>x!==null)?h('span',null,'[',parts.map((p,i)=>[i?', ':'',p]),']'):null;
  }
  const k=Object.keys(v);
  if(!k.length)return '{}';
  if(v.IsDynamic===true&&v.PostfixExpr)return formula(v,ctx.pm);
  if(v.IsDynamic===false&&v.FixedValue)return h('span',{class:'formula'},fmt(v.FixedValue.Value||0));
  if(/TargetAlias$/.test(v.$type||'')&&k.length===2&&'Alias' in v)return v.Alias;
  if(k.length===1&&k[0]==='Value'&&typeof v.Value!=='object')return inline(v.Value,key,ctx);
  if(k.length===1&&k[0]==='Hash'){const n=S.names.get(Number(v.Hash)),t=noRuby(richText(v));return h('span',null,n||t&&iconed(t)||'hash '+v.Hash)}
  return null;
}
const LABEL={SuccessTaskList:'then',FailedTaskList:'else',Predicate:'if',PredicateList:'conditions',CallbackConfig:'run',_CallbackList:'callbacks'};
const STAT={ByAttack:'ATK',ByDefence:'DEF',ByMaxHP:'Max HP'};
const HEAL={HealByTargetMaxHP:'the target’s Max HP',HealByHealerMaxHP:'the healer’s Max HP',HealByTargetLostHP:'the target’s lost HP'};
/* a plain-language line for damage and healing; null when there is nothing to summarise */
function summary(v,ctx){
  const t=short(v.$type||''),splits=t==='AttackData'&&v.HitSplitRatio!==undefined,split=splits?evaluate(v.HitSplitRatio,ctx.pm):1;
  const bracket=x=>h('span',{class:'formula'},'(',inline(x,'',ctx),')'),why=text=>h('span',{class:'mute small'},' ('+text+' × '+fmt(split)+' hit split)');
  /* a value times HitSplitRatio; whatever cannot be worked out stays as a formula */
  const scaled=(x,show,after)=>{
    const n=evaluate(x,ctx.pm);
    /* class src: underlined like an input, with where the value is from on hover */
    const from=n!==undefined&&origins(x,ctx.pm),num=t=>h('span',{class:'formula'+(from?' src':''),title:from||null},t);
    if(n!==undefined&&split!==undefined)return [num(show(n*split)),after,split!==1?why(show(n)):null];
    return [n!==undefined?num(show(n)):bracket(x),after,splits?[' × ',split!==undefined?fmt(split):bracket(v.HitSplitRatio),' hit split']:null];
  };
  const amount=(x,suffix)=>{
    const n=evaluate(x,ctx.pm);
    if(n===undefined&&!splits)return [bracket(x),' × '+suffix.replace(/^of /,'')];
    return scaled(x,m=>fmt(m*100)+'%',(n===undefined?' × '+suffix.replace(/^of /,''):' '+suffix));
  };
  const lines=[],line=(label,parts,note)=>lines.push(h('div',{class:'sum'},label+': ',parts,note?h('span',{class:'badge'},note):null));
  if(t==='AttackData'){
    const f=v.FormulaType;
    if(v.DamagePercentage)line('Damage',amount(v.DamagePercentage,!f?'of ATK':STAT[f]?'of '+STAT[f]:'using formula '+f),f?'FormulaType '+f:'ATK inferred: no FormulaType');
    if(v.ElationDamagePercentage)line('Elation damage multiplier',amount(v.ElationDamagePercentage,'(Elation formula)'),f?'FormulaType '+f:null);
    if(v.BreakDamagePercentage)line('Break damage multiplier',amount(v.BreakDamagePercentage,'(Break formula)'),f?'FormulaType '+f:null);
    if(v.DamageValue)line('Damage amount',splits?scaled(v.DamageValue,fmt,''):inline(v.DamageValue,'DamageValue',ctx),'a set amount, not a percentage of a stat');
    if(v.StanceValue){
      const n=evaluate(v.StanceValue,ctx.pm),known=n!==undefined&&split!==undefined;
      const shown=known?[' (',round2(n*split/3),' displayed)']:'';
      line('Toughness',[scaled(v.StanceValue,fmt,shown),known?null:h('span',{class:'mute small'},' (displayed toughness in game is 3× lower)')]);
    }
    if(v.SPHitRatio){
      const n=evaluate(v.SPHitRatio,ctx.pm),base=energyBase(ctx),pct=m=>fmt(m*100)+'%';
      /* the amount first, then how it comes from the energy reference; without all the numbers, show what is known */
      const label=isMonsterSkill(ctx)?'Energy to target':'Energy';
      if(n!==undefined&&split!==undefined&&base!==undefined)line(label,[h('span',{class:'formula'},fmt(n*split*base)),split!==1?why(pct(n)):h('span',{class:'mute small'},' ('+pct(n)+')')]);
      else line(label,scaled(v.SPHitRatio,pct,' of energy reference'+(base!==undefined?' ('+fmt(base)+')':'')));
    }
  }else if(t==='DamageStance'&&v.StanceValue){
    const n=evaluate(v.StanceValue,ctx.pm);
    line('Toughness',[scaled(v.StanceValue,fmt,n===undefined?null:[' (',round2(n/3),' displayed)']),h('span',{class:'mute small'},' (displayed toughness in game is 3× lower)')]);
  }else if(t==='HealHP'&&v.HealPercentage){
    const f=v.FormulaType;
    line('Heal',amount(v.HealPercentage,HEAL[f]?'of '+HEAL[f]:'using formula '+(f||'not stated')),f?'FormulaType '+f:null);
  }
  return lines;
}
const isMonsterSkill=ctx=>!!ctx.skill&&ctx.skill.en.group==='Monsters';
/* the skill's energy reference, if its table row is loaded: SPBase, or for monsters SPHitBase
   (the energy the target gains). Monster skills sharing a trigger key must agree. */
function energyBase(ctx){
  const row=ctx.skill&&ctx.skill.row;if(!row)return undefined;
  const monster=isMonsterSkill(ctx),field=monster?'SPHitBase':'SPBase';
  const found=new Set((monster?ctx.skill.list:[row]).map(r=>r[field]===undefined?undefined:Number(val(r[field]))));
  return found.size===1?[...found][0]:undefined;
}
/* EnumIndex -> enum name; the data holds no index, so these were matched by field names, values and context */
const ENUM_INDEX={1:'DamageBehaviorTemplate',2:'GridFightCustomType',3:'DamageTag',4:'ModifierCustomEventType',5:'AbilityTagType',6:'SPChangeTag',7:'CameraChangeTag',8:'SkillTag',9:'InsertAbilityCustomFlag',12:'RtBehaviorFlag',21:'ExpeditionBattleCustomType',22:'ActivityStatisticsType',23:'AdvModifierCustomEventType'};
function enumNote(k,o){
  const name=ENUM_INDEX[o.EnumIndex];
  if(!name)return ' (unknown)';
  if(k==='EnumIndex')return ' ('+name+')';
  if(!S.enums.size)return ' (JsonEnumDefineConfig.json is not in the data folder)';
  return ' ('+((S.enums.get(name)||new Map()).get(o.Value)||'unknown')+')';
}
function annotate(k,x,ctx,parent){
  if((k==='EnumIndex'||k==='Value')&&parent&&Number.isInteger(parent.EnumIndex))return enumNote(k,parent);
  const before=parent&&parent.HitSplitRatio!==undefined?', before hit split':'';
  if(k==='StanceValue')return ' toughness'+before;
  /* class add: an addition over the single-file viewer */
  if(k==='CompareValue'&&parent&&/MonsterRank$/.test(short(parent.$type||''))&&Object.hasOwn(MONSTER_RANK,x))return h('span',{class:'tip add',title:RANK_NOTE},' ('+MONSTER_RANK[x]+')');
  if(k==='HitSplitRatio')return ' multiplies this hit’s damage, toughness and energy';
  if(k==='SPHitRatio'){
    const n=evaluate(x,ctx.pm),base=energyBase(ctx);
    if(n===undefined)return ' share of energy reference'+(base!==undefined?' ('+fmt(base)+')':'')+before;
    return (base!==undefined?' = '+fmt(n*base)+' energy ('+fmt(n*100)+'%)':' = '+fmt(n*100)+'% of energy reference')+before;
  }
  return null;
}
/* a comparison that names an input of the ability ("#ADF_3") shows its value, and a task that reads a buff's parameter
   (SetDynamicValueByMazeBuffConfig: {MazeBuffID, Index}) says what it is; a task that sets a value keeps the name */
const ADF_NAME=/^#ADF_\d+$|^#BattleEvent_P\d+_ADF$/;
function givenName(k,x,ctx,v){
  const s=typeof x==='string'?x:isObj(x)&&typeof x.Value==='string'&&Object.keys(x).length===1?x.Value:null;
  if(k==='DynamicKey'&&s&&/ByCompareDynamicValue$/.test(v.$type||'')){const p=ctx.pm.get(stableHash(s));if(p&&(ADF_NAME.test(s)||p.known)&&(p.value!==undefined||p.shown||p.title))return inputValue(p)}
  if(isObj(x)&&typeof x.MazeBuffID==='number'&&typeof x.Index==='number'){
    const l=((ctx.def&&ctx.def.buffParams)||{})[x.MazeBuffID+'|'+x.Index];
    if(l)return h('span',null,'MazeBuffID: ',h('span',{class:'formula'},String(x.MazeBuffID)),', Index: ',h('span',{class:'formula'},String(x.Index)),' = ',h('span',{class:'tip formula',title:'ParamList['+(x.Index-1)+'] of buff '+x.MazeBuffID+(l.length>1?', at each of its levels':'')},[...new Set(l)].map(fmt).join('/')));
  }
  return null;
}
/* a field on one line, or null when it needs its own block. ctx.show: what a page shows in its own way (ui/aifile.js) */
const fieldNode=(k,x,ctx,v)=>ctx.show&&ctx.show(k,x,v)||givenName(k,x,ctx,v)||idNode(k,x,ctx)||inline(x,k,ctx);
function node(v,key,ctx){
  if(Array.isArray(v)){
    let hidden=0;const kids=[];
    for(const x of v){if(S.hideFx&&isFx(x)){hidden++;continue}const s=inline(x,key,ctx);kids.push(s!==null?h('div',{class:'kv'},s):node(x,key,ctx))}
    if(hidden)kids.push(h('div',{class:'kv small mute'},hidden+' visual, sound, UI or timing step'+(hidden>1?'s':'')+' hidden'));
    return h('div',null,kids);
  }
  const box=h('div',{class:'step'});
  /* the task, condition or target that the fields further in belong to, too (idNode) */
  if(v.$type)ctx={...ctx,task:short(v.$type)};
  if(v.$type){const t=short(v.$type);box.append(h('div',null,h('span',{class:'type'},t),/^[A-Z]{11}$/.test(t)?h('span',{class:'badge'},'unnamed type'):null))}
  else if(v.Event)box.append(h('div',{class:'type'},'on '+v.Event));
  if(v.$type)box.append(...summary(v,ctx));
  for(const [k,x] of Object.entries(v)){
    if(k==='$type'||k==='Event'||S.hideFx&&FX_FIELDS.test(k))continue;
    /* projectile data (Projectile, NewProjectile: effects, path and flight time; in the overworld also its collider and
       reach) is hidden with the visual details, in battle and overworld alike (user's choice, 2026-12-05). What the
       projectile does is in OnProjectileHit / OnProjectileLifetimeFinish and its targets in TargetType, which stay.
       It is kept if it ever holds tasks of its own (none do in the data checked). */
    if(S.hideFx&&(k==='NewProjectile'||k==='Projectile')&&!NEST.test(JSON.stringify(x)))continue;
    const s=fieldNode(k,x,ctx,v),a=s!==null?annotate(k,x,ctx,v):null;
    box.append(s!==null?h('div',{class:'kv'},h('span',{class:'k'},(LABEL[k]||k)+': '),s,a?h('span',{class:'mute small'},a):null):h('div',{class:'kv'},h('span',{class:'k'},LABEL[k]||k),node(x,k,ctx)));
  }
  return box;
}

/* a monster skill's DelayRatio in its reference line (class add: an addition over the single-file viewer) */
const nextActionSpan=r=>{const n=r.DelayRatio!==undefined?nextAction(r.DelayRatio):null;return n?h('span',{class:'small add'},' · '+n[0]+' '+n[1]+' (DelayRatio '+n[2]+')'):null};
/* energy and toughness come from the skill table, not from the ability file */
function referenceBox(def,skill){
  if(def.kind!=='ability'||!skill)return null;
  if(skill.en.group==='Monsters'){
    if(!skill.list.length)return null;
    return h('div',{class:'ref'},skill.list.map(r=>h('div',null,h('b',null,skill.trigger+(gameName(r.SkillName)?' ('+gameName(r.SkillName)+')':'')),h('span',{class:'mute small sid'},' · ID '+r.SkillID),
      h('span',{class:'small'},[r.DamageType?[' · ',elementName(r.DamageType)]:null,r.SPHitBase?' · SPHitBase '+fmt(val(r.SPHitBase)):null,' · parameters '+list(r.ParamList)]),
      nextActionSpan(r),overrideNote(r))));
  }
  const box=h('div',{class:'ref'}),r=skill.row;
  if(!r){box.append(h('div',{class:'small mute'},'No skill row for '+skill.trigger+', so its energy and toughness are unknown.'));return box}
  const nm=text(r.SkillName);
  const pid=participantId(r.SkillID);
  box.append(h('b',null,'Skill reference values: '+skill.trigger+(nm?' ('+nm+')':'')+(r.Level?', Lv. '+r.Level:'')),h('span',{class:'mute small sid'},' · ID '+r.SkillID+(pid===undefined?'':' · Participant ID '+pid)));
  const facts=[],f=(k,v)=>facts.push(h('dt',null,k),h('dd',null,v)),num=k=>r[k]===undefined?undefined:val(r[k]);
  if(num('SPBase')!==undefined)f('Energy (SPBase)',fmt(num('SPBase')));
  if(num('SPNeed')!==undefined)f('Energy cost (SPNeed)',fmt(num('SPNeed')));
  if(num('BPAdd')>0)f('Skill points gained (BPAdd)',fmt(num('BPAdd')));
  if(num('BPNeed')>0)f('Skill point cost (BPNeed)',fmt(num('BPNeed')));
  {const n=r.DelayRatio!==undefined?nextAction(r.DelayRatio):null;if(n)facts.push(h('dt',{class:'add'},n[0]+' (DelayRatio)'),h('dd',{class:'add'},n[1]+' ('+n[2]+')'))}
  if(r.ShowStanceList){
    f('Toughness (ShowStanceList)',['{ '+Object.values(STANCE).map(([i,label])=>label+': '+fmt(val(r.ShowStanceList[i]||0))).join(', ')+' }',
      r.StanceDamageType&&r.StanceDamageType!=='None'?[' · ',elementName(r.StanceDamageType)]:null]);
    if(num('StanceDamageDisplay')!==undefined)f('Shown in game as (StanceDamageDisplay)',fmt(num('StanceDamageDisplay')));
  }
  box.append(facts.length?h('dl',{class:'facts'},facts):h('div',{class:'small mute'},'This skill’s table row has no energy or toughness fields.'),
    h('div',{class:'small mute'},'These are reference values for the whole skill. Individual parts scale from them, so one hit or ability need not give this amount.'));
  return box;
}

/* hint: how to read the formulas */
function defView(def,pm,skill,custom,hint){
  const out=h('section',{id:'defview'});
  out.append(h('h3',null,def.name),h('div',{class:'small mute'},def.kind+' in '+stem(def.file)+(def.parent?', declared under '+def.parent:'')));
  if(hint)out.append(hint);
  if(S.oldFiles.has(def.file))out.append(h('div',{class:'note small'},'This copy is in the older data format; its inputs are not filled in.'));
  const refs=referenceBox(def,skill);if(refs)out.append(refs);
  const status=statusBox(def,pm);if(status)out.append(status);
  const same=S.defs.get(def.name)||[];
  if(same.length>1)out.append(h('div',{class:'note'},'This name has '+same.length+' definitions: ',same.map((d,i)=>h('button',{class:'link',style:'margin-right:10px',onclick:()=>showDef(d)},(d===def?'▸ ':'')+(i+1)+'. '+stem(d.file)+(d.parent?' / '+d.parent:'')))));
  const back=[...(S.back.get(def.name)||new Map()).values()];
  if(back.length){
    const links=back.map((d,i)=>[i?', ':'',h('button',{class:'link',onclick:()=>showDef(d)},d.name)]);
    /* common modifiers are mentioned hundreds of times, so long lists start folded */
    out.append(back.length>20?h('details',{class:'small'},h('summary',{class:'k'},'Mentioned by '+back.length+' definitions'),h('div',null,links)):h('div',{class:'small'},h('span',{class:'k'},'Mentioned by: '),links));
  }
  const dv=def.body.DynamicValues,inputs=dv&&(dv.Floats||dv.Values);
  if(inputs&&Object.keys(inputs).length)out.append(h('details',null,h('summary',null,'Declared inputs ('+Object.keys(inputs).length+')'),h('div',{class:'scroll'},h('table',null,Object.entries(inputs).map(([k,x])=>h('tr',null,h('td',{class:'mono'},S.names.get(Number(k))||'h'+k),h('td',null,readInfo(x)),givenCell(pm.get(Number(k)))))))));
  const ctx={def,pm,skill,custom},ownMods=def.kind==='ability'&&isObj(def.body.Modifiers)?Object.keys(def.body.Modifiers):[];
  if(ownMods.length)out.append(h('div',null,h('span',{class:'k'},'Modifiers declared here: '),ownMods.map((n,i)=>[i?', ':'',ref(n,def,true)])));
  const tree=h('div',{class:'tree'});
  for(const [k,v] of Object.entries(def.body)){
    if(k==='Name'||k==='DynamicValues'||(k==='Modifiers'&&def.kind==='ability'))continue;
    const s=idNode(k,v,ctx)||inline(v,k,ctx);
    tree.append(s!==null?h('div',null,h('span',{class:'k'},k+': '),s):h('div',null,h('div',{class:'cap'},LABEL[k]||k),node(v,k,ctx)));
  }
  if(!tree.children.length)tree.append(h('div',{class:'mute'},'No other fields.'));
  const raw=h('details',null,h('summary',null,'Raw JSON'));raw.addEventListener('toggle',()=>{if(raw.open&&raw.children.length===1)raw.append(h('pre',null,JSON.stringify(def.body,null,2)))});
  out.append(tree,raw);return out;
}

function levelPicker(en,levels){
  if(levels.length<2)return null;
  const light=en.group==='Light Cones';
  const s=h('select',{id:'slv',onchange:e=>{S.skillLevel=+e.target.value||null;render()}},h('option',{value:'',selected:!S.skillLevel},light?'Superimposition '+lcDefault(en.skillId)+' (default)':'Default for each skill'),levels.map(l=>h('option',{value:l,selected:l===S.skillLevel},(light?'Superimposition ':'Level ')+l)));
  return h('label',null,light?'Superimposition ':'Skill level ',s);
}
/* the Eidolon selector of a skill whose level follows another character's Eidolon (AvatarSeriesSkill: Aeon ★ Aha's
   Eidolon 0/2); the condition parameter is "owner ID.Eidolon". Shared by the Skill text and Abilities tabs. */
function eidolonPicker(id){
  const list=seriesRows(id);if(!list.length)return null;
  const cond=r=>String((r.UnlockCondition||{}).Param||'').split('.').map(Number);
  const owner=S.ents.find(e=>e.group==='Characters'&&e.id===cond(list[0])[0]),name=owner?owner.name||owner.label:'Avatar '+cond(list[0])[0];
  return h('div',{class:'row versions',role:'group','aria-label':name+' Eidolon'},h('span',{class:'mute small'},name+':'),list.map(r=>{const on=(S.seriesLevel||1)===r.Level;
    return h('button',{class:on?'on':'','aria-pressed':String(on),onclick:()=>{if(on)return;S.seriesLevel=r.Level;render()}},'Eidolon '+(cond(r)[1]||0))}));
}
/* where the texts and values are of an event character that Currency Wars has Off-Field only (King Pom-Pom) */
const warsLinks=l=>l.map((e,i)=>[i?', ':'',entityLink(e),h('span',{class:'mute small'},' '+e.id)]);
const warsNote=en=>!offFieldOnly(en)?null:h('div',{class:'note small'},'The numbers here are from the character’s own skill rows (ActivityAvatarSkillConfig). Currency Wars has this character Off-Field only, and the Off-Field version has other skill rows (GridFightBackBESkillConfig). Their texts and numbers are on its page in Currency Wars: ',warsLinks(warsRoles(en)));
const LEVEL_NOTE='Defaults: 6 for Basic ATK, memosprite skills and memosprite talents; 10 for Skill, Ultimate, character talents, Elation Skill and Assist; otherwise 1. Skills with a lower maximum are capped. Eidolon level bonuses are not applied.';
function groupName(en,g){
  if(g.event)return g.event;
  if(g.nameKey)return keyText(g.nameKey);
  if(g.nameHash)return text(g.nameHash);
  const names=g.trigger?skillRows(en).filter(x=>g.attack?x.AttackType===g.attack:x.SkillTriggerKey===g.trigger).map(x=>en.group==='Monsters'?gameName(x.SkillName):text(x.SkillName)).filter(Boolean):[];
  return names.length?[...new Set(names)].join(' / '):undefined;
}

/* a folded box, filled when it is opened; whether it is open is remembered while the page is redrawn */
function folded(key,title,fill){
  const box=h('details',{open:!!S.navOpen[key],ontoggle:()=>{if(box.open&&box.children.length===1)box.append(fill());S.navOpen[key]=box.open}},h('summary',null,title));
  if(box.open)box.append(fill());
  return box;
}
/* every input that a definition or config reads, by hash or by name: its DynamicHashes and Hash numbers and all its strings
   (the inputs it declares are keys, which do not count) */
function namesUsed(o,out,key){
  if(Array.isArray(o))for(const x of o)namesUsed(x,out,key);
  else if(isObj(o)){for(const k in o)namesUsed(o[k],out,k)}
  else if(typeof o==='string'||typeof o==='number'&&(key==='DynamicHashes'||key==='Hash'))out.add(o);
  return out;
}
/* The entry's config file: the inputs it declares, with their values on this page, its CustomValues and the file itself
   (user, 2026-12-13: an input that no ability reads was nowhere on the site). g: the entry's abilityGroups. key: what remembers which of its boxes are
   open, as the page of a character has two such files */
function configBox(en,g,key='config'){
  const cfg=en.config&&S.configs.get(en.config);if(!cfg)return null;
  const dv=cfg.d.DynamicValues||{},inputs=Object.entries(dv.Floats||dv.Values||{}),custom=Object.entries(cfg.d.CustomValues||{}),file=en.config+'.json';
  const table=list=>{
    const used=namesUsed(cfg.d,new Set()),pm=paramMap(en,null);
    mapAll([...g.groups.flatMap(x=>x.names).flatMap(n=>S.defs.get(n)||[]),...g.mods,...g.templates],d=>namesUsed([d.body,d.status&&d.status.ReadParamList],used));
    /* an enemy's AI file asks for some, too (core/ai.js) */
    const {d:ai}=en.group==='Monsters'&&hasAi(en)?aiFileOf(en):{},asked=namesUsed(ai||{},new Set()),has=(set,k)=>set.has(Number(k))||set.has(S.names.get(Number(k)));
    const byAi=k=>!has(used,k)&&has(asked,k),unused=k=>!has(used,k)&&!has(asked,k),n=list.filter(([k])=>unused(k)).length;
    return h('div',null,h('div',{class:'small mute'},n?n+(n>1?' are':' is')+' marked “not used”: none of its abilities and modifiers reads '+(n>1?'them':'it')+', nor does the config itself'+(ai?' or its AI file':'')+'.':'Each is read by one of its abilities or modifiers, or by the config itself'+(list.some(([k])=>byAi(k))?' or its AI file':'')+'.'),
      h('div',{class:'scroll'},h('table',null,list.map(([k,x])=>{const p=pm.get(Number(k));return h('tr',null,h('td',{class:'mono'},S.names.get(Number(k))||'h'+k),h('td',null,readInfo(x)),
        h('td',{class:'formula'},p&&p.value!==undefined?inputValue(p,Number(k)):null),h('td',{class:'mute small'},unused(k)?'not used':byAi(k)?'only used by its AI file':null))}))));
  };
  return h('div',{class:'small add cfgbox'},
    inputs.length?folded(key+'Inputs','Declared inputs of '+file+' ('+inputs.length+')',()=>table(inputs)):h('div',{class:'mute'},file+' declares no inputs.'),
    custom.length?folded(key+'Custom','CustomValues of '+file+' ('+custom.length+')',()=>h('div',{class:'scroll'},h('table',null,custom.map(([k,v])=>h('tr',null,h('td',{class:'mono'},k),h('td',{class:'formula'},fmt(v),customLink(v))))))):null,
    folded(key+'Raw','Raw JSON of '+file,()=>h('pre',null,JSON.stringify(cfg.d,null,2))));
}

function abilitiesTab(en){
  const g=abilityGroups(en),nav=h('div',{class:'deflist'});
  /* what a character has in the overworld (user, 2027-01-02): a section below, and its modifiers and task templates in the boxes with the others; the single-file viewer
     has none of it (class add) */
  const world=overworldView(en),w=world&&abilityGroups(world),outside=d=>!!w&&(w.files.has(d.file)||w.groups.some(x=>x.names.includes(d.name)));
  /* the overworld config of another character, which this one names without a skill for the overworld (core/entities.js) */
  const lender=w&&en.overworldOf!==undefined?S.ents.find(x=>x.group==='Characters'&&x.id===en.overworldOf):null;
  const both=kind=>w?[...g[kind],...w[kind].filter(d=>!g[kind].includes(d))]:g[kind];
  const namesOf=x=>[...x.groups.flatMap(y=>y.names),...x.mods.map(d=>d.name),...x.templates.map(d=>d.name)];
  /* Voracity Corrosion: the stage's, or Divine Skull's own (ui/corrosion.js) */
  const corrosion=corrosionOf(en,en.row,S.stageCtx),extra=corrosion?corrosionNames(corrosion):[];
  const own=new Set([...namesOf(g),...w?namesOf(w):[],...extra]),listed=new Set(g.groups.flatMap(x=>x.names));
  /* the abilities of linked summoners or servants, without repeating names already listed */
  const others=linkedEntities(en).map(link=>{
    const x=abilityGroups(link.en),groups=x.groups.map(y=>Object.assign({},y,{names:y.names.filter(n=>!listed.has(n))})).filter(y=>y.names.length);
    groups.forEach(y=>y.names.forEach(n=>listed.add(n)));
    return Object.assign(link,{groups,names:new Set(namesOf(x))});
  }).filter(x=>x.groups.length);
  const mine=new Set([...own,...others.flatMap(x=>[...x.names])]);
  if(!S.def){const first=[...g.groups,...w?w.groups:[]].flatMap(x=>x.names).find(n=>S.defs.has(n));S.def=first?S.defs.get(first)[0]:g.mods[0]||null}
  /* values come from whichever entity the shown definition belongs to */
  const link=S.def&&!own.has(S.def.name)&&others.find(x=>x.names.has(S.def.name)),owner=link?link.en:S.def&&outside(S.def)?world:en;
  const skill=S.def?skillOf(owner,S.def):null,pm=corrosionInputs(corrosion,S.def,paramMap(owner,S.def));
  const entry=(name,d)=>h('button',{class:'item'+(S.def&&(d?S.def===d:S.def.name===name)?' on':''),onclick:()=>{if(d)showDef(d);else openDef(name)},disabled:!d&&!S.defs.has(name)},name,!d&&!S.defs.has(name)?h('span',{class:'badge'},'not defined'):null);
  for(const [kind,title,items] of [['mods','Modifiers',both('mods')],['templates','Task templates',both('templates')]])if(items.length){
    /* one that is open on screen (a link led to an entry in it) stays open on the same page, so the list keeps its place */
    const now=$('nav-'+kind),stays=!!now&&now.open&&now.dataset.of===en.key;
    const box=h('details',{class:'navbox',id:'nav-'+kind,'data-of':en.key,open:!!S.navOpen[kind]||stays||items.includes(S.def)},h('summary',{class:'cap'},title+' ('+items.length+')'),h('div',null,[...items].sort((a,b)=>a.name.localeCompare(b.name)).map(d=>entry(d.name,d))));
    box.querySelector('summary').addEventListener('click',()=>{S.navOpen[kind]=!box.open});
    nav.append(box);
  }
  /* class sid: skill IDs, an addition over the single-file viewer (ARCHITECTURE.md) */
  const groupIds=(of,x)=>of.group==='Light Cones'?[of.skillId]:x.trigger&&!x.skillId?[...new Set(groupRows(of,x).map(r=>r.SkillID))]:[];
  const addGroups=(of,groups,to=nav)=>{for(const x of groups){const nm=groupName(of,x),ids=groupIds(of,x);
    const part=[h('div',{class:'cap'},x.title,nm?h('span',{class:'nm'},' ('+nm+')'):null,ids.length?h('span',{class:'nm sid'},' · '+ids.map(id=>{const p=participantId(id);return id+(p===undefined?'':' · Participant ID '+p)}).join(', ')):null),...x.names.map(n=>entry(n))];
    /* an event's abilities: a section the single-file viewer does not have */
    to.append(...x.event?[h('div',{class:'add'},part)]:part)}};
  if(corrosion)nav.append(h('div',{class:'add'},h('div',{class:'cap'},titleOf(corrosion)),extra.map(n=>entry(n))));
  addGroups(en,g.groups);
  if(w){const part=h('div',{class:'add'},h('div',{class:'linked'},'Overworld abilities',lender?[': ',entityLink(lender)]:null));addGroups(world,w.groups,part);nav.append(part)}
  for(const x of others){nav.append(h('div',{class:'linked'},x.relation+' abilities: ',entityLink(x.en)));addGroups(x.en,x.groups)}
  const controls=h('div',{class:'row defset'},h('label',null,h('input',{type:'checkbox',id:'fx',checked:S.hideFx,onchange:e=>{S.hideFx=e.target.checked;render()}}),' Hide visual, sound, UI and timing details'),/* a skill that follows another character's Eidolon has no skill level: its Eidolon selector instead */
    skill&&skill.row&&seriesRows(skill.row.SkillID).length?eidolonPicker(skill.row.SkillID):levelPicker(owner,levelsOf(skillRows(skill?skill.en:owner))));
  const out=h('div',null,g.basis?h('div',{class:'note small'},g.basis,g.note?h('span',{class:'add'},g.note):null,
    en.overworld?h('span',{class:'add'},' '+(w?w.basis+(lender?' They are those of '+lender.label+': this character’s row names that config (AdventurePlayerID '+en.row.AdventurePlayerID+'), but the character has no skills for the overworld, so they are probably not used.':''):en.overworld+'.json is not in the data folder, so its overworld abilities are unknown.')):null):null,warsNote(en),
    /* the overworld's modifiers are in the list of the character, but they read the inputs of the other config */
    configBox(en,!w?g:{...g,groups:g.groups.map(x=>({...x,names:x.names.filter(n=>!(S.defs.get(n)||[]).some(outside))})),mods:g.mods.filter(d=>!outside(d)),templates:g.templates.filter(d=>!outside(d))}),
    w?configBox(world,w,'overworld'):null,controls);
  if(en.group==='Light Cones')out.append(h('div',{class:'small mute'},'Default superimposition: 5 for 4-star and lower and for 24XXX; otherwise 1.'+(rows('equip').some(r=>r.SkillID===en.skillId)?'':' EquipmentConfig has no row for this Light Cone, so its rarity is unknown.')));
  if(!S.textmap&&g.groups.some(x=>x.trigger))out.append(h('div',{class:'small mute'},'Load TextMapEN.json to see skill names in brackets.'));
  const adf=[...pm.values()].some(x=>/^#ADF_/.test(x.label)&&x.title),beParams=[...pm.values()].some(x=>/^#BattleEvent\[/.test(x.label)),ownNames=[...pm.values()].some(x=>!x.title);
  /* class add: only names from other configs, which the single-file viewer does not show. It is in the definition, not above the
     list: only some definitions have it, and the list would move with it */
  const hint=!(ownNames||adf||pm.size&&!(en.un||en.cw&&!en.cw.char))?null:h('div',{class:'small mute'+(ownNames?'':' add')},en.cw&&!en.cw.char&&!en.cw.kind&&!en.cw.plot?'In formulas, hover an underlined number to see its source: #ADF_2 is this equipment’s ParamList[1] (counting from 0; see Overview for the list). A name in place of a number has no known value.':
    ['In formulas, hover an underlined number to see its source: '+(adf?'#ADF_2 is the second parameter of the table row that starts the ability (ParamList[1], counting from 0; values like 0.4/0.6 are those of different rows, such as levels), ':'')+(beParams?'#BattleEvent[2] means parameter index 2 of the Battle Event’s ParamList in BattleEventConfig (its Overview lists them as Event parameters), and ':'')+'SkillP01[2] means parameter index 2 of SkillP01 (counting from 0)',h('span',{class:'add'},', followed by the input’s name in the files where that is known (#SkillP01_P3_…, counting from 1)'),'. A name in place of a number has no known value.']);
  if(en.group==='Monsters'&&skillRows(en).some(x=>x.overriddenAt))out.append(h('div',{class:'small mute'},OVERRIDE_NOTE));
  if(skillRows(en).length&&!['Light Cones','Monsters'].includes(en.group))out.append(en.cwv&&en.cwv.v==='Back'?h('div',{class:'small mute'},roleLevelNote(en)):h('details',{class:'small mute'},h('summary',null,'Which skill level is used'),en.cwv?roleLevelNote(en):LEVEL_NOTE));
  const view=S.def?h('div',null,mine.has(S.def.name)?null:h('div',{class:'small mute'},'Followed a link outside this entity’s lists.'),corrosion&&S.def.name===corrosion.modifier?corrosionValues(corrosion):null,defView(S.def,pm,skill,mine.has(S.def.name)?customInputs(owner):null,hint)):h('div',null,hint,h('div',{class:'note'},'No definitions to show: the data folder has no ability definitions for this entity.'));
  out.append(h('div',{class:'split'},nav,view));return out;
}

export {fieldNode, namesUsed, readInfo, customLink, idLink, inputValue, eidolonPicker, REF_KEYS, FX, FX_FIELDS, NEST, isFx, poolSkillName, poolSkills, grantedPools, showDef, openDef, ref, attackTypeName, formula, FLAG_FIELDS, flagNode, inline, LABEL, STAT, HEAL, summary, isMonsterSkill, energyBase, ENUM_INDEX, enumNote, annotate, node, referenceBox, defView, levelPicker, LEVEL_NOTE, warsLinks, warsNote, groupName, abilitiesTab, customInputs, folded};
