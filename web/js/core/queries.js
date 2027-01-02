import {withIcon} from '../ui/images.js';
import {stableHash, stem, isObj, val} from './decode.js';
import {S} from './state.js';
import {abilitiesIn as listedIn} from './classify.js';
import {rows, text, keyText} from './text.js';
import {uniqueBy, variantKey, withOverride} from './entities.js';
import {h, fmt} from '../ui/dom.js';
import {poolSkills, grantedPools, ref} from '../ui/ability.js';
import {openEntity, paramLine, keyBlock} from '../ui/text.js';
import {plotAbilityBasis, frontSkillRows, roleSkillLevel, cwOwnSkill, isServantEntry, hasVersions, linkedView} from './cw.js';
import {kindAbilityBasis} from './cwmore.js';
import {uniAbilities, uniAbilityBasis} from './universe.js';

/* the event's file (ConfigAbility/Activity) an ability is in, if it is in no other */
const eventFile=name=>{const defs=S.defs.get(name)||[];return defs.length&&defs.every(d=>/(^|\/)ConfigAbility\/Activity\//.test(d.file))?defs[0].file:undefined};
/* the files that define these names, without those that belong to nobody: using a global modifier does not pull in the whole file */
const fileOf=names=>new Set([...names].flatMap(n=>(S.defs.get(n)||[]).map(d=>d.file)).filter(f=>!S.sharedFiles.has(f)));
/* definitions from a set of files, in their original order */
const from=(map,files)=>{const {order}=S.index;return [...files].flatMap(f=>map.get(f)||[]).sort((a,b)=>order.get(a)-order.get(b))};
/* What a character has in the overworld (user, 2027-01-02), by the skills of its config there (overworldView): the attack, the Technique, and what is always on
   (UseType Passive; the game writes MazeCommonPassve). attack: the AttackType of the skill's rows, as those of the overworld attack have no SkillTriggerKey; that
   NormalAtk is the attack and MazeSkill the Technique is told by their names, and for the Technique also by the config's inputs, which are its row's parameters.
   files: those whose modifiers and templates are the character's */
const OVERWORLD_SKILLS={NormalAtk:['MazeNormal','overworld attack'],MazeSkill:['Maze','Technique']};
function overworldGroups(en){
  const {d}=S.configs.get(en.config),skills=new Map(),groups=[],used=new Set(),{abilitiesIn,defsIn}=S.index;
  const skill=(name,names,passive)=>{if(!skills.has(name))skills.set(name,{names:[],passive});skills.get(name).names.push(...names.filter(Boolean))};
  const add=(title,names,extra)=>{const n=[...new Set(names)].filter(x=>!used.has(x));if(n.length){groups.push({title,names:n,...extra});n.forEach(x=>used.add(x))}};
  for(const s of d.SkillList||[])skill(s.Name,[s.EntryAbility,s.PrepareAbility],s.UseType==='Passive');
  for(const s of d.SkillAbilityList||[])skill(s.Skill,s.AbilityList||[]);
  for(const [name,{names,passive}] of skills){const [attack,what]=OVERWORLD_SKILLS[name]||[];add(name+(what?': '+what:passive?': passive':''),names,attack&&{trigger:name,attack})}
  add('Other abilities in the config',listedIn(d));
  const files=fileOf(used),base=en.config.replace(/_Config$/,'')+'_',count=[...used].filter(n=>(S.defs.get(n)||[]).some(d=>d.kind==='ability')).length;
  add('Not listed in the config',from(abilitiesIn,[...files].filter(f=>stem(f).startsWith(base))).map(d=>d.name),{unnamed:true});
  const defs=from(defsIn,files);
  return {groups,basis:'Overworld abilities come from '+en.config+'.json.',note:'',mods:defs.filter(d=>d.kind==='modifier'),templates:defs.filter(d=>d.kind==='template'),count,files};
}
function abilityGroups(en,countOnly){
  if(en.outside)return overworldGroups(en);
  const groups=[],used=new Set();let basis='',note='',own=null;
  /* unnamed: in its file or named like it, but no config or table names them */
  const add=(title,names,extra)=>{const n=[...new Set(names)];if(n.length){groups.push(Object.assign({title,names:n},extra));n.forEach(x=>used.add(x))}};
  const {abilities,abilitiesIn,defsIn}=S.index;
  const cfg=en.config&&S.configs.get(en.config);
  /* An event's abilities that a character's config lists under a skill without starting it with them get a section of their own, the last
     of the config's (user, 2026-12-23): Saber's Talent lists three of a story fight of 3.4 (Activity_FateStory_Ability), which only that fight's
     Battle Event uses. By the folder of the file, not by name; an event's own characters keep theirs. File -> {names, skills} */
  const events=new Map(),player=(['Characters','Servants'].includes(en.group)||hasVersions(en))&&!!cfg&&!/(^|\/)ConfigCharacter\/Activity\//.test(cfg.path);
  const fromConfig=()=>{
    const passive=(cfg.d.AbilityList||[]).map(a=>typeof a==='string'?a:a.Name),started=new Set([...(cfg.d.SkillList||[]).flatMap(s=>[s.EntryAbility,s.PrepareAbility]),...passive]);
    const apart=(n,skill)=>{const f=player&&!started.has(n)&&eventFile(n);if(!f)return false;
      if(!events.has(f))events.set(f,{names:new Set(),skills:new Set()});events.get(f).names.add(n);events.get(f).skills.add(mazeLabel(skill));return true};
    for(const s of cfg.d.SkillAbilityList||[])add(mazeLabel(s.Skill),(s.AbilityList||[]).filter(n=>!apart(n,s.Skill)),{trigger:s.Skill});
    if(!cfg.d.SkillAbilityList)for(const s of cfg.d.SkillList||[])add(mazeLabel(s.Name),[s.EntryAbility,s.PrepareAbility].filter(Boolean),{trigger:s.Name});add('Other abilities in the config',passive.filter(n=>!used.has(n)))};
  if(en.group==='Ability files')add('Abilities in this file',(abilitiesIn.get(en.file)||[]).map(d=>d.name));
  else if(en.group==='Skill pools'){for(const sk of poolSkills(en.pool))add('Skill '+sk.id+(sk.name?' '+sk.name:''),sk.abilities,{trigger:sk.name,skillId:sk.id});basis='From '+stem(en.file)+'.json (ConfigCommonSkillPool).'}
  else if(en.group==='Light Cones'){const table=rows('equipSkill').filter(r=>r.SkillID===en.skillId).map(r=>r.AbilityName);add('Light Cone abilities',[...table,...(S.lc.get(en.id)||[])].filter(Boolean));basis='Linked by EquipmentSkillConfig, or by the ID in the ability or modifier name.'}
  else if(en.group==='Relics'){const by={};const linked=new Map(S.relics.get(en.id)||[]);for(const r of relicRows(en))if(r.AbilityName)linked.set(r.AbilityName,r.RequireNum);for(const [n,pieces] of linked)(by[pieces||0]=by[pieces||0]||[]).push(n);for(const k of Object.keys(by).sort())add(+k?k+'-piece effect':'Abilities (piece count not stated)',by[k]);basis='Linked by RelicSetSkillConfig, or by the set ID in the ability’s inputs or modifier names.'}
  /* Currency Wars characters: a version at a star (core/cw.js roleView). On-Field: its config (GridFightRoleStar
     JsonOverrideConfig). Off-Field: its Battle Event (BEID) as the Viewer shows it, and BackAbilityName. Their servants likewise
     (servantView): GridFightServantStar's config or the normal game's, and GridFightBackServant's Battle Event */
  else if(hasVersions(en)){
    const w=en.cwv,servant=isServantEntry(en);
    if(w&&w.v==='Back'){
      if(w.cfgRow)add('Listed in GridFightBackBEConfig',w.cfgRow.AbilityList||[]);
      if(cfg)fromConfig();
      if(w.r.BackAbilityName)add('Off-Field stage ability',[w.r.BackAbilityName]);
      basis='Off-Field: Battle Event '+w.be+' ('+(servant?'GridFightBackServant ServantBEID':'GridFightRoleStar BEID')+')'+(cfg?', its config '+en.config+'.json':en.config?'; its config '+en.config+'.json is not in the data folder':'')+(servant?'.':', and the stage ability BackAbilityName.');
    }else if(w){if(cfg){fromConfig();
      /* the groups of Currency Wars' own skills first, as on the Skill text tab (user, 2026-12-12) */
      if(!countOnly){const own=new Set(skillRows(en).filter(r=>cwOwnSkill(en,r)).map(r=>r.SkillTriggerKey).filter(Boolean)),first=groups.filter(g=>own.has(g.trigger));if(first.length){const rest=groups.filter(g=>!own.has(g.trigger));groups.splice(0,groups.length,...first,...rest)}}
      basis='On-Field: skill groups from '+en.config+'.json ('+(!servant?'GridFightRoleStar JsonOverrideConfig':w.r.JsonOverrideConfig?'GridFightServantStar JsonOverrideConfig':'the normal game’s, from AvatarServantConfig: Currency Wars has none of its own for it')+').'}else basis=en.config?en.config+'.json is not in the data folder.':'No config for its On-Field version (GridFightRoleStar JsonOverrideConfig).'}
  }
  /* Currency Wars Plot Armor: the battle abilities core/cw.js links to it (inferred; no table names them) */
  else if(en.cw&&en.cw.plot){for(const a of en.cw.abilities||[])add('Battle ability',[a.name,...a.more]);basis=plotAbilityBasis(en)}
  /* Bonds and Affixes: the stage abilities their buffs name; Investment Strategies: the one linked by the buff ID in their
     parameters (core/cwmore.js); the other kinds name none */
  else if(en.cw&&en.cw.kind){for(const a of en.cw.abilities||[])add('Stage ability',[a.name,...a.more],a.of?{nameHash:(rows('cwSubTrait').find(x=>x.ID===a.of)||{}).SubTraitName}:undefined);basis=kindAbilityBasis(en)}
  /* Simulated and Divergent Universe (core/universe.js): the stage abilities that the stage buffs of a Blessing, an Equation, … name */
  else if(en.un){for(const a of uniAbilities(en))add('Stage ability'+(a.of?' ('+a.of+')':''),[a.name,...a.more]);basis=uniAbilityBasis(en)}
  /* Currency Wars equipment: the ability its GridFightEquipment row names; values come from the row (paramMap) */
  else if(en.cw){if(en.row.AbilityName)add('Equipment ability',[en.row.AbilityName]);basis='The ability named by GridFightEquipment (AbilityName).'}
  else{
    if(en.cfgRow){add('Listed in BattleEventConfig',en.cfgRow.AbilityList||[]);basis='Listed names come from BattleEventConfig. '}
    if(cfg){fromConfig();basis+='Skill groups come from '+en.config+'.json.'}
    else if(en.group==='Characters'&&en.prefix){
      const mine=abilities.filter(d=>d.name.startsWith(en.prefix+'_'));
      const by={};for(const d of mine){const rest=d.name.slice(en.prefix.length+1);const m=rest.match(/^(SkillMaze|SkillP?\d+|PassiveSkill\d*|Passive|Insert)/);(by[m?m[1]:'Other']=by[m?m[1]:'Other']||[]).push(d.name)}
      Object.keys(by).sort().forEach(k=>add(mazeLabel(k),by[k],{trigger:k,unnamed:true}));
      basis='Grouped by ability name, which is a guess: '+en.config+'.json is not in the data folder.';
    }else if(en.config)basis+=en.config+'.json is not in the data folder, so its skill abilities are unknown.';
  }
  if(en.nova&&!en.ownConfig){
    const re=new RegExp('^Avatar_Advanced_'+coreName(en)+'(_00)?_');
    add('Novaflare abilities',abilities.filter(d=>re.test(d.name)&&!used.has(d.name)).map(d=>d.name),{unnamed:true});
    basis+=' The Novaflare config is not in the data folder, so the skill groups are the normal version’s and Advanced abilities are listed separately.';
  }
  if(en.group==='Characters'){
    /* AvatarGlobalBuffConfig -> AvatarMazeBuff row -> InBattleBindingKey names the ability */
    for(const g of uniqueBy(rows('globalBuff').filter(r=>r.AvatarID===en.id),r=>r.MazeBuffID)){
      const buffs=rows('mazeBuff').filter(r=>r.ID===g.MazeBuffID),keys=buffs.map(r=>r.InBattleBindingKey).filter(Boolean);
      const files=new Set(keys.flatMap(k=>(S.defs.get(k)||[]).map(d=>d.file)));
      add('Global skill',[...keys,...from(abilitiesIn,files).map(d=>d.name),...buffs.map(r=>r.ModifierName).filter(Boolean)],{nameHash:g.Name});
    }
    const rest=names=>names.filter(n=>!used.has(n));
    for(const r of exRanksOf(en))add('EX Eidolon',rest([...r.RankAbility,...abilities.filter(d=>en.prefix&&d.name.startsWith(en.prefix+'_ExRank')).map(d=>d.name)]),{nameKey:r.Name});
    add('Eidolon abilities',rest(ranksOf(en).flatMap(r=>r.RankAbility||[])));
  }
  add('Technique buff modifier (AvatarMazeBuff)',mazeBuffs(en).map(r=>r.ModifierName).filter(n=>n&&!used.has(n)));
  if(en.group==='Characters'&&en.prefix){
    /* skill pools that the character's own files grant by name (e.g. Himeko • Nova's assist) */
    for(const p of grantedPools(fileOf(used)))for(const sk of poolSkills(p.pool))add('Granted skill '+sk.id+(sk.name?' '+sk.name:'')+(sk.title?' “'+sk.title+'”':'')+' (skill pool '+p.name+')',sk.abilities.filter(n=>!used.has(n)),{trigger:sk.name,skillId:sk.id});
    const mineFiles=fileOf(used);
    /* An event character: the files of its skills hold only its own abilities, also under other names (March 7th's SwordTrainingAbility_…, King Pom-Pom's
       StageAbility_GridFight_S2_Pam_00). Those of what is always on are for all characters (Avatar_Common_Ability). What it has in the overworld is a list of its own */
    if(en.sub==='Event')own=fileOf(groups.filter(g=>g.trigger).flatMap(g=>g.names));
    const outside=new Set(own&&S.configs.has(en.overworld)?listedIn(S.configs.get(en.overworld).d):[]);
    add('Not listed in the config',from(abilitiesIn,mineFiles).filter(d=>(own&&own.has(d.file)&&!outside.has(d.name)||d.name.startsWith(en.prefix+'_'))&&!used.has(d.name)).map(d=>d.name),{unnamed:true});
  }
  /* a monster's own files are the used files named after it; shared "Common" files are not */
  let ownFiles=null;
  if(en.group==='Monsters'){
    add('Listed in MonsterConfig (AbilityNameList)',(en.row.AbilityNameList||[]).filter(n=>!used.has(n)));
    /* skill pools that the monster's own files grant by name: their skills' abilities */
    const base0=en.config&&en.config.replace(/_Config(_.*)?$/,'')+'_',files0=new Set([...fileOf(used)].filter(f=>base0&&stem(f).startsWith(base0)));
    for(const p of grantedPools(files0))for(const sk of poolSkills(p.pool))add('Granted skill '+sk.id+(sk.name?' '+sk.name:'')+(sk.title?' “'+sk.title+'”':'')+' (skill pool '+p.name+')',sk.abilities.filter(n=>!used.has(n)),{trigger:sk.name,skillId:sk.id});
    const base=en.config&&en.config.replace(/_Config(_.*)?$/,'')+'_';
    ownFiles=new Set([...fileOf(used)].filter(f=>base&&stem(f).startsWith(base)));
    add('Not listed in the config',from(abilitiesIn,ownFiles).map(d=>d.name).filter(n=>!used.has(n)),{unnamed:true});
    if(cfg&&cfg.d.ParentConfigPath)basis+=' It names a parent config ('+stem(cfg.d.ParentConfigPath)+'), which is not merged in.';
  }
  for(const [f,x] of events){
    add('Event abilities',[...x.names].filter(n=>!used.has(n)),{event:stem(f).replace(/^Activity_/,'').replace(/_Ability(?=_|$)/,'')});
    note+=' It also lists abilities from an event’s file ('+stem(f)+'.json) under '+[...x.skills].join(', ')+'; the skill does not start with them, so they have a section of their own.';
  }
  const count=[...used].filter(n=>(S.defs.get(n)||[]).some(d=>d.kind==='ability')).length;
  if(countOnly)return {count,files:fileOf(used)};
  const files=fileOf(used);
  if(en.group==='Ability files')files.add(en.file);
  /* characters, servants and single files own their whole file; shared files, and an event's, only give modifiers declared under their
     own abilities. Of a file that is not the own one of an event's character also those that are under no ability */
  const ownFile=['Characters','Servants','Ability files'].includes(en.group);
  const near=ownFile?from(defsIn,files):S.index.all;
  const pick=kind=>near.filter(d=>d.kind===kind&&(ownFile&&!events.has(d.file)&&(!own||own.has(d.file)||!d.parent)||used.has(d.parent)||ownFiles&&ownFiles.has(d.file)));
  return {groups,basis,note,mods:pick('modifier'),templates:pick('template'),count};
}

const relicRows=en=>uniqueBy(rows('relicSkill').filter(r=>r.SetID===en.id),r=>r.RequireNum).sort((a,b)=>a.RequireNum-b.RequireNum);
/* PropertyList has scrambled field names: each item is one property name and one value */
const properties=r=>(r.PropertyList||[]).map(x=>{const v=Object.values(x);return v.find(y=>typeof y==='string')+': '+fmt(val(v.find(isObj)||0))});
/* 5 for 4-star and lower Light Cones and for 24XXX; otherwise 1 */
function lcDefault(skillId){
  const r=rows('equip').find(x=>x.SkillID===skillId),id=r?r.EquipmentID:skillId,stars=r&&String(r.Rarity||'').match(/\d+$/);
  return /^24\d{3}$/.test(String(id))||stars&&+stars[0]<=4?5:1;
}
const lcRowAtLevel=list=>pickRow(list,S.skillLevel||lcDefault(list[0].SkillID));

function skillRows(en){
  if(!en)return [];
  if(en.group==='Characters'){const ids=new Set(en.row.SkillList||[]);return rows('avatarSkill').filter(r=>ids.has(r.SkillID))}
  if(en.group==='Battle Events'){const ids=new Set((en.dataRow||{}).SkillIDList||[]);return rows('beSkill').filter(r=>ids.has(r.SkillID))}
  if(en.group==='Servants'){const ids=new Set(en.row.SkillIDList||[]);return rows('servantSkill').filter(r=>ids.has(r.SkillID))}
  if(en.group==='Light Cones')return rows('equipSkill').filter(r=>r.SkillID===en.skillId);
  if(en.group==='Skill pools'){const ids=new Set((en.pool.SkillList||[]).map(x=>x.SkillID));return rows('commonSkill').filter(r=>ids.has(r.SkillID))}
  if(en.group==='Monsters')return uniqueBy((en.row.SkillList||[]).flatMap(id=>rows('monsterSkill').filter(r=>r.SkillID===id)),r=>r.SkillID).map(r=>withOverride(en,r));
  /* a Currency Wars character's version at a star (core/cw.js roleView): every level of its skills */
  if(en.cwv){
    const w=en.cwv,servant=isServantEntry(en),among=(kind,ids)=>rows(kind).filter(r=>ids.includes(r.SkillID)),normal=servant?'servantSkill':'avatarSkill';
    return w.v==='Back'?among('beSkill',w.ids):[...(!w.ids.length?[]:named(w.r,normal,servant?among('cwServantSkill',w.ids):frontSkillRows(w.ids))),...among(normal,w.own)];
  }
  return [];
}
/* Currency Wars' rows for a skill of the normal game they replace (SkillOverrideSrc -> SkillOverrideDest of r) often have no name:
   then they get the replaced skill's (borrowed: its ID). The same row always gives the same copy */
const namedRows=new WeakMap();
function named(r,normal,list){
  const from=new Map((r.SkillOverrideDest||[]).map((d,i)=>[d,(r.SkillOverrideSrc||[])[i]])),first=new Map();
  const nameOf=id=>{if(!first.has(id))first.set(id,(rows(normal).find(x=>x.SkillID===id)||{}).SkillName);return first.get(id)};
  return list.map(x=>{
    const src=!x.SkillName&&from.get(x.SkillID),name=src&&nameOf(src);if(!name)return x;
    if(!namedRows.has(x))namedRows.set(x,{...x,SkillName:name,borrowed:src});return namedRows.get(x);
  });
}
/* Elation Skills: the Participant ID orders them in the Aha Instant, lowest first (ElationSkill.PriorityValue; the export
   leaves out 0). In game it is shown above the description, and its term (ExtraEffectConfig 10000030) is added to the
   description's tooltips although the skill's own list does not hold it. */
const PARTICIPANT_TERM=10000030;
function participantId(skillId){const r=rows('elationSkill').find(x=>x.ElationSkillID===skillId);return r?r.PriorityValue??0:undefined}
/* Novaflare is the overhauled version of some characters, switchable in game; its files say "Advanced".
   Its skill and Eidolon IDs are 1000000 + the normal ones. */
const NOVA=1000000,isNovaName=n=>/(^|_)Advanced_/.test(n||'');
const coreName=en=>String(en.prefix||'').replace(/^Avatar_/,'').replace(/_00$/,'');
const hasNova=en=>!!en&&en.group==='Characters'&&(!!en.nova||rows('skillTree').some(r=>r.AvatarID===en.id&&r.EnhancedID)||(en.row.SkillList||[]).some(id=>rows('avatarSkill').some(r=>r.SkillID===NOVA+id))||isNovaName(novaConfig(en)));
function novaConfig(en){
  const plain=x=>String(x).replace('Advanced_','').replace('_00_','_');
  return [...S.configs.keys()].find(k=>isNovaName(k)&&plain(k)===plain(en.config));
}
const novaViews=new WeakMap(),novaIds=(ids,kind,key)=>(ids||[]).map(id=>rows(kind).some(r=>r[key]===NOVA+id)?NOVA+id:id);
function novaView(en){
  if(!en||en.nova||!hasNova(en))return en;
  if(!novaViews.has(en)){
    const config=novaConfig(en);
    novaViews.set(en,Object.assign({},en,{nova:true,base:en,config:config||en.config,ownConfig:!!config,overworld:en.overworldNova||en.overworld,
      row:Object.assign({},en.row,{SkillList:novaIds(en.row.SkillList,'avatarSkill','SkillID'),RankIDList:novaIds(en.row.RankIDList,'avatarRank','RankID')})}));
  }
  return novaViews.get(en);
}
/* A character, in the version on screen, as it is in the overworld: with the config that it has there (en.overworld, core/entities.js), and so with other abilities, modifiers
   and inputs; its skills are the same. null where it has none, or where that is not in the data folder */
const overworldViews=new WeakMap();
function overworldView(en){
  if(!en||!en.overworld||!S.configs.has(en.overworld))return null;
  if(!overworldViews.has(en))overworldViews.set(en,Object.assign({},en,{config:en.overworld,overworld:undefined,outside:true}));
  return overworldViews.get(en);
}
/* servant IDs seen so far are 10000 + the summoner's character ID */
const isServant=en=>!!en&&(en.group==='Servants'||en.group==='Battle Events'&&/^Servant_/.test(en.config||''));
function summonerOf(en){return isServant(en)?S.ents.find(x=>x.group==='Characters'&&x.id===en.id-10000):null}
/* both Trailblazers of a Path share the servant */
function summonersOf(en){
  const main=summonerOf(en);if(!main)return [];
  if(variantKey(main)!=='Avatar_Player')return [main];
  return S.ents.filter(x=>x.group==='Characters'&&variantKey(x)==='Avatar_Player'&&x.row.AvatarBaseType===main.row.AvatarBaseType).sort((a,b)=>a.id-b.id);
}
/* a character's servants, or a servant's summoners */
function linkedEntities(en){
  if(en.cwv)return linkedView(en);
  if(isServant(en))return summonersOf(en).map(x=>({relation:'Summoner',en:x}));
  if(en.group!=='Characters')return [];
  const found=S.ents.filter(x=>isServant(x)&&summonersOf(x).some(c=>c.id===en.id));
  /* a Battle Event version of a servant is only listed when there is no servant entry for it */
  return found.filter(x=>x.group==='Servants'||!found.some(y=>y.group==='Servants'&&y.id===x.id)).map(x=>({relation:'Servant',en:x}));
}
/* (a Currency Wars servant's subtitle is its character, on whose page it is linked) */
const entityLink=e=>[h('button',{class:'link',title:'ID '+(e.cw&&e.cw.sid||e.id),onclick:()=>openEntity(e)},e.label),e.sub&&!e.cwv?h('span',{class:'mute small'},' '+e.sub):null];
function ranksOf(en){const c=isServant(en)?summonerOf(en):en;if(!c||c.group!=='Characters')return [];const ids=new Set(c.row.RankIDList||[]);return uniqueBy(rows('avatarRank').filter(r=>ids.has(r.RankID)),r=>r.RankID).sort((a,b)=>a.Rank-b.Rank)}
function exRanksOf(en){const c=isServant(en)?summonerOf(en):en;return c&&c.group==='Characters'?uniqueBy(rows('avatarExRank').filter(r=>r.AvatarID===c.id),r=>r.RankID):[]}
/* one row (the highest level) per trace; Novaflare rows are marked with EnhancedID */
function traceRows(en){
  const c=isServant(en)?summonerOf(en):en;if(!c||c.group!=='Characters')return [];
  const groups=new Map();
  for(const r of rows('skillTree'))if(r.AvatarID===c.id&&(c.nova||!r.EnhancedID)){if(!groups.has(r.PointTriggerKey))groups.set(r.PointTriggerKey,[]);groups.get(r.PointTriggerKey).push(r)}
  return [...groups.values()].map(g=>{const own=g.filter(r=>r.EnhancedID);return pickRow(own.length?own:g,Infinity)}).sort((a,b)=>String(a.PointTriggerKey).localeCompare(String(b.PointTriggerKey),undefined,{numeric:true}));
}
function traceBlocks(en){
  const all=traceRows(en),out=[],major=all.filter(r=>r.PointDesc),minor=all.filter(r=>(r.StatusAddList||[]).length);
  const suffix=en.nova?' (Novaflare)':'';
  if(major.length)out.push(h('div',{class:'cap'},'Traces'+suffix),...major.map(r=>{
    const name=keyText(r.PointName);
    return h('article',{class:'skill'},h('h3',null,withIcon(r.IconPath,'icon',r.PointTriggerKey+(name?': '+name:''))),
      h('div',{class:'small mute'},['Point ID '+r.PointID,r.AvatarPromotionLimit?'unlocks at ascension '+r.AvatarPromotionLimit:null].filter(Boolean).join(' · ')),
      name===undefined?keyBlock('Name',r.PointName):null,keyBlock('Description',r.PointDesc,r.ParamList,r.ExtraEffectIDList),paramLine(r.ParamList||[]),
      r.AbilityName?h('div',{class:'small'},h('span',{class:'k'},'Ability: '),ref(r.AbilityName,null,true)):null);
  }));
  if(minor.length){
    const total=new Map(),bonus=x=>x.PropertyType+': '+fmt(val(x.Value));
    for(const r of minor)for(const x of r.StatusAddList)total.set(x.PropertyType,(total.get(x.PropertyType)||0)+Number(val(x.Value)));
    out.push(h('div',{class:'cap'},'Stat traces'+suffix),h('article',{class:'skill'},
      h('div',null,h('span',{class:'k'},'All unlocked: '),h('span',{class:'mono'},'{ '+[...total].map(([k,x])=>k+': '+fmt(x)).join(', ')+' }')),
      h('details',{class:'small'},h('summary',null,'Individual nodes ('+minor.length+')'),h('div',{class:'scroll'},h('table',null,minor.map(r=>h('tr',null,h('td',null,r.PointTriggerKey),h('td',{class:'mono'},r.StatusAddList.map(bonus).join(', ')),h('td',{class:'mute'},r.AvatarPromotionLimit?'ascension '+r.AvatarPromotionLimit:r.AvatarLevelLimit?'level '+r.AvatarLevelLimit:''))))))));
  }
  return out;
}

/* a character's technique buffs (AvatarMazeBuff), one row per ID: its default ones (AvatarDefaultMazeBuff), the ones that
   take their values from its skills (BuffDescParamByAvatarSkillID), and the named ones numbered after it (ID = character
   ID × 100 + n), which the first two miss for some: March 7th's Charge (122401), Dan Heng • Permansor Terrae's Bondmate
   (141404). In Currency Wars the game lists the named ones under Character Effect, Technique Buff; the Viewer uses the
   same rule (user, 2026-12-12) */
function mazeBuffs(en){
  if(!en||en.group!=='Characters')return [];
  const ids=new Set(rows('mazeDefault').filter(r=>r.ID===en.id).flatMap(r=>r.DefaultMazeBuffIDList||[])),skills=new Set([...(en.row.SkillList||[]),...(en.base?en.base.row.SkillList||[]:[])]);
  return uniqueBy(rows('mazeBuff').filter(r=>ids.has(r.ID)||skills.has(r.BuffDescParamByAvatarSkillID)||(Math.floor(r.ID/100)===en.id&&!!text(r.BuffName))),r=>r.ID);
}
/* the values of a technique buff's text: its ParamList, or where that is empty those of the skill that
   BuffDescParamByAvatarSkillID names (Feast in One Go's "30 Energy": the technique's own values, AvatarSkillConfig) */
function mazeBuffParams(b){
  if((b.ParamList||[]).length||!b.BuffDescParamByAvatarSkillID)return {params:b.ParamList||[]};
  const r=rows('avatarSkill').find(x=>x.SkillID===b.BuffDescParamByAvatarSkillID);
  return r&&(r.ParamList||[]).length?{params:r.ParamList,skill:r.SkillID}:{params:[]};
}
/* whom a technique buff is on, where that is not the character or its team: enemies (MazeBuffIconType Debuff: Daze,
   Freeze, Blind, …; user, 2026-12-12: "Daze is an effect on the enemy"), or the character it is given to (DisplayType
   Extra: Bondmate, Military Merit, Aesthetic Archetype) */
const mazeBuffOn=b=>b.MazeBuffIconType==='Debuff'?'an effect on enemies (MazeBuffIconType Debuff)':b.DisplayType==='Extra'?'given to another character (DisplayType Extra)':'';
/* "maze" in these files means the overworld; maze skills are Techniques */
const mazeLabel=k=>k==='SkillMaze'?'SkillMaze: Technique (overworld)':k;
const levelsOf=list=>[...new Set(list.map(r=>r.Level||1))].sort((a,b)=>a-b);
/* highest row that is not above the wanted level, so skills with a lower maximum are capped */
function pickRow(list,level){const s=[...list].sort((a,b)=>(a.Level||1)-(b.Level||1));return s.filter(r=>(r.Level||1)<=level).pop()||s[0]}
function defaultLevel(row,en){
  /* a Currency Wars character: its trial character's skill-tree preset (core/cw.js roleSkillLevel) */
  if(en.cwv){const l=roleSkillLevel(en,row);if(l)return l}
  const a=row.AttackType;
  if(a==='Normal'||a==='Servant')return 6;
  if(a==='BPSkill'||a==='Ultra'||a==='ElationDamage'||a==='Assist')return 10;
  if(/^SkillP/.test(row.SkillTriggerKey||'')){if(en.group==='Servants'||isServantEntry(en))return 6;if(en.group==='Characters'&&row.MaxLevel>=10)return 10}
  return 1;
}
/* AvatarSeriesSkill: innate traces whose level depends on another character's Eidolon (Aeon ★ Aha), not on the skill level */
const seriesRows=id=>rows('seriesSkill').filter(r=>r.SkillID===id).sort((a,b)=>a.Level-b.Level);
const rowAtLevel=(list,en)=>pickRow(list,seriesRows(list[0].SkillID).length?S.seriesLevel||1:S.skillLevel||defaultLevel(list[0],en));

const STANCE={Stance_One:[0,'single target'],Stance_All:[1,'all targets'],Stance_Spread:[2,'adjacent targets']};
const ownerName=def=>def.kind==='ability'?def.name:def.parent;
/* the rows of a group's skill: of one granted through a skill pool its row in CommonAvatarSkillConfig, by skill ID */
const groupRows=(en,g)=>g.skillId?rows('commonSkill').filter(r=>r.SkillID===g.skillId):!g.trigger?[]:skillRows(en).filter(r=>g.attack?r.AttackType===g.attack:r.SkillTriggerKey===g.trigger);
/* The entries that an event character has in Currency Wars (core/entities.js). If there is only an Off-Field version, that one has skill rows of its own (GridFightRoleStar
   BESkillIDList), and the values of the character's rows are not those of the fights: King Pom-Pom, IsFakeAvatar 1, has 600% for the Ultimate in them and 1600% there at 1★ */
const warsRoles=en=>en.group==='Characters'&&en.sub==='Event'?S.ents.filter(e=>e.cw&&e.cw.char&&e.cw.avatar===en.id):[];
const offFieldOnly=en=>{const l=warsRoles(en);return l.length>0&&l.every(e=>!e.cw.versions.includes('Front'))};
/* on the page of an ability file the values are those of the character or servant whose config lists the ability, if they are those of its fights */
const givesValues=e=>e.group==='Servants'||e.group==='Characters'&&!offFieldOnly(e);
/* the entity and skill an ability belongs to; for a plain file view, look for a character or servant whose config lists it */
function skillOf(en,def){
  const name=ownerName(def);if(!name)return null;
  let ctx=en;
  if(en.group==='Ability files'&&S.remote){const o=def.owners[name];ctx=o&&S.ents.find(x=>x.key===o[0]);if(ctx&&o[1])ctx=o[1]===2?overworldView(ctx):novaView(ctx);if(!ctx)return null}
  else if(en.group==='Ability files'){ctx=(isNovaName(name)?S.ents.map(novaView):S.ents).find(x=>x.config&&S.configs.has(x.config)&&(S.configs.get(x.config).d.SkillAbilityList||[]).some(s=>(s.AbilityList||[]).includes(name))&&givesValues(x));if(!ctx)return null}
  const g=abilityGroups(ctx).groups.find(x=>x.trigger&&x.names.includes(name));if(!g)return null;
  const list=groupRows(ctx,g);
  return {en:ctx,trigger:g.skillId&&list[0]?list[0].SkillTriggerKey:g.trigger,list,row:list.length?rowAtLevel(list,ctx):null};
}

/* the values of #ADF_1, #ADF_2, … and #BattleEvent_P1_ADF, …, with where they are from for the hover text (user, 2026-12-12).
   The build found the rows that give them (Def.adf, Def.be); on the page of an entry with rows of its own (a Bond's levels,
   an Affix's buff, a Battle Event) only those count. Rows that differ are written one after another: 0.4/0.6 */
/* the longest list whose ability reads it all has 20 parameters (#ADF_20: GridFight_Origin_100102) */
const ADF_HASH=Array.from({length:20},(_,i)=>stableHash('#ADF_'+(i+1)));
function pageRows(en){
  if(!en)return new Set();
  if(en.group==='Battle Events')return new Set([en.id]);
  if(en.cwv&&en.cwv.be!==undefined)return new Set([en.cwv.be]);
  if(en.un)return new Set(uniAbilities(en).flatMap(a=>a.buffs));
  return new Set(((en.cw||{}).abilities||[]).flatMap(a=>a.buffs||(a.buff!==undefined?[a.buff]:[])));
}
function givenInputs(en,def,out){
  const own=pageRows(en),idOf=x=>typeof x==='number'?x:Number(String(x).split(' ')[0]);
  const add=(hash,name,src,i)=>{
    const had=out.get(hash);if(had&&had.value!==undefined)return;
    const label=name,where=': ParamList['+i+']',of=src.of?' (of '+src.of+', which this ability is named after)':'';
    if(!src.rows){
      const r=src.range[i];if(!r)return;
      out.set(hash,r[0]===r[1]?{label,given:true,value:r[0],title:label+where+' of '+src.tables.join(', ')+', the same in all '+src.count+' rows'+of}:{label,given:true,title:label+where+', '+fmt(r[0])+' to '+fmt(r[1])+' in '+src.count+' rows of '+src.tables.join(', ')+of});return;
    }
    /* [table, ID, value], one per row; the page's own rows if it has any */
    const all=src.rows.flatMap(([table,ids,p])=>p[i]===undefined?[]:ids.map(id=>[table,id,p[i]])),mine=all.filter(x=>own.has(idOf(x[1]))),list=mine.length?mine:all;if(!list.length)return;
    const values=[...new Set(list.map(x=>x[2]))],name2=l=>l[0][0]+' '+l.slice(0,4).map(x=>x[1]).join(', ')+(l.length>4?' and '+(l.length-4)+' more':'');
    const each=mine.length&&mine.length<=10?list.map(x=>x[2]):values;
    if(values.length===1)out.set(hash,{label,given:true,value:values[0],title:label+where+' of '+name2(list)+of});
    /* a page's own rows are its levels, so each is written; else each different value once */
    else out.set(hash,{label,given:true,values:each,shown:each.map(fmt).join('/'),title:label+where+', '+values.map(v=>fmt(v)+' ('+name2(list.filter(x=>x[2]===v))+')').join(', ')+of});
  };
  if(def.adf)ADF_HASH.forEach((hash,i)=>add(hash,'#ADF_'+(i+1),def.adf,i));
  if(def.be)for(const [hash,i] of Object.entries(def.be.at))add(Number(hash),S.names.get(Number(hash))||'#BattleEvent['+i+']',def.be,i);
}
/* what an input is called by where it is read from: Skill02[0] is parameter 0 of Skill02 */
const inputLabel=r=>{const k=r.TriggerKey||'';return (r.Type==='SkillEquip'?'LightCone':r.Type==='SkillRelic'?'Relic '+k:k||r.Type)+'['+(r.Index||0)+']'};
/* hash -> {label,value} for inputs mapped to skill parameters by the config or by the ability itself (hover text:
   inputSource in ui/ability.js, from title, or label and where). Inputs that neither
   hashes.json nor the page's entity names get what the configs listing the ability call them, without a value: on the
   page of an ability file, which belongs to no monster or Battle Event, they were numbers (user, 2026-12-12: "why do
   hashes in the viewer not get changed into strings when known in the ability files section"). Def.inputs: the build */
function paramMap(en,def){
  const out=ownInputs(en,def),x=def&&def.inputs;
  if(def)givenInputs(en,def,out);
  if(x)for(const [k,label] of Object.entries(x.names)){
    const n=Number(k);if(!out.has(n)&&!S.names.has(n))out.set(n,{label,title:'h'+n+': named by '+x.from+(x.more?' and '+x.more+' other config'+(x.more>1?'s':''):'')+', which '+(x.more?'list':'lists')+' this ability'});
  }
  return out;
}
function ownInputs(en,def){
  const out=new Map();if(!en)return out;
  /* Currency Wars equipment abilities read their values as #ADF_1, #ADF_2, …: the equipment's ParamList[0], [1], …
     (every #ADF_n these abilities read is within the row's ParamList, and descriptions' #n are the same positions;
     values confirmed in game by the user on Anti-Grav Boots, 12% / 24%) */
  if(en.un||en.cw&&en.cw.kind&&!hasVersions(en))return out;
  if(en.cw&&!hasVersions(en)){(en.row.ParamList||[]).forEach((x,i)=>out.set(stableHash('#ADF_'+(i+1)),{label:'#ADF_'+(i+1),where:'GridFightEquipment ParamList['+i+']',given:true,value:val(x)}));return out}
  /* an Advanced ability always takes Novaflare values, whichever version is on screen */
  if(def&&isNovaName(ownerName(def)))en=novaView(en);
  const skill=def?skillOf(en,def):null,who=skill?skill.en:en;
  /* a skill granted through a skill pool also reads its CommonAvatarSkillConfig row */
  const cfg=who.config&&S.configs.get(who.config),sr=[...skillRows(who),...(skill&&skill.list&&who.group!=='Skill pools'&&skill.list.some(r=>!skillRows(who).includes(r))?skill.list:[])];
  const owner=def&&ownerName(def),ownerDef=owner&&def.kind!=='ability'?(S.defs.get(owner)||[]).find(d=>d.kind==='ability'&&d.file===def.file):def;
  const floats=Object.assign({},cfg&&(cfg.d.DynamicValues||{}).Floats,ownerDef&&(ownerDef.body.DynamicValues||{}).Floats);
  for(const [h,v] of Object.entries(floats)){
    const r=v.ReadInfo||{},i=r.Index||0,key=r.TriggerKey||'';if(!r.Type||r.Type==='None')continue;
    const set=(label,p)=>out.set(Number(h),{label:label+'['+i+']',value:p===undefined?undefined:val(p)});
    if(r.Type==='SkillRank'){
      const want=stableHash(key),row=[...ranksOf(who),...exRanksOf(who)].find(x=>x.Trigger&&Number(x.Trigger.Hash)===want);
      set(key,row&&row.Param&&row.Param[i]);
    }else if(r.Type==='SkillParam'){
      const match=sr.filter(x=>x.SkillTriggerKey===key);
      let row=match.length?rowAtLevel(match,who):undefined;
      /* several monster skills can share a trigger key; use the value only when they agree */
      if(who.group==='Monsters'&&new Set(match.map(x=>JSON.stringify((x.ParamList||[])[i]))).size>1)row=undefined;
      set(key,row&&row.ParamList&&row.ParamList[i]);
      if(row&&(row.overriddenAt||[]).includes(i))out.get(Number(h)).label+=' (override)';
    }else if(r.Type==='SkillEquip'){
      const match=rows('equipSkill').filter(x=>x.AbilityName===owner),row=match.length?lcRowAtLevel(match):undefined;
      set('LightCone',row&&row.ParamList&&row.ParamList[i]);
    }else if(r.Type==='SkillRelic'){
      const row=rows('relicSkill').find(x=>x.SetID+'_'+x.RequireNum===key);
      set('Relic '+key,row&&row.AbilityParamList&&row.AbilityParamList[i]);
    }else if(r.Type==='SkillTreeParam'){
      const row=traceRows(who).find(x=>x.PointTriggerKey===key);
      set(key||r.Type,row&&row.ParamList&&row.ParamList[i]);
    }else if(r.Type==='BattleEvent'){
      /* the Battle Event's own BattleEventConfig ParamList (the Overview's Event parameters); known only on a Battle
         Event's page. Its description's #1, #2, … are the same list: Memory Turbulence 30150 gives Basic ATK +#1% DMG,
         and its ability reads #BattleEvent_P1_ADF (Index 0, 0.5) for that bonus */
      const p=who.group==='Battle Events'&&who.cfgRow?(who.cfgRow.ParamList||[])[i]:undefined;
      out.set(Number(h),p===undefined?{label:key+'['+i+']'}:{label:key+'['+i+']',where:'ParamList['+i+'] of Battle Event '+who.id+' (BattleEventConfig)',value:val(p)});
    }
    else set(key||r.Type,undefined);
  }
  if(skill&&skill.row&&skill.row.ShowStanceList)for(const [name,[i]] of Object.entries(STANCE)){
    const x=skill.row.ShowStanceList[i],h=stableHash(name);
    /* 0 is a real value; only an absent entry counts as missing */
    if(x!==undefined&&!out.has(h))out.set(h,{label:name,value:val(x)});
  }
  return out;
}

function stats(list,level,ascended){
  const sorted=[...list].sort((a,b)=>(a.Promotion||0)-(b.Promotion||0));
  const fits=sorted.filter(r=>r.MaxLevel>=level);
  let row=fits[0]||sorted[sorted.length-1];
  if(ascended&&row.MaxLevel===level&&fits[1])row=fits[1];
  const num=(...k)=>{for(const x of k)if(x in row)return Number(val(row[x]))||0;return undefined};
  const grow=(a,b)=>{const base=num(...a);return base===undefined?undefined:base+(num(...b)||0)*(level-1)};
  return {row,canAscend:row.MaxLevel===level&&fits.length>1||(ascended&&sorted.some(r=>r.MaxLevel===level&&r!==row)),values:{
    HP:grow(['HPBase','BaseHP'],['HPAdd','BaseHPAdd']),ATK:grow(['AttackBase','BaseAttack'],['AttackAdd','BaseAttackAdd']),DEF:grow(['DefenceBase','BaseDefence'],['DefenceAdd','BaseDefenceAdd']),
    SPD:num('SpeedBase','BaseSpeed'),'CRIT Rate':num('CriticalChance'),'CRIT DMG':num('CriticalDamage'),Taunt:num('BaseAggro')}};
}

export {PARTICIPANT_TERM, participantId, abilityGroups, overworldView, groupRows, relicRows, properties, lcDefault, lcRowAtLevel, skillRows, NOVA, novaIds, coreName, hasNova, novaConfig, novaViews, novaView, isServant, summonerOf, summonersOf, linkedEntities, entityLink, ranksOf, exRanksOf, traceRows, traceBlocks, mazeBuffs, mazeBuffParams, mazeBuffOn, mazeLabel, levelsOf, pickRow, defaultLevel, seriesRows, rowAtLevel, STANCE, ownerName, warsRoles, offFieldOnly, givesValues, skillOf, inputLabel, paramMap, stats, isNovaName};
