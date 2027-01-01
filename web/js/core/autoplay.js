/* What characters, memosprites and battle events do on autoplay: which ability is used and on whom, who goes first of several that are ready, and when
   each battle event joins a fight (user, 2026-12-25 and 26). Pages: ui/autoplay.js, in the words of ui/scoring.js. Everything here is for the build,
   except hasAuto and autoKey. No game text says any of this; it is read from
     Config/ConfigAI/ComplexSkillAIGlobalGroup/…   a file per character, which its row names (AIPath): SkillMap, the points of each ability, and GroupsMap,
                              rules of its own. A rule can be in any of these files (the general ones: Global_FactorGroups*.json); their names are unique
     the config file          battle events, event characters and one memosprite name the general file of autoplay (UseSkillByComplexSkillAI) and have their
                              points in the config itself (SkillList); all have their tags there (AITagList: names without values)
     AvatarConfigEnhanced     the file of a Novaflare version, which holds only what is different; five of ten are empty. What it leaves out is taken from
                              the normal version's (concluded)
     GridFightRoleStar, GridFightServantStar   the file of a Currency Wars character or servant On-Field (user, 2026-12-26: "yes, add them"), the same at every
                              star. It can leave out what is as in the normal game: 55 of 102 are empty (4.8), and Firefly's has only an ability that she has
                              nowhere else; others repeat it. What it leaves out is taken from the normal game's file (concluded), first from the Novaflare
                              version's where the character is that one (core/cw.js cw.nova). Off-Field they are battle events
     PriorityConfig.json      the kinds of Ultimates with their numbers (AIUltraSkillPriority): the lowest goes first; the groups of targets that go before or
                              after all others (AIUpperGroupPriority), and the priority that some abilities have (AISkillPrecheckPriority)
     StageCommonTemplate.json how a fight begins, task by task: what joins before the characters and what after them
     GameCoreConstValue.json  who is in a group of characters that a rule names (CharacterIDGroups)
   The order was tested in game by the user (4.8, 2026-12-25 and 26; the fights: NOTES in ui/autoorder.js): the lowest number first, one without a kind counts as 0; with the same number,
   the one that joined the fight first; decided again after each one. */
import {isObj, stem, val} from './decode.js';
import {S} from './state.js';
import {rows} from './text.js';
import {numOf, keyOf, nameOf, typeOf} from './ai.js';
import {CREATES, createdEventId} from './scans.js';
import {creatingTasks, settingOf, scriptsOf, scriptAt, eventsOfScript, offFieldEvents, byTable, ownerSides} from './creators.js';
import {isServantEntry, hasVersions, cwView} from './cw.js';
import {skillRows, hasNova, novaView} from './queries.js';

/* the number of its piece. Of a Currency Wars version (core/cw.js cwView): one for all stars, or {star: number} */
const viewed=en=>en.cwv&&isObj(en.auto)?en.auto[en.cwv.star]:en.nova&&en.autoNova!==undefined?en.autoNova:en.auto;
const hasAuto=en=>viewed(en)!==undefined,autoKey=en=>'auto:'+viewed(en);
/* whether a page of Currency Wars has the tabs: On-Field a piece of its own, or Off-Field a battle event with one (autoBack: its ID) */
const hasAutoTabs=en=>en.auto!==undefined||en.autoBack!==undefined;
/* the versions of an entry that can have points: itself and its Novaflare version; of a Currency Wars character or servant the On-Field one at each star */
const autoViews=e=>/^(Characters|Servants|Battle Events)$/.test(e.group)&&!e.cw?hasNova(e)?[e,novaView(e)]:[e]:hasVersions(e)&&e.cw.versions.includes('Front')?(e.cw.stars.length?e.cw.stars:[1]).map(star=>cwView(e,'Front',star)):[];

/* whether an AI file only goes by the points of the abilities, as the general one of autoplay does; any other is one like an enemy's (core/ai.js) */
const byPoints=d=>JSON.stringify(d).includes('.UseSkillByComplexSkillAI"');

/* ----- the points of one entry ----- */
const LISTS=['ComplexSkillAIPreCheck','ComplexSkillAI','AutoLockBySource'];
const rulesIn=s=>LISTS.flatMap(k=>((s[k]||{}).Groups||[]).map(g=>g.GroupName)).filter(Boolean);
/* the fields of an ability in a config that autoplay reads */
const inConfig=cfg=>Object.fromEntries((cfg.SkillList||[]).filter(s=>isObj(s.ComplexSkillAI)).map(s=>[s.Name,Object.fromEntries(Object.entries(s).filter(([k])=>/ComplexSkillAI|^AI|Lock/.test(k)))]));
const novaRow=id=>rows('avatarNova').filter(r=>r.AvatarID===id).sort((a,b)=>(b.EnhancedID||0)-(a.EnhancedID||0))[0];
const tagsOf=cfg=>Object.keys((cfg.AITagList||{}).Floats||{}).map(k=>S.names.get(Number(k))||'h'+k);
/* all that rules name: effects, groups of characters, texts that abilities set */
const wordsIn=(o,out)=>{if(typeof o==='string')out.add(o);else if(Array.isArray(o))o.forEach(x=>wordsIn(x,out));else if(isObj(o))for(const k in o)if(k!=='$type')wordsIn(o[k],out);return out};
/* the files its points are in, as [path, of]: the one that its row names, then those that this one builds on, as it holds only what is different. of: whose
   file, nova (of the Novaflare version) or normal (of the normal version, or of the normal game) */
function filesOf(en,cfg){
  const row=en.row||{},nova=id=>(novaRow(id)||{}).AIPath;
  if(en.group==='Battle Events')return [[cfg.AIPath]];
  if(!en.cwv)return en.nova?[[nova(en.id)],[en.base.row.AIPath,'normal']]:[[row.AIPath]];
  const normal=isServantEntry(en)?row:rows('avatar').find(r=>r.AvatarID===en.cw.avatar)||{};
  return [[en.cwv.r.AIPath],[en.cw.nova&&nova(en.cw.avatar),'nova'],[normal.AIPath,'normal']];
}
/* the points of all abilities of a piece, its own before those it takes from others */
const pointsIn=p=>Object.assign({},...(p.bases||[]).slice().reverse().map(b=>b.skills),p.skills);
/* {path: the file with the points, of: whose, where it is not its own, own: its own rules, keys: what the file has, skills, bases: the files that others are
   taken from, the nearest first, [{path, of, skills: those}], changed: of Currency Wars, the abilities whose points are other than there, or only
   here (only), lost: its file is named, but not in the data folder, rules: the others it uses,
   name -> {rule, file}, cfg, tags, aims: ability -> whom it can be aimed at, names: effect -> its name in battle, groups: group of characters that a
   rule names -> their IDs}; null without any points */
function autoPiece(en,statusOf){
  const c=en.config&&S.configs.get(en.config),cfg=c?c.d:{},[first,...rest]=filesOf(en,cfg).filter(([p],i,l)=>p&&l.findIndex(([q])=>q===p)===i);if(!first)return null;
  const [path,of]=first,file=S.aiPoints.get(stem(path)),skills=file?file.d.SkillMap||{}:inConfig(cfg),own=file?file.d.GroupsMap||{}:{},lost=!file&&!S.ai.has(stem(path))&&!Object.keys(skills).length||undefined;
  /* an ability that its config does not have is none of its */
  const has=new Set((cfg.SkillList||[]).map(s=>s.Name)),all={...skills},bases=[];
  for(const [p,of] of rest){
    const f=S.aiPoints.get(stem(p)),l=f?Object.entries(f.d.SkillMap||{}).filter(([k])=>!all[k]&&(!has.size||has.has(k))):[];
    if(l.length){bases.push({path:f.path,of,skills:Object.fromEntries(l)});for(const [k,s] of l)all[k]=s}
  }
  if(!Object.keys(all).length)return null;
  const built=k=>rest.map(([p])=>((S.aiPoints.get(stem(p))||{d:{}}).d.SkillMap||{})[k]).find(Boolean),keys=en.cwv&&rest.length?Object.keys(skills):[],only=keys.filter(k=>!built(k)),changed=keys.filter(k=>built(k)&&JSON.stringify(built(k))!==JSON.stringify(skills[k]));
  const rules={},names={},groups={};for(const n of new Set(Object.values(all).flatMap(rulesIn)))if(!own[n]&&S.aiScores.has(n))rules[n]={rule:S.aiScores.get(n),file:stem(S.aiRuleFiles.get(n))+'.json'};
  for(const n of wordsIn([all,own,rules],new Set())){const r=statusOf&&statusOf.get(n);if(r&&r.StatusName)names[n]=r.StatusName;if(S.charGroups.has(n))groups[n]=S.charGroups.get(n)}
  return {path:file?file.path:lost?path:c.path,of:file?of:undefined,named:file||lost?undefined:path,inConfig:file||lost?undefined:true,lost,keys:file?Object.keys(file.d):undefined,skills,own,bases:bases.length?bases:undefined,changed:changed.length?changed:undefined,only:only.length?only:undefined,rules,cfg:en.config,tags:tagsOf(cfg),aims:Object.fromEntries((cfg.SkillList||[]).filter(s=>all[s.Name]).map(s=>[s.Name,s.TargetInfo||{}])),names,groups:Object.keys(groups).length?groups:undefined};
}

/* ----- who goes first ----- */
const priority=k=>((S.priorities||{})[k]||{}).PriorityKeys||{},kindsOf=()=>Object.entries(priority('AIUltraSkillPriority')).sort((a,b)=>a[1]-b[1]);
/* the abilities that are used like an Ultimate: those with a kind, and those with points of their own that no rule weighs against other abilities.
   none: its points are 0, so autoplay does not use it by itself */
function ultimates(skills){
  const out=[],seen=new Set();
  for(const [key,s] of Object.entries(skills)){
    const q=s.ComplexSkillAIPreCheck,a=s.ComplexSkillAI||{},groups=(q||{}).Groups||[],kind=s.AIUltraSkillPriority;
    if(!kind&&(groups.length||a.SkillBasicPower===undefined))continue;
    const none=!!q&&!val(q.SkillBasicPower)&&!groups.some(g=>g.Weight===undefined||val(g.Weight)!==0),id=(kind||'')+none;
    if(!seen.has(id)){seen.add(id);out.push({key,kind,none:none||undefined})}
  }
  return out;
}
/* the fight starts it and asks for a character: autoplay only picks (user, in game, 2026-12-25: "the ability activates on its own but the pick is made by the
   player/autoplay") */
const asksOnly=en=>(en.cfgRow||{}).EventSubType==='SelectAvatar';

/* ----- the start of a fight ----- */
/* the tasks of the template that bring something into the fight; the others (music, camera, waiting) are no steps */
const STEP={AddStageAbilityByName:'abilities',AddMazeBuffBinding:'buffs',AddActivityMazeBuffBinding:'activity',CreatePlayerTeam:'team',CreateBattleEventEntityFromStage:'stage',WaveMonster:'enemies',UsePassiveSkill:'passives',TriggerModifierEnterBattle:'enter',StartBattle:'fight'};
const flat=l=>(l||[]).flatMap(t=>[t,...flat(t.SuccessTaskList),...flat(t.FailedTaskList)]);
/* the kinds of all tasks in the part of a template that makes the team, for tools/update_data.mjs: a new one may be a step */
const beginning=d=>d.OnStartSequece.map(g=>flat(g.TaskList)).find(l=>l.some(t=>typeOf(t)==='CreatePlayerTeam'))||[];
const startTasks=()=>[...new Set([...S.stageTemplates.values()].flatMap(d=>beginning(d).map(typeOf)))];
/* the template that most stages name, and its steps in the order of the file: {k, names, table, types, team}; signals: what it calls out to the scripts of a stage
   (TriggerCustomString) -> the number of the step that comes next */
function fightSteps(){
  const use=new Map();for(const s of rows('stage'))if(s.LevelGraphPath)use.set(s.LevelGraphPath,(use.get(s.LevelGraphPath)||0)+1);
  const [path,d]=[...S.stageTemplates].sort((a,b)=>(use.get(b[0])||0)-(use.get(a[0])||0))[0]||[];if(!d)return null;
  const list=[],signals={};
  for(const t of beginning(d)){
    if(typeOf(t)==='TriggerCustomString'){const n=nameOf(t.CustomString);if(n&&!signals[n])signals[n]=list.length+1;continue}
    const k=STEP[typeOf(t)];if(!k)continue;let last=list[list.length-1];
    if(!last||last.k!==k||k!=='abilities')list.push(last={k});
    if(k==='abilities'){if(t.ReadFromTable)last.table=true;else (last.names=last.names||[]).push(nameOf(t.StageAbilityName))}
    if(k==='buffs')last.types=t.BindingTypes||[];
    if(k==='passives')last.team=t.TeamType;
  }
  return {steps:{path,stages:use.get(path)||0,of:rows('stage').length,list},signals};
}

/* ----- what the abilities do with battle events and tags ----- */
/* the type of a buff whose row has none, as tables leave out a field with its first value (concluded: it is the one type of the template that no table ever
   writes, in no upload from 2.6 to 4.8, and all buffs without one start abilities) */
const NO_TYPE='StageAbility',typeWritten=()=>Object.values(S.tables).some(l=>l.some(r=>r.InBattleBindingType===NO_TYPE));
/* events that only a running fight has. One that is not known here gives no step */
const DURING=new Set(['OnListenTurnEnd','OnListenAllowAction','OnListenActionPhaseBegin','OnListenAfterSkillUse','OnAfterSkillUse','OnListenBreak','OnListenInsertAbilityFinish','OnMonsterPhaseChanged','OnPhase1','OnPhase2']);
/* every task that sets, asks or sorts by a tag, with the callback it stands in: of an ability its list (OnAdd,
   OnStart), of a modifier the event. A modifier that is part of an ability is a definition of its own. isTag: a task can also have several tags in one field,
   {tag: value, …}; the files have its name scrambled (4.8: AIGHNCCAJPL), so it is found by that. The one that undoes it has only a list of the tags.
   texts: every task that sets a text by a name */
function tasksOf(all,isTag){
  const tags=[],texts=[];
  for(const d of all){
    const walk=(o,cb)=>{
      if(Array.isArray(o)){for(const x of o)walk(x,cb);return}if(!isObj(o))return;
      if(o.$type){
        const t=typeOf(o);
        if(o.ContextScope==='AITag')tags.push({d,cb,task:t,tag:nameOf(o.DynamicKey),value:o.Value??o.CompareValue,op:t.startsWith('By')?o.CompareType||'Equal':undefined,on:o.TargetType});
        else if(t==='TargetSortByAITag')tags.push({d,cb,task:t,tag:o.AITagKey});
        else if(t==='DefineDynamicString'||t==='SetDynamicString')texts.push({d,name:nameOf(o.DynamicKey),value:nameOf(o.ResetValue??o.Value)});
        else if(!Object.hasOwn(CREATES,t))for(const v of Object.values(o))if(isObj(v)&&!v.$type){const l=Object.keys(v);if(l.length&&l.every(isTag))for(const n of l)tags.push({d,cb,task:t,tag:n,value:v[n]})}
      }
      const at=typeof o.Event==='string'&&'CallbackConfig' in o?o.Event:cb;for(const k in o)walk(o[k],at);
    };
    for(const k in d.body)if(k!=='Modifiers')walk(d.body[k],d.kind==='ability'||/^On[A-Z]/.test(k)?k:undefined);
  }
  return {tags,texts};
}
/* the modifiers that an ability adds the moment it is added itself */
const atOnce=d=>{const out=new Set(),look=o=>{if(Array.isArray(o))o.forEach(look);else if(isObj(o)){if(typeOf(o)==='AddModifier')out.add(keyOf(o.ModifierName).name??S.names.get(keyOf(o.ModifierName).hash));for(const k in o)look(o[k])}};look(d.body.OnAdd);return out};

/* the step at which a script of a stage creates a battle event: the one after the signal that it waits for. None if it waits for anything else, too */
function stepOfScript(p,id,signals){
  for(const g of (scriptAt(p)||{}).OnStartSequece||[]){
    const l=flat(g.TaskList),i=l.findIndex(t=>createdEventId(t)===id);if(i<0)continue;
    const waits=l.slice(0,i).filter(t=>/^Wait/.test(typeOf(t)));return waits.length===1&&typeOf(waits[0])==='WaitCustomString'?signals[nameOf(waits[0].CustomString)]:undefined;
  }
}
/* when each battle event joins: battle event -> [{def, at: its number, kind, cb, step, from, own, waves, v, of}], or for stages (core/creators.js has which)
   {stages: how many, step}, {script: its name, stages, step}. step: its number, none where the files do not say; from: at this step or any time after it, as an
   ability of its owner does it (own: 'team', 'enemies' or 'event', another battle event); waves: also with each later wave; v: the formula of an ID that is none
   of a plain number; of: the table row whose parameters give it. given: ability -> the rows that start it (core/creators.js startingRows); ownersFor: whose a
   task is (creatorOwners there) */
function joinsOf(steps,signals,given,ownersFor){
  const out={},open=[],put=(id,x)=>{const l=out[id]=out[id]||[];if(!l.some(y=>JSON.stringify(y)===JSON.stringify(x)))l.push(x)};
  const at=(k,type)=>{const i=steps?steps.list.findIndex(s=>s.k===k&&(!type||s.types.includes(type))):-1;return i<0?undefined:i+1};
  const bound=new Map(),inStage=new Set(((steps&&steps.list.find(s=>s.k==='abilities'))||{}).names);
  for(const list of Object.values(S.tables))for(const r of list)if(typeof r.InBattleBindingKey==='string'&&r.InBattleBindingKey){if(!bound.has(r.InBattleBindingKey))bound.set(r.InBattleBindingKey,new Set());bound.get(r.InBattleBindingKey).add(r.InBattleBindingType||NO_TYPE)}
  for(const s of rows('stage')){
    for(const a of s.StageAbilityConfig||[])inStage.add(a);
    const count=(id,x)=>{const l=out[id]=out[id]||[],y=l.find(y=>y.stages&&y.script===x.script);if(y)y.stages++;else l.push({...x,stages:1})};
    for(const id of settingOf(s))count(id,{step:at('stage')});
    for(const p of scriptsOf(s))for(const id of eventsOfScript(p))count(id,{script:stem(p),step:stepOfScript(p,id,signals)});
  }
  const ownOf=l=>[...new Set(l.map(x=>typeof x==='number'?'event':x))],later=[],stepsFor=(id,task)=>{
    const {d,cb}=task;
    if(cb==='OnEnterBattle')return [{step:at('enter')}];
    if(cb==='OnWaveMonster')return [{step:at('enemies'),waves:true}];
    if(DURING.has(cb))return [{step:at('fight')}];
    const ab=d.kind==='ability'?d.name:d.parent,def=d.kind==='ability'?null:(S.defs.get(ab)||[]).find(x=>x.kind==='ability'),types=bound.get(ab)||[];
    if(ab&&(cb==='OnAdd'||(cb==='OnStack'||cb==='OnCreate')&&def&&atOnce(def).has(d.name))){
      const l=[...(inStage.has(ab)?[at('abilities')]:[]),...[...types].map(t=>at('buffs',t))].filter(Boolean);
      if(l.length)return [...new Set(l)].map(step=>({step}));
    }
    const sides=ownerSides(ownersFor(id,task)),l=sides.map(x=>at(x));
    if(sides.some(x=>typeof x==='number'))later.push([id,task,sides]);
    return [l.length&&l.every(Boolean)?{step:Math.min(...l),from:true,own:ownOf(sides)}:{}];
  };
  for(const task of creatingTasks()){
    const {d,at:no,cb,kind,id:v}=task,ab=d.kind==='ability'?d.name:d.parent;
    /* no ID: the battle event of the Off-Field ability (core/creators.js). The program adds that ability, in no step that the files name */
    if(CREATES[kind]==='none'){for(const [id] of offFieldEvents().get(ab)||[])put(id,{def:d.name,at:no,kind:d.kind,cb});continue}
    const n=numOf(v),plain=isObj(v)&&!v.IsDynamic,x={def:d.name,at:no,kind:d.kind,cb,v:plain?undefined:v};
    let ids=typeof n==='number'?n?[[n]]:[]:[];
    if(typeof n!=='number')ids.push(...byTable(v,ab,given));
    if(!ids.length&&!plain)open.push(x);
    const by=new Map();for(const [id,of] of ids){if(!by.has(id))by.set(id,[]);if(of)by.get(id).push(of)}
    /* an ability that a table starts in the middle of a fight: its row has a time between two (Interval) */
    for(const [id,of] of by)for(const s of stepsFor(id,task))put(id,{...x,...(s.step||!of.length?s:(rows('abilityParams').some(r=>r.AbilityName===ab&&r.Interval)?{step:at('fight')}:s)),of:of.length?of:undefined});
  }
  /* and those that another battle event creates: not before that one joins, which can be one of these itself */
  const first=id=>{const l=(out[id]||[]).map(j=>j.step);return l.length&&l.every(Boolean)?Math.min(...l):undefined};
  for(let more=true;more;){
    more=false;
    for(const [id,{at:no,cb},sides] of later)for(const j of out[id]||[])if(j.at===no&&j.cb===cb&&!j.step){const l=sides.map(x=>typeof x==='number'?first(x):at(x));if(l.every(Boolean)){j.step=Math.min(...l);j.from=more=true;j.own=ownOf(sides)}}
  }
  return {joins:out,open};
}

/* ----- one piece for all of it ----- */
/* list: [entry, its piece, the piece of its Novaflare version], those of Currency Wars (as On-Field views) after all others; ownerOf: definition ->
   {e: the entry whose abilities its file has, only: "Normal" or "Novaflare" where just this version has them, cw: the entries of Currency Wars, by key, that have
   it On-Field, plot: the Plot Armor whose ability it is}; startsOf: definition -> [{key: the entry of Currency Wars that starts it, of, name: which version of a
   Bond}] */
function autoIndex(list,all,given,ownerOf,startsOf,ownersFor){
  const {steps,signals}=fightSteps()||{steps:null,signals:{}};
  const ultras=[],tags={},tag=n=>tags[n]=tags[n]||{},add=(n,k,x)=>{const l=tag(n)[k]=tag(n)[k]||[];if(!l.some(y=>JSON.stringify(y)===JSON.stringify(x)))l.push(x)};
  const nameOfSkill=(en,key)=>(skillRows(en).find(r=>r.SkillTriggerKey===key)||{}).SkillName,same=l=>JSON.stringify(l.map(x=>[x.kind,x.none]));
  for(const [en,piece,nova] of list){
    const own=ultimates(pointsIn(piece)),other=nova&&ultimates(pointsIn(nova));
    /* of Currency Wars only what is other than in the version it is made of: the kinds of its Ultimates, and tags ("also": only there, "not": not there) */
    if(en.cwv){
      const [,normal,novaflare]=list.find(([e])=>!e.cwv&&e.group===(isServantEntry(en)?'Servants':'Characters')&&e.id===(isServantEntry(en)?en.cw.normal:en.cw.avatar))||[],of=en.cw.nova&&novaflare||normal;
      if(!isServantEntry(en)&&(!of||same(own)!==same(ultimates(pointsIn(of)))))for(const x of own)ultras.push({group:en.group,id:en.id,cw:true,...x,...(own.length>1?{several:true,name:nameOfSkill(en,x.key)}:{})});
      const before=of?of.tags:[];for(const n of piece.tags)if(!before.includes(n))add(n,'has',[en.group,en.id,'also']);for(const n of before)if(!piece.tags.includes(n))add(n,'has',[en.group,en.id,'not']);
      continue;
    }
    /* cw: a battle event of Currency Wars (its table: GridFight…); several: its Ultimates are of different kinds, so their names are needed; team: of a
       battle event, in its table */
    const cw=/GridFight/.test(stem((en.cfgRow||en.dataRow||{}).__file||''))||undefined,put=(l,more)=>{for(const x of l)ultras.push({group:en.group,id:en.id,cw,team:en.group==='Battle Events'?(en.cfgRow||{}).Team:undefined,...x,...(l.length>1?{several:true,name:nameOfSkill(en,x.key)}:{}),...more})};
    /* memosprites have no Ultimates; what is used like one there is left out of the order, as no test shows how it takes part */
    if(en.group!=='Servants'){if(!other||same(own)===same(other))put(own);else{put(own,{version:'Normal'});put(other,{version:'Novaflare'})}}
    /* a tag that only one version has, with that version */
    const of=nova?nova.tags:piece.tags;for(const n of new Set([...piece.tags,...of]))add(n,'has',[en.group,en.id,...(of.includes(n)?piece.tags.includes(n)?[]:['Novaflare']:['Normal'])]);
  }
  for(const [n,rule] of S.aiScores){const look=o=>{if(Array.isArray(o))o.forEach(look);else if(isObj(o)){if(typeOf(o)==='ComplexSkillAISourceAITag')add(o.DynamicValueKey,'rules',n);if(typeof o.AITagKey==='string')add(o.AITagKey,'rules',n);const m=/^AITag_(.+)$/.exec(o.ValueType||'');if(m)add(m[1],'rules',n);if(typeOf(o)==='ComplexSkillAISourceIsCombatPowerWeightedRandomTarget')add('DamageCarry','rules',n);for(const k in o)look(o[k])}};look(rule)}
  const {tags:tasks,texts:said}=tasksOf(all,n=>!!tags[n]),{joins,open}=joinsOf(steps,signals,given,ownersFor);
  /* the texts that a rule goes by, with what each ability sets (4.8: one, the order of the groups in the check of Himeko • Nova's Assist Skill) */
  const asked=wordsIn([...S.aiScores.values()],new Set()),texts={};for(const {d,name,value} of said)if(asked.has(name)){const l=texts[name]=texts[name]||[];if(!l.some(x=>x.def===d.name&&x.value===value))l.push({def:d.name,value,by:/GridFight/.test(d.file)?startsOf(d):undefined})}
  for(const {d,cb,task,tag:n,value,op,on} of tasks){const {e:who,only,cw=[],plot}=ownerOf(d);add(n,task==='TargetSortByAITag'||op?'asks':'sets',{def:d.name,kind:d.kind,cb,task,value,op,on:on&&!/^(Caster|ModifierOwnerEntity)$/.test(on.Alias||'')?on:undefined,who:who?who.key:undefined,only,cw:cw.length?cw:undefined,plot})}
  return {kinds:kindsOf(),upper:priority('AIUpperGroupPriority'),precheck:priority('AISkillPrecheckPriority'),steps,ultras,asks:list.filter(([en])=>en.group==='Battle Events'&&asksOnly(en)).map(([en])=>en.id),joins,open,tags,texts:Object.keys(texts).length?texts:undefined};
}

export {byPoints, priority, startTasks, typeWritten, LISTS, rulesIn, hasAuto, hasAutoTabs, autoKey, autoViews, pointsIn, autoPiece, autoIndex, asksOnly, fightSteps};
