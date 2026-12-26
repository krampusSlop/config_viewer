/* The endgame rotations and the rows of the game's tables that their pages read (the pages: web/js/ui/stages.js), for endgame_history.mjs and
   update_data.mjs. "Tables" is: table -> key -> row; of a table without a key, the list of its rows. */
import {stem} from '../web/js/core/decode.js';
import {versionOf,newestFirst} from '../web/js/core/classify.js';
import {idField} from '../web/js/core/indexer.js';

/* the field that tells a table's rows apart, and the fields that the site's pages show or calculate with */
export const RATIOS=['HPRatio','AttackRatio','DefenceRatio','SpeedRatio','StanceRatio'];
const GROUP={key:'GroupID',fields:['TierceID']},MAZE={key:'ID',fields:['MazeBuffID','EventIDList1','EventIDList2','DamageType1','DamageType2']},
  GROUP_EXTRA={key:'GroupID',fields:['SubMazeBuffList','BuffList','BuffList1','BuffList2','BuffList3']},MAZE_EXTRA={key:'ID',fields:['TurnLimit','ClearScore','BattleTargetID']},SCHEDULE={key:'ID',fields:[]};
export const TABLE={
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
/* type: the ChallengeGroupType of its groups. That of Memory of Chaos is also that of the permanent stages of Forgotten Hall, Memory (modeOf in
   web/js/core/endgame.js). They have no dates, so there are no past versions of them */
export const MODE={moc:{name:'Memory of Chaos',tables:'Challenge',type:'Memory',floor:'Floor'},pf:{name:'Pure Fiction',tables:'ChallengeStory',type:'Story',floor:'Difficulty'},
  as:{name:'Apocalyptic Shadow',tables:'ChallengeBoss',type:'Boss',floor:'Difficulty'},aa:{name:'Anomaly Arbitration',tables:'ChallengePeak'}};

/* rows by their key, the first one of each */
export const keyOf=(table,row)=>{const k=TABLE[table].key;return Array.isArray(k)?k.map(f=>row[f]).join('|'):row[k]};
export function indexed(table,rows){
  if(TABLE[table].key===null)return rows;
  const m=new Map();for(const r of rows){const k=keyOf(table,r);if(!m.has(k))m.set(k,r)}
  return m;
}

/* the files of the current version first, then those in the folders of older ones (4.8/…), the newest first */
export const currentFirst=(a,b)=>{const x=versionOf(a),y=versionOf(b);return !!x-!!y||(x&&y?newestFirst(x,y):0)};
/* the tables of a data folder, from the [path, rows] of its files. As on the site (addKept in web/js/core/indexer.js), rows that only an older
   version has join those of the current one */
export function tablesIn(files){
  const lists={},out={};
  for(const [f,rows] of files.filter(([f,d])=>Object.hasOwn(TABLE,stem(f))&&Array.isArray(d)).sort(([a],[b])=>currentFirst(a,b))){
    const t=stem(f),list=lists[t],id=list&&idField(rows),have=list&&new Set(list.map(r=>r[id]));
    lists[t]=list?[...list,...rows.filter(r=>!have.has(r[id]))]:rows;
  }
  for(const t in lists)out[t]=indexed(t,lists[t]);
  return out;
}
/* every rotation there: {mode, id, row} */
export const rotationsIn=t=>Object.entries(MODE).flatMap(([mode,{tables,type}])=>[...(t[tables+'GroupConfig']||new Map()).values()].filter(g=>!type||g.ChallengeGroupType===type).map(row=>({mode,id:row.GroupID??row.ID,row})));
/* where a rotation's dates are: [table, row]. Anomaly Arbitration has none */
export function scheduleOf(t,g){
  for(const [table,id] of [...['Maze','Story','Boss'].map(x=>['ScheduleDataChallenge'+x,g.ScheduleDataID]),['ScheduleDataGlobal',g.GlobalScheduleID]]){const row=t[table]&&t[table].get(id);if(row)return [table,row]}
  return null;
}

/* What reads stages and rotations. now: the current tables; events: the IDs of all Battle Events. rowsOf(tables, {mode, id}): {used: table -> key ->
   {row, at: the places in the rotation}, missing: the rows that the tables lack}; it also sets the rotation's tierce, the row of its third node */
export function reader(now,events){
  /* StageConfigData: {key, value} pairs under scrambled field names; the key starts with "_". As the site reads it (stageData in
     ui/stages.js): a Battle Event that does not exist, with the ID of a wave group, in a stage without waves: those are its waves */
  const isWaves=v=>events.size&&!events.has(+v)&&now.StageInfiniteGroup&&now.StageInfiniteGroup.has(+v);
  function stageData(s){
    const o={},pairs=(s.StageConfigData||[]).map(x=>{const v=Object.values(x),k=v.find(y=>typeof y==='string'&&y.startsWith('_'));return [k,v.find(y=>y!==k)]}).filter(([k])=>k);
    const moved=pairs.some(([k])=>k==='_StageInfiniteGroup')?null:pairs.find(([k,v])=>k==='_CreateBattleEvent'&&isWaves(v));
    for(const p of pairs)o[p===moved?'_StageInfiniteGroup':p[0]]=p[1];
    return o;
  }
  /* the rows that a rotation's pages read, each with where: [floor, node, wave] */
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
      const today=now.MonsterConfig.get(id);each((m.SummonIDList||[]).length?m.SummonIDList:today&&today.SummonIDList,s=>{if(s!==id)monster(s,at)});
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
    const mazes=[...(t[T+'MazeConfig']||new Map()).values()].filter(m=>m.GroupID===r.id).sort((a,b)=>(a.Floor??0)-(b.Floor??0)||a.ID-b.ID);if(!mazes.length)missing.push(T+'MazeConfig of group '+r.id);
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
  return {stageData,rowsOf};
}
