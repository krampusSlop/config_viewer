/* Puts the points of autoplay (ComplexSkillAI, core/autoplay.js) into words. A score is a list of rules with weights; a rule is a list of factors: what is
   looked at (Source) and how many points which value gives (Mapper). A kind that is not known here is shown as the file has it (raw), and
   tools/update_data.mjs names it after an update (unknownIn). */
import {h} from './dom.js';
import {short, isObj} from '../core/decode.js';

const num=(x,or=0)=>x===undefined?or:isObj(x)?(x.Value===undefined?or:x.Value):x;
const kindOf=s=>s&&s.$type?short(s.$type).replace(/^ComplexSkillAI/,''):'';
/* parts of the words that are nodes are functions, as a node can only be in one place; say makes them */
const mono=x=>()=>h('span',{class:'mono'},x),say=x=>typeof x==='function'?say(x()):Array.isArray(x)?x.map(say):x;
const cap=x=>typeof x==='string'&&x?x[0].toUpperCase()+x.slice(1):x;

const plain=x=>{const y=say(x);return Array.isArray(y)?y.map(plain).join(''):y&&y.textContent!==undefined?y.textContent:String(y??'')};

/* ----- mappers ----- */
const SELF=[{a:-Infinity,b:Infinity,self:true,y:-Infinity,z:Infinity}];
const spansOf=m=>!m?SELF:(m.Ranges||[]).map(r=>({a:num(r.xmin),b:num(r.xmax),y:num(r.ymin),z:num(r.ymax)}));
const inOrder=spans=>[...spans].sort((p,q)=>p.a-q.a||p.b-q.b);
/* the points for a value; beyond the last range that range counts (concluded: AddNP_Common_BPSkill ends at 4 Skill Points, and there are 5). Undefined in a gap */
function at(spans,x){
  if(spans.length===1&&spans[0].self)return x;
  let r=spans.find(r=>x>=r.a&&x<=r.b);
  if(!r&&spans.length){const l=inOrder(spans),first=l[0],last=l.reduce((m,r)=>r.b>=m.b?r:m);if(x>last.b){r=last;x=last.b}else if(x<first.a){r=first;x=first.a}}
  return !r?undefined:r.b===r.a?r.y:r.y+(r.z-r.y)*(x-r.a)/(r.b-r.a);
}

/* ----- what is read ----- */
/* The kinds of blocks with the fields that this file reads, and for a field that is a choice, which ones (all there are in 4.8); 1: a name or a number, 'f': can
   be a formula. Nothing is read as if it were like something else (user, 2026-12-24: "would it say it can't figure it out or say something wrong"): a source with
   anything else in it is shown as the file has it, a rule that has it in what joins its parts is not calculated ("?"), and tools/update_data.mjs names it */
const COMPARE=['Equal','GreaterEqual','Greater','Less','LessEqual'],TEAMS=['TeamLight','TeamDark'],TOGETHER=['Min','Max','Avg'],JOIN=['Add','Mul'],PAIR={CurrentHP:'MaxHP',CurrentSP:'MaxSP',CurrentSpecialSP:'MaxSpecialSP'};
const SOURCES={ContainModifier:{ModifilerName:1,StringFromParam:1},SourceContainBehaviorFlag:{BehaviorFlag:1},SourceWeaknessCompare:{},SourceTargetIsActor:{},SourceNeedChaosTargeting:{},
  SourceIsCombatPowerWeightedRandomTarget:{PowerOfDamageCarry:1,PowerOfCombatPower:1,AITagKey:1,DefaultAITagValue:1,OneMinusAITag:1,SumUpServantDamageCarry:1},SourceMaxTeamBPCost:{},SourceCharacterID:{CharacterID:1,CharacterIDGroup:1},
  SourceAITag:{DynamicValueKey:1},SourcePropertyCompare:{TargetPropertyType:1,CompareType:COMPARE,CompareValue:1,CompareDynamicFromActor:'f'},SourcePropertyCompareRatio:{PropertyTypeA:1,PropertyTypeB:1,FromTargetA:1,FromTargetB:1},
  GetStrengthLevel:{},GetAvatarBaseType:{},BattleGlobalData:{DataType:1},SourceValueInTeamRatio:{ValueType:1},SourceSPNeedRatio:{},SourceRandom01:{FromRecord:1},SourceDynamicValue:{DynamicValueKey:1},ModifierTypeNumber:{ModifierType:1},
  SourceModifierValue:{ModifilerName:1,ValueType:['Layer']},SourcePropertyFormation:{ValueList:1,Expression:'f'},SourceValue:{ValueType:1},SourceRetarget:{Retarget:1,TeamTypeMask:TEAMS,Evaluator:1},
  AllTeamMemberCombine:{TeamType:TEAMS,Evaluator:1,ListCombineType:TOGETHER},AllTargetCombine:{Evaluator:1,ListCombineType:TOGETHER},AllAdjoinCombine:{Evaluator:1,ListCombineType:TOGETHER},
  SourceHimokeNovaAssist:{HimokeCharacterID:1,HimokeModifier:1,HimokeRank2Modifier:1,HimokeRank2CheckKey:1,AstralExpressGroups:1,YellowGroupName:1,OverrideGroupsKey:1,CtrlExcludeModifierNames:1}};
const ENDS={PreCheckFail:{CompareType:COMPARE,CompareValue:1},UpperGroup:{CompareType:COMPARE,CompareValue:1,AIUpperGroupPriority:1},Break:{CompareType:COMPARE,CompareValue:1,IsOverrideFinalScore:1,FinalScore:1,UseFinalScore:1},Clamp:{minValue:1,maxValue:1}};
const SCORE={Groups:1,SkillBasicPower:1,AISkillPrecheckPriority:1},ABILITY={ComplexSkillAIPreCheck:1,ComplexSkillAI:1,AutoLockBySource:1,AIUltraSkillPriority:1,AutoLockType:1,AlwaysDoAutoLock:1};
const typeOfPost=p=>p?kindOf(p).replace(/^PostProcess/,''):'';
/* "CompareType: X" for each field of a block that is new here, holds a new choice, or a formula where a number is read */
const newIn=(o,reads)=>Object.entries(o||{}).filter(([k,v])=>k!=='$type'&&(!reads[k]||Array.isArray(reads[k])&&!reads[k].includes(v)||reads[k]!=='f'&&isObj(v)&&(v.IsDynamic||v.PostfixExpr))).map(([k,v])=>k+': '+(isObj(v)?v.$type?short(v.$type):JSON.stringify(v).slice(0,60):v));
/* whether a source holds nothing but what is read here */
const isRead=s=>!!SOURCES[kindOf(s)]&&!newIn(s,{IsTarget:1,FromTarget:1,...SOURCES[kindOf(s)]}).length;
/* of an entry in a score's list of rules */
const newInUse=g=>[...newIn(g,{GroupName:1,Weight:1,ParamString:1}),...g.$type&&short(g.$type)!=='ComplexSkillAIFactorGroupWeight'?[short(g.$type)]:[]];
/* of a rule, in what joins its parts (own and file are ours) */
const newInRule=rule=>[...new Set([...newIn(rule,{Factors:1,CombineOperator:JOIN,IsBpGroup:1,own:1,file:1}),...(rule.Factors||[]).flatMap(f=>{
  const m=f.Mapper,p=f.PostProcess,end=p&&ENDS[typeOfPost(p)];
  return [...newIn(f,{Source:1,Mapper:1,PostProcess:1,CombineOperator:JOIN}),...!m?[]:kindOf(m)!=='MapperMultiRange'?[short(m.$type||'')||'Mapper']:[...newIn(m,{Ranges:1}),...(m.Ranges||[]).flatMap(r=>newIn(r,{xmin:1,xmax:1,ymin:1,ymax:1}))],...!p?[]:end?newIn(p,end):[short(p.$type||'')||'PostProcess']];
})])];

/* ----- sources: {is, not} of what is true or not, {name} of a number ----- */
const FLAG={Break:['Weakness Broken'],STAT_CTRL:['under crowd control'],STAT_DOT:['under a DoT','DoTs'],STAT_AITargetHigherPriority:['marked to come first'],STAT_AITargetLowerPriority:['marked to come last']};
const PROP={CurrentHP:'HP',CurrentSP:'Energy',CurrentSpecialSP:'special Energy',CurrentStance:'Toughness',Speed:'SPD',ActionDelay:'Action Delay',MaxSpecialSP:'Max special Energy',Shield:'Shield',BreakDamageAddedRatio:'Break Effect'};
const SHARE={DPT:'DPT',WeightedTotalPower:'power (WeightedTotalPower)',AITag_DamageCarry:'tag DamageCarry',SPRatio:'Energy',ActionDelay:'Action Delay',CurHP:'HP',ED:'ED'};
const RANKS=['','Minion','MinionLv2','Elite','LittleBoss','BigBoss'];
const PATHS=['','Destruction','The Hunt','Erudition','Harmony','Nihility','Preservation','Abundance','Remembrance','Elation'];
/* a comparison whose type is left out counts as "more than" (concluded: these files write out the others and never this one, and only so do all the rules
   without a type make sense: 500 points or none, more than 1; Toughness, special Energy or Action Delay more than 0) */
const cmpOf=o=>o.CompareType||'Greater';
const OPS={LessEqual:'at most ',GreaterEqual:'at least ',Less:'less than ',Greater:'more than ',Equal:''},NOT={LessEqual:'more than ',GreaterEqual:'less than ',Less:'at least ',Greater:'at most ',Equal:'not '};
/* something true or false: "the target has X"; few words: "with X"; that: "those that are X"; about: whom the few words mean, where it is not the target */
const fact=(who,verb,verbNot,what,few,fewNot,that)=>({bool:true,is:[who,verb,what],not:[who,verbNot,what],few,fewNot,that});
const count=(one,many,of)=>({int:true,of,name:[many],cond:(lo,hi)=>lo===hi&&lo!==null?[lo===0?'no ':lo+' ',lo===1?one:many]:lo===null?['at most '+hi+' ',hi===1?one:many]:['at least '+lo+' ',lo===1?one:many]});
/* ctx: {param, he, his, target, foes, effect, tag, avatar, group, value} */
function source(s,ctx,who){
  const k=kindOf(s),me=s.IsTarget===false||s.FromTarget===false;who=who||(me?ctx.he:ctx.target);
  const about=who===ctx.target?undefined:who,has=(what,few)=>({...fact(who,' has ',' does not have ',what,['with ',few||what],['without ',few||what],['with ',few||what]),about}),is=(what,few)=>({...fact(who,' is ',' is not ',what,[few||what],['not ',few||what],['that are ',few||what]),about});
  const out=!isRead(s)?null:(()=>{
    if(k==='ContainModifier'){const n=s.StringFromParam?ctx.param:s.ModifilerName;return has([ctx.effect(n)])}
    /* most rules ask only whether it is so; many: the number that it is in the others (number). STAT_DOT: 100 points for one, 2,000 for 100 */
    if(k==='SourceContainBehaviorFlag'){const f=FLAG[s.BehaviorFlag];return {...f?is([f[0]]):has(['the flag ',mono(s.BehaviorFlag)]),many:{int:true,name:['number of ',f&&f[1]?f[1]:['effects with the flag ',mono(s.BehaviorFlag)],' on ',who]}}}
    /* 0, 1 or 2, and 2 is an enemy that cannot be broken (concluded from the name of Common_IgnoreMuteBreakEnemy, which is "2: × 0.001" and nothing else) */
    if(k==='SourceWeaknessCompare')return {...is(['weak to '+ctx.his+' Type']),weak:true,many:{int:true,of:[0,1,2],label:['not weak to '+ctx.his+' Type','weak to '+ctx.his+' Type','cannot be Weakness Broken (MuteBreak)'],name:['weakness of ',who],when:l=>[who,l.length===2&&l[1]===1?' can be Weakness Broken':l.map(v=>[' is not weak to '+ctx.his+' Type',' is weak to '+ctx.his+' Type',' cannot be Weakness Broken (MuteBreak)'][v]).join(' or')]}};
    if(k==='SourceTargetIsActor')return is([ctx.he],[ctx.he]);
    if(k==='SourceNeedChaosTargeting')return fact(who,' must pick at random',' may choose',[' (chaos targeting)'],['picking at random'],['choosing']);
    if(k==='SourceIsCombatPowerWeightedRandomTarget')return fact('the one that is picked at random','','',[', more often the more power and the higher the tag ',ctx.tag('DamageCarry'),s.AITagKey?[' and ',s.OneMinusAITag?'a lower ':'',ctx.tag(s.AITagKey)]:''],['one picked at random, more often the more power and DamageCarry it has'],['all others']);
    if(k==='SourceMaxTeamBPCost')return s.IsTarget===false?{...fact('it',' costs',' costs no',[' Skill Points'],[''],['']),cost:true}:fact(who,' has an ability that costs',' has no ability that costs',[' Skill Points'],['an ability that costs Skill Points'],['none that costs Skill Points']);
    if(k==='SourceCharacterID')return is(s.CharacterID?[ctx.avatar(s.CharacterID)]:['one of the group ',ctx.group(s.CharacterIDGroup)]);
    /* a check in the game's own code. The files hold what it is given; who passes it was tested in game: assistSection in ui/autoplay.js */
    if(k==='SourceHimokeNovaAssist')return {...fact('the game’s own check for the Assist Skill',' says yes',' says no','',['yes'],['no'],['for whom it says yes']),note:[mono(k),': see “Who uses the Assist Skill” above']};
    if(k==='SourceAITag')return {...has(['the tag ',ctx.tag(s.DynamicValueKey)]),tag:s.DynamicValueKey,name:['tag ',ctx.tag(s.DynamicValueKey),' of ',who]};
    if(k==='SourcePropertyCompare'){const p=PROP[s.TargetPropertyType]||s.TargetPropertyType,c=cmpOf(s),v=s.CompareDynamicFromActor?'a value of '+ctx.his+' own':num(s.CompareValue);const w=(o,x)=>[o[c]??x+c+' ',v+' '+p];return {bool:true,is:[who,' has ',w(OPS,'')],not:[who,' has ',w(NOT,'not ')],few:['with ',w(OPS,'')],fewNot:['with ',w(NOT,'not ')],that:['with ',w(OPS,'')],about}}
    if(k==='SourcePropertyCompareRatio')return PAIR[s.PropertyTypeA]!==s.PropertyTypeB||(s.FromTargetA===false)!==(s.FromTargetB===false)?null:{ratio:true,name:[PROP[s.PropertyTypeA],' of ',s.FromTargetA===false?ctx.he:who]};
    if(k==='GetStrengthLevel')return {int:true,of:[1,2,3,4,5],label:RANKS,name:['rank of ',who]};
    if(k==='GetAvatarBaseType')return {int:true,of:[1,2,3,4,5,6,7,8,9],label:PATHS,name:['Path of ',who]};
    if(k==='BattleGlobalData')return {TeamBoostPoint:()=>({...count('Skill Point left','Skill Points left',[0,1,2,3,4,5]),wide:[0,1,2,3,4,5,6,7,8,9],points:true}),TargetNeighbourCount:()=>({...count((ctx.foes?'enemy':'ally')+' next to it',(ctx.foes?'enemies':'allies')+' next to it',[0,1,2]),near:true}),EnemyAlive:()=>count('enemy alive','enemies alive',[1,2,3,4,5]),
      SelectableEnemyAlive:()=>count('enemy that can be aimed at','enemies that can be aimed at',[1,2,3,4,5]),TurnCount:()=>count('turn of the battle','turns of the battle',[1,2,3]),LightTeamTurnCount:()=>({...count('turn of the team so far','turns of the team so far',[1,2,3]),cond:(lo,hi)=>lo===null&&hi===1||lo===1&&hi===1?['it is the team’s first turn']:['it is not the team’s first turn']})}[s.DataType]?.();
    if(k==='SourceValueInTeamRatio')return {ratio:true,name:[SHARE[s.ValueType]||mono(s.ValueType),' of ',who,', as a share of the highest in its team']};
    if(k==='SourceSPNeedRatio')return {...fact(ctx.he,' has',' does not have',[' all the Energy that it needs'],['all the Energy that it needs'],['less than that']),many:{ratio:true,over:true,name:['Energy of ',ctx.he,', as a share of what it needs']}};
    if(k==='SourceRandom01')return {ratio:true,plain:true,random:true,name:['a random number from 0 to 1']};
    if(k==='SourceDynamicValue')return {free:true,name:[ctx.value(s.DynamicValueKey),me?'':[' of ',who]]};
    if(k==='ModifierTypeNumber')return {int:true,of:[0,1,2,3,4,5],name:['number of ',{Buff:'buffs',Debuff:'debuffs'}[s.ModifierType]||mono(s.ModifierType),' on ',who]};
    if(k==='SourceModifierValue')return {free:true,name:[s.ValueType==='Layer'?'stacks of ':'value of ',ctx.effect(s.ModifilerName),' on ',who]};
    /* a value of the target; one that is calculated with is shown as the file has it, with its formula */
    if(k==='SourcePropertyFormation')return (s.ValueList||[]).length!==1||((s.Expression||{}).PostfixExpr||{}).OpCodes!=='AQAR'?null:{free:true,name:[(s.ValueList||[]).map(x=>PROP[x.Property]||x.Property).join(' and '),' of ',who]};
    if(k==='SourceValue')return {free:true,name:[mono(s.ValueType),' of ',who]};
    if(/^All(TeamMember|Target|Adjoin)Combine$/.test(k)){
      const dark=s.TeamType==='TeamDark',[some,none,all,each]=k==='AllTeamMemberCombine'?dark?['an enemy','no enemy','all enemies','every enemy']:['somebody in the team','nobody in the team','the team','everybody in the team']:k==='AllTargetCombine'?['one of those it can be aimed at','none of those it can be aimed at','those it can be aimed at','each of those it can be aimed at']:['the target or one next to it','neither the target nor one next to it','the target and those next to it','the target and everybody next to it'];
      const how=s.ListCombineType,ev=s.Evaluator||{},x=source(ev,ctx,some);
      if(ev.IsTarget===false)return source(ev,ctx);
      if(!x||x.raw)return null;
      /* true or false for each of them: the highest is "one of them has it", the lowest "each of them has it", the average is a share, and the sum (which is
         left out in the files) a number. Clara asks how many of the enemies have a mark, Black Swan and The Herta which share */
      if(x.bool&&how==='Avg')return {ratio:true,name:['the share of ',all,' ',x.that]};
      if(x.bool&&how==='Min')return {...x,tag:undefined,many:undefined,about:each,is:source(ev,ctx,each).is,not:x.not};
      if(x.bool)return {...x,tag:undefined,any:x.tag,not:source(ev,ctx,none).is,many:how?undefined:{int:true,name:['number of ',all,' ',x.that]}};
      return {...x,tag:undefined,name:[{Min:'the lowest ',Max:'the highest ',Avg:'the average '}[how]||'the sum of ',source(ev,ctx,all).name],team:true,verb:true};
    }
    if(k==='SourceRetarget'){const w={TurnOwner:'the one whose turn it is',AllTeamMember:s.TeamTypeMask==='TeamDark'?'an enemy':'somebody in the team',TargetAndServant:'the target or its memosprite'}[s.Retarget];return w?{...source(s.Evaluator||{},ctx,w),tag:undefined}:null}
  })();
  return out||{raw:true,is:[mono(k),' ',()=>h('span',{class:'mono small'},rawOf(s))],not:['not ',mono(k),' ',()=>h('span',{class:'mono small'},rawOf(s))],name:[mono(k),' ',()=>h('span',{class:'mono small'},rawOf(s))]};
}
const rawOf=s=>{const t=JSON.stringify(Object.fromEntries(Object.entries(s).filter(([k])=>k!=='$type').sort((a,b)=>isObj(a[1])-isObj(b[1])))).replace(/RPG\.GameCore\./g,'');return t==='{}'?'':t.length>160?t.slice(0,160)+' …':t};

/* ----- which values of a factor fulfil something (test, on its points), in words. true: all, false: none ----- */
const pct=x=>Math.round(x*1000)/10+' %',almost=x=>x>.999&&x<1;
function whenOf(x,test){
  if(x.spans===SELF&&!x.src.bool&&!x.src.int){const p=x.post||{};return [x.src.name,' is ',(OPS[cmpOf(p)]||'')+num(p.CompareValue)]}
  const {src}=x,spans=x.spans.length?inOrder(x.spans):x.spans,raw=x.spans;
  if(src.bool){const y=test(at(raw,1)),n=test(at(raw,0));return y&&n?true:y?src.is:n?src.not:false}
  if(src.int){
    const of=src.wide&&spans[spans.length-1].b>5?src.wide:src.of,yes=of.filter(v=>{const p=at(raw,v);return p!==undefined&&test(p)});
    if(!yes.length)return false;if(yes.length===of.length)return true;
    if(src.when)return src.when(yes);
    if(src.label){const no=of.filter(v=>!yes.includes(v)),few=yes.length<=no.length;return [src.name,few?' is ':' is not ',(few?yes:no).map(v=>src.label[v]).join(' or ')]}
    const lo=yes[0],hi=yes[yes.length-1],put=src.cond||((a,b)=>[src.name,' is ',a===null?'at most '+b:b===null?'at least '+a:a===b?String(a):a+' to '+b]);
    /* more than the last one counts like it; next to a target there are never more than two */
    return put(lo===of[0]&&hi!==lo?null:lo,hi===of[of.length-1]&&(hi!==lo||!src.near)?null:hi);
  }
  const on=spans.filter(r=>test(r.y)&&test(r.z)),part=spans.filter(r=>!on.includes(r)&&(test(r.y)||test(r.z)));
  if(!on.length&&!part.length)return false;
  if(on.length===spans.length)return true;
  const show=src.ratio&&!src.plain?pct:x=>String(x),l=on.length?on:part,lo=l[0].a,hi=l[l.length-1].b;
  /* a single value with points of its own at the edge does not belong to the range beside it */
  const alone=v=>spans.some(r=>r.a===r.b&&r.a===v&&!l.includes(r)),all=src.ratio&&!src.plain,first=lo<=spans[0].a,last=hi>=spans[spans.length-1].b;
  return [src.name,src.verb?' is ':' at ',alone(lo)&&last?'more than '+show(lo):first&&(alone(hi)||all&&almost(hi))?'less than '+(all&&almost(hi)?'100 %':show(hi)):first?show(hi)+(hi===0?'':' or less'):last?(all&&almost(lo)?'100 %':show(lo)+(lo===hi?'':' or more')):'from '+show(lo)+' to '+show(hi)];
}

/* a tag that gives points beyond 1 is a number; so is what is asked with yes or no in most rules (many) where the points go on to change beyond 1; and
   numbers whose ranges end at …,5 are whole ones */
const whole=n=>Array.from({length:n+1},(_,i)=>i);
function number(src,spans){
  if(src.bool&&src.tag&&spans.some(r=>r.b>1))return {...src,bool:undefined,free:true};
  if(src.bool&&src.many&&spans!==SELF&&spans.some(r=>r.b>1.5&&[r.y,r.z].some(y=>Math.abs(y-at(spans,1))>1e-9)))return {...src.many,of:src.many.of||whole(Math.min(5,Math.ceil(Math.max(...spans.map(r=>r.b)))))};
  if(src.free&&spans.length>1&&inOrder(spans).slice(0,-1).every(r=>r.b%1===.5))return {...src,free:undefined,int:true,of:whole(Math.ceil(Math.max(...spans.map(r=>r.b)))),plain:true};
  return src;
}
/* the end of the ranges, where a list of whole numbers stops before it and the points go on to change */
const beyond=x=>{if(!x.src.int||x.src.label||x.spans===SELF||!x.spans.length)return undefined;const b=Math.max(...x.spans.map(r=>r.b)),l=x.src.of[x.src.of.length-1];return b>l+.5&&Math.abs(at(x.spans,b)-at(x.spans,l))>1e-9?b:undefined};

/* ----- a rule as rows ----- */
/* true or false: only the points for 0 and for 1 count */
const two=x=>[0,1].map(v=>at(x.spans,v)),isCond=x=>x.src.bool?two(x).every(y=>y===0||y===1)&&two(x).includes(0):x.spans!==SELF&&x.spans.length>0&&x.spans.every(r=>r.y===r.z&&(r.y===0||r.y===1))&&x.spans.some(r=>r.y===0);
const TEST=p=>{const v=num(p.CompareValue);return {Equal:y=>y===v,GreaterEqual:y=>y>=v,Greater:y=>y>v,Less:y=>y<v,LessEqual:y=>y<=v}[cmpOf(p)]};
/* the conditions that hold always, or never, for this character: by the tags in its config, unless its own abilities switch them (ctx.has gives undefined) */
const known=(x,ctx)=>!x.src.bool?undefined:x.src.any&&!ctx.anyone(x.src.any)?false:x.src.tag&&(x.f.Source||{}).IsTarget===false?ctx.has(x.src.tag):x.src.cost?ctx.costs:undefined;
/* a share is at most 100 %: a range that goes on beyond it ends there (AddpP_Cerydra_CompareDPTWithDamageCarry_BPTarget goes to 100 times) */
const upTo1=spans=>spans===SELF||!spans.some(r=>r.a<=1)?spans:spans.filter(r=>r.a<=1).map(r=>r.b>1?{...r,b:1,z:r.a===r.b?r.y:r.y+(r.z-r.y)*(1-r.a)/(r.b-r.a)}:r);
const steady=x=>x.src.bool||x.spans!==SELF&&x.spans.length>0&&x.spans.every(r=>r.y===r.z),worthOf=x=>[...new Set(x.src.bool?two(x):x.spans.map(r=>r.y))],isFlat=x=>steady(x)&&worthOf(x).length===1;
const ENDING=/^(Break|PreCheckFail)$/,soFar=p=>typeOfPost(p)==='PreCheckFail'||!!p.UseFinalScore;
/* an end that compares what its rule gives so far (soFar): for which points of the factors before it that is so, as [factor, test] for each that matters.
   Add200PP_PlayerBoy_20_BPCheck: 1 with 2 Skill Points + 10 with the effect is 11, and then the ability is not used. Null where the factors have more than a
   few fixed values, or where it is no simple "all of these" */
function whichPoints(list,test){
  if(!list.every(steady)||list.reduce((n,x)=>n*worthOf(x).length,1)>2000)return null;
  const all=[],yes=[],walk=(i,sum,picked)=>{
    for(const y of worthOf(list[i])){
      const x=list[i],r=!i?y:x.mul?sum*y:sum+y,now=[...picked,y];
      if(i===list.length-1){all.push(now);if(test(Math.round(r*1e6)/1e6))yes.push(now)}else if(!(x.post&&ENDING.test(typeOfPost(x.post))&&TEST(x.post)(soFar(x.post)?r:y)))walk(i+1,r,now);
    }
  };
  walk(0,0,[]);
  const has=(l,i)=>new Set(l.map(c=>c[i])),sets=list.map((x,i)=>has(yes,i));if(!yes.length||sets.reduce((n,s)=>n*s.size,1)!==yes.length)return null;
  return list.map((x,i)=>[x,y=>sets[i].has(y),sets[i].size<has(all,i).size]).filter(l=>l[2]);
}
/* rows of one rule: {rule, w: what its points are multiplied with (weight: of the rule in this score), x: what is looked at, scale: what multiplies its points,
   or always: points, conds: what has to hold (when: the same as [factor, test]), times: the row multiplies the points so far, sum: with the sum of these rows, limit: of a Clamp, end and effect:
   what ends the score, off: it can never hold here}.
   The factors of a rule are joined from left to right (concluded): Ultra_Player_40_AhaArrival_Prioritize1511 is "has the buff of the one Trailblazer, + that of
   the other, × the target is Aha"; with the product first, one of them would never pick Aha by it */
function rowsOfRule(rule,use,ctx){
  const w=use.Weight===undefined?1:num(use.Weight),xs=[],chains=[],rows=[],mult=!!rule&&rule.CombineOperator==='Mul';
  /* raw: not calculated. missing: in none of the files; strange: what is new in it */
  const strange=rule?[...newInUse(use),...newInRule(rule)]:[],raw={raw:true,rule:use.GroupName,w,weight:w,conds:[],off:[],met:[],srcs:[]};
  if(!rule)return [{...raw,missing:true}];if(strange.length)return [{...raw,strange}];
  for(const f of rule.Factors||[]){
    const spans=spansOf(f.Mapper),src=number(source(f.Source||{},{...ctx,param:use.ParamString}),spans),x={f,src,spans:src.ratio&&!src.plain&&!src.over?upTo1(spans):spans,mul:f.CombineOperator==='Mul',post:f.PostProcess},last=chains[chains.length-1];
    xs.push(x);if(!x.mul||!last){chains.push({xs:[x],later:[]});continue}
    /* it multiplies all that this rule gave before, also what was added. only: it follows an end, and has nothing of its own but its end */
    const over=!!last.xs[last.xs.length-1].post;for(const c of chains)if(over||c!==last)c.later.push(x);
    if(over)chains.push({xs:[x],later:[],only:true});else last.xs.push(x);
  }
  /* what has to hold, without what is settled for this character; off: it can never hold for it */
  const holds=list=>{const out=[],off=[],met=[],when=[];for(const [x,test] of list){const k=known(x,ctx);if(k!==undefined){(test(at(x.spans,k?1:0))?met:off).push(x);continue}const t=whenOf(x,test);if(t===false)off.push(x);else if(t!==true){out.push([x.src.points?0:1,t]);when.push([x,test])}}const seen=new Set();return {conds:out.sort((a,b)=>a[0]-b[0]).map(x=>x[1]).filter(w=>{const t=plain(w);return !seen.has(t)&&seen.add(t)}),off,met,when}};
  for(const [i,{xs:c,later,only}] of chains.entries()){
    const end=c[c.length-1],post=end.post,type=typeOfPost(post),ending=ENDING.test(type),run=!!post&&soFar(post),test=post&&type!=='Clamp'?TEST(post):null;
    const base={rule:use.GroupName,w,weight:w,times:mult,own:!!rule.own,srcs:c.map(x=>x.f.Source||{})},simple=c.every(isCond);
    /* what came before is 0 here, as it would have ended the score otherwise */
    const nothing=!only&&chains.slice(0,i).every(({xs})=>{const p=xs[xs.length-1].post;return p&&ENDING.test(typeOfPost(p))&&xs.every(isCond)&&TEST(p)(1)&&!TEST(p)(0)});
    if(test){
      const effect=type==='PreCheckFail'?{fail:true}:type==='UpperGroup'?{upper:post.AIUpperGroupPriority}:type==='Break'?post.IsOverrideFinalScore?{total:num(post.FinalScore)}:{stop:true}:{raw:post};
      /* of conditions only, 1 means that all hold */
      const list=!run||nothing&&c.length===1?[[end,test]]:nothing&&simple&&test(1)&&!test(0)?c.map(x=>[x,y=>y===1]):whichPoints(nothing?c:xs.slice(0,xs.indexOf(end)+1),test);
      if(list)rows.push({...base,effect,...holds(list),waits:post,end:true});
      else rows.push({...base,effect,conds:[['what this rule gives so far is ',(OPS[cmpOf(post)]||'exactly ')+num(post.CompareValue)]],off:[],met:[],odd:true,end:true});
    }
    /* its points, with what multiplies them later in the rule. only this much is left of them where the end did not come */
    if(only)continue;
    const values=ending&&(!run||nothing)?simple?[0,1]:c.length===1&&steady(end)?worthOf(end):null:null,left=values&&values.filter(y=>!test(y));
    if(left&&(!left.length||left.length===1&&left[0]===0))continue;
    const lim=x=>x===undefined?undefined:num(x),limit=type==='Clamp'?[lim(post.minValue),lim(post.maxValue)]:undefined,fixed=limit&&limit[0]!==undefined&&limit[0]===limit[1];
    const whole=fixed||left&&left.length===1?later:[...c,...later],conds=whole.filter(isCond),worth=whole.filter(x=>!isCond(x)&&!isFlat(x));
    const h1=holds(conds.map(x=>[x,y=>y===1])),k=whole.filter(x=>!isCond(x)&&isFlat(x)).reduce((n,x)=>n*worthOf(x)[0],fixed?limit[0]:left&&left.length===1?left[0]:1),more={w:w*k,limit:fixed?undefined:limit};
    /* points by something that is settled count as they are */
    for(const x of worth)if(x.src.bool)x.sure=known(x,ctx);
    /* points for a tag that the character does not have */
    if(worth.length===1&&known(worth[0],ctx)===false&&at(worth[0].spans,0)===0)h1.off.push(worth[0]);
    rows.push(worth.length?{...base,...more,x:worth[0],scale:worth.slice(1),...h1}:{...base,...more,always:w*k,scale:[],...h1});
  }
  /* a rule that multiplies does so with the sum of its points */
  const parts=mult?rows.filter(r=>!r.end&&!r.off.length):[];if(parts.length<2)return rows;
  const at0=rows.indexOf(parts[0]),sum={rule:use.GroupName,w,weight:w,times:true,own:!!rule.own,srcs:parts.flatMap(r=>r.srcs),conds:[],off:[],met:[],sum:parts.map(r=>({...r,times:false}))};
  return rows.flatMap((r,i)=>i===at0?[sum]:parts.includes(r)?[]:[r]);
}
/* the rows of a score: base value of the ability, then its rules in the order of the file */
function rowsOf(score,rules,ctx){
  if(!score)return null;
  const strange=newIn(score,SCORE),rows=strange.length?[{raw:true,strange,conds:[],off:[],met:[],srcs:[]}]:[];if(score.SkillBasicPower!==undefined)rows.push({basic:num(score.SkillBasicPower),weight:1,conds:[],off:[],met:[]});
  for(const g of score.Groups||[])rows.push(...rowsOfRule(rules(g.GroupName),g,ctx));
  return rows;
}
/* the conditions of a row with n Skill Points left: false if one of them does not hold then, else how many are left that depend on something else */
const openAt=(row,n)=>{let open=0;for(const [x,test] of row.when||[]){if(n===undefined||!x.src.points)open++;else if(!test(at(x.spans,n)))return false}return open};
/* the lowest and highest points of a row; with n Skill Points left where it goes by them */
function rangeOf(row,n){
  if(row.basic!==undefined)return [row.basic,row.basic];
  if(row.end||row.off.length||row.raw)return null;
  if(row.sum)return row.sum.map(r=>rangeOf(r,n)).reduce((a,b)=>[a[0]+b[0],a[1]+b[1]]);
  const open=openAt(row,n);if(open===false)return [0,0];
  const ys=x=>{if(x.src.bool)return x.sure===undefined?two(x):[at(x.spans,x.sure?1:0)];if(x.spans===SELF)return [0,1];if(x.src.points&&n!==undefined)return [at(x.spans,n)];if(x.src.int)return [...x.src.of,beyond(x)].filter(v=>v!==undefined).map(v=>at(x.spans,v)).filter(y=>y!==undefined);return x.spans.flatMap(r=>[r.y,r.z])};
  let lo,hi;if(row.always!==undefined)lo=hi=row.always;else{const y=ys(row.x);lo=Math.min(...y)*row.w;hi=Math.max(...y)*row.w}for(const m of row.scale||[]){const f=ys(m),a=Math.min(...f),b=Math.max(...f),p=[lo*a,lo*b,hi*a,hi*b];lo=Math.min(...p);hi=Math.max(...p)}
  if(row.limit){const [a,b]=row.limit;for(const [l,f] of [[a,Math.max],[b,Math.min]])if(l!==undefined){lo=f(lo,l*row.weight);hi=f(hi,l*row.weight)}}
  /* a condition is a factor that is 0 where it does not hold, also in a rule that multiplies */
  if(open){lo=Math.min(lo,0);hi=Math.max(hi,0)}
  return [lo,hi];
}
/* of a whole score, null: it is not used; undefined: not known, as it has a rule that is not calculated. An end that always comes (all its conditions are met)
   settles it */
function totalOf(rows,n){
  let lo=0,hi=0;
  for(const r of rows){
    if(r.raw)return undefined;
    if(r.end){if(!r.off.length&&!r.odd&&openAt(r,n)===0){if(r.effect.fail)return null;if(r.effect.total!==undefined)return [r.effect.total,r.effect.total];if(r.effect.stop)return [lo,hi]}continue}
    const x=rangeOf(r,n);if(!x)continue;
    if(r.times){const p=[lo*x[0],lo*x[1],hi*x[0],hi*x[1]];lo=Math.min(...p);hi=Math.max(...p)}else{lo+=x[0];hi+=x[1]}
  }
  return [lo,hi];
}

/* what is new in a rule, for tools/update_data.mjs. groups: the priorities of the game's AIUpperGroupPriority */
function unknownIn(rule,groups){
  const nothing=()=>'',ctx={he:'',his:'',target:'',effect:()=>nothing,tag:()=>nothing,avatar:nothing,group:nothing,value:()=>nothing},out=new Set(rule?newInRule(rule):[]);
  for(const f of (rule&&rule.Factors)||[]){
    const s=f.Source||{},g=(f.PostProcess||{}).AIUpperGroupPriority;if(source(s,ctx).raw)out.add((kindOf(s)||'a factor without Source')+rawOf(s));
    if(g&&groups&&groups[g]===undefined)out.add('AIUpperGroupPriority: '+g);
  }
  /* what a comparison without a type means is concluded from this one never being written (cmpOf) */
  if(/"CompareType":"Greater"/.test(JSON.stringify(rule||{})))out.add('CompareType: Greater is written out now, so a comparison without a type may mean something else');
  return [...out];
}
/* the same for an ability: its own fields, and those of its scores */
const unknownInAbility=s=>[...newIn(s,ABILITY),...['ComplexSkillAIPreCheck','ComplexSkillAI','AutoLockBySource'].flatMap(k=>s[k]?[...newIn(s[k],SCORE),...(s[k].Groups||[]).flatMap(newInUse)]:[])];

export {unknownIn, unknownInAbility, isRead, SELF, plain, almost, inOrder, say, num, kindOf, at, beyond, spansOf, source, whenOf, rowsOf, rangeOf, totalOf, pct, cap, RANKS};
