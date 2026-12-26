/* The tabs "Autoplay" and "AI file" of characters, memosprites and battle events (user, 2026-12-26: "go with layout A"): which ability is used and on whom, by
   points, and the file they stand in. What holds for all (who goes first, the start of a fight, the tags) is in ui/autoorder.js; the points become words in
   ui/scoring.js; the build collects it: core/autoplay.js. Enemies, and a battle event with a file like theirs, have the tabs of ui/aitabs.js instead.
   Characters and servants of Currency Wars have them, too (versionAutoplay; user, 2026-12-26: "yes, add them"). */
import {S} from '../core/state.js';
import {need} from '../core/remote.js';
import {rows, text} from '../core/text.js';
import {isObj, stem} from '../core/decode.js';
import {skillRows, entityLink} from '../core/queries.js';
import {isServantEntry, cwView, plotById} from '../core/cw.js';
import {gameName} from '../core/entities.js';
import {hasAuto, autoKey, asksOnly, pointsIn, LISTS, rulesIn} from '../core/autoplay.js';
import {h as make, fmt} from './dom.js';
import {folded, openDef, ref} from './ability.js';
import {skillHeading, openEntity} from './text.js';
import {render} from './app.js';
import {SELF, say, almost, inOrder, num, at, beyond, kindOf, isRead, rowsOf, rangeOf, totalOf, pct} from './scoring.js';
import {block} from './aifile.js';
import {noteList, listed, mono, mute, kindNo, kindChips, stepChips, joinGroups, joinLines, orderTable, tagNode, tagInfo, setNode, partLink} from './autoorder.js';

const AUTO_TABS=[['autoplay','Autoplay'],['aifile','AI file']],isAutoTab=tab=>AUTO_TABS.some(([k])=>k===tab);
const h=(t,a,...kids)=>make(t,a,...say(kids));
/* three decimals, but a small number keeps two digits: 0.0001 is no 0, as it decides between targets */
const nfmt=x=>{const a=Math.abs(x);if(a<1e-12)return '0';if(a<.01)return Number(x.toPrecision(2)).toFixed(12).replace(/0+$/,'');const r=Math.round(x*1000)/1000;return Math.abs(r)>=1000?r.toLocaleString('en-US'):fmt(r)};

/* ----- what is shown ----- */
/* mine: the rows of its skills, where they are not those of the entry (a battle event of Currency Wars has them in its character's) */
function viewOf(en,mine=skillRows(en)){
  const x=need(autoKey(en)),all=need('autoplay'),character=en.group!=='Battle Events',tags=x.tags||[];
  /* a rule: one of its own file, or of another, which the build put beside it */
  const rules=n=>x.own[n]?{...x.own[n],own:true}:x.rules[n]?{...x.rules[n].rule,file:x.rules[n].file}:null;
  /* effects by their name in the game; the internal name beside it where two have the same one (Faces of Elation ★ Plot Armor of either Trailblazer) */
  const label=n=>x.names[n]&&gameName(x.names[n]),shared=new Set(Object.keys(x.names).filter((n,i,l)=>label(n)&&l.some(m=>m!==n&&label(m)===label(n))));
  const effect=n=>()=>{if(!n)return 'an effect that the file does not name';const l=label(n);return S.defs.has(n)?[h('button',{class:'link'+(l?'':' mono small'),title:n,onclick:()=>openDef(n)},l||n),shared.has(n)?[' ',h('span',{class:'mono small mute'},n)]:'']:h('span',{class:'mono small tip',title:'Not among the files of the site'},n)};
  const tag=t=>()=>tagNode(t),avatar=id=>{const e=characterOf(id);return e?e.label:'character '+id};
  const group=n=>()=>h('span',{class:'mono tip',title:[...new Set(((x.groups||{})[n]||[]).map(avatar))].join(', ')},n);
  /* what its own abilities set in tags, by whom; a tag that they switch is no fixed fact about it */
  const sets=Object.entries(all.tags).flatMap(([n,t])=>(t.sets||[]).filter(s=>en.cwv?(s.cw||[]).includes(en.key):s.who===en.key&&(!s.only||(s.only==='Novaflare')===!!en.nova)).map(s=>({...s,tag:n}))),switched=new Set(sets.filter(s=>!s.on).map(s=>s.tag));
  const ctx={he:'the caster',his:'the caster’s',target:'the target',effect,tag,avatar,group,value:n=>()=>mono(n),has:t=>switched.has(t)?undefined:tags.includes(t),anyone:t=>{const i=all.tags[t]||{};return (i.has||[]).some(([g])=>g==='Characters')||(i.sets||[]).length>0}};
  const order=k=>[/^Skill0/.test(k)?0:1,k].join(),map=pointsIn(x),baseOf=k=>(x.bases||[]).find(b=>b.skills[k]);
  const skillsWith=ctx=>Object.entries(map).map(([key,s])=>{
    const r=mine.find(r=>r.SkillTriggerKey===key),aim=x.aims[key]||{},foes=/Enemy|Dark/.test(aim.TargetType||'Enemy')||aim.TargetType==='Caster',c={...ctx,foes,costs:!!r&&num(r.BPNeed)>0};
    return {key,s,r,aim,name:r&&text(r.SkillName)||null,type:r&&text(r.SkillTypeDesc)||null,pre:s.ComplexSkillAIPreCheck?rowsOf(s.ComplexSkillAIPreCheck,rules,c):null,go:rowsOf(s.ComplexSkillAI,rules,c),ultra:s.AIUltraSkillPriority};
  }).sort((a,b)=>order(a.key).localeCompare(order(b.key),'en',{numeric:true})),skills=skillsWith(ctx);
  /* Plot Armors (Currency Wars) that set tags on the character who has them, in the seasons of this version: [{e, tags: {tag: value}, fits, skills: with
     these tags}]. fits: the game lists the character for it (SuitableAvatarList), or lists nobody; whether others can get it is not in the files */
  const plots=en.cwv&&!isServantEntry(en)?[...new Set(Object.values(all.tags).flatMap(t=>(t.sets||[]).map(s=>s.plot)).filter(Boolean))].map(plotById).filter(e=>e&&e.cw.seasons.some(s=>en.cw.seasons.includes(s))).map(e=>{
    const set=Object.fromEntries(Object.entries(all.tags).flatMap(([n,t])=>(t.sets||[]).filter(s=>s.plot===e.id&&!s.on&&isObj(s.value)&&!s.value.IsDynamic).map(s=>[n,(s.value.FixedValue||{}).Value||0])));
    const suit=e.row.SuitableAvatarList||[];return {e,tags:set,fits:!suit.length||suit.includes(en.id),skills:skillsWith({...ctx,has:t=>t in set?set[t]>0:ctx.has(t)})};
  }):[];
  return {en,x,character,own:x.own,rules,tags,sets,skills,effect,path:x.path,tag,baseOf,plots,asks:!character&&asksOnly(en)};
}
const AIM={DarkSelect:'one enemy',LightSelect:'one ally',AllLightMember:'the whole team',AllDarkMember:'all enemies',AllLightTeam:'the whole team',AllDarkTeam:'all enemies',EnemySelect:'one enemy',AllEnemy:'all enemies',FriendSelect:'one ally',AllTeamMember:'the whole team',Caster:'the caster',CasterServant:'the caster’s memosprite'};
const aimOf=a=>a.TargetType?[AIM[a.TargetType]||mono(a.TargetType),a.AvoidSelf&&!/Enemy|Dark/.test(a.TargetType)?' (not the caster)':'',{TargetAdjoinEntity:' and those next to it',TargetAllTeammate:' and all others',TargetServantOrSummoner:' and its memosprite'}[a.SubTargetType]||(a.SubTargetType?[' and ',mono(a.SubTargetType)]:''),a.TargetFilter?mute(' (only some)'):'']:h('span',{class:'mute'},'—');
const picks=a=>/Select$/.test(a.TargetType||'');
const nameOf=(v,s,heading)=>[s.name?skillHeading(v.en,s.r,s.name):mono(s.key),h('span',{class:'mute small'},heading?' ':h('br'),[s.type,s.name?s.key:null].filter(x=>x&&x!==s.name).join(' · '))];

/* an ability in a sentence */
const named=s=>s.name?s.name+' ('+s.key+')':s.key;
const plotLink=e=>h('button',{class:'link',title:'Plot Armor '+e.id,onclick:()=>openEntity(e)},e.label);

/* ----- points in words ----- */
const val=(p,times)=>h('span',{class:'pts'},times?'× '+nfmt(p):nfmt(p));
/* the points by value: "20 % or less: 100 · 20–100 %: 100 → 1" */
function casesOf(x,w,times){
  if(x.spans===SELF)return [['the value itself',w===1?'':' × '+nfmt(w)]];
  const {src}=x,spans=src.bool||src.int?x.spans:inOrder(x.spans),out=[],p=y=>val(y*w,times);
  if(src.bool){const y=at(spans,1),n=at(spans,0);return [[src.few||'yes',': ',p(y)],[src.fewNot||'no',': ',p(n)]]}
  if(src.int){
    const runs=[];for(const v of src.of){const y=at(spans,v),l=runs[runs.length-1];if(y===undefined)continue;if(l&&Math.abs(l.y-y)<1e-9)l.to=v;else runs.push({from:v,to:v,y})}
    const name=v=>src.label?src.label[v]:String(v);
    const b=beyond(x),end=b===undefined?[]:[['… '+nfmt(b),': ',p(at(spans,b))]];
    return [...runs.map(r=>[r.from===r.to?name(r.from):src.label?src.of.filter(v=>v>=r.from&&v<=r.to).map(name).join(', '):r.from+'–'+r.to,': ',p(r.y)]),...end];
  }
  const show=src.ratio&&!src.plain?pct:y=>nfmt(y),same=l=>l.length===1&&l[0].y===l[0].z;
  let last=null;const list=spans.filter(r=>r.a!==r.b||!spans.some(q=>q!==r&&q.b===r.a&&q.z===r.y));
  for(const r of list){
    if(last!==null&&r.a>last&&show(last)!==show(r.a))out.push([show(last)+' to '+show(r.a),': ',mute('not given')]);
    const alone=v=>list.some(q=>q!==r&&q.a===v&&q.b===v),range=r.a===r.b?show(r.a):r.y!==r.z?(alone(r.a)?'above ':'')+(src.ratio&&!src.plain?nfmt(r.a*100):show(Math.max(r.a,0)))+' to '+(alone(r.b)?'below ':'')+show(r.b):alone(r.a)&&!alone(r.b)&&r===list[list.length-1]?'more than '+show(r.a):r.a<=0&&(alone(r.b)||src.ratio&&!src.plain&&almost(r.b))?'less than '+(src.ratio&&!src.plain?'100 %':show(r.b)):src.ratio&&almost(r.a)?'100 %':r===list[0]&&r.a<=0?(r===list[list.length-1]&&src.ratio?'0 to '+show(r.b):show(r.b)+' or less'):src.ratio&&!src.plain?nfmt(r.a*100)+' to '+pct(r.b):show(r.a)+(r===list[list.length-1]?' or more':' to '+show(r.b));
    out.push([range,': ',r.y===r.z?p(r.y):[p(r.y),' → ',p(r.z)]]);last=r.b;
  }
  return out;
}
const joined=l=>l.flatMap((x,i)=>[i?' · ':'',x]);
const span=(lo,hi,times)=>{const s=times?'× ':'';return Math.abs(lo-hi)<1e-9?[s,nfmt(lo)]:[s,nfmt(lo),' to ',nfmt(hi)]};
const ruleTip=r=>r.rule?r.rule+(r.weight!==1?', weight '+r.weight:'')+(r.own?' (a rule of this file)':''):'';
const metWords=r=>r.met.filter(x=>x.src.bool).map(x=>at(x.spans,1)===1?x.src.is:x.src.not);
/* a group of targets that goes before or after all others, by its number in PriorityConfig */
const upperNo=k=>(need('autoplay').upper||{})[k],upperWords=k=>upperNo(k)>0?'before all others':upperNo(k)<0?'after all others':['in the group ',mono(k)];
const effectWords=e=>e.fail?['not used']:e.total!==undefined?[nfmt(e.total),' in total']:e.upper?[upperWords(e.upper)]:e.stop?['the rest does not count']:[kindOf(e.raw)];
/* what multiplies the points: by whose, where it is not the target's */
const by=m=>['× ',m.src.name&&!m.src.bool?['by ',m.src.name,': ']:m.src.bool&&m.src.about?[m.src.about,' ']:'',joined(casesOf(m,1,false))];
/* a Clamp that does not fix the points: its limits, if it has any */
const limitWords=([a,b])=>a===undefined&&b===undefined?'then PostProcessClamp, without limits in the file':[a===undefined?'':'not less than '+nfmt(a),a!==undefined&&b!==undefined?', ':'',b===undefined?'':'not more than '+nfmt(b)];
/* one row: [what counts, its details, points] */
function rowParts(r,pre){
  const tip=ruleTip(r),conds=r.conds.length?listed(r.conds):null;
  if(r.basic!==undefined)return {what:'its own points',small:mono('SkillBasicPower'),points:nfmt(r.basic)};
  if(r.missing)return {what:mono(r.rule),small:'this rule is not in the files',points:'?'};
  if(r.strange)return {what:r.rule?mono(r.rule):'the points of this ability',small:['not calculated: ',listed(r.strange.map(x=>mono(x))),r.strange.length>1?' are':' is',' new to this page. The AI file tab shows it as the file has it'],points:'?',tip};
  const notes=(r.when||[]).map(([x])=>x.src.note).filter(Boolean);
  if(r.end)return {what:conds||(metWords(r).length?listed(metWords(r)):'always'),small:r.effect.upper?['group ',mono(r.effect.upper),upperNo(r.effect.upper)===undefined?Object.keys(need('autoplay').upper||{}).length?', which has no number':', whose number is not in the data folder (PriorityConfig)':[', ',nfmt(upperNo(r.effect.upper))]]:notes.length?notes:null,points:effectWords(r.effect),end:true,tip};
  /* the factor is the sum of these */
  if(r.sum)return {what:'the sum of:',small:r.sum.map((x,i)=>{const p=rowParts(x,pre);return [i?h('br'):null,p.what,': ',h('span',{class:'pts'},p.points),p.small?[' (',p.small,')']:'']}),points:span(...rangeOf(r),true),tip};
  /* what a multiplying rule does where its conditions do not hold */
  const lines=l=>{const m=l.filter(Boolean);return m.length?m.map((d,i)=>[i?h('br'):null,d]):null},or0=conds&&r.times?'otherwise × 0':null,limit=r.limit?limitWords(r.limit):null;
  if(r.always!==undefined)return {what:conds||'always',small:lines([limit,or0]),points:span(r.always,r.always,r.times),tip};
  /* true or false: said once, with its points, if the other case changes nothing; else both cases */
  const {x}=r,{src}=x,none=r.times?1:0,yes=src.bool?at(x.spans,1)*r.w:0,no=src.bool?at(x.spans,0)*r.w:0,one=src.bool&&!r.scale.length&&(yes===none||no===none);
  return {what:src.bool?(yes===none&&no!==none?src.not:src.is):src.name,small:lines([one?null:joined(casesOf(x,r.w,r.times)),...r.scale.map(by),limit,conds&&['only if ',conds,or0?', '+or0:'']]),
    points:x.spans===SELF?'its value':one?span(yes===none?no:yes,yes===none?no:yes,r.times):span(...rangeOf(r),r.times),tip};
}
const offWords=(v,rows)=>{
  const off=rows.filter(r=>r.off.length).flatMap(r=>r.off),uniq=l=>[...new Set(l)],own=t=>v.tags.includes(t),all=uniq(off.map(x=>x.src.tag).filter(Boolean)),given=t=>v.plots.filter(p=>p.tags[t]>0&&!own(t)),l=all.filter(t=>!given(t).length),none=uniq(off.map(x=>x.src.any).filter(Boolean)),cost=off.some(x=>x.src.cost);
  const words=[...l.map(t=>[own(t)?'casters without ':'casters with ',v.tag(t)]),...none.map(t=>['teams with ',v.tag(t),' (no character has it)']),...(cost?['abilities that cost Skill Points']:[])];
  /* an end that waits for points which its rule never gives (Add_Pearl_EchoPoint: exactly 1, and it gives 1,000 or 0) */
  const never=rows.filter(r=>r.end&&r.off.length&&!r.off.some(x=>x.src.tag||x.src.any||x.src.cost));
  return [words.length?h('div',{class:'mute small'},'Left out, as they cannot apply here: rules for ',listed(words),'.'):null,
    all.filter(t=>given(t).length).map(t=>h('div',{class:'mute small'},'Only with the Plot Armor ',listed(given(t).map(p=>[plotLink(p.e),p.fits?'':' (this character is not among its Compatible Characters)'])),': rules for casters with ',v.tag(t),'.')),
    never.map(r=>h('div',{class:'mute small'},'“',effectWords(r.effect),'” of ',mono(r.rule),' never comes: it waits for ',{Equal:'exactly ',GreaterEqual:'at least ',LessEqual:'at most ',Less:'less than ',Greater:'more than '}[r.waits.CompareType||'Greater'],nfmt(num(r.waits.CompareValue)),num(r.waits.CompareValue)===1?' point':' points',', which the rule never gives.'))];
};
function pointsTable(v,rows,pre){
  const list=rows.filter(r=>!r.off.length&&!(r.always===0)),marks=list.filter(isMark),rest=list.filter(r=>!isMark(r));
  const line=r=>{const p=rowParts(r,pre);return h('tr',{class:p.end?'end':null},h('td',null,h('span',p.tip?{class:'what',title:p.tip}:null,p.what),p.small?h('div',{class:'mute small'},p.small):null),h('td',{class:'num'},p.points))};
  return [h('table',{class:'ptable'},h('tr',null,h('th',null,'What counts'),h('th',{class:'num'},'Points')),rest.length?rest.map(line):h('tr',null,h('td',null,h('span',{class:'mute'},'nothing')),h('td',{class:'num'},'0'))),
    marks.length?h('details',{class:'small'},h('summary',null,'Marks and forced random targets ('+marks.length+')'),h('table',{class:'ptable'},marks.map(line))):null,offWords(v,rows)];
}

/* marks that come first or last for every ability, and forced random targets: folded, as nearly every score has them */
const isMark=r=>/AITarget(Lower|Higher)Priority|NeedChaos/.test(JSON.stringify(r.srcs||[]));

/* ----- Basic ATK or Skill: the points by Skill Points left ----- */
function turnTable(v){
  const l=v.skills.filter(s=>s.pre&&!s.ultra);if(!l.length)return null;
  /* a column for each number only where it matters */
  const all=[1,2,3,4,5],of=l.map(s=>all.map(n=>totalOf(s.pre,n))),byPoints=of.some(c=>c.some(x=>JSON.stringify(x)!==JSON.stringify(c[0]))),cols=byPoints?all:[undefined];
  const cell=(s,n)=>{const x=totalOf(s.pre,n);return x?span(...x):x===undefined?h('span',{title:'One of its rules is not calculated, see below'},'?'):'not used'};
  /* abilities with a priority of their own (in 4.8 the Assist Skills of Himeko • Nova, and the same three in the skill pool from which the team gets them) */
  const own=s=>(s.s.ComplexSkillAIPreCheck||{}).AISkillPrecheckPriority,no=k=>{const n=(need('autoplay').precheck||{})[k];return n===undefined?'?':nfmt(n)},firsts=[...new Set(l.map(own).filter(Boolean))];
  /* what a Plot Armor changes: the abilities whose points are others with it */
  const range=(s,rows)=>{const t=all.map(n=>totalOf(rows,n));return t.some(x=>x===undefined)?undefined:t.every(x=>!x)?null:[Math.min(...t.filter(Boolean).map(x=>x[0])),Math.max(...t.filter(Boolean).map(x=>x[1]))]},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const plots=v.plots.filter(p=>p.fits).map(p=>({...p,l:l.map(s=>[s,range(s,s.pre),range(s,p.skills.find(q=>q.key===s.key).pre)]).filter(([,a,b])=>!same(a,b))})).filter(p=>p.l.length);
  return h('section',null,h('h3',null,'Which ability is used'),h('div',{class:'scroll'},h('table',{class:'aitable turntable'},h('tr',null,h('th',null,'Ability'),cols.map(n=>h('th',{class:'num'},n===undefined?'Points':n===1?'1 Skill Point left':n+' left'))),
    l.map(s=>h('tr',null,h('td',null,nameOf(v,s,true),own(s)?mute(' · priority ',mono(own(s)),' ('+no(own(s))+')'):null),cols.map(n=>h('td',{class:'num'},cell(s,n))))))),
    h('p',{class:'small mute'},'Of the abilities that can be used, the one with the most points is. “10 to 80” depends on the targets and on what is listed below; the best target counts.'),
    plots.map(p=>h('p',{class:'small'},'With the Plot Armor ',plotLink(p.e),' (it sets ',listed(Object.entries(p.tags).map(([t,n])=>[v.tag(t),' to '+nfmt(n)])),') the points are other: ',listed(p.l.map(([s,,b])=>[named(s),' ',b===null?'not used':b===undefined?'?':span(...b)])),'.')),
    firsts.length?h('p',{class:'small mute'},listed(firsts.map(k=>['Priority ',mono(k),' ('+no(k)+')'])),': in ',mono('AISkillPrecheckPriority'),', where all other abilities have 0. So if one of them can be used, it is used before the others, whatever their points (tested in normal fights with the Assist Skill of Himeko • Nova, 4.8).'):null);
}

/* ----- the Assist Skill that Himeko • Nova gives her team ----- */
/* Who uses it is a check in the game's own code. The files give it groups of characters in an order, and the name of a text by which an ability can set another
   one. That it goes by this order, that crowd control counts, and when she uses it herself, was tested in game by the user (4.8, 2026-12-26; the fights: ASSIST_FIGHTS) */
const characterOf=id=>S.ents.find(e=>e.group==='Characters'&&e.id===id);
/* characters by ID, those of one name once, as the two Trailblazers of a Path */
const people=ids=>listed([...new Map(ids.map(id=>[(characterOf(id)||{}).label||'character '+id,id]))].map(([n,id])=>characterOf(id)?h('button',{class:'link',title:'ID '+id,onclick:()=>openEntity(characterOf(id))},n):n));
/* what starts an ability in Currency Wars; of a Bond with versions, the version */
const startedBy=x=>{const e=S.ents.find(e=>e.key===x.key);return e?h('button',{class:'link',title:'Currency Wars, ID '+(x.of||e.id),onclick:()=>{if(x.of)S.cwVersion[e.key]=x.of;openEntity(e)}},x.name&&gameName(x.name)||e.label):''};
function assistCheck(v){
  for(const s of v.skills)for(const g of (s.s.ComplexSkillAIPreCheck||{}).Groups||[])for(const f of (v.rules(g.GroupName)||{}).Factors||[])if(kindOf(f.Source)==='SourceHimokeNovaAssist'&&isRead(f.Source))return f.Source;
  return null;
}
function assistSection(v){
  const c=assistCheck(v);if(!c)return null;
  const order=c.AstralExpressGroups||[],ids=n=>(v.x.groups||{})[n]||[];
  /* the game's name for a group: the ability whose linked characters (AvatarSkillLink) are all in it */
  const called=n=>{const s=v.skills.find(s=>{const l=s.r?rows('skillLink').filter(r=>r.SkillID===s.r.SkillID).flatMap(r=>r.LinkToAvatarIDList||[]):[];return l.length&&l.every(id=>ids(n).includes(id))});return s&&s.name||null};
  const others=new Map();for(const t of (need('autoplay').texts||{})[c.OverrideGroupsKey]||[])if(t.value!==order.join()){if(!others.has(t.value))others.set(t.value,[]);others.get(t.value).push(t)}
  return h('section',null,h('h3',null,'Who uses the Assist Skill'),
    h('p',{class:'small'},'If a use is left, the first of these lines with somebody in the team who is not under crowd control counts: whoever of them has a turn uses it, and all others leave it to them. '+(cwOnly(v.en)?'(Tested in normal fights, not in Currency Wars.)':'(Tested in game, see below.)')),
    h('ol',{class:'ailist small'},order.map(n=>h('li',null,called(n)?[h('b',null,called(n)),' (',mono(n),')']:mono(n),': ',ids(n).length?people(ids(n)):mute('nobody, or the data folder lacks GameCoreConstValue.json, which says who is in it'))),h('li',null,h('b',null,'Everybody'),', where the team has none of these or all of them are under crowd control')),
    (c.CtrlExcludeModifierNames||[]).length?h('p',{class:'small'},'Exception: ',listed(c.CtrlExcludeModifierNames.map(n=>v.effect(n))),c.CtrlExcludeModifierNames.length>1?' are':' is',' crowd control as well, but a companion who has it still counts. ',mute('Read from the files, not tested.')):null,
    h('p',{class:'small'},'Himeko • Nova herself uses it only while she has “Navigator’s Semaphore”, when her Skill cannot be used.'),
    [...others].map(([value,l])=>h('p',{class:'small'},l.every(t=>t.by)?'In Currency Wars an ability can set another order':'An ability can set another order',' (',mono(c.OverrideGroupsKey),'): ',value.split(',').flatMap((n,i)=>[i?' before ':'',called(n)||mono(n)]),', with ',
      listed([...l].sort((a,b)=>((a.by||[])[0]||{}).of-((b.by||[])[0]||{}).of).map(t=>[(t.by||[]).map(x=>[startedBy(x),' ']),(t.by||[]).length?['(',ref(t.def),')']:ref(t.def)])),'. ',mute('Read from the files, not tested.'))));
}

/* ----- when several are ready ----- */
const isUltra=s=>!!s.ultra||!s.pre;
/* a version of Currency Wars, or a battle event that is one Off-Field */
const cwOnly=en=>!!en.cwv||en.group==='Battle Events'&&/GridFight/.test(stem((en.cfgRow||en.dataRow||{}).__file||''));
function orderSection(v){
  const l=v.skills.filter(s=>s.ultra||isUltra(s)&&(s.go||[]).some(r=>r.basic!==undefined));if(!l.length||v.asks||v.en.group==='Servants'||isServantEntry(v.en))return null;
  const groups=v.character?[]:joinGroups(v.en.id).filter(g=>g.step!==undefined),steps=need('autoplay').steps;
  return h('section',null,h('h3',null,'When several Ultimates are ready'),h('p',{class:'small'},'Every Ultimate has a kind with a number, abilities of battle events have the same ones. Of those that are ready, the lowest number goes first; with the same number, the one that joined the fight first: battle events of buffs (as a Boundary Equation), then the characters from slot 1 to 4, then battle events of the stage or of an enemy. That is decided again after each one. '+(cwOnly(v.en)?'(Tested in normal fights, not in Currency Wars.)':'(Tested in game, see below.)')),kindChips(l.map(s=>s.ultra)),
    h('ul',{class:'ailist'},l.map(s=>h('li',null,nameOf(v,s,true),': ',s.ultra?['number ',kindNo(s.ultra),' (',mono(s.ultra),')']:'no kind (0), so before all others'))),
    v.character||!steps?null:[h('h4',{class:'joinhead'},'When it joins the fight'),stepChips(groups.map(g=>g.step)),h('div',{class:'joinlines small'},joinLines(v.en.id))],
    h('div',{class:'inset'},folded('ap-order','All Ultimates and battle events by kind',()=>orderTable(v.en))));
}

/* ----- a section for each ability, with its tables ----- */
/* abilities with the same scores are one section */
function grouped(v){const by=new Map();for(const s of v.skills){const k=JSON.stringify([s.s,s.aim]);by.has(k)?by.get(k).push(s):by.set(k,[s])}return [...by.values()]}
const tables=(v,s)=>h('div',{class:'two'},s.pre?h('div',null,h('h4',null,'Is it used? ',mute('points against the other abilities')),pointsTable(v,s.pre,true)):null,
  s.go?h('div',null,h('h4',null,picks(s.aim)?['Which target? ',mute('points of each target')]:isUltra(s)?['Points ',mute('no target to pick')]:['Points ',mute('no target to pick: it goes to ',aimOf(s.aim))]),pointsTable(v,s.go,false)):null);

/* of Currency Wars: whether the points of an ability are other than in the normal game */
const sourceOf=(v,s)=>(v.x.only||[]).includes(s.key)?'only in Currency Wars':(v.x.changed||[]).includes(s.key)?'changed in Currency Wars':'as in '+((v.baseOf(s.key)||{}).of==='nova'?'the Novaflare version':'the normal game');
/* what sets the tags of this entry, or tags of others from here */
const tagFacts=v=>[v.tags.length?h('div',null,joined(v.tags.map(v.tag))):null,
  [...new Set(v.sets.map(s=>s.tag))].map(n=>h('div',{class:'small'},tagNode(n),v.tags.includes(n)?' is set by its abilities: ':', set by its abilities: ',listed(v.sets.filter(s=>s.tag===n).map(setNode))))];
/* a file that holds only what is different: which abilities it leaves out, and whose file they are taken from */
const fileName=p=>p.split('/').pop(),whose=(v,of)=>of==='nova'?'the Novaflare version’s file':v.en.cwv?'the normal game’s file':'the normal version’s file';
const keysOf=(v,b)=>v.skills.filter(s=>b.skills[s.key]).map(s=>s.key);
function builtOn(v){
  const {x}=v,l=x.bases||[];if(!l.length)return x.of?'Currency Wars names no AI file for it: this is '+whose(v,x.of)+'.':null;
  return [x.lost?'This file is not in the data folder, so what it changes is missing here; shown is ':!Object.keys(x.skills).length?'This file is empty; shown is ':'It has no points for '+v.skills.filter(s=>v.baseOf(s.key)).map(s=>s.key).join(', ')+'; shown is ',
    listed(l.map(b=>['what '+whose(v,b.of)+' has'+(l.length>1?' for '+keysOf(v,b).join(', '):'')+' (',fileName(b.path),')'])),'.'];
}
const factsOf=v=>{const b=builtOn(v),n=v.en.cwv?otherTags(v):[];return h('dl',{class:'facts'},h('dt',null,v.x.inConfig?'Points in':'AI file'),h('dd',{class:'mono'},h('button',{class:'link',title:'Opens the AI file tab',onclick:()=>{S.tab='aifile';render()}},v.path),b?h('div',{class:'mute small'},b):null),
  v.tags.length||v.sets.length?[h('dt',null,'Tags'),h('dd',null,tagFacts(v),n.length?h('div',{class:'mute small'},'Other than in the normal game: ',joined(n),'.'):null)]:null)};
/* the tags that only its version in Currency Wars has, or lacks */
const otherTags=v=>Object.entries(need('autoplay').tags).flatMap(([n,t])=>(t.has||[]).filter(([g,id])=>g===v.en.group&&id===v.en.id).map(([,,how])=>[how==='also'?'':'no ',v.tag(n)]));
function autoplayTab(v){
  return h('div',{class:'ai auto'},factsOf(v),turnTable(v),assistSection(v),orderSection(v),
    v.asks?h('p',{class:'small'},v.skills.length===1?'The fight starts it and asks for a character. Autoplay only makes this pick, by the points under “Which target?”.':'The fight starts it. Autoplay picks between its abilities, by the points under “Is it used?”.'):null,
    v.asks?h('div',{class:'small'},h('b',null,'When it joins the fight'),joinLines(v.en.id)):null,
    grouped(v).map(l=>h('section',{class:'node abil'},h('h3',null,l.map((s,i)=>[i?mute(' and '):'',nameOf(v,s,true)]),h('span',{class:'mute small aim'},'aims at ',aimOf(l[0].aim),v.en.cwv?' · '+sourceOf(v,l[0]):'')),tables(v,l[0]))),
    h('div',{class:'aifoot'},folded('ap-notes','How this is read, and how sure it is',()=>h('div',null,h('ul',{class:'ailist small'},(assistCheck(v)?[ASSIST_FIGHTS,...NOTES]:NOTES).map(([a,b])=>h('li',null,h('b',null,a+': '),typeof b==='function'?b():b))),noteList('order','join',...v.character?[]:['steps','same'],'tags')))));
}
/* ----- how sure it is ----- */
const FIGHTS=[['Dan Heng • Permansor Terrae, Trailblazer (Remembrance), March 7th (The Hunt)','March 7th on both of her turns; Himeko • Nova on both turns with “Navigator’s Semaphore”','Dan Heng • Permansor Terrae on 1 turn, the Trailblazer on 2; Himeko • Nova on 1 turn without “Navigator’s Semaphore”'],
  ['Dan Heng • Permansor Terrae, Welt, Trailblazer (Remembrance)','Welt','Dan Heng • Permansor Terrae'],['Dan Heng • Permansor Terrae, Sunday, Welt','Welt','Dan Heng • Permansor Terrae and Sunday'],
  ['Trailblazer (Remembrance), Dan Heng • Permansor Terrae, Sparxie','Dan Heng • Permansor Terrae','Sparxie, on the first turn of the fight'],
  ['Sparxie, Pearl and one more who is no Trailblaze companion','Sparxie on the first turn of the fight; Pearl on the first turn after Himeko • Nova’s Skill','nobody'],
  ['Trailblazer (Preservation) as the only Trailblaze companion, Sparxie','Sparxie, once the Trailblazer was entangled','—']];
const ASSIST_FIGHTS=['Tested in game (4.8, 2026-12-26)',()=>['who uses the Assist Skill, in six fights with Himeko • Nova. In the first she had Eidolon 0, and no techniques were used.',
  h('table',{class:'aitable'},h('tr',null,['Her team','Used the Assist Skill','Had a use left, but did something else'].map(t=>h('th',null,t))),FIGHTS.map(r=>h('tr',null,r.map(t=>h('td',null,t))))),
  h('ul',{class:'ailist'},[
    'It fits the order in which the files give the groups to the check: with March 7th or Welt in the team, those of the second group left the use to them; without the first group one of the second used it, and Sparxie left it to them; without both, whoever’s turn came first.',
    'For the two fights with Welt only those who held back were noted; that Welt uses it in such teams is known from other fights.',
    'A use is enough, also before Himeko • Nova’s first Skill, as with Sparxie in the fight without companions.',
    'The priority counts before the points: on her first turn March 7th’s own Skill had 10,000 points against 1. She used it right after the Assist Skill, on the extra turn that this gave her.',
    ['Himeko • Nova: the check also gets the effect ',ref('MAvatar_HimekoNova_00_Skill02_Buff_Flag'),'. It comes with “Navigator’s Semaphore”, during which her Skill is turned off (',ref('MAvatar_HimekoNova_00_Skill02_Disable'),').'],
    ['Companions under crowd control do not count: Sparxie, who left the use to two free companions in one fight, used it in another while the Trailblazer, the only companion there, was entangled. By hand the Assist Skill can still be used under crowd control, by companions and by Himeko • Nova herself. Ten rules that nothing uses in 4.8 (Global_FactorGroups.json, names with 1510Assist) say the same in points about companions, the others, Himeko • Nova and crowd control.'],
    ['Read from the files, not tested: the exception Grudge Ablaze (',ref('MMonster_W5_Painter_00_Inferno'),'). It has the mark of crowd control (',mono('STAT_CTRL'),') as Entanglement has, but the check gets it in a list of effects to leave out (',mono('CtrlExcludeModifierNames'),'; the only one in 4.8). It fits that a character who has it still chooses what to do.'],
    'Concluded: that the others of these groups do the same, that all other crowd control counts like Entanglement, and that the second group uses it while all of the first are under crowd control. Not tested: Eidolon 2, for which the check has fields of its own, and Currency Wars.'].map(x=>h('li',null,x)))]];
const NOTES=[['Read from the files','the rules with their weights and points, whom an ability can be aimed at, the tags in the config, the kinds of Ultimates with their numbers (PriorityConfig), and which abilities of battle events the fight starts itself to ask for a character (SelectAvatar).'],
  ['Concluded: how points are added','the points of the rules are added up in their order (a rule with Mul multiplies what there is so far), and the highest number wins, both for the ability and for its target; the best target counts for the ability. The game’s own words fit: with the Plot Armor Wild Gale Fist a character “will prioritize using Basic ATK” during auto-battle, and in the files it gives Basic ATK 10,000,000 points (4.8). Abilities that the file of a Novaflare version or of Currency Wars leaves out are as in the file it builds on: many of these files are empty (4.8: 5 of 10 and 55 of 102), and those characters would have no points at all otherwise.'],
  ['Concluded: “before all others”',()=>['a rule can put a target into a group of its own (',mono('AIUpperGroupPriority'),'). ',...(l=>l.length?['The groups have numbers: ',listed(l.map(([k,n])=>[mono(k),' ',nfmt(n)])),'; all others have 0. ']:['The groups have numbers, but PriorityConfig is not in the data folder. '])(Object.entries(need('autoplay').upper||{}).filter(([k])=>k!=='PROG_Default').sort((a,b)=>b[1]-a[1])),'The higher number goes first, as the names say, and points only decide within a group.']],
  ['Concluded: how a rule is calculated','its parts are joined from left to right, so a part with Mul multiplies all that the rule gave before it, and a rule with Mul multiplies with the sum of its parts. Reason: only so do all rules make sense. The one that sends the Elation Trailblazer’s Ultimate to Aha (Ultra_Player_40_AhaArrival_Prioritize1511) asks for the effect of the one Trailblazer, plus that of the other, times “is Aha”; in any other order it would do nothing for one of the two.'],
  ['Concluded: values outside of the ranges','the first range that fits counts, and a value beyond the last range counts like the end of it. Reason: many rules end at 4 Skill Points or at one debuff, and there can be more.'],
  ['Concluded: “more than”','is what a comparison means whose kind the file leaves out. Reason: in 4.8 these files write out every other kind and never this one, and all six rules without a kind only make sense with it (500 points or none, more than 1).'],
  ['Not known',()=>['what ',mono('IsBpGroup'),' does: a mark on rules that give points by the number of Skill Points left, as ',mono('AddNP_Common_BPSkill'),' (4.8: on 11 rules, all of this sort). A kind, field or word of the files that this page does not know is shown as the file has it, and nothing is calculated with it.']]];

/* ----- the file itself, in the look of the enemies' AI file tab ----- */
const LIST={ComplexSkillAIPreCheck:'is it used?',ComplexSkillAI:'which target?',AutoLockBySource:'the first target in manual play'};
const toPart=id=>{const e=document.getElementById('aipart-'+id);if(!e)return;for(let p=e.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;e.scrollIntoView({block:'start'})};
function fileTab(v){
  const {x,en}=v,ruleLink=n=>h('button',{class:'link mono',onclick:()=>toPart(n)},n),ctx={def:{name:'',file:v.path,kind:'ai',body:{}},pm:new Map(),skill:null,custom:new Map(),show:(k,y)=>k==='GroupName'?ruleLink(y):null};
  const used=[...new Set(v.skills.flatMap(s=>rulesIn(s.s)))],mine=Object.keys(v.own),others=used.filter(n=>!v.own[n]);
  const item=(id,...what)=>h('button',{class:'item',onclick:()=>toPart(id)},what),field=(k,y)=>h('span',null,h('span',{class:'k'},k+': '),h('span',{class:'formula'},isObj(y)?'Value' in y||!Object.keys(y).length?String(num(y)):JSON.stringify(y):String(y)));
  const uses=(s,k)=>{const y=s.s[k];if(!y)return null;const {Groups,...rest}=y;return [h('div',{class:'cap'},k,h('span',{class:'nm mute'},' '+LIST[k])),Object.entries(rest).map(([a,b])=>h('div',{class:'ailine'},field(a,b))),(Groups||[]).map(g=>h('div',{class:'ailine'},h('span',null,h('span',{class:'k'},'Weight '),h('span',{class:'formula'},g.Weight?String(+num(g.Weight).toPrecision(6)):'1')),ruleLink(g.GroupName),g.ParamString?h('span',null,h('span',{class:'k'},'ParamString: '),v.effect(g.ParamString)):null))]};
  const more=s=>Object.entries(s.s).filter(([k])=>!LISTS.includes(k));
  const ruleNode=n=>{const {own,file,...g}=v.rules(n)||{};return h('section',{class:'aipart',id:'aipart-'+n},h('h4',null,h('span',{class:'mono'},n),mute(' ',own?'own rule':file||'not in the files')),h('div',{class:'tree'},Object.keys(g).some(k=>k!=='Factors')?h('div',{class:'ailine'},Object.entries(g).filter(([k])=>k!=='Factors').map(([k,y])=>field(k,y))):null,(g.Factors||[]).map(f=>block(f,ctx))))};
  const label=x.inConfig?'SkillList':'SkillMap',file=v.path.split('/').pop();
  /* the abilities by the file they stand in: its own, then those that it leaves out */
  const parts=[[null,v.skills.filter(s=>!v.baseOf(s.key))],...(x.bases||[]).map(b=>[b,v.skills.filter(s=>v.baseOf(s.key)===b)])];
  const nav=h('div',{class:'deflist'},parts.map(([b,l])=>[h('div',{class:'cap'},(b?'From '+whose(v,b.of):label)+' ('+l.length+')'),l.map(s=>item(s.key,s.key,h('div',{class:'mute small'},s.name||'')))]),mine.length?[h('div',{class:'cap'},'GroupsMap: own rules ('+mine.length+')'),mine.map(n=>item(n,n))]:null,others.length?[h('div',{class:'cap'},'Rules of other files ('+others.length+')'),others.map(n=>item(n,n))]:null);
  const count=(n,one,many)=>n===1?'1 '+one:(n||'no')+' '+many;
  const view=h('section',{id:'defview',class:'aifile'},h('h3',null,stem(v.path)),h('div',{class:'small mute'},(x.inConfig?'The points in the config: ':'AI file: ')+count(parts[0][1].length,'ability','abilities')+', '+count(mine.length,'own rule','own rules')+(x.bases?'. With what it leaves out: '+count(v.skills.length,'ability','abilities'):'')+', '+count(others.length,'rule','rules')+' of other files'),
    parts.map(([b,l])=>[b?h('h4',{class:'grouphead'},'From '+whose(v,b.of)+', '+fileName(b.path)):null,l.map(s=>h('section',{class:'aipart',id:'aipart-'+s.key},h('h4',null,s.key,mute(s.name?[' (',skillHeading(en,s.r,s.name),')']:'','')),h('div',{class:'tree'},more(s).length?h('div',{class:'ailine'},more(s).map(([k,y])=>field(k,y))):null,LISTS.map(k=>uses(s,k)))))]),
    mine.length?[h('h4',{class:'grouphead'},'Own rules (GroupsMap)'),mine.map(ruleNode)]:null,others.length?[h('h4',{class:'grouphead'},'Rules of other files that it uses'),others.map(ruleNode)]:null);
  const table=en.cwv&&!x.of?isServantEntry(en)?'GridFightServantStar':'GridFightRoleStar':en.nova&&en.autoNova!==undefined?'AvatarConfigEnhanced':stem((en.row||{}).__file||''),raw=x.inConfig?x.skills:Object.fromEntries((x.keys||[]).map(k=>[k,k==='SkillMap'?x.skills:x.own]));
  const from=x.inConfig?[mono(v.path),', the config: its AIPath names ',mono(x.named.split('/').pop()),', the general file of autoplay, which goes by the points of the abilities in the config itself (SkillList).']:[mono(v.path),', named by AIPath of '+(table||'its table')+' '+(x.of?en.cw.normal||en.id:en.id)+'.',x.bases||x.of||x.lost?[' ',builtOn(v)]:''];
  return h('div',{class:'aifiletab'},h('div',{class:'note small'},from),
    h('div',{class:'small cfgbox'},v.tags.length?folded('ap-tags','AI tags of '+x.cfg+'.json ('+v.tags.length+')',()=>h('ul',{class:'ailist'},v.tags.map(t=>h('li',null,v.tag(t))))):null,folded('ap-raw',x.inConfig?'Raw JSON of its points':'Raw JSON of '+file,()=>h('pre',null,JSON.stringify(raw,null,2)))),h('div',{class:'split'},nav,view));
}
const pageOf=(tab,v)=>tab==='aifile'?fileTab(v):autoplayTab(v),autoplayPage=(tab,en)=>pageOf(tab,viewOf(en));

/* ----- characters and servants of Currency Wars ----- */
/* a version On-Field has a file, or is as in the normal game; Off-Field it is a battle event, whose page this shows */
function versionAutoplay(tab,en,v,star){
  const intro=(...x)=>h('p',{class:'small mute'},x),same=isObj(en.auto)?star+'-star':'the same at every star';
  if(v==='Back'){
    const e=S.ents.find(x=>x.group==='Battle Events'&&x.id===en.autoBack);
    return e?h('div',null,intro('Off-Field version, ',same,': it is a Battle Event, ',entityLink(e),'.'),pageOf(tab,viewOf(e,skillRows(cwView(en,v,star))))):h('div',{class:'note'},'Off-Field, autoplay has nothing to choose: its Battle Event has no ability with points.');
  }
  const view=cwView(en,v,star);if(!hasAuto(view))return h('div',{class:'note'},'The files have no points for the On-Field version.');
  const shown=viewOf(view),{x}=shown,all=l=>listed(shown.skills.filter(s=>l.includes(s.key)).map(named)),own=S.ents.find(e=>e.group===(isServantEntry(en)?'Servants':'Characters')&&e.id===(isServantEntry(en)?en.cw.normal:en.cw.avatar)),what=[x.changed?['Changed in Currency Wars: ',all(x.changed),'. ']:null,x.only?['Only in Currency Wars: ',all(x.only),'. ']:null].filter(Boolean);
  const link=own&&hasAuto(own)?h('button',{class:'link',title:'Its Autoplay tab in the Viewer',onclick:()=>openEntity(own)},own.label):en.label;
  return h('div',null,intro('On-Field version, ',same,'. ',what.length?[what,'All other points are as in the normal game, for ']:'The points are as in the normal game, for ',link,en.cw.nova?' (Novaflare)':'','.'),pageOf(tab,shown));
}
export {AUTO_TABS, isAutoTab, autoplayPage, versionAutoplay, viewOf, rowParts, orderSection};
