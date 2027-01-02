import {stableHash, stem, isObj, val} from './decode.js';
import {S} from './state.js';
import {rows, text, keyText, noTags} from './text.js';
import {abilityGroups, hasNova, novaView, overworldView} from './queries.js';
import {h, list} from '../ui/dom.js';
import {cwEntities, plotEntities, roleEntities, servantEntities, hasVersions, cwView} from './cw.js';
import {moreEntities} from './cwmore.js';
import {idsIn, newCharacterId} from './scans.js';
import {mechanicEntities} from './mechanics.js';

function exRank(r){
  const v=Object.entries(r).filter(([k])=>k!=='__file').map(x=>x[1]);
  const str=re=>v.find(x=>typeof x==='string'&&re.test(x)),name=str(/^AvatarExRankName_\d+$/);if(!name)return null;
  const id=+name.split('_')[1],want=stableHash('ExRank'+String(id%100).padStart(2,'0'));
  const arr=f=>v.find(x=>Array.isArray(x)&&x.length&&x.every(f))||[];
  return {RankID:id,AvatarID:Math.floor(id/100),Trigger:v.find(x=>isObj(x)&&Number(x.Hash)===want),Name:name,Desc:str(/^AvatarExRankDesc_/),
    Tag:v.find(x=>isObj(x)&&typeof x.Hash==='string'),Param:arr(x=>isObj(x)&&'Value' in x),RankAbility:arr(x=>typeof x==='string'),
    /* the only list of whole numbers: its terms (ExtraEffectConfig IDs), as the game shows them on the description */
    ExtraEffectIDList:arr(x=>Number.isInteger(x)),__file:r.__file,__raw:r};
}
const uniqueBy=(list,f)=>[...new Map(list.map(x=>[f(x),x])).values()];

/* the pieces of a relic set (RelicDataInfo), one of each type, in the order the game shows them */
const PIECES=['HEAD','HAND','BODY','FOOT','NECK','OBJECT'];
const piecesOf=set=>uniqueBy(rows('relicPiece').filter(x=>x.SetID===set),x=>x.Type).sort((a,b)=>PIECES.indexOf(a.Type)-PIECES.indexOf(b.Type));

/* which Light Cone or relic set an ability belongs to */
const readInfos=body=>Object.values(((body.DynamicValues||{}).Floats)||{}).map(x=>x.ReadInfo||{});
function relicInfo(d){
  const r=readInfos(d.body).find(x=>x.Type==='SkillRelic'&&/^\d+_\d+$/.test(x.TriggerKey));
  if(r){const [set,n]=r.TriggerKey.split('_');return {set:+set,pieces:+n}}
  const m=Object.keys(d.body.Modifiers||{}).map(n=>n.match(/^MRelic_(\d{3})(?:_|$)/)).find(Boolean)||d.name.match(/^Ability5(\d{3})\d$/);
  return m?{set:+m[1]}:null;
}
function lightConeId(d,byName){
  if(byName.has(d.name))return byName.get(d.name);
  const m=Object.keys(d.body.Modifiers||{}).map(n=>n.match(/^MEquip_(\d{5})(?:_|$)/)).find(Boolean);
  if(m)return +m[1];
  const n=d.name.match(/^Ability(2\d{4})$/);return n?+n[1]:null;
}

/* the Trailblazer's in-game name is the account name, so show the Path instead; the internal name tells the versions apart */
function trailblazerName(r){
  return 'Trailblazer ('+pathText(r.AvatarBaseType)+')';
}
function pathText(id){
  const t=rows('baseType').find(x=>x.ID===id);
  return t&&(text(t.BaseTypeText)||t.FirstWordText)||id;
}
/* versions of one character share an internal name apart from the final number (_00, _10); both Trailblazers count as one */
const variantKey=en=>String(en.prefix).replace(/_\d+$/,'').replace(/^Avatar_Player(Boy|Girl)$/,'Avatar_Player');
/* characters come first, then event characters, then trial characters (user, 2026-12-15) */
const characterOrder=en=>en.group!=='Characters'?0:['','Event','Trial'].indexOf(en.sub)>0?['','Event','Trial'].indexOf(en.sub):0;
/* some name fields hold a text key (a string), others a number hash */
function eventName(v){
  const t=typeof v==='string'?keyText(v):text(v);
  return t===undefined?undefined:String(t).replace(/<[^>]*>/g,'').replace(/\{NICKNAME\}/g,'Trailblazer');
}
function buildEntities(){
  const e=[];
  /* event characters (user, 2026-12-15: "some enemies can give playable "characters" to the player"): those with a config in
     Activity/Avatar, and any that an ability turns a character into (NewAvatarID). Enemies do that with three of them (core/scans.js),
     the game lends the others for a battle. The Alloy Pommies of that folder are Battle Events. Also those that Currency Wars has as
     characters (King Pom-Pom; user, 2027-01-02: "the currency wars seasons are Events anyway"). The table's others belong to events with a mode of their own */
  const turned=new Set(S.index.all.flatMap(d=>[...idsIn(d.body,newCharacterId)])),inWars=new Set(rows('cwRole').map(r=>r.AvatarID));
  const event=rows('activityAvatar').filter(r=>/\/Activity\/Avatar\//.test(r.JsonPath||'')||turned.has(r.AvatarID)||inWars.has(r.AvatarID));
  /* The config that a character has in the overworld (user, 2027-01-02: "use the AdventurePlayer table to assign each character their LocalPlayer Config"): that of
     the row that it names (AdventurePlayerID), so trial characters have that of the character they are. Those that only fight (what enemies turn a character into,
     King Pom-Pom) have no skill for the overworld and name March 7th's row; the user looked for it there, too ("i don't see it on the site"). overworldOf: whose it is then */
  const first=(kind,key)=>{const m=new Map();for(const r of rows(kind))if(!m.has(r[key]))m.set(r[key],r);return m},outside=first('overworld','ID'),outsideNova=first('overworldNova','ID'),
    walks=new Set(rows('avatarSkill').filter(r=>/^Maze/.test(r.AttackType||'')).map(r=>r.SkillID));
  const overworld=r=>{const own=outside.get(r.AdventurePlayerID),nova=own&&outsideNova.get(own.ID);
    return own?{overworld:stem(own.PlayerJsonPath||''),overworldNova:nova&&nova.PlayerJsonPath!==own.PlayerJsonPath?stem(nova.PlayerJsonPath||''):undefined,
      overworldOf:walks.size&&own.AvatarID!==r.AvatarID&&!(r.SkillList||[]).some(id=>walks.has(id))?own.AvatarID:undefined,overworldRow:own}:{}};
  for(const r of [...rows('avatar'),...event]){const path=stem(r.JsonPath||'').replace(/_Config$/,'');const player=/^Avatar_Player(Boy|Girl)_/.test(path);e.push({group:'Characters',id:r.AvatarID,label:player?trailblazerName(r):text(r.AvatarName)||path.replace(/^Avatar_/,'').replace(/_00$/,''),sub:player?path.replace(/^Avatar_/,''):event.includes(r)?'Event':/Trial/.test(stem(r.__file))?'Trial':'',row:r,prefix:path,config:stem(r.JsonPath||''),...overworld(r)})}
  /* versions of a character that share a name (March 7th) are told apart by Path; "name" keeps the plain one */
  for(const c of e)c.name=c.label;
  for(const c of e)if(new Set(e.filter(x=>x.name===c.name).map(x=>x.row.AvatarBaseType)).size>1)c.label+=' ('+pathText(c.row.AvatarBaseType)+')';
  const be=new Map();
  for(const k of ['beConfig','beData'])for(const r of rows(k)){const x=be.get(r.BattleEventID)||{};x[k]=r;be.set(r.BattleEventID,x)}
  for(const [id,x] of be)e.push({group:'Battle Events',id,label:eventName((x.beConfig||{}).BattleEventName)||'Battle Event '+id,cfgRow:x.beConfig,dataRow:x.beData,row:Object.assign({},x.beData,x.beConfig),config:x.beData&&x.beData.Config?stem(x.beData.Config):null});
  for(const r of rows('servant'))e.push({group:'Servants',id:r.ServantID,label:text(r.ServantName)||stem(r.Config||'').replace(/^Servant_|_Config$/g,''),row:r,config:stem(r.Config||'')});
  const abil=[...S.defs.values()].flat().filter(d=>d.kind==='ability'),byName=new Map(rows('equipSkill').map(r=>[r.AbilityName,r.SkillID]));
  S.lc=new Map();S.relics=new Map();
  const relicByName=new Map(rows('relicSkill').filter(r=>r.AbilityName).map(r=>[r.AbilityName,{set:r.SetID,pieces:r.RequireNum}]));
  for(const d of abil){
    const rel=relicByName.get(d.name)||relicInfo(d);
    if(rel){if(!S.relics.has(rel.set))S.relics.set(rel.set,new Map());S.relics.get(rel.set).set(d.name,rel.pieces);continue}
    const id=lightConeId(d,byName);if(id!==null){if(!S.lc.has(id))S.lc.set(id,new Set());S.lc.get(id).add(d.name)}
  }
  const listed=new Set();
  for(const r of uniqueBy(rows('equip'),x=>x.EquipmentID)){listed.add(r.SkillID);e.push({group:'Light Cones',id:r.EquipmentID,label:text(r.EquipmentName)||'Light Cone '+r.EquipmentID,row:r,skillId:r.SkillID})}
  for(const id of [...S.lc.keys()].sort((a,b)=>a-b))if(!listed.has(id)){const sk=rows('equipSkill').find(r=>r.SkillID===id);e.push({group:'Light Cones',id,label:(sk&&text(sk.SkillName))||'Light Cone '+id,row:{SkillID:id},skillId:id})}
  const sets=new Set([...S.relics.keys(),...['relicPiece','relicSet','relicSkill'].flatMap(k=>rows(k).map(r=>r.SetID))]);
  for(const id of [...sets].sort((a,b)=>a-b)){const row=rows('relicSet').find(r=>r.SetID===id)||{};e.push({group:'Relics',id,label:text(row.SetName)||'Relic set '+id,row})}
  const stems=new Map();for(const f of S.abilityFiles)stems.set(stem(f),(stems.get(stem(f))||0)+1);
  /* files that share a name are told apart by their folder */
  /* FateRin and Currency Wars (GridFight) pools belong to their own future sections, so they stay out of the
     Viewer's sidebar and search (by folder, file name, or "GridFight" in the pool name); links still open them */
  for(const p of S.pools){const dir=p.file.split('/').slice(-2,-1)[0];e.push({group:'Skill pools',id:p.name,label:p.name,sub:dir==='ConfigCommonSkillPool'?'':dir,pool:p.pool,file:p.file,hidden:/^(FateRin|GridFight)$/.test(dir)||/^(FateRin|GridFight)/.test(stem(p.file))||/GridFight/.test(p.name)})}
  for(const f of S.abilityFiles)e.push({group:'Ability files',id:f,label:stem(f),sub:stems.get(stem(f))>1?f.split('/').slice(-2,-1)[0]||'':'',file:f});
  e.push(...monsterEntities(),...mechanicEntities());
  /* Currency Wars equipment, Plot Armor and characters: their own section, not in the Viewer's lists (core/cw.js) */
  e.push(...cwEntities(),...plotEntities(),...roleEntities(e));
  /* the characters' servants, after the characters, whose versions and names they take */
  e.push(...servantEntities(e));
  /* Bonds, Investment Strategies, Investment Environments, Voyage Companions, Opponents, Affixes, Items, Store Items
     (core/cwmore.js) */
  e.push(...moreEntities(e));
  for(const x of e){
    x.key=x.group+':'+x.id;
    /* a Currency Wars character or servant: its versions at their first star (their configs and ability files) */
    const views=hasVersions(x)?x.cw.versions.map(v=>cwView(x,v,x.cw.stars[0]||1)):[x],gs=views.map(v=>abilityGroups(v,true));x.score=gs[0].count;
    /* internal and file names, so that a search by file name finds the entry */
    const files=[x.prefix,x.file&&stem(x.file),...views.flatMap((v,i)=>[v.config,...[...gs[i].files].map(stem)])];
    if(hasNova(x)){const v=novaView(x);files.push(v.config,...[...abilityGroups(v,true).files].map(stem))}
    {const v=overworldView(x),g=v&&abilityGroups(v,true);if(v){files.push(v.config,...[...g.files].map(stem));x.score+=g.count}}
    x.files=[...new Set(files.filter(Boolean))].join(' ');
  }
  S.ents=e;
  const keep=e.find(x=>S.sel&&x.key===S.sel.key);
  S.sel=keep||e.find(x=>x.group==='Characters'&&x.score)||e.find(x=>x.score)||e[0]||null;
}

/* ----- monsters: one entry per template, with its MonsterConfig rows as variants ----- */
const gameName=h=>{const t=text(h);return t===undefined?undefined:noTags(t).replace(/\{NICKNAME\}/g,'Trailblazer')};
function monsterEntities(){
  const templates=new Map(rows('monsterTemplate').map(r=>[r.MonsterTemplateID,r])),variants=new Map();
  for(const r of uniqueBy(rows('monster'),x=>x.MonsterID)){if(!variants.has(r.MonsterTemplateID))variants.set(r.MonsterTemplateID,[]);variants.get(r.MonsterTemplateID).push(r)}
  return [...new Set([...templates.keys(),...variants.keys()])].sort((a,b)=>a-b).map(id=>{
    const t=templates.get(id),list=(variants.get(id)||[]).sort((a,b)=>a.MonsterID-b.MonsterID),row=list.find(r=>r.MonsterID===id)||list[0]||{};
    const config=t&&t.JsonConfig?stem(t.JsonConfig):null,internal=config?config.replace(/^Monster_/,'').replace(/_Config(?=_|$)/,''):'';
    const names=[...new Set(list.map(r=>gameName(r.MonsterName)).filter(Boolean))];
    return {group:'Monsters',id,label:gameName(row.MonsterName)||(t&&gameName(t.MonsterName))||internal||'Monster '+id,sub:internal,row,template:t,variants:list,config,search:[...list.map(r=>r.MonsterID),...names].join(' ')};
  });
}
/* an enemy as one of its variants, a row of MonsterConfig */
const asVariant=(en,row)=>Object.assign({},en,{row});
function monsterView(en){
  if(!en||en.group!=='Monsters')return en;
  const row=en.variants.find(r=>r.MonsterID===S.variant[en.key]),view=row?asVariant(en,row):en;
  /* opened from a past version of an endgame rotation: as it was then (core/endgame.js) */
  return S.old?S.old.view(view):view;
}
/* A variant's OverrideSkillParams replaces skill parameters by position. -1 keeps the skill's own value, as do
   positions past the end of the list. Field names are scrambled: the entry holding the skill ID is that skill's,
   and its only array is the new parameter list. An entry can also have a text, which is this variant's own description of
   the skill (4 of 353 entries in 4.8): its only value that is a text. BaseSkillDesc: the skill's own description */
function withOverride(en,row){
  const entry=(en.row.OverrideSkillParams||[]).find(o=>Object.values(o).includes(row.SkillID));
  const next=entry&&Object.values(entry).find(Array.isArray)||[],base=row.ParamList||[],at=[];
  const params=base.map((x,i)=>{if(next[i]===undefined||val(next[i])===-1||val(next[i])===val(x))return x;at.push(i);return next[i]});
  const own=entry&&Object.values(entry).find(v=>isObj(v)&&'Hash' in v&&/\S/.test(noTags(text(v))));
  return at.length||own?Object.assign({},row,at.length?{ParamList:params,BaseParamList:base,overriddenAt:at}:null,own?{SkillDesc:own,BaseSkillDesc:row.SkillDesc}:null):row;
}
const OVERRIDE_NOTE='This variant overrides some skill parameters. The values shown include the override.';
const overrideNote=row=>row.overriddenAt?h('div',{class:'small mute'},'Overridden for this variant. The skill’s own parameters: ',h('span',{class:'mono'},list(row.BaseParamList))):null;
/* [{name, value}] stored under scrambled field names: the string is the name, the other field the value. Without a value (undefined here) it is 0:
   the tables leave out zeros, none of the 1,334 values of MonsterConfig's CustomValues is a written 0 (4.8) */
function namedValues(list){
  return (list||[]).map(x=>{const v=Object.values(x),i=v.findIndex(y=>typeof y==='string'),other=v.find((y,j)=>j!==i);return [v[i],val(other)]});
}

export {characterOrder, exRank, uniqueBy, piecesOf, readInfos, relicInfo, lightConeId, trailblazerName, pathText, variantKey, eventName, buildEntities, gameName, monsterEntities, monsterView, asVariant, withOverride, OVERRIDE_NOTE, overrideNote, namedValues};
