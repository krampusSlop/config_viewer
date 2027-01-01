/* The pages of the Viewer's Mechanics group (core/mechanics.js): they have no tabs */
import {S} from '../core/state.js';
import {mapAll} from '../core/remote.js';
import {val} from '../core/decode.js';
import {rows} from '../core/text.js';
import {gameName, asVariant} from '../core/entities.js';
import {ownCorrosion} from '../core/scans.js';
import {modeOf} from '../core/endgame.js';
import {corrosionOf, corrosionLevels, corrosionDamage, elationDebt, fullDebt} from '../core/corrosion.js';
import {h, fmt} from './dom.js';
import {percent} from './format.js';
import {textBody, openEntity} from './text.js';
import {byKey} from './monster.js';
import {ENDGAME, abilityLink, mazesOf, tierceOf, nameOf} from './stages.js';
import {openStagePath} from './router.js';
import {sumRewards} from '../core/cwseason.js';
import {rewardItem} from './items.js';
import {autoplayMechanics} from './autoorder.js';
import {battleRulesPage} from './battlerules.js';
import {codeNamesPage} from './codenames.js';
import {constantsPage} from './constants.js';
import {battleScorePage} from './battlescore.js';

/* a link to one of these pages; only its text when the page is not there */
function mechanicLink(id,label){
  const e=S.ents.find(x=>x.group==='Mechanics'&&x.id===id);
  return e?h('button',{class:'link',title:'The page on '+e.label,onclick:()=>openEntity(e)},label||e.label):label||null;
}
const scroll=(...kids)=>h('div',{class:'scroll'},h('table',null,kids));
const source=(...names)=>h('p',{class:'small mute'},'From '+names.join(', ')+'.');

/* ----- Voracity Corrosion ----- */
/* where each endgame stage is: StageID -> for each rotation that has it, the address of the stage page and a name for it */
function stagePlaces(){
  const out=new Map(),add=(ids,path,sec,group,label)=>{for(const id of ids||[]){if(!out.has(id))out.set(id,[]);out.get(id).push({path,sec,group,label})}};
  for(const g of rows('chGroup')){
    const mode=modeOf(g),sec=ENDGAME.indexOf(mode);if(!mode)continue;
    const name=mode.name+': '+(gameName(g.GroupName)||'')+' ('+g.GroupID+') · ',at=m=>mode.key+'/'+g.GroupID+'/'+m.ID,mazes=mazesOf(g,mode);
    for(const {maze,label} of mazes)for(const n of [1,2])add(maze['EventIDList'+n],at(maze),sec,g.GroupID,name+label+' · node '+n);
    const t=tierceOf(g),pre=t&&mazes.find(x=>x.maze.ID===t.pre);if(pre)add(t.events,at(pre.maze),sec,g.GroupID,name+pre.label+' · node 3');
  }
  const sec=ENDGAME.findIndex(x=>x.key==='aa'),level=byKey('peakLevel','ID');
  for(const g of rows('peakGroup')){
    const name=ENDGAME[sec].name+': '+(gameName(g.Title)||'')+' ('+g.ID+') · ',path='aa/'+g.ID,title=r=>gameName(r&&r.Title);
    (g.PreLevelIDList||[]).forEach((id,i)=>{const r=level.get(id);if(r)add(r.EventIDList,path,sec,g.ID,name+(title(r)||'Knight '+(i+1)))});
    const king=level.get(g.BossLevelID),boss=byKey('peakBoss','ID').get(g.BossLevelID);
    if(king)add(king.EventIDList,path,sec,g.ID,name+(title(king)||'King'));
    if(boss)add(boss.HardEventIDList,path+'/plight',sec,g.ID,name+(gameName(boss.HardTitle)||'King, Plight'));
  }
  return out;
}
/* the enemies with a version of their own, whatever stage they are in (Divine Skull of Indulgence): once per name and values */
function ownVersions(){
  const seen=new Set();
  const withOne=e=>ownCorrosion(e).length?e:e.variants.map(r=>asVariant(e,r)).find(v=>ownCorrosion(v).length);
  return mapAll(S.ents.filter(e=>e.group==='Monsters').map(withOne).filter(Boolean),e=>{const c=corrosionOf(e,e.row,null);return c&&{...c,name:e.label}})
    .filter(c=>{const k=c&&c.name+JSON.stringify(c.params);if(!c||seen.has(k))return false;seen.add(k);return true});
}
function corrosionPage(){
  const levels=corrosionLevels(),all=[...levels,...ownVersions()],pct=x=>percent(x),times=x=>'× '+fmt(x);
  /* an enemy's own version has only the ratio of its number of phases in use */
  const unused=(c,i)=>c.own&&(i===1)===(c.phase>1);
  const row=(label,note,cell)=>h('tr',null,h('td',null,label,note?h('div',{class:'small mute'},note):null),all.map(c=>h('td',{class:'formula nw'},cell(c))));
  const param=(i,show)=>c=>[show(c.params[i]),unused(c,i)&&(i===1||i===4)?h('div',{class:'small mute'},'not used'):null];
  const needed=(c,i,debt)=>corrosionDamage({...c,ratio:c.params[i]},1,debt),stops=all.filter(c=>needed(c,4).stops);
  const round=x=>pct(Math.round(x*1e4)/1e4),range=(d,kind)=>{const best=d[kind],worst=d[kind+'Worst'];return best===worst?round(best):round(best)+' – '+round(worst)};
  const damage=(i,kind)=>c=>{if(unused(c,i))return '–';const d=needed(c,i);return [range(d,kind),d[kind]===d[kind+'Worst']?null:h('div',{class:'small mute'},'best – worst')]};
  /* the same with the most Elation Debt, and with Eidolon 6 */
  const debt=elationDebt(),nihilux=debt&&S.ents.find(e=>e.key===debt.key),e6=x=>h('div',{class:'small mute'},'E6: ',x),phasesOf=i=>i===4?2:1;
  const inDebt=(i,show)=>c=>unused(c,i)?'–':[show(c,fullDebt(debt,phasesOf(i))),e6(show(c,fullDebt(debt,phasesOf(i),true)))];
  const start=i=>inDebt(i,(c,d)=>pct(d.start)),debtDamage=(i,kind)=>inDebt(i,(c,d)=>range(needed(c,i,d),kind));
  const out=h('div',null,
    h('p',{class:'desc'},'When its HP would run out in its last phase, the enemy does not die: it gets a new max HP, the Corrosion HP, and is healed to full. From then on each hit takes extra HP and leaves the same amount as Dirty HP, which cannot be healed. A killing blow defeats the enemy only once enough of its HP is Dirty HP; before that it is healed to its current max restorable HP.'),
    levels.length&&levels[levels.length-1].desc?[h('div',{class:'cap'},'In-game text'),textBody(levels[levels.length-1].desc)]:null,
    h('h3',null,'Values by Corruption Level'),
    scroll(h('tr',null,h('th',null,''),all.map(c=>h('th',null,c.own?[c.name,h('div',{class:'small mute'},'phase '+c.phase)]:[h('span',{class:'corrosion'},c.sign),' Level '+c.roman]))),
      row('Dirty HP needed to defeat it','part of the Corrosion HP · MDF_Param1',param(0,pct)),
      row('Corrosion HP, one phase','part of its max HP · MDF_Param2',param(1,pct)),
      row('Corrosion HP, several phases','part of its last phase’s max HP · MDF_Param5',param(4,pct)),
      row('Extra HP lost to other damage','times the damage · MDF_Param3',param(2,times)),
      row('Extra HP lost to Elation DMG','times the damage · MDF_Param4',param(3,times)),
      row('Damage needed, one phase: all Elation DMG','after the heal, part of its max HP',damage(1,'elation')),
      row('Damage needed, one phase: no Elation DMG','after the heal, part of its max HP',damage(1,'regular')),
      row('Damage needed, several phases: all Elation DMG','after the heal, part of its last phase’s max HP',damage(4,'elation')),
      row('Damage needed, several phases: no Elation DMG','after the heal, part of its last phase’s max HP',damage(4,'regular')),
      debt?[h('tr',null,h('th',{colspan:String(all.length+1)},'With the most Elation Debt',nihilux?[' (',h('button',{class:'link',onclick:()=>openEntity(nihilux)},nihilux.label),')']:null)),
        row('Dirty HP at the start, one phase','part of the Corrosion HP',start(1)),
        row('Dirty HP at the start, several phases','part of the Corrosion HP',start(4)),
        row('Damage needed, one phase: all Elation DMG','after the heal, part of its max HP',debtDamage(1,'elation')),
        row('Damage needed, one phase: no Elation DMG','after the heal, part of its max HP',debtDamage(1,'regular')),
        row('Damage needed, several phases: all Elation DMG','after the heal, part of its last phase’s max HP',debtDamage(4,'elation')),
        row('Damage needed, several phases: no Elation DMG','after the heal, part of its last phase’s max HP',debtDamage(4,'regular'))]:null,
      h('tr',null,h('td',null,'Modifier'),all.map(c=>h('td',{class:'small'},abilityLink(c.modifier))))),
    stops.length?h('p',null,h('b',null,stops.map(c=>c.name||'Level '+c.roman).join(', ')+': '),'once enough of its HP is Dirty HP to defeat it, hits no longer take extra HP or add Dirty HP, and the rest of its HP only takes the damage itself. The hit that gets there still counts in full. At best that hit is also the killing blow; at worst many small hits get there, and the rest of the HP has to be dealt as damage.'):null,
    debt?h('p',null,h('b',null,'Elation Debt: '),pct(debt.ratio)+' of the HP that the player’s hits take is added as Dirty HP. This goes on during the corrosion, and all of it counts towards the Dirty HP needed to defeat the enemy. The extra HP that the corrosion takes adds none, and neither does damage from other sources, like the shots of Divine Skull’s “Your Turn!”. Up to '+pct(debt.keep)+' of the max HP stays through a phase change. Gaining the Corrosion HP is not a phase change: all of the Elation Debt stays and grows with the new max HP, so the enemy starts with that much less HP. The numbers are for hits by the player that take all HP of the phase before. With E6 each phase starts with at least '+pct(debt.e6)+'.'):null,
    h('p',{class:'small mute'},'Damage needed: overkill and Dirty HP from '+(debt?'sources not named':'other sources')+' are not counted.'+(all.length>levels.length?' An enemy with a version of its own has the percentages of the phase named above its values, and the values come from its skill.':'')),
    source('StageMonsterInvasionParam',...(all.length>levels.length?['MonsterSkillConfig']:[])));
  /* Aha's support: the event's table says from which progress on each buff holds */
  const support=rows('invasionSupport').map(r=>({r,buff:byKey('stageBuff','ID').get(r.BuffID)})).filter(x=>x.buff).sort((a,b)=>(a.r.BuffLevel||0)-(b.r.BuffLevel||0));
  if(support.length){
    const COLUMNS=[['ATK'],['DEF'],['Max HP'],['SPD'],['CRIT DMG',true]],value=(x,p)=>x?(p?'+'+percent(x):'+'+fmt(x)):'–';
    out.append(h('h3',null,'Aha’s support'),h('p',{class:'desc'},'In stages with Voracity Corrosion, all characters on the player’s side also have one of these. Which one depends on the progress of the event that gives them, which all players of a server fill together.'),
      scroll(h('tr',null,['Buff','Event progress',...COLUMNS.map(c=>c[0]),'Ability'].map(x=>h('th',null,x))),
        support.map(({r,buff})=>h('tr',null,h('td',null,h('b',null,gameName(buff.BuffName)||'Buff '+buff.ID),h('span',{class:'mute small'},' '+buff.ID)),h('td',null,r.ProgressPercent?'from '+percent(r.ProgressPercent):'from the start'),
          COLUMNS.map(([,p],i)=>h('td',{class:'formula nw'},value(Number(val((buff.ParamList||[])[i]))||0,p))),h('td',{class:'small'},abilityLink(buff.InBattleBindingKey))))),
      source('ActivityVoracityInvasionBuf','MazeBuff'));
  }
  /* where it is: the endgame stages as links, newest first, and the others by their number */
  const places=stagePlaces(),sign=new Map(levels.map(l=>[l.level,l])),ids=r=>[...new Set((r.MonsterInvasionList||[]).map(x=>Object.values(x).find(v=>typeof v==='number')))];
  const stages=rows('invasion').flatMap(r=>(places.get(r.StageID)||[null]).map(place=>({r,place}))),known=stages.filter(x=>x.place).sort((a,b)=>a.place.sec-b.place.sec||b.place.group-a.place.group||a.r.StageID-b.r.StageID),others=new Map();
  for(const {r,place} of stages)if(!place){const k=r.InvasionID+'|'+ids(r).join();if(!others.has(k))others.set(k,[]);others.get(k).push(r)}
  const levelCell=id=>{const l=sign.get(id);return h('td',{class:'nw'},l?[h('span',{class:'corrosion'},l.sign),' '+l.roman]:String(id))},names=r=>[...new Set(ids(r).map(nameOf))].join(', ');
  if(stages.length)out.append(h('h3',null,'Stages'),scroll(h('tr',null,['Stage','Level','Enemies that have it'].map(x=>h('th',null,x))),
      known.map(({r,place})=>h('tr',null,h('td',null,h('button',{class:'link',title:'Stage '+r.StageID,onclick:()=>openStagePath(place.path)},place.label)),levelCell(r.InvasionID),h('td',null,names(r)))),
      [...others.values()].map(l=>h('tr',null,h('td',null,'Other stages: ',h('span',{class:'mono small'},l.map(r=>r.StageID).join(', '))),levelCell(l[0].InvasionID),h('td',null,names(l[0]))))),
    source('StageInvasionConfig'));
  return out;
}

/* ----- level multipliers ----- */
function levelTable(kind,field,about,table){
  const all=[...rows(kind)].sort((a,b)=>a.Level-b.Level),parts=[];
  for(let i=0;i<all.length;i+=20)parts.push(all.slice(i,i+20));
  /* a few left over (Level 120) go below the last twenty */
  if(parts.length>1&&parts[parts.length-1].length<5)parts[parts.length-2].push(...parts.pop());
  return h('div',null,h('p',{class:'desc'},about),
    h('div',{class:'leveltables'},parts.map(p=>h('table',null,h('tr',null,h('th',null,'Level'),h('th',null,'Multiplier')),p.map(r=>h('tr',null,h('td',null,r.Level),h('td',{class:'formula'},fmt(Number(val(r[field]))))))))),
    source(table));
}
/* ----- Trailblaze Levels -----
   PlayerLevelConfig: Level, PlayerExp, StaminaLimit, LevelRewardID (the build adds what it gives as Reward, core/items.js).
   PlayerExp is the EXP collected since Level 1, not from one level to the next: from Level 69 to 70 it takes 79,710 (user, in game,
   2026-12-22), the difference of the two rows. Convert, on the last row: Credits for each EXP past that level (core/items.js). Seen in
   game at Level 70 (user, 2026-12-22): the Daily Training reward for 200 points, 380 EXP and no Credits in the data (DailyActiveConfig,
   RewardData 103162), gave 3,800 Credits */
function trailblazeLevels(){
  const all=[...rows('playerLevel')].sort((a,b)=>a.Level-b.Level),n=x=>x===undefined?'–':x.toLocaleString('en-US'),cell=(x,cls)=>h('td',{class:'formula'+(cls||'')},n(x));
  const step=i=>i&&all[i].PlayerExp!==undefined?all[i].PlayerExp-(all[i-1].PlayerExp||0):undefined;
  const gives=r=>h('td',null,r&&r.items&&r.items.length?r.items.map((x,i)=>[i?' · ':'',rewardItem(x)]):r&&r.missing?h('span',{class:'mute'},'not in RewardData'):'–');
  const last=all[all.length-1];
  return h('div',null,h('p',{class:'desc'},'What each Trailblaze Level needs and gives: the Trailblaze EXP from the level before it and since Level 1, how much Trailblaze Power comes back by itself at most, and the reward for reaching it.'),
    scroll(h('tr',null,['Level','EXP for this level','EXP in total','Trailblaze Power','Reward'].map(x=>h('th',{class:'nw'},x))),
      all.map((r,i)=>h('tr',null,h('td',null,r.Level),cell(step(i)),cell(r.PlayerExp),cell(r.StaminaLimit),gives(r.Reward))),
      h('tr',{class:'cwpart'},h('td',null,h('b',null,'All')),h('td',null,'–'),cell(last.PlayerExp),h('td',null,'–'),gives(sumRewards(all.map(r=>r.Reward))))),
    h('p',null,'EXP past Level '+last.Level+' becomes Credits'+(last.Convert?': '+n(last.Convert)+' for each EXP.':'.')),
    h('p',{class:'small mute'},'The data has one number per level (PlayerExp): the EXP since Level 1, confirmed in game with Level 69 to 70.'+(last.Convert?' The rate is PlayerExp_Scoin_ConvertRate'+(last.Convert===10?', confirmed in game as well: at Level 70 the Daily Training reward for 200 points, 380 EXP in the data, gives 3,800 Credits.':'.'):'')),
    source('PlayerLevelConfig','RewardData',...last.Convert?['ConstValueCommon']:[]));
}
const PAGE={
  'battle-rules':battleRulesPage,'voracity-corrosion':corrosionPage,'trailblaze-level':trailblazeLevels,autoplay:autoplayMechanics,'names-for-the-code':codeNamesPage,scoring:battleScorePage,constants:constantsPage,
  'break-level-multiplier':()=>levelTable('breakDamage','BreakBaseDamage','The multiplier for each level of the attacker, which is used in Break and Super Break damage calculation.','AvatarBreakDamage'),
  'elation-level-multiplier':()=>levelTable('elationDamage','ElationBasicLevelDamage','The multiplier for each level of the attacker, which is used in Elation damage calculation.','ElationBasicLevelDamage')};
const mechanicsPage=en=>h('div',{class:'mechanics'},PAGE[en.id]());
export {mechanicLink, stagePlaces, mechanicsPage};
