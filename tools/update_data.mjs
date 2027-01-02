/* Brings the data folder to the newest version of the game's files, and keeps what they no longer have (user, 2026-12-23).
     node tools/update_data.mjs            says what an update brings and takes away; nothing is changed
     node tools/update_data.mjs --apply    does it
     … --full                              lists everything instead of the first few of each kind
     … [data folder] [history folder]      instead of dataDir and historyDir of settings.ini
   The new files are those of the clone in historyDir (history.mjs) as it is, so pull it first. It is only read, and nothing is downloaded.

   Which files. Those that the data folder has: each is found by its name and content in the upload that the folder fits best. A file whose
   content is in no upload (hashes.json, or one that was edited) stays as it is. Others join them if the data folder has all the rest of their
   folder; if a field of a table names them, and the folder has the files that this field named before; if the site knows a table by its name, or
   by its layout when the folder has none of that kind yet; if it is a table of battle events; if a table is one more of a family of which most are there (ItemConfig…); if they define
   an ability, modifier or template that the new files use, or the scores by which an enemy's skill picks its target; if they are dialogues that the
   pages of Simulated and Divergent Universe look for, or files that these name; if they are the configs of characters; if they are scripts of stages that create a battle event; and if they are a part of a language that is there. New tables that
   are like others, but none of these, are only listed.
   What disappears. The site's own code (web/js/core) reads the folder before and after. An entry that is gone afterwards is saved in the folder
   of its last version, "4.7", from where the site shows it (web/js/core/classify.js): the rows of its tables that are gone, with their texts. So
   are the sources of items (ItemComefrom), which come and go one by one, what a setting of ConstValueCommon was before it got another value, and the whole tables of Affixes and Seasonal Advantages when an Affix is
   gone or a season is over, as a season uses the IDs of the one before again; and those of Divergent Universe whose columns have scrambled names,
   which can be read by their order alone. Files that the game no longer has move there too, and the sentences and choices that a dialogue still
   says. So do the rows that the pages of an endgame rotation read (rotations.mjs: stages, waves, buffs, dates), also while the rotation itself is still there, as a
   mode that the game replaces can lose them in part. If versions were left out, each is gone through in turn, so that nothing is lost that was
   only in one of them.
   Then endgame_history.mjs does its part. All of this happens in a copy beside the data folder; only what is different is moved over, at the
   end and in one go, so a stop on the way changes nothing, and a running site rebuilds once.
   What it also says: tables that may be of a new endgame mode or of a new season of Divergent Universe, entries that have less than before, new ones that lack something, fields and words
   that are new or gone where the site's code uses them, what enemies do on their turns that their pages do not know (web/js/core/aiscan.js), and
   whether the newest upload looks half finished (the first one of 4.8 had only a part of the new tables). */
import fs from 'node:fs';
import path from 'node:path';
import {execFile,execFileSync} from 'node:child_process';
import {promisify} from 'node:util';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {fileURLToPath} from 'node:url';
import {ROOT,config,walk} from './config.mjs';
import {stop,folders,openHistory,contentName,timeText,langOf} from './history.mjs';
import {parseGame,stem,isObj,xxh64} from '../web/js/core/decode.js';
import {STAGE_TABLES,SCORING_TABLES,CW_TABLES,ITEM_TABLES,LORE_TABLES,OVERWORLD_TABLES,UNIVERSE_TABLES,PARAM_TABLES,OLD_TABLES,versionOf,classify} from '../web/js/core/classify.js';
import {COLUMNS} from '../web/js/core/universe.js';
import {MODE,tablesIn,rotationsIn,scheduleOf,reader} from './rotations.mjs';
import {modeOf} from '../web/js/core/endgame.js';
import {plain,sameValue} from '../web/js/core/constants.js';
import {CREATES} from '../web/js/core/scans.js';
import {isNewMaker} from '../web/js/core/creators.js';

const SELF=fileURLToPath(import.meta.url),JSON_FILE=n=>/\.json$/i.test(n),LAYOUT=n=>/\.layout\.json$/i.test(n),LANG=config.language.toUpperCase();
const add=(m,k,...v)=>{if(!m.has(k))m.set(k,[]);m.get(k).push(...v)};

/* ---- what the site makes of a folder: in a thread of its own, as its model is one per thread ----
   entries: {key, group, id, label, rows: [[file, ID]], parts: what the entry has, reads: [[table, ID]] of the rows that the pages of an endgame
   rotation read}; tables: file -> {kind, id: the field, rows: ID -> how many,
   fields, words: those of fields with few different ones}; hashes: those in configs and abilities -> "list" if hashes.json has it, "files" if it is
   one of their own strings, "" without a name; unknown: what the pages of enemies' turns do not know -> the enemies that have it, only with turns,
   as it takes some seconds; unread: kinds in the rules of autoplay that its pages have no words for -> the rules; start: the tasks a fight begins with;
   scripts: those that stages run and that are not here; makers: kinds of tasks that create battle events, and that the site does not know -> where they are;
   counted: events, conditions and values in how points are counted -> the rules, unplaced: scoring groups of which nothing says what they are for;
   configs: those of characters that are not here; farmTypes: the kinds of farming stages that the site does not know (core/farm.js); of Simulated and Divergent Universe (core/universe.js) absent:
   {files, rows: [table, field, value]} that its pages look for in vain, noted: what the site's code can't place, tasks: those of dialogues that it
   does not know -> the entries */
/* the mode of a rotation, by its table; one of a type that the site does not know, in a table it knows, is of another mode. Of Forgotten Hall's two sections the
   table has both (modeOf): Memory of Chaos and Memory */
const modeName=r=>{const m=Object.values(MODE).find(m=>m.tables+'GroupConfig'===stem(r.__file));return m&&(!m.type||m.type===r.ChallengeGroupType)?(modeOf(r)||m).name:r.ChallengeGroupType||stem(r.__file)};
async function readFolder({dir,turns}){
  const core=f=>import('../web/js/core/'+f+'.js');
  const state=await core('state'),{addParsed,rebuild,idField}=await core('indexer'),{rows,keyText}=await core('text'),{gameName}=await core('entities'),{skillRows,relicRows}=await core('queries'),items=await core('items');
  state.reset();const {S}=state,failed=[];
  for(const f of walk(dir,n=>JSON_FILE(n)&&!LAYOUT(n))){
    const l=langOf(stem(f));if(l&&l!==LANG||f.startsWith('Endgame/'))continue;
    try{addParsed(f,parseGame(fs.readFileSync(path.join(dir,f),'utf8')))}catch(e){failed.push(f+' ('+e.message+')')}
  }
  rebuild();
  const tables={},entries=[];
  for(const [f,{kind,d}] of S.files)if(Array.isArray(d)&&d.length&&d.every(isObj)){
    const id=idField(d),count=new Map(),fields=new Set(),words=new Map();
    for(const r of d){
      count.set(r[id],(count.get(r[id])||0)+1);
      for(const k in r){
        fields.add(k);if(words.get(k)===null)continue;
        for(const w of [r[k]].flat())if(typeof w==='string'&&w){if(!words.has(k))words.set(k,new Set());if(words.get(k).add(w).size>60){words.set(k,null);break}}
      }
    }
    tables[f]={kind,id,rows:count,fields:[...fields],words:new Map([...words].filter(([,s])=>s))};
  }
  const place=r=>r&&tables[r.__file]?[[r.__file,r[tables[r.__file].id]]]:[],entry=(group,id,label,own,parts)=>entries.push({key:group+':'+id,group,id,label:label||'',rows:own.flatMap(place),parts});
  const filled=(o,not=[])=>Object.keys(o||{}).filter(k=>!not.includes(k)&&![undefined,null,'',false].includes(o[k])&&!(Array.isArray(o[k])&&!o[k].length));
  const all=(kind,key,f=x=>x)=>new Set(rows(kind).map(r=>f(r[key]))),stats={Characters:all('avatarPromo','AvatarID'),'Light Cones':all('equipPromo','EquipmentID')},ranks=all('avatarRank','RankID',x=>Math.floor(x/100));
  /* what characters, memosprites and battle events go by on autoplay, also those of Currency Wars (core/autoplay.js) */
  const {autoPiece,autoViews,pointsIn,priority,rulesIn,startTasks,typeWritten}=await core('autoplay'),{unknownIn,unknownInAbility}=await import('../web/js/ui/scoring.js'),pointsOf=e=>autoViews(e).map(v=>autoPiece(v)).filter(Boolean);
  /* who creates the battle events (core/creators.js) */
  const {creatorsIndex,startingRows,missingScripts,newMakers}=await core('creators'),{eventCreators}=await core('scans'),making=creatorsIndex(startingRows()),isMade=id=>{const x=eventCreators(id);return !!(making[id]||x.monsters.length||x.defs.length)};
  const aiFiles=e=>[(e.template||{}).AIPath,...e.variants.map(v=>v.OverrideAIPath)].filter(Boolean);
  for(const e of S.ents){
    /* of an ability file: its path, which is another in the folder of an older version */
    const {group}=e,id=typeof e.id==='string'?e.id.replace(/^\d+\.\d+\//,''):e.id,parts=e.cw?[...filled(e.cw,['kind','tab','tabIn','order','seasons','rowOf']),...(e.cw.seasons||[]).map(s=>'Season '+s)]:[],part=(name,there)=>{if(there)parts.push(name)};
    part('abilities',!e.cw&&group!=='Ability files'&&e.score);part('config',e.config&&S.configs.has(e.config));part('overworld config',e.overworld&&S.configs.has(e.overworld));part('stats',stats[group]&&stats[group].has(id));part('Eidolons',group==='Characters'&&ranks.has(id));
    part('skills',/^(Characters|Servants|Light Cones|Battle Events|Monsters)$/.test(group)&&skillRows(e).length);
    part('effects',group==='Relics'&&relicRows(e).some(x=>keyText(x.SkillDesc)!==undefined||x.AbilityName));
    part('creator',group==='Battle Events'&&isMade(id));
    part('AI file',group==='Monsters'?aiFiles(e).length&&aiFiles(e).every(p=>S.ai.has(stem(p))):pointsOf(e).some(p=>!p.lost));
    entry(group,id,e.label,[e.row,e.cfgRow,e.dataRow,e.template,e.overworldRow],parts);
    if(group==='Monsters')for(const v of e.variants)entry('Enemy variants',v.MonsterID,gameName(v.MonsterName),[v],[]);
  }
  const more=items.itemMore();for(const {row} of items.itemRows())entry('Items',row.ID,gameName(row.ItemName),[row],filled(more(row)));
  /* the settings of the whole game (core/constants.js) */
  for(const r of rows('constValue'))entry('Constants',r.ConstValueName,r.ConstValueName,[r],[]);
  /* the groups and rules of points (core/battlescore.js); unplaced: the groups of which nothing says what fights they are for; counted: what they ask for -> the rules */
  const {scoring,kindsIn,unplaced}=await core('battlescore'),counts=scoring(),counted=counts?kindsIn(counts):new Map(),loose=[];
  if(counts){
    const row=new Map(rows('scoringGroup').map(r=>[r.ScoringGroupID,r]));
    for(const g of counts.groups){if(!g.none)entry('Scoring groups',g.id,gameName(g.name),[row.get(g.id)],filled({rules:g.rules,stages:Object.keys(g.stages),event:g.events}));if(unplaced(counts,g))loose.push(String(g.id))}
    for(const r of rows('scoringRule'))entry('Scoring rules',r.ScoringID,r.AbilityName,[r],filled({points:(counts.rules[r.ScoringID]||{}).parts,achievement:(counts.rules[r.ScoringID]||{}).achievements}));
  }
  /* endgame rotations: also the rows that their pages read and that no other entry has, as enemies have theirs: stages, waves, buffs, dates, … */
  const T=tablesIn([...S.files].map(([f,{d}])=>[f,d])),{rowsOf}=reader(T,new Set(rows('beConfig').map(r=>r.BattleEventID))),idOf=new Map(Object.entries(tables).map(([f,t])=>[stem(f),t.id])),reads=new Map();
  for(const r of rotationsIn(T)){
    const list=[...rowsOf(T,r).used].flatMap(([t,m])=>[...m.values()].map(x=>[t,x.row])),dates=scheduleOf(T,r.row);
    if(dates)list.push(dates);if(r.tierce)list.push([MODE[r.mode].tables+'MazeTierce',r.tierce]);
    reads.set((modeOf(r.row)||MODE[r.mode]).name+' '+r.id,list.filter(([t,x])=>x&&!t.startsWith('Monster')).map(([t,x])=>[t,x[idOf.get(t)]]));
  }
  for(const r of [...rows('chGroup'),...rows('peakGroup')]){const id=modeName(r)+' '+(r.GroupID??r.ID);entry('Endgame rotations',id,gameName(r.GroupName||r.Title),[r],[]);entries.at(-1).reads=reads.get(id)||[]}
  /* the stages of the Survival Index (core/farm.js): a group for each kind */
  const {FARM,farmRows,farmData,unknownTypes}=await core('farm');
  for(const kind of FARM){const own=farmRows(kind),d=farmData(kind.key);
    for(const s of d?d.stages:[]){const l=s.levels.filter(x=>!x.shut),every=f=>l.length>0&&l.every(f);
      entry(kind.name,s.id,gameName(s.name),own.get(s.id).slice(0,1),filled({place:s.place,fights:every(x=>x.lv),rewards:every(({gives:g})=>[...g.sets,...g.mats,...g.also].length),amounts:every(x=>!x.gives.unread),buff:every(x=>x.buff)}))}}
  /* Simulated and Divergent Universe: its modes, and its entries, each with its mode, as several have one of the same name */
  const {universeData,nameOf:nameIn,seasonName,KIND}=await core('universe'),uni=universeData((await core('cwmore')).stageAbilities),tasks=new Map();
  if(uni){
    const called=new Map(uni.modes.map(m=>[m.key,seasonName(m)||m.key]));
    for(const m of uni.modes)entry('Modes of the Universe',m.key,called.get(m.key),m.rows,filled({name:gameName(m.name)}));
    for(const {kind,id,name,modes,icon,detail:d} of uni.entries){
      const said=nameIn(name),of=modes.map(m=>called.get(m)).join(', '),label=said&&said+(of?' ('+of+')':'');
      entry('Universe '+KIND[kind].title,id,label,d.rows.map(x=>x[1]),filled({name:said,mode:modes,icon,effect:(d.texts||[]).some(t=>t.levels.some(l=>keyText(l.text)!==undefined)),story:d.lore,dialogue:d.parts,steps:d.nodes,abilities:d.abilities,index:(d.facts||[]).some(f=>/index$/.test(f[0])&&f[1]!=='No')}));
      /* a page can show several occurrences of one name, and another one more of them next time: covers are those that have no page of their own for that */
      entries.at(-1).covers=(d.parts||[]).filter(p=>p.npc!==undefined).flatMap(p=>[p.npc,p.npc+'-'+p.progress]).map(x=>entries.at(-1).group+':'+x);
      for(const p of d.parts||[])for(const t of p.story.unknown||[])add(tasks,t,label+' '+id);
    }
  }

  /* the hashes, found as the build finds them */
  const listed=new Set([...S.files.values()].filter(x=>x.kind==='hashes').flatMap(x=>Object.keys(x.d).map(Number))),hashes=new Map();
  const note=n=>{if(typeof n==='number')hashes.set(n,listed.has(n)?'list':S.names.has(n)?'files':'')},look=o=>{
    if(Array.isArray(o))o.forEach(look);else if(isObj(o))for(const k in o){if(k==='DynamicHashes')(o[k]||[]).forEach(note);else if(k==='Hash')note(o[k]);else look(o[k])}
  };
  for(const {kind,d} of S.files.values())if(/^(ability|config|pool)$/.test(kind))look(d);
  /* names of abilities, modifiers and templates that are used here, but defined nowhere; and of the scores that enemies' skills go by, where the
     folder has their AI files */
  const lacking=new Set(),uses=n=>{if(typeof n==='string'&&n&&!S.defs.has(n)&&!S.instances.has(n))lacking.add(n)},find=o=>{
    if(Array.isArray(o))o.forEach(find);
    else if(isObj(o))for(const k in o){const v=o[k];if(/^(AbilityName|AbilityList|EntryAbility|ModifierName|ReferenceModifierName)$/.test(k)||k==='Name'&&/IncludeGlobal\w*Template$/.test(o.$type||''))[isObj(v)?v.Value:v].flat().forEach(uses);find(v)}
  };
  for(const {kind,d} of S.files.values())if(/^(ability|pool)$/.test(kind))find(d);
  const unknown=new Map(),{aiPiece,newInPiece}=await core('aiscan');
  for(const e of S.ents)if(e.group==='Monsters'&&aiFiles(e).some(p=>S.ai.has(stem(p)))){
    for(const s of ((S.configs.get(e.config)||{}).d||{}).SkillList||[])for(const g of (s.ComplexSkillAI||{}).Groups||[])if(g.GroupName&&!S.aiScores.has(g.GroupName))lacking.add(g.GroupName);
    if(turns)for(const x of newInPiece(aiPiece(e)))add(unknown,x,e.label+' '+e.id);
  }
  /* the same for the points of autoplay: rules that are nowhere; kinds in rules without words on the pages (ui/scoring.js); and the tasks a fight begins with */
  const unread=new Map();
  for(const e of S.ents)for(const p of pointsOf(e))for(const [k,q] of Object.entries(pointsIn(p))){for(const n of rulesIn(q))if(!p.own[n]&&!p.rules[n])lacking.add(n);for(const y of [...unknownInAbility(q),...['AIUltraSkillPriority','AISkillPrecheckPriority'].flatMap(f=>{const w=q[f]??(q.ComplexSkillAIPreCheck||{})[f];return w&&priority(f)[w]===undefined?[f+': '+w]:[]})])add(unread,y,stem(p.path)+' '+k)}
  for(const [n,rule] of S.aiScores)for(const x of unknownIn(rule,priority('AIUpperGroupPriority')))add(unread,x,n);
  if(typeWritten())add(unread,'InBattleBindingType: StageAbility is written out now, so a buff without a type may join a fight in another step','web/js/core/autoplay.js');
  return {entries,tables,hashes,failed,lacking,unknown,unread,counted,unplaced:loose,start:startTasks(),scripts:missingScripts(),makers:newMakers(),farmTypes:unknownTypes(),configs:S.ents.filter(e=>e.group==='Characters'&&e.config&&!S.configs.has(e.config)).map(e=>e.row.JsonPath),absent:uni?uni.absent:{files:[],rows:[]},noted:uni?uni.warnings:[],tasks};
}
if(!isMainThread){parentPort.postMessage(await readFolder(workerData));process.exit()}
/* files that the site's code cannot read would break the site too, so then nothing is changed */
const reading=(dir,what,turns)=>new Promise(done=>{const w=new Worker(SELF,{workerData:{dir,turns}});w.once('message',done);
  w.once('error',e=>stop('\nThe site’s code fails with the files of '+what+', so nothing was changed. The code needs a fix first:\n'+String(e.stack).split('\n').slice(0,4).join('\n')))});

/* ---- the two folders ---- */
const flags=process.argv.slice(2).filter(a=>a.startsWith('-')),given=process.argv.slice(2).filter(a=>!a.startsWith('-')),APPLY=flags.includes('--apply'),FULL=flags.includes('--full');
if(flags.some(a=>a!=='--apply'&&a!=='--full'))stop('node tools/update_data.mjs [--apply] [--full] [data folder] [history folder]\nWithout --apply it only says what would change. Without the folders: dataDir and historyDir in settings.ini.');
const [DATA,REPO]=folders(given),{git,uploads}=openHistory(REPO),NEXT=fs.realpathSync(DATA)+'.update',MARK=path.join(NEXT,'.made-by-update_data');
const say=(...l)=>console.log(...l),progress=m=>console.error('… '+m+' ('+process.uptime().toFixed(0)+' s)'),num=n=>n.toLocaleString('en-US'),base=p=>p.split('/').pop(),dirOf=p=>p.slice(0,Math.max(0,p.lastIndexOf('/')));
/* the first few of a list, or all */
const some=(l,n=12)=>FULL||l.length<=n?l.join(', '):l.slice(0,n).join(', ')+' and '+num(l.length-n)+' more';
const called=u=>'version '+u.version+' (upload '+u.id.slice(0,10)+', '+timeText(u.at).slice(0,10)+')';
/* an upload's files: path -> git's name for the content */
const trees=new Map(),filesOf=(u,dir='')=>{const k=u.id+dir;if(!trees.has(k))trees.set(k,new Map(git('ls-tree','-r','-z',u.id,...(dir?[dir]:[])).toString().split('\0').filter(Boolean).map(l=>{const i=l.indexOf('\t');return [l.slice(i+1),l.slice(0,i).split(' ')[2]]})));return trees.get(k)};
/* contents by git's names for them: f(name, bytes); a part at a time, as a TextMap has 35 MB */
const ask=(a,names)=>execFileSync('git',['cat-file',a],{cwd:REPO,env:{...process.env,GIT_NO_LAZY_FETCH:'1'},input:names.join('\n')+'\n',maxBuffer:2**31-1});
function contents(names,f){
  const list=[...new Set(names)];if(!list.length)return;
  const sizes=ask('--batch-check',list).toString().trim().split('\n').map(l=>{const [n,type,size]=l.split(' ');if(type!=='blob')stop('This clone lacks the content of files (it was made without them): '+REPO);return [n,Number(size)]});
  for(let i=0;i<sizes.length;){
    const part=[];let total=0,at=0;while(i<sizes.length&&(!part.length||total+sizes[i][1]<256e6)){part.push(sizes[i]);total+=sizes[i++][1]}
    const out=ask('--batch',part.map(x=>x[0]));for(const [n,size] of part){at=out.indexOf(10,at)+1;f(n,out.subarray(at,at+size));at+=size+1}
  }
}
/* a table with its long numbers as they are, which JavaScript would round: read as a text with a mark, and written back */
const parseRows=b=>JSON.parse(b.toString('utf8').replace(/^\uFEFF/,'').replace(/("\w+"\s*:\s*)(-?\d{16,})(?=\s*[,}\]])/g,'$1"\\u0001$2"')),written=v=>JSON.stringify(v,null,2).replace(/"\\u0001(-?\d+)"/g,'$1')+'\n';

/* ---- the upload that the data folder fits best, and which file of the game each of its files is ---- */
progress('reading '+DATA);
const own=new Map(walk(DATA,JSON_FILE).filter(f=>!versionOf(f)&&!f.startsWith('Endgame/')).map(f=>[f,contentName(fs.readFileSync(path.join(DATA,f)))])),TABLES='ExcelOutput/';
let from,most=1;
for(const u of uploads){const t=filesOf(u,TABLES);let n=0;for(const [f,c] of own)if(t.get(TABLES+base(f))===c)n++;if(n>=most){most=n;from=u}}
if(!from)stop('None of the tables in '+DATA+' is as it was in an upload in '+REPO+'.');
/* of several files with its name the one with its content, then the one with the most folders in common at the end of its path */
const shared=(a,b)=>{const x=a.split('/').reverse(),y=b.split('/').reverse();let n=0;while(n<x.length&&x[n]===y[n])n++;return n};
const at=new Map(),yours=[],mixed=[],mine=new Map(filesOf(from));
{const tree=filesOf(from),named=new Map();for(const p of tree.keys())if(JSON_FILE(p))add(named,base(p),p);
  const unknown=new Set(ask('--batch-check',[...own.values()]).toString().split('\n').filter(l=>/ missing$/.test(l)).map(l=>l.split(' ')[0]));
  for(const [f,c] of own){
    const l=named.get(base(f))||[],same=l.filter(p=>tree.get(p)===c);
    if(!l.length||unknown.has(c)){yours.push(f+(l.length?' (its content is in no upload)':' (not a file of the game)'));continue}
    const p=(same.length?same:l).sort((a,b)=>shared(b,f)-shared(a,f))[0];add(at,p,f);if(!same.length){mixed.push(f);mine.set(p,c)}
  }}
/* the uploads to go through: the last one of each version since, and the newest */
const steps=[...new Map(uploads.slice(uploads.indexOf(from)+1).map(u=>[u.version,u])).values()];
if(steps.length)steps.push({...steps.pop(),id:git('rev-parse','HEAD').toString().trim()});else if(mixed.length)steps.push(from);
say('Data folder: '+DATA+'\n  '+num([...at.values()].flat().length)+' files of the game, as in '+called(from)+(mixed.length?', but for '+num(mixed.length)+' of another upload: '+some(mixed):''));
if(yours.length)say('  left as they are: '+some(yours));
const rotations=async dir=>(await promisify(execFile)(process.execPath,[path.join(ROOT,'tools/endgame_history.mjs'),dir,REPO],{maxBuffer:2**28})).stdout.trim().split('\n').pop().replace(dir,DATA);
if(!steps.length){say('It has the newest files that '+REPO+' has.');if(APPLY)say(await rotations(DATA));process.exit()}
say('Newest files: '+called(steps.at(-1))+(steps.length>1?', by way of '+steps.slice(0,-1).map(u=>u.version).join(', '):''));

/* ---- what an upload brings against the one before ---- */
/* where a file of the game goes: beside the others of its folder; if these are in several places, where most of those with the most similar names
   are. A new folder: beside the one nearest to it in the game */
function placeFor(p){
  const d=dirOf(p),y=d.split('/'),alike=n=>{let i=0;while(i<n.length&&n[i]===base(p)[i])i++;return i},places=new Map();let best=[-1,-1];
  for(const [g,[f]] of at){
    const x=dirOf(g).split('/');let n=0;while(n<x.length&&n<y.length&&x[n]===y[n])n++;
    /* the folders have the same names from there on: "a/b/4.4" is in "c/b/4.4", so "a/b/4.7" goes to "c/b/4.7" */
    const tail=x.slice(n).map(s=>'/'+s).join(''),to='/'+dirOf(f);if(!to.endsWith(tail))continue;
    const is=[n-(x.length-n)/100,alike(base(g))],more=is[0]-best[0]||is[1]-best[1];if(more<0)continue;if(more>0){best=is;places.clear()}
    const place=to.slice(0,to.length-tail.length)+y.slice(n).map(s=>'/'+s).join('');places.set(place,(places.get(place)||0)+1);
  }
  return (([...places].sort((a,b)=>b[1]-a[1])[0]||[d])[0]+'/'+base(p)).replace(/^\/+/,'');
}
const KNOWN=new Set([STAGE_TABLES,SCORING_TABLES,CW_TABLES,ITEM_TABLES,LORE_TABLES,OVERWORLD_TABLES,UNIVERSE_TABLES].flatMap(Object.keys).concat([...PARAM_TABLES])),PATHS=/"(\w+)"\s*:\s*"((?:[\w .-]+\/)+[\w .-]+\.json)"/g;
/* the word that the names of all endgame modes' tables begin with: Challenge */
const ENDGAME=Object.values(MODE).map(m=>m.tables).reduce((a,b)=>{let i=0;while(i<a.length&&a[i]===b[i])i++;return a.slice(0,i)});
/* and those of Simulated and Divergent Universe: each season of the latter brought its own tables, beside those that all have */
const UNIVERSE='Rogue';
function changes(a,b,A,B,model){
  const change=[],gone=[],join=new Map(),left=[],modes=[],seasons=[],why=(p,w)=>{if(!at.has(p)&&!join.has(p))join.set(p,w)};
  for(const [g,l] of at){if(!B.has(g))gone.push(g);else if(B.get(g)!==A.get(g)||a===from&&l.some(f=>own.get(f)!==B.get(g)))change.push(g)}
  /* folders of which every file is here; layout files count for themselves */
  const dirs=new Map();for(const p of A.keys())if(JSON_FILE(p))for(let d=dirOf(p);d;d=dirOf(d)){const x=dirs.get(d)||{files:0,here:0,layouts:0};dirs.set(d,x);if(LAYOUT(p))x.layouts+=at.has(p);else{x.files++;x.here+=at.has(p)}}
  const fresh=[...B.keys()].filter(p=>JSON_FILE(p)&&!A.has(p)),languages=new Set([...at.keys()].map(g=>langOf(stem(g))).filter(Boolean));
  for(const p of fresh){
    let d=dirOf(p);while(d&&!dirs.has(d))d=dirOf(d);const x=dirs.get(d);
    if(x&&x.here&&x.here===x.files&&(!LAYOUT(p)||x.layouts))why(p,'the rest of its folder is here');
    else if(p.startsWith('TextMap/')&&languages.has(langOf(stem(p))))why(p,'a part of a language that is here');
  }
  /* files that a field of a table names: of those it named before in the nearest folder nine of ten are here at least */
  const isTable=p=>/^ExcelOutput\/\w+\.json$/.test(p),tables=change.filter(isTable),names=tree=>{
    const out=new Map(),of=new Map(tables.map(g=>[tree.get(g),stem(g)]));
    contents([...of.keys()].filter(Boolean),(n,b)=>{for(const [,field,p] of b.toString('latin1').matchAll(PATHS)){const k=of.get(n)+' '+field;if(!out.has(k))out.set(k,new Set());out.get(k).add(p)}});return out;
  };
  const was=names(A);for(const [k,l] of names(B)){
    const old=[...was.get(k)||[]].filter(p=>A.has(p)),near=new Map();
    for(const p of l)if(B.has(p)&&!at.has(p)){
      let d=dirOf(p);if(!near.has(d)){let x=[];for(let y=d;y&&x.length<3;y=dirOf(y))x=old.filter(q=>q.startsWith(y+'/'));near.set(d,x.length>2&&x.filter(q=>at.has(q)).length>=x.length*.9)}
      if(near.get(d))why(p,k+' names it');
    }
  }
  /* tables */
  const has=[...at.keys()].filter(isTable).map(stem),every=[...A.keys()].filter(isTable).map(stem),kinds=new Map(Object.entries(model.tables).filter(([f])=>!versionOf(f)).map(([f,t])=>[stem(f),t.kind]));
  for(const p of B.keys())if(isTable(p)&&KNOWN.has(stem(p)))why(p,'the site knows this table');
  const others=new Map(fresh.filter(p=>isTable(p)&&!join.has(p)).map(p=>[B.get(p),p]));
  /* the tables of stages and rotations are known by their names alone, as other modes have some that are built the same way. New ones with most fields
     of one of them are listed; and as a possible new mode those with the endgame's word: that would have announced Anomaly Arbitration (3.6) */
  const stages=Object.entries(model.tables).filter(([f])=>!versionOf(f)&&Object.hasOwn(STAGE_TABLES,stem(f))).map(([f,t])=>[stem(f),new Set(t.fields)]);
  contents([...others.keys()],(n,bytes)=>{
    const p=others.get(n),t=stem(p),d=parseGame(bytes.toString('utf8')),kind=classify(base(p),d);
    if(kind==='other'){
      const own=new Set(Array.isArray(d)?d.flatMap(r=>isObj(r)?Object.keys(r):[]):[]),[most,x]=stages.map(([x,f])=>[[...own].filter(k=>f.has(k)).length/Math.max(own.size,f.size,2),x]).sort((x,y)=>y[0]-x[0])[0]||[0];
      const name=t+(most>=.6?' (like '+x+')':'');if(t.startsWith(ENDGAME))modes.push(name);else if(t.startsWith(UNIVERSE))seasons.push(name);else if(most>=.6)left.push(name);
      return;
    }
    /* Currency Wars (3.7) brought its own. What creates them names them by their IDs alone, whichever table they are in */
    if(kind==='beConfig'||kind==='beData'){why(p,'a table of battle events');return}
    const family=has.filter(x=>t.startsWith(x)&&kinds.get(x)===kind).sort((x,y)=>x.length-y.length)[0];
    const all=every.filter(x=>x.startsWith(family)),here=all.filter(x=>has.includes(x));
    if(![...kinds.values()].includes(kind))why(p,'the site knows its layout');
    else if(family&&here.length>=all.length*.75&&!/Test/.test(t))why(p,'one more '+family);
    else left.push(t+' (like '+has.find(x=>kinds.get(x)===kind)+')');
  });
  return {change,gone,join,left,modes,seasons};
}

/* of the files that the pages look for in vain those that an upload has, with those that they name: an occurrence's file names its dialogues */
function wanted(list,B){
  const out=new Set();
  for(let next=list.filter(p=>B.has(p)&&!at.has(p));next.length;){
    next.forEach(p=>out.add(p));const named=new Set();
    contents(next.map(p=>B.get(p)),(n,b)=>{for(const [,,p] of b.toString('latin1').matchAll(PATHS))if(B.has(p)&&!at.has(p)&&!out.has(p))named.add(p)});
    next=[...named];
  }
  return out;
}

/* of the scripts that stages run and that are not here those that create a battle event; most of them only say something or move the camera */
function creating(list,B){
  const names=new Map(),out=[];for(const p of list)if(B.has(p)&&!at.has(p))add(names,B.get(p),p);
  contents([...names.keys()],(n,b)=>{if([...b.toString('latin1').matchAll(/"RPG\.GameCore\.(\w*CreateBattleEvent\w*)"/g)].some(([,k])=>Object.hasOwn(CREATES,k)||isNewMaker(k)))out.push(...names.get(n))});
  return out;
}

/* the files of an upload that define one of these abilities, modifiers, templates and scores, of those that are not here */
function defining(u,names){
  let found='';try{found=git('grep','-l','-F',...names.flatMap(n=>['-e','"'+n+'"']),u.id,'--','Config/*.json').toString()}catch(e){if(e.status!==1)throw e}
  const tree=filesOf(u),files=found.split('\n').map(l=>l.slice(l.indexOf(':')+1)).filter(p=>p&&!at.has(p)&&!LAYOUT(p)),out=new Map(),list=l=>Array.isArray(l)?l:[];
  contents(files.map(p=>tree.get(p)),(n,b)=>{
    const d=parseGame(b.toString('utf8')),has=new Set([...list(d.AbilityList).flatMap(a=>[a.Name,...Object.keys(a.Modifiers||{})]),...Object.keys(d.GlobalModifiers||{}),...Object.keys(d.ModifierMap||{}),...[...list(d.GlobalTemplates),...list(d.TaskListTemplate)].map(x=>x.Name),...Object.keys(d.GroupsMap||{})]);
    if(names.some(x=>has.has(x)))for(const p of files)if(tree.get(p)===n)out.set(p,'it defines what others here use');
  });
  return out;
}

/* ---- the copy, and going through the uploads ---- */
if(fs.existsSync(NEXT)){
  if(!fs.existsSync(MARK))stop('The copy would be made here, but this folder is not from this script: '+NEXT);
  /* one left behind can go, but not that of a run that is still at work: the two would mix their files */
  const pid=Number(fs.readFileSync(MARK,'utf8'));let runs=false;try{runs=pid>0&&process.kill(pid,0)}catch(e){runs=e.code==='EPERM'}
  if(runs)stop('Another run is at work on this data folder (process '+pid+'). Wait for it; if there is none, delete '+NEXT);
  fs.rmSync(NEXT,{recursive:true});
}
/* nothing stays behind, also after an error or Ctrl+C */
process.on('exit',()=>{if(fs.existsSync(MARK))fs.rmSync(NEXT,{recursive:true})});process.on('SIGINT',()=>process.exit(130));
const wrote=new Set(),removed=new Set(),put=(f,b)=>{const p=path.join(NEXT,f);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,b);wrote.add(f);removed.delete(f)};
progress('copying it, and reading it as the site does');
const first=reading(DATA,'the data folder as it is',true);fs.mkdirSync(NEXT);fs.writeFileSync(MARK,String(process.pid));
for(const f of walk(DATA,JSON_FILE)){const p=path.join(NEXT,f);fs.mkdirSync(path.dirname(p),{recursive:true});fs.copyFileSync(path.join(DATA,f),p)}
const start=await first;

const TABLE=t=>TABLES+t+'.json',rowsIn=(tree,t)=>{let out=[];if(at.has(TABLE(t))&&tree.has(TABLE(t)))contents([tree.get(TABLE(t))],(n,b)=>{out=parseRows(b)});return out},tableOf=(model,t)=>(Object.entries(model.tables).find(([f])=>stem(f)===t&&!versionOf(f))||[])[1];
/* the last upload that had a file as it is in A, the files of a. Between two uploads of one version that is the last of the version before, if the
   file was still the same there (a half-finished upload) */
const versions=[...new Set(uploads.map(u=>u.version))],lastOf=v=>uploads.filter(u=>u.version===v).pop();
function lastWith(a,b,A,p){
  const has=u=>filesOf(u,p.startsWith(TABLES)?TABLES:'').get(p)===A.get(p),before=a.version===b.version&&lastOf(versions[versions.indexOf(a.version)-1]);
  return before&&has(before)?before:has(a)?a:uploads.slice(0,uploads.indexOf(a)).reverse().find(has)||a;
}
/* adds rows to a table in the folder of their version, as far as it does not have them */
function save(u,table,list,saved){
  const f=u.version+'/'+table+'.json',p=path.join(NEXT,f),old=fs.existsSync(p)?parseRows(fs.readFileSync(p)):[],had=new Set(old.map(r=>JSON.stringify(r))),more=list.filter(r=>!had.has(JSON.stringify(r)));
  if(more.length){put(f,written([...old,...more]));add(saved,u,...more)}
}
/* and all their texts, in every language: by hash, or by a text key such as RelicDesc_1342 */
function saveTexts(u,list){
  const hashes=new Set(),maps=new Map(),look=o=>{if(Array.isArray(o))o.forEach(look);else if(isObj(o))for(const k in o)if(k==='Hash')hashes.add(String(o[k]).replace('\u0001',''));else look(o[k]);else if(typeof o==='string'&&/^[A-Za-z][\w-]{0,99}$/.test(o))hashes.add(String(xxh64(o)))};
  look(list);for(const g of at.keys()){const l=langOf(stem(g)),name=l&&filesOf(u).get(g);if(name)add(maps,l,[g,name])}
  for(const [lang,l] of maps){
    const f=u.version+'/TextMap'+lang+'.json',p=path.join(NEXT,f),old=fs.existsSync(p)?JSON.parse(fs.readFileSync(p,'utf8')):{},texts={};
    contents(l.map(x=>x[1]),(n,b)=>{const m=JSON.parse(b.toString('utf8').replace(/^\uFEFF/,''));for(const h of hashes)if(Object.hasOwn(m,h)&&!Object.hasOwn(old,h))texts[h]=m[h]});
    if(Object.keys(texts).length)put(f,JSON.stringify({...old,...texts},null,2)+'\n');
  }
}
/* the rows that are gone and belong to entries that are gone: their own, then those that these name and those that name them */
function rowsOfEntries(gone,A,before,now){
  const out=new Map(),seeds=new Set(gone.flatMap(e=>e.rows.map(([f,id])=>stem(f)+' '+id))),ids=new Set(gone.flatMap(e=>e.rows.map(x=>x[1])).filter(Number.isInteger)),numbers=new Set(ids),all=[];
  const note=o=>{if(Number.isInteger(o)){if(o>=1000)numbers.add(o)}else if(Array.isArray(o))o.forEach(note);else if(isObj(o))for(const k in o)if(k!=='Hash')note(o[k])};
  if(gone.length)for(const [f,t] of Object.entries(before.tables)){
    const n=tableOf(now,stem(f)),less=new Set(versionOf(f)?[]:[...t.rows.keys()].filter(id=>!n||!n.rows.has(id)));
    if(less.size)for(const r of rowsIn(A,stem(f)))if(less.has(r[t.id]))all.push({table:stem(f),id:r[t.id],r});
  }
  for(let more=true;more;){more=false;for(const x of all)if(!x.in&&(seeds.has(x.table+' '+x.id)||numbers.has(x.id)||Object.entries(x.r).some(([k,v])=>/ID$/.test(k)&&ids.has(v)))){x.in=more=true;note(x.r);add(out,x.table,x.r)}}
  return out;
}
const SETTINGS='ConstValueCommon';
/* tables that are kept whole */
const WHOLE=Object.keys(OLD_TABLES).filter(t=>/^cw/.test(OLD_TABLES[t])),apart=e=>e.rows.length>0&&e.rows.every(([f])=>WHOLE.includes(stem(f)));
/* the entries that a model lacks: by their key, or a season that they were in */
const seasonsOf=e=>e.parts.filter(p=>/^Season /.test(p)),missingIn=(model,list)=>{const m=new Map([...model.entries.flatMap(e=>(e.covers||[]).map(k=>[k,new Set()])),...model.entries.map(e=>[e.key,new Set(e.parts)])]);return list.filter(e=>!m.has(e.key)||seasonsOf(e).some(s=>!m.get(e.key).has(s)))};
const total={change:new Set(),join:new Map(),gone:[],left:[],modes:[],seasons:[]},results=[];let a=from,A=mine,before=start,history;
for(const b of steps){
  progress(a===b?'the newest files':'from '+a.version+' to '+b.version);
  const B=filesOf(b),{change,gone,join,left,modes,seasons}=changes(a,b,A,B,before),saved=new Map(),result={sources:[],values:[]};results.push(result);
  const bring=list=>{const places=new Map();for(const g of list){if(!at.has(g))at.set(g,[placeFor(g)]);add(places,B.get(g),...at.get(g))}contents([...places.keys()],(n,bytes)=>{for(const f of places.get(n))put(f,bytes)})};
  bring([...change,...join.keys()]);
  /* files that the game no longer has: all rows of a table, others as they are; of a TextMap only the texts that are needed, below */
  for(const g of gone){
    const u=lastWith(a,b,A,g);if(g.startsWith(TABLES))save(u,stem(g),rowsIn(A,stem(g)),saved);
    for(const f of at.get(g)){const p=path.join(NEXT,f);if(!g.startsWith(TABLES)&&!langOf(stem(g)))put(u.version+'/'+f,fs.readFileSync(p));fs.rmSync(p);removed.add(f);wrote.delete(f)}
  }
  let now=await reading(NEXT,called(b));
  /* definitions that the new files use and that are in none of them, dialogues that the pages look for, and configs of characters that are in another folder than the rest */
  const unknown=m=>[...m.lacking].filter(n=>!before.lacking.has(n)),more=unknown(now).length?defining(b,unknown(now)):new Map();
  for(const p of wanted(now.absent.files,B))more.set(p,'a dialogue of the Universe');
  for(const p of now.configs)if(B.has(p)&&!at.has(p))more.set(p,'the config of a character');
  for(const p of creating(now.scripts,B))more.set(p,'a script of stages that creates a battle event');
  if(more.size){bring([...more.keys()]);for(const x of more)join.set(...x);now=await reading(NEXT,called(b))}
  /* Affixes and Seasonal Advantages */
  if(WHOLE.every(t=>tableOf(before,t))){
    const seasons=tree=>[...new Set(rowsIn(tree,'GridFightSeasonTalent').map(r=>r.SeasonID))].sort().join();
    result.over=seasons(A)!==seasons(B);
    if(result.over||WHOLE.some(t=>[...tableOf(before,t).rows.keys()].some(id=>!tableOf(now,t)?.rows.has(id)))){
      const u=WHOLE.map(t=>lastWith(a,b,A,TABLE(t))).find(u=>u!==a)||a,T=u===a?A:filesOf(u);for(const t of WHOLE)save(u,t,rowsIn(T,t),saved);result.whole=true;
      /* the item that Advantages cost: Season 1's had another name */
      const id=rowsIn(T,'GridFightConstCommon').find(r=>r.ConstValueName==='GridFight_TalentPointItemID')?.Value?.IntValue,[x,y]=[T,B].map(tree=>result.over&&rowsIn(tree,'ItemConfig').find(r=>r.ID===id));
      if(x&&JSON.stringify([x.ItemName,x.ItemIconPath])!==JSON.stringify([y?.ItemName,y?.ItemIconPath]))save(u,'ItemConfig',[x],saved);
    }
  }
  /* sources of items: a row by its item and number, unless the item has another one with the same text */
  if(A.get(TABLE('ItemComefrom'))!==B.get(TABLE('ItemComefrom'))){
    const names=r=>[r.ID+' '+r.ComefromID,r.ID+' '+JSON.stringify(r.Desc)],is=new Set(rowsIn(B,'ItemComefrom').flatMap(names)),list=rowsIn(A,'ItemComefrom').filter(r=>!names(r).some(n=>is.has(n)));
    save(lastWith(a,b,A,TABLE('ItemComefrom')),'ItemComefrom',list,saved);result.sources=[...new Set(list.map(r=>r.ID))];
  }
  /* settings with another value than before: the row as it was */
  if(A.get(TABLE(SETTINGS))!==B.get(TABLE(SETTINGS))){
    const is=new Map(rowsIn(B,SETTINGS).map(r=>[r.ConstValueName,r.Value])),list=rowsIn(A,SETTINGS).filter(r=>is.has(r.ConstValueName)&&!sameValue(r.Value,is.get(r.ConstValueName))),short=v=>{const x=plain(v);return JSON.stringify(x===undefined||isObj(x)?v:x)};
    save(lastWith(a,b,A,TABLE(SETTINGS)),SETTINGS,list,saved);result.values=list.map(r=>r.ConstValueName+' '+short(r.Value)+' → '+short(is.get(r.ConstValueName)));
  }
  /* entries. If one of the same group and name came at the same time, only the ID is new */
  const keys=l=>new Set(l.map(e=>e.key)),had=keys(before.entries),has=keys(now.entries),came=new Set(now.entries.filter(e=>!had.has(e.key)&&e.label).map(e=>e.group+' '+e.label)),less=missingIn(now,before.entries);
  result.moved=less.filter(e=>!apart(e)&&!has.has(e.key)&&came.has(e.group+' '+e.label));const missing=less.filter(e=>!result.moved.includes(e));
  /* a table that is read by the order of its columns is only whole of use */
  const keep=(t,l)=>save(lastWith(a,b,A,TABLE(t)),t,Object.hasOwn(COLUMNS,t)?rowsIn(A,t):l,saved);
  for(const [t,l] of rowsOfEntries(missing.filter(e=>!apart(e)),A,before,now))keep(t,l);
  /* what the pages of endgame rotations read, too: a mode that the game replaces can lose its stages, waves and buffs while its own tables stay, or
     are kept as whole files (user, 2026-12-23: 5.0 replaces Pure Fiction) */
  const there=new Map(),cut=new Map(),isThere=(t,id)=>{if(!there.has(t))there.set(t,new Set(Object.entries(now.tables).filter(([f])=>stem(f)===t).flatMap(([,x])=>[...x.rows.keys()])));return there.get(t).has(id)};
  result.cut=before.entries.filter(e=>{const l=(e.reads||[]).filter(([t,id])=>!isThere(t,id));for(const [t,id] of l)add(cut,t,id);return l.length});
  for(const [t,l] of cut){const ids=new Set(l),id=tableOf(before,t)?.id;if(id)save(lastWith(a,b,A,TABLE(t)),t,rowsIn(A,t).filter(r=>ids.has(r[id])),saved)}
  /* rows that the pages of the Universe look for and that are gone: what a dialogue says and asks, its own or that of an occurrence just kept */
  const last=b===steps.at(-1),count=()=>[...saved.values()].flat().length;let seen=now,n;
  do{
    n=count();if(n){for(const [u,l] of saved)saveTexts(u,l);seen=await reading(NEXT,called(b)+' and what was kept',last)}
    const lost=new Map();for(const [t,f,k] of seen.absent.rows)add(lost,t+' '+f,k);
    for(const [x,l] of lost){const [t,f]=x.split(' '),ids=new Set(l);
      for(const T of new Set(Object.entries(before.tables).filter(([p,y])=>!versionOf(p)&&(y.kind===t||stem(p)===t)).map(([p])=>stem(p))))if(A.get(TABLE(T))!==B.get(TABLE(T))){const r=rowsIn(A,T).filter(r=>ids.has(r[f]));if(r.length)keep(T,r)}}
  }while(count()>n);
  /* past rotations are compared with what is kept, too */
  if(APPLY&&last)history=rotations(NEXT);
  const after=last&&seen===now?await reading(NEXT,called(b),true):seen;
  result.lost=missingIn(after,missing);result.kept=missing.filter(e=>!result.lost.includes(e));result.folders=[...new Set([...saved.keys()].map(u=>u.version))].join(', ');
  change.forEach(g=>total.change.add(g));for(const x of join)total.join.set(...x);total.gone.push(...gone);total.left.push(...left);total.modes.push(...modes);total.seasons.push(...seasons);
  for(const g of gone)at.delete(g);
  before=after;a=b;A=B;
}
const after=before;

/* ---- the report ---- */
const lines=l=>{const m=new Map();for(const [g,t] of l)add(m,g,t);for(const [g,x] of m)say('  '+g+' ('+num(x.length)+'): '+some(x,8))};
const nameOf=e=>!e.label?String(e.id):e.group==='Endgame rotations'?e.id+' ('+e.label+')':e.group==='Ability files'||e.label.includes(e.id)?e.label:e.label+' '+e.id,itemName=new Map([...after.entries,...start.entries].filter(e=>e.group==='Items').map(e=>[e.id,nameOf(e)]));
say('\nFiles: '+num(total.change.size)+' changed, '+num(total.join.size)+' new, '+num(total.gone.length)+' gone.');
lines([...total.join].filter(([g])=>!LAYOUT(g)).map(([g,w])=>['new, as '+w,stem(g)]));
if(total.gone.length)say('  gone, kept in the folder of their version: '+some(total.gone.map(stem)));
if(total.left.length)say('  new tables that are like others here, not copied: '+some(total.left));
const old=new Map(start.entries.map(e=>[e.key,e])),fresh=after.entries.filter(e=>!old.has(e.key));
say('\nNew entries: '+num(fresh.length));lines(fresh.map(e=>[e.group,nameOf(e)]));
for(const {kept,lost,moved,sources,values,folders:f,whole,over,cut} of results){
  if(kept.length||sources.length){
    say('\nNo longer in the files, and kept in the folder '+f+': '+num(kept.length+sources.length));lines([...kept.map(e=>[e.group,nameOf(e)]),...sources.map(id=>['Sources of items',itemName.get(id)||String(id)])]);
    if(whole)say('  (Affixes and Seasonal Advantages with their whole tables, as '+(over?'a new season begins':'some are gone')+')');
  }
  if(values.length)say('\nConstants with another value, and the one before it kept in the folder '+f+': '+num(values.length)+'\n  '+some(values,8));
  if(cut.length)say('\nEndgame rotations whose stages, waves, buffs or dates are no longer in the files, and kept in the folder '+f+': '+num(cut.length)+'\n  '+some(cut.map(nameOf),8));
  if(moved.length)say('\nWith a new ID: '+some(moved.map(e=>e.group+' '+nameOf(e))));
  if(lost.length){say('\nNo longer in the files, and not kept: '+num(lost.length));lines(lost.map(e=>[e.group,nameOf(e)]))}
}
const todo=[],check=(title,l)=>{if(l.length)todo.push([title,l])};
check('New constants, which their page shows without a text (web/js/core/constanttexts.js)',fresh.filter(e=>e.group==='Constants').map(e=>e.id));
check('New tables with the endgame’s “'+ENDGAME+'” in their names, maybe of a new mode; the site does not know them',total.modes);
check('New tables with “'+UNIVERSE+'” in their names, maybe of a new season of Divergent Universe; the site does not know them',total.seasons);
check('In Simulated and Divergent Universe, and not known to the site’s code (web/js/core/universe.js)',after.noted.filter(x=>!start.noted.includes(x)));
check('New tasks in dialogues of the Universe, which their pages name as unknown',[...after.tasks].filter(([x])=>!start.tasks.has(x)).map(([x,l])=>x+' ('+some(l,3)+')'));
/* entries that have less than before, and new ones that lack what nearly all others of their group have */
{const less=new Map(),groups=new Map();for(const e of start.entries)add(groups,e.group,e);
  const usual=new Map([...groups].map(([g,l])=>[g,[...new Set(l.flatMap(e=>e.parts))].filter(p=>!/^Season /.test(p)&&l.filter(e=>e.parts.includes(p)).length>=l.length*.95)]));
  for(const e of after.entries){
    const x=old.get(e.key),has=p=>e.parts.includes(p)||p==='from'&&e.parts.includes('past');
    if(x)for(const p of x.parts){if(!has(p))add(less,e.group+' that have no “'+p+'” any more',nameOf(e))}
    else for(const p of usual.get(e.group)||[])if(!has(p))add(less,'New '+e.group+' without “'+p+'”, which nearly all others have',nameOf(e));
  }
  for(const x of less)check(...x);
  check('Another name than before',after.entries.filter(e=>old.has(e.key)&&old.get(e.key).label!==e.label).map(e=>nameOf(old.get(e.key))+' → '+(e.label||'none')));}
/* rows that are gone, of what is still there: the levels of a skill, the thresholds of a Bond */
{const l=[];for(const [f,t] of Object.entries(start.tables))if(!versionOf(f)&&t.id&&t.kind!=='TalkSentenceConfig'){ // of the sentences only those are read that a dialogue says
    const n=tableOf(after,stem(f)),kept=new Set(Object.entries(after.tables).filter(([g])=>versionOf(g)&&stem(g)===stem(f)).flatMap(([,x])=>[...x.rows.keys()])),ids=[...t.rows].filter(([id,c])=>!kept.has(id)&&(!n||(n.rows.get(id)||0)<c)).map(([id])=>id);
    if(ids.length)l.push(stem(f)+' '+(FULL||ids.length<5?ids.join(', '):ids.slice(0,3).join(', ')+', … ('+num(ids.length)+')'));
  }
  check('Rows that are gone, and not kept, of what is still there',l);}
/* fields, and words in fields with few of them, that the site's code uses */
{const code=new Set(walk(path.join(ROOT,'web/js'),n=>/\.js$/.test(n)).flatMap(f=>fs.readFileSync(path.join(ROOT,'web/js',f),'utf8').match(/\w+/g))),had=new Map(),fields=[],words=[];
  for(const t of Object.values(start.tables))for(const [k,l] of t.words)had.set(k,new Set([...had.get(k)||[],...l]));
  /* columns with scrambled names are read by their order too (core/universe.js), or come with a note of its own */
  for(const [f,t] of Object.entries(start.tables)){const n=!versionOf(f)&&!Object.hasOwn(COLUMNS,stem(f))&&tableOf(after,stem(f));if(!n)continue;
    for(const k of t.fields)if(code.has(k)&&!n.fields.includes(k))fields.push(stem(f)+' '+k);
    /* not the names of abilities, files, texts, … */
    for(const [k,l] of n.words)if(code.has(k)&&had.has(k)&&!/(Name|Key|Path|ParamList|Ability|AbilityList|Icon|Config)$/.test(k)){const more=[...l].filter(w=>!had.get(k).has(w)&&!code.has(w)&&/^[A-Za-z]+$/.test(w));if(more.length)words.push(stem(f)+' '+k+': '+(FULL?more:more.slice(0,6)).join(', '))}}
  check('Farming stages of a kind that the site does not know (FarmType in CocoonConfig), and that are on no page',after.farmTypes);
  check('Fields that the site uses and that no row has any more',fields);check('New words in fields that the site uses, which its code does not know',words);}
{const n=[...after.hashes].filter(([h,s])=>!start.hashes.has(h)&&s!=='list'),nameless=n.filter(([,s])=>!s).map(x=>x[0]);
  if(n.length)check('New hashes in configs and abilities that are not in hashes.json: '+num(n.length)+'. Without a name',FULL?nameless:[num(nameless.length)]);}
check('Used by abilities, but defined in none of the game’s files',[...after.lacking].filter(n=>!start.lacking.has(n)));
check('New in what enemies do on their turns, and not known to their pages, which show it as the files have it or name it as unsure',[...after.unknown].filter(([x])=>!start.unknown.has(x)).map(([x,l])=>x+' ('+some(l,3)+')'));
check('New in the rules of autoplay, and shown as the files have it',[...after.unread].filter(([x])=>!start.unread.has(x)).map(([x,l])=>x+' ('+some(l,3)+')'));
check('New scoring groups of which the page Scoring can’t say what fights they are for (MODE in web/js/core/battlescore.js)',after.unplaced.filter(x=>!start.unplaced.includes(x)));
{const words=new Set(fs.readFileSync(path.join(ROOT,'web/js/ui/battlescore.js'),'utf8').match(/\w+/g));check('New in how points are counted, and shown on the page Scoring as the files have it',[...after.counted].filter(([x])=>!start.counted.has(x)&&!words.has(x)).map(([x,l])=>x+' (rule '+some([...l],3)+')'))}
check('New kinds of tasks that create battle events, which the site does not know, so it can’t say what these create (CREATES in web/js/core/scans.js)',[...after.makers].filter(([x])=>!start.makers.has(x)).map(([x,l])=>x+' ('+some(l,3)+')'));
check('New battle events of which the files do not say what creates them (their pages say so, too)',fresh.filter(e=>e.group==='Battle Events'&&!e.parts.includes('creator')).map(nameOf));
check('New tasks at the start of a fight; one that brings something into it needs a word in STEP (web/js/core/autoplay.js)',after.start.filter(x=>!start.start.includes(x)));
check('Files that could not be read',after.failed);
if(todo.length){say('\nTo look at:');for(const [t,l] of todo)say('  '+t+(l.length>1?' ('+num(l.length)+')':'')+': '+some(l,8))}
/* half finished? Of the tables here that changed with each of the last five updates before, nearly all change with a whole one */
{const end=steps.at(-1),last=[...new Map(uploads.filter(u=>u.version!==end.version).map(u=>[u.version,u])).values()].slice(-6),name=(u,g)=>filesOf(u,TABLES).get(g);
  const always=last.length<6?[]:[...at.keys()].filter(g=>g.startsWith(TABLES)&&last.every((u,i)=>name(u,g)&&(!i||name(u,g)!==name(last[i-1],g)))),still=always.filter(g=>name(last[5],g)===name(end,g));
  if(always.length>=20&&still.length>=always.length*.1)say('\nWARNING: this upload looks half finished. Of the '+num(always.length)+' tables here that every update changes, '+num(still.length)+' are still as in '+last[5].version+': '+some(still.map(stem),20)+'. Better wait for the next upload.');}

/* ---- moving it over ---- */
if(!APPLY)say('\nNothing was changed. To do it: node tools/update_data.mjs --apply'+given.map(x=>' "'+x+'"').join(''));
else{
  progress('past endgame rotations');say('\n'+await history);
  const inEndgame=dir=>walk(path.join(dir,'Endgame'),JSON_FILE).map(f=>'Endgame/'+f),made=new Set(inEndgame(NEXT));for(const f of made)wrote.add(f);for(const f of inEndgame(DATA))if(!made.has(f))removed.add(f);
  /* only what is different, what is kept first */
  const different=[...wrote].filter(f=>{const p=path.join(DATA,f);return !fs.existsSync(p)||!fs.readFileSync(p).equals(fs.readFileSync(path.join(NEXT,f)))}).sort((x,y)=>!!versionOf(y)-!!versionOf(x));
  for(const f of different){fs.mkdirSync(path.dirname(path.join(DATA,f)),{recursive:true});fs.renameSync(path.join(NEXT,f),path.join(DATA,f))}
  for(const f of removed)fs.rmSync(path.join(DATA,f),{force:true});
  say('Done: '+num(different.length)+' files written, '+num(removed.size)+' removed, '+process.uptime().toFixed(0)+' s, '+Math.round(process.resourceUsage().maxRSS/1e3)+' MB');
}
