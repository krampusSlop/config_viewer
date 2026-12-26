/* The stages of the game's Survival Index, which are farmed for materials and relics: Ornament Extraction, both kinds of Calyx, Stagnant Shadow,
   Cavern of Corrosion and Echo of War (user, 2026-12-25). Pages: ui/farm.js. The build makes one piece for each kind, farm/<key>, as its tables
   are much larger than what is shown of them; the fights themselves are in StageConfig (stage/<n>). By table (classify.js):
     cocoon        CocoonConfig: Calyxes, Caverns of Corrosion and Echo of War, a row for each world level: fights, drops, cost, the buff's text
     farmElement   FarmElementConfig: the same for Stagnant Shadows
     ornament      RogueTournCocoonConfig: the same for Ornament Extraction, by difficulty
     mappingInfo   MappingInfo: the rewards that the game shows at each world level (Ornament Extraction has them in its own table)
     farmOpen      FarmStageUnlockConfig: from which to which world level a stage can be entered, where it is, and the event that some belong to
     farmTab, farmGuide, farmGroup   GameplayGuideTab, GameplayGuideData, GameplayGuideSubTypeData: the Survival Index with a tab for each kind, the
                   names and the order of its stages, and their groups: Path, element or world, that of a world with its common drops
     mazePlane, world   MazePlane, WorldDataConfig: the names of places and worlds
   Only the first three are needed; without the others a stage lacks what they say. No IDs of stages, items or sets are written here, so what an
   update adds joins by itself */
import {S} from './state.js';
import {rows, text} from './text.js';
import {keptFrom} from './classify.js';
import {itemsByID, STARS} from './items.js';
import {ENDGAME} from './endgame.js';

/* The kinds, in the order of the Survival Index. guide: the kind of their tab; type: what they are called in CocoonConfig (FarmType); table: all
   stages in one table, else one at a time (user, 2026-12-25: "i want A for echo of war and Stagnant Shadow, B for the rest"); shut: also shows the
   levels that cannot be reached in game (user: "you should show difficulty 0 in echo of war but with a note that it is not reachable in game") */
const FARM=[
  {key:'ornament',name:'Ornament Extraction',guide:'RogueTourn',from:'RogueTournCocoonConfig',table:true},
  {key:'golden',name:'Calyx (Golden)',guide:'FarmCocoon',from:'CocoonConfig',type:/^COCOON_/,table:true},
  {key:'crimson',name:'Calyx (Crimson)',guide:'FarmCocoon3',from:'CocoonConfig',type:/^COCOON3$/,table:true},
  {key:'shadow',name:'Stagnant Shadow',guide:'FarmElement',from:'FarmElementConfig'},
  {key:'cavern',name:'Cavern of Corrosion',guide:'FarmRelic',from:'CocoonConfig',type:/^RELIC$/,table:true},
  {key:'eow',name:'Echo of War',guide:'FarmCocoon2',from:'CocoonConfig',type:/^COCOON2$/,shut:true}];
const farmKind=key=>FARM.find(k=>k.key===key);
/* a kind's stages: ID -> its rows, one for each level */
function farmRows(kind){
  const out=new Map();
  for(const r of rows(kind.type?'cocoon':kind.key==='shadow'?'farmElement':'ornament'))if(!kind.type||kind.type.test(r.FarmType)){if(!out.has(r.ID))out.set(r.ID,[]);out.get(r.ID).push(r)}
  return out;
}
/* what CocoonConfig calls stages that are of none of these kinds: a new kind is on no page until it has its place above, and the build says so */
const unknownTypes=()=>[...new Set(rows('cocoon').map(r=>r.FarmType).filter(t=>!FARM.some(k=>k.type&&k.type.test(t))))];

/* ----- how much a run gives -----
   DropList is a list of bare numbers, and no table says what they stand for. They were worked out by comparing all lists with the rewards that the
   game shows (2026-12-25): the first is Trailblaze EXP and the second Credits, then come, in the order in which the rewards are shown,
     71xxxR   a relic with R stars, once for each piece
     4xxxxx   what comes in some of the runs: one more of what stands before it. A reward without a number of its own is the last of these
              behind the reward before it (3- and 4-star Trace materials, the Light Cone of Echo of War)
     others   a material with its amount, which is the last digit and 1 more. In Echo of War each boss has three numbers in a row, for 1, 2 and 3 of
              its material, and Lucent Afterglow has its amount as the last two digits
     73xxxx   from here on the common drops of a world (Calyx (Golden)), whose amounts cannot be read
   Read like this, all lists of the 20 versions from 2.6 to 4.8 fit what was shown, without an exception, and a kind and difficulty gave the same in
   each. COUNTED: what the user's tables of 13,224 counted runs confirm, cell by cell; caverns at I had 8 runs, Echo of War at I 7. Only such amounts
   are shown (user: no "heuristic approach", "the risk of false information is pretty high, especially whenever a new update adds more"): a list that
   gives anything else has its rewards without amounts. The averages of these runs are not on the site (user: "the sample sizes are just too low").
   r5: relics with 5 stars, m4: a material with 4 */
const COUNTED={
  golden:['m2:3 m3:3','m2:4 m3:4','m2:5 m3:5','m2:2-3 m3:3 m4:1','m3:5 m4:1','m2:5 m3:1','m2:4 m3:2','m2:2-3 m3:1 m4:1','m2:2-3 m3:2 m4:1'],
  crimson:['m2:1-2','m2:2-3','m2:2-3 m3:0-1','m2:1-2 m3:1 m4:0-1'],
  shadow:['m4:2','m4:3','m4:4','m4:5'],
  cavern:['r2:6 r3:2-3 r4:1','r2:2 r3:4 r4:2-3','r3:3-4 r4:2 r5:1','r3:2-3 r4:2-3 r5:1-2','r3:1-2 r4:3 r5:2','r4:5 r5:2-3'],
  eow:['r3:5-6 r4:2-3 cone:0-1 m4:1-2 m4:5','r3:5 r4:3 cone:0-1 m4:1-2 m4:6','r3:3-4 r4:3-4 r5:1 cone:0-1 m4:2 m4:7','r3:3 r4:3-4 r5:1-2 cone:0-1 m4:2-3 m4:8','r3:2-3 r4:3-4 r5:2 cone:0-1 m4:2-3 m4:9','r3:2 r4:3-4 r5:2-3 cone:0-1 m4:3 m4:10']};
/* none counted: its lists are those of Cavern of Corrosion, one difficulty higher */
COUNTED.ornament=COUNTED.cavern;
const RUNS={golden:1796,crimson:9060,shadow:361,cavern:1323,eow:684};
const isMore=v=>v>=400000&&v<500000,isRelic=v=>v>=710000&&v<720000,isCommon=v=>v>=730000&&v<740000;
/* kinds: the rewards shown, in their order: {relic: stars}, {cone: true} or {id}. The numbers of the list by the reward they are for: [{at: which,
   v: the number, n: how often, more: how many extra ones}], and the rewards without a number, or null where the list does not fit */
function fit(list,kinds){
  const end=list.findIndex(isCommon),own=[],without=[];let at=0,last=null;
  for(const v of list.slice(2,end<0?undefined:end)){
    const x=own[own.length-1],relic=isRelic(v)?v%10:0;
    if(isMore(v)){if(!x)return null;x.more++}
    else if(relic&&x&&x.relic===relic&&!x.more)x.n++;
    else own.push({relic,v,n:1,more:0});
  }
  const skip=to=>{for(;at<to;at++){if(!last||!last.more)return false;last.more--;without.push(at)}return true};
  for(const x of own){
    const j=kinds.findIndex((k,i)=>i>=at&&(x.relic?k.relic===x.relic:k.id!==undefined));
    if(j<0||!skip(j))return null;
    x.at=j;at=j+1;last=x;
  }
  return skip(kinds.length)?{own,without}:null;
}
/* the least and the most of each reward shown, or null: not readable, or not what counted runs confirm */
function amounts(key,fitted,kinds,numbers,stars){
  if(!fitted)return null;
  const out=[];for(const i of fitted.without)out[i]=[0,1];
  for(const {at,relic,v,n,more} of fitted.own){
    const own=numbers.get(kinds[at].id),least=relic?n:key!=='eow'?v%10+1:own.length===3&&own[2]-own[0]===2?own.indexOf(v)+1:v%100;
    out[at]=[least,least+more];
  }
  const form=out.map(([a,b],i)=>(kinds[i].relic?'r'+kinds[i].relic:kinds[i].cone?'cone':'m'+stars(kinds[i].id))+':'+a+(b>a?'-'+b:'')).join(' ');
  return !form||COUNTED[key].includes(form)?out:null;
}

/* ----- made by the build -----
   What the pages of a kind show, or null without its table:
     {groups: [{name, icon}], items: ID -> {name, icon, stars}, stages: [{id, name, group: which or undefined, place, world, event, kept: the version from
      whose folder it is, levels}]}
     a level: {n: the difficulty in game, wl: the world level, shut: not reachable in game, lv: of the enemies, stages: the fights (StageConfig), elements,
      power, runs, buff: {desc, params}, gives}
     gives: {relics: [[stars, least, most]], sets, mats: [[item, least, most]], cones, cone: [least, most], common: the common drops, also: [[item, how many]],
      unread: true where the amounts are not known}; what the data does not say how many of has none */
function makeData(key){
  const kind=farmKind(key),list=farmRows(kind);if(!list.size)return null;
  const by=(k,f)=>new Map(rows(k).map(r=>[r[f],r])),group=by('farmGroup','SubTypeID'),open=key==='ornament'?new Map():by('farmOpen','ID'),plane=by('mazePlane','PlaneID'),world=by('world','ID'),stage=by('stage','StageID'),item=itemsByID();
  const tab=rows('farmTab').find(t=>t.GuideType===kind.guide),guide=new Map(rows('farmGuide').filter(g=>tab&&g.TabID===tab.ID).map(g=>[g.RelatedID,g]));
  const info=new Map(rows('mappingInfo').map(m=>[m.ID+'|'+(m.WorldLevel??0),m])),common=new Set(rows('farmGroup').flatMap(g=>g.ItemListForType||[]));
  const stars=id=>STARS[(item.get(id)||{}).Rarity]||0,items={},numbers=new Map(),read=[];
  const named=id=>{const r=item.get(id);if(r&&!items[id])items[id]={name:r.ItemName,icon:r.ItemIconPath,stars:stars(id)};return id};
  const rewards=(shown,drops)=>{
    const g={relics:[],sets:[],mats:[],cones:[],common:[],also:[]},kinds=[];
    for(const {ItemID:id,ItemNum:n} of shown){
      const r=item.get(id)||{},relic=r.ItemSubType==='RelicSetShowOnly';
      if(relic){const set=(r.CustomDataList||[])[0];if(!g.sets.includes(set))g.sets.push(set);if(!g.relics.some(x=>x[0]===stars(id))){g.relics.push([stars(id)]);kinds.push({relic:stars(id),to:g.relics.at(-1)})}}
      else if(r.ItemMainType==='Equipment'){if(!g.cones.length){g.cone=[];kinds.push({cone:true,to:g.cone})}g.cones.push(id)}
      else if(r.ItemMainType==='Virtual')g.also.push(n?[named(id),n]:[named(id)]);
      else if(common.has(id))g.common.push(named(id));
      else{g.mats.push([named(id)]);kinds.push({id,to:g.mats.at(-1)})}
    }
    const fitted=fit(drops,kinds);read.push({g,kinds,fitted});
    /* the numbers that stand for an item, at all levels and stages of the kind */
    if(fitted)for(const x of fitted.own)if(!x.relic){const {id}=kinds[x.at];numbers.set(id,[...new Set([...numbers.get(id)||[],x.v])].sort((a,b)=>a-b))}
    return g;
  };
  const stages=[...list].map(([id,l])=>{
    const g=guide.get(id)||{},o=open.get(id),p=o&&plane.get(Math.floor(o.UIEnterBattleArea/100)),w=p&&world.get(p.WorldID),wlOf=r=>r.WorldLevel??0,longer=info.get(l[0].MappingInfoID+'|0')||{};
    /* without FarmStageUnlockConfig: the levels that have drops, which are the same ones */
    const own=l.filter(r=>(r.DropList||[]).length).map(wlOf),from=o?o.UnlockWorldLevelStart??0:Math.min(...own),to=o?o.UnlockWorldLevelEnd??99:Math.max(...own);
    return {id,name:g.Name||longer.Name,order:g.Order??id,group:g.SubType,place:p&&p.PlaneName,world:w&&w.WorldName,event:o&&o.ActivityModuleID||undefined,kept:keptFrom(l[0].__file),
      levels:l.map(r=>{
        const wl=wlOf(r),fights=r.StageIDList||[r.EventID??r.StageID],shown=r.DisplayItemList||(info.get(r.MappingInfoID+'|'+wl)||{}).DisplayItemList||[];
        return {n:r.Difficulty??wl-from+1,wl,shut:r.Difficulty===undefined&&(wl<from||wl>to)||undefined,lv:(stage.get(fights[0])||{}).Level,stages:fights,elements:r.DamageType||r.RecommendDamageTypes||[],
          power:r.StaminaCost,runs:r.MaxChallengeCnt,buff:r.BuffDesc&&{desc:r.BuffDesc,params:r.ParamList||[]},gives:rewards(shown,r.DropList||[])};
      }).sort((a,b)=>a.n-b.n)};
  });
  for(const {g,kinds,fitted} of read){const l=amounts(key,fitted,kinds,numbers,stars);if(l)l.forEach((x,i)=>kinds[i].to.push(...x));else if(kinds.length)g.unread=true}
  const groups=[...new Set(stages.map(s=>s.group).filter(x=>x!==undefined))].sort((a,b)=>a-b),place=s=>s.group===undefined?groups.length:groups.indexOf(s.group);
  stages.sort((a,b)=>place(a)-place(b)||a.order-b.order||a.id-b.id);
  return {groups:groups.map(x=>({name:(group.get(x)||{}).Name,icon:(group.get(x)||{}).TabIconPath})),items,
    stages:stages.map(({order,...s})=>({...s,group:s.group===undefined?undefined:groups.indexOf(s.group)}))};
}
/* once for the tables at hand, as the items ask for it, too */
const made=new WeakMap();
function farmData(key){let m=made.get(S.tables);if(!m)made.set(S.tables,m=new Map());if(!m.has(key))m.set(key,makeData(key));return m.get(key)}

/* ----- where a source of an item leads ----- (user, 2026-12-25: "it could also be useful for those to be links that lead to the Stages that have
   them, if the source is one of those (that's also how those work ingame)")
   A source (ItemComefrom) has the number that the game opens (GotoParam). It leads to the stage with that number, if this gives the item. Stages of two
   kinds can have one number and both give the item (Credits); but all sources with one GotoID lead to stages of one kind, so only the kind counts that
   fits most of them. A source without a number that
   is called like a kind of stage or an endgame mode ("Calyx (Golden)", "Pure Fiction") leads to the page of these, at the first stage that gives the item.
   "Forgotten Hall" leads to Memory of Chaos: every rotation of it gives all the items with this source.
   Every source of 4.8 that names one of these stages leads to exactly one.
   (item row, source row) -> {path: as in the address of a stage page, name: of the stage, at: a stage to scroll to} or undefined */
function stageFinder(){
  const items=itemsByID(),setOf=new Map(rows('relicItem').map(r=>[r.ID,r.SetID])),byID=new Map(),stages=[],fits=new Map();
  for(const {key} of FARM)for(const s of (farmData(key)||{stages:[]}).stages){
    const x={key,id:s.id,name:s.name,items:new Set(),sets:new Set()};stages.push(x);if(!byID.has(s.id))byID.set(s.id,[]);byID.get(s.id).push(x);
    for(const {gives:g} of s.levels){for(const id of [...g.mats.map(m=>m[0]),...g.common,...g.also.map(a=>a[0]),...g.cones])x.items.add(id);g.sets.forEach(id=>x.sets.add(id))}
  }
  /* a relic by its set, also the entry for any piece of one */
  const setBy=r=>setOf.get(r.ID)??(r.ItemSubType==='RelicSetShowOnly'?(r.CustomDataList||[])[0]:undefined),gives=(x,r)=>x.items.has(r.ID)||setBy(r)!==undefined&&x.sets.has(setBy(r)),one=f=>(f.GotoParam||[]).length===1;
  const found=(r,f)=>one(f)?(byID.get(f.GotoParam[0])||[]).filter(x=>gives(x,r)):[];
  /* GotoID -> how many sources have it, and how many of them fit each kind */
  for(const f of [...rows('itemFrom'),...rows('itemFromOld')])if(one(f)&&items.has(f.ID)){
    if(!fits.has(f.GotoID))fits.set(f.GotoID,{all:0});const n=fits.get(f.GotoID);n.all++;for(const k of new Set(found(items.get(f.ID),f).map(x=>x.key)))n[k]=(n[k]||0)+1;
  }
  const usual=(f,x)=>{const n=fits.get(f.GotoID);return !!n&&n[x.key]*2>n.all};
  const tab=new Map(rows('farmTab').map(t=>[t.GuideType,text(t.Name)])),called=new Map([...FARM.map(k=>[tab.get(k.guide)||k.name,k]),...ENDGAME.flatMap(m=>[m.name,!m.permanent&&m.of].filter(Boolean).map(n=>[n,m]))]);
  return (r,f)=>{
    const [x,more]=found(r,f).filter(y=>usual(f,y));if(x&&!more)return {path:x.key+'/'+x.id,name:x.name};
    const m=(f.GotoParam||[]).length?undefined:called.get(text(f.Desc));if(!m)return undefined;
    if(!m.guide)return {path:m.key};
    const first=stages.find(y=>y.key===m.key&&gives(y,r));return first&&(m.table?{path:m.key+'/all',at:first.id}:{path:m.key});
  };
}
export {FARM, RUNS, farmKind, farmRows, unknownTypes, farmData, stageFinder};
