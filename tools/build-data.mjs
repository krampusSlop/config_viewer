/* Turns the raw game data into small files the site loads on demand.
   It runs the site's own model code (web/js/core) over the whole data set, so the site and the build cannot disagree.
   Source files are only read. Output: .data/current.json and .data/<build id>/… */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {ROOT,config,walk,needData} from './config.mjs';

const FORMAT=1,STAGE_SHARD=400,SKILL_SHARD=25;
const JSON_FILE=n=>/\.json$/i.test(n)&&!/\.layout\.json$/i.test(n);
const IMAGE=/\.(png|webp|jpe?g)$/i;

/* changes when a source file, the model code or this script changes */
export function fingerprint(){
  needData();
  const hash=crypto.createHash('sha1').update('format '+FORMAT+config.language+'|'+(config.languages||[]).join(','));
  for(const f of walk(config.dataDir,JSON_FILE)){const s=fs.statSync(path.join(config.dataDir,f));hash.update(f+s.size+':'+s.mtimeMs)}
  for(const f of walk(path.join(ROOT,'web/js/core'),()=>true))hash.update(fs.readFileSync(path.join(ROOT,'web/js/core',f)));
  hash.update(fs.readFileSync(path.join(ROOT,'tools/build-data.mjs')));
  return hash.digest('hex').slice(0,12);
}
export const current=()=>{try{return JSON.parse(fs.readFileSync(path.join(config.outDir,'current.json'),'utf8'))}catch{return null}};

/* One build at a time, across processes. Two builds at once (two dev servers, or `npm run data` beside `npm run dev`)
   once shared a temporary folder: one cleared it while the other was writing, and the folder was published with 8
   tables missing. The lock file holds the builder's process ID; a lock whose process is gone, or that is older than
   LOCK_STALE, is taken over. Returns the function that releases it. */
const LOCK=path.join(config.outDir,'build.lock'),LOCK_STALE=5*60e3;
const alive=pid=>{try{process.kill(pid,0);return true}catch(e){return e.code==='EPERM'}};
export async function lock(log=console.log){
  fs.mkdirSync(config.outDir,{recursive:true});
  for(let told=false;;){
    try{fs.writeFileSync(LOCK,String(process.pid),{flag:'wx'});break}catch(e){if(e.code!=='EEXIST')throw e}
    let pid,age;
    try{pid=Number(fs.readFileSync(LOCK,'utf8'))||0;age=Date.now()-fs.statSync(LOCK).mtimeMs}catch{continue}
    /* an empty lock file is one being written at this moment */
    if(pid&&!alive(pid)||age>LOCK_STALE){fs.rmSync(LOCK,{force:true});continue}
    if(!told){log('waiting for another data build to finish'+(pid?' (process '+pid+')':''));told=true}
    await new Promise(r=>setTimeout(r,200));
  }
  const release=()=>{try{if(fs.readFileSync(LOCK,'utf8')===String(process.pid))fs.rmSync(LOCK)}catch{}};
  process.once('exit',release);
  return release;
}

/* builds unless the data is up to date; a build that waited for another one usually finds it is */
export async function buildData(log=console.log,{force=false}={}){
  const release=await lock(log);
  try{
    const id=fingerprint(),cur=current();
    if(!force&&cur&&cur.build===id&&fs.existsSync(path.join(config.outDir,id,'boot.json'))){log('data is up to date ('+id+')');return id}
    /* this process's own folder, so no other build can write into it or clear it */
    const tmp=path.join(config.outDir,id+'.'+process.pid+'.tmp');
    try{return await build(id,tmp,log)}catch(e){fs.rmSync(tmp,{recursive:true,force:true});throw e}
  }finally{release()}
}

async function build(id,tmp,log){
  const t0=Date.now();
  const imp=f=>import(pathToFileURL(path.join(ROOT,'web/js/core',f)).href);
  const {reset}=await imp('state.js');
  const {parseGame,stem,isObj,xxh64,stableHash,val}=await imp('decode.js'),{addParsed,addTexts,fillIn,rebuild}=await imp('indexer.js');
  const {novaView,overworldView,givesValues,isNovaName,skillRows,hasNova,linkedEntities,inputLabel,abilityGroups}=await imp('queries.js'),{hpChanges,sharedHP,ownCorrosion,corrosionStops,monsterEventInfo,monsterCharacters,characterGivers}=await imp('scans.js'),{elationDebt}=await imp('corrosion.js');
  const {gameName,buildEntities}=await imp('entities.js'),{hasVersions,cwView,offFieldEvent}=await imp('cw.js'),items=await imp('items.js'),{loreReader,profilesData,LORE_PIECE,LORE_FIELDS}=await imp('lore.js'),{BOOK_PIECE,bookReader}=await imp('books.js'),{takeOldTexts}=await imp('endgame.js'),{aiPiece}=await imp('aiscan.js'),{versionOf,keptFrom,abilitiesIn,UNIVERSE_TABLES}=await imp('classify.js');
  reset();
  const state=(await imp('state.js')).S,skipped=[],failed=[];
  /* Every TextMap is one language: TextMap<LANG>.json, also TextMapMain<LANG> and parts such as TextMapKR_0. The
     default language (settings.ini) is read with everything else; the others are read one at a time at the end, so
     only one large TextMap is in memory at once. */
  const LANG_FILE=/^TextMap(?:Main)?([A-Za-z]+?)(?:_\d+)?$/,langOf=f=>{const m=LANG_FILE.exec(stem(f));return m?m[1].toLowerCase():null};
  const textFiles=new Map();
  let sources=0;
  const read=f=>{
    try{const k=addParsed(f,parseGame(fs.readFileSync(path.join(config.dataDir,f),'utf8')));if(k==='other')skipped.push(f);else sources++}
    catch(e){failed.push(f+': '+e.message)}
  };
  for(const f of walk(config.dataDir,JSON_FILE)){
    const l=langOf(f);
    /* a language left out by the languages setting is not read at all */
    if(l&&config.languages&&l!==config.language&&!config.languages.includes(l))continue;
    if(l){if(!textFiles.has(l))textFiles.set(l,[]);textFiles.get(l).push(f);if(l!==config.language)continue}
    read(f);
  }
  /* a language of which only an older version's folder has texts is none of the site's */
  for(const [l,files] of textFiles)if(files.every(versionOf))textFiles.delete(l);
  /* without the default language's TextMap, the first language found becomes the default */
  let lang=config.language;
  if(!textFiles.has(lang)&&textFiles.size){lang=[...textFiles.keys()].sort()[0];log(`warning: no TextMap for language "${config.language}"; using "${lang}"`);textFiles.get(lang).forEach(read)}
  const languages=textFiles.size?[lang,...[...textFiles.keys()].filter(l=>l!==lang).sort()]:[lang];
  log(`read ${sources} files (${skipped.length} unsupported, ${failed.length} failed); languages: ${languages.join(', ')}`);
  rebuild();
  if(!state.textmap)log('warning: no TextMap found, text will appear as hashes');

  /* past endgame rotations (core/endgame.js) bring the texts of their time along, in every language */
  const oldTexts=takeOldTexts(state.tables.oldRotation||[]),textmap=Object.assign(state.textmap||{},oldTexts[lang]);
  /* the tables that are not those that their values were compared with (endgame_history.mjs writes git's name of each file's content):
     what has changed since is missing from them, which their pages and the log say */
  const compared=((state.tables.oldRotationTables||[])[0]||{}).ComparedWith||{},endgameTables=[...state.files.keys()].filter(f=>Object.hasOwn(compared,stem(f))&&!versionOf(f)).filter(f=>{
    const b=fs.readFileSync(path.join(config.dataDir,f));return crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')!==compared[stem(f)]}).map(stem);
  if(endgameTables.length)log('warning: the values of past endgame rotations were compared with other tables ('+endgameTables.join(', ')+'); run tools/endgame_history.mjs again');
  fs.rmSync(tmp,{recursive:true,force:true});
  let bytes=0,count=0;
  const write=(name,value)=>{const p=path.join(tmp,name+'.json');fs.mkdirSync(path.dirname(p),{recursive:true});const s=JSON.stringify(value);bytes+=s.length;count++;fs.writeFileSync(p,s)};

  /* text: each chunk gets the strings its values refer to, by hash or by text key. Every chunk's keys are kept, so
     the other languages need only their lookups. */
  const keyHash=new Map(),chunks=[];
  const textKeys=value=>{
    const out=new Map();
    const visit=o=>{
      if(Array.isArray(o))return o.forEach(visit);
      if(o&&typeof o==='object'){if('Hash' in o)out.set(String(o.Hash),String(o.Hash));for(const k in o)if(k!=='__file'&&k!=='__raw')visit(o[k]);return}
      if(typeof o==='number'&&Number.isInteger(o))return;
      /* text keys look like AvatarRankName_150401 */
      if(typeof o==='string'&&o.length<=100&&/^[A-Za-z][\w-]*$/.test(o)){
        if(!keyHash.has(o))keyHash.set(o,String(xxh64(o)));
        out.set(o,keyHash.get(o));
      }
    };
    visit(value);return [...out];
  };
  /* the icons in the texts (core/text.js): the page needs the paths of their pictures, and these belong on the list of pictures. Name → path, undefined where
     TextSpriteConfig has no such name or is not there; of all languages, so complete after the last one */
  const {ICON,iconOf}=await imp('text.js'),textIcons=new Map();
  state.textIcons=Object.fromEntries((state.tables.textSprite||[]).map(r=>[r.SpriteName,r.SpritePath]));
  const noteIcons=t=>{for(const [,attrs] of String(t).matchAll(ICON)){const {name,path}=iconOf(attrs);if(name)textIcons.set(name,path);if(path)gatherImages(path)}};
  const pick=(keys,map)=>{const out={};for(const [k,h] of keys)if(Object.hasOwn(map,h)){out[k]=map[h];noteIcons(map[h])}return out};
  /* text/<language>/<name>: written now for the default language, at the end for the others */
  /* without: what is loaded before it anyway, whose texts need not come twice */
  const writeText=(name,value,without)=>{const had=new Set(without?textKeys(without).map(([k])=>k):[]),keys=textKeys(value).filter(([k,h])=>!had.has(k)&&(languages.length>1||Object.hasOwn(textmap,h)));chunks.push({name,keys});write(`text/${lang}/${name}`,pick(keys,textmap))};
  const images=new Set();
  const gatherImages=o=>{if(Array.isArray(o))o.forEach(gatherImages);else if(o&&typeof o==='object')for(const k in o)gatherImages(o[k]);else if(typeof o==='string'&&IMAGE.test(o))images.add(o.toLowerCase())};
  /* rows keep their source file; consecutive rows of one file are stored together */
  const pack=list=>{const out=[];for(const r of list){const {__file,...rest}=r;if(!out.length||out[out.length-1][0]!==__file)out.push([__file,[]]);out[out.length-1][1].push(rest)}return out};

  /* tables only the build reads (the browser gets what is made from them): not written */
  const BUILD_ONLY=new Set(['avatarNova','abilityParams','status','avatarStatus','specialAvatar','cwAugmentBuff','cwRankBonus','cwGoodsBuff','cwOrb','cwSpecialModify','cwBackExtra','battleAchievement','cwBonus','cwComboBonus','cwRankStage','cwRankInfo','cwRankName','itemOld','cwSeasonModule','questRewardConfig','questTabGroup','questTab','quest','finishWay','reward','item',
    'offeringType','offeringLevel','cwGuide','cwSeasonGuide','cwRoute','cwNode','cwNodeType','cwNodePlugIn','cwPenalty','cwBonusRule','cwBranchRule','cwBranchAdd','cwOrbShow','cwAugmentAdd','cwTeaHeal','cwExpScore','cycleReward','cwScoreReward','constValue','constValueOld','cwStreak','cwRating','cwTutorial',
    'itemPurpose','itemTab','itemFrom','itemFromOld','relicItem','staminaSale','textJoin','textJoinItem','textSprite','itemUse','giftPack','compose','composeTag','book','bookSeries','bookWorld',
    'monsterDrop','planeEvent','cocoon','mappingInfo','farmElement','ornament','farmOpen','farmTab','farmGuide','farmGroup','mazePlane','world',
    'scoringGroup','scoringRule','stageEvent','eventConst','achievement','oldRotationTables','avatarAtlas','avatarCamp','factionChange','story','storyName','storyUnlock','storyUnlockText','pathAtlas','mission','overworld','overworldNova',...Object.values(UNIVERSE_TABLES)]);
  /* Trailblaze Levels carry what they give, as the browser has neither the rewards nor all items */
  if(state.tables.playerLevel)state.tables.playerLevel=items.playerLevels();
  const counts={},rowAt=new Map();
  for(const [kind,list] of Object.entries(state.tables)){
    if(Object.hasOwn(UNIVERSE_TABLES,kind))continue;
    counts[kind]=list.length;list.forEach((r,i)=>rowAt.set(r,[kind,i]));
    if(BUILD_ONLY.has(kind))continue;
    gatherImages(list);
    if(kind==='stage'){
      /* by far the largest table, and only ever read by stage ID */
      const first=new Map();for(const r of list)if(!first.has(r.StageID))first.set(r.StageID,r);
      const ids=[...first.keys()].sort((a,b)=>a-b),shards=[];
      for(let i=0;i<ids.length;i+=STAGE_SHARD){const part=ids.slice(i,i+STAGE_SHARD).map(x=>first.get(x)),n=shards.length;shards.push(part[0].StageID);write('stage/'+n,pack(part));writeText('stage/'+n,part)}
      write('stage/index',{ids,shards});continue;
    }
    if(kind==='cwFrontSkill'){
      /* Currency Wars characters' On-Field skills (GridFightFrontSkill, 12.8 MB): in pieces of SKILL_SHARD skill IDs, every
         level of a skill in one piece; a character's skills have neighbouring IDs, so a page needs one or two pieces */
      const by=new Map();for(const r of list){if(!by.has(r.SkillID))by.set(r.SkillID,[]);by.get(r.SkillID).push(r)}
      const ids=[...by.keys()].sort((a,b)=>a-b),shards=[];
      for(let i=0;i<ids.length;i+=SKILL_SHARD){const part=ids.slice(i,i+SKILL_SHARD).flatMap(id=>by.get(id)),n=shards.length;shards.push(ids[i]);write('cwskill/'+n,pack(part));writeText('cwskill/'+n,part)}
      write('cwskill/index',{shards});continue;
    }
    const without=LORE_FIELDS[kind],sent=without?list.map(r=>Object.fromEntries(Object.entries(r).filter(([f])=>!without.includes(f)))):list;
    write('table/'+kind,pack(sent));writeText('table/'+kind,sent);
  }

  /* Currency Wars' pages that are not lists of entries (core/cwseason.js: the gambits, Ascension Levels, the guides, Expected
     Profit), made from tables too large to send (QuestData, FinishWay, RewardData, ItemConfig): cwpage/<name> */
  {const {SEASON_DATA,seasonData}=await imp('cwseason.js'),{roleView}=await imp('cw.js');
    /* whose Abilities tab lists a definition: a Currency Wars character's (and in which version) or a Bond's */
    const ownerOf=name=>{
      const parents=(state.defs.get(name)||[]).map(d=>d.parent).filter(Boolean);
      for(const e of state.ents)if(e.cw){
        if(e.cw.kind==='bond'&&(e.cw.abilities||[]).some(a=>[name,...parents].some(n=>a.name===n||a.more.includes(n))))return {bond:e.id};
        if(e.cw.char)for(const v of e.cw.versions){const g=abilityGroups(roleView(e,v,e.cw.stars[0]||1));if(g.groups.some(x=>x.names.includes(name))||g.mods.some(d=>d.name===name))return {role:e.id,version:v}}
      }
      return {};
    };
    for(const name of SEASON_DATA){const p=seasonData(name,ownerOf);write('cwpage/'+name,p);writeText('cwpage/'+name,p||{});if(p)gatherImages(p)}}

  /* the stages of the Survival Index (core/farm.js): a piece for each kind */
  {const {FARM,farmData,unknownTypes}=await imp('farm.js'),unread=[];
    for(const {key} of FARM){const p=farmData(key);write('farm/'+key,p);writeText('farm/'+key,p||{});if(p){gatherImages(p);for(const s of p.stages)if(s.levels.some(l=>l.gives.unread))unread.push(s.id)}}
    if(unread.length)log('  farming stages with drop lists that counted runs do not confirm, shown without amounts: '+unread.join(', '));
    if(unknownTypes().length)log('warning: farming stages of a kind the site does not know (FarmType in CocoonConfig) are on no page: '+unknownTypes().join(', '))}

  /* what enemies give (core/drops.js), what characters need for their upgrades (core/materials.js), their factions and introductions (core/lore.js): one file each */
  const profiles=profilesData();if(Object.values(profiles||{}).some(x=>x.later===null))log('warning: which factions change during the story can not be read (AtlasAvatarChangeInfo); the pages of the characters say so');
  for(const [name,d] of [['drops',(await imp('drops.js')).dropsData()],['materials',(await imp('materials.js')).materialsData()],['profiles',profiles]]){write(name,d);writeText(name,d||{});if(d)gatherImages(d)}

  /* items (core/items.js): the index, and the rows in pieces with what belongs to each; the texts of readables (core/books.js) in files of their own */
  const itemList=items.itemRows(),bookOf=bookReader(),books=itemList.map(x=>bookOf(x.row.ID)),index=itemList.length?items.itemIndex(itemList,books):null,itemPictures=new Set();
  if(index){
    const {cats,...rest}=index,more=items.itemMore(),pictures=o=>{for(const v of Object.values(o))if(typeof v==='string'&&IMAGE.test(v))itemPictures.add(v.toLowerCase())};
    write('items',rest);
    for(let i=0,n=0;i<itemList.length;i+=index.piece,n++){
      const part=itemList.slice(i,i+index.piece).map(x=>x.row),extra={};part.forEach((r,at)=>{pictures(r);const m=more(r);if(m)extra[at]=m});
      write('item/'+n,{rows:pack(part),more:extra});writeText('item/'+n,[part,extra]);
    }
    const texts=books.filter(Boolean);
    for(let i=0,n=0;i<texts.length;i+=BOOK_PIECE,n++){const part=texts.slice(i,i+BOOK_PIECE);gatherImages(part);write('book/'+n,part);writeText('book/'+n,part)}
  }

  /* lore (core/lore.js), a few entries of a group in one file. Entries with the same (the Trailblazer's versions) share it.
     loreAt: entry -> [file, place in it] */
  const loreAt=new Map();
  {const loreOf=loreReader();let n=0;
    for(const [group,size] of Object.entries(LORE_PIECE)){
      const own=state.ents.filter(e=>e.group===group).map(e=>[e,loreOf(e)]).filter(([,x])=>x).map(([e,x])=>[e,x,JSON.stringify(x)]),list=[...new Map(own.map(([,x,k])=>[k,x]))],place=new Map();
      for(let i=0;i<list.length;i+=size,n++){const part=list.slice(i,i+size);part.forEach(([k],at)=>place.set(k,[n,at]));const data=part.map(([,x])=>x);write('lore/'+n,data);writeText('lore/'+n,data);gatherImages(data)}
      for(const [e,,k] of own)loreAt.set(e,place.get(k));
    }}

  /* Simulated and Divergent Universe (core/universe.js): which entries there are, what their pages show (a category of a mode in one file, occurrences a few
     at a time), the table rows behind that, which only the raw data needs, and which texts each entry has, for the section's search */
  const {universeData,universeFiles,universeNames,universeWords,textsWithTerms}=await imp('universe.js'),uni=universeData((await imp('cwmore.js')).stageAbilities),uniFiles=uni&&universeFiles(uni);
  if(uni){
    for(const w of uni.warnings)log('warning: Simulated and Divergent Universe: '+w);
    if(uni.lacks)log('warning: Simulated and Divergent Universe: not in the data folder, what needs them is left out or incomplete: '+[uni.lacks.tables.length?'tables '+uni.lacks.tables.join(', '):'',...uni.lacks.files.map(([d,n])=>n+' files of '+d)].filter(Boolean).join('; '));
    write('universe/index',uniFiles.index);write('universe/words',uniFiles.of);gatherImages([uniFiles.index,uniFiles.pieces,uniFiles.raw]);
    uniFiles.pieces.forEach((p,n)=>{write('universe/'+n,p);writeText('universe/'+n,p);write('universe/raw/'+n,uniFiles.raw[n]);writeText('universe/raw/'+n,uniFiles.raw[n],p)});
    log('  Simulated and Divergent Universe: '+uniFiles.list.length+' entries in '+uniFiles.pieces.length+' files');
  }

  /* definitions: names and places in one index, bodies per source file */
  const all=state.index.all,defNo=new Map(all.map((d,i)=>[d,i])),files=[...new Set(all.map(d=>d.file))],fileNo=new Map(files.map((f,i)=>[f,i]));
  const byId=new Map(all.map((d,i)=>[d.id,i])),perFile=files.map(()=>[]);
  all.forEach((d,i)=>perFile[fileNo.get(d.file)].push(i));
  const KINDS=['ability','modifier','template','pool'];
  const parents=[...new Set(all.map(d=>d.parent).filter(Boolean))],parentNo=new Map(parents.map((p,i)=>[p,i]));
  const back=name=>[...(state.back.get(name)||new Map()).keys()].map(x=>byId.get(x)).filter(x=>x!==undefined);
  /* several definitions can share one id (the same name twice in a file), so an index is not enough to merge them */
  const poolBack={};for(const p of state.pools)poolBack[p.name]=back(p.name);
  write('defs',{files,parents,old:[...state.oldFiles].map(f=>fileNo.get(f)).filter(x=>x!==undefined),shared:[...state.sharedFiles].map(f=>fileNo.get(f)).filter(x=>x!==undefined),
    abilityFiles:state.abilityFiles.map(f=>fileNo.has(f)?fileNo.get(f):f),pools:state.pools.map(p=>({name:p.name,file:p.file,def:all.findIndex(d=>d.body===p.pool)})),poolBack,
    lc:[...state.lc].map(([k,v])=>[k,[...v]]),relics:[...state.relics].map(([k,v])=>[k,[...v]]),instances:[...state.instances].map(([k,v])=>[k,[...v].sort()]),
    name:all.map(d=>d.name),kind:all.map(d=>KINDS.indexOf(d.kind)).join(''),file:all.map(d=>fileNo.get(d.file)),parent:all.map(d=>d.parent?parentNo.get(d.parent):-1)});

  /* for a plain ability file: the character or servant whose config lists the ability (first match, as in skillOf), and the version: 1 Novaflare, 2 in the overworld */
  const owners=new Map();
  for(const e of state.ents)if(givesValues(e))for(const nova of [false,true]){
    const x=nova?novaView(e):e,cfg=x.config&&state.configs.get(x.config);if(!cfg)continue;
    for(const s of cfg.d.SkillAbilityList||[])for(const n of s.AbilityList||[])if(isNovaName(n)===nova&&!owners.has(n))owners.set(n,[e.key,nova?1:0]);
  }
  for(const e of state.ents){const v=overworldView(e);if(v)for(const n of abilitiesIn(state.configs.get(v.config).d))if(!owners.has(n)&&(state.defs.get(n)||[]).some(d=>!state.sharedFiles.has(d.file)))owners.set(n,[e.key,2])}
  /* names for inputs that hashes.json does not have: a config lists abilities and says where their inputs are read from
     (DynamicValues ReadInfo: Skill04, index 0), so a formula of an ability can say Skill04[0] also where no monster or
     Battle Event is on screen (paramMap). Only inputs the ability uses, and does not declare with a source itself */
  const listing=new Map(),list=(n,c,floats)=>{if(!listing.has(n))listing.set(n,new Map());listing.get(n).set(c,floats)};
  for(const [name,{d}] of state.configs){
    const names=new Set([...(d.SkillAbilityList||[]).flatMap(s=>s.AbilityList||[]),...(d.SkillList||[]).flatMap(s=>[s.EntryAbility,s.PrepareAbility]),...(d.AbilityList||[]).map(a=>typeof a==='string'?a:a&&a.Name)].filter(Boolean));
    for(const n of names)list(n,name,(d.DynamicValues||{}).Floats||{});
  }
  /* and abilities that tables add to an entity (Eidolons, traces, BattleEventConfig), which its pages list too */
  for(const e of state.ents)if(['Characters','Servants','Monsters','Battle Events'].includes(e.group))for(const x of e.group==='Characters'&&hasNova(e)?[e,novaView(e)]:[e]){
    const cfg=x.config&&state.configs.get(x.config);if(!cfg)continue;
    for(const g of abilityGroups(x).groups)for(const n of g.names)list(n,x.config,(cfg.d.DynamicValues||{}).Floats||{});
  }
  const hashesIn=(o,out)=>{
    if(Array.isArray(o))for(const x of o)hashesIn(x,out);
    else if(o&&typeof o==='object')for(const k in o){if(k==='DynamicHashes')for(const x of o[k]||[])out.add(x);else if(k==='Hash'&&typeof o[k]==='number')out.add(o[k]);else hashesIn(o[k],out)}
    return out;
  };
  const sourced=f=>f&&f.ReadInfo&&f.ReadInfo.Type&&f.ReadInfo.Type!=='None';
  const inputNames=a=>{
    const configs=listing.get(a.name);if(!configs)return null;
    const {DynamicValues,...body}=a.body,own=(DynamicValues||{}).Floats||{},names={},from=new Set();
    for(const n of hashesIn(body,new Set()))if(!state.names.has(n)&&!sourced(own[n])){
      const labels=new Set();for(const [c,floats] of configs)if(sourced(floats[n])){labels.add(inputLabel(floats[n].ReadInfo));from.add(c)}
      if(labels.size)names[n]=[...labels].join(' or ');
    }
    return from.size?{from:[...from][0],more:from.size-1||undefined,names}:null;
  };
  let namedInputs=0;
  /* The values of #ADF_1, #ADF_2, … (user, 2026-12-12: "do the replacement with #ADF_1 on hover everywhere"): #ADF_n is
     parameter n, counting from 1, of the table row that starts the ability: the ParamList of a stage buff (its
     InBattleBindingKey names the ability), of a Pure Fiction wave, of Currency Wars equipment, … The game's own files say so
     where a task fills one from a buff (SetDynamicValueByMazeBuffConfig: #ADF_1 = MazeBuffID 3113799, Index 1), and
     parameters fit the fields that read them (turns, stacks, chances: 244 of 251 turn counts, 39 and 35 when shifted by
     one). An ability without a row takes those of the one it is named after (…_Insert, …_Sub).
     Per ability: rows with the same list together, [table, IDs, list], in the table's order (levels rise); with more than
     ADF_MOST different lists only how far each parameter ranges. The same task type reads other names from a buff
     (buffParams: "ID|Index" -> its values, one per level) */
  const ADF=new Map(Array.from({length:20},(_,i)=>[stableHash('#ADF_'+(i+1)),i+1])),ADF_MOST=8,nums=l=>(l||[]).map(x=>Number(val(x)));
  const tableOf=r=>stem(r.__file||''),{startingRows,creatorOwners,creatorsIndex}=await imp('creators.js'),giving=startingRows(),buffLists=new Map();
  for(const list of Object.values(state.tables))for(const r of list)if(Array.isArray(r.ParamList)&&'InBattleBindingKey' in r&&r.ID!==undefined){if(!buffLists.has(r.ID))buffLists.set(r.ID,[]);buffLists.get(r.ID).push(nums(r.ParamList))}
  const usesADF=a=>{
    for(const n of hashesIn(a.body,new Set()))if(ADF.has(n))return true;
    return Object.keys((a.body.DynamicValues||{}).Floats||{}).some(k=>ADF.has(Number(k)))||/"#ADF_\d+"/.test(JSON.stringify(a.body));
  };
  const givenParams=a=>{
    if(!usesADF(a))return null;
    let name=a.name,list=giving.get(name);
    for(let i=name.lastIndexOf('_');!list&&i>0;i=name.lastIndexOf('_',i-1))if(giving.has(name.slice(0,i))){name=name.slice(0,i);list=giving.get(name)}
    list=(list||[]).filter(x=>x[3].length);if(!list.length)return null;
    return grouped(list,name===a.name?undefined:name);
  };
  const grouped=(list,of)=>{
    const groups=new Map();
    for(const [table,id,lv,p] of list){const k=table+'|'+p.join();if(!groups.has(k))groups.set(k,[table,[],p]);const ids=groups.get(k)[1],x=list.some(y=>y[0]===table&&y[1]===id&&y[2]!==lv)?id+' Lv. '+lv:id;if(!ids.includes(x))ids.push(x)}
    const all=[...groups.values()];
    if(all.length<=ADF_MOST)return {of,rows:all};
    const most=Math.max(...all.map(x=>x[2].length));
    return {of,count:list.length,tables:[...new Set(all.map(x=>x[0]))],range:Array.from({length:most},(_,i)=>{const v=all.map(x=>x[2][i]).filter(x=>x!==undefined);return [Math.min(...v),Math.max(...v)]})};
  };
  /* #BattleEvent_P1_ADF, …: the Battle Event's own ParamList (BattleEventConfig), by the index its config gives. Its page
     knows them (ownInputs); elsewhere, the Battle Events whose config or row lists the ability */
  const beGiving=new Map(),beAt=new Map();
  for(const e of state.ents)if(e.group==='Battle Events'&&e.cfgRow){
    const cfg=e.config&&state.configs.get(e.config),floats=cfg&&(cfg.d.DynamicValues||{}).Floats||{},at=Object.entries(floats).filter(([,f])=>sourced(f)&&f.ReadInfo.Type==='BattleEvent').map(([k,f])=>[Number(k),f.ReadInfo.Index||0]);
    if(!at.length)continue;
    for(const g of abilityGroups(e).groups)for(const n of g.names){
      if(!beGiving.has(n)){beGiving.set(n,[]);beAt.set(n,new Map())}
      beGiving.get(n).push([tableOf(e.cfgRow)||'BattleEventConfig',e.id,undefined,nums(e.cfgRow.ParamList)]);
      /* a hash two configs read from different places is left out */
      for(const [h,i] of at){const m=beAt.get(n);m.set(h,m.has(h)&&m.get(h)!==i?null:i)}
    }
  }
  const beParams=a=>{
    const list=(beGiving.get(a.name)||[]).filter(x=>x[3].length);if(!list.length)return null;
    const used=hashesIn(a.body,new Set()),at=[...beAt.get(a.name)].filter(([h,i])=>i!==null&&used.has(h));if(!at.length)return null;
    return {at:Object.fromEntries(at),...grouped(list)};
  };
  const buffReads=(o,out)=>{
    if(Array.isArray(o))for(const x of o)buffReads(x,out);
    else if(o&&typeof o==='object'){
      if(typeof o.MazeBuffID==='number'&&typeof o.Index==='number'){const l=buffLists.get(o.MazeBuffID),v=l&&l.map(p=>p[o.Index-1]).filter(x=>x!==undefined);if(v&&v.length)out[o.MazeBuffID+'|'+o.Index]=v}
      for(const k in o)buffReads(o[k],out);
    }
    return out;
  };
  let adfCount=0,beCount=0;
  /* the in-battle status a modifier shows in game, by ModifierName: MonsterStatusConfig, AvatarStatusConfig, StatusConfig
     (everything else: stages, modes, Currency Wars, Battle Events). The three name different modifiers; the first row of
     a name counts. Each definition file carries its modifiers' statuses, so the abilities tab needs no status table
     (user, 2026-12-12: show every modifier's description, in every part of the site) */
  const STATUS_FIELDS=['StatusID','StatusName','StatusDesc','StatusType','StatusEffect','StatusIconPath','CanDispel','ReadParamList'];
  const statusOf=new Map();
  for(const kind of ['monsterStatus','avatarStatus','status'])for(const r of state.tables[kind]||[])if(r.ModifierName&&!statusOf.has(r.ModifierName)){
    const o={table:stem(r.__file||'').replace(/^[0-9a-f]{8}-/,''),kind};for(const f of STATUS_FIELDS)if(r[f]!==undefined)o[f]=r[f];statusOf.set(r.ModifierName,o);
  }
  /* the settings that hold in every fight (core/battlerules.js) */
  {const x=(await imp('battlerules.js')).battleRules(statusOf);write('rules',x);writeText('rules',x||{});
    if(x){const odd=[...x.immune,...x.ignores,...x.removes,...(x.preview||[])].filter(y=>y.unread).map(y=>y.mark||y.element);if(odd.length)log('warning: GameCoreConstValue: not read, the page Battle Rules says so: '+odd.join(', '))}}
  /* the names that the game's program looks for itself, and what uses them (core/codenames.js) */
  {const x=(await imp('codenames.js')).codeNames();write('codenames',x);
    const odd=x?[...x.groups.flatMap(g=>[{unread:g.unread,at:g.set},...g.list.map(y=>({...y,at:g.set+'.'+y.key}))]),...x.single.map(y=>({...y,at:y.set})),...x.reports.map(r=>({...r,at:r.type})),...(x.calls||[]).map(c=>({...c,at:'call '+c.no}))].filter(y=>y.unread).map(y=>y.at):[];
    if(odd.length||x&&!x.calls)log('warning: GameCoreConstValue: not read, the page Names for the Code says so: '+(odd.join(', ')||'ModifierCustomEvents'))}
  /* the settings of the whole game, with what they are for (core/constants.js) */
  {const x=(await imp('constants.js')).constantsPage();write('constants',x);writeText('constants',x||{});
    const all=x?x.groups.flatMap(g=>g.parts.flatMap(p=>p.list)):[],without=all.filter(y=>y.untexted).map(y=>y.name),odd=all.filter(y=>y.unread!==undefined).map(y=>y.name);
    if(without.length)log('ConstValueCommon: settings without a text, which the page Constants shows with the ones that their names are most like: '+without.join(', '));
    if(odd.length)log('warning: ConstValueCommon: not read, the page Constants says so: '+odd.join(', '));
    const t=x&&x.traces;if(t&&!t.by.length)log('warning: AvatarSkillTreeConfig: the Trace points not read, the page Constants says so');
    else if(t&&t.none.length)log('AvatarSkillTreeConfig: characters without a Trace that levels up a skill, which the page Constants lists: '+t.none.join(', '))}
  /* the points that a fight counts (core/battlescore.js) */
  {const x=(await imp('battlescore.js')).scoring();write('scoring',x);writeText('scoring',x||{})}
  /* what enemies do on their turns (core/aiscan.js): a piece for each enemy, one for all with the same; the texts, only names of effects, of all
     in one file. aiAt: entry -> piece */
  const aiAt=new Map();
  {const made=new Map(),names={},{byPoints}=await imp('autoplay.js');
    /* a battle event's config can name a file like an enemy's, too (one does in 4.8, the Engine of Creation of the fight with Cocolia: 60005) */
    for(const e of state.ents)if(e.group==='Battle Events'){const c=e.config&&state.configs.get(e.config),p=c&&c.d.AIPath,f=p&&state.ai.get(stem(p));if(f&&!byPoints(f.d))e.aiPath=p}
    for(const e of state.ents)if(e.group==='Monsters'||e.aiPath){
      const p=aiPiece(e,statusOf);if(!p)continue;const k=JSON.stringify(p);
      if(!made.has(k)){made.set(k,made.size);write('ai/'+made.get(k),p);Object.assign(names,p.names)}
      aiAt.set(e,made.get(k));
    }
    if(made.size)writeText('ainames',names);
  }
  /* which entries have each definition. listedBy: definition -> number of the entry -> version, by the Abilities tabs; namedBy: name -> the same, only by what a config or a table
     names, not by the file. version: the one that has it, where the one that the entry's page starts with does not (Novaflare or not, On-Field or Off-Field, a monster's variant) */
  const versionsOf=e=>{
    if(e.group==='Characters'&&hasNova(e)){const both=[[novaView(e),true],[e,false]];return e.sub==='Trial'?both.reverse():both}
    if(e.group==='Monsters'){const own=new Map();for(const r of [e.row,...e.variants]){const k=(r.AbilityNameList||[]).join();if(!own.has(k))own.set(k,[{...e,row:r},r.MonsterID])}return [...own.values()]}
    return hasVersions(e)?e.cw.versions.map(v=>[cwView(e,v,e.cw.stars[0]||1),v]):[[e]];
  };
  const statusRows=['monsterStatus','avatarStatus','status'].flatMap(k=>state.tables[k]||[]),listedBy=new Map(),namedBy=new Map();
  const listDefs=(e,i)=>{
    const note=(g,version)=>{
      /* a listed name opens its first definition */
      const named=g.groups.flatMap(x=>x.names).map(name=>(state.defs.get(name)||[])[0]).filter(Boolean);
      for(const d of [...named,...g.mods,...g.templates]){if(!listedBy.has(d))listedBy.set(d,new Map());const by=listedBy.get(d);if(!by.has(i))by.set(i,version)}
      for(const name of g.groups.flatMap(x=>x.unnamed?[]:x.names)){if(!namedBy.has(name))namedBy.set(name,new Map());const by=namedBy.get(name);if(!by.has(i))by.set(i,version)}
    };
    versionsOf(e).forEach(([v,version],n)=>{note(abilityGroups(v),n?version:undefined);/* what it has in the overworld, on the same tab */const w=overworldView(v);if(w)note(abilityGroups(w),n?version:undefined)});
  };
  state.ents.forEach((e,i)=>{if(!['Items','Mechanics','Ability files'].includes(e.group))listDefs(e,i)});
  /* the entries of Simulated and Divergent Universe by their place in an index of their own: -1 is the first (ui/search.js). They are added to the
     others, and take no place of theirs: the nearest that list or mention it are looked for among the others alone, and on the way there among these */
  if(uni)uniFiles.list.forEach((e,i)=>{if(e.detail.abilities)listDefs({group:'Universe',key:'Universe:'+e.kind+':'+e.id,id:e.id,un:{kind:e.kind,abilities:e.detail.abilities},row:{}},-1-i)});
  /* who creates each battle event (core/creators.js): the steps in which they join a fight go by it, too */
  const ownersFor=creatorOwners(giving,namedBy);
  /* what characters, memosprites and battle events do on autoplay (core/autoplay.js): a piece for each, one for all with the same, and one for all of it: the
     order of the Ultimates, the tags, the start of a fight. autoAt: entry -> [its piece, that of its Novaflare version]; of a Currency Wars character or
     servant that of its On-Field version, or {star: piece} where the stars differ (none do in 4.8); backAt: the Battle Event of its Off-Field version, if
     that one has a piece */
  const autoAt=new Map(),backAt=new Map();
  {const {autoPiece,autoIndex,autoViews}=await imp('autoplay.js'),made=new Map(),names={},list=[],votes=new Map();
    const keep=p=>{const k=JSON.stringify(p);if(!made.has(k)){made.set(k,made.size);write('auto/'+made.get(k),p);Object.assign(names,p.names)}return made.get(k)};
    for(const e of state.ents)if(['Characters','Servants','Battle Events'].includes(e.group)){
      const p=autoPiece(e,statusOf);if(!p)continue;const v=hasNova(e)?novaView(e):e,q=v===e?null:autoPiece(v,statusOf);
      autoAt.set(e,[keep(p),q?keep(q):undefined]);list.push([e,p,q]);
    }
    /* cwHas: ability -> the entries of Currency Wars that have it On-Field; a modifier without an ability of its own belongs to those whose abilities
       mention it, first the ones in its file, as two files can have one of the same name */
    const cwHas=new Map(),abilitiesOf=d=>{
      const out=new Set(),seen=new Set(),go=x=>{
        if(seen.has(x))return;seen.add(x);const ab=x.kind==='ability'?x.name:x.parent;if(ab){out.add(ab);return}
        const by=[...(state.back.get(x.name)||new Map()).values()],near=by.filter(y=>y.file===x.file);(near.length?near:by).forEach(go);
      };go(d);return [...out];
    },cwOf=d=>[...new Set(abilitiesOf(d).flatMap(n=>[...cwHas.get(n)||[]]))];
    /* the Bond, Plot Armor and so on of Currency Wars that starts an ability, and the name of the version of the Bond that does */
    const startsOf=d=>{const l=abilitiesOf(d);return state.ents.flatMap(e=>e.cw&&e.cw.kind?(e.cw.abilities||[]).filter(a=>[a.name,...a.more].some(n=>l.includes(n))).map(a=>({key:e.key,of:a.of,name:a.of?((state.tables.cwSubTrait||[]).find(x=>x.ID===a.of)||{}).SubTraitName:undefined})):[])};
    const plotOf=new Map(state.ents.flatMap(e=>e.cw&&e.cw.plot?(e.cw.abilities||[]).flatMap(a=>[a.name,...a.more].map(n=>[n,e.id])):[]));
    for(const e of state.ents)if(hasVersions(e)){
      const of=autoViews(e).map(v=>[v.cwv.star,v,autoPiece(v,statusOf)]).filter(x=>x[2]);if(!of.length)continue;
      const no=of.map(([star,,p])=>[star,keep(p)]);autoAt.set(e,[no.every(x=>x[1]===no[0][1])?no[0][1]:Object.fromEntries(no)]);list.push([of[0][1],of[0][2]]);
      for(const n of new Set(of.flatMap(([,v])=>abilityGroups(v).groups.flatMap(g=>g.event?[]:g.names)))){if(!cwHas.has(n))cwHas.set(n,new Set());cwHas.get(n).add(e.key)}
    }
    for(const e of state.ents)if(hasVersions(e)&&e.cw.versions.includes('Back')){const id=offFieldEvent(e),be=id&&state.ents.find(x=>x.group==='Battle Events'&&x.id===id);if(be&&autoAt.has(be))backAt.set(e,id)}
    /* whose abilities a file has: the entry whose config lists the most of them, as a config can also list one of another's file (Archer's one of Rin
       Tohsaka's); only: the version that has them, where just one of the two does */
    for(const g of ['Characters','Servants','Monsters','Battle Events'])for(const e of state.ents)if(e.group===g)for(const x of hasNova(e)?[e,novaView(e)]:[e]){
      const cfg=x.config&&state.configs.get(x.config);if(!cfg)continue;
      for(const n of [...(cfg.d.SkillAbilityList||[]).flatMap(s=>s.AbilityList||[]),...(cfg.d.SkillList||[]).map(s=>s.EntryAbility)])for(const d of state.defs.get(n)||[]){if(!votes.has(d.file))votes.set(d.file,new Map());const m=votes.get(d.file),v=m.get(e)||{e,n:0,of:new Set()};m.set(e,v);v.n++;v.of.add(x===e?'Normal':'Novaflare')}
    }
    const whose=new Map([...votes].map(([f,m])=>{const {e,of}=[...m.values()].reduce((a,b)=>b.n>a.n?b:a);return [f,{e,only:hasNova(e)&&of.size===1?[...of][0]:undefined}]}));
    if(list.length){const x=autoIndex(list,all,giving,d=>({...whose.get(d.file),cw:cwOf(d),plot:plotOf.get(d.kind==='ability'?d.name:d.parent)}),startsOf,ownersFor);write('autoplay',x);writeText('autoplay',x);writeText('autonames',names);log(`  autoplay: ${list.length} entries in ${made.size} pieces, ${x.ultras.length} Ultimates, ${Object.keys(x.tags).length} tags, ${Object.keys(x.joins).length} battle events with what creates them`)}
  }
  {const x=creatorsIndex(giving,ownersFor);write('creators',x);writeText('creators',x);log(`  creators: ${Object.keys(x).length} battle events`)}
  perFile.forEach((list,n)=>{
    const names=[...new Set(list.map(i=>all[i].name))],bodies=list.map(i=>all[i].body),own={},links={},status={},inputs={},adf={},be={},buffParams=buffReads(list.filter(i=>!all[i].parent).map(i=>all[i].body),{});
    for(const name of names){const b=back(name);if(b.length)links[name]=b}
    for(const name of new Set(list.flatMap(i=>[all[i].name,all[i].parent])))if(owners.has(name))own[name]=owners.get(name);
    for(const i of list)if(all[i].kind==='modifier'&&statusOf.has(all[i].name))status[all[i].name]=statusOf.get(all[i].name);
    for(const i of list)if(all[i].kind==='ability'&&!inputs[all[i].name]){const x=inputNames(all[i]);if(x){inputs[all[i].name]=x;namedInputs+=Object.keys(x.names).length}}
    for(const i of list)if(all[i].kind==='ability'&&!adf[all[i].name]){const x=givenParams(all[i]);if(x){adf[all[i].name]=x;adfCount++}}
    for(const i of list)if(all[i].kind==='ability'&&!be[all[i].name]){const x=beParams(all[i]);if(x){be[all[i].name]=x;beCount++}}
    const hasStatus=Object.keys(status).length>0;
    write('def/'+n,{bodies,back:links,owners:own,inputs:Object.keys(inputs).length?inputs:undefined,adf:Object.keys(adf).length?adf:undefined,be:Object.keys(be).length?be:undefined,buffParams:Object.keys(buffParams).length?buffParams:undefined,status:hasStatus?status:undefined});writeText('def/'+n,hasStatus?[bodies,status]:bodies);
  });
  log(`  inputs named by the configs that list their ability: ${namedInputs}; abilities with values for #ADF_n: ${adfCount}, for #BattleEvent_Pn_ADF: ${beCount}`);

  const configs=[...state.configs];
  configs.forEach(([,c],n)=>write('config/'+n,c.d));
  write('names',Object.fromEntries(state.names));
  write('enums',[...state.enums].map(([n,m])=>[n,[...m]]));

  /* whole-data scans: one monster would need dozens of files, "created by" all of them */
  /* m is missing when there was no monster to scan (a data folder without enemies) */
  const drop=m=>[...m||[]].filter(([,v])=>v.length);
  const monsters=state.ents.filter(e=>e.group==='Monsters');
  for(const e of monsters){hpChanges(e);sharedHP(e);ownCorrosion(e);monsterEventInfo(e);monsterCharacters(e)}
  characterGivers(0);const cg=state.idx.get('characterGivers');
  const defsOf=c=>[...c.defs].map(([k,v])=>[k,[...v].map(d=>defNo.get(d))]),monstersOf=c=>[...c.monsters].map(([k,v])=>[k,v.map(x=>[x.en.key,x.chains])]);
  write('scans',{hpChanges:drop(state.idx.get('hpChanges')),sharedHP:drop(state.idx.get('sharedHP')),ownCorrosion:drop(state.idx.get('ownCorrosion')),corrosionStops:corrosionStops(),elationDebt:elationDebt(),monsterEvents:drop(state.idx.get('monsterEvents')),monsterCharacters:drop(state.idx.get('monsterCharacters')),
    characterDefs:defsOf(cg),characterMonsters:monstersOf(cg)});

  /* entities: what the sidebar needs, plus where the rest of each one lives */
  const at=r=>rowAt.get(r),icon=e=>{const r=e.row||{},t=e.template;return e.icon||(e.group==='Monsters'?t&&(t.RoundIconPath||t.IconPath):r.AvatarSideIconPath||r.DefaultAvatarHeadIconPath||r.HeadIcon||r.ThumbnailPath||r.SetIconPath)||undefined};
  /* skills, for search: ID, name, trigger, table, and the entries whose pages show the skill (a character's page also
     shows its memosprites' skills, so the character counts too). A monster counts for the skills of all its variants. */
  const SKILL_KIND={Characters:'avatarSkill',Servants:'servantSkill','Battle Events':'beSkill','Light Cones':'equipSkill','Skill pools':'commonSkill'};
  const skillOwners=new Map(),skillIds=state.ents.map(()=>new Set());
  state.ents.forEach((e,i)=>{
    const add=(kind,id)=>{const k=kind+'|'+id;if(!skillOwners.has(k))skillOwners.set(k,new Set());skillOwners.get(k).add(i);skillIds[i].add(id)};
    if(e.group==='Monsters'){for(const v of e.variants)for(const id of v.SkillList||[])add('monsterSkill',id);return}
    const kind=SKILL_KIND[e.group];if(!kind)return;
    for(const v of e.group==='Characters'&&hasNova(e)?[e,novaView(e)]:[e])for(const r of skillRows(v))add(kind,r.SkillID);
    if(e.group==='Characters')for(const x of linkedEntities(e))if(SKILL_KIND[x.en.group])for(const r of skillRows(x.en))add(SKILL_KIND[x.en.group],r.SkillID);
  });
  const skillFiles=[],skillFileNo=new Map(),skills=[],skillSource=[];
  for(const kind of [...Object.values(SKILL_KIND),'monsterSkill']){
    const seen=new Set();
    for(const r of state.tables[kind]||[]){
      if(seen.has(r.SkillID))continue;seen.add(r.SkillID);
      const f=stem(r.__file||'');if(!skillFileNo.has(f)){skillFileNo.set(f,skillFiles.length);skillFiles.push(f)}
      skills.push([r.SkillID,skillFileNo.get(f),r.SkillTriggerKey||'',gameName(r.SkillName)||'',[...(skillOwners.get(kind+'|'+r.SkillID)||[])]]);skillSource.push(r);
    }
  }
  write('skills',{files:skillFiles,list:skills});

  /* status effects, for search: ID, table, type, whether it can be dispelled, its modifier (the number of the definition; the name, where it has
     none) and the entries whose Abilities tab lists that modifier, each as [entry, definition to open, version]. version: the one that has it, where
     the one the entry's page starts with does not (Novaflare or not, On-Field or Off-Field, a monster's variant). Where no entry lists it, as one in a
     file for all (GlobalModifier_…) or one without a definition (made from a template, or a status that another modifier shows): the entries that
     list what mentions it, at that; where none does, what mentions that, and so on. ways: for these, the definitions in between, by the one to open.
     icon: the number of its icon in icons, one for each effect (user, 2027-01-02: "Status Effects in advanced search results to show icons like they do in viewer") */
  const statusFiles=[...new Set(statusRows.map(r=>stem(r.__file||'')))],statusIcons=new Map();
  for(const r of statusRows){const p=r.StatusIconPath||'';gatherImages(p);if(!statusIcons.has(p))statusIcons.set(p,statusIcons.size)}
  write('statuses',{files:statusFiles,icons:[...statusIcons.keys()],icon:statusRows.map(r=>statusIcons.get(r.StatusIconPath||'')),list:statusRows.map(r=>{
    const defs=(state.defs.get(r.ModifierName)||[]).filter(d=>d.kind==='modifier'),by=new Map();
    const ways={},seen=new Set([r.ModifierName]);let found=[false,false];
    const add=(d,way)=>{const l=[...listedBy.get(d)||[]].filter(([i])=>!found[+(i<0)]),no=defNo.get(d);for(const [i,version] of l)if(!by.has(i))by.set(i,[i,no,version]);if(l.length&&way.length&&!ways[no])ways[no]=way};
    /* what one step brought: enough of the others (0), or of these entries (1) */
    const done=()=>{const l=[...by.keys()];found=[l.some(i=>i>=0),l.some(i=>i<0)]};
    defs.forEach(d=>add(d,[]));done();
    for(let level=[[r.ModifierName,[]]];!found[0]&&level.length;){
      const next=[];
      for(const [name,way] of level)for(const d of (state.back.get(name)||new Map()).values()){
        add(d,way);if(!seen.has(d.name)){seen.add(d.name);next.push([d.name,[defNo.get(d),...way]])}
      }
      done();level=next;
    }
    return [r.StatusID,statusFiles.indexOf(stem(r.__file||'')),r.StatusType||'',r.CanDispel?1:0,defs.length?defNo.get(defs[0]):r.ModifierName||'',[...by.values()].sort((a,b)=>(a[0]<0)-(b[0]<0)||Math.abs(a[0])-Math.abs(b[0])).map(x=>x[2]===undefined?x.slice(0,2):x),...(Object.keys(ways).length?[ways]:[])];
  })});

  const search=[];
  const entities=state.ents.map((e,i)=>{
    search.push([e.search,e.files,[...skillIds[i]].join(' ')].filter(Boolean).join(' '));
    const o={group:e.group,id:e.id,label:e.label,sub:e.sub||undefined,name:e.name,prefix:e.prefix,config:e.config||undefined,overworld:e.overworld,overworldNova:e.overworldNova,overworldOf:e.overworldOf,skillId:e.skillId,score:e.score||undefined,hidden:e.hidden||undefined,icon:icon(e),cw:e.cw,lore:loreAt.get(e),ai:aiAt.get(e),aiPath:e.aiPath,auto:(autoAt.get(e)||[])[0],autoNova:(autoAt.get(e)||[])[1],autoBack:backAt.get(e),kept:keptFrom((e.row||{}).__file||e.file)};
    if(e.file)o.file=fileNo.has(e.file)?fileNo.get(e.file):e.file;
    if(e.group==='Battle Events'){o.cfgRow=at(e.cfgRow);o.dataRow=at(e.dataRow)}
    else if(e.group==='Monsters'){o.template=at(e.template);o.variants=e.variants.map(r=>at(r)[1]);o.ids=e.variants.map(r=>r.MonsterID)}
    else if(e.row)o.row=at(e.row);
    return o;
  });
  write('search',search);

  /* names in every language: the entries' (made by the same code, with that language's TextMap) and the skills' */
  /* a Currency Wars entry's subtitle is game text too (its type: Diamond, Hacking Component, …), so it comes as [label, sub] */
  const names=()=>{const label=new Map(state.ents.map(e=>[e.key,e.cw&&e.sub?[e.label,e.sub]:e.label]));return [entities.map(e=>label.get(e.group+':'+e.id)??e.label),skillSource.map(r=>gameName(r.SkillName)||'')]};
  const writeNames=l=>{
    const [labels,skillNames]=names();write(`text/${l}/labels`,{entries:labels,itemCats:index?items.categoryNames(index.cats):[]});write(`text/${l}/skills`,skillNames);
    write(`text/${l}/statuses`,{names:statusRows.map(r=>gameName(r.StatusName)||''),effects:statusRows.map(r=>gameName(r.StatusEffect)||'')});
    if(index){write(`text/${l}/items`,items.itemNames(itemList,index));write(`text/${l}/itemtexts`,items.itemTexts(itemList))}
    if(uni){write(`text/${l}/universe/index`,universeNames(uni,uniFiles));write(`text/${l}/universe/words`,universeWords(uniFiles))}
  };
  writeNames(lang);

  /* Per language, every term in the tooltip lists with the underlined strings that stand for it in that language's
     text: text/<lang>/aliases, term ID → {name, aliases (most used first)}. The page looks there when its matching
     rules (core/terms.js) place no term for an underline, and loads the file only then.
     An underline stands for a term when the rules say so. In other languages it also does when it lines up with the
     default language's version of the same text: as many underlines, one phrase (once or repeated) that no rule
     places, and exactly one term the default language matched and this one did not (French "guérit" where English
     underlines "reinstates"). Such a phrase is kept for that term only when it lines up in at least half of the texts
     that list the term and underline the phrase without a rule placing it, so a phrase a translation underlines on its
     own (Portuguese "Dano Contínuo", in 74 texts) is not taken from the two where it happens to line up. The texts of
     Currency Wars, of Simulated and Divergent Universe and all others are counted apart (part), as their wordings
     differ: half of one part is enough. Repeated, an alias found in one text can settle another (Indonesian "Suhu"
     stands next to "memperbaiki"). */
  const {termsFor,aliasKey,termList}=await imp('terms.js'),{noWrapTags,noRuby}=await imp('text.js');
  const termRows=new Map((state.tables.extraEffect||[]).map(r=>[r.ExtraEffectID,r]));
  const listOf=(kind,f)=>kind==='guideTag'?'EffectID':termList(f);
  /* every text that lists terms: its text key, the term IDs and the part of the game */
  const termTexts=[],partOf=(kind,r)=>/^cw/.test(kind)||/^GridFight/.test(stem(r.__file))?'cw':'';
  {const seen=new Set();
   for(const [kind,list] of Object.entries(state.tables))for(const r of list)for(const [f,v] of Object.entries(r)){
     const ids=r[listOf(kind,f)];if(!Array.isArray(ids)||!ids.length)continue;
     const key=v&&typeof v==='object'&&'Hash' in v?String(v.Hash):typeof v==='string'&&v.length<=100&&/^[A-Za-z][\w-]*$/.test(v)?v:null;if(!key)continue;
     const k=key+'|'+ids.join(',');if(!seen.has(k)){seen.add(k);termTexts.push({key,ids,k,part:partOf(kind,r)})}
   }
   /* an enemy variant's own description of a skill, with the terms of the skill (entities.js withOverride) */
   for(const e of monsters)for(const v of e.variants)if((v.OverrideSkillParams||[]).some(o=>Object.values(o).some(x=>isObj(x)&&'Hash' in x)))for(const r of skillRows({...e,row:v})){
     const ids=r[termList('SkillDesc')]||[];if(!r.BaseSkillDesc||!ids.length)continue;
     const key=String(r.SkillDesc.Hash),k=key+'|'+ids.join(',');if(!seen.has(k)){seen.add(k);termTexts.push({key,ids,k,part:''})}
   }
   /* and those of Simulated and Divergent Universe, whose terms are in other rows than the texts */
   if(uni)for(const {text,terms:ids} of textsWithTerms(uniFiles.pieces)){const key=String(text.Hash),k=key+'|'+ids.join(',');if(!seen.has(k)){seen.add(k);termTexts.push({key,ids,k,part:'universe'})}}}
  const lookup=(map,key)=>{if(/^-?\d+$/.test(key))return map[key];if(!keyHash.has(key))keyHash.set(key,String(xxh64(key)));return map[keyHash.get(key)]};
  /* the underlined phrases as the page shows them, in order, without those with an icon, which stand for linked skills, and empty ones */
  const underlines=raw=>[...noWrapTags(String(raw)).replace(/\{NICKNAME\}/g,'Trailblazer').replace(/<\/?(color|unbreak|i|b|size)(=[^>]*)?>/gi,'')
    .matchAll(/<u>([\s\S]*?)<\/u>/gi)].filter(m=>!/<icon\b/i.test(m[1])).map(m=>noRuby(m[1]).replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim()).filter(p=>aliasKey(p));
  const termNames=ids=>ids.map(id=>{const r=termRows.get(id);return {id,name:(r&&gameName(r.ExtraEffectName))||'Term '+id}});
  /* the texts with underlines in one language (copies of one text once, when distinct): phrases and the terms the
     rules place for each */
  const placed=(map,distinct)=>{const out=[],seen=new Set();
    for(const x of termTexts){
      const raw=lookup(map,x.key);if(typeof raw!=='string'||!/<u>/i.test(raw))continue;
      if(distinct){const d=raw+'|'+x.ids.join(',');if(seen.has(d))continue;seen.add(d)}
      const terms=termNames(x.ids),ps=underlines(raw);if(!ps.length)continue;
      out.push({x,ps,keys:ps.map(aliasKey),rule:ps.map(p=>termsFor(p,terms).map(t=>t.id)),strict:ps.map(p=>termsFor(p,terms,true).map(t=>t.id))});
    }
    return out};
  /* the default language's matched terms per text, to line the other languages up with */
  const reference=new Map();
  /* how many underlines matched each term */
  const perTerm=lists=>{const m=new Map();for(const ids of lists)for(const id of ids)m.set(id,(m.get(id)||0)+1);return m};
  for(const t of placed(textmap,false)){const got=new Set(t.rule.flat());if(got.size)reference.set(t.x.k,{got,count:t.ps.length,per:perTerm(t.rule)})}
  const writeAliases=(l,map)=>{
    const texts=placed(map,true);
    /* a phrase that is exactly another term's name is that keyword, not a different wording of this one */
    const names=new Set([...termRows.values()].map(r=>aliasKey(gameName(r.ExtraEffectName)||'')).filter(Boolean));
    /* phrase (aliasKey) → the terms it lined up with */
    const lined=new Map();
    const place=(t,i)=>{if(t.rule[i].length)return t.rule[i];const s=lined.get(t.keys[i]);return s?t.x.ids.filter(id=>s.has(id)):[]};
    for(let pass=0;pass<3&&l!==lang;pass++){
      const support=new Map(),applies=new Map(),add=(m,a)=>m.set(a,(m.get(a)||0)+1);
      for(const t of texts){
        const matched=new Set(),open=new Set();
        t.ps.forEach((p,i)=>{const ids=place(t,i);if(ids.length)ids.forEach(id=>matched.add(id));else open.add(t.keys[i])});
        for(const k of open)for(const id of t.x.ids)add(applies,k+'\n'+id+'\n'+t.x.part);
        const ref=reference.get(t.x.k);if(!ref||open.size!==1||t.ps.length!==ref.count)continue;
        const left=[...ref.got].filter(id=>!matched.has(id)),[k]=open;if(left.length!==1||names.has(k))continue;
        /* every other term underlined as often as in the default language: otherwise the phrase may stand for one of
           those (Russian drops "Khaslana's" from one underline, so Khaslana's term is left over, while the open phrase
           "доп. ударов" is the second of two Additional DMG underlines) */
        const per=perTerm(t.ps.map((p,i)=>place(t,i)));
        if([...new Set([...ref.per.keys(),...per.keys()])].every(id=>id===left[0]||(ref.per.get(id)||0)===(per.get(id)||0)))add(support,k+'\n'+left[0]+'\n'+t.x.part);
      }
      let added=0;
      for(const [a,n] of support)if(n*2>=applies.get(a)){
        const [k,id]=a.split('\n');if(!lined.has(k))lined.set(k,new Set());
        if(!lined.get(k).has(Number(id))){lined.get(k).add(Number(id));added++}
      }
      if(!added)break;
    }
    /* every term in the tooltip lists, with its underlined strings, most used first. A string the rules gave a term
       only because its text lists nothing closer is left out: the page would carry it to texts where the rules find
       it closer to other terms */
    const tally=new Map();for(const x of termTexts)for(const id of x.ids)if(!tally.has(id))tally.set(id,new Map());
    for(const t of texts)t.ps.forEach((p,i)=>{for(const id of t.rule[i].length?t.strict[i]:place(t,i)){const m=tally.get(id);m.set(p,(m.get(p)||0)+1)}});
    const out={};let used=0;
    for(const [id,m] of [...tally].sort((a,b)=>a[0]-b[0])){
      const r=termRows.get(id);if(m.size)used++;
      out[id]={name:(r&&gameName(r.ExtraEffectName))||'',aliases:[...m].sort((a,b)=>b[1]-a[1]).map(([p])=>p)};
    }
    write(`text/${l}/aliases`,out);
    return `${tally.size} terms, ${used} with underlined strings, ${[...lined.values()].reduce((n,s)=>n+s.size,0)} lined up with ${lang}`;
  };
  log(`  term aliases in ${lang}: ${writeAliases(lang,textmap)}`);
  for(const l of languages.slice(1)){
    const t1=Date.now(),map={};
    for(const f of textFiles.get(l))try{addTexts(map,f,parseGame(fs.readFileSync(path.join(config.dataDir,f),'utf8')))}catch(e){failed.push(f+': '+e.message)}
    Object.assign(map,oldTexts[l]);fillIn(map);
    for(const c of chunks)write(`text/${l}/${c.name}`,pick(c.keys,map));
    const saved={textmap:state.textmap,ents:state.ents,idx:state.idx,lc:state.lc,relics:state.relics,sel:state.sel};
    state.textmap=map;state.idx=new Map();buildEntities();writeNames(l);const aliases=writeAliases(l,map);Object.assign(state,saved);
    /* free this language before reading the next (only possible when node runs with --expose-gc, as the npm scripts do) */
    globalThis.gc?.();
    log(`  text in ${l}: ${Object.keys(map).length} strings, term aliases: ${aliases}, ${((Date.now()-t1)/1000).toFixed(1)} s`);
  }

  /* last, as the icons in the texts of every language belong to both: what the page starts with, and the pictures that the data mentions */
  const icons=new Map([...textIcons].filter(([,p])=>p).sort(([a],[b])=>a<b?-1:1)),unknownIcons=[...textIcons.keys()].filter(n=>!icons.has(n)).sort();
  if(textIcons.size)log(`  icons in texts: ${textIcons.size}`+(unknownIcons.length?`, without a picture's path in TextSpriteConfig: ${unknownIcons.join(', ')}`:''));
  write('boot',{language:lang,languages,textIcons:icons.size?Object.fromEntries(icons):undefined,counts,items:index?{cats:index.cats}:undefined,endgameTables:endgameTables.length?endgameTables:undefined,auto:autoAt.size>0||undefined,universe:uni?{count:uniFiles.list.length,modes:uni.modes.length,kinds:uniFiles.kinds}:undefined,entities,configs:configs.map(([n,c])=>[n,c.path]),defCount:all.length,fileCount:files.length,built:new Date().toISOString(),skipped,failed});
  write('imagepaths',[...images].sort());
  write('itemimagepaths',[...itemPictures].filter(p=>!images.has(p)).sort());

  /* nothing is published unless every file written is still there */
  const found=walk(tmp,()=>true).length;
  if(found!==count)throw Error(`wrote ${count} files, but ${found} are in ${tmp}`);
  const final=path.join(config.outDir,id);
  fs.rmSync(final,{recursive:true,force:true});fs.renameSync(tmp,final);
  /* replaced in one step, so the server never sends half of it */
  const next=path.join(config.outDir,'current.json.'+process.pid);
  fs.writeFileSync(next,JSON.stringify({build:id}));fs.renameSync(next,path.join(config.outDir,'current.json'));
  /* older builds and what interrupted builds left behind; with the lock held, no other build is running */
  for(const d of fs.readdirSync(config.outDir))if(/^[0-9a-f]{12}(\.\d+)?(\.tmp)?$|^current\.json\.\d+$/.test(d)&&d!==id)fs.rmSync(path.join(config.outDir,d),{recursive:true,force:true});
  log(`built ${id}: ${count} files, ${(bytes/1e6).toFixed(1)} MB, ${all.length} definitions, ${state.ents.length} entities, ${((Date.now()-t0)/1000).toFixed(1)} s`);
  if(failed.length)log('failed:\n  '+failed.join('\n  '));
  return id;
}

/* which of the images the data mentions exist: {path without extension: file}; matched without regard to case or extension.
   items: those of the items alone, which the site asks for with the items */
export function imageManifest(){
  const cur=current();if(!cur)return {};
  const paths=name=>JSON.parse(fs.readFileSync(path.join(config.outDir,cur.build,name+'.json'),'utf8')).map(p=>p.replace(IMAGE,''));
  const itemsOnly=new Set(paths('itemimagepaths')),wanted=new Set([...paths('imagepaths'),...itemsOnly]);
  const files={},items={};
  for(const f of walk(config.imageDir,n=>IMAGE.test(n))){
    /* the folder may be SpriteOutput's parent, SpriteOutput itself, or anything above */
    const parts=f.toLowerCase().replace(IMAGE,'').split('/');
    for(let i=0;i<=parts.length;i++){
      const k=i<parts.length?parts.slice(i).join('/'):'spriteoutput/'+parts.join('/');
      if(wanted.has(k)){const out=itemsOnly.has(k)?items:files;if(!out[k]||/\.webp$/i.test(f))out[k]=f;break}
    }
  }
  return {wanted:wanted.size,found:Object.keys(files).length+Object.keys(items).length,files,items};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{await buildData(console.log,{force:process.argv.includes('--force')})}catch(e){console.error(e.message);process.exit(1)}
  const m=imageManifest();console.log(`images: ${m.found} of ${m.wanted} referenced paths found in ${config.imageDir}`);
}
