/* The page Mechanics: Constants (user, 2026-12-30: "make the Constants page with all of the constants in the file / put the event stuff last"). The build puts it together:
   core/constants.js, with the texts of core/constanttexts.js. No row is folded away, so the browser's own search finds everything on the page. A setting without a
   text, as of a later version, has a row like all others, and a value that can't be read is shown as the file has it */
import {need} from '../core/remote.js';
import {gameName} from '../core/entities.js';
import {h, $, fmt} from './dom.js';
import {folded} from './ability.js';
import {itemLink, characterLink, characterOf} from './items.js';
import {questTitle} from './cwseason.js';
import {settlePlace} from './router.js';

/* names and paths break at their parts */
const parts=n=>n.split(/(?<=[_/])/).flatMap((p,i)=>i?[h('wbr'),p]:[p]),mono=x=>h('span',{class:'mono'},parts(String(x))),mute=(...x)=>h('span',{class:'mute'},x);
const HEAD=['Setting','Value','What it is for','How sure it is'];
const LEVEL={certain:['Certain','tested or seen in game, said by a text of the game, read in what the scripts of its windows do with the setting, or the name leaves no real doubt'],
  likely:['Likely','the name of the setting says so plainly, or other facts fit'],guess:['Guess','only an idea, mostly from the name'],unknown:['Not known','what was found out, if anything, is in the hints']};
const level=k=>h('b',{class:'sure '+k},LEVEL[k][0]);

/* ----- values ----- */
/* seconds, from a minute on also in minutes or hours */
const inWords=s=>{const u=[[3600,'hour'],[60,'minute']].find(([n])=>s>=n&&s%n===0);return u?[' ',mute('('+s/u[0]+' '+u[1]+(s===u[0]?'':'s')+')')]:null};
const simple=v=>typeof v==='number'?fmt(v):v===''?mute('empty'):typeof v==='string'?mono(v):String(v);
/* what a number stands for: an item, a mission of the story, or one of the missions with a reward. Without its table only the number is known */
const entryOf=(x,as,id)=>x[as+'s'][id],nameOf=(x,as,id)=>{const e=entryOf(x,as,id);return e&&gameName(e.name)};
function named(x,as,id){
  const e=entryOf(x,as,id),name=nameOf(x,as,id),number=h('span',{class:'formula'},String(id));
  if(!e)return h('div',null,number);
  if(as==='item')return h('div',null,number,' ',itemLink(id,name,e.icon));
  if(as==='mission'||!name)return h('div',null,number,' ',mute(name||'(no name)'));
  return h('div',null,number,' ',h('span',{class:'questname'},questTitle({title:e.name,finish:e.params&&{ParamInt1:e.params[0],ParamInt2:e.params[1],ParamInt3:e.params[2],Progress:e.params[3]}})));
}
function shown(x,as,v){
  if(as==='item'||as==='mission'||as==='quest'){
    if(typeof v==='number')return named(x,as,v);
    /* one below the other, unless none of them has a name */
    if(Array.isArray(v)&&v.every(n=>typeof n==='number')&&v.some(n=>nameOf(x,as,n)))return v.map(n=>named(x,as,n));
  }
  /* of a map: how many, and of what where the file still says it */
  if(v&&v.pairs)return v.pairs.map(([id,n])=>h('div',null,h('span',{class:'formula'},simple(n)),id===null?null:[' × ',x.items[id]?itemLink(id,gameName(x.items[id].name),x.items[id].icon):id]));
  if(Array.isArray(v))return v.length?h('span',{class:'formula'},v.map((n,i)=>[i?', ':'',simple(n)])):mute('an empty list');
  return [typeof v==='string'?simple(v):h('span',{class:'formula'},simple(v)),as==='time'&&typeof v==='number'?inWords(v):null];
}
const valueCell=(x,s)=>[s.unread!==undefined?[h('span',{class:'missing'},s.unread?'The site can’t read it. The file has:':'none in the file'),' ',s.unread?h('span',{class:'mono small'},s.unread):null]:shown(x,s.as,s.value),
  (s.before||[]).map(([version,v])=>h('div',{class:'small mute was'},'Until Version '+version+': ',shown(x,s.as,v)))];

/* ----- the lists that belong to a formula ----- */
/* the Trace points of every character (core/constants.js tracePoints). Folded, but on the page from the start, so that the browser's own search finds a name in it */
function traceList({each,by,none,tested}){
  if(!by.length)return h('div',{class:'note small'},'The site can’t read AvatarSkillTreeConfig of this version, so the list of all characters is missing here.');
  const label=id=>(characterOf(id)||{label:String(id)}).label,count=new Set(by.flatMap(([,l])=>l.map(([id])=>id))).size,both=by.some(([,l])=>l.some(x=>x.length>1)),HEADS=['Points','Skill levels','Characters'];
  const table=h('div',null,h('table',{class:'aitable tracetable'},h('tr',{class:'aphead'},HEADS.map(t=>h('th',null,t))),
      by.map(([n,l])=>h('tr',null,h('td',null,h('span',{class:'formula'},fmt(n*each))),h('td',{'data-head':HEADS[1]},fmt(n)),
        h('td',{'data-head':HEADS[2]},h('div',{class:'loot'},[...l].sort((a,b)=>label(a[0]).localeCompare(label(b[0]))||a[0]-b[0]).map(([id,version])=>h('span',null,characterLink(id),version?' ('+version+')':null))))))),
    none.length?h('p',null,'Without a Trace that levels up a skill in the data: ',none.map((id,i)=>[i?', ':'',characterLink(id)]),'.'):null,
    h('p',{class:'mute'},'For Traces at their highest levels, with the Technique and without the levels that Eidolons add. '+(both?'Where the Normal and the Novaflare version of a character have different points, both are listed.':'The Normal and the Novaflare version of a character have the same points.')+' The list is worked out from AvatarSkillTreeConfig whenever the data is updated.'),
    h('p',{class:'mute proof'},tested));
  const box=folded('const-traces','Trace points of all '+count+' characters at their highest levels',()=>table);if(!box.contains(table))box.append(table);
  return box;
}
const LISTS={traces:x=>x.traces&&traceList(x.traces)};

/* ----- the bar at the top: the selector of the sections, and the switch for the proofs -----
   It stays at the top while the page scrolls, and marks the section in view (user, 2026-12-30: "it's only on top and it jumps down / either freeze it on top or put it on
   the side / prbably freeze it"). All sections have a button; in a window where these would take four lines or more, a dropdown takes their place (styles.css) */
const scrolled=()=>$('main').scrollTop+document.documentElement.scrollTop;
/* the section that was asked for, and how far the page was scrolled then. It counts as the one in view until the page is scrolled on, as the last ones may be too short to get to the top */
let asked=null,watched=false;
function markSection(){
  const bar=document.querySelector('.constcats');if(!bar)return;
  if(asked&&Math.abs(scrolled()-asked.at)>1)asked=null;
  /* the last one that starts at the selector or above it; the first one from the start of the page */
  const end=bar.getBoundingClientRect().bottom+16,now=asked?asked.i:Math.max(0,[...document.querySelectorAll('.constsection')].findLastIndex(s=>s.getBoundingClientRect().top<=end));
  bar.querySelectorAll('button').forEach((b,i)=>{b.classList.toggle('on',i===now);if(i===now)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current')});
  bar.querySelector('select').value=now;
}
function toSection(i){
  const s=document.querySelectorAll('.constsection')[i];if(!s)return;
  s.scrollIntoView({block:'start'});asked={i,at:scrolled()};markSection();settlePlace();
}
/* the switch Proofs/Hints (user, 2026-12-30: "it wouldn't touch the "What is it for" column / it's just there is a lot of text and if someone doesn't want/need it then it can be turned
   off"; the same day: "make the proofs/hints unitcked by default"): the small texts of class proof, which say why a text is right or what was found out. The browser remembers it */
const PROOFS='hsr-proofs';let proofs=null;
const withProofs=()=>{if(proofs===null)try{proofs=localStorage.getItem(PROOFS)==='on'}catch{proofs=false}return proofs};
/* the page gets much shorter or longer: the first row that starts in sight stays where it is. Switched back in the same place, the page is exactly where it was before */
let flipped=null;
function showProofs(on){
  proofs=on;try{if(on)localStorage.setItem(PROOFS,'on');else localStorage.removeItem(PROOFS)}catch{}
  const page=document.querySelector('.constpage'),rect=e=>e.getBoundingClientRect(),end=rect(page.querySelector('.constcats')).bottom;
  const rows=[...page.querySelectorAll('.constsection :is(h3,p,li,tr)')].filter(e=>e.getClientRects().length&&!e.closest('.proof')&&rect(e).bottom>end);
  const row=rows.find(e=>rect(e).top>=end-1&&rect(e).top<innerHeight)||rows[0],was=row&&rect(row).top,both=[$('main'),document.documentElement];
  const at=scrolled(),back=flipped&&flipped.page===page&&flipped.width===innerWidth&&Math.abs(flipped.to-at)<=1;
  both.forEach(e=>{e.style.overflowAnchor='none'});page.classList.toggle('noproofs',!on);
  /* one of the two scrolls: the page's box, or the window on narrow screens */
  if(back)both.forEach(e=>{e.scrollTop=flipped.from});else if(row)both.forEach(e=>{e.scrollTop+=rect(row).top-was});
  flipped={page,width:innerWidth,from:at,to:scrolled()};
  markSection();settlePlace();requestAnimationFrame(()=>both.forEach(e=>{e.style.overflowAnchor=''}));
}
function selector(groups){
  const bar=h('div',{class:'chips constcats',role:'group','aria-label':'Sections'},groups.map((g,i)=>h('button',{onclick:()=>toSection(i)},g.title,mute(' '+size(g)))),
    h('select',{'aria-label':'Section',onchange:e=>toSection(+e.target.value)},groups.map((g,i)=>h('option',{value:i},g.title+' ('+size(g)+')'))),
    h('label',{title:'The small texts in the column '+HEAD[3]+', and the tests below the formulas'},h('input',{type:'checkbox',checked:withProofs(),onchange:e=>showProofs(e.target.checked)}),' Proofs/Hints'));
  asked=null;if(!watched){watched=true;document.addEventListener('scroll',markSection,{capture:true,passive:true})}
  /* its height, which changes with the window: a section starts below it (--catbar in styles.css) */
  new ResizeObserver((_,me)=>{if(!bar.isConnected)return me.disconnect();document.documentElement.style.setProperty('--catbar',bar.offsetHeight+'px');markSection()}).observe(bar);
  return bar;
}

/* ----- the page ----- */
function row(x,s){
  const sure=s.untexted?'unknown':s.sure,why=s.untexted?'This page has no text for it: its texts are for the settings of Version '+x.asOf+'.':s.why||(sure==='unknown'?null:'From its name.');
  return h('tr',null,h('td',null,h('div',{class:'mono'},parts(s.name)),s.until?h('div',{class:'small mute'},'Only in the files up to Version '+s.until):null),
    h('td',{'data-head':HEAD[1]},valueCell(x,s)),h('td',{'data-head':HEAD[2]},s.what||mute('not known')),h('td',{'data-head':HEAD[3]},level(sure),why?h('div',{class:'small proof'},why):null));
}
const size=g=>g.parts.reduce((n,p)=>n+p.list.length,0);
/* lost: the settings of which the file has a number, but not of what */
const NOTES=(x,lost)=>[
  ['Where the texts come from','the file has names and values, but no explanations. The texts were written for the settings of Version '+x.asOf+', after tests in the game, its texts, all versions of the file since 2.6, other tables, and the interface scripts.'],
  ['Interface scripts','the scripts of the game’s windows. They are part of the installed game ('+x.asOf+') and not on this site. Many settings are not used there: then the program itself, which can’t be read, may use them, or nothing does any more.'],
  ['Certain','means what a setting is for. That its value still holds in the game was only checked where the text says so.'],
  ['No longer used','is said where the game shows another number than the setting, or where what it was for is gone.'],
  ['Until Version …','the last version of the game’s files that had this value. The files from before Version 2.6 were not looked at.'],
  ...lost.length?[['Costs without an item',lost.length+(lost.length===1?' setting has':' settings have')+' a cost of which the file only keeps how many: '+lost.map(s=>s.name).join(', ')+'.']]:[]];
const NAMES={item:'ItemConfig',mission:'MainMission',quest:'QuestData'},listed=l=>l.map((n,i)=>(i?i===l.length-1?' and ':', ':'')+n).join('');
function constantsPage(){
  const x=need('constants');if(!x)return h('p',{class:'mute'},'ConstValueCommon, which has them, is not in the data folder.');
  const all=x.groups.flatMap(g=>g.parts.flatMap(p=>p.list)),count=k=>all.filter(s=>(s.untexted?'unknown':s.sure)===k).length;
  const from=Object.keys(NAMES).filter(k=>!x.lacks.includes(k)).map(k=>NAMES[k]);
  return h('div',{class:'ai constpage'+(withProofs()?'':' noproofs')},h('p',{class:'desc'},'All '+x.count+' settings of ConstValueCommon: limits, costs, times, IDs and other numbers that the game keeps in one place. The file does not explain them, so each text here says how sure it is. “Proofs/Hints” in the bar below also shows why.'),
    x.old?h('p',{class:'note small'},'The file of the newest version is not in the data folder. These are settings of older versions.'):null,
    x.lacks.length?h('p',{class:'note small'},listed(x.lacks.map(k=>NAMES[k]))+(x.lacks.length===1?' is':' are')+' not in the data folder, so what some numbers stand for has no name here.'):null,
    h('ul',{class:'ailist small'},Object.keys(LEVEL).map(k=>h('li',null,level(k),' ('+count(k)+'): '+LEVEL[k][1]))),
    selector(x.groups),
    x.groups.map(g=>h('section',{class:'constsection'},h('h3',null,g.title,h('span',{class:'mute small'},' '+size(g))),
      g.about?[h('p',{class:'small'},g.about.text),h('ul',{class:'ailist small'},g.about.formulas.map(([a,b,more,proof,list])=>h('li',null,a+': ',h('span',{class:'formula'},b),h('div',null,more),h('div',{class:'mute proof'},proof),list?LISTS[list](x):null))),
        g.about.proof?h('p',{class:'small mute proof'},g.about.proof):null]:null,
      h('table',{class:'aitable ordertable consttable'},h('tr',{class:'aphead'},HEAD.map(t=>h('th',null,t))),
        g.parts.map(p=>[p.title?h('tr',{class:'cwpart'},h('td',{colspan:'4'},h('b',null,p.title))):null,p.list.map(s=>row(x,s))])))),
    h('div',{class:'aifoot'},folded('const-notes','How this is read, and how sure it is',()=>h('ul',{class:'ailist small'},NOTES(x,all.filter(s=>s.value&&s.value.pairs&&s.value.pairs.some(([id])=>id===null))).map(([a,b])=>h('li',null,h('b',null,a+': '),b)))),
      h('p',{class:'small mute'},'From ConstValueCommon'+(from.length?'; the names of items and missions from '+listed(from):'')+'.')));
}
export {constantsPage};
