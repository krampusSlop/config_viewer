/* What an enemy does on its turns (core/ai.js): the order of its skills, whom they hit, and links to the abilities, effects and task lists that
   change either (user, 2026-12-23: "give links to all abilities … that use any overrides connected to enemy AI", in two lists: those "that change
   order of skills or set the order to a specific spot vs ones that just mess with targeting"). */
import {S} from '../core/state.js';
import {isObj, stableHash, val, evaluate} from '../core/decode.js';
import {text} from '../core/text.js';
import {gameName} from '../core/entities.js';
import {skillRows} from '../core/queries.js';
import {configBase} from '../core/scans.js';
import {typeOf, isSelf, testsIn, prune, rowsOf, thenOf, after, endsOf, holds, whoOf, positionOf, ONE_MORE, aiOf} from '../core/ai.js';
import {h, fmt, round2} from './dom.js';
import {monsterLink} from './format.js';
import {openDef, customInputs, formula} from './ability.js';
import {skillHeading} from './text.js';

/* ----- words ----- */
const mono=x=>h('span',{class:'mono'},x);
const mute=(...x)=>h('span',{class:'mute small'},...x);
/* a, b or c */
const listed=(items,last='and')=>items.flatMap((x,i)=>[i?(i===items.length-1?' '+last+' ':', '):'',x]);
const NTH=n=>n+(n%10===1&&n%100!==11?'st':n%10===2&&n%100!==12?'nd':n%10===3&&n%100!==13?'rd':'th');
/* an effect: its name in battle if it shows one, else as in the files but without the enemy's own name before it; opens its definition */
function effect(v,name){
  const own=v.piece.names[name]&&text(v.piece.names[name]),label=own?gameName(v.piece.names[name]):shortName(v,name),cls=own?'':'mono small';
  return S.defs.has(name)?h('button',{class:'link '+cls,title:name,onclick:()=>openDef(name)},label):h('span',{class:own?'tip':cls+' tip',title:name},label);
}
const shortName=(v,name)=>{const base=configBase(v.en).replace(/^W?Monster_/,'').replace(/_\d+$/,''),m=base&&new RegExp('^(?:M(?:Modifier)?_?)?W?(?:Monster_)?'+base+'(?:Part)?(?:_\\d+)?_(.+)$').exec(name);return m?m[1]:name};
/* a skill by its trigger: its name (a link to its ability), or the trigger if the enemy has no text for it */
function skillRowOf(v,key){return v.rows.find(r=>r.SkillTriggerKey===key)}
function skill(v,key){
  const r=skillRowOf(v,key),name=r&&gameName(r.SkillName);
  return r?h('span',{title:key},skillHeading(v.en,r,name||key)):h('span',{class:'tip',title:'Its skill list has no text for '+key},key);
}
/* groups of targets: [one, several], and "no memosprites". Names of the files for others: an enemy's own name, a part of it, or as they are */
const GROUPS=[[/^(AllEnemy|AllLightTeam|LeftToRightLightTeamTarget|RightToLeftLightTeamTarget)$/,'character','characters'],[/^(AllTeamMember|AllDarkTeam)$/,'enemy','enemies'],[/^(AllTeammate|AllDarkTeam - Caster)$/,'other enemy','other enemies'],
  [/^CasterSummonedMinions$/,'enemy it summoned','enemies it summoned'],[/^CasterAdjoinEntity$/,'enemy next to it','enemies next to it'],[/^AllUnselectable$/,'one that cannot be aimed at','those that cannot be aimed at'],[/^BattleAllEntity$/,'one in the battle','all in the battle'],[/^LastSummonMonsters$/,'enemy it summoned last','enemies it summoned last']];
const ONE={Caster:'itself',CasterSummoner:'its summoner',ParamEntity:'it','ParamEntity.GetSummoner':'its summoner','AbilityTargetEntity.GetSummoner':'the summoner of the one it aims at',LevelEntity:'the stage',DarkTeamEntity:'the enemy side',ModifierOwnerEntity:'whoever has the effect'};
function groupOf(a){
  const bare=String(a).replace(/IgnoreServant|\.(Remove(Servant|Unselectable|BattleEvent)|GetAlive\w*)|With\w*Un[Ss]electable\w*/g,''),g=GROUPS.find(([re])=>re.test(bare));
  return g?{one:g[1],many:g[2],sprites:!/IgnoreServant|RemoveServant/.test(a)}:null;
}
const article=x=>/^one /.test(x)?x:/^other /.test(x)?'an'+x:/^[aeiou]/.test(x)?'an '+x:'a '+x;
/* one target or a group, for "x has …" */
function named(v,a){
  if(Object.hasOwn(ONE,a))return ONE[a];
  const base=String(a).replace(/_Self$/,''),en=S.ents.find(e=>e.group==='Monsters'&&configBase(e)===base),part=v.custom.get(stableHash(a+'_MonsterID'));
  if(part)return monsterLink(Number(part.value));
  if(en)return h('span',{title:a},monsterLink(en.ids[0]));
  const no=/^PartEntity(\d+)$/.exec(a);if(no)return h('span',{class:'tip',title:a+': the part with PartID '+no[1]},'its part '+no[1]);
  return mono(a);
}
/* a name that stands for some of a group (by what they have, or by an order), as these: {a, where, …, name: what the files call them}. Not that of
   an enemy: its own is better */
function meant(v,w,depth=0){
  const def=depth<4&&!w.nth&&!groupOf(w.a)&&!Object.hasOwn(ONE,w.a)&&(v.piece.targets[w.a]||{}).def,x=def&&whoOf(def);
  if(!x||/›| \+ /.test(x.a)||!(x.where||x.take||x.nth)||S.ents.some(e=>e.group==='Monsters'&&configBase(e)===String(w.a).replace(/_Self$/,'')))return w;
  const where=[...(x.where||[]),...(w.where||[])];
  return {...meant(v,{...x,where:where.length?where:undefined},depth+1),name:w.a};
}
/* from which end a place is counted: "the 2nd character from the left" (as in battle, core/ai.js positionOf), "the 1st character of the team". Only of enemies
   without an order of their own it is not known */
const lineup=(w,team)=>w.line?w.last?' from the right':' from the left':team?w.last?' from the end of the team':' of the team':[' ',h('span',{class:'tip',title:'In the order the game goes through them, which the files do not give'},w.last?'from the end in the game’s order':'in the game’s order')];
/* the positions that places are in a full team: "(positions 4, 3 and 2)"; around: with those next to them. Not where only some are counted (where), nor in
   the event that is played with two characters */
function places(v,w,{or,around,sprites}={}){
  const l=[].concat(w.nth).map(nth=>positionOf({...w,nth})),step=(w.line?!w.last:!!w.last)?-1:1,all=(around?[...new Set(l.flatMap(p=>[p-step,p,p+step]))]:l).filter(p=>p>0&&p<5);
  const none=sprites===false?'no memosprites':'';
  if((w.where||[]).length||l.some(p=>p<1||p>4)||/_FateRin(\b|_)/.test((v.en||{}).config||''))return none&&' ('+none+')';
  return [' (',inTeam([all.length>1?'positions ':'position ',listed(all.map(String),or?'or':'and')],none),none?'; '+none:'',')'];
}
/* words about positions, with what they mean */
const inTeam=(words,none)=>h('span',{class:'tip',title:'In a team of four, all alive'+(none?'':', without memosprites on the field')+'. Position 1 is the first in the team lineup. In battle it stands on the right, position 4 on the left.'+(none?' Memosprites are not counted.':' A memosprite stands on the left of the one who summoned it, and is counted, too.')},words);
/* "the first 3" of the team as the places they are */
const firstOnes=w=>w.take>0&&w.take<5&&!w.nth&&!w.sort&&!w.shuffled?{...w,take:undefined,nth:w.take===1?1:Array.from({length:w.take},(_,i)=>i+1)}:w;
/* a name of targets with an order of its own ("LeftToRightLightTeamTarget") */
const inOrder=(v,w)=>{const def=!w.line&&w.nth&&(v.piece.targets[String(w.a).split('.')[0]]||{}).def,x=def&&whoOf(def);return x&&x.line&&!x.nth?{...w,line:true,last:!!x.last!==!!w.last}:w};
function whoNode(v,who,many){
  const x=meant(v,who),g=groupOf(x.a),team=g&&g.one==='character',w=inOrder(v,team?firstOnes(x):x),more=w.where?[' ',withNodes({...v,many:!!g&&!w.nth&&many!==false&&w.take!==1},w.where)]:'';
  if(w.name)return h('span',{class:'tip',title:'In the files: '+w.name},whoNode(v,{...w,name:undefined},many));
  if(w.take&&g){const n=typeof w.take==='number'?w.take:null,x=n===1?g.one:(n===null?'':n+' ')+g.many;return [w.shuffled&&!w.sort?n===1?'a random '+x:'random '+x:w.sort?'the '+x:'the first '+x,g.sprites?'':' (no memosprites)',w.sort?[' with ',sortNodes(v,w.sort)]:'',more]}
  if(w.nth)return ['the ',listed([].concat(w.nth).map(NTH),w.or?'or':'and'),g?' '+g.one:[' of ',named(v,w.a)],lineup(w,team),team?places(v,w,{or:w.or,sprites:g.sprites}):'',more];
  return g?[many===false?g.one:g.many,g.sprites?'':' (no memosprites)',more]:[named(v,w.a),more];
}
const FLAGS={Break:'Weakness Broken',DisableAction:'unable to act',STAT_CTRL:'under crowd control',STAT_DOT:'under a DoT',Stealth:'in stealth',Taunt:'taunted'};
const RANK={1:'Minion',2:'MinionLv2',3:'Elite',4:'LittleBoss',5:'BigBoss'};
/* who comes first: "the most buffs", "the highest ATK" */
const SORT={stat:s=>(s.low?'the lowest ':'the highest ')+(STATS[s.what]||s.what),effects:s=>(s.low?'the fewest ':'the most ')+({Buff:'buffs',Debuff:'debuffs'}[s.what]||s.what),rank:s=>s.low?'the lowest rank':'the highest rank',turn:s=>s.low?'the next turn':'the last turn',tag:s=>(s.low?'the least of the tag ':'the most of the tag ')+s.what};
const sortNodes=(v,list)=>listed(list.map(s=>s.by==='stacks'?[s.low?'the fewest stacks of ':'the most stacks of ',effect(v,s.what)]:SORT[s.by](s)),'then');
const flagWords=(list,no)=>[no&&list.length>1?'neither ':no?'not ':'',listed(list.map(f=>FLAGS[f]||mono(f)),no?'nor':'or')];
const few=(op,n)=>op==='<'?'fewer than '+n:op==='>'?'more than '+n:compare(op,n);
const compare=(op,n,unit='')=>({'=':n+unit,'≠':'not '+n+unit,'≥':'at least '+n+unit,'>':'more than '+n+unit,'≤':'at most '+n+unit,'<':'less than '+n+unit}[op]);
const number=x=>typeof x==='number'?fmt(x):isObj(x)&&x.PostfixExpr?formula(x,new Map()):h('span',{class:'tip',title:JSON.stringify(x)},'(a formula)');
/* the ID of an enemy, also where it is given through a number (SummonID4) */
const idOf=(v,x)=>{const n=typeof x==='number'?x:isObj(x)?evaluate(x,v.custom):undefined;return typeof n==='number'&&n?n:undefined};
/* versions: the ID all versions of an enemy have together, theirs without the last digit */
const enemy=(v,x,versions)=>{const id=idOf(v,x),en=versions&&id&&S.ents.find(e=>e.group==='Monsters'&&Math.floor(e.id/10)===id);return en?h('span',{title:'All versions: '+id+'x'},monsterLink(en.ids[0])):id?monsterLink(id):number(x)};
const avatar=x=>{const e=S.ents.find(e=>e.group==='Characters'&&(e.id===x||(e.ids||[]).includes(x)));return e?h('span',{class:'tip',title:'AvatarID '+x},e.label):['the character with ID ',number(x)]};

/* ----- conditions ----- */
/* what a target has to be or have: "with X", "that is Weakness Broken"; of several (v.many): "that are …" */
function withNodes(v,list){return listed(merged(v,list).map(c=>withOne(v,c)))}
function withOne(v,c){
  const no=c.k==='not',t=no?c.of:c;
  if(c.list)return listed(merged(v,c.list,c.k).map(x=>withOne(v,x)),c.k);
  if(t.k==='has')return [no?'without ':'with ',t.own?'its own ':'',listed((t.names||[t.name]).map(n=>effect(v,n)),no===(t.by==='and')||!no&&t.by==='or'?'or':'and')];
  const is=v.many?'that are ':'that is ';
  if(t.k==='flag')return [is,flagWords(t.flags,no)];
  if(t.k==='is')return [no?'other than ':is,enemy(v,t.id,t.versions)];
  if(t.k==='avatar'&&!isSelf(t.on)&&t.on.a==='ParamEntity.GetSummoner')return [no?'not summoned by ':'summoned by ',avatar(t.id)];
  if(t.k==='avatar')return [no?'other than ':is,avatar(t.id)];
  if(t.k==='same')return [no?'other than ':is,whoNode(v,t.as,false)];
  if(t.k==='unselectable')return [no?'that can be aimed at':'that cannot be aimed at'];
  if(t.k==='team')return [t.enemy===!no?'on the enemy side':'on your side'];
  if(t.k==='marked')return ['whose ',mono(t.name),no?' is not set':' is set'];
  if(t.k==='rank')return ['of rank ',compareRank(t)];
  if(t.k==='hp')return ['with HP ',compare(t.op,round100(t.value))];
  if(t.k==='count')return [t.value===1||t.op==='<'&&t.value===2?'while there is ':'while there are ',cond(v,c)];
  return ['where ',cond(v,c)];
}
const round100=x=>typeof x==='number'?Math.round(x*1e4)/100+'%':'(a formula)';
const compareRank=t=>({'=':'','≤':'at most ','≥':'at least ','≠':'other than '}[t.op]??t.op+' ')+(RANK[t.value]||t.value);
/* the same question for several effects as one: {…, names} */
function merged(v,list,by='and'){
  const out=[],at=new Map(),ids=new Set();
  for(const c of list){
    const no=c.k==='not',t=no?c.of:c,w=t.k==='count'&&t.where&&!t.where.list?(t.where.k==='not'?t.where.of:t.where):null,one=t.k==='has'?t:null;
    if(t.k==='is'){const id=idOf(v,t.id),x=id&&S.ents.find(e=>e.group==='Monsters'&&(t.versions?Math.floor(e.id/10)===id:e.id===id||e.ids.includes(id))),n=no+'|'+(x?x.label:JSON.stringify(t.id));if(ids.has(n))continue;ids.add(n)}
    if(t.k==='flag'&&no===(by==='and')){const k='flag|'+JSON.stringify([no,t.on]),had=at.get(k);if(had){had.flags=[...new Set([...had.flags,...t.flags])];continue}const x={...t};at.set(k,x);out.push(no?{k:'not',of:x}:x);continue}
    /* the same of several places in the lineup: one of them is, or none is */
    if(t.k==='count'&&t.of.nth&&t.value===1&&t.op===(by==='or'?'≥':'<')){const k='place|'+JSON.stringify({...t,of:{...t.of,nth:0}}),had=at.get(k);if(had){had.of.nth.push(t.of.nth);continue}const x={...t,of:{...t.of,nth:[t.of.nth]}};at.set(k,x);out.push(x);continue}
    if(!one){out.push(c);continue}
    const k=JSON.stringify([no,{...one,name:0}]),had=at.get(k);if(had){had.names.push(one.name);continue}
    const x={...one,names:[one.name],by};at.set(k,x);out.push(no?{k:'not',of:x}:x);
  }
  return out;
}
/* a condition in words, about the enemy itself unless it says whom */
function cond(v,c,inner){
  if(typeof c==='boolean')return c?'always':'never';
  if(c.list&&(c.k==='and'||c.k==='or')){const m=merged(v,c.list,c.k);if(m.length===1)return cond(v,m[0],inner);const x=listed(m.map(y=>cond(v,y,true)),c.k);return inner?['(',x,')']:x}
  const no=c.k==='not',said=no?c.of:c;if(no&&said.list)return ['not (',cond(v,said),')'];
  const t={...said};for(const k of ['on','of'])if(t[k])t[k]=meant(v,t[k]);
  const self=isSelf(t.on),it=!self&&t.on.a==='ParamEntity'&&!t.on.where,who=self?'':[whoNode(v,t.on),' '],its=it?'its ':who,plural=!self&&groupOf(t.on.a)&&!t.on.nth;
  switch(t.k){
    case 'num':return [self?'':it?'its ':[whoNode(v,t.on),': '],mono(t.name),' ',t.op,' ',number(t.value)];
    case 'phase':{const p={'=':(self?'it is ':'is ')+'in phase '+t.value,'≠':'not in phase '+t.value,'≥':'in phase '+t.value+' or later','>':'after phase '+t.value,'≤':'in phase '+t.value+' or earlier','<':'before phase '+t.value}[t.op];return [who,t.op==='='?'':self?'it is ':'is ',p]}
    case 'has':
      return [who,self&&v.head?no?'without ':'with ':[self?'it ':'',no?plural?'do not have ':'does not have ':plural?'have ':'has '],listed((t.names||[t.name]).map(n=>effect(v,n)),no?(t.by==='or'?'and':'or'):t.by==='or'?'or':'and')];
    case 'flag':return [self?v.head?'':'it is ':[who,plural?'are ':'is '],flagWords(t.flags,no)];
    case 'more':{const n=t.value,is=(op,x)=>t.op===op&&n===x;
      return is('<',1)||is('=',0)||is('≤',0)?'it is the last action of the turn':is('≥',1)||is('>',0)||is('≠',0)?'another action follows this turn':[few(t.op,n),n===1?' more action follows this turn':' more actions follow this turn']}
    case 'chance':return [round100(t.value)];
    case 'bp':return ['the team has ',compare(t.op,t.value),' Skill Points'];
    case 'hp':return [self?'its ':its,'HP ',plural?'are ':'is ',compare(t.op,round100(t.value))];
    case 'count':{
      const n=t.value,none=t.op==='='&&n===0||t.op==='<'&&n===1||t.op==='≤'&&n===0,any=t.op==='≥'&&n===1||t.op==='>'&&n===0||t.op==='≠'&&n===0,g=groupOf(t.of.a),of={...t.of,where:undefined},more=[...(t.of.where||[]),...(t.where?(t.where.k==='and'?t.where.list:[t.where]):[])],w=more.length?[' ',withNodes({...v,many:!any&&!none&&(n!==1||t.op==='<')},more)]:' on the field';
      if(t.of.nth&&(any||none))return [none?t.of.nth.length>1?'none of ':'':'',whoNode(v,{...of,or:any}),more.length?[' ',withNodes(v,more)]:'',none&&!(t.of.nth.length>1)?' is not alive':' is alive'];
      if(!g||t.of.nth)return [none?'no ':any?'':[few(t.op,typeof n==='number'?n:'(a formula)'),' of '],none&&!g?[whoNode(v,of)]:whoNode(v,of,false),w];
      return [none?['no ',g.one]:any?article(g.one):[few(t.op,typeof n==='number'?n:'(a formula)'),' ',n===1&&t.op!=='<'?g.one:g.many],g.sprites?'':' (no memosprites)',w];
    }
    case 'layers':return [its,effect(v,t.name),' has ',compare(t.op,typeof t.value==='number'?t.value:'(a formula)'),t.what==='turns'?' turns left':' stacks'];
    case 'rank':return [who,'of rank ',compareRank(t)];
    case 'is':return [who,no?'is not ':'is ',enemy(v,t.id,t.versions)];
    case 'avatar':return [who,no?'is not ':'is ',avatar(t.id)];
    case 'marked':return [who,mono(t.name),no?' is not set':' is set'];
    case 'same':return [who,no?'is not ':'is ',whoNode(v,t.as,false)];
    case 'unselectable':return [self?'it ':who,no?'can be aimed at':'cannot be aimed at'];
    case 'team':return [self?'it ':who,'is ',t.enemy===!no?'on the enemy side':'on your side'];
    case 'ready':return [skill(v,t.skill),no?' is not ready':' is ready',mute(' (from turn '+t.first+' on, every '+(t.every===1?'turn':t.every+' turns')+')')];
  }
  return [no?'not ':'',rawNode(t)];
}
/* a block that is not known here: its kind and its fields; in words only those that are a word or a number */
const rawNode=t=>{const f=t.fields||{},l=Object.entries(f).filter(([,x])=>typeof x!=='object').map(([k,x])=>k+' = '+x);return h('span',{class:'mono tip',title:JSON.stringify(f)},(t.type||t.k)+(l.length?' ('+l.join(', ')+')':''))};
const conds=(v,list)=>{const m=merged(v,list);return listed(m.map(c=>cond(v,c,m.length>1)))};

/* ----- whom a skill hits ----- */
/* the enemy's own choice (SelectAISkillTarget): "prefers one with Shock", "prefers one other than itself and without Repose or Bloom" */
function pick(v,p){
  const all=p.list&&p.k==='all'?p.list:[p],whole=all.length===1&&all[0].k==='who'&&!all[0].not&&meant(v,all[0].who);
  return whole?[(g=>g?h('span',whole.name?{class:'tip',title:'In the files: '+whole.name}:{},[article(g.one),g.sprites?'':' (no memosprites)',whole.where?[' ',withNodes(v,whole.where)]:'']):whoNode(v,all[0].who,false))(whole.nth||whole.take?null:groupOf(whole.a))]:p.list&&p.k==='any'?listed(p.list.map(x=>pick(v,x)),'or'):['one ',listed(mergedPicks(all).map(x=>picked(v,x)))];
}
const mergedPicks=list=>{const out=[];for(const p of list){const had=p.k==='has'&&!p.sort&&!p.max&&out.find(x=>x.k==='has'&&!!x.not===!!p.not&&x.own===p.own&&!x.sort&&!x.max);if(had)had.names.push(p.name);else out.push(p.k==='has'?{...p,names:[p.name]}:p)}return out};
function picked(v,p){
  const no=p.not;
  switch(p.k){
    case 'has':return [no?'without ':'with ',p.own?'its own ':'',listed(p.names.map(n=>effect(v,n)),no?'or':'and'),p.sort&&p.sort.by?[' (sorted by ',effect(v,p.sort.by),')']:'',p.max?', up to '+p.max:'',p.random?mute(' (at random if there are several)'):''];
    case 'flag':return ['that is ',flagWords(p.flags,no)];
    case 'stat':return ['with the ',p.how.startsWith('Max')?'highest ':'lowest ',p.how.endsWith('Ratio')?'share of ':'',STATS[p.what]||mono(p.what),p.how.endsWith('Ratio')?' left':''];
    case 'who':return [no?'other than ':'that is ',whoNode(v,p.who,false)];
    case 'is':return [no?'other than ':'that is ',listed(p.ids.map(id=>monsterLink(id)),'or')];
    case 'rank':return ['of the '+(/Max/.test(p.how)?'highest':'lowest')+' rank'];
    case 'tag':return [no?'not ':'','tagged ',mono(p.tag)];
    case 'score':return ['with the highest ',scoreWords(v,p.skill)];
    case 'any':case 'all':return listed(p.list.map(x=>picked(v,x.k==='has'?{...x,names:[x.name]}:x)),p.k==='any'?'or':'and');
  }
  return [no?'not ':'',rawNode(p)];
}
const STATS={CurrentHP:'current HP',MaxHP:'Max HP',Shield:'current Shield'};
/* the stats that a score is the sum of (the hand's of Divine Skull: current HP and Shield), null if it is anything else: points are added where no
   CombineOperator is written (why: SCORES in ui/aifile.js). Each factor has to be one stat as it is, the more the more points, all at the same rate, and
   with no other field, as that could multiply the points or change them afterwards (PostProcess) */
function statsOf(v,key){
  const groups=v.piece.scores[key]||[],only=(o,...keys)=>isObj(o)&&Object.keys(o).every(k=>k==='$type'||keys.includes(k));
  const one=x=>{
    const s=x.Source,m=x.Mapper;if(!only(x,'Source','Mapper')||!only(s,'ValueList','Expression')||!only(m,'Ranges')||(s.ValueList||[]).length!==1||(m.Ranges||[]).length!==1)return null;
    const {ValueName,Property}=s.ValueList[0],as=n=>evaluate(s.Expression,new Map([[stableHash(ValueName||''),{value:n}]])),[r]=m.Ranges,at=k=>val(r[k])||0,rate=(at('ymax')-at('ymin'))/(at('xmax')-at('xmin'));
    return Property&&[0,7,1e5].every(n=>as(n)===n)&&rate>0?{Property,rate}:null;
  };
  const l=groups.length===1&&only(groups[0],'Factors')?(groups[0].Factors||[]).map(one):[];
  return l.length&&l.every(x=>x&&x.rate===l[0].rate)?l.map(x=>x.Property):null;
}
const scoreWords=(v,key)=>{const l=statsOf(v,key);return l?listed(l.map(s=>STATS[s]||mono(s)),'+'):h('span',{class:'tip',title:JSON.stringify(v.piece.scores[key]||[])},'score')};
/* what this page does not know (core/aiscan.js KNOWN): named where it can change what is said, not guessed */
const unknown=list=>[listed(list.map(x=>h('span',{class:'mono tip',title:'A part of the game’s files that this page has no rule for. The AI file tab and the Abilities tab show it as it is.'},x))),list.length>1?' are':' is',' not known to this page'];
const unsure=list=>list.length?mute(' (unsure: ',unknown(list),')'):'';
/* what is not known on the way to these targets, and to those that the marks among them are put on */
function unknownIn(v,list,out=new Set(),seen=new Set()){
  for(const t of list){
    (t.odd||[]).forEach(x=>out.add(x));unknownIn(v,t.of||[],out,seen);
    for(const c of t.where||[])for(const x of testsIn(c))if(x.name&&v.piece.marks[x.name]&&!seen.has(x.name)){seen.add(x.name);unknownIn(v,v.piece.marks[x.name],out,seen)}
  }
  return [...out];
}
/* a target of the damage in its abilities (core/aiscan.js hitsOf) */
function hit(v,x,deep){
  /* its team without itself, as the files' own name for it */
  const other=c=>c.k==='not'&&c.of.k==='same'&&c.of.as.a==='Caster'&&!c.of.as.where,t=x.from==='AllTeamMember'&&(x.where||[]).some(other)?{...x,from:'AllTeammate',where:x.where.length>1?x.where.filter(c=>!other(c)):undefined}:x;
  const g=t.from?groupOf(t.from):{one:'character',many:'characters',sprites:true},w=marksNodes(v,t,deep),n=typeof t.n==='number'?t.n:Array.isArray(t.n)?t.n.slice(0,-1).join(', ')+' or '+t.n.at(-1):null;
  if(t.meets)return [hit(v,{...t,meets:undefined},deep),' (only if ',conds(v,t.meets),')'];
  if(t.around&&!t.nth)return [hit(v,{...t,around:undefined},deep),' and those next to it'];
  const own=!deep&&t.how==='all'&&(t.where||[]).length===1&&t.where[0].k==='has'&&isMark(v,t.where[0]);
  if(own&&!(v.piece.names[own.name]&&text(v.piece.names[own.name])))return ['the ones it ',S.defs.has(own.name)?h('button',{class:'link',title:own.name,onclick:()=>openDef(own.name)},'marks'):'marks',': ',hitsList(v,v.piece.marks[own.name],true)];
  const none=t.sprites===false||!t.sprites&&g&&!g.sprites,more=[none?' (no memosprites)':t.sprites?' and their memosprites':'',w];
  if(t.nth){
    const l=[].concat(t.nth),team=g&&g.one==='character',them=l.length>1;
    return ['the ',listed(l.map(NTH)),' ',g?g.one:['of ',mono(t.from)],lineup(t,team),w,t.sprites?them?' and their memosprites':' and its memosprite':'',t.around?' and those next to '+(them?'them':'it'):'',team?places(v,t,{around:t.around,sprites:none?false:undefined}):none?' (no memosprites)':''];
  }
  switch(t.how){
    case 'target':return [t.sprites?'the one it aims at and its memosprite':'the one it aims at',w];
    case 'beside':return [t.of&&t.of.length?[t.side?'the one to the '+t.side.toLowerCase()+' of ':'those next to ',ofNode(v,t)]:t.side?'the one to its '+t.side.toLowerCase():'those next to it',w];
    /* when it is taunted itself, there is one */
    case 'aggro':case 'taunt':return [t.taunted?'the taunter':t.how==='aggro'?'a taunter (else one by aggro)':'a taunter (else 1 random character)',t.how==='aggro'?w:more];
    case 'attacker':return [h('span',{class:'tip',title:'An effect of the enemy starts this ability once it has been attacked: a counterattack'},'as a counterattack, whoever attacked it')];
    case 'given':return [h('span',{class:'tip',title:'Something outside the skill’s own abilities starts '+t.by+', and says whom it hits'},'a target that something else gives it')];
    case 'bearer':return ['whoever has ',effect(v,t.by)];
    case 'some':return g?[t.sort?n===1?'the ':'the '+n+' ':n===null?'some ':n+' ',t.random?'random ':'',n===1?g.one:g.many,t.sort?[' with ',sortNodes(v,t.sort)]:'',more,t.each?' with every hit':'']:[n===null?'some':n,t.random?' at random':'',' of ',named(v,t.from),w];
    case 'all':return g?[t.where?'':'all ',g.many,more]:[named(v,t.from),w];
  }
  return h('span',{class:'tip',title:'In the file: '+(t.a||t.how)},'targets that cannot be told from the file');
}
/* next to whom: "its neighbours", "it or its neighbours" */
const nextTo=x=>x.how==='beside'&&!x.of&&!x.side&&!x.where&&!x.meets;
const ofNode=(v,t)=>{const near=t.of.filter(nextTo),it=t.of.filter(x=>x.how==='target'&&!x.where&&!x.meets);return near.length===1&&near.length+it.length===t.of.length?(it.length?'it or ':'')+'its neighbours':hitsList(v,t.of,true)};
/* the marks a skill goes by: one that it puts on those it has picked is "not picked yet"; one that it puts before, and on whom */
const isMark=(v,c)=>{const x=c.k==='not'?c.of:c;return x.k==='has'&&v.piece.marks[x.name]&&x};
function marksNodes(v,t,deep){
  const out=[],rest=[];let yet=false;
  for(const c of t.where||[]){
    const marked=isMark(v,c),no=c.k==='not';
    if(no&&marked&&!(t.how==='all'&&!t.nth&&v.piece.names[marked.name]&&text(v.piece.names[marked.name])))yet=true;
    else if(marked&&!deep)out.push(' ',withOne(v,c),' (put on ',hitsList(v,v.piece.marks[marked.name],true),')');
    else rest.push(c);
  }
  return [yet?h('span',{title:'Without the mark that the skill puts on those it picks'},' not picked yet'):'',out,rest.length?[' ',withNodes({...v,many:!t.nth&&(t.how==='some'?t.n!==1:t.how==='beside'?!t.side:t.how==='all'&&!!groupOf(t.from))},rest)]:''];
}
/* one and those on both sides of it, as one */
function withNeighbours(list){
  const id=x=>JSON.stringify(x,(k,y)=>k==='by'||k==='way'?undefined:y),next=(x,side)=>list.find(y=>y.how==='beside'&&y.side===side&&y.of&&y.of.length===1&&!y.where&&!y.meets&&id(y.of[0])===id(x)&&(y.way||[]).join()===(x.way||[]).join()),gone=new Set();
  const out=list.map(x=>{const both=[next(x,'Left'),next(x,'Right')],l=both.every(Boolean)?both:[next(x)].filter(Boolean);if(x.how==='beside'||!l.length)return x;l.forEach(y=>gone.add(y));return {...x,around:true}});
  return out.filter((x,i)=>!gone.has(list[i]));
}
/* "the 1st, 2nd and 3rd character from the left", where they are hit on the same way */
function placesIn(list){
  const id=x=>JSON.stringify({...x,nth:0},(k,y)=>k==='by'?undefined:y),by=new Map();
  for(const x of list)if(x.nth){if(!by.has(id(x)))by.set(id(x),[]);by.get(id(x)).push(x.nth)}
  const out=[],done=new Set();for(const x of list){const k=x.nth&&id(x),l=k&&by.get(k);if(!l||l.length<2)out.push(x);else if(!done.has(k)){done.add(k);out.push({...x,nth:[...new Set(l)].sort((a,b)=>a-b)})}}
  return out;
}
/* those with a mark that the skill puts on places in the lineup, and that is no effect with a name: these places */
function placed(v,t){
  const c=t.how==='all'&&(t.where||[]).length===1&&isMark(v,t.where[0]),l=c&&t.where[0].k==='has'&&!(v.piece.names[c.name]&&text(v.piece.names[c.name]))&&v.piece.marks[c.name];
  return l&&l.length&&l.every(x=>x.nth&&!x.where&&!x.meets&&(x.way||[]).every((y,i)=>y===(t.way||[])[i]))?l.map(x=>({...x,way:t.way,meets:t.meets})):[t];
}
/* several of them in one, where they are ways of the same choice: random ones "no one twice", and a taunter first; one after another */
function hitsList(v,given,deep){
  const all=deep?given:given.flatMap(t=>placed(v,t));
  /* what is only so while the enemy is taunted, on its own */
  const on=all.filter(t=>(t.way||[]).includes('t+')),off=all.filter(t=>!on.includes(t)),but=(t,x)=>(t.way||[]).includes(x)?{...t,way:t.way.filter(y=>y!==x)}:t;
  /* another use of the skill, not on its turn */
  const back=all.filter(t=>t.how==='attacker');if(back.length&&back.length<all.length)return [hitsList(v,all.filter(t=>t.how!=='attacker'),deep),'; ',hit(v,back[0],deep)];
  if(on.length)return [off.length?[hitsList(v,off,deep),'; ']:'','when taunted: ',hitsList(v,on.map(t=>({...but(t,'t+'),taunted:true})),deep)];
  const whole=placesIn(withNeighbours(all.map(t=>but(t,'t-')))),then=whole.filter(t=>t.after),list=whole.filter(t=>!t.after||whole.length===then.length);
  const marksOnly=t=>(t.where||[]).every(c=>c.k==='not'&&isMark(v,c)),yet=t=>(t.where||[]).length>0&&marksOnly(t),key=t=>JSON.stringify([t.n,t.from,t.sprites]);
  const turn=list.filter(t=>t.how==='some'&&!t.random&&t.n===1&&yet(t)),any=list.filter(t=>t.how==='some'&&t.random&&marksOnly(t)),taunt=list.filter(t=>t.how==='taunt'&&!t.taunted&&marksOnly(t));
  /* a single pick at random is no choice in several parts */
  const random=any.length>1||taunt.length||any.some(yet)?any:[],rest=list.filter(t=>!turn.includes(t)&&!random.includes(t)&&!taunt.includes(t)),out=[];
  /* a number of them picked once, beside others: "the taunter and 2 random characters not picked yet" */
  const also=random.length===1&&random[0].n!==1&&rest.length>0,more=()=>uniqueNodes(rest.map(t=>hit(v,t,deep)));
  if(turn.length){
    const {line,last,...t}=turn[0],team=(groupOf(t.from)||{}).one==='character',one=positionOf({nth:1,line,last});
    out.push([hit(v,{...t,how:'all',where:undefined},deep),', one after another',team?[line?last?' from the right (':' from the left (':' (',inTeam('position '+one+' first',t.sprites===false),')']:'',then.length?[', then ',listed(uniqueNodes(then.map(x=>hit(v,x,deep))),'or')]:'']);
  }
  if(also)out.push(...more(),hit(v,random[0],deep));
  else if(random.length&&new Set(random.map(key)).size===1)out.push([hit(v,{...random[0],where:undefined},deep),random.some(yet)&&random[0].n===1?' at a time':'',random.some(yet)?h('span',{title:'The skill marks those it picks'},random.every(yet)?', no one twice':', no one twice while others are left'):'',taunt.length?', a taunter first':'']);
  else if(random.length||taunt.length)return waysNode(v,list,deep);
  if(!out.length)return waysNode(v,rest,deep);
  if(!also)out.push(...more());
  /* a part with commas in it is set apart from the others */
  const word=list.some(t=>(t.way||[]).length)?'or':'and';
  return turn.length&&out.length>1?out.flatMap((x,i)=>[i?i===out.length-1?'; '+word+' ':'; ':'',x]):listed(out,word);
}
/* one or the other side of a question in the ability (core/aiscan.js: way) */
const apart=(a,b)=>(a.way||[]).some(x=>(b.way||[]).includes(x.slice(0,-1)+(x.endsWith('+')?'-':'+')));
/* those hit on every way, and those of each way: "3 random characters; or a taunter, else one by aggro, and 2 random characters" */
function waysNode(v,list,deep){
  const by=new Map();for(const t of list){const k=(t.way||[]).join();if(!by.has(k))by.set(k,[]);by.get(k).push(t)}
  const words=l=>listed(uniqueNodes(l.map(t=>hit(v,t,deep))),'and'),always=by.get('')||[];by.delete('');
  const ways=uniqueNodes([...by.values()].map(words)).filter(x=>!always.length||!uniqueNodes(always.map(t=>hit(v,t,deep))).some(y=>wordsOf(y)===wordsOf(x))),long=[...by.values()].some(l=>l.length>1);
  const rest=ways.flatMap((x,i)=>[i?long?'; or ':i===ways.length-1?' or ':', ':'',x]);
  return always.length?[words(always),ways.length?[', at times also ',rest]:'']:rest;
}
/* those with the same words once */
const wordsOf=x=>x==null||x===false?'':Array.isArray(x)?x.map(wordsOf).join(''):typeof x==='object'?x.textContent:String(x);
const uniqueNodes=list=>[...new Map(list.map(x=>[wordsOf(x),x])).values()];
const AIMS={Caster:'itself',EnemySelect:'one character',AllEnemy:'all characters',FriendSelect:'one enemy',AllTeamMember:'all enemies'};
const plain=t=>!t.where&&!t.meets&&(t.how==='target'||t.how==='beside'&&!t.of);
/* v for what one skill does: whom it puts its own marks on, not all that any skill of the enemy puts them on (core/aiscan.js: ownMarks) */
const forSkill=(v,key)=>{const own=(v.piece.ownMarks||{})[key];return own?{...v,piece:{...v.piece,marks:{...v.piece.marks,...own}}}:v};
/* what is known of a skill's targets: {aims, beside, sprites, dynamic, one, friend, picks, own: hits that the ability picks by itself, hits, as: the others, that go where the skill is aimed}. dynamic: IsDynamicTarget, which
   the files set to true or leave out; undefined: the config does not have the skill */
function targetsOf(v,key){
  const s=v.skills.get(key)||{},info=s.TargetInfo||{},type=info.TargetType,hits=v.piece.hits[key]||[];
  const picks=[];for(const d of v.decisions)for(const e of endsOf(d.tree))if(e.skill===key){const p=e.picks[key]||null,k=JSON.stringify(p,(n,x)=>n==='random'?undefined:x);if(!picks.some(x=>JSON.stringify(x,(n,y)=>n==='random'?undefined:y)===k))picks.push(p)}
  const one=type==='EnemySelect'||type==='FriendSelect',aimed=t=>t.how==='all'&&!t.nth&&(t.where||[]).length===1&&isMark(v,t.where[0])&&t.where[0].k==='has'&&v.piece.marks[t.where[0].name].every(plain),everyone=t=>t.how==='all'&&!t.where&&!t.nth&&(groupOf(t.from)||{}).one==='character';
  const as=hits.filter(t=>one&&(plain(t)||aimed(t))||type==='AllEnemy'&&everyone(t));
  return {type,one,marked:(v.piece.marked||{})[key]||[],friend:type==='FriendSelect',beside:info.SubTargetType==='TargetAdjoinEntity',sprites:info.AllowEnemyServant!=='Forbidden',dynamic:s.TargetInfo?info.IsDynamicTarget===true:undefined,picks,hits,as,own:hits.filter(t=>!as.includes(t))};
}
/* a skill that the AI file names but the enemy's own config does not have (one AI file can serve several configs) */
const noSuch=()=>h('span',{class:'mute small tip',title:'The AI file names this skill, but the enemy’s own config has none with this name: nothing tells whom it would aim at or hit.'},'not in its config');
/* in a few words: whom, and how they are chosen. p: the choice of this step (undefined: all there are) */
function whom(v,key,p){
  if(v.lacks(key))return noSuch();
  v=forSkill(v,key);const t=targetsOf(v,key),odd=unknownIn(v,t.hits);return odd.length?[whomWords(v,t,p),unsure(odd)]:whomWords(v,t,p);
}
function whomWords(v,t,p){
  const picks=p===undefined?t.picks:[p];
  const chosen=!t.one?null:picks.filter(Boolean).length?['prefers ',listed(picks.filter(Boolean).map(x=>pick(v,x)),'or'),picks.includes(null)?mute(' (not in every step)'):'']:t.friend?null:mute('by aggro');
  const back=t.own.find(x=>x.how==='attacker'),mine=t.own.filter(x=>x!==back),own=mine.length?hitsList(v,mine):null,counter=back?[own?'; ':'',hit(v,back)]:'';
  if(!t.one&&own&&!t.as.length)return [own,counter];
  const aim=[AIMS[t.type]||mono(t.type||'?'),t.beside?' and those next to it':'',t.sprites?'':' (no memosprites)',chosen?[', ',chosen]:''];
  /* the one it aims at is hit only if …; or not at all: all its damage goes to others */
  if(t.one&&!t.own.some(x=>x!==mine[0])&&mine.length&&mine[0].how==='target'&&mine[0].meets&&!mine[0].where&&t.hits.length===1)return [aim,' (only if ',conds(v,mine[0].meets),')'];
  if(t.one&&t.own.length&&!t.as.length)return [own,counter,mute(' · it aims at ',aim)];
  const other=mine.length&&t.as.length&&mine.every(x=>t.as.every(y=>apart(x,y)));
  return [aim,own?[other?', or ':', also ',own]:'',back?['; ',hit(v,back)]:''];
}

/* ----- the order ----- */
/* what an enemy's page shows of it for the chosen variant */
function viewOf(en){
  const all=skillRows(en),keys=new Set(all.map(r=>r.SkillTriggerKey).filter(Boolean)),v=aiOf(en,keys),cfg=en.config&&S.configs.get(en.config);
  Object.assign(v,{en,rows:all,custom:customInputs(en),skills:new Map((cfg&&cfg.d.SkillList||[]).map(s=>[s.Name,s])),lacks:key=>!!cfg&&!v.skills.has(key)});
  const mine=x=>!x.only||x.only.includes(en.row.MonsterID);
  v.changes=v.piece.list.filter(mine).map(x=>({...x,what:x.what.filter(mine)})).filter(x=>x.what.length).sort((a,b)=>KINDS.indexOf(a.kind)-KINDS.indexOf(b.kind)||a.name.localeCompare(b.name));
  /* the numbers of actions a turn that something can give it */
  v.given=[...new Set(v.changes.flatMap(x=>x.what.filter(w=>w.k==='again'&&w.add&&w.each).map(w=>w.each)))].sort();
  /* files that several enemies share: parts with none of this one's skills */
  const names=s=>[...new Set(s.steps.flatMap(x=>endsOf(x.tree)).map(e=>e.skill).filter(Boolean))],has=k=>v.skills.has(k)||all.some(r=>r.SkillTriggerKey===k),foreign=s=>names(s).length>0&&!names(s).some(has);
  v.others=v.sections.length>1?v.sections.filter(foreign).map(s=>({s,skills:names(s)})):[];if(v.others.length===v.sections.length)v.others=[];
  v.sections=v.sections.filter(s=>!v.others.some(o=>o.s===s));
  v.counters=new Set(v.sections.map(s=>s.counter&&s.counter.hash).filter(x=>x!==undefined&&x!==null));
  /* the most actions that can follow another in a turn; something that lets it act again at once can add to them */
  const own=v.decisions.flatMap(d=>endsOf(d.tree)).flatMap(e=>e.mods).filter(m=>m.add&&!m.on),again=[...own,...v.changes.flatMap(x=>x.what.filter(w=>w.k==='again'&&w.add))].some(m=>m.name===ONE_MORE);
  const most=again?Infinity:Math.max(0,...v.given.map(n=>n-1),...own.map(m=>(v.piece.acts[m.name]||1)-1));for(const s of v.sections)s.most=most;
  return v;
}
const KINDS=['ability','modifier','template','pool'];
/* how many actions a turn it has at the start of a battle or phase (core/aiscan.js beginsOf): one alone gives way to what can give it more */
const countsAt=(v,x)=>x.each>1?[x.each]:[...new Set([1,...v.given])];
/* the values a number has there: {values, by: the ability that sets it, lost: what stands in for a first value that the game data leaves out
   (core/aiscan.js usualFirst)}; null: as it was */
function startOf(v,hash,x){
  if(x.nums[hash])return {values:x.nums[hash],by:x.by[hash]};if(x.phase>1)return {values:[null]};
  const c=v.custom.get(Number(hash)),lost=!c&&v.piece.lost[hash];return c?{values:[Number(val(c.value))]}:lost?{values:[lost.value],lost}:{values:[0]};
}
/* whether a part of the order can be the one there */
function canBe(v,sec,x){
  const all=l=>l.every(y=>y===l[0])?l[0]:undefined;
  const says=c=>typeof c==='boolean'?c:c.k==='not'?(y=>y===undefined?undefined:!y)(says(c.of)):c.list?(l=>{const stop=c.k==='or';return l.includes(stop)?stop:l.includes(undefined)?undefined:!stop})(c.list.map(says)):!isSelf(c.on)?undefined
    :c.k==='phase'?holds(x.phase,c.op,c.value):c.k==='has'?x.has[c.name]:c.k==='num'?all(startOf(v,c.hash,x).values.map(n=>typeof n==='number'?holds(n,c.op,c.value):undefined)):undefined;
  return sec.at.some(a=>a.every(ways=>ways.some(c=>says(c)!==false)));
}
/* The order played through, from a step: turns of so many actions, until it is back at a step a turn began with, or the next step depends on
   something else. Returns {turns: [[{step, rows}]], loop: the turn it goes back to, open: whether it depends} */
function play(v,sec,from,actions){
  const turns=[],seen=new Map();let now=from,each=actions;
  while(turns.length<30){
    const key=now+'|'+each;if(seen.has(key))return {turns,loop:seen.get(key)};seen.set(key,turns.length);
    const turn=[];turns.push(turn);
    for(let left=each;left>0;left--){
      const step=sec.steps.find(s=>s.value===now);if(!step){if(!turn.length)turns.pop();return {turns,open:true}}
      const list=rowsOf(prune(step.tree,[{k:'more',op:'=',value:left-1}])),used=list.filter(r=>!r.end.nothing);
      if(!used.length){if(!turn.length)turns.pop();return {turns,open:true}}
      turn.push({step:now,rows:used});
      const next=new Set(used.flatMap(r=>thenOf(r,sec.counter).map(x=>after(x.next,now))));if(next.size!==1||next.has(undefined)||used.length<list.length)return {turns,open:true};
      const mods=used.flatMap(r=>r.end.mods.filter(m=>givesMore(v,m.name)));if(mods.length&&used.length>1)return {turns,open:true};
      for(const m of mods){if(m.name===ONE_MORE)left=m.add?left+1:1;else each=m.add?v.piece.acts[m.name]||2:1}
      now=[...next][0];
    }
  }
  return {turns,open:true};
}
/* the turns as a line of boxes */
function turnsNode(v,sec,from,actions,label){
  const x=play(v,sec,from,actions);if(!x.turns.length||x.turns.length===1&&x.open&&x.turns[0].length===1&&x.turns[0][0].rows.length===1&&!x.turns[0][0].rows[0].end.skill)return null;
  const acts=turn=>turn.map((a,i)=>[i?h('span',{class:'mute'},' + '):'',alternatives(v,a.rows)]);
  return h('div',{class:'aiplay'},label?h('div',{class:'small mute'},label):null,h('ol',{class:'aiturns'},x.turns.map((t,i)=>h('li',null,h('span',{class:'ainum',title:'Step '+t.map(a=>a.step).join(', then ')},i+1),h('span',null,acts(t)))),
    h('li',{class:'aiend mute'},x.loop===undefined?'then it depends (see the steps)':x.loop===0&&x.turns.length===1?'again and again':'then again from '+(x.loop+1))));
}
const alternatives=(v,list)=>{const by=new Map();for(const r of list)by.set(r.end.listed?'':r.end.skill,r);return listed([...by.values()].map(r=>r.end.listed?'the next of its list':r.end.skill?skill(v,r.end.skill):'nothing'),'or')};
/* Where a part's order begins: [{from: step, each: actions a turn, at: [{phase, by, custom}], stays: whether a new phase leaves the step as it
   was, led: whether an ability leads there at some time}]. Without a start of a battle or phase: where abilities lead, else its first step */
function entries(v,sec){
  const c=sec.counter,has=n=>sec.steps.some(s=>s.value===n),out=new Map(),first=sec.steps[0].value;
  const add=(from,each,at,more)=>{const k=from+'|'+each;if(!out.has(k))out.set(k,{from,each,at:[],...more});if(at&&!out.get(k).at.some(x=>x.phase===at.phase))out.get(k).at.push(at)};
  for(const x of v.begins)if(canBe(v,sec,x)){
    const doubt=x.each===null||undefined;
    const s=startOf(v,c.hash,x),lost=[...new Map([c,...sec.at.flat(2).flatMap(y=>testsIn(y)).filter(t=>t.k==='num'&&isSelf(t.on))].map(t=>[t.name,startOf(v,t.hash,x).lost])).entries()].filter(y=>y[1]);
    for(const each of countsAt(v,x))for(const n of s.values){
      if(typeof n==='number'){if(has(n))add(n,each,{phase:x.phase,by:s.by,lost,doubt})}
      else if(s.lost)add(first,each,{phase:x.phase,lost,doubt});else if(n==='?')add(first,each,{phase:x.phase,by:s.by,doubt},{open:true});else add(first,each,{phase:x.phase,doubt},{stays:true});
    }
  }
  /* what it was is no other start where the same turns begin with one that is known */
  for(const [k,e] of [...out])if(e.stays&&[...out.values()].some(o=>o!==e&&!o.stays&&o.each===e.each))out.delete(k);
  if(!out.size){
    const led=new Map();for(const x of v.changes)for(const w of x.what)if(w.k==='step'&&w.hash===c.hash&&has(w.value)){const g=x.what.filter(y=>y.k==='again'&&y.add&&y.each).map(y=>y.each);led.set(w.value,[...(led.get(w.value)||[]),...(g.length?g:[(v.begins[0]||{}).each||1])])}
    const met=(n,each)=>[...out.values()].some(o=>o.each===each&&play(v,sec,o.from,each).turns.some(t=>t.some(a=>a.step===n)));
    for(const [n,l] of [...led].sort((a,b)=>a[0]-b[0]))for(const each of new Set(l))if(!met(n,each))add(n,each,null,{led:true});
    if(!out.size)add(first,(v.begins[0]||{}).each||1,null,{lost:true});
  }
  return [...out.values()].slice(0,6);
}
/* "From the start of phase 2: step 3 (set by X)"; what stands in for a first value that is left out says so */
const assumed=(e,lost)=>h('span',{class:'tip',title:lost.map(([name,x])=>'The enemy’s config lists '+name+' without a value. '+(x.value===undefined?'No other enemy has one either: step '+e.from+' is the lowest with a rule.'
  :x.n+' of the '+x.of+(x.file?' enemies with the same AI file':' enemies')+' that have one start with '+x.value+'.')).join(' ')},'assumed: the game data leaves its first value out');
function entryLabel(v,e,counts){
  const lost=(e.at.find(x=>x.lost&&x.lost.length)||{}).lost,when=e.at.length?['From the start of ',listed(e.at.map(x=>x.phase===1?'the battle':'phase '+x.phase))]:null,by=e.at.find(x=>x.by),some=by&&e.at.some(x=>x.by!==by.by);
  return [e.open?[when,': a step that cannot be told. From step ',e.from]:e.stays?[when,': the step it was at. From step ',e.from]:when?[when,': step ',e.from]:['From step ',e.from,e.led?', where an ability can lead':e.lost?', the first one: where it starts was not found':''],
    by?[' (',some?'in phase '+by.phase+' ':'','set by ',effect(v,by.by),')']:'',lost?[' (',assumed(e,lost),')']:'',counts||e.at.some(x=>x.doubt)?[', ',e.each,e.each===1?' action a turn':' actions a turn',e.at.some(x=>x.doubt)?mute(' (how many it has there cannot be told)'):'']:''];
}
/* a part's name: "Phase 1", "Phase 2 with X", "Phase 1 with X, or phase 2 without X" */
function partName(v,sec,single){
  const h1={...v,head:true},phase=ways=>ways.every(x=>x.k==='phase'&&!x.on&&x.op==='=')&&ways.map(x=>String(x.value)),one=ways=>{const c=ways[0];return ways.length===1?conds(h1,c.list&&c.k==='and'?c.list:[c]):listed(ways.map(x=>cond(h1,x)),'or')};
  const all=sec.at.map((a,i)=>{const p=a.map(phase).find(Boolean),rest=a.filter(w=>!phase(w));return [p?[i?'phase ':'Phase ',listed(p,'or'),rest.length?' ':'']:'',listed(rest.map(one))]}),always=sec.at.some(a=>!a.length);
  return always?single?null:'Always':listed(all.map((x,i)=>[i?'or ':'',x]),',').flatMap(x=>x===' , '?', ':x);
}
/* the parts of its file that are not for it */
const othersNode=v=>v.others.length?h('p',{class:'small mute'},'Its AI file also has ',v.others.length===1?'an order':v.others.length+' orders',' with skills that this enemy does not have: ',v.others.flatMap((o,i)=>[i?'; ':'',partName(v,o.s,true)||'Always',' (',o.skills.join(', '),')']),'.'):null;
/* what comes after a row */
function thenNode(v,sec,r,now){
  const c=sec.counter,list=thenOf(r,c),out=[],one=x=>{
    const to=c?after(x.next,now):undefined,known=typeof to==='number';
    return [!c?'':x.next===undefined?mute('stays at '+now):known?h('span',{class:'nw'},'→ ',h('b',null,to)):['→ ',x.next.from?['the step of ',whoNode(v,x.next.from.on)]:x.next.value!==undefined?number(x.next.value):x.next.add!==undefined?['+ ',number(x.next.add)]:h('span',{class:'tip',title:JSON.stringify(x.next)},'?')],x.others.length?mute(' ',listed(x.others.map(o=>[isSelf(o.on)?'':[whoNode(v,o.on),': '],mono(o.name),' ',o.value!==undefined?['= ',number(o.value)]:o.add!==undefined?['+ ',number(o.add)]:'changes']))):''];
  };
  if(list.length===1)out.push(one(list[0]));
  else for(const x of list)out.push(h('div',null,x.chance<1?round2(x.chance*100,'%'):'',x.chance<1&&x.when.length?', ':'',x.when.length?['if ',conds(v,x.when)]:'',': ',one(x)));
  for(const m of r.end.mods)out.push(h('div',{class:'small'},givesMore(v,m.name)?againWords({...m,each:v.piece.acts[m.name]}):[m.add?'puts ':'removes ',effect(v,m.name),m.on?[' on ',whoNode(v,m.on)]:'']));
  for(const n of new Set(r.end.other.map(typeOf)))out.push(h('div',{class:'small'},'also ',unknown([n])));
  return out;
}
const givesMore=(v,name)=>name===ONE_MORE||v.piece.acts[name]!==undefined;
const againWords=w=>w.name===ONE_MORE?w.add?w.times?'acts '+w.times+' more times at once':'acts again at once':'no further action this turn':(w.add?'':'no longer ')+(w.each||'more')+' actions a turn';
/* all of them: one that gives and takes the same switches between two numbers */
function actionsWords(list){
  const now=list.filter(w=>w.name===ONE_MORE),per=list.filter(w=>w.name!==ONE_MORE&&w.each),adds=[...new Set(per.filter(w=>w.add).map(w=>w.each))].sort(),ends=[...new Set(per.filter(w=>!w.add).map(w=>w.each))].sort();
  const back=ends.filter(n=>!adds.includes(n)),swap=adds.length&&ends.some(n=>adds.includes(n)),can=[...new Set([...(back.length||adds.length===1&&swap?[]:[]),...(swap&&adds.length===1&&!back.length?[1]:[]),...adds])].sort();
  return [...new Set(now.map(againWords)),...(swap?['switches between '+(can.length>1?can.slice(0,-1).join(', ')+' and '+can.at(-1):'1 and '+can[0])+' actions a turn']:adds.length?[adds.join(' or ')+' actions a turn'+(back.length?' instead of '+back.join(' or '):'')]:ends.length?['no longer '+ends.join(' or ')+' actions a turn']:[])];
}
const whenNode=(v,r)=>{const c=r.when.length?conds(v,r.when):null,p=r.chance<1?round2(r.chance*100,'%'):null;return c||p?[p,p&&c?', if ':'',c]:mute('always')};
/* the rows of a part: {step, first: whether it is the step's first, r}; not what a file has no rule for if it never comes to that */
const rowsIn=sec=>sec.steps.flatMap(s=>rowsOf(s.tree).filter(r=>!r.end.nothing||!r.when.some(c=>c.k==='more'&&c.op==='≥'&&c.value>sec.most)).map((r,i,all)=>({step:s.value,first:!i,of:all.length,r})));
const actionNode=(v,r)=>r.end.nothing?h('span',{class:'mute'},'no rule in the file'):r.end.listed?'the next of its list':r.end.skill?skill(v,r.end.skill):h('span',{class:'mute'},'no skill');

/* ----- what else changes it: links ----- */
function whatNode(v,what){
  const out=[],steps=what.filter(w=>w.k==='step'),sets=new Map();
  for(const w of steps){if(!sets.has(w.hash))sets.set(w.hash,[]);sets.get(w.hash).push(w)}
  for(const [hash,list] of sets){
    const values=[...new Set(list.filter(w=>typeof w.value==='number').map(w=>w.value))].sort((a,b)=>a-b),adds=[...new Set(list.filter(w=>typeof w.add==='number').map(w=>w.add))],rest=list.filter(w=>typeof w.value!=='number'&&typeof w.add!=='number'),counts=v.counters.has(hash);
    if(values.length)out.push(counts?[h('b',null,'to step ',listed(values.map(String),'or'))]:[mono(list[0].name),' = ',listed(values.map(String),'or')]);
    for(const n of adds)out.push(counts?[n<0?'back ':'on by ',Math.abs(n),n<0?'':'',Math.abs(n)===1?' step':' steps']:[mono(list[0].name),n<0?' − ':' + ',Math.abs(n)]);
    const by=uniqueNodes(rest.map(w=>w.from?[counts?'the step':mono(w.from.name),' of ',whoNode(v,w.from.on)]:w.value!==undefined?number(w.value):w.add!==undefined?['+ ',number(w.add)]:h('span',{class:'tip',title:w.unknown||''},'?')));
    if(by.length)out.push([counts?'to step ':[mono(list[0].name),' = '],listed(by,'or')]);
  }
  out.push(...actionsWords(what.filter(w=>w.k==='again')));
  for(const w of what){
    if(w.k==='phase')out.push(w.to?'to phase '+w.to:'to the next phase');
    else if(w.k==='limit')out.push('limits whom its bearer can aim at');
  }
  for(const add of [true,false]){const l=[...new Set(what.filter(w=>w.k==='effect'&&w.add===add&&!w.self).map(w=>w.name))];if(l.length)out.push([add?'puts ':'removes ',listed(l.map(n=>effect(v,n)))])}
  if(what.some(w=>w.self))out.push('removes itself');
  for(const n of new Set(what.filter(w=>w.k==='odd').map(w=>w.name))){const l=what.filter(w=>w.k==='odd'&&w.name===n);out.push(['does something with ',l[0].effect?effect(v,n):mono(n),mute(': ',unknown([...new Set(l.map(w=>w.type))]))])}
  const pickers=what.filter(w=>w.k==='pick');if(pickers.length){const x=['picks ',hitsList(v,pickers,true)];out.push(what.every(w=>w.aim)?x:h('span',{class:'mute'},'and ',x))}
  const told=new Set(what.filter(w=>w.k==='odd').map(w=>w.type)),odd=[...new Set([...what.flatMap(w=>w.k==='pick'?[]:w.odd||[]),...unknownIn(v,pickers)])].filter(x=>!told.has(x));
  return [...out.flatMap((x,i)=>[i?h('span',{class:'mute'},' · '):'',x]),unsure(odd)];
}
/* [those that change the order, those that only change whom it hits] */
const changesBy=v=>[v.changes.filter(x=>x.what.some(w=>!w.aim)),v.changes.filter(x=>x.what.every(w=>w.aim))];
const KIND_NAME={ability:'ability',modifier:'modifier',template:'task template',pool:'skill pool'};
const changesNode=(v,list)=>h('div',{class:'scroll'},h('table',{class:'aitable aichanges'},h('tr',null,['Name','Kind','What it does'].map(x=>h('th',null,x))),
  list.map(x=>h('tr',null,h('td',null,h('button',{class:'link mono',onclick:()=>openDef(x.name)},x.name)),h('td',null,KIND_NAME[x.kind]||x.kind,x.other?mute(' of another enemy'):'',x.only?mute(' of this variant'):''),h('td',null,whatNode(v,x.what))))));

/* an enemy without an AI file, or whose file is not there */
const noFile=v=>h('div',{class:'note'},v.path?['Its AI file is not in the data folder: ',mono(v.path)]:'The tables name no AI file for this enemy.');

export {AIMS, noFile, unsure, unknownIn, hitsList, plain, apart, othersNode, viewOf, entries, entryLabel, countsAt, partName, turnsNode, thenNode, whenNode, rowsIn, actionNode, whom, noSuch, forSkill, targetsOf, scoreWords, pick, skill, skillRowOf, changesBy, changesNode, mono, mute, listed};
