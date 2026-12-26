/* The "AI file" tab: an enemy's AI file nearly as it is, in the look of the Abilities tab (user, 2026-12-23: "the more raw version of the AI
   file and the default list to be shown … kinda like how the Abilities tab viewer shows", beside the tabs that explain it (ui/aitabs.js), as
   "maybe someone could figure out the things that aren't clear to you"). The whole file on one page, the list of its decisions beside it; and what the
   file refers to and no other page shows: the list of skills in the tables, its numbers and variables, whom the config lets each skill aim at, and
   what the names of targets stand for */
import {S} from '../core/state.js';
import {isObj, short, stem, val} from '../core/decode.js';
import {gameName} from '../core/entities.js';
import {rows} from '../core/text.js';
import {abilityGroups} from '../core/queries.js';
import {mapAll} from '../core/remote.js';
import {namesOf, partsOf, numbersOf, typeOf} from '../core/ai.js';
import {configBase} from '../core/scans.js';
import {h, fmt, $} from './dom.js';
import {monsterLink} from './format.js';
import {fieldNode, formula, namesUsed, annotate, LABEL, folded, openDef, showDef} from './ability.js';
import {viewOf, noFile, skill, skillRowOf, scoreWords, mono, mute, listed} from './ai.js';
import {afterRender, settlePlace} from './router.js';
import {render} from './app.js';

/* ----- the part that is picked in the list, or by an address (at=7) ----- */
const placeOf=en=>en.key+'|'+(S.variant[en.key]||'');
const picked=en=>S.aiAt&&S.aiAt.of===placeOf(en)?S.aiAt.id:null;
/* the place in the history keeps where the page is then (ui/router.js) */
const partInView=()=>{const e=S.aiAt&&$('aipart-'+S.aiAt.id);if(e){e.scrollIntoView({block:'start'});settlePlace()}};
/* opens the tab at one decision */
function openPart(en,id){S.aiAt={of:placeOf(en),id};S.tab='aifile';render();afterRender(partInView)}

/* ----- how the file's fields are shown ----- */
const plain=o=>Array.isArray(o)?o.map(plain).join(' › '):!isObj(o)?String(o):typeOf(o)==='TargetAlias'?String(o.Alias):(t=>{const f=Object.entries(o).filter(([k])=>k!=='$type').map(([k,x])=>(k==='Sequence'||k==='Predicate'?'':k+': ')+plain(x));return (t||'')+(f.length?(t?'(':'')+f.join(', ')+(t?')':''):'')})(typeOf(o));
/* the names in a target's expression ("AllLightTeam.RemoveServant") that the files explain */
const namesIn=(v,a)=>namesOf(a).filter(n=>Object.hasOwn(v.piece.targets,n));
function targetNode(v,a){
  const known=namesIn(v,a);
  return h('span',{class:'tip',title:known.length?known.map(n=>n+' in '+stem(v.piece.targets[n].file)+': '+plain(v.piece.targets[n].def)).join('\n'):'No file in the data folder says what this name stands for'},a);
}
/* a skill's name in the files, with its name in the game: opens its ability */
const skillNode=(v,key)=>{const r=skillRowOf(v,key);return h('span',null,key,r&&gameName(r.SkillName)?[' (',skill(v,key),')']:v.skills.has(key)?'':h('span',{class:'mute small'},' (not a skill of this enemy)'))};
const contextOf=v=>({def:{name:'',file:v.path,kind:'ai',body:{}},pm:new Map(),skill:null,custom:v.custom,show:(k,x)=>k==='SkillName'&&typeof x==='string'?skillNode(v,x):typeOf(x)==='TargetAlias'&&typeof x.Alias==='string'&&Object.keys(x).length===2?targetNode(v,x.Alias):null});

/* one thing of the file with its simple fields on the same line, and what has parts of its own below: a condition or a task is mostly one line.
   label: the field it is in */
const NO_LABEL=new Set(['PredicateList','TaskList','Sequence']);
/* a number that the game data leaves out, where the thing means nothing without it */
const LEFT_OUT={DefineDynamicValue:['ResetValue','0'],TargetIndex:['IndexValue','0, the first']};
const leftOut=(type,x)=>{const [k,is]=LEFT_OUT[type]||[];return k&&!(k in x)?h('span',{class:'mute small tip',title:'The file has no '+k+' here. A 0 is never written in this field, so it is taken as 0 (concluded).'},'(no '+k+': '+is+')'):null};
/* fields whose meaning no file tells: what was found out about them, and how sure it is (on hover) */
const MEANING={
  TargetSortByFormation:'In the order they stand in battle, from the left: position 4 of the team first, position 1 last. With HighestFirst from the right: position 1 first. Checked in game with the first attack of Furiae Praetor, which hits positions 4, 3 and 2.',
  SortConfig:'Concluded: which of several to prefer, by how many stacks they have of the effect named in it. An empty one stands only with marks that do not stack, so it changes nothing.',
  /* user, 2026-12-24: "it only appears on abilities that change targets in their effect", "it interacts in some way with phainon's coreflames"; both hold */
  IsDynamicTarget:'In version 4.8 only Phainon’s passive reads it (certain). Without it, he gains Coreflame as soon as the skill is aimed at him. With it, he gains it only once he is attacked, or marked as its target: the ability can still change who that is (concluded: nearly all skills with it do so). It came with him in Version 3.4.'};
const fieldName=k=>MEANING[k]?h('span',{class:'k tip',title:MEANING[k]},LABEL[k]||k):LABEL[k]||k;
function block(x,ctx,label){
  const type=x.$type?short(x.$type):null,flat=[],deep=[],at=type?{...ctx,task:type}:ctx;
  for(const [k,y] of Object.entries(x))if(k!=='$type'){const s=fieldNode(k,y,at,x);if(s!==null)flat.push(h('span',null,h('span',{class:'k'},fieldName(k),': '),s,h('span',{class:'mute small'},annotate(k,y,at,x))));else deep.push([k,y])}
  return h('div',{class:'step'},h('div',{class:'ailine'},label?h('span',{class:'k'},label):null,type?h('span',{class:MEANING[type]?'type tip':'type',title:MEANING[type]||null},type):null,flat,leftOut(type,x)),deep.map(([k,y])=>under(k,y,at,deep.length===1&&NO_LABEL.has(k)?null:LABEL[k]||k)));
}
function under(k,y,ctx,label){
  if(!Array.isArray(y))return block(y,ctx,label);
  const one=x=>{const s=isObj(x)&&!ctx.show(k,x)?null:fieldNode(k,x,ctx,{});return s===null?null:h('div',{class:'kv'},s)};
  if(y.length===1&&isObj(y[0])&&!one(y[0]))return block(y[0],ctx,label);
  return [label?h('div',{class:'kv k'},label):null,y.map(x=>one(x)||block(x,ctx))];
}

/* ----- the list of skills in the tables ----- */
/* a skill that is not one of the enemy's own */
const otherSkill=id=>{const r=rows('monsterSkill').find(x=>x.SkillID===id);return r?[h('span',null,r.SkillTriggerKey||''),mute((gameName(r.SkillName)?'('+gameName(r.SkillName)+') ':'')+'not in this enemy’s skill list')]:mute('not in MonsterSkillConfig')};
const listField=v=>v.ownList?'OverrideAISkillSequence':'AISkillSequence';
const usesList=d=>JSON.stringify(d).includes('UseSequencedSkill');
function listPart(v){
  const by=partsOf(v.d).flatMap(function all(x){return x.list?x.list.flatMap(all):usesList(x.d)?[x.no]:[]}),raw=v.ownList?v.en.row.OverrideAISkillSequence:v.en.template.AISkillSequence;
  return h('section',{class:'aipart',id:'aipart-list'},h('h4',null,listField(v),mute(' the default list, in ',v.ownList?'MonsterConfig, row '+v.en.row.MonsterID:'MonsterTemplateConfig, row '+v.en.template.MonsterTemplateID)),
    h('div',{class:'small mute'},by.length?['Read by decision ',listed(by.map(String)),' (UseSequencedSkill).']:'Not read by this AI file: none of its decisions has UseSequencedSkill.'),
    h('div',{class:'tree'},h('div',{class:'step'},v.list.map((id,i)=>{const r=v.rows.find(x=>x.SkillID===id);return h('div',{class:'ailine'},h('span',{class:'k'},i+1),h('span',{class:'formula',title:'In the table: '+JSON.stringify(raw[i])},id),r?skillNode(v,r.SkillTriggerKey):otherSkill(id))}))));
}

/* ----- the decisions ----- */
const skillsIn=(o,out=new Set())=>{if(Array.isArray(o))o.forEach(x=>skillsIn(x,out));else if(isObj(o)){const n=typeOf(o);if(n==='UseSkill')out.add(o.SkillName);else if(n==='UseSequencedSkill')out.add('');for(const k in o)skillsIn(o[k],out)}return out};
const skillLabel=(v,key)=>{const r=skillRowOf(v,key),n=r&&gameName(r.SkillName);return key?key+(n?' ('+n+')':''):'the next of its list'};
const flatParts=l=>l.flatMap(x=>x.list?flatParts(x.list):[x]);
const WHAT={ConsiderAxisList:'when it can be used, and its score',RootTask:'what it does then'};
const fieldsOf=d=>Object.entries(d).filter(([k])=>!['$type','DecisionName','DecisionGroupName','DecisionList'].includes(k)).sort((a,b)=>(a[0]==='RootTask')-(b[0]==='RootTask'));
const capOf=(k,group)=>h('div',{class:'cap'},k,WHAT[k]?h('span',{class:'nm mute'},' '+(group?'when its decisions can be used, and their score':WHAT[k])):null);
/* its fields: simple ones on one line, then the conditions, then the tasks */
function decisionBody(d,ctx,group){
  const flat=[],deep=[];for(const [k,x] of fieldsOf(d)){const s=fieldNode(k,x,ctx,d);if(s!==null)flat.push(h('span',null,h('span',{class:'k'},k+': '),s));else deep.push([k,x])}
  return h('div',{class:'tree'},h('div',{class:'ailine'},flat),deep.map(([k,x])=>[capOf(k,group),(Array.isArray(x)?x:[x]).map(y=>block(y,ctx))]));
}
const headOf=(v,x)=>[h('span',{class:'ainum'},x.no),' ',x.d.DecisionName||'(no name)',' ',h('span',{class:'mute small'},[...skillsIn(x.d.RootTask)].map(k=>skillLabel(v,k)).join(' / '))];
const decisionPart=(v,x,ctx)=>h('section',{class:'aipart',id:'aipart-'+x.no},h('h4',null,headOf(v,x)),decisionBody(x.d,ctx));
const groupPart=(v,x,ctx)=>h('section',{class:'aigroup'},h('h4',null,x.group||'(no name)',mute(' group of '+(n=>n+(n===1?' decision':' decisions'))(flatParts([x]).length))),decisionBody(x.d,ctx,true),h('div',{class:'step'},x.list.map(y=>partNode(v,y,ctx))));
const partNode=(v,x,ctx)=>x.list?groupPart(v,x,ctx):decisionPart(v,x,ctx);

/* ----- the boxes above the file ----- */
/* a number, or a formula written out */
const amount=(x,sign='')=>typeof x==='number'?sign+fmt(x):isObj(x)&&x.PostfixExpr?[sign,formula(x,new Map())]:sign+JSON.stringify(x);
const asked=x=>amount(x.value,x.op==='='?'':x.op+' ');
const setTo=x=>x.count?'the number of '+x.count:x.from?x.from.name+' of '+x.from.on.a:x.add===undefined?amount(x.value):typeof x.add==='number'&&x.add<0?'− '+fmt(-x.add):amount(x.add,'+ ');
/* values, each once, with the decisions they are in on hover; a click opens the first of these */
function valuesNode(v,list,words){
  const by=new Map();for(const x of list){const k=JSON.stringify([x.op,x.value,x.add,x.count,x.from]);if(!by.has(k))by.set(k,{x,nos:new Set()});if(x.no)by.get(k).nos.add(x.no)}
  const num=x=>typeof x.value==='number'?x.value:Infinity;
  return [...by.values()].sort((a,b)=>num(a.x)-num(b.x)).map(({x,nos},i)=>[i?', ':'',nos.size?h('button',{class:'link formula',title:'Decision'+(nos.size>1?'s ':' ')+[...nos].join(', '),onclick:()=>openPart(v.en,[...nos][0])},words(x)):h('span',{class:'formula'},words(x))]);
}
/* where a number starts, as on the Skill order tab */
function firstOf(v,x){
  if(x.on)return mute('the number of '+x.on);
  const c=v.custom.get(Number(x.hash)),lost=!c&&v.piece.lost[x.hash];
  return c?[h('span',{class:'formula'},fmt(Number(val(c.value)))),mute(' CustomValues')]:lost?h('span',{class:'tip mute small',title:'The enemy’s config lists it without a value'+(lost.value===undefined?'.':'; most other enemies start with '+lost.value+'.')},'left out'):h('span',{class:'tip mute small',title:'Neither the enemy’s config nor its row in MonsterConfig has it; taken as 0.'},'not given');
}
function numbersTable(v,list){
  const g=abilityGroups(v.en),defs=[...new Set([...g.groups.flatMap(x=>x.names).flatMap(n=>S.defs.get(n)||[]),...g.mods,...g.templates])],used=mapAll(defs,d=>namesUsed(d.body,new Set()));
  const inThem=x=>[...new Map(defs.filter((d,i)=>used[i].has(Number(x.hash))||used[i].has(x.name)).map(d=>[d.name,d])).values()];
  return h('div',{class:'scroll'},h('table',{class:'aitable'},h('tr',null,['Name','First value','Asked for','Set to','Also used by'].map(t=>h('th',null,t))),list.map(x=>{
    const also=x.on?[]:inThem(x),links=also.map((d,i)=>[i?', ':'',h('button',{class:'link',onclick:()=>showDef(d)},d.name)]);
    return h('tr',null,h('td',{class:'mono'},x.name),h('td',null,firstOf(v,x)),h('td',null,valuesNode(v,x.asked,asked),x.read.length?mute(x.asked.length?', in a formula':'in a formula'):x.asked.length?'':mute('never')),h('td',null,x.set.length?valuesNode(v,x.set,setTo):mute('never')),
      h('td',{class:'small'},x.on?mute('another enemy’s'):!also.length?'only this file':also.length>3?h('details',null,h('summary',null,also.length+' abilities, modifiers and task templates'),links):links));
  })));
}
const variablesTable=list=>h('div',{class:'scroll'},h('table',null,list.map(([field,x])=>h('tr',null,h('td',{class:'mono'},x.Name),h('td',{class:'formula'},fmt(x.Value===undefined?'':typeof x.Value==='boolean'?String(x.Value):x.Value)),h('td',{class:'mute small'},short(x.$type||'')+(field==='VariableList'?'':' · '+field))))));
/* whom each skill can be aimed at, from the config's SkillList: every field of TargetInfo as a column */
function skillsTable(v,list,ctx){
  const cols=[...new Set(list.flatMap(s=>Object.keys(s.TargetInfo||{})))],cell=(k,x)=>{if(x===undefined)return '';const s=fieldNode(k,x,ctx,{});return s===null?block(x,ctx):s};
  return h('div',{class:'scroll'},h('table',{class:'aitable'},h('tr',null,['Name','UseType',...cols.map(k=>['TargetInfo.',fieldName(k)]),'EntryAbility'].map(t=>h('th',null,t))),
    list.map(s=>h('tr',null,h('td',{class:'mono'},skillNode(v,s.Name)),h('td',{class:'mono'},s.UseType||''),cols.map(k=>h('td',{class:'mono'},cell(k,(s.TargetInfo||{})[k]))),h('td',{class:'mono'},S.defs.has(s.EntryAbility)?h('button',{class:'link',onclick:()=>openDef(s.EntryAbility)},s.EntryAbility):s.EntryAbility||'')))));
}
/* the names of targets in the file and those that their own entries go by */
function targetNames(v){
  const all=v.piece.targets,out=new Map(),more=o=>{if(Array.isArray(o))o.forEach(more);else if(isObj(o)){if(typeOf(o)==='TargetAlias')for(const n of namesIn(v,o.Alias))if(!out.has(n)){out.set(n,all[n]);more(all[n].def)}for(const k in o)more(o[k])}};
  more(v.d);return [...out].sort((a,b)=>a[0].localeCompare(b[0]));
}
const namesTable=(list,ctx)=>h('div',{class:'scroll'},h('table',{class:'aitable'},h('tr',null,['Name','Stands for','Defined in'].map(t=>h('th',null,t))),list.map(([n,{def,file}])=>h('tr',null,h('td',{class:'mono'},n),h('td',null,h('div',{class:'tree'},(s=>s===null?block(def,ctx):s)(ctx.show('',def)))),h('td',{class:'mono small'},stem(file)+'.json')))));
/* the scores by which a skill picks its target, each group of factors under its name in the files; and how they are read (user, 2026-12-24, on the hand
   of Divine Skull: "how exactly did you figure out it's a sum") */
const SCORES=()=>[h('div',{class:'small mute'},'Each factor turns a value of the target (Source) into points (Mapper: xmin to xmax becomes ymin to ymax; one that is missing is 0). The points of the factors are added, or multiplied where CombineOperator says Mul. The target with the most points is picked.'),
  folded('aifile-scores-why','Why added, and why the most points (concluded)',()=>h('ul',{class:'ailist small'},
    h('li',null,h('b',null,'Added: '),'no file says so. But in version 4.8, Mul is the only CombineOperator that is ever written (168 of 550 factors), so a factor without one is something else. And some scores without one only work as a sum: AutoLock_Default gives 16,406,250 points for one mark, −100 for another, and 0 where a mark is missing. Multiplied, the first mark could never count.'),
    h('li',null,h('b',null,'The most points: '),'the Skill of Natasha, a heal, gives more points the lower the HP.')))];
function scoresTree(v,list,ctx){
  return h('div',null,SCORES(),h('div',{class:'tree'},list.map(([k,l])=>{const names=((v.skills.get(k)||{}).ComplexSkillAI||{}).Groups||[];
    return [h('div',null,skillNode(v,k),mute(' at the target with the highest ',scoreWords(v,k))),l.map((x,i)=>block(x,ctx,names.length===l.length?names[i].GroupName:undefined))]})));
}
function boxes(v,ctx){
  const file=v.file+'.json',cfg=v.en.config,numbers=numbersOf(v.d,configBase(v.en)),vars=['VariableList','GlobalVariableList'].flatMap(k=>(v.d[k]||[]).map(x=>[k,x])),skills=[...v.skills.values()].filter(s=>s.UseType!=='Passive'),names=targetNames(v),scores=Object.entries(v.piece.scores);
  return h('div',{class:'small cfgbox'},
    numbers.length?folded('aifile-numbers','Dynamic values of '+file+' ('+numbers.length+')',()=>numbersTable(v,numbers)):h('div',{class:'mute'},file+' uses no dynamic values.'),
    vars.length?folded('aifile-vars','Variables of '+file+' ('+vars.length+')',()=>variablesTable(vars)):null,
    names.length?folded('aifile-targets','Names of targets in it ('+names.length+')',()=>namesTable(names,ctx)):null,
    skills.length?folded('aifile-skills','Skills of '+cfg+'.json and whom each can be aimed at ('+skills.length+')',()=>skillsTable(v,skills,ctx)):null,
    scores.length?folded('aifile-scores','Scores that targets get, named by the skills of '+cfg+'.json ('+scores.length+')',()=>scoresTree(v,scores,ctx)):null,
    folded('aifile-raw','Raw JSON of '+file,()=>h('pre',null,JSON.stringify(v.d,null,2))));
}
/* which table names the file, and who else has it */
function sourceNote(v){
  if(v.en.aiPath)return h('div',{class:'note small'},mono(v.path),', named by AIPath of its config ',mono(v.en.config+'.json'),'. Nearly all others with a config name the general file of autoplay instead.');
  const r=v.en.row||{},t=v.en.template||{},same=[...rows('monsterTemplate').filter(x=>x.AIPath===v.path&&x!==t).map(x=>x.MonsterTemplateID),...rows('monster').filter(x=>x.OverrideAIPath===v.path&&!v.en.ids.includes(x.MonsterID)).map(x=>x.MonsterID)];
  const others=[...new Set(same.map(id=>S.ents.find(e=>e.group==='Monsters'&&(e.id===id||e.ids.includes(id)))).filter(e=>e&&e!==v.en&&e.key!==v.en.key))],links=()=>others.map((e,i)=>[i?', ':'',monsterLink(e.ids[0]),mute(' '+e.ids[0])]);
  return h('div',{class:'note small'},mono(v.path),v.own?[', named by this variant (OverrideAIPath of MonsterConfig '+r.MonsterID+'; its template names ',t.AIPath===v.path?'the same':mono(stem(t.AIPath||'none')),').']:', named by AIPath of MonsterTemplateConfig '+t.MonsterTemplateID+'.',
    !others.length?' No other enemy has it.':others.length>8?h('details',null,h('summary',null,others.length+' other enemies have it, too'),links()):[' Also the file of ',links(),'.']);
}

/* ----- the tab ----- */
function aiFileTab(en){
  const v=viewOf(en);if(!v.d)return noFile(v);
  const ctx=contextOf(v),parts=partsOf(v.d),count=flatParts(parts).length,now=picked(en);
  const item=(id,...what)=>h('button',{class:'item'+(now===id?' on':''),onclick:()=>openPart(en,id)},what);
  const inList=l=>l.map(x=>x.list?[h('div',{class:'cap'},h('span',{class:'nm'},x.group)),h('div',{class:'aisub'},inList(x.list))]
    :item(String(x.no),h('span',{class:'ainum'},x.no),' ',x.d.DecisionName||'(no name)',h('div',{class:'mute small'},[...skillsIn(x.d.RootTask)].map(k=>skillLabel(v,k)).join(' / '))));
  const nav=h('div',{class:'deflist'},v.list.length?[h('div',{class:'cap'},'Default list'),item('list',listField(v),h('div',{class:'mute small'},v.list.length+(v.list.length>1?' skills':' skill')+(usesList(v.d)?'':', not read by this file')))]:null,h('div',{class:'cap'},'DecisionList ('+count+')'),inList(parts));
  const view=h('section',{id:'defview',class:'aifile'},h('h3',null,v.file),h('div',{class:'small mute'},'AI file, '+count+(count===1?' decision':' decisions')+(v.d.AIName?', AIName: '+v.d.AIName:'')),
    h('div',{class:'small mute'},'A decision can be used when its conditions (ConsiderAxisList) are met; RootTask is what it does then. Of those that can be used, the one with the highest score is, at a tie the first (concluded).'),
    v.list.length?listPart(v):null,parts.map(x=>partNode(v,x,ctx)));
  return h('div',{class:'aifiletab'},sourceNote(v),boxes(v,ctx),h('div',{class:'split'},nav,view));
}

export {block, MEANING, aiFileTab, openPart, partInView, placeOf};
