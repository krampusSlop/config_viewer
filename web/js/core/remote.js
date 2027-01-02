/* On-demand data.
   Model and view code read data synchronously (rows('avatar'), def.body, S.configs…). If a piece is not here yet, the
   read throws Pending. Whoever started the work (the page renderer, or an event handler through guard) catches it,
   loads the piece and runs again. So nothing outside this file needs to know what is loaded. */
import {S} from './state.js';
import {aliasKey} from './terms.js';

class Pending extends Error{constructor(keys){super('waiting for '+keys.join(', '));this.keys=keys}}

let root='',base='',lang='en',langs=['en'],boot=null;
/* the visitor's choice of language for game text, kept in this browser */
const LANG_KEY='hsr-lang';
const loaded=new Map(),loading=new Map();
/* observers, e.g. the loading bar */
const onBusy=new Set();
const busy=()=>onBusy.forEach(f=>f(loading.size));

async function getJson(name){
  let r;try{r=await fetch(base+name+'.json')}catch(e){throw Error('The server could not be reached ('+e.message+').')}
  if(!r.ok){
    /* a newer data build replaced this one while the page was open (a rebuild, or new data on the host): the page
       starts again on it, keeping its address and history */
    if(r.status===404&&await replaced()){location.reload();return new Promise(()=>{})}
    throw Error(r.status+' '+name);
  }
  return r.json();
}
const replaced=async()=>{try{const c=await (await fetch(root+'current.json',{cache:'no-cache'})).json();return root+c.build+'/'!==base}catch{return false}};
const addText=t=>{Object.assign(S.textmap,t)};
const unpack=groups=>{const out=[];for(const [file,list] of groups)for(const r of list)out.push(file===undefined||file===null?r:Object.assign(r,{__file:file}));return out};

/* a loader per kind of key; "table:avatar" uses LOADERS.table('avatar') */
const LOADERS={
  async table(kind){const [g,t]=await Promise.all([getJson('table/'+kind),getJson(`text/${lang}/table/${kind}`)]);addText(t);return unpack(g)},
  async stage(n){const [g,t]=await Promise.all([getJson('stage/'+n),getJson(`text/${lang}/stage/${n}`)]);addText(t);return new Map(unpack(g).map(r=>[r.StageID,r]))},
  async stages(){const x=await getJson('stage/index');return {ids:new Set(x.ids),shards:x.shards}},
  /* Currency Wars characters' On-Field skills (GridFightFrontSkill), in pieces: the first skill ID of each, and a piece as
     skill ID -> its rows (every level) */
  cwskills:()=>getJson('cwskill/index'),
  async cwskill(n){const [g,t]=await Promise.all([getJson('cwskill/'+n),getJson(`text/${lang}/cwskill/${n}`)]);addText(t);const m=new Map();for(const r of unpack(g)){if(!m.has(r.SkillID))m.set(r.SkillID,[]);m.get(r.SkillID).push(r)}return m},
  /* what a Currency Wars page that is not a list of entries shows (Expected Profit, the gambits, …), made by the build
     (core/cwseason.js); null without its tables */
  async cwpage(name){const [x,t]=await Promise.all([getJson('cwpage/'+name),getJson(`text/${lang}/cwpage/${name}`)]);addText(t);return x},
  /* the farming stages of a kind (core/farm.js); null without their table */
  async farm(key){const [x,t]=await Promise.all([getJson('farm/'+key),getJson(`text/${lang}/farm/${key}`)]);addText(t);return x},
  /* what enemies give (core/drops.js), and what characters need for their upgrades (core/materials.js); null without their tables */
  async drops(){const [x,t]=await Promise.all([getJson('drops'),getJson(`text/${lang}/drops`)]);addText(t);return x},
  async materials(){const [x,t]=await Promise.all([getJson('materials'),getJson(`text/${lang}/materials`)]);addText(t);return x},
  /* the settings that hold in every fight (core/battlerules.js); null without the file */
  async rules(){const [x,t]=await Promise.all([getJson('rules'),getJson(`text/${lang}/rules`)]);addText(t);return x},
  /* the names that the game's program looks for (core/codenames.js); null without the file */
  codenames:()=>getJson('codenames'),
  /* the points that fights count (core/battlescore.js); null without its tables */
  async scoring(){const [x,t]=await Promise.all([getJson('scoring'),getJson(`text/${lang}/scoring`)]);addText(t);return x},
  /* the settings of ConstValueCommon with what they are for (core/constants.js); null without the file */
  async constants(){const [x,t]=await Promise.all([getJson('constants'),getJson(`text/${lang}/constants`)]);addText(t);return x},
  /* the factions and introductions of the characters (core/lore.js) */
  async profiles(){const [x,t]=await Promise.all([getJson('profiles'),getJson(`text/${lang}/profiles`)]);addText(t);return x},
  async def(n){const [x,t]=await Promise.all([getJson('def/'+n),getJson(`text/${lang}/def/${n}`)]);addText(t);return x},
  /* the items (core/items.js): the index, whose entries join the others when it arrives, with their pictures (a list of its own, as it is
     as long as all the others'); a text for each, for the table; and their rows in pieces, with what belongs to each */
  async items(){
    const [x,t,images]=await Promise.all([getJson('items'),getJson(`text/${lang}/items`),fetch(root+'itemimages.json',{cache:'no-cache'}).then(r=>r.ok?r.json():{files:{}}).catch(()=>({files:{}}))]);
    Object.assign(S.imageFiles,images.files||{});
    const list=makeItems(x,t);S.ents.push(...list);return list;
  },
  itemtexts:()=>getJson(`text/${lang}/itemtexts`),
  async item(n){const [x,t]=await Promise.all([getJson('item/'+n),getJson(`text/${lang}/item/${n}`)]);addText(t);return {rows:unpack(x.rows),more:x.more}},
  /* the texts of a few readables (core/books.js) */
  async book(n){const [x,t]=await Promise.all([getJson('book/'+n),getJson(`text/${lang}/book/${n}`)]);addText(t);return x},
  /* the stories and lore of a few entries (core/lore.js) */
  async lore(n){const [x,t]=await Promise.all([getJson('lore/'+n),getJson(`text/${lang}/lore/${n}`)]);addText(t);return x},
  /* what an enemy does on its turns (core/ai.js), and the names of the effects in it: one small file for all enemies */
  async ai(n){const [x]=await Promise.all([getJson('ai/'+n),load('ainames')]);return x},
  async ainames(){addText(await getJson(`text/${lang}/ainames`))},
  /* the points by which an entry chooses on autoplay (core/autoplay.js), with the names of the effects in them; and what holds for all: the order of the
     Ultimates, the tags, the start of a fight. null without the files */
  async auto(n){const [x]=await Promise.all([getJson('auto/'+n),load('autonames')]);return x},
  async autonames(){addText(await getJson(`text/${lang}/autonames`))},
  async autoplay(){if(!boot.auto)return null;const [x,t]=await Promise.all([getJson('autoplay'),getJson(`text/${lang}/autoplay`)]);addText(t);return x},
  /* Simulated and Divergent Universe (core/universe.js): the index, whose entries join the others when it arrives; what their pages show, a category of a
     mode in one file; the table rows behind it; and the texts of all, for the section's search: a list of them, and which each entry has */
  async universe(){const [x,t]=await Promise.all([getJson('universe/index'),getJson(`text/${lang}/universe/index`)]),list=makeUniverse(x,t);S.ents.push(...list);return list},
  async unipage(n){const [x,t]=await Promise.all([getJson('universe/'+n),getJson(`text/${lang}/universe/${n}`)]);addText(t);return x},
  async uniraw(n){const [x,t]=await Promise.all([getJson('universe/raw/'+n),getJson(`text/${lang}/universe/raw/${n}`)]);addText(t);return x},
  async uniwords(){const [of,words]=await Promise.all([getJson('universe/words'),getJson(`text/${lang}/universe/words`)]);return {of,words}},
  config:n=>getJson('config/'+n),
  async names(){return new Map(Object.entries(await getJson('names')).map(([k,v])=>[Number(k),v]))},
  async enums(){return new Map((await getJson('enums')).map(([n,e])=>[n,new Map(e)]))},
  defs:async()=>makeIndex(await getJson('defs')),
  scans:()=>getJson('scans'),
  /* who creates each battle event, beside the tasks with its ID (core/creators.js) */
  async creators(){const [x,t]=await Promise.all([getJson('creators'),getJson(`text/${lang}/creators`)]);addText(t);return x},
  search:()=>getJson('search'),
  /* the underlined strings each term stands for in the chosen language (see build-data.mjs), as aliasKey forms */
  async aliases(){const x=await getJson(`text/${lang}/aliases`);return new Map(Object.entries(x).map(([id,v])=>[Number(id),new Set(v.aliases.map(aliasKey))]))},
  /* the status effects, for the search, with their icons and their names in the chosen language */
  async statuses(){const [x,t]=await Promise.all([getJson('statuses'),getJson(`text/${lang}/statuses`)]);return x.list.map(([id,file,type,dispel,modifier,by,ways],i)=>({id,table:x.files[file],type,dispel:!!dispel,modifier,by,ways,icon:(x.icons||[])[(x.icon||[])[i]],name:t.names[i],effect:t.effects[i]}))},
  /* skill names in the chosen language */
  async skills(){const [x,names]=await Promise.all([getJson('skills'),getJson(`text/${lang}/skills`).catch(()=>null)]);if(names)x.list.forEach((s,i)=>{if(typeof names[i]==='string')s[3]=names[i]});return x},
};
/* the same request is only made once; a failed one can be tried again */
function load(key){
  if(loaded.has(key))return Promise.resolve();
  if(!loading.has(key)){
    const i=key.indexOf(':'),kind=i<0?key:key.slice(0,i),arg=i<0?undefined:key.slice(i+1);
    loading.set(key,LOADERS[kind](arg).then(v=>{loaded.set(key,v)}).finally(()=>{loading.delete(key);busy()}));busy();
  }
  return loading.get(key);
}
const isLoaded=key=>loaded.has(key);
function need(key){if(!loaded.has(key))throw new Pending([key]);return loaded.get(key)}
const loadAll=keys=>Promise.all(keys.map(load));
/* ahead of time; a failure shows up later, when the piece is really needed */
const prefetch=keys=>{for(const k of keys)if(!k.startsWith('table:')||Object.hasOwn(boot.counts,k.slice(6)))load(k).catch(()=>{})};

/* runs fn, waiting for whatever it needs. fn may run more than once, so it must not change anything before its last read */
function guard(fn){
  const run=async(...a)=>{
    for(;;)try{return fn(...a)}catch(e){if(!(e instanceof Pending))throw e;await loadAll(e.keys)}
  };
  return (...a)=>{try{return fn(...a)}catch(e){if(!(e instanceof Pending))throw e;loadAll(e.keys).then(()=>run(...a)).catch(failed)}};
}
/* like list.map(fn), but collects everything the items wait for, so it is fetched together instead of one by one */
function mapAll(list,fn){
  const out=[],keys=new Set();
  list.forEach((x,i)=>{try{out.push(fn(x,i))}catch(e){if(!(e instanceof Pending))throw e;e.keys.forEach(k=>keys.add(k))}});
  if(keys.size)throw new Pending([...keys]);
  return out;
}
let failed=e=>console.error(e);
const onFailure=f=>{failed=f};

/* ----- tables ----- */
/* every kind that exists in this build; StageConfig is split and reached by ID only */
function tableRows(kind){
  if(!Object.hasOwn(boot.counts,kind))return [];
  if(kind==='stage')return {length:boot.counts.stage};
  return need('table:'+kind);
}
const stageMap={
  has:id=>need('stages').ids.has(id),
  get(id){
    const x=need('stages');if(!x.ids.has(id))return undefined;
    let n=x.shards.length-1;while(x.shards[n]>id)n--;
    return need('stage:'+n).get(id);
  },
};

/* ----- definitions ----- */
const KINDS=['ability','modifier','template','pool'];
class Def{
  constructor(kind,name,file,fileNo,at,parent){this.kind=kind;this.name=name;this.file=file;this.fileNo=fileNo;this.at=at;this.parent=parent;this.id=file+'|'+kind+'|'+(parent||'')+'|'+name}
  get body(){return need('def:'+this.fileNo).bodies[this.at]}
  /* the owner of an ability, for pages of plain ability files */
  get owners(){return need('def:'+this.fileNo).owners}
  /* names that the configs listing the ability give its inputs, where hashes.json has none: {from, more, names:{hash:label}} */
  get inputs(){const x=need('def:'+this.fileNo).inputs,n=this.kind==='ability'?this.name:this.parent;return x&&n&&Object.hasOwn(x,n)?x[n]:undefined}
  /* what gives the ability its #ADF_n, and its #BattleEvent_Pn_ADF: {rows:[[table, IDs, parameters], …]} or, with many
     different ones, {count, tables, range}; of: the ability it is named after, whose row it is (build-data.mjs) */
  get adf(){return this.ofAbility('adf')}
  get be(){return this.ofAbility('be')}
  ofAbility(k){const x=need('def:'+this.fileNo)[k],n=this.kind==='ability'?this.name:this.parent;return x&&n&&Object.hasOwn(x,n)?x[n]:undefined}
  /* "MazeBuffID|Index" -> the values that tasks of this file read from a buff */
  get buffParams(){return need('def:'+this.fileNo).buffParams}
  /* a modifier's in-battle status (MonsterStatusConfig, AvatarStatusConfig or StatusConfig), found by the build */
  get status(){const s=need('def:'+this.fileNo).status;return s&&this.kind==='modifier'?s[this.name]:undefined}
}
function makeIndex(x){
  const at=x.files.map(()=>0),fileName=f=>typeof f==='number'?x.files[f]:f;
  const all=x.name.map((name,i)=>{const f=x.file[i];return new Def(KINDS[+x.kind[i]],name,x.files[f],f,at[f]++,x.parent[i]<0?null:x.parents[x.parent[i]])});
  const defs=new Map(),byFile=list=>{const m=new Map();for(const d of list){if(!m.has(d.file))m.set(d.file,[]);m.get(d.file).push(d)}return m};
  for(const d of all){if(!defs.has(d.name))defs.set(d.name,[]);defs.get(d.name).push(d)}
  const abilities=all.filter(d=>d.kind==='ability');
  const toMap=list=>new Map(list.map(i=>[all[i].id,all[i]]));
  return {all,defs,abilities,files:x.files,oldFiles:new Set(x.old.map(fileName)),sharedFiles:new Set(x.shared.map(fileName)),abilityFiles:x.abilityFiles.map(fileName),
    pools:x.pools.map(p=>({name:p.name,file:p.file,get pool(){return all[p.def].body}})),
    lc:new Map(x.lc.map(([k,v])=>[k,new Set(v)])),relics:new Map(x.relics.map(([k,v])=>[k,new Map(v)])),instances:new Map(x.instances||[]),
    index:{all,abilities,abilitiesIn:byFile(abilities),defsIn:byFile(all),order:new Map(all.map((d,i)=>[d,i]))},
    back:{get(name){
      if(Object.hasOwn(x.poolBack,name))return toMap(x.poolBack[name]);
      const d=(defs.get(name)||[])[0];if(!d)return undefined;
      const list=need('def:'+d.fileNo).back[name];return list&&toMap(list);
    }}};
}

/* ----- entities: the sidebar's facts now, table rows when read ----- */
function makeEntity(x,i,files){
  const e={...x,key:x.group+':'+x.id,score:x.score||0,no:i};
  const lazy=(name,get)=>Object.defineProperty(e,name,{enumerable:true,configurable:true,get});
  const row=ref=>ref?tableRows(ref[0])[ref[1]]:undefined;
  if(x.group==='Battle Events'){lazy('cfgRow',()=>row(x.cfgRow));lazy('dataRow',()=>row(x.dataRow));let r;lazy('row',()=>r||(r=Object.assign({},row(x.dataRow),row(x.cfgRow))))}
  else if(x.group==='Monsters'){
    let v;const variants=()=>v||(v=x.variants.map(n=>tableRows('monster')[n]));
    lazy('template',()=>row(x.template));lazy('variants',variants);
    lazy('row',()=>variants().find(r=>r.MonsterID===x.id)||variants()[0]||{});
    e.search=x.ids.join(' ');
  }
  else if(x.group==='Skill pools'||x.group==='Ability files'){
    lazy('file',()=>typeof x.file==='number'?need('defs').files[x.file]:x.file);
    if(x.group==='Skill pools')lazy('pool',()=>need('defs').pools.find(p=>p.name===x.id).pool);
  }
  else if(x.row)lazy('row',()=>row(x.row));
  else e.row=x.group==='Light Cones'?{SkillID:x.skillId}:{};
  return e;
}

/* the items' entries, from the index (core/items.js itemIndex) and the names in the chosen language; n: which item it is there;
   no: after all other entries */
function makeItems(x,t){
  const first=S.ents.length;let books=0;
  return x.id.map((id,i)=>{const stars=Number(x.stars[i]);
    return {group:'Items',key:'Items:'+id,id,n:i,label:t.names[i]||'Item '+id,unnamed:!t.names[i],sub:stars?stars+'★':'',cat:S.itemCats[x.cat[i]],type:x.types[x.type[i]],typeName:t.types[x.type[i]],
      /* food: the number and the name of its effect */
      effect:x.effects[x.effect[i]-1],effectName:t.effects[x.effect[i]-1],
      /* a readable: which of all texts it has, the number and the name of its world, and whether the game's bookshelf lists its series */
      book:x.book[i]==='1'?books++:undefined,world:x.worlds[x.world[i]-1],worldName:t.worlds[x.world[i]-1],bookshelf:[undefined,'yes','no'][x.bookshelf[i]],
      stars,visible:['no','yes'][x.visible[i]],max:x.max[i],icon:x.icon[i]||undefined,piece:Math.floor(i/x.piece),at:i%x.piece,row:{},score:0,no:first+i}});
}

/* the entries of Simulated and Divergent Universe, from the index (core/universe.js universeFiles) and the names in the chosen language, after all others;
   S.uni: the modes, the groups of the lists, and the Paths of Blessings */
function makeUniverse(x,t){
  const first=S.ents.length,of=n=>x.modes.filter((m,i)=>n>>i&1).map(m=>m.key),modes=new Map([...new Set(x.mode)].map(n=>[n,of(n)]));
  S.uni={modes:x.modes.map((m,i)=>({...m,name:t.modes[i][0]||m.key,long:t.modes[i][1]||t.modes[i][0]||m.key,intro:t.intro[m.key]})),tabs:x.tabs.map(([k,tab],i)=>({kind:x.kinds[k],tab,name:t.tabs[i]})),
    types:Object.fromEntries(Object.entries(x.types).map(([k,icon])=>[k,{icon,name:t.types[k]||'Path '+k}])),nameless:x.nameless,lacks:x.lacks};
  return x.id.map((id,i)=>{const kind=x.kinds[x.kind[i]];
    return {group:'Universe',key:'Universe:'+kind+':'+id,id,label:t.names[i]||'No name ('+id+')',icon:x.icon[i]||undefined,kept:x.kept[i],
      un:{kind,modes:modes.get(x.mode[i]),tab:x.tabs[x.tab[i]][1],stars:x.stars[i]||undefined,abilities:x.abilities[i]==='1',piece:x.piece[i],at:x.at[i],n:i},row:{},score:0,no:first+i}});
}

/* ----- scans of the whole data set, done by the build ----- */
/* S.idx is the cache the scanning functions look in first; these entries are the finished results */
function scanCache(){
  const x=need('scans'),defs=need('defs').all,ent=new Map(S.ents.map(e=>[e.key,e]));
  /* a monster missing from the list was scanned and had nothing */
  const per=list=>{const m=new Map(list);return {has:()=>true,get:k=>m.get(k)||[]}};
  const sources=(d,m)=>({defs:new Map(d.map(([k,v])=>[k,new Set(v.map(i=>defs[i]))])),monsters:new Map(m.map(([k,v])=>[k,v.map(([key,chains])=>({en:ent.get(key),chains}))]))});
  return {hpChanges:per(x.hpChanges),sharedHP:per(x.sharedHP),ownCorrosion:per(x.ownCorrosion),corrosionStops:x.corrosionStops,elationDebt:x.elationDebt,monsterEvents:per(x.monsterEvents),monsterCharacters:per(x.monsterCharacters),
    characterGivers:sources(x.characterDefs,x.characterMonsters)};
}

async function start(dataRoot){
  root=dataRoot;
  const cur=await (await fetch(root+'current.json',{cache:'no-cache'})).json();
  base=root+cur.build+'/';
  const [b,images]=await Promise.all([getJson('boot'),fetch(root+'images.json',{cache:'no-cache'}).then(r=>r.ok?r.json():{files:{}})]);
  boot=b;langs=b.languages||[b.language];
  let want=null;try{want=localStorage.getItem(LANG_KEY)}catch{}
  lang=langs.includes(want)?want:b.language;
  /* the entries' names in the chosen language (the build's default language is in boot) */
  const labels=await getJson(`text/${lang}/labels`).catch(()=>null);
  S.remote=true;S.textmap={};S.textIcons=b.textIcons||{};S.imageFiles=images.files||{};
  /* a label, or [label, subtitle] where the subtitle is game text too (Currency Wars types) */
  const named=(x,l)=>typeof l==='string'?{...x,label:l}:Array.isArray(l)?{...x,label:l[0],sub:l[1]}:x;
  S.ents=b.entities.map((x,i)=>makeEntity(labels?named(x,labels.entries[i]):x,i));
  /* the items' categories with their numbers; the items themselves come when a page needs them (LOADERS.items) */
  S.itemCats=b.items?b.items.cats.map(([key,count,limit],i)=>({key,count,limit,label:labels?labels.itemCats[i]:key})):null;
  S.configs=new Map(b.configs.map(([name,path],n)=>[name,{path,get d(){return need('config:'+n)}}]));
  S.configNo=new Map(b.configs.map(([name],n)=>[name,n]));
  for(const k of ['defs','pools','abilityFiles','oldFiles','sharedFiles','lc','relics','back','index','instances'])Object.defineProperty(S,k,{configurable:true,get:()=>need('defs')[k]});
  for(const k of ['names','enums'])Object.defineProperty(S,k,{configurable:true,get:()=>need(k)});
  const cache=new Map();let scans;
  const SCANS=['hpChanges','sharedHP','ownCorrosion','corrosionStops','elationDebt','monsterEvents','monsterCharacters','characterGivers'];
  S.idx={has:k=>k==='stage|StageID'||SCANS.includes(k)||cache.has(k),set:(k,v)=>cache.set(k,v),
    get:k=>k==='stage|StageID'?stageMap:SCANS.includes(k)?(scans||(scans=scanCache()))[k]:cache.get(k)};
  return b;
}

const getBoot=()=>boot;
/* languages: the one shown, all in this build; choosing another reloads the page in it */
const languages=()=>({current:lang,all:langs});
function chooseLanguage(l){try{localStorage.setItem(LANG_KEY,l)}catch{}location.reload()}
export {languages, chooseLanguage, getBoot,Pending,start,load,loadAll,prefetch,need,isLoaded,guard,mapAll,onBusy,onFailure,tableRows,getJson};
