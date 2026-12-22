/* What was different in past endgame rotations while they ran, for the version buttons on their pages (web/js/core/endgame.js).
   Run it after every update of the game data:   node tools/endgame_history.mjs [data folder] [history folder]
   Without the two folders it takes dataDir and historyDir from settings.ini. It writes the folder Endgame in the data folder: a file for
   each past endgame rotation that had other numbers, enemies or buffs while it ran than the current tables give it, with only what was
   different, per version.

   Old values: the history of turnbasedgamedata (a commit "OSPRODWin4.6.0_D…" is an upload of 4.6). It is only read, and nothing is
   downloaded.
   When an upload counts: the first one of a version from 06:00 (UTC+8) of its day, as an update's maintenance starts then (until 3.3
   it came two days before the update, since 3.4 on the day); later ones from their own time. A rotation gets the upload that counts when
   it begins and all until it ends. Its dates: the schedule tables. Anomaly Arbitration has none: each runs from the first upload in which
   its ID is the highest until the next one's.
   A rotation that ended before the oldest upload gets that one, as the nearest there is: "2.6, oldest files", or 2.5 once the history
   begins with an upload of 2.5.
   What counts as different: the fields in TABLE. A changed wording does not, but a buff or skill with other numbers also gets its name
   and description of then. Left out are fields that a version's files did not have or had not filled in yet.
   Versions with the same differences are one ("3.4 – 3.5"); a second state within a version is "4.6 v2". */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {config,walk,needData} from './config.mjs';
import {parseGame,stem,isObj} from '../web/js/core/decode.js';
import {versionOf} from '../web/js/core/classify.js';

/* ---- the two folders ---- */
const stop=message=>{console.error(message);process.exit(1)},args=process.argv.slice(2);
if(args.some(a=>a.startsWith('-')))stop('node tools/endgame_history.mjs [data folder] [history folder]\nWithout them: dataDir and historyDir in settings.ini.');
const [DATA,REPO]=[config.dataDir,config.historyDir].map((dir,i)=>args[i]?path.resolve(args[i]):dir);
if(!args[0])try{needData()}catch(e){stop(e.message)}
if(!REPO)stop('settings.ini has no historyDir: set it to a full git clone of turnbasedgamedata (see settings.example.ini).');
for(const dir of [DATA,REPO])if(!fs.existsSync(dir))stop('This folder does not exist: '+dir);
const git=(...a)=>execFileSync('git',a,{cwd:REPO,env:{...process.env,GIT_NO_LAZY_FETCH:'1'},maxBuffer:2**30});
let shallow;
try{shallow=git('rev-parse','--is-shallow-repository').toString().trim()==='true'}catch(e){stop(e.code==='ENOENT'?'This needs git, which was not found.':'This folder is not a git clone: '+REPO)}
/* it would find no old values, and remove the files there are */
if(shallow)stop('This clone has only the newest uploads, but the older ones are needed ("git fetch --unshallow" gets them): '+REPO);

const OUT=path.join(DATA,'Endgame'),HOUR=36e5,val=v=>isObj(v)&&'Value' in v?v.Value:v;

/* ---- the tables: the field that tells rows apart, and the fields that the site's pages show or calculate with ---- */
const RATIOS=['HPRatio','AttackRatio','DefenceRatio','SpeedRatio','StanceRatio'];
const GROUP={key:'GroupID',fields:['TierceID']},MAZE={key:'ID',fields:['MazeBuffID','EventIDList1','EventIDList2','DamageType1','DamageType2']},
  GROUP_EXTRA={key:'GroupID',fields:['SubMazeBuffList','BuffList','BuffList1','BuffList2','BuffList3']},MAZE_EXTRA={key:'ID',fields:['TurnLimit','ClearScore','BattleTargetID']},SCHEDULE={key:'ID',fields:[]};
const TABLE={
  StageConfig:{key:'StageID',fields:['Level','HardLevelGroup','EliteGroup','MonsterList','StageConfigData']},
  StageInfiniteGroup:{key:'WaveGroupID',fields:['WaveIDList']},
  StageInfiniteWaveConfig:{key:'InfiniteWaveID',fields:['MaxMonsterCount','MaxTeammateCount','Ability','ParamList','MonsterGroupIDList']},
  StageInfiniteMonsterGroup:{key:'InfiniteMonsterGroupID',fields:['MonsterList','EliteGroup']},
  EliteGroup:{key:'EliteGroup',fields:RATIOS},InfiniteEliteGroup:{key:'EliteGroup',fields:RATIOS},
  HardLevelGroup:{key:['HardLevelGroup','Level'],fields:[...RATIOS,'StatusProbability','StatusResistance']},
  MonsterConfig:{key:'MonsterID',fields:['HPModifyRatio','AttackModifyRatio','DefenceModifyRatio','SpeedModifyRatio','StanceModifyRatio','SpeedModifyValue','StanceModifyValue','EliteGroup','StanceWeakList','DamageTypeResistance','DebuffResist','SkillList','OverrideSkillParams','SummonIDList','CustomValues']},
  MonsterTemplateConfig:{key:'MonsterTemplateID',fields:['HPBase','AttackBase','DefenceBase','SpeedBase','StanceBase','StanceCount','CriticalDamageBase','StatusResistanceBase','InitialDelayRatio','SpeedModifyValue','StanceModifyValue','Rank']},
  MonsterSkillConfig:{key:'SkillID',fields:['ParamList','DamageType','SPHitBase','DelayRatio'],texts:['SkillName','SkillDesc']},
  MazeBuff:{key:'ID',fields:['ParamList'],texts:['BuffName','BuffDesc']},
  ChallengeGroupConfig:GROUP,ChallengeStoryGroupConfig:GROUP,ChallengeBossGroupConfig:GROUP,ChallengeMazeConfig:MAZE,ChallengeStoryMazeConfig:MAZE,ChallengeBossMazeConfig:MAZE,
  ChallengeStoryGroupExtra:GROUP_EXTRA,ChallengeBossGroupExtra:GROUP_EXTRA,ChallengeStoryMazeExtra:MAZE_EXTRA,ChallengeBossMazeExtra:MAZE_EXTRA,
  /* the third node (Starward) of a rotation: scrambled field names, one of the values is the group's TierceID */
  ChallengeMazeTierce:{key:null},ChallengeStoryMazeTierce:{key:null},ChallengeBossMazeTierce:{key:null},
  ChallengePeakGroupConfig:{key:'ID',fields:['PreLevelIDList','BossLevelID']},ChallengePeakConfig:{key:'ID',fields:['EventIDList','DamageType','TagList']},ChallengePeakBossConfig:{key:'ID',fields:['HardEventIDList','HardTagList','BuffList']},
  StageInvasionConfig:{key:'StageID',fields:['InvasionID','MonsterInvasionList']},StageMonsterInvasionParam:{key:'InvasionID',fields:['ParamList']},
  ScheduleDataChallengeMaze:SCHEDULE,ScheduleDataChallengeStory:SCHEDULE,ScheduleDataChallengeBoss:SCHEDULE,ScheduleDataGlobal:SCHEDULE,
};
const MODE={moc:{name:'Memory of Chaos',tables:'Challenge',floor:'Floor'},pf:{name:'Pure Fiction',tables:'ChallengeStory',floor:'Difficulty'},as:{name:'Apocalyptic Shadow',tables:'ChallengeBoss',floor:'Difficulty'},aa:{name:'Anomaly Arbitration'}};

/* rows by their key, the first one of each */
const keyOf=(table,row)=>{const k=TABLE[table].key;return Array.isArray(k)?k.map(f=>row[f]).join('|'):row[k]};
function indexed(table,rows){
  if(TABLE[table].key===null)return rows;
  const m=new Map();for(const r of rows){const k=keyOf(table,r);if(!m.has(k))m.set(k,r)}
  return m;
}
/* the field names a table has in at least one row */
const fieldNames=new WeakMap();
function known(rows,field){
  if(!rows)return false;
  if(!fieldNames.has(rows)){const s=new Set();for(const r of rows.values())for(const k in r)s.add(k);fieldNames.set(rows,s)}
  return fieldNames.get(rows).has(field);
}

/* ---- the current tables and texts, from the data folder ---- */
/* found as the build finds them: any folder layout, but not in a folder of an older version (4.6/…) */
const byName=new Map(walk(DATA,n=>/\.json$/i.test(n)&&!/\.layout\.json$/i.test(n)).filter(f=>!versionOf(f)).map(f=>[stem(f),f]));
const NOW={},comparedWith={};
for(const t in TABLE){
  const f=byName.get(t);if(!f){if(t!=='ScheduleDataGlobal')console.log('not in the data folder: '+t);continue}
  const raw=fs.readFileSync(path.join(DATA,f));NOW[t]=indexed(t,parseGame(raw.toString()));
  /* as git names a file's content, so that it can be looked up in the history */
  comparedWith[t]=crypto.createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex');
}
const EVENTS=new Set(byName.has('BattleEventConfig')?parseGame(fs.readFileSync(path.join(DATA,byName.get('BattleEventConfig')),'utf8')).map(r=>r.BattleEventID):[]);
/* TextMapEN, TextMapMainEN, TextMapKR_0: the language, or null */
const langOf=name=>(/^TextMap(?:Main)?([A-Za-z]+?)(?:_\d+)?$/.exec(name)||[])[1]?.toUpperCase()||null;
const currentText=new Map();for(const [n,f] of byName){const l=langOf(n);if(l)currentText.set(l,[...(currentText.get(l)||[]),fs.readFileSync(path.join(DATA,f))])}
const LANGS=[...currentText.keys()].sort(),MAIN=LANGS.includes('EN')?'EN':LANGS[0];
/* the text with a hash, straight from the files' bytes: reading a whole TextMap for a few texts takes long */
function textIn(buffers,hash){
  for(const b of buffers||[]){
    const i=b.indexOf('"'+hash+'"');if(i<0)continue;
    const from=b.indexOf('"',b.indexOf(':',i+String(hash).length+2));let to=from+1;while(b[to]!==0x22)to+=b[to]===0x5c?2:1;
    return JSON.parse(b.toString('utf8',from,to+1));
  }
}

/* ---- the uploads: version, time, and the content of each table (git's name for it) ---- */
const uploads=git('log','--reverse','--format=%h %aI %s').toString().trim().split('\n').map(l=>{const [,id,at,subject]=/^(\S+) (\S+) (.*)$/.exec(l)||[],v=/Win(\d+\.\d+)\./.exec(subject||'');return v&&{id,at:Date.parse(at),version:v[1]}}).filter(Boolean);
if(!uploads.length)stop('There is no upload of the game (a commit "OSPRODWin4.6.0_D…") in the history of '+REPO);
const timeText=ms=>new Date(ms+8*HOUR).toISOString().slice(0,16).replace('T',' '),day=ms=>timeText(ms).slice(0,10),moment=t=>Date.parse(t.replace(' ','T')+'+08:00');
{const first=new Map();
  for(const u of uploads){
    const isFirst=!first.has(u.version);if(isFirst)first.set(u.version,moment(day(u.at)+' 06:00:00')+(Number(u.version)<3.4?48*HOUR:0));
    u.from=isFirst?first.get(u.version):Math.max(u.at,first.get(u.version));u.tables={};
    for(const l of git('ls-tree',u.id,'ExcelOutput/').toString().split('\n')){const m=/^\S+ blob (\w+)\tExcelOutput\/(\w+)\.json$/.exec(l);if(m&&TABLE[m[2]])u.tables[m[2]]=m[1]}
  }
  /* a table that an upload lacks: the next one's of the same version (ChallengePeakConfig is not in the first two of 3.6) */
  uploads.forEach((u,i)=>{for(const t in TABLE)if(!u.tables[t]){const n=uploads.slice(i+1).find(x=>x.version===u.version&&x.tables[t]);if(n)u.tables[t]=n.tables[t]}});
}
const contents=new Map();
/* the tables of an upload; each content is read once and kept as long as uploads in a row have it */
function tablesOf(u){
  const out={};
  for(const t in u.tables){
    const had=contents.get(t);if(!had||had.id!==u.tables[t])contents.set(t,{id:u.tables[t],rows:indexed(t,parseGame(git('cat-file','-p',u.tables[t]).toString()))});
    out[t]=contents.get(t).rows;
  }
  return out;
}

/* ---- the rotations with their dates, and the uploads of each run ---- */
const rotations=[];
for(const [mode,{tables}] of Object.entries(MODE))if(tables)for(const g of (NOW[tables+'GroupConfig']||new Map()).values()){
  if(mode==='moc'&&g.ChallengeGroupType!=='Memory')continue;
  const s=['ScheduleDataChallengeMaze','ScheduleDataChallengeStory','ScheduleDataChallengeBoss'].map(t=>NOW[t]&&NOW[t].get(g.ScheduleDataID)).find(Boolean)||NOW.ScheduleDataGlobal&&NOW.ScheduleDataGlobal.get(g.GlobalScheduleID);
  /* Global…: one moment for all servers (an update); else each server's own time */
  if(s)rotations.push({mode,id:g.GroupID,name:g.GroupName,begin:s.GlobalBeginTime||s.BeginTime,end:s.GlobalEndTime||s.EndTime});
}
{const top=new Map();
  for(const u of uploads)if(u.tables.ChallengePeakGroupConfig){const id=Math.max(...tablesOf({tables:{ChallengePeakGroupConfig:u.tables.ChallengePeakGroupConfig}}).ChallengePeakGroupConfig.keys());if(!top.has(id))top.set(id,u.from)}
  const list=[...top].sort((a,b)=>a[0]-b[0]);
  list.forEach(([id,from],i)=>{const g=NOW.ChallengePeakGroupConfig&&NOW.ChallengePeakGroupConfig.get(id);if(g)rotations.push({mode:'aa',id,name:g.Title,from,to:i+1<list.length?list[i+1][1]:Infinity})});
}
for(const r of rotations){
  r.from??=moment(r.begin);r.to??=moment(r.end);
  const before=uploads.filter(u=>u.from<=r.from).pop();
  r.past=r.to<=uploads[0].from;r.older=!r.past&&r.from<uploads[0].from;
  r.uploads=r.past?[uploads[0]]:[...(before?[before]:[]),...uploads.filter(u=>u.from>r.from&&u.from<r.to)];
}

/* ---- the rows that a rotation's pages read, each with where: [floor, node, wave] ---- */
/* StageConfigData: {key, value} pairs under scrambled field names; the key starts with "_". As the site reads it (stageData in
   ui/stages.js): a Battle Event that does not exist, with the ID of a wave group, in a stage without waves: those are its waves */
const isWaves=v=>EVENTS.size&&!EVENTS.has(+v)&&NOW.StageInfiniteGroup&&NOW.StageInfiniteGroup.has(+v);
function stageData(s){
  const o={},pairs=(s.StageConfigData||[]).map(x=>{const v=Object.values(x),k=v.find(y=>typeof y==='string'&&y.startsWith('_'));return [k,v.find(y=>y!==k)]}).filter(([k])=>k);
  const moved=pairs.some(([k])=>k==='_StageInfiniteGroup')?null:pairs.find(([k,v])=>k==='_CreateBattleEvent'&&isWaves(v));
  for(const p of pairs)o[p===moved?'_StageInfiniteGroup':p[0]]=p[1];
  return o;
}
function rowsOf(t,r){
  const used=new Map(),missing=[];
  const add=(table,key,at)=>{
    if(!used.has(table))used.set(table,new Map());const m=used.get(table);
    if(!m.has(key)){const row=t[table]&&t[table].get(key);if(!row)missing.push(table+' '+key);m.set(key,{row,at:new Map()})}
    if(at)m.get(key).at.set(at.join('|'),at);
    return m.get(key).row;
  };
  const has=(table,key)=>!!(t[table]&&t[table].has(key)),each=(list,f)=>(list||[]).forEach(f);
  const buff=(id,at)=>{if(id)add('MazeBuff',id,at)};
  const elite=(id,at)=>{if(id!==undefined&&id!==null)add(!has('EliteGroup',id)&&has('InfiniteEliteGroup',id)?'InfiniteEliteGroup':'EliteGroup',id,at)};
  const monster=(id,at)=>{
    const m=add('MonsterConfig',id,at);if(!m)return;
    elite(m.EliteGroup,at);add('MonsterTemplateConfig',m.MonsterTemplateID,at);each(m.SkillList,s=>add('MonsterSkillConfig',s,at));
    /* the summons were not in the files before 3.2: then the current ones */
    const now=NOW.MonsterConfig.get(id);each((m.SummonIDList||[]).length?m.SummonIDList:now&&now.SummonIDList,s=>{if(s!==id)monster(s,at)});
  };
  const stage=(id,at)=>{
    const s=add('StageConfig',id,at);if(!s)return;
    const c=stageData(s);buff(+c._BindingMazeBuff,at);add('HardLevelGroup',s.HardLevelGroup+'|'+s.Level,at);elite(s.EliteGroup,at);
    if(has('StageInvasionConfig',id))add('StageMonsterInvasionParam',add('StageInvasionConfig',id,at).InvasionID,at);
    /* infinite waves (Pure Fiction, Anomaly Arbitration) replace the stage's own list of enemies */
    const g=c._StageInfiniteGroup&&add('StageInfiniteGroup',+c._StageInfiniteGroup,at);
    if(g)each(g.WaveIDList,(w,i)=>{
      const wave=[...at,'wave '+(i+1)],x=add('StageInfiniteWaveConfig',w,wave);
      each(x&&x.MonsterGroupIDList,y=>{const z=add('StageInfiniteMonsterGroup',y,wave);if(z){elite(z.EliteGroup,at);each(z.MonsterList,m=>monster(m,at))}});
    });else each(s.MonsterList,w=>each(Object.values(w),m=>{if(typeof m==='number')monster(m,at)}));
  };
  if(r.mode==='aa'){
    const g=add('ChallengePeakGroupConfig',r.id);if(!g)return {used,missing};
    each([...(g.PreLevelIDList||[]),g.BossLevelID],(id,i)=>{const at=[id===g.BossLevelID?'King':'Knight '+(i+1)],l=add('ChallengePeakConfig',id,at);if(l){each(l.TagList,b=>buff(b,at));each(l.EventIDList,s=>stage(s,at))}});
    const b=add('ChallengePeakBossConfig',g.BossLevelID);if(b){each(b.BuffList,x=>buff(x,['King']));each(b.HardTagList,x=>buff(x,['King: Plight']));each(b.HardEventIDList,s=>stage(s,['King: Plight']))}
    return {used,missing};
  }
  const T=MODE[r.mode].tables,g=add(T+'GroupConfig',r.id);if(!g)return {used,missing};
  const x=has(T+'GroupExtra',r.id)&&add(T+'GroupExtra',r.id);
  if(x){each([...(x.SubMazeBuffList||[]),...(x.BuffList||[])],b=>buff(b));for(const n of [1,2,3])each(x['BuffList'+n],b=>buff(b,['','Node '+n]))}
  const mazes=[...t[T+'MazeConfig'].values()].filter(m=>m.GroupID===r.id).sort((a,b)=>(a.Floor??0)-(b.Floor??0)||a.ID-b.ID);
  mazes.forEach((m,i)=>{
    const floor=String(m.Floor??i+1);add(T+'MazeConfig',m.ID,[floor]);if(has(T+'MazeExtra',m.ID))add(T+'MazeExtra',m.ID,[floor]);buff(m.MazeBuffID,[floor]);
    for(const n of [1,2])each(m['EventIDList'+n],s=>stage(s,[floor,'Node '+n]));
  });
  if(g.TierceID){
    const row=(t[T+'MazeTierce']||[]).find(y=>Object.values(y).includes(g.TierceID)),lists=row?Object.values(row).filter(a=>Array.isArray(a)&&a.length&&a.every(y=>typeof y==='number')):[];
    r.tierce=row;each(lists.find(a=>a.every(y=>has('StageConfig',y)&&!has('MonsterTemplateConfig',y))),s=>stage(s,['','Node 3']));
  }
  return {used,missing};
}

/* ---- what is different ---- */
/* whole numbers (IDs, counts) exactly; others may be written with fewer digits */
const same=(a,b)=>typeof a==='number'&&typeof b==='number'?a===b||!(Number.isInteger(a)&&Number.isInteger(b))&&Math.abs(a-b)<=1e-6*Math.max(1e-3,Math.abs(a),Math.abs(b)):
  Array.isArray(a)&&Array.isArray(b)?a.length===b.length&&a.every((x,i)=>same(x,b[i])):isObj(a)&&isObj(b)?[...new Set([...Object.keys(a),...Object.keys(b)])].every(k=>same(a[k],b[k])):a===b;
const plain=v=>Array.isArray(v)?v.map(plain):isObj(v)?'Value' in v&&Object.keys(v).length===1?plain(v.Value):Object.fromEntries(Object.entries(v).map(([k,x])=>[k,plain(x)])):v;
const empty=v=>v===undefined||Array.isArray(v)&&!v.length;
/* [{name, value}] under scrambled field names: the string is the name */
const named=list=>Object.fromEntries((list||[]).map(x=>{const v=Object.values(x),i=v.findIndex(y=>typeof y==='string');return [v[i],val(v.find((y,j)=>j!==i))]}));
/* OverrideSkillParams: skill -> its parameters for this enemy. Before 4.0 each value was a field of its own: two of unknown meaning,
   then the parameters */
const overrides=list=>(list||[]).map(x=>{const v=Object.values(x),i=v.findIndex(y=>typeof y==='number'&&y>=1e5),rest=v.filter((y,j)=>j!==i),own=rest.find(Array.isArray)||rest.slice(2);return [v[i],own.map(val)]});
/* those that change something: -1 keeps the skill's own value */
function changed(row,t){
  const out={};
  for(const [id,own] of overrides(row.OverrideSkillParams)){
    const base=((t.MonsterSkillConfig.get(id)||{}).ParamList||[]).map(val);
    own.forEach((x,i)=>{if(x!==-1&&i<base.length&&!same(x,base[i]))(out[id]=out[id]||{})[i+1]=x});
  }
  return out;
}
const ratios=(id,t)=>{const e=(t.EliteGroup&&t.EliteGroup.get(id))||(t.InfiniteEliteGroup&&t.InfiniteEliteGroup.get(id));return id===undefined||id===null?null:e?RATIOS.map(k=>val(e[k])??1):'group '+id};
const HANDLED=['_StageInfiniteGroup','_CreateBattleEvent','_BindingMazeBuff'];
/* [is it the same, the value of then in the layout the site reads] */
const SPECIAL={
  EliteGroup:(a,b,t)=>[same(ratios(a.EliteGroup,t),ratios(b.EliteGroup,NOW)),a.EliteGroup],
  StageConfigData:(a,b)=>{const x=stageData(a),y=stageData(b);return [HANDLED.every(k=>x[k]===y[k]),Object.entries(x).map(([Key,Value])=>({Key,Value}))]},
  OverrideSkillParams:(a,b,t)=>[same(changed(a,t),changed(b,NOW)),overrides(a.OverrideSkillParams).map(([SkillID,own])=>{while(own.length&&own[own.length-1]===-1)own.pop();return {SkillID,ParamList:own.map(Value=>({Value}))}})],
  /* values of the same name; new ones come with a new version of the enemy's abilities, and those are the current ones */
  CustomValues:(a,b)=>{const x=named(a.CustomValues),y=named(b.CustomValues),l=Object.keys(y);return [l.every(k=>!(k in x)||same(x[k],y[k])),l.map(Key=>({Key,Value:x[Key]??y[Key]}))]},
  /* came with 3.2, not filled in for every enemy at first; 3.3 emptied it for three that never summon */
  SummonIDList:(a,b)=>[empty(a.SummonIDList)||empty(b.SummonIDList)||same(a.SummonIDList,b.SummonIDList),a.SummonIDList],
};
function different(table,a,b,t){
  const out={};
  for(const f of TABLE[table].fields){
    if(!known(t[table],f)||!known(NOW[table],f))continue;
    /* not used by a stage with infinite waves */
    if(table==='StageConfig'&&f==='MonsterList'&&stageData(a)._StageInfiniteGroup&&stageData(b)._StageInfiniteGroup)continue;
    const special=table==='EliteGroup'||table==='InfiniteEliteGroup'?null:SPECIAL[f],[equal,then]=special?special(a,b,t):[same(plain(a[f]),plain(b[f]))||empty(a[f])&&empty(b[f]),a[f]];
    if(!equal)out[f]=then??null;
  }
  return Object.keys(out).length?out:null;
}
/* "Floor 11, 12 · Node 2", from the [floor, node, wave] of a row */
function placeText(r,at){
  const by=new Map();for(const [floor,...rest] of at.values()){const k=rest.join(' · ');by.set(k,[...(by.get(k)||[]),floor])}
  const span=l=>{const n=l.map(Number),out=[];for(let i=0,j;i<n.length;i=j+1){j=i;while(n[j+1]===n[j]+1)j++;out.push(j-i>1?n[i]+'–'+n[j]:n.slice(i,j+1).join(', '))}return out.join(', ')};
  const groups=new Map();for(const [k,l] of by){const f=r.mode==='aa'?l.join(', '):l[0]===''?'':MODE[r.mode].floor+(l.length>1&&r.mode==='moc'?'s ':' ')+span(l);groups.set(f,[...(groups.get(f)||[]),k].filter(Boolean))}
  return [...groups].map(([f,l])=>[f,l.join(', ')].filter(Boolean).join(' · ')).join('; ');
}
/* a rotation's rows in one upload that are not as they are now: table -> [the key, what was different, where] */
function differences(r,t,notes){
  const {used,missing}=rowsOf(t,r),out={};
  for(const m of missing)notes.add(m+' is not in the files');
  for(const [table,rows] of used)for(const [key,{row,at}] of rows){
    if(!row)continue;
    const now=NOW[table]&&NOW[table].get(key),d=now?different(table,row,now,t):row;if(!d)continue;
    if(!now)notes.add(table+' '+key+' is no longer in the tables: kept whole');
    const k=TABLE[table].key,where=placeText(r,at);
    (out[table]=out[table]||[]).push({...(Array.isArray(k)?Object.fromEntries(k.map(f=>[f,row[f]])):{[k]:key}),...d,...(where?{Where:where}:{})});
  }
  if(r.tierce){const T=MODE[r.mode].tables+'MazeTierce',id=NOW[MODE[r.mode].tables+'GroupConfig'].get(r.id).TierceID,now=(NOW[T]||[]).find(y=>Object.values(y).includes(id));
    if(now&&!same(Object.values(r.tierce).map(plain).map(String).sort(),Object.values(now).map(plain).map(String).sort()))notes.add('the row of its third node was another: not written')}
  return out;
}

/* ---- every rotation in every upload of its run, in the order of the uploads, so that only one state of the tables is in memory ---- */
for(const r of rotations)Object.assign(r,{states:[],notes:new Set()});
for(const u of uploads){
  const running=rotations.filter(r=>r.uploads.includes(u));if(!running.length)continue;
  const same=JSON.stringify(u.tables);let t;
  for(const r of running){
    const last=r.states[r.states.length-1];
    if(!last||last.tables!==same){
      const rows=differences(r,t=t||tablesOf(u),r.notes),is=JSON.stringify(rows);
      if(!last||last.is!==is){r.states.push({is,rows,tables:same,first:u,last:u,versions:[u.version]});continue}
    }
    Object.assign(last,{tables:same,last:u});if(!last.versions.includes(u.version))last.versions.push(u.version);
  }
}

/* ---- the texts of then ---- */
const oldText=new Map();
function textBuffers(u,lang){
  const k=u.id+lang;if(oldText.has(k))return oldText.get(k);
  u.texts??=git('ls-tree',u.id,'TextMap/').toString().split('\n').map(l=>/^\S+ blob (\w+)\tTextMap\/(\w+)\.json$/.exec(l)).filter(Boolean).map(m=>[langOf(m[2]),m[1]]);
  oldText.set(k,u.texts.filter(([l])=>l===lang).map(([,id])=>git('cat-file','-p',id)));return oldText.get(k);
}
/* adds the name and description of a row with other numbers where they were others too: {Text:{EN:…,CHS:…}} */
function addTexts(state){
  const t={};
  for(const table in state.rows)for(const row of TABLE[table].texts?state.rows[table]:[]){
    const now=NOW[table].get(keyOf(table,row));if(!now)continue;
    t[table]??=indexed(table,parseGame(git('cat-file','-p',state.last.tables[table]).toString()));const then=t[table].get(keyOf(table,row));
    for(const f of TABLE[table].texts){
      const h=then[f]&&then[f].Hash,was=h!==undefined?textIn(textBuffers(state.last,MAIN),h):undefined;
      if(was===undefined||was===textIn(currentText.get(MAIN),now[f]&&now[f].Hash))continue;
      const Text={};for(const l of LANGS){const x=textIn(textBuffers(state.last,l),h);if(x!==undefined)Text[l]=x}
      const {Where,...rest}=row;for(const k in row)delete row[k];Object.assign(row,rest,{[f]:{Text}},Where?{Where}:{});
    }
  }
  oldText.clear();
}

/* ---- the files ---- */
/* a list or object that fits stays on one line, lists of numbers always */
function pretty(v,indent=''){
  const one=JSON.stringify(v);if(one===undefined)return 'null';
  if(!v||typeof v!=='object'||one.length+indent.length<=150||Array.isArray(v)&&v.every(x=>typeof x!=='object'))return one;
  const inner=indent+' ',list=Array.isArray(v)?v.map(x=>inner+pretty(x,inner)):Object.entries(v).filter(([,x])=>x!==undefined).map(([k,x])=>inner+JSON.stringify(k)+': '+pretty(x,inner));
  return (Array.isArray(v)?'[':'{')+'\n'+list.join(',\n')+'\n'+indent+(Array.isArray(v)?']':'}');
}
const wanted=new Map(),order=Object.keys(MODE);
for(const r of rotations.sort((a,b)=>order.indexOf(a.mode)-order.indexOf(b.mode)||a.id-b.id)){
  if(r.states.every(s=>s.is==='{}'))continue;
  /* labels: the versions, and v2, v3 for a second and third state within one */
  const count={},name=(s,v)=>v+(s.no[v]>1?' v'+s.no[v]:'');
  for(const s of r.states){s.no={};for(const v of s.versions)s.no[v]=count[v]=(count[v]||0)+1;const l=s.versions.map(v=>name(s,v));s.label=r.past?l[0]+', oldest files':l.length>1?l[0]+' – '+l[l.length-1]:l[0]}
  wanted.set(r.mode+'-'+r.id+'.json',{Rotation:r.mode+'-'+r.id,Mode:MODE[r.mode].name,Group:r.id,Name:textIn(currentText.get(MAIN),r.name&&r.name.Hash),Begin:r.begin,End:r.end,
    /* what came before the oldest upload is not known: the rotation began before it, or was even over */
    NoFilesBefore:r.older?uploads[0].version:undefined,EndedBefore:r.past?uploads[0].version:undefined,
    /* From: its start, or when the files that changed something came. Files: the first and the last upload with these values */
    Versions:r.states.map(s=>{addTexts(s);return {Label:s.label,From:timeText(Math.max(r.from,s.first.from)),Files:[s.first,...(s.last!==s.first?[s.last]:[])].map(u=>u.id+' '+day(u.at)),Tables:s.rows}})});
  console.log((r.mode+' '+r.id).padEnd(9)+r.states.map(s=>'['+s.label+(s.is==='{}'?' = now':'')+']').join(' ')+' [Current]');
  for(const n of r.notes)console.log('          '+n);
}
wanted.set('compared_with.json',{Note:'The tables that the files here were compared with (git’s name for the content of each). Written by endgame_history.mjs; the site says so when its own are others',
  Uploads:uploads[0].version+' ('+day(uploads[0].at)+') to '+uploads[uploads.length-1].version+' ('+day(uploads[uploads.length-1].at)+')',ComparedWith:comparedWith});
fs.mkdirSync(OUT,{recursive:true});
let written=0,removed=0;
for(const [f,x] of wanted){const p=path.join(OUT,f),s=pretty(x)+'\n';if(!fs.existsSync(p)||fs.readFileSync(p,'utf8')!==s){fs.writeFileSync(p,s);written++}}
/* its own files of rotations that have no differences any more */
for(const f of fs.readdirSync(OUT))if(/^(moc|pf|as|aa)-\d+\.json$/.test(f)&&!wanted.has(f)){fs.rmSync(path.join(OUT,f));removed++}
console.log(wanted.size-1+' rotations in '+OUT+' ('+written+' files written, '+removed+' removed), '+process.uptime().toFixed(1)+' s, '+Math.round(process.memoryUsage().rss/1e6)+' MB');
