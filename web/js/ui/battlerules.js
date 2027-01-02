/* The page Mechanics: Battle Rules (user, 2026-12-26: "ooh we could make this another page on mechanics / the damage stuff, turns stuff, immunities, and the 114
   stats", "also for RES there should be a note about the change in 4.0"). What it shows is collected by the build: core/battlerules.js */
import {S} from '../core/state.js';
import {need} from '../core/remote.js';
import {rows} from '../core/text.js';
import {gameName} from '../core/entities.js';
import {h, fmt} from './dom.js';
import {percent, elementName} from './format.js';
import {folded, openDef, attackTypeName} from './ability.js';
import {mechanicLink} from './mechanics.js';
import {turnOrder} from './turnorder.js';

const mono=x=>h('span',{class:'mono'},x),mute=(...x)=>h('span',{class:'mute'},x),lost=(...x)=>h('span',{class:'missing'},x);
const listed=l=>l.map((x,i)=>[i?', ':'',x]),and=l=>l.map((x,i)=>[i?i===l.length-1?' and ':', ':'',x]);
const pct=x=>(x<0?'−':'')+percent(Math.abs(x)),big=n=>n.toLocaleString('en-US'),plural=(n,one,more)=>n+' '+(n===1?one:more||one+'s');
/* a setting that this version of the file does not have, or has in another form */
const LOST=()=>lost('not known: this version of the file has it not, or in a form that the site can’t read');
const noTables=(l,then)=>l.length?h('p',{class:'note small'},and(l),l.length===1?' is':' are',' not in the data folder',then,'.'):null;

/* ----- settings with a value ----- */
/* a row: what it is, with the names of its fields, and its value with notes below */
const row=(label,fields,value,...notes)=>h('tr',null,h('td',null,label,h('div',{class:'small mono mute'},listed(fields))),h('td',null,h('div',{class:'formula'},value),notes.filter(Boolean).map(n=>h('div',{class:'small mute'},n))));
const table=(...r)=>h('div',{class:'scroll'},h('table',{class:'ruletable'},r));
/* "Trotters have a diff DEF than most enemies / and lv120 doesn't follow the regular level formula" (user, 2026-12-26): both are worked out from the tables */
function defRow(x){
  const d=x.def,out=(...a)=>row('DEF of enemies',['DefenceBase','DefenceRatio','DefenceModifyRatio'],...a);
  if(!d)return out(LOST());
  if(d.none)return out('not as in the DEF formula','No level table in HardLevelGroup goes by it.');
  if(d.from===undefined)return out(lost('not known: ',and(d.lost),d.lost.length===1?' is':' are',' not in the data folder'));
  const names=l=>[...new Set(l.map(n=>gameName(n)||'?'))].sort((a,b)=>a.localeCompare(b)),n=d.others.reduce((s,o)=>s+names(o.names).length,0);
  const title=[n?plural(n,'name'):'',d.single.length?plural(d.single.length,'single variant'):'',d.own.length?'stages with a level table of their own':''].filter(Boolean);
  return out([fmt(x.numbers.DefenceAdd),' + ',fmt(x.numbers.DefenceMultipe),' × level'],'Most enemies, Level '+d.from+' to '+d.to+'.',
    d.odd.length?listed(d.odd.map(o=>'Level '+o.level+': '+big(o.def)+(o.as?', the same as at Level '+o.as:'')+'.')):null,
    title.length||d.lost.length?folded('br-def','Other DEF: '+(title.join(', ')||'single variants not known'),()=>h('ul',{class:'ailist small'},
      d.others.map(o=>h('li',null,h('b',null,'× '+fmt(o.times)+': '),names(o.names).join(', '))),
      d.single.map(s=>h('li',null,h('b',null,'× '+fmt(s.times)+': '),gameName(s.name)||'Monster',' ',mute(String(s.id)))),
      d.lost.length?h('li',null,lost(and(d.lost),' is not in the data folder: single variants with another DEF are missing here')):null,
      d.own.length?h('li',null,h('b',null,'By a level table of their own: '),'stages of ',d.types.length?['the kind',d.types.length>1?'s':'',' ',and(d.types.map(mono))]:'kinds that are not known',' (HardLevelGroup ',listed(d.own.map(String)),')'):null)):null);
}
/* what a Weakness Break of this Type puts on the enemy, by the game's name of the effect */
const BREAK={Imaginary:'Imprisonment',Quantum:'Entanglement'};
function damageTable(x){
  const n=x.numbers,num=(k,show=pct)=>n[k]===undefined?LOST():show(n[k]),kinds=l=>l?listed(l.map(t=>attackTypeName(t)||mono(t))):LOST();
  const lo=n.DamageRandomMin,hi=n.DamageRandomMax,none=lo===1&&hi===1;
  return table(row('Level in the DEF formula',['DefenceAdd','DefenceMultipe'],n.DefenceAdd===undefined||n.DefenceMultipe===undefined?LOST():[fmt(n.DefenceAdd),' + ',fmt(n.DefenceMultipe),' × level']),defRow(x),
    row('Random part of damage',['DamageRandomMin','DamageRandomMax'],lo===undefined||hi===undefined?LOST():none?'none':'× '+fmt(lo)+' to × '+fmt(hi),none?'The game has a random factor, but it goes from 1 to 1.':null),
    row('Total RES, at least',['OverallResistanceMin'],num('OverallResistanceMin')),
    /* read in the older versions of the file: 0.9 up to the last upload of 3.8 (2026-01-28), 2 from the first one of 4.0 on (2026-02-12) */
    row('Total RES, at most',['OverallResistanceMax'],num('OverallResistanceMax'),'Changed in version 4.0: until 3.8 it was 90%.'),
    row('DMG reduction, at most',['AllDamageReduceMax'],num('AllDamageReduceMax')),
    /* user, 2026-12-27: "350% is the max vuln multiplier / so 250% vuln from effects + 100%" */
    row('Vulnerability multiplier, at most',['DamageTakenRatioMax'],num('DamageTakenRatioMax'),n.DamageTakenRatioMax>1?'100% + at most '+pct(n.DamageTakenRatioMax-1)+' from effects.':null),
    row('Can’t be CRIT Hits',['AttackTypeForbidCriticalList'],kinds(x.noCrit)),
    row('Can’t be Lucky Strikes (Currency Wars)',['AttackTypeForbidLuckCriticalList'],kinds(x.noLuck)));
}
function turnTable(x){
  const n=x.numbers,num=(k,show=fmt)=>n[k]===undefined?LOST():show(n[k]);
  const goes=p=>p.unread?LOST():[p.delay===undefined?null:'delay '+pct(p.delay),p.speed===undefined?null:'SPD '+(p.speed<0?'':'+')+pct(p.speed)].filter(Boolean).join(', ');
  /* the user, 2026-12-27: "usually when people are talking about AV, base AV is 10000/SPD / does it appear somewhere". The files count in a tenth of it */
  const speed=n.SpeedToDelayDistance;
  return table(row('Action Value of a turn',['SpeedToDelayDistance'],speed===undefined?LOST():[big(speed*10),' / SPD'],speed===undefined?null:'The setting is '+big(speed)+': the files count '+big(speed)+' / SPD, and the Action Value on screen is ten times that.'),
    row('Skill Points at the start of a fight',['TeamBPFloatStart'],num('TeamBPFloatStart')),row('Skill Points, at most',['TeamBPFloatMax'],num('TeamBPFloatMax'),'Some abilities raise it.'),
    row('Punchline, at most',['ElationPointMax'],num('ElationPointMax',big)),row('Weakness Break delays the action by',['StanceBreakActionDelayChangeRatio'],num('StanceBreakActionDelayChangeRatio',pct)),
    x.preview?x.preview.map(p=>row([elementName(p.element),' Weakness Break',BREAK[p.element]?' ('+BREAK[p.element]+')':'',', in the preview of the turn order'],['SkillDamageTypePreshowConfigs'],goes(p))):row('Weakness Breaks in the preview of the turn order',['SkillDamageTypePreshowConfigs'],LOST()),
    row('Turns in a fight, at most',['MaxTurnCount'],num('MaxTurnCount',big)));
}

/* ----- immunities ----- */
const def=e=>Array.isArray(e)?e[1]:e,name=e=>Array.isArray(e)?e[0]:e;
/* the effects with a mark by their name in the game: [[name, effects], …] and those without one. The files that all use come first */
function byName(x,mark){
  const shared=e=>(S.defs.get(def(e))||[]).some(d=>S.sharedFiles.has(d.file)),by=new Map(),rest=[];
  for(const [n,l] of x.effects[mark]||[]){const t=n&&gameName(n);if(!t)rest.push(...l);else by.set(t,[...(by.get(t)||[]),...l])}
  const order=l=>[...l].sort((a,b)=>shared(b)-shared(a)||name(a).localeCompare(name(b)));
  return {named:[...by].map(([t,l])=>[t,order(l)]).sort((a,b)=>shared(b[1][0])-shared(a[1][0])||a[0].localeCompare(b[0])),rest:order(rest)};
}
/* what the marks are on, in words; one that only effects of a single name have goes by this name; others by their own */
const WORD={STAT_CTRL:'Crowd Control',STAT_DOT:'DoTs',STAT_AttachWeakness:'added Weaknesses',STAT_CTRL_Frozen:'Freeze',STAT_Confine:'Imprisonment'},TYPE={Debuff:'debuffs',Buff:'buffs',Other:'other effects'};
const wordOf=(x,m)=>{if(WORD[m])return WORD[m];const {named}=byName(x,m);return named.length===1?named[0][0]:null},inWords=(x,l)=>and(l.map(m=>wordOf(x,m)||['effects with the mark ',mono(m)]));
/* few names stand open; all effects, with their names in the files, are in a box */
const OPEN=30,FIRST=12;
function effectsCell(x,mark){
  const {named,rest}=byName(x,mark),all=named.reduce((n,[,l])=>n+l.length,rest.length),few=named.length<=OPEN?named:named.slice(0,FIRST);
  if(!all)return mute('none in the files');
  const link=(e,label)=>S.defs.has(def(e))?h('button',{class:'link',title:name(e),onclick:()=>openDef(def(e))},label):h('span',{title:name(e)},label),raw=l=>listed(l.map(e=>link(e,name(e))));
  const cut=few.length<named.length,title=!named.length?plural(all,'effect')+' without a name':(all===1?'':'All ')+plural(all,'effect')+(cut?': '+plural(named.length,'name'):'')+(rest.length?', '+rest.length+' without a name':'');
  return [few.length?h('div',null,listed(few.map(([t,l])=>[link(l[0],t),l.length>1?mute(' ×'+l.length):'']))):null,
    all>few.length?folded('br-'+mark,title,()=>h('ul',{class:'ailist small'},named.map(([t,l])=>h('li',null,h('b',null,t),': ',h('span',{class:'mono'},raw(l)))),rest.length?h('li',null,named.length?h('b',null,'Without a name: '):null,h('span',{class:'mono'},raw(rest))):null)):null];
}
const markTable=(head,list)=>h('table',{class:'aitable ordertable marktable'},h('tr',{class:'aphead'},head.map(t=>h('th',null,t))),list.map(([mark,what,cell])=>h('tr',null,h('td',null,mark),h('td',{'data-head':head[1]},what),h('td',{'data-head':head[2]},cell))));
/* by its name, and for Firewall by the game's text: "Immune to Crowd Control debuffs inflicted by enemy targets" */
const FROM_ENEMIES=/^Endurance\w*Enemy/,KIND=['Mark','What it is on','Effects that have it'];
function immunities(x){
  const out=[],add=(m,what,name)=>out.push([name||mono(m.mark),m.unread?LOST():what(),effectsCell(x,m.mark)]);
  for(const m of x.immune)add(m,()=>['Keeps away ',m.types?[m.types.length===1?'all ':'',and(m.types.map(t=>TYPE[t]||mono(t)))]:inWords(x,m.marks),FROM_ENEMIES.test(m.mark)?' that comes from enemies':'','.']);
  for(const m of x.removes)add(m,()=>['Once, when it is added: removes ',inWords(x,m.marks),m.enemies?' that comes from enemies':'',m.all?', also what can’t be dispelled':'','. ',m.not?['Not while its owner has an effect with the mark ',and(m.not.map(mono)),'.']:''],
    [mono(m.mark),m.mark===String(m.no)?null:h('span',{class:'mute',title:'GameCoreConstValue has the number, JsonEnumDefineConfig the name'},' ('+m.no+')')]);
  for(const m of x.ignores)add(m,()=>['What its owner inflicts ignores the target’s RES to ',inWords(x,m.marks),'.']);
  const own=new Set([...x.immune,...x.removes,...x.ignores].map(m=>m.mark)),stays=new Set(x.removes.flatMap(m=>m.not||[])),first=t=>t[0].toUpperCase()+t.slice(1);
  return h('div',null,h('p',{class:'small'},'The game goes by marks of effects (',mono('BehaviorFlagList'),' in their definitions). These marks keep other effects away or remove them. ×2: two effects have this name.'),out.length?markTable(['Mark','What it does','Effects that have it'],out):h('p',null,LOST()),
    h('p',{class:'small'},'What is kept away or removed goes by marks, too:'),
    markTable(KIND,x.kinds.filter(k=>!own.has(k)).map(k=>[mono(k),stays.has(k)?['Effects that keep ',and(x.removes.filter(m=>(m.not||[]).includes(k)).map(m=>mono(m.mark))),' from removing anything']:wordOf(x,k)?first(wordOf(x,k)):mute('not known'),effectsCell(x,k)])));
}
const KEEP={Deathrattle:'Effects that do something when their owner dies',KeepOnDeathrattle:'Any effect that is to stay on a unit that dies',Break:'Weakness Break'};
const keepTable=x=>x.keeps?markTable(KIND,x.keeps.map(m=>[mono(m),KEEP[m]||mute('not known'),effectsCell(x,m)])):h('p',null,LOST());

/* ----- the stats of memosprites ----- */
const ELEMENTS=/^(Physical|Fire|Ice|Thunder|Wind|Quantum|Imaginary)(?=[A-Z])/;
/* where the game's tables have no name for a stat, or only a sentence ("Incoming Healing increases by …") */
const STAT_NAME={'*AddedRatio':'DMG Boost, each Type','*Resistance':'RES, each Type','*Penetrate':'RES PEN, each Type',Level:'Level',AllDamageTypeAddedRatio:'DMG Boost, all Types',DotDamageAddedRatio:'DoT DMG Boost',AllDamageReduce:'DMG reduction',
  AllDamageTypeResistance:'RES, all Types',AllDamageTypePenetrate:'RES PEN, all Types',StanceBreakAddedRatio:'Weakness Break Efficiency',HealTakenRatio:'Incoming Healing Boost'};
/* the parts of one stat are together (BaseAttack, AttackAddedRatio, AttackDelta, AttackConvert), and so are the seven Types */
function statGroups(x){
  const props=[...rows('avatarProperty'),...rows('cwProperty')],known=new Set([...x.sync,...props.map(r=>r.PropertyType)]),nameOf=f=>{const n=props.filter(r=>r.PropertyType===f).map(r=>gameName(r.PropertyName)).find(Boolean);return n&&!n.includes('#')?n:undefined};
  const root=f=>{const r=f.replace(ELEMENTS,'*').replace(/^Base(?=[A-Z])/,'').replace(/(Base|Convert|Delta)$/,''),s=r.replace(/AddedRatio$/,'');return s&&s!=='*'&&known.has(s)?s:r};
  const by=new Map(),wars=new Map(),add=(m,k,f)=>{if(!m.has(k))m.set(k,[]);m.get(k).push(f)};
  /* those of Currency Wars all start with Extra */
  for(const f of x.sync)if(/^Extra[A-Z]/.test(f))add(wars,nameOf(f)||'',f);else{const r=root(f);add(by,STAT_NAME[r]||nameOf(r)||nameOf(f)||'',f)}
  const own=[...new Set(rows('avatarProperty').filter(r=>!x.sync.includes(r.PropertyType)).map(r=>root(r.PropertyType)).map(r=>STAT_NAME[r]||nameOf(r)||nameOf('Max'+r)).filter(Boolean))];
  return {by:[...by],wars:[...wars],own};
}
/* also not in the list; these two are in no table of stats */
const ALSO=[['Aggro','AggroBase'],['DMG taken','AllDamageTypeTakenRatio']];
function servantStats(x){
  if(!x.sync)return h('p',null,LOST());
  const g=statGroups(x),not=[...g.own,...ALSO.filter(([,f])=>!x.sync.includes(f)).map(([n])=>n)],missing=[['avatarProperty','AvatarPropertyConfig'],['cwProperty','GridFightRolePropertyConfig']].filter(([k])=>!rows(k).length).map(t=>t[1]);
  const part=l=>[...l].sort((a,b)=>(a[0]==='')-(b[0]==='')).map(([n,f])=>h('tr',null,h('td',null,n||mute('without a name')),h('td',{class:'small mono'},listed(f))));
  return h('div',null,h('p',{class:'small'},plural(x.sync.length,'stat'),x.twice.length?[' (',String(x.entries),' entries: ',and(x.twice.map(mono)),x.twice.length===1?' is':' are',' in the list twice)']:'','. ',rows('avatarProperty').length?['Not among them, so a memosprite has its own or none: ',and(not),'.']:null),
    /* "it could also be useful to know when these stats are recorded" (user, 2026-12-27), who then tested it; the notes at the end of the page have the numbers */
    h('ul',{class:'ailist small'},['It takes the values that the memomaster has outside of battle, from level, Light Cone, traces and relics. They don’t change during a fight, so it makes no difference when they are taken.',
      'Boosts that the memomaster gets in battle don’t carry over, whether they are there when the memosprite is summoned or come later. An effect counts for the memosprite only if it has the effect itself.',
      'Max HP and SPD are not in the list. Most memosprites have a share of the memomaster’s Max HP outside of battle, some also of its SPD; the memomaster’s boosts in battle don’t count for that share. A boost in % counts from the memosprite’s own base value, which is the same share of the memomaster’s base value.',
      'Tested with Mem and the Summer Songbirds (4.8).'].map(s=>h('li',null,s))),
    noTables(missing,', so names of stats are missing here'),
    h('div',{class:'scroll'},h('table',{class:'ruletable stattable'},h('tr',null,h('th',null,'Stat'),h('th',null,'Names in the list')),part(g.by),g.wars.length?[h('tr',{class:'cwpart'},h('td',{colspan:'2'},h('b',null,'Only in Currency Wars'))),part(g.wars)]:null)));
}

/* ----- the page ----- */
const NOTES=[
  ['Read from the files','all values and lists here (GameCoreConstValue), which effects have a mark (BehaviorFlagList of each effect) and their names, and the DEF of enemies (MonsterTemplateConfig × HardLevelGroup).'],
  ['By their names','what the settings and marks are for. The file does not explain them.'],
  ['DEF','that the 10 goes with the level is concluded: the DEF of most enemies is made the same way. Not in the files: whether Level 120 counts as 120 in the DEF formula. Elation Level Multiplier has the same value for Level 100 and 120.'],
  ['RES','older versions of the file have 90% up to the last one of 3.8, and 200% from the first one of 4.0 on. What it was raised for is not in the files: the highest RES in an enemy’s own values is 80% (4.8).'],
  ['Vulnerability','the file has only the number (DamageTakenRatioMax). That it is the whole multiplier, with the 100% in it, is known from the game.'],
  ['Weakness Break','the values of Imprisonment and Entanglement are also in the tasks of a Weakness Break (StanceBreak_Imaginary and StanceBreak_Quantum in GlobalTaskListTemplate, 4.8). There the delay is multiplied by 1 + Break Effect.'],
  ['Action Value','the setting is only a number. What it is for is seen in abilities: Firefly’s works out how long her next turn takes as 1,000 / SPD (MAvatar_Sam_00_ActionBarPreShow), and Shadow of “Feixiao”, an enemy, sets a delay in the same way (Monster_W2_Feixiao_00_Skill07_Phase02). Where a text names an Action Value, the ability has a tenth of it: Welt in Currency Wars delays the end of the fight by his value / 10 (4.8). Together that is 10,000 / SPD.'],
  ['Turn order','each rule names the tests it comes from, and what is only read or known from playing. That the game counts in steps of 1 / 2³² is read in its stored numbers; that it rounds a turn to the nearest step is concluded from the tests, as it doesn’t show these decimals.'],
  ['Punchline','called ElationPoint in the files. An ability that waits for a change of it has the text “When obtaining Punchline, …” (Battle Event 30143).'],
  ['Immunities','fit the game’s texts: “Immune to Crowd Control debuffs” (Godmode Player, Darkest Riddle), “inflicted by enemy targets” (Firewall), “Immune to debuffs” (Purgatorial Eradication), “ignore the target’s RES to Freeze/Control/Imprisonment” (StageAbility_633407). What the marks with LogicOnly do otherwise is not known. An enemy can also be immune without a mark, by 100% RES to an effect (Debuff RES on its page).'],
  ['What stays on a unit that dies','by the name of the setting (ModifierBehaviorFlagKeepOnDeathrattle). It fits that 107 of the 113 effects with the mark Deathrattle wait for the death of their owner (OnDeathrattle; 4.8).'],
  ['Memosprites','by the name of the list (ServantSyncPropertyList): memosprites are called Servant in all files. It fits that HP, SPD and Aggro are not in it, as a memosprite has values of its own for them (AvatarServantConfig).'],
  /* the user's tests of 2026-12-27 in Echo of War. With the Trailblazer's boosts Mem would have had 1,871 ATK, and 4,019 (Lynx) or 3,844 (Hyacine) Max HP; the Summer Songbirds 5,622 Max HP, and 334 or 362 SPD */
  ['What a memosprite takes','tested in 4.8 with Mem. Trailblazer (Remembrance) has 1,749 ATK, 1,311 DEF, 46.5% CRIT Rate, 211% CRIT DMG and 3,290 Max HP outside of battle. Mem had the same ATK, DEF and CRIT Rate, 211% CRIT DMG + its own effects, and 3,518 Max HP (86% of 3,290 + 688, rounded up). Boosts that the Trailblazer had before Mem was summoned changed none of it: ATK from “Lushaka, the Sunken Seas”, from being the Bondmate of Dan Heng • Permansor Terrae and from Lynx’s Eidolon 4; Max HP from Lynx’s Skill and from Hyacine’s Technique. That boosts that come later don’t carry over either is seen in the abilities: a boost that is to count for both is given to each of them, as by Sunday’s Skill, and would count twice otherwise.'],
  ['Max HP and SPD of a memosprite','tested in 4.8 with the Summer Songbirds, who have 70% of Robin • Summeretto’s Max HP and 180% of her SPD. Outside of battle she has 6,990 Max HP and 148 SPD, with base values of 2,367 and 95. They had 5,291 Max HP, with and without Hyacine’s Technique on her before they were summoned: 70% of 6,990 + 24% of their own base HP (70% of 2,367) from “World-Remaking Deliverer”. They had 300 SPD: 180% of 148 + 20% of their own base SPD (180% of 95) from her Light Cone “Rise and Sing”, which boosts all allies from the start of the fight. With “Amphoreus, The Eternal Land” (+8%) active before they were summoned it was 314, so that counts only once, as their own effect. Not tested: the memosprites of off-field characters in Currency Wars. There effects may count for Max HP: Castorice’s ability works out Netherwing’s share from her Max HP with effects (BattleEvent_GridFight_S2_Castorice_00_CreateServant).']];
function battleRulesPage(){
  const x=need('rules');if(!x)return h('p',{class:'mute'},'GameCoreConstValue, which has them, is not in the data folder.');
  const levels=[mechanicLink('break-level-multiplier'),mechanicLink('elation-level-multiplier')].filter(Boolean);
  return h('div',{class:'ai'},h('p',{class:'desc'},'Settings that hold in every fight, not only for one character or enemy.'),
    h('section',null,h('h3',null,'Damage'),damageTable(x),levels.length?h('p',{class:'small'},'Damage by level: ',listed(levels),'.'):null),
    h('section',null,h('h3',null,'Turns, Skill Points and Punchline'),turnTable(x)),
    turnOrder(),
    h('section',null,h('h3',null,'Immunities'),noTables(x.lost,', so names of effects are missing here'),noTables(x.noNames,', so some marks are shown by their number'),immunities(x)),
    h('section',null,h('h3',null,'What stays on a unit that dies'),h('p',{class:'small'},'Effects with one of these marks stay on a unit that dies:'),keepTable(x)),
    h('section',null,h('h3',null,'Stats that a memosprite takes from its memomaster'),servantStats(x)),
    h('div',{class:'aifoot'},folded('br-notes','How this is read, and how sure it is',()=>h('ul',{class:'ailist small'},NOTES.map(([a,b])=>h('li',null,h('b',null,a+': '),b)))),
      h('p',{class:'small mute'},'From GameCoreConstValue, JsonEnumDefineConfig, MonsterTemplateConfig, MonsterConfig, HardLevelGroup, StageConfig, AvatarPropertyConfig and GridFightRolePropertyConfig.')));
}
export {battleRulesPage};
