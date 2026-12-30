/* The page Mechanics: Constants (user, 2026-12-30: "make the Constants page with all of the constants in the file / put the event stuff last"): every setting of
   ConstValueCommon.json, with what it is for and how sure that is (core/constanttexts.js). Only the build runs this; the page (ui/constants.js) gets the result.
   Not to be confused with S.constants, which is GameCoreConstValue.json: that one is on the pages Battle Rules and Names for the Code.
     ConstValueCommon.json   284 rows (4.8): ConstValueName and Value, {IntValue | DoubleValue | FloatValue (until 4.1) | StringValue | BoolValue: …}, {ArrayValue: [a value, …]} or
                             {MapValue: {a value: a value}}. Of a map only the last pair is there, and its first half is the word IntValue in place of a number: the costs
                             whose item is lost
     4.7/ConstValueCommon.json, …   the settings that the game no longer has, and those that have another value by now (tools/update_data.mjs), classify.js OLD_TABLES
   Nothing here goes by a list of settings: what is in the file is on the page. The texts only add to it, so a new setting has a row too, with the ones that its name
   is most like, and one that the texts still have but not the file has none */
import {S} from './state.js';
import {rows} from './text.js';
import {isObj} from './decode.js';
import {itemsByID} from './items.js';
import {playable, versionReader} from './materials.js';
import {versionOf, newestFirst} from './classify.js';
import {AS_OF, GROUPS, EARLIER, TRACES_TESTED} from './constanttexts.js';

/* a value as plain data: a number, a text, true or false, a list, or {pairs: [[number of the item or null, value]]} of a map; undefined: in a form that this can't read */
function plain(v){
  if(!isObj(v))return undefined;
  for(const k of ['IntValue','DoubleValue','FloatValue','StringValue','BoolValue'])if(Object.hasOwn(v,k))return ['number','string','boolean'].includes(typeof v[k])?v[k]:undefined;
  if(Array.isArray(v.ArrayValue)){const l=v.ArrayValue.map(plain);return l.some(x=>x===undefined||typeof x==='object')?undefined:l}
  if(isObj(v.MapValue)){const l=Object.entries(v.MapValue).map(([k,x])=>[/^\d+$/.test(k)?Number(k):null,plain(x)]);return l.some(([,x])=>x===undefined||typeof x==='object')?undefined:{pairs:l}}
  return undefined;
}
/* the same value, however it is written: up to 4.1 FloatValue 142.5, now DoubleValue 142.5 */
const same=(a,b)=>typeof a==='number'&&typeof b==='number'?Math.abs(a-b)<=1e-6*Math.max(Math.abs(a),Math.abs(b)):isObj(a)&&isObj(b)?same(a.pairs,b.pairs):Array.isArray(a)&&Array.isArray(b)?a.length===b.length&&a.every((x,i)=>same(x,b[i])):a===b;
const sameValue=(a,b)=>{const x=plain(a),y=plain(b);return x===undefined||y===undefined?JSON.stringify(a)===JSON.stringify(b):same(x,y)};
const numbersIn=v=>typeof v==='number'?[v]:Array.isArray(v)?v.filter(x=>typeof x==='number'):isObj(v)?v.pairs.map(p=>p[0]).filter(x=>x!==null):[];

/* where a setting without a text goes: to the one whose name begins with the most of the same words. Those of events begin with Activity_ and the event's name,
   so one that only shares the first word is of an event of its own */
function placeOf(name,known){
  const w=name.split('_');let best=null,most=0;
  for(const [n,at] of known){const v=n.split('_');let i=0;while(i<w.length&&i<v.length&&w[i]===v[i])i++;if(i>most){most=i;best=at}}
  return w[0]==='Activity'&&most<2?'events':best||'others';
}
/* What the Traces of every character count for Combat Power at their highest levels (user, 2026-12-30: "add the table as smth that auto updates"). The rule was found by the user's
   tests in game: the setting's value for each level of each skill that a Trace levels up (LevelUpSkillID in AvatarSkillTreeConfig), without the levels that Eidolons add. All of it is
   from the tables, so a new character is there by itself. The Novaflare version of a character (EnhancedID) has Traces of its own; both versions are listed only if they differ.
   {each: points of one level, by: [[levels, [[ID] or [ID, 'Normal' or 'Novaflare'], …]], …], the most first, none: [IDs without a Trace that levels up a skill], tested: which were
   in the tests};
   by is empty if the table has another form; undefined without the table, the setting or any character */
const TRACE_LEVEL='Combat_Power_PerSkillTree_Level';
function tracePoints(each){
  const tree=rows('skillTree');if(!tree.length||typeof each!=='number')return undefined;
  /* character -> version -> Trace -> the levels of its skills together, at its highest level */
  const own=new Map(),at=(m,k)=>{if(!m.has(k))m.set(k,new Map());return m.get(k)};
  for(const r of tree){
    const n=Array.isArray(r.LevelUpSkillID)&&typeof r.Level==='number'?r.LevelUpSkillID.length*r.Level:0;if(!n)continue;
    const t=at(at(own,r.AvatarID),r.EnhancedID||0);t.set(r.PointID,Math.max(n,t.get(r.PointID)||0));
  }
  const versions=versionReader(),by=new Map(),none=[];
  for(const e of S.ents)if(playable(e)&&versions(e.id).includes(e.id)){
    const sums=[...own.get(e.id)||[]].sort((a,b)=>a[0]-b[0]).map(([v,t])=>[v,[...t.values()].reduce((a,b)=>a+b,0)]),one=new Set(sums.map(([,n])=>n)).size<2;
    if(!sums.length)none.push(e.id);
    for(const [v,n] of one?sums.slice(0,1):sums){if(!by.has(n))by.set(n,[]);by.get(n).push(one?[e.id]:[e.id,v?'Novaflare':'Normal'])}
  }
  return by.size||none.length?{each,by:[...by].sort((a,b)=>b[0]-a[0]),none,tested:TRACES_TESTED}:undefined;
}
/* {asOf, count, groups: [{title, about, parts: [{title, list: [setting]}]}], items, missions, quests: what the numbers stand for; lacks: of which of these three nothing is known here;
   old: true if only older versions of the file are here; traces: tracePoints, for the formula that has 'traces' as its fourth part}; a setting:
   name; value, or unread: how the file has it; as: item, mission, quest or time (seconds); sure, what, why (core/constanttexts.js), the last two missing where there is nothing to say;
   untexted: true for a setting without an entry there; until: the last version that had it; before: [[version, value]], the last version with each older value */
function constantsPage(){
  const all=rows('constValue').filter(r=>typeof r.ConstValueName==='string'),byName=new Map();for(const r of all)if(!byName.has(r.ConstValueName))byName.set(r.ConstValueName,r);
  if(!byName.size)return null;
  const text=new Map(),place=[],groups=GROUPS.map((g,i)=>({title:g.title,about:g.about,parts:(g.parts||[{list:g.list}]).map((p,j)=>{
    for(const [n,t] of Object.entries(p.list)){text.set(n,t);place.push([n,i+' '+j])}
    return {title:p.title,names:Object.keys(p.list).filter(n=>byName.has(n))}})}));
  const events=groups.pop(),others={title:'Others',parts:[{names:[]}]},other={title:'Other events',names:[]};
  for(const n of byName.keys())if(!text.has(n)){
    const at=placeOf(n,place);
    if(at==='others')others.parts[0].names.push(n);else if(at==='events')other.names.push(n);
    else{const [i,j]=at.split(' ').map(Number);(groups[i]||events).parts[j].names.push(n)}
  }
  events.parts.push(other);groups.push(others,events);

  const numbered=(kind,id)=>new Map(rows(kind).map(r=>[r[id],r])),item=itemsByID(),mission=numbered('mission','MainMissionID'),quest=numbered('quest','QuestID'),finish=numbered('finishWay','ID');
  const out={asOf:AS_OF,count:0,items:{},missions:{},quests:{}},table={item,mission,quest};
  /* what a number stands for: as the texts say, else by the setting's name, if there is something with each of its numbers */
  const asOf=(n,v,said)=>{
    if(isObj(v)&&numbersIn(v).length&&numbersIn(v).every(x=>item.has(x)))return 'item';
    if(said||!numbersIn(v).length)return said;
    const k=/Item_?(I[Dd]|IDList|List)$/.test(n)?'item':/Main_?Mission(_?ID)?$/.test(n)?'mission':/Quest(_?ID)?$/.test(n)?'quest':undefined;
    return k&&numbersIn(v).every(x=>table[k].has(x))?k:undefined;
  };
  const note=(v,as)=>{for(const id of numbersIn(v)){
    const r=as&&table[as]&&table[as].get(id);if(!r)continue;
    if(as==='item')out.items[id]={name:r.ItemName,icon:r.ItemIconPath};else if(as==='mission')out.missions[id]={name:r.Name};
    else{const f=finish.get(r.FinishWayID);out.quests[id]={name:r.QuestTitle,params:f&&[f.ParamInt1,f.ParamInt2,f.ParamInt3,f.Progress]}}
  }};
  const old=[...rows('constValueOld')].sort((a,b)=>newestFirst(versionOf(a.__file),versionOf(b.__file)));
  const setting=n=>{
    const r=byName.get(n),v=plain(r.Value),t=text.get(n),as=asOf(n,v,t&&t[3]),x={name:n,until:versionOf(r.__file)};out.count++;
    if(v===undefined)x.unread=r.Value===undefined?'':JSON.stringify(r.Value);else x.value=v;
    x.as=as;note(v,as);
    if(t)[x.sure,x.what,x.why]=t;else x.untexted=true;
    /* the values before this one, the newest first; a value that came back counts once more */
    const before=[],known=[...old.filter(o=>o.ConstValueName===n&&versionOf(o.__file)!==x.until).map(o=>[versionOf(o.__file),plain(o.Value)]),...Object.entries(EARLIER[n]||{})].filter(([,y])=>y!==undefined).sort((a,b)=>newestFirst(a[0],b[0]));
    let last=v;for(const [version,y] of known)if(!same(y,last)){before.push([version,y]);last=y;note(y,as)}
    if(before.length)x.before=before;
    return x;
  };
  out.groups=groups.map(g=>({title:g.title,about:g.about,parts:g.parts.filter(p=>p.names.length).map(p=>({title:p.title,list:p.names.map(setting)}))})).filter(g=>g.parts.length);
  /* where not a single number has a name, their table is not in the data folder */
  const uses=new Set(out.groups.flatMap(g=>g.parts.flatMap(p=>p.list.map(x=>x.as))));
  out.lacks=Object.keys(table).filter(k=>uses.has(k)&&!Object.keys(out[k+'s']).length);if(all.every(r=>versionOf(r.__file)))out.old=true;
  const level=byName.get(TRACE_LEVEL);out.traces=level&&tracePoints(plain(level.Value));
  return out;
}
export {plain, sameValue, constantsPage};
