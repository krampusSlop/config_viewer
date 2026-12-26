/* Past endgame rotations as they were (user, 2026-12-22: "for each one that there is a difference, there should be a toggle between
   the versions during which it ran and the current version"). An update can give enemies, buffs and waves of an older rotation other
   numbers, as the game has one row for each. The data folder's Endgame/<rotation>.json, made by tools/endgame_history.mjs from the history of
   the game's files, says what was different in each version a rotation ran in; without these files there is nothing to choose:
   {Rotation:"pf-2027", Versions:[{Label:"4.6 v2", From:"2026-10-19 15:55", Tables:{StageInfiniteWaveConfig:[{InfiniteWaveID, MaxMonsterCount, Where}]}}, …]}
   A table's rows have their key, the fields that were different (null: there was none) and where the rotation has them.
   A rotation that ended before the oldest files there are has those as its only version: Label "2.6, oldest files", EndedBefore "2.6".
   S.old: the version that the page being built shows. rows() and byKey() then give copies of those rows with the values of then, and
   enemies are looked up through it. null: the current values, and on every other page */
import {S} from './state.js';
import {isObj} from './decode.js';
import {rows, currentRows} from './text.js';
import {STAGE_TABLES} from './classify.js';

const KIND={...STAGE_TABLES,EliteGroup:'eliteGroup',HardLevelGroup:'hardLevel',MonsterConfig:'monster',MonsterTemplateConfig:'monsterTemplate',MonsterSkillConfig:'monsterSkill'};
/* the fields that tell the rows of a kind apart, as endgame_history.mjs has them for its tables */
const KEY={stage:['StageID'],infGroup:['WaveGroupID'],infWave:['InfiniteWaveID'],infMonsters:['InfiniteMonsterGroupID'],eliteGroup:['EliteGroup'],infElite:['EliteGroup'],hardLevel:['HardLevelGroup','Level'],
  monster:['MonsterID'],monsterTemplate:['MonsterTemplateID'],monsterSkill:['SkillID'],stageBuff:['ID'],chGroup:['GroupID'],chGroupExtra:['GroupID'],chMaze:['ID'],chMazeExtra:['ID'],
  peakGroup:['ID'],peakLevel:['ID'],peakBoss:['ID'],invasion:['StageID'],invasionParam:['InvasionID']};
const keyOf=(kind,r)=>KEY[kind].map(f=>r[f]).join('|');

/* the choice of the current values, in an address too */
const CURRENT='current';
/* a version's name in an address: 4.6v2; for "3.4 – 3.5" the first, 3.4; for "2.6, oldest files" 2.6 */
const versionId=v=>v.Label.split(/ – |, /)[0].replace(/\s/g,'');
/* a rotation ("pf", 2027) with its versions, or null if nothing was different */
const rotationOf=(section,group)=>rows('oldRotation').find(r=>r.Rotation===section+'-'+group)||null;
/* the version shown: the wanted one, else the last it ran in, but while it runs (running(): asked only then) the current values: null */
function pickVersion(r,wanted,running){
  const l=r.Versions;
  return wanted===CURRENT?null:l.find(v=>versionId(v)===wanted)||(running()?null:l[l.length-1]);
}

/* what the overlay says of one row: [field, value of then]; a text that the language does not have from then stays the current one */
const changes=(kind,p)=>Object.entries(p).filter(([f,v])=>f!=='Where'&&!KEY[kind].includes(f)&&!(isObj(v)&&'Hash' in v&&!Object.hasOwn(S.textmap||{},v.Hash)));
/* the rows of a version by kind and key: [kind, row] for each */
const rowsOfVersion=v=>Object.entries(v.Tables).filter(([t])=>KIND[t]&&KEY[KIND[t]]).flatMap(([t,l])=>l.map(p=>[KIND[t],p,t]));
/* a version as S.old; the last one is kept, as a page is built more than once */
let made={};
function oldValues(rotation,version){
  if(made.version===version)return made;
  const patches=new Map(),copies=new Map(),lists=new Map();
  for(const [kind,p] of rowsOfVersion(version)){if(!patches.has(kind))patches.set(kind,new Map());patches.get(kind).set(keyOf(kind,p),p)}
  const row=(kind,r)=>{
    const p=r&&patches.has(kind)&&patches.get(kind).get(keyOf(kind,r));if(!p)return r;
    if(!copies.has(r)){const x={...r};for(const [f,v] of changes(kind,p))if(v===null)delete x[f];else x[f]=v;copies.set(r,x)}
    return copies.get(r);
  };
  /* rows that the tables do not have any more are in the file as a whole */
  const gone=(kind,has)=>[...patches.get(kind)].filter(([k])=>!has(k)).map(([,p])=>p);
  made={rotation,version,id:versionId(version),row,has:kind=>patches.has(kind),
    rows(kind,list){
      if(!patches.has(kind)||!Array.isArray(list))return list;
      if(!lists.has(kind)){const keys=new Set(list.map(r=>keyOf(kind,r)));lists.set(kind,[...list.map(r=>row(kind,r)),...gone(kind,k=>keys.has(k))])}
      return lists.get(kind);
    },
    /* for a map from the key (byKey) */
    map:(kind,m)=>({has:k=>m.has(k)||patches.get(kind).has(String(k)),get:k=>m.has(k)?row(kind,m.get(k)):patches.get(kind).get(String(k))}),
    /* an enemy's entry with its row and template of then (the entry itself where both are the same) */
    view(en){const r=row('monster',en.row),t=row('monsterTemplate',en.template);return r===en.row&&t===en.template?en:Object.assign({},en,{row:r,template:t})}};
  return made;
}
/* the current row that a version's row stands for */
const currentRow=(kind,p)=>kind==='stage'?currentStage(p.StageID):currentRows(kind).find(r=>KEY[kind].every(f=>r[f]===p[f]));
/* StageConfig comes in pieces, by ID (remote.js) */
const currentStage=id=>S.remote?S.idx.get('stage|StageID').get(id):currentRows('stage').find(r=>r.StageID===id);

/* for the build: the texts of then as {Hash: key} like all others. Returns language -> key -> text */
function takeOldTexts(list){
  const out={};
  for(const r of list)for(const v of r.Versions)for(const [t,rs] of Object.entries(v.Tables))rs.forEach((p,i)=>{for(const [f,x] of Object.entries(p))if(isObj(x)&&isObj(x.Text)){
    const Hash=[r.Rotation,versionId(v),t,i,f].join('/');for(const [l,s] of Object.entries(x.Text))(out[l.toLowerCase()]=out[l.toLowerCase()]||{})[Hash]=s;
    p[f]={Hash};
  }});
  return out;
}
/* The modes, each with a section of the Stages; type: the ChallengeGroupType of its groups; of: the place in the game that it belongs to. Forgotten Hall has two
   sections, as in the game (user, 2026-12-26): Memory of Chaos, which changes ("Forgotten Hall stages that will periodically refresh", the game's help), and
   Memory, whose stages are permanent */
const ENDGAME=[{key:'moc',name:'Memory of Chaos',type:'Memory',of:'Forgotten Hall'},{key:'memory',name:'Memory',type:'Memory',of:'Forgotten Hall',permanent:true},{key:'pf',name:'Pure Fiction',type:'Story'},{key:'as',name:'Apocalyptic Shadow',type:'Boss'},{key:'aa',name:'Anomaly Arbitration'}];
/* The mode of a group of stages, a row of a Challenge…GroupConfig. Both sections of Forgotten Hall have the type Memory; the permanent stages are those without
   the number of a schedule */
const modeOf=g=>{const l=ENDGAME.filter(m=>m.type&&m.type===g.ChallengeGroupType);return l.length>1?l.find(m=>!!m.permanent===!(g.ScheduleDataID||g.GlobalScheduleID)):l[0]};

export {ENDGAME, modeOf, CURRENT, versionId, rotationOf, pickVersion, oldValues, rowsOfVersion, changes, currentRow, takeOldTexts};
