/* The versions of a past endgame rotation (core/endgame.js; user, 2026-12-22: "a toggle between the versions during which it ran and the
   current version"): on its page, and on the pages of enemies opened from it. Everything here has class add: the single-file viewer has
   none of it */
import {S} from '../core/state.js';
import {val} from '../core/decode.js';
import {currentRows, richText} from '../core/text.js';
import {gameName, withOverride} from '../core/entities.js';
import {getBoot} from '../core/remote.js';
import {CURRENT, versionId, oldValues, rowsOfVersion, changes, currentRow} from '../core/endgame.js';
import {h, fmt, brief} from './dom.js';
import {elementName} from './format.js';
import {gameText} from './text.js';
import {nameOf, eliteText, stageData} from './stages.js';
import {render} from './app.js';

/* the buttons: each version it ran in, then the current values; behind them, what the page shows. A rotation that ended before the oldest
   files there are has those instead (user, 2026-12-22): the nearest to what it had, but not known to be that */
function versionButtons(x,pick,more=''){
  const before=x.r.EndedBefore,list=[...x.r.Versions.map(v=>[versionId(v),v.Label,before?'With the values of version '+before+', the oldest one there are files of':'As it was from '+v.From+' (UTC+8)']),[CURRENT,'Current','With the current values']];
  const now='With the current values; some were different '+(before?'in version '+before+', the oldest one there are files of.':'while it ran.');
  const then=before?'With the values of version '+before+', the oldest one there are files of. The rotation ended before that, so what it really had is not known.'
    :x.v&&'As it was in version'+(x.v.Label.includes(' – ')?'s ':' ')+x.v.Label+(isSame(x.v)?', the same as now.':'.');
  return h('div',{class:'row versions add',role:'group','aria-label':'Version'},h('span',{class:'k'},'Version:'),
    list.map(([id,label,title])=>{const on=id===x.id;return h('button',{class:on?'on':'','aria-pressed':String(on),title,onclick:()=>{if(!on)pick(id)}},label)}),
    h('span',{class:'mute small'},(x.v?then:now)+more));
}
const isSame=v=>!Object.keys(v.Tables).length;

/* ----- what was different, value by value ----- */
const NONE=()=>h('span',{class:'mute none'},'none');
const counted=ids=>{const n=new Map();for(const id of ids)n.set(id,(n.get(id)||0)+1);return [...n].map(([id,k],i)=>[i?', ':'',k+' × ',nameOf(id),h('span',{class:'mute small'},' '+id)])};
const named=(ids,name)=>ids.length?ids.map((id,i)=>[i?', ':'',name(id),h('span',{class:'mute small'},' '+id)]):NONE();
const buffName=id=>gameName((currentRows('stageBuff').find(b=>b.ID===id)||{}).BuffName)||'Buff';
/* a field in words where the page calls it something else */
const FIELD={MaxMonsterCount:'Max spawned from the list',MaxTeammateCount:'Max on field',MonsterList:'Enemies',BuffName:'Name',SkillName:'Name',BuffDesc:'Description',SkillDesc:'Description'};
const isText=v=>v&&typeof v==='object'&&'Hash' in v;
/* row: the one it is from, whose parameters its description has */
function shown(f,v,row){
  if(v===undefined||v===null||Array.isArray(v)&&!v.length)return NONE();
  if(isText(v))return /Desc$/.test(f)?gameText(richText(v),row.ParamList,[]):gameName(v);
  if(f==='EliteGroup')return eliteText(v);
  if(f==='SummonIDList')return named(v,nameOf);
  if(/^(TagList|HardTagList|SubMazeBuffList|BuffList\d?)$/.test(f))return named(v,buffName);
  if(f==='MonsterList')return typeof v[0]==='number'?counted(v):v.map((w,i)=>h('div',null,'Wave '+(i+1)+': ',counted(Object.values(w).filter(x=>typeof x==='number'))));
  if(f==='StanceWeakList')return v.map((x,i)=>[i?', ':'',elementName(x)]);
  if(f==='StageConfigData')return Object.entries(stageData({StageConfigData:v})).map(([k,x])=>k+' '+x).join(', ');
  const x=val(v);return typeof x==='object'?JSON.stringify(x,(k,y)=>y&&typeof y==='object'&&'Value' in y&&Object.keys(y).length===1?y.Value:y):fmt(x);
}
/* parameter lists, one line per parameter that was different. text: the description that could show them */
function parameters(then,now,text){
  const a=(then||[]).map(val),b=(now||[]).map(val),t=text&&richText(text),out=[];
  for(let i=0;i<Math.max(a.length,b.length);i++)if(a[i]!==b[i])out.push(['Parameter '+(i+1)+(t&&!t.includes('#'+(i+1)+'[')?' (not in its text)':''),shown('',a[i]),shown('',b[i])]);
  return out;
}
const skillName=s=>gameName(s.SkillName)||s.SkillTriggerKey||'Skill';
/* [what the row is, its ID] */
function subject(kind,p,now){
  if(kind==='monster')return [nameOf(p.MonsterID),p.MonsterID];
  if(kind==='monsterTemplate'){const e=S.ents.find(x=>x.group==='Monsters'&&x.id===p.MonsterTemplateID);return [(e?e.label:'Monster')+', template',p.MonsterTemplateID]}
  if(kind==='monsterSkill'){const m=currentRows('monster').find(r=>(r.SkillList||[]).includes(p.SkillID));return [(m?nameOf(m.MonsterID)+', skill ':'Skill ')+skillName(now||p),p.SkillID]}
  if(kind==='stageBuff')return ['Buff '+buffName(p.ID),p.ID];
  if(kind==='infWave')return ['Wave',p.InfiniteWaveID];
  if(kind==='infMonsters')return ['Enemy list',p.InfiniteMonsterGroupID];
  if(kind==='peakLevel')return [now&&gameName(now.Title)||'Stage',p.ID];
  if(kind==='stage')return ['Stage',p.StageID];
  const [id]=Object.values(p);return [kind,id];
}
/* a line for every value that was different in a version: {where, what, id, field, then: version -> value, current, kind, row} */
function differences(r){
  const out=new Map();
  for(const v of r.Versions){
    const old=oldValues(r,v);
    for(const [kind,p] of rowsOfVersion(v)){
      const now=currentRow(kind,p),was=now?old.row(kind,now):p,[what,id]=subject(kind,p,now);
      const add=(field,then,current,more,moreId='')=>{
        const k=[kind,id,moreId,field].join('|');if(!out.has(k))out.set(k,{where:p.Where||'All stages',what:more?[what,', ',more]:what,id:moreId||id,field,then:new Map(),current,kind,row:p});
        out.get(k).then.set(v,then);
      };
      if(!now){add('The whole row','there','gone');continue}
      for(const [f] of changes(kind,p)){
        if(f==='ParamList')for(const x of parameters(was[f],now[f],kind==='stageBuff'?was.BuffDesc:was.SkillDesc))add(...x);
        else if(f==='OverrideSkillParams'){
          /* this enemy's own parameters of a skill, as its page shows them */
          for(const skill of now.SkillList||[]){
            const s=currentRow('monsterSkill',{SkillID:skill});if(!s)continue;
            for(const x of parameters(withOverride({row:was},old.row('monsterSkill',s)).ParamList,withOverride({row:now},s).ParamList,s.SkillDesc))add(...x,'skill '+skillName(s),skill);
          }
        }
        else add(FIELD[f]||f,shown(f,was[f],was),shown(f,now[f],now));
      }
    }
  }
  return [...out.values()];
}
/* folded; a column per version, and every line has every value */
const table=(title,r,list)=>h('details',{class:'small add'},h('summary',null,title+' ('+list.length+')'),h('div',{class:'inset scroll'},h('div',{class:'mute'},'Coloured: not the current value.'),h('table',null,h('tr',null,['Where','What','Value',...r.Versions.map(v=>v.Label),'Current'].map(x=>h('th',null,x))),
  list.map(x=>h('tr',null,h('td',null,x.where),h('td',null,x.what,h('span',{class:'mute small'},' '+x.id)),h('td',null,x.field),r.Versions.map(v=>x.then.has(v)?h('td',{class:'was'},x.then.get(v)):h('td',null,copy(x.current))),h('td',null,x.current))))));
/* what is on the page once cannot be on it twice */
const copy=x=>Array.isArray(x)?x.map(copy):x instanceof Node?x.cloneNode(true):x;
const older=r=>r.NoFilesBefore?' It began before version '+r.NoFilesBefore+', the oldest one there are files of, so what was different before that is not known.':'';

/* on a rotation's page, under its dates. x: versionOn (stages.js) */
function versionRow(x,section,group,diff){
  const stale=getBoot().endgameTables,key=section+':'+group,out=[];
  if(x)out.push(versionButtons(x,id=>{const n=S.stageNav;n.group[section]=group;n.diff[key]=diff;n.version[key]=id;render()},older(x.r)),table('What was different',x.r,differences(x.r)));
  if(stale)out.push(h('div',{class:'note small add'},'The values of past versions were worked out with other tables than the current ones ('+stale.join(', ')+'), so newer changes are missing. Run tools/endgame_history.mjs again.'));
  return out;
}
/* on the page of an enemy opened from there. c: its stage context, en: the enemy as shown */
function versionBanner(x,c,en){
  if(!x)return null;
  if(x.other)return h('div',{class:'small mute add'},'This variant is not in this stage, so its values are the current ones.');
  const r=en.row||{},own=differences(x.r).filter(d=>d.kind==='monster'&&d.row.MonsterID===r.MonsterID||d.kind==='monsterTemplate'&&d.row.MonsterTemplateID===r.MonsterTemplateID||d.kind==='monsterSkill'&&(r.SkillList||[]).includes(d.row.SkillID));
  const pick=id=>{Object.assign(S,{wantStage:{stage:c.stageId,wave:c.wave,group:c.group,from:[...c.from.split('/').slice(0,3),id].join('/'),was:c},stageCtx:null});render()};
  return h('div',{class:'add'},versionButtons(x,pick,(x.v&&!isSame(x.v)?' Its ability files are the current ones, with the numbers of then.':'')+(own.length?'':' Nothing about this enemy itself was different.')),own.length?table('What was different about this enemy',x.r,own):null);
}
export {versionRow, versionBanner};
