/* The page Mechanics: Scoring (user, 2026-12-30: "let's just make a Scoring page in mechanics / use both of these tables together"): the points that fights count. The
   build collects them: core/battlescore.js, which also says what each field here is. (ui/scoring.js is about the points that autoplay goes by.)
   The words here are for names that the files have in 4.8. A name, event, condition or kind of stage without words, as of a later version, is shown as the files have
   it; nothing is left out and nothing is guessed */
import {S} from '../core/state.js';
import {need} from '../core/remote.js';
import {gameName} from '../core/entities.js';
import {text, noTags} from '../core/text.js';
import {isObj} from '../core/decode.js';
import {holds} from '../core/ai.js';
import {TYPES, modeOf} from '../core/battlescore.js';
import {h, fmt} from './dom.js';
import {monsterLink, keptNote} from './format.js';
import {folded, formula, idLink, openDef, showDef} from './ability.js';
import {stagePlaces} from './mechanics.js';
import {ENDGAME} from './stages.js';
import {openStagePath} from './router.js';

/* long names break at their parts: Modifier_|Rogue_|…; in the head of a narrow column also as Remaining|Score|Phase3 */
const broken=(n,at)=>String(n).split(at).flatMap((p,i)=>i?[h('wbr'),p]:[p]),parts=n=>broken(n,/(?<=_)/),mono=x=>h('span',{class:'mono'},parts(x)),mute=(...x)=>h('span',{class:'mute'},x);
const listed=(l,word='and')=>l.map((x,i)=>[i?word&&i===l.length-1?' '+word+' ':', ':'',x]),big=n=>n.toLocaleString('en-US',{maximumFractionDigits:6}),plural=(n,one,more)=>big(n)+' '+(n===1?one:more||one+'s');
const listedText=l=>l.map((x,i)=>(i?i===l.length-1?' and ':', ':'')+x).join('');
const effect=name=>S.defs.has(name)?h('button',{class:'link mono',title:name,onclick:()=>openDef(name)},parts(name)):mono(name);
/* {FixedValue: {Value: 3}}, {Value: "X"}, {Hash: …}, {Alias: "ParamEntity"}: what is in it; undefined for more than that */
const plain=v=>isObj(v)?v.FixedValue!==undefined?plain(v.FixedValue):v.Value!==undefined?v.Value:v.Hash!==undefined?S.names.get(v.Hash)||'h'+v.Hash:v.Alias:v;
/* a task or a condition without words here: its kind, and its fields as far as they are words or numbers. All of them on hover */
const raw=(type,fields)=>{const f=fields||{},l=Object.entries(f).filter(([k])=>k!=='$type').map(([k,x])=>[k,plain(x)]).filter(([,x])=>x!==undefined&&typeof x!=='object').map(([k,x])=>k+' = '+x);return h('span',{class:'mono tip',title:JSON.stringify(f)},type+(l.length?' ('+l.join(', ')+')':''))};
const sameAs=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

/* ----- words ----- */
const RANKS=['','Minion','MinionLv2','Elite','LittleBoss','BigBoss'],ranks=l=>listed(l.map(r=>RANKS[r]||r),'or');
const rankWords=t=>typeof t.value!=='number'?[t.op+' ',number(t.value)]:(l=>l.length?ranks(l):t.op+' '+t.value)(RANKS.map((_,i)=>i).filter(r=>r&&holds(r,t.op,t.value)));
/* what sets something off: [about the one that the effect is on, whom ParamEntity is there]. "Listen": it waits for what happens to anyone */
const EVENT={OnCreate:['the effect begins'],OnStack:['the effect begins'],OnStart:['the effect begins'],OnAdd:['the effect begins'],OnDestroy:['the effect on it ends'],OnHPChange:['its HP changes'],OnAfterBeingHitAll:['it was hit','the attacker'],
  OnBeforeDying:['it is defeated','the attacker'],OnBeingBreak:['its Weakness is broken','the attacker'],OnBeforeBeingAttacked:['it is about to be attacked','the attacker'],OnBeforeAttack:['it is about to attack'],OnAfterAttack:['it has attacked'],OnTriggerDeath:['it defeats someone'],
  OnPhase1:['its turn begins'],OnPhase2:['its turn ends'],OnModifierAdd:['it gets an effect'],OnModifierOnStack:['it gets an effect'],OnEnterBattle:['the fight begins'],OnLeaveBattle:['the fight ends'],OnWaveMonster:['a wave of enemies comes in'],
  OnListenCharacterDie:['someone is defeated','the one defeated'],OnListenCharacterCreate:['someone comes into the fight','the one who comes in'],OnListenTurnEnd:['a turn ends'],OnListenBeforeSkillUse:['someone is about to use a skill','the one who uses it'],
  OnListenAfterSkillUse:['someone has used a skill','the one who used it'],OnListenModifierAdd:['someone gets an effect','the one who gets it'],OnListenBreak:['someone’s Weakness is broken','the one whose Weakness is broken'],
  OnListenHPChange:['someone’s HP changes','the one whose HP changes'],OnListenInsertAbilityFinish:['an ability that was put in between has ended'],OnListenGlobalActionDelayChanged:['Action Value passes'],OnEvolveBuildGetKillScore:['the event counts a defeat']};
const ORDER=['OnCreate','OnStack','OnStart','OnAdd','OnEnterBattle','OnHPChange','OnAfterBeingHitAll','OnBeforeDying','OnDestroy'],orderOf=e=>{const i=ORDER.indexOf(e);return i<0?ORDER.length:i};
const START=/^On(Create|Stack|Start|Add)$/;
const eventName=(event,words)=>h('span',{class:'tip',title:'In the files: '+event},words||(EVENT[event]||[mono(event)])[0]);
/* whom something is about. v: {x: the piece, p: the part, event, stage: the effect is on the stage, each: inside "for each of": ParamEntity is one of them, row: the conditions around} */
function who(t,v){
  const a=t?t.a:'ModifierOwnerEntity';if(t&&t.where)return raw(a+' …',t);
  return a==='ModifierOwnerEntity'?v.stage?(v.p&&v.p.battleEvents?'the Battle Event':'the stage'):'it':a==='LevelEntity'||a==='Stage'?'the stage':a==='ParamEntity'&&v.each?'that one':a==='ParamEntity'&&(EVENT[v.event]||[])[1]?EVENT[v.event][1]:
    a==='AllDarkTeam'||a==='AllEnemy'?'the enemies':/^AllLightTeam/.test(a)?'the team':mono(a);
}
const its=(t,v)=>{const w=who(t,v);return w==='it'?'its ':[w,'’s ']};
/* A formula with only the brackets that it needs, as "RemainingScore - (CurrentHPPercentage * HPScore)" does not. Read from the text that all pages show; one that has anything
   else in it than names, numbers, functions and signs stays as it is there */
const SIGNS={'?':0,'==':1,'<':1,'>':1,'<=':1,'>=':1,'+':2,'-':2,'*':3,'/':3},SHOWN={'*':'×','/':'÷','-':'−','<=':'≤','>=':'≥','==':'='};
function brackets(s){
  const t=s.match(/<=|>=|==|[-+*\/<>?:(),]|[^\s()+\-*\/<>?:,=]+/g)||[];let i=0;
  if(t.join('')!==s.replace(/\s+/g,''))return null;
  const word=/^[#\w.]/,atom=()=>{
    const x=t[i++];
    if(x==='('){const e=sum(0);if(t[i++]!==')')throw 0;return e}
    if(x==='-'){const e=atom();return {p:4,s:'−'+(e.p<4?'('+e.s+')':e.s)}}
    if(!word.test(x||''))throw 0;
    if(t[i]!=='(')return {p:5,s:x};
    i++;const args=[];if(t[i]===')')i++;else for(;;){args.push(sum(0).s);const y=t[i++];if(y===')')break;if(y!==',')throw 0}
    return {p:5,s:x+'('+args.join(', ')+')'};
  };
  function sum(low){
    let a=atom();
    while(i<t.length&&SIGNS[t[i]]!==undefined&&SIGNS[t[i]]>=low){
      const o=t[i++],p=SIGNS[o];
      if(o==='?'){const yes=sum(0);if(t[i++]!==':')throw 0;const no=sum(0);a={p:0,s:(a.p?a.s:'('+a.s+')')+' ? '+yes.s+' : '+no.s};continue}
      /* a - (b + c), a / (b * c): there the brackets on the right count; a + (b + c) is the same without */
      const b=sum(p+1),right=b.p<p||b.p===p&&!(o===b.o&&(o==='+'||o==='*'));
      a={p,o,s:(a.p<p?'('+a.s+')':a.s)+' '+(SHOWN[o]||o)+' '+(right?'('+b.s+')':b.s)};
    }
    return a;
  }
  try{const e=sum(0);return i===t.length?e.s:null}catch{return null}
}
const written=x=>{const n=formula(x,new Map()),s=n.className==='formula'&&n.children.length===0?brackets(n.textContent):null;return s===null?n:h('span',{class:'formula'},s)};
const number=x=>isObj(x)&&x.PostfixExpr?written(x):typeof x==='number'?h('span',{class:'formula'},big(x)):isObj(x)?raw('',x):String(x);
/* Enemies by ID, each name once; where IDs share a name, with the IDs, as only these are meant. versions: the ID that all versions of an enemy have together, theirs
   without the last digit */
function enemies(tests){
  const by=new Map(),put=(name,node,id)=>{if(!by.has(name))by.set(name,{node,ids:[]});if(!by.get(name).ids.includes(id))by.get(name).ids.push(id)};
  for(const t of tests){
    const id=typeof t.id==='number'?t.id:plain(t.id);
    if(typeof id!=='number'){put(JSON.stringify(t.id),raw('',t.id),0);continue}
    if(t.versions){
      const l=S.ents.filter(e=>e.group==='Monsters'&&Math.floor(e.id/10)===id),names=[...new Set(l.map(e=>e.label))];
      put(id+'x',l.length?[monsterLink(l[0].ids[0]),h('span',{class:'mute tip',title:'All enemies whose ID begins with '+id+': '+names.join(', ')},' ('+id+'x)')]:mono(id+'x'),id);continue}
    const near=id>=1e8&&id<1e9?idLink('MonsterID',Math.floor(id/100)):null;
    const link=idLink('MonsterID',id)||h('span',{class:'mono tip',title:'Not in MonsterConfig'+(near?'. Its first seven digits are the ID of '+near.textContent:'')},String(id));put(link.textContent,link,id);
  }
  return [...by.values()].map(({node,ids})=>ids.length>1?[node,mute(' ('+ids.join(', ')+')')]:node);
}
/* the enemies with a mark (CustomValueTags in MonsterConfig), each name once */
function marked(x,name){
  const l=(x.marks[name]||[]).map(id=>[id,S.ents.find(e=>e.group==='Monsters'&&e.variants.some(r=>r.MonsterID===id))]).filter(([,e])=>e),by=new Map();
  for(const [id,e] of l){const n=gameName(e.variants.find(r=>r.MonsterID===id).MonsterName)||e.label;if(!by.has(n))by.set(n,[]);by.get(n).push(id)}
  if(!by.size)return null;
  const names=[...by].sort((a,b)=>a[0].localeCompare(b[0]));
  if(names.length<=4)return mute(' (',listed(names.map(([,ids])=>monsterLink(ids[0]))),')');
  return folded('bs-mark-'+name,plural(names.length,'enemy','enemies')+' with this mark',()=>h('div',{class:'loot small'},names.map(([,ids])=>h('span',null,monsterLink(ids[0])))));
}
const SKILL={Ultra:'an Ultimate',Skill:'a Skill',Normal:'a Basic ATK',Insert:'a Follow-Up ATK',DOT:'DoT'};
/* a list of targets with a condition on each: "enemies of the rank Elite, LittleBoss or BigBoss" */
function those(t,v,one){
  const w=who(t.of,v),en=w==='the enemies',c=t.where===true?undefined:t.where,sub={...v,each:true},rank=c&&c.k==='rank'&&(!c.on||c.on.a==='ParamEntity');
  const base=en?(one?'enemy':'enemies'):one?['one of ',w]:['those of ',w];
  return [!en&&!one&&!c?w:base,rank?[' of the rank ',rankWords(c)]:c?[' (',condsOf(v.x,[c],sub),')']:''];
}
/* what a number of the part is, where it is only set once, at the start and without a condition that is not here as well: "the number of the wave" */
function known(v,hash){
  const n=v.p&&hash!==undefined&&v.p.names.find(n=>n.h===hash),s=n&&n.sets.length===1&&!n.inCases&&n.start===undefined?n.sets[0]:null;
  if(!s||s.by!=='VariateType'||!START.test(s.event)||!s.when.every(c=>(v.row||[]).some(d=>sameAs(c,d))))return null;
  return VARIATE[(s.fields||{}).VariateType]||null;
}
/* a condition, as it goes after "if". bare: without brackets around "this or that" */
function cond(c,v,bare){
  const x=v.x;
  if(typeof c==='boolean')return c?'always':'never';
  const no=c.k==='not',t=no?c.of:c,is=no?' is not ':' is ',name=()=>who(t.on,v);
  if(t.k==='or'&&t.list.every(y=>y.k==='is'&&sameAs(y.on,t.list[0].on)))return [who(t.list[0].on,v),is,listed(enemies(t.list),'or')];
  if(c.list){const l=listed(c.list.map(y=>cond(y,v)),c.k);return bare?l:['(',l,')']}
  if(no&&t.list)return ['not ',cond(t,v)];
  switch(t.k){
    case 'rank':return [name(),is,rankWords(t)];
    case 'is':return [name(),is,listed(enemies([t]),'or')];
    case 'avatar':return [name(),is,idLink('CharacterID',t.id)||t.id];
    case 'marked':return [name(),no?' does not have':' has',' the mark ',mono(t.name),marked(x,t.name)];
    case 'has':return [name(),no?' does not have ':' has ',effect(t.name)];
    case 'flag':return [name(),no?' does not have ':' has ',listed((t.flags||[]).map(mono),'or')];
    case 'num':{const w=known(v,t.hash);return [t.on&&t.on.a==='LevelEntity'?'the stage’s ':'',w?[w,' (',mono(t.name),') '+t.op+' ',number(t.value)]:h('span',{class:'formula'},t.name+' '+t.op+' ',number(t.value))]}
    case 'phase':return typeof t.value==='number'&&t.op==='='?[name(),' is in phase '+t.value]:[its(t.on,v),'phase '+t.op+' ',number(t.value)];
    case 'hp':return [its(t.on,v),'HP ÷ Max HP '+t.op+' ',number(t.value)];
    case 'count':{const few=t.op==='<'&&t.value===1||t.op==='='&&t.value===0,many=t.op==='≥'&&t.value===1||t.op==='>'&&t.value===0;
      return few||many?['there are '+(few===!no?'no ':''),those(t,v)]:['the number of ',those(t,v),' '+t.op+' ',number(t.value)]}
    case 'team':return [name(),is,t.enemy?'an enemy':'on the team’s side'];
    case 'each':return ['for each ',those(t,v,true)];
    case 'none':return ['if there are no ',those(t,v)];
    case 'in':return ['inside ',mono(t.type)];
    case 'cmp':
      if(t.type==='ByCompareWaveCount')return ['the number of the wave ',t.op+' '+fmt(t.value)];
      if(t.type==='ByCompareStageID')return ['the stage’s ID ',t.op+' '+t.value];
      if(t.type==='ByCompareParamValue')return v.event==='OnHPChange'&&t.op==='<'&&t.value===0?'it loses HP':['the number that comes with it ',t.op+' '+fmt(t.value)];
      return [mono(t.type.replace(/^ByCompare/,'')),' ',t.op+' '+fmt(t.value)];
    case 'other':{const f=t.fields||{};
      if(t.type==='ByLocalWin')return no?'the fight is not won':'the fight is won';
      if(t.type==='ByCheckModifierCallBackName'&&plain(f.ModifierName))return ['the effect',is,effect(plain(f.ModifierName))];
      if(t.type==='ByCheckModifierCallBackBehaviorFlag'&&f.Flag)return ['the effect',no?' does not have':' has',' the flag ',mono(f.Flag)];
      if(t.type==='ByCompareCurrentModifierStatusType'&&f.TargetStatusType)return ['the effect',is,'of the type ',mono(f.TargetStatusType)];
      if(t.type==='ByIsBattleEventEntity')return [name(),is,'a Battle Event'];
      if(t.type==='ByTargetEntityType'&&f.EntityTypeMask==='Servant')return [name(),is,'a memosprite'];
      if(t.type==='ByCurrentSkillName'&&plain(f.SkillName))return [no?'it was not done with ':'it was done with ',mono(plain(f.SkillName))];
      if(t.type==='ByAttackType'&&Array.isArray(f.AttackTypes)&&f.AttackTypes.every(y=>SKILL[y]))return [no?'it was not done with ':'it was done with ',listed(f.AttackTypes.map(y=>SKILL[y]),'or')];
      if(t.type==='ByCurrentSkillType'&&SKILL[f.SkillType])return [no?'it was not done with ':'it was done with ',SKILL[f.SkillType]];
      return [no?'not ':'',t.on&&who(t.on,v)!=='it'?[who(t.on,v),': ']:'',raw(t.type,f)]}
  }
  return [no?'not ':'',raw(t.k,t)];
}
/* Conditions that all have to hold, for the reader: "neither A nor B" as two of them, "not enemy 1, not enemy 2" as one */
function shorter(l){
  const flat=l.flatMap(function f(c){return c.k==='and'?c.list.flatMap(f):c.k==='not'&&c.of.k==='or'&&!c.of.list.every(y=>y.k==='is')?c.of.list.map(of=>({k:'not',of})):[c]}),out=[];
  for(const c of flat){
    const is=c.k==='not'&&(c.of.k==='is'||c.of.k==='or'&&c.of.list.every(y=>y.k==='is'))?[].concat(c.of.k==='is'?c.of:c.of.list):null,had=is&&out.find(o=>o.is&&sameAs(o.is[0].on,is[0].on));
    if(had)had.is.push(...is.filter(t=>!had.is.some(u=>sameAs(u,t))));else out.push(is?{is:[...is]}:c);
  }
  return out.map(o=>o.is?{k:'not',of:o.is.length>1?{k:'or',list:o.is}:o.is[0]}:o);
}
const LOOP=c=>c.k==='each'||c.k==='none'||c.k==='in';
/* {loops: "for each …", ifs: what goes after "if"}. That an enemy loses HP is said by the event */
function split(l,v){const s=shorter(l),at={...v,row:s},w=c=>cond(c,at,true),ifs=s.filter(c=>!LOOP(c));return {loops:s.filter(LOOP).map(w),ifs:ifs.length===1?ifs.map(w).filter(y=>y!=='it loses HP'):ifs.map(c=>cond(c,at)).filter(y=>y!=='it loses HP'),lost:ifs.some(c=>w(c)==='it loses HP')}}
const condsOf=(x,l,v)=>{const {loops,ifs}=split(l,{...v,x});return listed([...loops,...ifs])};
/* a condition as the first cell of a table of enemies: what is about the enemy itself goes without "if" */
const NOUN={rank:(x,t)=>rankWords(t),is:(x,t)=>listed(enemies([t]),'or'),avatar:(x,t)=>idLink('CharacterID',t.id)||String(t.id),marked:(x,t)=>['with the mark ',mono(t.name),marked(x,t.name)]};
const mine=c=>NOUN[c.k]&&(!c.on||c.on.a==='ModifierOwnerEntity'),nouns=c=>c.k==='or'?c.list.every(mine):mine(c);
function caseWords(x,r,v){
  const l=[...r.when].sort((a,b)=>nouns(b)-nouns(a)),first=l.filter(nouns),{loops,ifs}=split(l.filter(c=>!nouns(c)),{...v,x}),at={...v,x,row:l};
  const rest=shorter(l.filter(c=>!nouns(c))).filter(c=>!LOOP(c)).map(c=>cond(c,at,true));
  return [first.map((c,i)=>[i?', ':'',c.k==='or'?c.list.every(t=>t.k==='is')?listed(enemies(c.list),'or'):listed(c.list.map(t=>NOUN[t.k](x,t)),'or'):NOUN[c.k](x,c)]),!r.when.length?r.ranks?ranks(r.ranks):'all others':!first.length&&r.ranks?ranks(r.ranks):'',
    loops.map(w=>h('div',{class:'small'},w)),(ifs.length?rest:[]).map(w=>h('div',{class:'small'},'if ',w))];
}

/* What the numbers are. ROLE goes by the formulas (rolesOf in core/battlescore.js), so it is true for later abilities too. ABOUT has what no formula shows, for the effects of
   4.8 that were looked at one by one: the same name can be something else in another effect, as MDF_CurrentScore is */
const ROLE={hp:p=>'points for losing all its HP'+p,left:p=>'points for its HP'+p+' that are still left',kill:()=>'points for its defeat',lowest:()=>'its lowest HP ÷ Max HP so far',times:()=>'a multiplier'};
const TIME={RemainDelaySlice:'the Action Value that is left',MaxDelaySlice:'the Action Value that the fight has in all',GlobalActionDelay:'the Action Value that has passed'},TURNS={TurnLeftScore:'points for a turn that is left',TurnLeft:'the turns that are left'},DEFEATS={KillBountyDeltaScore:'the points that the event gives for the defeat'};
const ABOUT={
  MStrongChallenge_Scoring_Ability_0001_Enemy:{SummonMonsterTotalHP:'HP of an enemy that comes in later, added to that of all bosses',NotIncludeMonsterTotalHP:'HP of an enemy that does not count, taken off that of all bosses',HasServantModifier:'1: it does not count itself'},
  MStrongChallenge_Scoring_Ability_0002:TIME,MFightFest_Scoring_Ability_0001:TIME,MActivityTelevision_Scoring_Ability_0003:TURNS,MModifier_Activity_LuckyScroll_Scoring_Ability_0003:TURNS,MEvolveBuild_Scoring_Ability_0001:DEFEATS,MEvolveBuild_SC_Scoring_Ability_0001:DEFEATS,
  MEvolveBuild_Scoring_Ability_0002_Enemy:{HasServantModifier:'1: it does not count itself'},MEvolveBuild_SC_Scoring_Ability_0002_Enemy:{HasServantModifier:'1: it does not count itself'},
  RogueEndless_ScoringCalculate_Modifier:{MDF_BaseScore:'points of the wave',MDF_MonsterCount:'how many enemies of the rank Elite or higher there are',MDF_LowHPPercentage:'its lowest HP ÷ Max HP so far',MDF_CurrentHPScore:'the points that its HP has given',MDF_CurrentMonsterPhase:'its phase',
    AlreadyDead:'1: its HP has been at 0',MDF_TurnLeft:'the turns that are left'},
  Rogue_Scoring_Event_Fantastic_Ability_Modifier:{MDF_CurrentScore:'the points so far'}};
const whatIs=(p,n)=>!n?null:ROLE[n.role]?ROLE[n.role](n.phase?' in phase '+n.phase:''):(ABOUT[(S.index.all[p.def]||{}).name]||{})[n.name]||null;
const nameOf=n=>n.name||'h'+n.h,find=(p,H)=>p.names.find(n=>n.h===H),named=(p,H)=>{const n=find(p,H);return n?nameOf(n):S.names.get(H)||'h'+H};
/* a value that the game works out: by the kind of the task */
const VARIATE={CurWaveIndex:'the number of the wave',MaxMonsterPhase:'the number of its phases',RogueMagic_BattleRoundLeft:'the turns that are left',ParamValue2:'the second number that comes with it'};
const BY={HPRatio:(f,v)=>[its(target(f.ReadTargetType),v),'HP ÷ ',its(target(f.ReadTargetType),v),'Max HP'],BossTotalHP:(f,v)=>f.CalcAllWaveBoss?['the Max HP of all enemies from the rank ',mono(f.MinRank||'?'),' on, in all waves']:[its(target(f.BossTargetType),v),'Max HP'],
  BossLeftHP:(f,v)=>['the HP that ',who(target(f.BossTargetType),v),' has left'],TotalHPFromMonsterID:f=>['the Max HP of ',enemies([{id:plain(f.MonsterID)}])],ChangeValue:()=>'the number that comes with it',
  VariateType:f=>VARIATE[f.VariateType]||(f.VariateType===undefined?h('span',{class:'missing',title:'SetDynamicValueByVariateType without a type'},'a number of the game that the files do not name'):raw('VariateType',f)),
  EvolveBuild:f=>({CountDownTimer:'the turns that are left on the event’s timer'})[f.ValueType]||raw('EvolveBuild',f),ModifierValue:f=>f.ValueType==='Layer'?['how many stacks ',effect(plain(f.ModifierName)),' has']:raw('ModifierValue',f),
  Copying:f=>['copied from ',mono(plain(f.FromDynamicKey)),f.FromModifierName?[' of ',effect(plain(f.FromModifierName))]:'']};
const target=t=>isObj(t)&&t.Alias?{a:t.Alias}:undefined;
const setWords=(s,v,name)=>s.by!==undefined?BY[s.by]?BY[s.by](s.fields||{},v):raw(s.by,s.fields):s.add!==undefined?[h('span',{class:'formula'},name+' + '),number(s.add)]:number(s.value);

/* ----- one rule ----- */
const ROWS='aitable ordertable',small=(...x)=>h('div',{class:'small'},x);
const headed=(heads,rows,cls)=>h('table',{class:ROWS+' '+cls},h('tr',{class:'aphead'},heads.map(t=>h('th',null,t))),rows.map(cells=>h('tr',null,cells.map((c,i)=>h('td',i?{'data-head':heads[i] instanceof Node?heads[i].textContent:heads[i]}:null,c)))));
/* what enemies are worth at first: a table by case */
function casesTable(x,p,c,v){
  const of=c.names.map(H=>find(p,H)||{h:H}),kill=n=>n.role==='kill',order=of.map((_,i)=>i).sort((a,b)=>kill(of[a])-kill(of[b])),both=['hp','kill'].map(r=>of.findIndex(n=>n.role===r&&!n.phase)),sum=both.every(i=>i>=0)&&c.rows.every(r=>both.every(i=>typeof r.values[i]==='number'));
  const heads=[c.rows.some(r=>r.when.some(nouns)||r.ranks)?'Enemy':'Case',...order.map(i=>{const n=named(p,c.names[i]),w=whatIs(p,of[i]);return h('span',null,w?[w[0].toUpperCase()+w.slice(1),' ',h('span',{class:'mono small mute'},'(',broken(n,/(?<=_)|(?<=[a-z0-9])(?=[A-Z])/),')')]:mono(n))}),...(sum?['Together']:[])];
  const none=()=>mute('–');
  return h('div',null,c.rows.length+(c.rest?1:0)>1?h('p',{class:'small mute'},'The first row that fits counts.'):null,
    headed(heads,[...c.rows.map(r=>[caseWords(x,r,v),...order.map(i=>r.values[i]===null?none():number(r.values[i])),...(sum?[h('b',null,big(both.reduce((s,i)=>s+r.values[i],0)))]:[])]),...(c.rest?[['all others',...order.map(none),...(sum?[none()]:[])]]:[])],'scorecases cols'+(order.length+(sum?1:0))));
}
/* whom it counts for */
const WHEN={OnCreate:'at the start',OnWaveMonster:'with each wave',OnListenCharacterCreate:'when they come in',OnListenInsertAbilityFinish:'after an ability that was put in between'};
function counted(x,p){
  if(p.on===null)return p.battleEvents?['A Battle Event counts it: ',listed(p.battleEvents.map(id=>idLink('BattleEventID',id)||mono(id)),'or'),'.']:'The stage itself counts it.';
  if(!p.on)return h('span',{class:'missing'},'No ability in the data puts this effect on anyone.');
  const way=w=>{const rank=w.when.filter(c=>c.k==='rank'&&mine(c)),team=w.when.filter(c=>c.k==='team'&&!c.enemy&&(!c.on||c.on.a==='ModifierOwnerEntity')),{loops,ifs}=split(w.when.filter(c=>!rank.includes(c)&&!team.includes(c)),{x,event:w.events[0]});
    return [w.enemy||rank.length?!w.when.length&&!w.who?'every enemy':rank.length?['enemies of the rank ',listed(rank.map(rankWords))]:'enemies':team.length?'everyone on the team’s side':'everyone',loops.map(l=>[' ',l]),ifs.length?[', if ',listed(ifs)]:'']};
  return p.on.length===1?['It counts for ',way(p.on[0]),'.']:['It counts for:',h('ul',{class:'ailist small'},p.on.map(w=>h('li',null,way(w),mute(' (',listed(w.events.map(e=>WHEN[e]||mono(e))),')'))))];
}
const lines=({loops,ifs})=>[loops.map(w=>small(w)),ifs.map(w=>small('if ',w))];
function stepRow(x,p,s,v,other){
  /* an effect that comes to the stage during the fight: what brings it is when it counts */
  const starts=START.test(s.event)&&v.stage,one=starts&&p.adds&&p.adds.length===1?p.adds[0]:null,at={...v,x,event:one?one.event:s.event},l=split(one?[...one.when,...s.when]:s.when,at);
  return [[eventName(at.event,l.lost?'it loses HP':one?null:starts?p.adds?'the effect is added':'the fight begins':null),lines(l)],
    [h('span',{class:'formula'},s.set?'= ':'+ '),number(s.value),s.set&&s.set!==true?raw(String(s.set)):null,s.set?small(mute('sets the points to this')):null,s.shown!==undefined&&!sameAs(s.shown,s.value)?small('The fight shows ',number(s.shown),'.'):null,other?small('for rule '+s.rule):null]];
}
/* A number that is only set during the fight, and there from what it was before: without a start, nothing says what that is. A sum is fine, it begins with nothing */
const reads=(o,n)=>Array.isArray(o)?o.some(y=>reads(y,n)):isObj(o)?Object.entries(o).some(([k,y])=>k==='DynamicHashes'?y.includes(n.h):reads(y,n)):o===n.h;
const noStart=(n,later)=>later.length&&later.every(s=>s.by===undefined&&s.add===undefined&&(reads(s.value,n)||reads(s.when,n)))&&!later.some(s=>reads(s.value,n)&&!/-/.test(number(s.value).textContent.replace('−','-')));
const onceEach=l=>{const seen=new Set();return l.filter(n=>!seen.has(n.textContent)&&seen.add(n.textContent))};
function nameRow(x,p,n,v){
  const early=s=>START.test(s.event)&&!p.adds,name=nameOf(n),buff=/^#?ADF_\d+$/.test(n.name||''),what=whatIs(p,n);
  const line=s=>{const at={...v,x,event:s.event},{loops,ifs,lost}=split(s.when,at);
    return h('div',null,early(s)?null:h('span',{class:'small mute'},eventName(s.event,lost?'it loses HP':START.test(s.event)?'the effect is added':null),': '),setWords(s,at,name),loops.map(w=>h('span',{class:'small'},' ',w)),ifs.length?h('span',{class:'small'},loops.length?', if ':' if ',listed(ifs)):null)};
  const first=onceEach(n.sets.filter(early).map(line)),later=onceEach(n.sets.filter(s=>!early(s)).map(line));
  const start=[n.inCases?h('div',null,'by the table above'):null,n.start!==undefined?h('div',null,isObj(n.start)&&n.start.as?h('span',{class:'formula'},parts(named(p,n.start.as))):number(n.start)):null,...first,buff?h('div',null,'a value of the buff: see the ability'):null].filter(Boolean);
  if(n.by)later.push(h('div',null,later.length||start.length?'also set by ':'set by ',listed(n.by.map(i=>S.index.all[i]).filter(Boolean).map(d=>h('button',{class:'link mono',title:d.file,onclick:()=>showDef(d)},parts(d.name))))));
  return [[mono(name),what?small(mute(what)):null],start.length?start:later.length&&(n.by||!noStart(n,n.sets.filter(s=>!early(s))))?mute('–'):h('span',{class:'missing'},'nothing in the files gives it a value'),later.length?later:mute('–')];
}
function partBlock(x,p,id,i){
  const v={x,p,stage:p.on===null},own=p.steps.filter(s=>s.rule===id),steps=(own.length?own:p.steps).slice().sort((a,b)=>orderOf(a.event)-orderOf(b.event)),d=S.index.all[p.def];
  const needs=new Set(steps.flatMap(s=>s.needs)),cases=p.cases.map(c=>({c,l:c.names.map((H,j)=>j).filter(j=>needs.has(c.names[j]))})).filter(({l})=>l.length).map(({c,l})=>({...c,names:l.map(j=>c.names[j]),rows:c.rows.map(r=>({...r,values:l.map(j=>r.values[j])}))}));
  const names=p.names.filter(n=>needs.has(n.h));
  return h('div',{class:'scorepart'},
    h('div',{class:'scorewhom'},counted(x,p),own.length?null:[' Its points go to rule ',listed([...new Set(steps.map(s=>s.rule))].map(r=>ruleLink(r))),'.']),
    cases.map(c=>casesTable(x,p,c,v)),
    headed(['When','Points'],steps.map(s=>stepRow(x,p,s,v,!own.length&&new Set(steps.map(s=>s.rule)).size>1)),'scoresteps'),
    names.length?folded('bs-names-'+id+'-'+i,'What the names stand for',()=>headed(['Name','At the start','During the fight'],names.map(n=>nameRow(x,p,n,v)),'scorenames')):null,
    d?h('p',{class:'small mute'},'In the files: ',d.parent?[effect(d.parent),', effect ']:null,h('button',{class:'link mono',title:d.file,onclick:()=>showDef(d)},parts(d.name))):null);
}
const ruleKey=id=>'bs-rule-'+id;
/* opens the block of a rule and goes there */
function goTo(id){const d=document.getElementById(ruleKey(id));if(!d)return;let up=d;while(up){if(up.tagName==='DETAILS')up.open=true;up=up.parentElement}requestAnimationFrame(()=>d.scrollIntoView({block:'start'}))}
const ruleLink=id=>h('button',{class:'link',title:'To this rule',onclick:()=>goTo(id)},String(id));
function ruleBody(x,id){
  const r=x.rules[id],l=r.parts.map(i=>x.parts[i]),own=l.filter(p=>p.of===id),rest=l.filter(p=>p.of!==id),block=(p,i)=>partBlock(x,p,id,i);
  const title=p=>{const d=S.index.all[p.def];return d?d.parent||d.name:'?'};
  return h('div',null,r.kept?keptNote(r.kept):null,l.length?null:h('p',{class:'missing'},'No ability in the data gives points to this rule.'),own.map(block),
    rest.map((p,i)=>own.length?folded('bs-more-'+id+'-'+i,['Points for it from another ability: ',mono(title(p))],()=>block(p,own.length+i)):[rest.length>1?h('h4',null,mono(title(p))):null,block(p,i)]));
}
function ruleBlock(x,id,label,open){
  const key=ruleKey(id);if(open&&S.navOpen[key]===undefined)S.navOpen[key]=true;
  const d=folded(key,label,()=>ruleBody(x,id));d.id=key;d.classList.add('scorerule');return d;
}

/* ----- where ----- */
function placesOf(x,places){
  const out=new Map();
  for(const g of x.groups){
    const by=new Map();let lost=0;
    for(const id of g.stages.Challenge||[]){const l=places.get(id);if(!l){lost++;continue}for(const p of l){const k=p.sec+'/'+p.group;if(!by.has(k))by.set(k,{...p,label:p.label.split(' · ')[0]})}}
    out.set(g.id,{list:[...by.values()].sort((a,b)=>a.sec-b.sec||b.group-a.group),lost});
  }
  return out;
}
const count=o=>Object.values(o).reduce((n,l)=>n+l.length,0);
/* the names of the places, for the title of a rule */
function shortWhere(x,g,at){
  const l=[...new Set(at.list.map(p=>ENDGAME[p.sec].name)),...g.events.map(e=>oneLine(e))];
  if(!l.length)l.push(...(modeOf(x,g)?[modeOf(x,g)[0]]:Object.keys(g.stages).map(t=>TYPES[t]||t)));
  return l;
}
const oneLine=e=>(gameName(e)||'').replace(/\s*(\n|\\n)\s*/g,' ');
/* "Painted Mortal Realm (2029)"; one without a name in the data: its ID */
const rotation=p=>p.label.slice(ENDGAME[p.sec].name.length+2).trim().replace(/^\((\d+)\)$/,'$1');
function whereCell(x,g,at){
  const out=[],modes=[...new Set(at.list.map(p=>p.sec))],types=Object.entries(g.stages);
  for(const sec of modes){
    const l=at.list.filter(p=>p.sec===sec),link=p=>h('button',{class:'link',onclick:()=>openStagePath(p.path)},rotation(p));
    out.push(h('div',null,h('b',null,ENDGAME[sec].name),l.length<=3?[': ',listed(l.map(link))]:folded('bs-where-'+g.id+'-'+sec,plural(l.length,'rotation')+', from '+rotation(l[l.length-1])+' to '+rotation(l[0]),()=>h('ul',{class:'ailist small'},l.map(p=>h('li',null,link(p)))))));
  }
  if(at.lost)out.push(h('div',{class:'small mute'},plural(at.lost,'stage')+(modes.length?' more':'')+' of the endgame that no rotation has'));
  const others=types.filter(([t])=>t!=='Challenge'),n=others.reduce((s,[,l])=>s+l.length,0);
  if(g.events.length)out.push(h('div',null,'Event ',listed(g.events.map(e=>h('b',null,oneLine(e)))),mute(' · '+plural(n,'stage'))));
  else for(const [t,l] of others){const m=t==='VerseSimulation'&&modeOf(x,g)||[TYPES[t]||mono(t)];out.push(h('div',null,h('b',null,m[0]),m[1]?' · '+m[1]:'',mute(' · '+plural(l.length,'stage'))))}
  const f=Object.entries(g.fights||{});
  if(f.length){const row=([id,l])=>h('li',null,h('span',{class:'mute'},id+': '),l&&l.length?listed([...new Map(l.map(m=>monsterLink(m)).map(a=>[a.textContent,a])).values()]):'–'),list=()=>h('ul',{class:'ailist small'},f.map(row));out.push(f.length>2?folded('bs-fights-'+g.id,'Stages and their enemies',list):list())}
  return out.length?out:mute('no stage in the data');
}
const labelCell=g=>[gameName(g.name)?h('span',null,gameName(g.name)):mute('no name'),g.show&&g.show!=='Normal'?mute(' ('+g.show+')'):null];
/* endgame first, then the modes of the universe, maps and missions, and the events last */
const kindOf=(g,at)=>at.list.length||g.stages.Challenge?0:!count(g.stages)?4:g.events.length||Object.keys(g.stages).some(t=>!TYPES[t])?3:g.stages.VerseSimulation?1:2;
const kinds=()=>['Endgame',TYPES.VerseSimulation,TYPES.Mainline,'Events','In no stage of the data'];
function groupTable(x,groups,places){
  const heads=['Group','The fight shows','Rules','Where'],rows=[];
  kinds().forEach((t,k)=>{
    const l=groups.filter(g=>kindOf(g,places.get(g.id))===k);if(!l.length)return;
    rows.push(h('tr',{class:'cwpart'},h('td',{colspan:heads.length},t)));
    for(const g of l)rows.push(h('tr',null,h('td',null,h('b',null,String(g.id)),g.kept?keptNote(g.kept):null),h('td',{'data-head':heads[1]},labelCell(g)),h('td',{'data-head':heads[2]},g.rules.length?listed(g.rules.map(ruleLink),''):mute('none')),h('td',{'data-head':heads[3]},whereCell(x,g,places.get(g.id)))));
  });
  return h('table',{class:ROWS+' scoregroups'},h('tr',{class:'aphead'},heads.map(t=>h('th',null,t))),rows);
}

/* ----- achievements ----- */
const filled=(hash,params)=>noTags(text(hash)||'').replace(/#(\d+)\[[^\]]*\](%?)/g,(m,i,p)=>{const n=params[i-1];return n===undefined?m:p?fmt(n*100)+'%':fmt(n)});
function achievementTable(x,ids){
  return headed(['Rule','Achievement','What it asks for','Reported by'],ids.map(id=>{
    const r=x.rules[id],l=r.achievements||[];
    return [h('b',null,String(id)),l.length?l.map(a=>h('div',null,gameName(a.name)||mono(a.id))):mute(r.achievement?'no name in the data':'not in the data'),l.length?l.map(a=>h('div',null,filled(a.text,a.params))):mute('–'),
      (r.by||[]).length?h('div',{class:'small'},r.by.map(i=>S.index.all[i]).map(d=>h('div',null,h('button',{class:'link mono',title:d.file,onclick:()=>showDef(d)},parts(d.name))))):r.ability?h('div',{class:'small'},effect(r.ability)):mute('–')];
  }),'scoreach');
}

/* ----- the page ----- */
const NOTES=[
  ['What belongs together','A stage has the ID of its group (StageConfig: BattleScoringGroup), the group lists the IDs of its rules (ScoringGroup), and a rule names its ability (ScoringConfig). This is exact.'],
  ['The points','They are read from the tasks in the abilities that give points (SetBattleScoringItem), with the conditions around them. The formulas are those of the files. That an Elite in Pure Fiction gives 16,000 points is known from the game as well. The points of the other fights have not been compared with the game.'],
  ['Which enemies','The files know them by rank, by ID or by a mark (CustomValueTags in MonsterConfig). At the start of an effect, the files ask some of this of “ParamEntity”. That is taken to be the enemy itself, as nothing else there has a rank.'],
  ['What the fight shows','ScoreName of the group. That it stands in the fight is said by the name of the field. “Countdown” is what the files call a number that goes down.'],
  ['Words for events and names','“It loses HP” or “the fight ends” are put into words from the names of the events in the files. What a number is (“points for its defeat”) goes by the formulas it is in, and for some by looking at the ability. The names in the files stand next to them or show on hover.'],
  ['Numbers without a value','Where the table says so, nothing in the files gives a number its value, so the game’s program has to do it. For Excessive Conversion, this is so for the lowest HP that an enemy starts with (rules 90012, 90017 and 90018), and in its older form for how many points an enemy’s HP is worth (rule 90012, in every version from 2.6 to 4.8).'],
  ['Which mode of the universe','Its stages all have one kind (VerseSimulation). That Conversion Data belongs to Excessive Conversion in Divergent Universe is known from the game. The game’s guide has it in two forms: after a boss, and in Conversion domains, where the third wave gives the points. Rule 90012 counts from the second wave on, rules 90017 and 90018 in the third wave only, so group 906 is taken to be the first form and groups 911 and 912 the second. Unknowable Domain is said by the names of its abilities (RogueMagic).'],
  ['Not known','What GameModeGroup in ScoringConfig does. In 4.8, 50 of the 92 rules have it, all with 1001: a list of modes such as the maps, Forgotten Hall and Simulated Universe.']];
function battleScorePage(){
  const x=need('scoring');if(!x)return h('p',null,'The data folder has no scoring tables.');
  const places=placesOf(x,x.noStages?new Map():stagePlaces()),groups=x.groups.filter(g=>!g.none),lost=x.groups.filter(g=>g.none),rules=Object.keys(x.rules).map(Number);
  /* the rules of the groups, in the order of the table. Open: those of the newest rotation of each mode */
  const sorted=kinds().flatMap((_,k)=>groups.filter(g=>kindOf(g,places.get(g.id))===k)),used=[...new Set(sorted.flatMap(g=>g.rules))],newest=new Map();
  for(const g of groups)for(const p of places.get(g.id).list)if(!newest.has(p.sec)||newest.get(p.sec).group<p.group)newest.set(p.sec,{group:p.group,rules:g.rules});
  const open=new Set([...newest.values()].flatMap(n=>n.rules)),title=id=>{const l=sorted.filter(g=>g.rules.includes(id)),shows=[...new Set(l.map(g=>gameName(g.name)).filter(Boolean))];return [h('b',null,'Rule '+id),' · ',[...new Set(l.flatMap(g=>shortWhere(x,g,places.get(g.id))))].join(', '),shows.length?mute(' · '+shows.join(', ')):null]};
  const free=rules.filter(id=>!used.includes(id)&&!x.rules[id].none),quests=free.filter(id=>!x.rules[id].parts.length),odd=free.filter(id=>x.rules[id].parts.length),extra=rules.filter(id=>x.rules[id].none&&!used.includes(id));
  return h('div',{class:'ai scoring'},
    h('p',{class:'desc'},'Some fights count points, such as Pure Fiction and those of a number of events. A stage names a scoring group, the group lists its rules, and to each rule belongs an ability. How many points there are, and what for, is in the abilities.'),
    x.noTables.length?h('div',{class:'note small'},listed(x.noTables),x.noTables.length>1?' are':' is',' not in this data folder, so a part is missing here.'):null,
    x.noStages?h('div',{class:'note small'},'Without StageConfig in the data folder, no stage is known here.'):null,x.noDefs?h('div',{class:'note small'},'Without the ability files in the data folder, no points are known here.'):null,
    x.noEvents?h('div',{class:'note small'},'Without '+listedText(x.noEvents)+' in the data folder, events have no names here. Their fights have the kind that the files give them.'):null,
    x.noAchievements?h('div',{class:'note small'},'Without '+listedText(x.noAchievements)+' in the data folder, achievements have no names here.'):null,
    groups.length?h('section',null,h('h3',null,'Scoring groups'),groupTable(x,groups,places)):null,
    used.length?h('section',null,h('h3',null,'How the points are counted'),used.map(id=>ruleBlock(x,id,title(id),open.has(id)))):null,
    free.length?h('section',null,h('h3',null,'Rules in no group'),
      quests.length?h('div',null,h('p',null,'These rules give no points. They have the IDs of achievements, which an ability reports as done with a task of its own (SetBattleAchievement).'),
        folded('bs-quests',plural(quests.length,'rule')+' for achievements',()=>achievementTable(x,quests))):null,
      odd.map(id=>ruleBlock(x,id,[h('b',null,'Rule '+id),' · in no group'],false))):null,
    lost.length||extra.length?h('section',null,h('h3',null,'Not in the two tables'),
      lost.length?h('div',null,h('p',null,plural(lost.length,'group')+' that '+(lost.length===1?'a stage names':'stages name')+', but that ScoringGroup does not have:'),h('div',{class:'scoregone'},headed(['Group','Where'],lost.map(g=>[h('b',null,String(g.id)),whereCell(x,g,places.get(g.id))]),'scorelost'))):null,
      extra.length?h('div',null,h('p',null,plural(extra.length,'rule')+' that abilities give points to, but that ScoringConfig does not have:'),folded('bs-extra',plural(extra.length,'rule')+' without a row',()=>h('div',null,extra.map(id=>ruleBlock(x,id,[h('b',null,'Rule '+id),' · ',mono([...new Set(x.rules[id].parts.map(i=>{const d=S.index.all[x.parts[i].def];return d?d.parent||d.name:'?'}))].join(', '))],false))))):null):null,
    h('div',{class:'aifoot'},folded('bs-notes','How this is read, and how sure it is',()=>h('ul',{class:'ailist small'},NOTES.map(([a,b])=>h('li',null,h('b',null,a+': '),b)))),
      h('p',{class:'small mute'},'From ScoringGroup, ScoringConfig, StageConfig, the abilities, and for the names PlaneEvent, ActivityConfig, ActivityPanel, the tables of the events, BattleAchievement, FinishWay, QuestData and AchievementData.')));
}
export {battleScorePage};
