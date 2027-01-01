import {stem, val} from '../core/decode.js';
import {S} from '../core/state.js';
import {rows, text, keyText, richText, richKeyText} from '../core/text.js';
import {uniqueBy, piecesOf} from '../core/entities.js';
import {abilityGroups, linkedEntities, entityLink, stats} from '../core/queries.js';
import {eventCreators, characterGivers} from '../core/scans.js';
import {h, fmt, list, round2, stat3} from './dom.js';
import {imageRefs} from './images.js';
import {pathName, elementName, ownHash} from './format.js';
import {monsterOverview} from './monster.js';
import {poolSkills, ref} from './ability.js';
import {keyBlock, textBody} from './text.js';
import {corrosionLevels} from '../core/corrosion.js';
import {mechanicLink} from './mechanics.js';
import {need} from '../core/remote.js';
import {itemLink} from './items.js';
import {stars} from './farm.js';
import {gameName} from '../core/entities.js';
import {hasJoins, joinLines} from './autoorder.js';
import {profileOf, factionsOf} from '../core/lore.js';
import {unlockWords} from './lore.js';
import {prose} from './prose.js';

/* a Battle Event's own texts (BattleEventConfig), #1, #2, … filled from its ParamList: the description (DescrptionText,
   a text key) and the action bar's (ActionBarDescrptionText), the latter only where its wording differs (for 120 of
   the 147 events with both, it is the same text). Class add: not in the single-file viewer. */
function eventTexts(c){
  const params=c.ParamList||[],plain=t=>String(t).replace(/<[^>]*>/g,'').replace(/(\\n|\s|[.。])+$/,'').trim();
  const desc=c.DescrptionText?richKeyText(c.DescrptionText):undefined,bar=c.ActionBarDescrptionText?richText(c.ActionBarDescrptionText):undefined;
  const same=desc!==undefined&&bar!==undefined&&plain(desc)===plain(bar),out=[];
  if(c.DescrptionText)out.push(keyBlock('Description',c.DescrptionText,params));
  if(c.ActionBarDescrptionText&&!same)out.push(h('div',null,h('div',{class:'cap'},'Action bar description'),textBody(c.ActionBarDescrptionText,params)));
  if(same)out.push(h('div',{class:'small mute'},'The action bar shows the same text.'));
  for(const x of out)x.classList.add('add');
  return out;
}
/* what a character needs for upgrades from a Stagnant Shadow and an Echo of War (core/materials.js); class add: not in the single-file viewer */
const MATERIAL={ascension:['Ascension material','for all ascensions together'],traces:['Trace material','for all traces together, at their highest levels']},FROM={shadow:'from a Stagnant Shadow',eow:'from an Echo of War'};
function materialFacts(en){
  const m=need('materials');
  return ((m&&m.of[en.id])||[]).flatMap(([kind,id,n,shared])=>{const x=m.items[id]||{},[label,what]=MATERIAL[kind];
    return [h('dt',{class:'add'},label),h('dd',{class:'add'},itemLink(id,gameName(x.name),x.icon),x.stars?[' ',stars(x.stars)]:null,h('span',{class:'nw',title:what+(shared?'; needed once, as all Paths of this character share their ascension':'')},' ×'+n),x.from?h('span',{class:'mute small'},' '+FROM[x.from]):null)]});
}
/* what the game shows of a character beside its stories (core/lore.js profilesData); class add: not in the single-file viewer. A version that the data
   names no faction for has that of the character's first one, and says so. Those that change during the story: each with what unlocks it, in the game's words */
function factionFact(en){
  const {of,later}=profileOf(en),[now,...then]=factionsOf(en);if(!now)return [];
  const first=of&&S.ents.find(x=>x.group==='Characters'&&x.id===of),small=(...x)=>h('span',{class:'mute small'},x),name=x=>x.faction?text(x.faction):h('span',{class:'mute'},'number '+x.camp+', which has no name in the data');
  return [h('dt',{class:'add'},'Faction'),h('dd',{class:'add'},name(now),then.length?small(' at first'):null,first?small(' taken from ',entityLink(first),', the same character; the data has none for this Path'):null,
    then.map(x=>h('div',null,name(x),small(' '+(unlockWords(x.unlock)||'Later; what unlocks it is not in the data folder')))),
    later===null?h('div',{class:'mute small'},'Whether it changes during the story could not be read from the data (AtlasAvatarChangeInfo).'):null)];
}
function introFact(en){const {intro}=profileOf(en);return intro?[h('dt',{class:'add intro'},'Character Introduction'),h('dd',{class:'add intro'},prose(richText(intro)))]:[]}
function overview(en){
  if(en.group==='Monsters')return monsterOverview(en);
  const out=h('div'),r=en.row||{};
  if(en.group==='Skill pools'){
    const users=[...(S.back.get(en.id)||new Map()).values()].filter(d=>d.kind!=='pool');
    return h('div',null,h('dl',{class:'facts'},h('dt',null,'File'),h('dd',null,stem(en.file)+'.json'),
        h('dt',null,'Granted by'),h('dd',null,users.length?users.map((d,i)=>[i?', ':'',ref(d.name),h('span',{class:'mute small'},' ('+d.kind+', '+stem(d.file)+')')]):h('span',{class:'mute'},'nothing in the data folder'))),
      h('div',{class:'scroll'},h('table',null,h('tr',null,['Skill ID','Name','Trigger','Type','Use','Target','Abilities'].map(x=>h('th',null,x))),
        poolSkills(en.pool).map(sk=>h('tr',null,h('td',null,sk.id),h('td',null,sk.title||h('span',{class:'mute'},rows('commonSkill').length?'not in CommonAvatarSkillConfig':'—')),h('td',null,sk.name||''),h('td',null,sk.cfg.SkillType||''),h('td',null,sk.cfg.UseType||''),h('td',null,(sk.cfg.TargetInfo||{}).TargetType||''),h('td',null,sk.abilities.map((n,i)=>[i?', ':'',ref(n,null,true)])))))),
      h('div',{class:'small mute'},'Skills an ability grants by naming this pool. Names, text and parameters come from CommonAvatarSkillConfig'+(rows('commonSkill').length?' (see Skill text).':', which is not in the data folder.')));
  }
  if(en.group==='Ability files'){
    const g=abilityGroups(en),corrosion=new Set(corrosionLevels().map(l=>l.modifier));
    return h('div',null,h('p',null,g.count+' abilities, '+g.mods.length+' modifiers and '+g.templates.length+' templates in this file.'),
      g.mods.some(d=>corrosion.has(d.name))?h('p',{class:'add'},'What the corrosion modifiers do and their values for each level: ',mechanicLink('voracity-corrosion')):null);
  }
  const facts=[];const f=(k,v)=>{if(v!==undefined&&v!==''&&v!==null)facts.push(h('dt',null,k),h('dd',null,v))};
  f('ID',en.id);
  const links=linkedEntities(en);
  if(links.length)f(links[0].relation+(links.length>1?'s':''),h('span',null,links.map((x,i)=>[i?', ':'',entityLink(x.en)])));
  if(en.group==='Characters'){f('Rarity',(String(r.Rarity||'').match(/\d+$/)||[r.Rarity])[0]);f('Path',pathName(r.AvatarBaseType));f('Element',elementName(r.DamageType));facts.push(...factionFact(en));f('Energy',r.SPNeed&&val(r.SPNeed));f('Max Eidolon rank',r.MaxRank);f('Skill IDs',list(r.SkillList));
    const from=rows('avatarComefrom').find(x=>x.ID===en.id);if(from&&from.Desc)f('Available from',text(from.Desc)||'text hash '+val(from.Desc));
    facts.push(...materialFacts(en),...introFact(en))}
  if(en.group==='Light Cones'){f('Rarity',(String(r.Rarity||'').match(/\d+$/)||[r.Rarity])[0]);f('Path',pathName(r.AvatarBaseType));f('Skill ID',en.skillId)}
  if(en.group==='Relics'&&r.SetID){f('Kind',r.IsPlanarSuit?'Planar Ornament':'Cavern Relic');f('Released in version',r.ReleaseVersion)}
  if(en.group==='Battle Events'){const c=en.cfgRow||{};f('Team',c.Team);f('Subtype',c.EventSubType);f('Speed',c.Speed&&val(c.Speed));/* an entry without a Value is treated as 0 (assumed: the export leaves out zeros; not checked in game) */
  const ov=c.OverrideProperty||[],noValue=ov.some(p=>p.Value===undefined);
  f('Override properties',ov.length?h('span',null,'{ ',ov.map((p,i)=>[i?', ':'',p.PropertyType+': ',p.Value===undefined?h('span',{class:'tip',title:'No value in the data; assumed 0'},'0'):fmt(val(p.Value))]),' }',
    noValue?h('div',{class:'small mute'},'Underlined 0: no value in the data, assumed to be 0.'):null):'');f('Event parameters',(c.ParamList||[]).length?list(c.ParamList):'');f('Config file',en.config);f('Skill IDs',list((en.dataRow||{}).SkillIDList))}
  /* who creates this Battle Event (fixed EventID in a CreateBattleEvent task) */
  if(en.group==='Battle Events'){
    const cr=eventCreators(en.id);
    if(cr.monsters.length)f('Created by monsters',h('span',null,cr.monsters.map((x,i)=>[i?', ':'',h('span',{title:'Through: '+x.chains.join('; ')},entityLink(x.en))])));
    const defs=uniqueBy(cr.defs,d=>d.name);
    if(defs.length)f('Created in',h('span',null,defs.map((d,i)=>[i?', ':'',h('span',{title:d.kind+' in '+stem(d.file)},ref(d.name))])));
    if(!cr.monsters.length&&!defs.length)f('Created by',h('span',{class:'mute'},'no CreateBattleEvent task in the abilities has its ID (it may be created by a stage, by an ID from a parameter, or by another kind of task)'));
    /* in which step of the start of a fight, before or after the characters (user, 2026-12-26) */
    if(hasJoins())facts.push(h('dt',{class:'add'},'Joins the fight'),h('dd',{class:'add joinlines'},joinLines(en.id)));
  }
  /* enemies that turn a character into this event character */
  const givers=en.group==='Characters'&&en.sub==='Event'?characterGivers(en.id):{monsters:[],defs:[]},turned=givers.defs.length>0;
  if(givers.monsters.length)f('Given by',h('span',null,givers.monsters.map((x,i)=>[i?', ':'',h('span',{title:'Through: '+x.chains.join('; ')},entityLink(x.en))])));
  if(turned)f('Given in',h('span',null,uniqueBy(givers.defs,d=>d.name).map((d,i)=>[i?', ':'',h('span',{title:d.kind+' in '+stem(d.file)},ref(d.name))])));
  if(en.group==='Servants'){f('HP base / inherit',r.HPBase+' / '+r.HPInherit);f('Speed base / inherit',r.SpeedBase+' / '+r.SpeedInherit);f('Config file',en.config);f('Skill IDs',list(r.SkillIDList))}
  out.append(h('dl',{class:'facts'},facts));
  if(en.group==='Battle Events')out.append(...eventTexts(en.cfgRow||{}));
  const promo=en.group==='Characters'?rows('avatarPromo').filter(x=>x.AvatarID===en.id):en.group==='Light Cones'?rows('equipPromo').filter(x=>x.EquipmentID===en.id):null;
  if(promo){
    out.append(h('h3',null,'Base stats by level'));
    /* AvatarChangeTemplateGroups.ChangeToSheep in Config/GlobalConfig/GameCoreConstValue.json, which the AttachAvatarChange tasks name:
       InheritCurrentPropertyList CurrentHP, MaxHP, Level, ActionDelay; InheritOriginPropertyBlackList Shield, Dirty HP, SP */
    if(turned)out.append(h('div',{class:'small mute'},'In battle it does not have these stats: it takes over those of the character it replaces (level, HP, action value, …), but not its shields, Dirty HP and Energy.'));
    if(!promo.length)out.append(h('div',{class:'note'},(en.group==='Characters'?'AvatarPromotionConfig':'EquipmentPromotionConfig')+' has no rows for this ID, so there are no stats by level.'));
    else{
      const max=Math.max(...promo.map(x=>x.MaxLevel)),box=h('div',{class:'stats'}),lab=h('b'),asc=h('input',{type:'checkbox',id:'asc'}),ascL=h('label',null,asc,' after ascension');
      const slider=h('input',{type:'range',id:'lv',min:1,max,value:Math.min(S.levels[en.key]||max,max),'aria-label':'Level'});
      const draw=()=>{const L=+slider.value;S.levels[en.key]=L;const s=stats(promo,L,asc.checked);lab.textContent='Lv. '+L;ascL.hidden=!s.canAscend;
        box.replaceChildren(...Object.entries(s.values).filter(([,v])=>v!==undefined).map(([k,v])=>h('div',{class:'stat'},k,h('b',null,k.startsWith('CRIT')?fmt(v*100)+'%':/^(HP|ATK|DEF|SPD)$/.test(k)?stat3(v):round2(v)))))};
      slider.addEventListener('input',()=>{asc.checked=false;draw()});asc.addEventListener('change',draw);
      out.append(h('div',{class:'row'},slider,lab,ascL),box,h('div',{class:'small mute'},'Calculated as base + per-level increase × (level − 1) for the matching ascension. Check a few values against the game.'));draw();
    }
  }
  if(en.group==='Relics'){
    const pieces=piecesOf(en.id);
    if(pieces.length)out.append(h('h3',null,'Pieces (RelicDataInfo)'),h('dl',{class:'facts'},pieces.flatMap(p=>[h('dt',null,p.Type),h('dd',null,keyText(p.RelicName)||p.RelicName)])));
    if(!rows('relicSet').length||!rows('relicSkill').length)out.append(h('div',{class:'note'},'RelicSetConfig or RelicSetSkillConfig is not in the data folder, so set names or effects are missing.'));
  }
  const gallery=imageRefs(r);if(gallery)out.append(gallery);
  const clean=Object.assign({},r);delete clean.__file;
  out.append(h('details',null,h('summary',null,'Raw table data'),h('pre',null,JSON.stringify(clean,ownHash,2))));
  return out;
}

export {overview};
