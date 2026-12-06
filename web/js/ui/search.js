/* The search page (#/search?q=…), opened with Enter in the search box. Where the sidebar shows a short list, this
   shows every match with its IDs: entries (and what matched), skills by ID or name, and ability definitions by name.
   Entries the lists hide (e.hidden: FateRin and GridFight skill pools) are left out unless the box is ticked (&hidden=1). */
import {S} from '../core/state.js';
import {h} from './dom.js';
import {isLoaded, need, Pending} from '../core/remote.js';
import {imgEl} from './images.js';
import {openEntity, openTrace} from './text.js';
import {GROUPS} from './sidebar.js';
import {render} from './app.js';
import {isCw} from '../core/cw.js';

const FIRST=100,MOST=2000;
const KIND_NAME={ability:'Ability',modifier:'Modifier',template:'Task template',pool:'Skill pool',made:'Modifier made from a template'};
/* the skills each entry shows, by entry number; made once per skills file */
let skillsBy=null,skillsFrom=null;
function skillsOf(no){
  const x=need('skills');
  if(skillsFrom!==x){skillsBy=new Map();for(const s of x.list)for(const o of s[4]){if(!skillsBy.has(o))skillsBy.set(o,[]);skillsBy.get(o).push(s)}skillsFrom=x}
  return skillsBy.get(no)||[];
}
/* a section with its first rows, and a button for the rest */
function section(key,title,rows,head,row){
  if(!rows.length)return null;
  const all=!!S.searchAll[key],shown=rows.slice(0,all?MOST:FIRST);
  return h('section',{class:'results'},h('h3',null,title+' ('+rows.length.toLocaleString('en-US')+')'),
    h('table',null,h('thead',null,h('tr',null,head.map(x=>h('th',null,x)))),h('tbody',null,shown.map(row))),
    rows.length>shown.length?h('p',{class:'small'},all?h('span',{class:'mute'},'The first '+MOST.toLocaleString('en-US')+' are shown; a longer search narrows the list.')
      :h('button',{class:'link',onclick:()=>{S.searchAll[key]=true;render()}},'Show '+(rows.length>MOST?'the first '+MOST.toLocaleString('en-US'):'all '+rows.length.toLocaleString('en-US')))):null);
}
/* an ability definition opens on its file's page; a pool opens as the pool; a modifier made from a template opens the template */
function openDefinition(d){
  if(d.kind==='made'){const t=(S.defs.get(d.from[0])||[])[0];if(t)openDefinition(t);return}
  if(d.kind==='pool'){const en=S.ents.find(x=>x.group==='Skill pools'&&x.id===d.name);if(en)return openEntity(en)}
  const file=S.ents.find(x=>x.group==='Ability files'&&x.file===d.file);if(!file)return;
  Object.assign(S,{mode:'viewer',sel:file,tab:'abilities',def:d,wantDef:null,skillLevel:null,stageCtx:null,wantStage:null,notFound:null});render();
}
const entry=e=>h('button',{class:'link',title:e.group+' '+e.id,onclick:()=>openEntity(e)},imgEl(e.icon,'','thumb'),e.label);

function searchPage(){
  const q=(S.query||'').trim(),low=q.toLowerCase();
  if(!q)return h('div',null,h('h2',null,'Search'),h('p',{class:'mute'},'Type in the search box and press Enter. Names, IDs (also skill IDs), file names and ability definition names are searched.'));
  const missing=['search','skills','defs'].filter(k=>!isLoaded(k));if(missing.length)throw new Pending(missing);
  const extra=need('search'),num=/^\d+$/.test(q),withHidden=!!S.searchHidden;
  const matches=e=>(e.label+' '+(e.sub||'')+' '+e.id+' '+(extra[e.no]||'')).toLowerCase().includes(low);
  /* Currency Wars entries have their own section and search page */
  const hidden=S.ents.filter(e=>e.hidden&&!isCw(e)),hiddenMatches=hidden.filter(matches).length;
  const hiddenPools=new Set(hidden.filter(e=>e.group==='Skill pools').map(e=>e.id));

  /* entries: what the sidebar finds, all of it, with the reason */
  const ents=S.ents.filter(e=>!isCw(e)&&(withHidden||!e.hidden)&&matches(e)).map(e=>{
    const exact=String(e.id)===q||(e.ids||[]).some(x=>String(x)===q)||skillsOf(e.no).some(s=>String(s[0])===q);
    const variant=e.group==='Monsters'&&(e.ids||[]).find(x=>String(x).includes(low)&&x!==e.id);
    const skill=skillsOf(e.no).find(s=>String(s[0])===q)||skillsOf(e.no).find(s=>String(s[0]).includes(low));
    const why=e.label.toLowerCase().includes(low)?'name':String(e.id).includes(low)?'ID':(e.sub||'').toLowerCase().includes(low)?'subtitle'
      :variant?'variant '+variant:skill?'skill '+skill[0]+(skill[3]?' ('+skill[3]+')':''):'file name';
    return {e,exact,why,rank:exact?0:e.label.toLowerCase().startsWith(low)?1:2};
  }).sort((a,b)=>a.rank-b.rank||GROUPS.indexOf(a.e.group)-GROUPS.indexOf(b.e.group)||String(a.e.label).localeCompare(b.e.label));

  /* skills, by ID or name */
  const sk=need('skills'),skills=sk.list.filter(s=>String(s[0]).includes(low)||s[3].toLowerCase().includes(low))
    .sort((a,b)=>(String(b[0])===q)-(String(a[0])===q)||(b[3].toLowerCase().startsWith(low))-(a[3].toLowerCase().startsWith(low))||a[0]-b[0]);

  /* ability definitions, by name */
  const defs=need('defs').all.filter(d=>(withHidden||!(d.kind==='pool'&&hiddenPools.has(d.name)))&&d.name.toLowerCase().includes(low))
    /* modifiers AddModifier makes from a template (ReferenceModifierName) have no definition of their own */
    .concat([...S.instances].filter(([n])=>!S.defs.has(n)&&n.toLowerCase().includes(low)).map(([name,from])=>({name,kind:'made',file:'from '+from.join(', '),parent:'',from})))
    .sort((a,b)=>(b.name.toLowerCase()===low)-(a.name.toLowerCase()===low)||(b.name.toLowerCase().startsWith(low))-(a.name.toLowerCase().startsWith(low))||a.name.localeCompare(b.name));

  const byNo=new Map(S.ents.map(e=>[e.no,e]));
  const owners=s=>{const all=s[4].map(n=>byNo.get(n)).filter(Boolean),list=withHidden?all:all.filter(e=>!e.hidden),left=all.length-list.length;
    if(!all.length)return h('span',{class:'mute'},'none found');
    return [list.slice(0,6).map((e,i)=>[i?', ':'',h('button',{class:'link',title:'Opens its Skill text at this skill',onclick:()=>{const v=e.group==='Monsters'&&e.variants.find(r=>(r.SkillList||[]).includes(s[0]));if(v)S.variant[e.key]=v.MonsterID;openTrace(e,s[0])}},e.label)]),list.length>6?h('span',{class:'mute'},' and '+(list.length-6)+' more'):null,left?h('span',{class:'mute'},(list.length?' · ':'')+left+' hidden'):null]};
  const parts=[
    section('ents','Entries',ents,['Name','Type','Subtitle','ID','Matched'],x=>h('tr',{class:x.exact?'idmatch':null},h('td',null,entry(x.e)),h('td',null,x.e.group,x.e.hidden?h('span',{class:'mute small'},' (hidden)'):null),h('td',{class:'mute'},x.e.sub||''),h('td',{class:'mono'},String(x.e.id)),h('td',{class:'mute small'},x.why))),
    section('skills','Skills',skills,['Skill ID','Name','Trigger','Table','Used by'],s=>h('tr',{class:String(s[0])===q?'idmatch':null},h('td',{class:'mono'},String(s[0])),h('td',null,s[3]||h('span',{class:'mute'},'no name')),h('td',{class:'mono'},s[2]),h('td',{class:'mute small'},sk.files[s[1]]),h('td',null,owners(s)))),
    section('defs','Ability definitions',defs,['Name','Kind','File','Inside'],d=>h('tr',null,h('td',{class:'mono'},h('button',{class:'link',onclick:()=>openDefinition(d)},d.name)),h('td',null,KIND_NAME[d.kind]||d.kind),h('td',{class:'mono small'},d.file.split('/').pop().replace(/\.json$/i,'')),h('td',{class:'mono small'},d.parent||''))),
  ].filter(Boolean);
  const counts=[[ents.length,'entry','entries'],[skills.length,'skill','skills'],[defs.length,'definition','definitions']].filter(x=>x[0]).map(([n,a,b])=>n.toLocaleString('en-US')+' '+(n===1?a:b)).join(' · ');
  /* what the lists hide, e.g. "59 skill pools" */
  const kinds=Object.entries(hidden.reduce((a,e)=>(a[e.group]=(a[e.group]||0)+1,a),{})).map(([g,n])=>n+' '+g.toLowerCase()).join(', ');
  const toggle=hidden.length?h('label',{class:'small'},h('input',{type:'checkbox',checked:withHidden,onchange:e=>{S.searchHidden=e.target.checked;render()}}),' Include hidden entries',
    h('span',{class:'mute'},' ('+kinds+' that the lists leave out'+(!withHidden&&hiddenMatches?'; '+hiddenMatches+' match this search':'')+')')):null;
  return h('div',{class:'searchpage'},h('h2',null,'Search: ',h('span',{class:'mono'},q)),toggle,
    h('p',{class:'mute small'},counts?counts+(num?'. Rows with a shaded background have exactly this ID.':'.'):'No matches.'),...parts);
}
export {searchPage};
