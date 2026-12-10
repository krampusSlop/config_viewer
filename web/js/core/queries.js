import {withIcon} from '../ui/images.js';
import {stableHash, stem, isObj, val} from './decode.js';
import {S} from './state.js';
import {rows, keyText} from './text.js';
import {uniqueBy, variantKey, withOverride} from './entities.js';
import {h, fmt} from '../ui/dom.js';
import {poolSkills, grantedPools, ref} from '../ui/ability.js';
import {openEntity, paramLine, keyBlock} from '../ui/text.js';

function abilityGroups(en,countOnly){
  const groups=[],used=new Set();let basis='';
  const add=(title,names,extra)=>{const n=[...new Set(names)];if(n.length){groups.push(Object.assign({title,names:n},extra));n.forEach(x=>used.add(x))}};
  const {abilities,abilitiesIn,defsIn,order}=S.index;
  /* definitions from a set of files, in their original order */
  const from=(map,files)=>[...files].flatMap(f=>map.get(f)||[]).sort((a,b)=>order.get(a)-order.get(b));
  const cfg=en.config&&S.configs.get(en.config);
  const fromConfig=()=>{
    for(const s of cfg.d.SkillAbilityList||[])add(mazeLabel(s.Skill),s.AbilityList||[],{trigger:s.Skill});
    if(!cfg.d.SkillAbilityList)for(const s of cfg.d.SkillList||[])add(mazeLabel(s.Name),[s.EntryAbility,s.PrepareAbility].filter(Boolean),{trigger:s.Name});add('Other abilities in the config',(cfg.d.AbilityList||[]).map(a=>typeof a==='string'?a:a.Name).filter(n=>!used.has(n)))};
  if(en.group==='Ability files')add('Abilities in this file',(abilitiesIn.get(en.file)||[]).map(d=>d.name));
  else if(en.group==='Skill pools'){for(const sk of poolSkills(en.pool))add('Skill '+sk.id+(sk.name?' '+sk.name:''),sk.abilities,{trigger:sk.name,skillId:sk.id});basis='From '+stem(en.file)+'.json (ConfigCommonSkillPool).'}
  else if(en.group==='Light Cones'){const table=rows('equipSkill').filter(r=>r.SkillID===en.skillId).map(r=>r.AbilityName);add('Light Cone abilities',[...table,...(S.lc.get(en.id)||[])].filter(Boolean));basis='Linked by EquipmentSkillConfig, or by the ID in the ability or modifier name.'}
  else if(en.group==='Relics'){const by={};const linked=new Map(S.relics.get(en.id)||[]);for(const r of relicRows(en))if(r.AbilityName)linked.set(r.AbilityName,r.RequireNum);for(const [n,pieces] of linked)(by[pieces||0]=by[pieces||0]||[]).push(n);for(const k of Object.keys(by).sort())add(+k?k+'-piece effect':'Abilities (piece count not stated)',by[k]);basis='Linked by RelicSetSkillConfig, or by the set ID in the ability’s inputs or modifier names.'}
  /* Currency Wars equipment: the ability its GridFightEquipment row names; values come from the row (paramMap) */
  else if(en.cw){if(en.row.AbilityName)add('Equipment ability',[en.row.AbilityName]);basis='The ability named by GridFightEquipment (AbilityName).'}
  else{
    if(en.cfgRow){add('Listed in BattleEventConfig',en.cfgRow.AbilityList||[]);basis='Listed names come from BattleEventConfig. '}
    if(cfg){fromConfig();basis+='Skill groups come from '+en.config+'.json.'}
    else if(en.group==='Characters'&&en.prefix){
      const mine=abilities.filter(d=>d.name.startsWith(en.prefix+'_'));
      const by={};for(const d of mine){const rest=d.name.slice(en.prefix.length+1);const m=rest.match(/^(SkillMaze|SkillP?\d+|PassiveSkill\d*|Passive|Insert)/);(by[m?m[1]:'Other']=by[m?m[1]:'Other']||[]).push(d.name)}
      Object.keys(by).sort().forEach(k=>add(mazeLabel(k),by[k],{trigger:k}));
      basis='Grouped by ability name, which is a guess: '+en.config+'.json is not in the data folder.';
    }else if(en.config)basis+=en.config+'.json is not in the data folder, so its skill abilities are unknown.';
  }
  if(en.nova&&!en.ownConfig){
    const re=new RegExp('^Avatar_Advanced_'+coreName(en)+'(_00)?_');
    add('Novaflare abilities',abilities.filter(d=>re.test(d.name)&&!used.has(d.name)).map(d=>d.name));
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
  /* global modifier files belong to nobody, so using one of their names does not pull the whole file in */
  const fileOf=names=>new Set([...names].flatMap(n=>(S.defs.get(n)||[]).map(d=>d.file)).filter(f=>!S.sharedFiles.has(f)));
  if(en.group==='Characters'&&en.prefix){
    /* skill pools that the character's own files grant by name (e.g. Himeko • Nova's assist) */
    for(const p of grantedPools(fileOf(used)))for(const sk of poolSkills(p.pool))add('Granted skill '+sk.id+(sk.name?' '+sk.name:'')+(sk.title?' “'+sk.title+'”':'')+' (skill pool '+p.name+')',sk.abilities.filter(n=>!used.has(n)),{trigger:sk.name,skillId:sk.id});
    const mineFiles=fileOf(used);
    add('Not listed in the config',from(abilitiesIn,mineFiles).filter(d=>d.name.startsWith(en.prefix+'_')&&!used.has(d.name)).map(d=>d.name));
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
    add('Not listed in the config',from(abilitiesIn,ownFiles).map(d=>d.name).filter(n=>!used.has(n)));
    if(cfg&&cfg.d.ParentConfigPath)basis+=' It names a parent config ('+stem(cfg.d.ParentConfigPath)+'), which is not merged in.';
  }
  const count=[...used].filter(n=>(S.defs.get(n)||[]).some(d=>d.kind==='ability')).length;
  if(countOnly)return {count,files:fileOf(used)};
  const files=fileOf(used);
  if(en.group==='Ability files')files.add(en.file);
  /* characters, servants and single files own their whole file; shared files only give modifiers declared under their own abilities */
  const ownFile=['Characters','Servants','Ability files'].includes(en.group);
  const near=ownFile?from(defsIn,files):S.index.all;
  const pick=kind=>near.filter(d=>d.kind===kind&&(ownFile||used.has(d.parent)||ownFiles&&ownFiles.has(d.file)));
  return {groups,basis,mods:pick('modifier'),templates:pick('template'),count};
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
  return [];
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
const novaViews=new WeakMap();
function novaView(en){
  if(!en||en.nova||!hasNova(en))return en;
  if(!novaViews.has(en)){
    const swap=(ids,kind,key)=>(ids||[]).map(id=>rows(kind).some(r=>r[key]===NOVA+id)?NOVA+id:id);
    const config=novaConfig(en);
    novaViews.set(en,Object.assign({},en,{nova:true,base:en,config:config||en.config,ownConfig:!!config,
      row:Object.assign({},en.row,{SkillList:swap(en.row.SkillList,'avatarSkill','SkillID'),RankIDList:swap(en.row.RankIDList,'avatarRank','RankID')})}));
  }
  return novaViews.get(en);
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
  if(isServant(en))return summonersOf(en).map(x=>({relation:'Summoner',en:x}));
  if(en.group!=='Characters')return [];
  const found=S.ents.filter(x=>isServant(x)&&summonersOf(x).some(c=>c.id===en.id));
  /* a Battle Event version of a servant is only listed when there is no servant entry for it */
  return found.filter(x=>x.group==='Servants'||!found.some(y=>y.group==='Servants'&&y.id===x.id)).map(x=>({relation:'Servant',en:x}));
}
const entityLink=e=>[h('button',{class:'link',title:'ID '+e.id,onclick:()=>openEntity(e)},e.label),e.sub?h('span',{class:'mute small'},' '+e.sub):null];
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

function mazeBuffs(en){
  if(!en||en.group!=='Characters')return [];
  const ids=new Set(rows('mazeDefault').filter(r=>r.ID===en.id).flatMap(r=>r.DefaultMazeBuffIDList||[])),skills=new Set([...(en.row.SkillList||[]),...(en.base?en.base.row.SkillList||[]:[])]);
  return rows('mazeBuff').filter(r=>ids.has(r.ID)||skills.has(r.BuffDescParamByAvatarSkillID));
}
/* "maze" in these files means the overworld; maze skills are Techniques */
const mazeLabel=k=>k==='SkillMaze'?'SkillMaze: Technique (overworld)':k;
const levelsOf=list=>[...new Set(list.map(r=>r.Level||1))].sort((a,b)=>a-b);
/* highest row that is not above the wanted level, so skills with a lower maximum are capped */
function pickRow(list,level){const s=[...list].sort((a,b)=>(a.Level||1)-(b.Level||1));return s.filter(r=>(r.Level||1)<=level).pop()||s[0]}
function defaultLevel(row,en){
  const a=row.AttackType;
  if(a==='Normal'||a==='Servant')return 6;
  if(a==='BPSkill'||a==='Ultra'||a==='ElationDamage'||a==='Assist')return 10;
  if(/^SkillP/.test(row.SkillTriggerKey||'')){if(en.group==='Servants')return 6;if(en.group==='Characters'&&row.MaxLevel>=10)return 10}
  return 1;
}
/* AvatarSeriesSkill: innate traces whose level depends on another character's Eidolon (Aeon ★ Aha), not on the skill level */
const seriesRows=id=>rows('seriesSkill').filter(r=>r.SkillID===id).sort((a,b)=>a.Level-b.Level);
const rowAtLevel=(list,en)=>pickRow(list,seriesRows(list[0].SkillID).length?S.seriesLevel||1:S.skillLevel||defaultLevel(list[0],en));

const STANCE={Stance_One:[0,'single target'],Stance_All:[1,'all targets'],Stance_Spread:[2,'adjacent targets']};
const ownerName=def=>def.kind==='ability'?def.name:def.parent;
/* the entity and skill an ability belongs to; for a plain file view, look for a character or servant whose config lists it */
function skillOf(en,def){
  const name=ownerName(def);if(!name)return null;
  let ctx=en;
  if(en.group==='Ability files'&&S.remote){const o=def.owners[name];ctx=o&&S.ents.find(x=>x.key===o[0]);if(ctx&&o[1])ctx=novaView(ctx);if(!ctx)return null}
  else if(en.group==='Ability files'){ctx=(isNovaName(name)?S.ents.map(novaView):S.ents).find(x=>(x.group==='Characters'||x.group==='Servants')&&x.config&&S.configs.has(x.config)&&(S.configs.get(x.config).d.SkillAbilityList||[]).some(s=>(s.AbilityList||[]).includes(name)));if(!ctx)return null}
  const g=abilityGroups(ctx).groups.find(x=>x.trigger&&x.names.includes(name));if(!g)return null;
  /* skills granted through a skill pool: their row in CommonAvatarSkillConfig, by skill ID */
  const list=g.skillId?rows('commonSkill').filter(r=>r.SkillID===g.skillId):skillRows(ctx).filter(r=>r.SkillTriggerKey===g.trigger);
  return {en:ctx,trigger:g.skillId&&list[0]?list[0].SkillTriggerKey:g.trigger,list,row:list.length?rowAtLevel(list,ctx):null};
}

/* hash -> {label,value} for inputs mapped to skill parameters by the config or by the ability itself */
function paramMap(en,def){
  const out=new Map();if(!en)return out;
  /* Currency Wars equipment abilities read their values as #ADF_1, #ADF_2, …: the equipment's ParamList[0], [1], …
     (every #ADF_n these abilities read is within the row's ParamList, and descriptions' #n are the same positions;
     values confirmed in game by the user on Anti-Grav Boots, 12% / 24%) */
  if(en.cw){(en.row.ParamList||[]).forEach((x,i)=>out.set(stableHash('#ADF_'+(i+1)),{label:'#ADF_'+(i+1)+': GridFightEquipment ParamList['+i+']',value:val(x)}));return out}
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
      out.set(Number(h),p===undefined?{label:key+'['+i+']'}:{label:key+'['+i+']: ParamList['+i+'] of Battle Event '+who.id+' (BattleEventConfig)',value:val(p)});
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

export {PARTICIPANT_TERM, participantId, abilityGroups, relicRows, properties, lcDefault, lcRowAtLevel, skillRows, NOVA, coreName, hasNova, novaConfig, novaViews, novaView, isServant, summonerOf, summonersOf, linkedEntities, entityLink, ranksOf, exRanksOf, traceRows, traceBlocks, mazeBuffs, mazeLabel, levelsOf, pickRow, defaultLevel, seriesRows, rowAtLevel, STANCE, ownerName, skillOf, paramMap, stats, isNovaName};
