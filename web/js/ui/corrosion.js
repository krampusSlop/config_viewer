/* Voracity Corrosion on stage and enemy pages (user, 2026-12-14); model: core/corrosion.js. Everything here has class add: the
   single-file viewer has none of it */
import {S} from '../core/state.js';
import {evaluate} from '../core/decode.js';
import {paramMap} from '../core/queries.js';
import {PARAM_MEANING, corrosionOf, corrosionDamage} from '../core/corrosion.js';
import {h, $, fmt, stat3} from './dom.js';
import {textBody} from './text.js';
import {monsterStat} from './monster.js';
import {monsterEntry} from './stages.js';
import {monsterLink} from './format.js';
import {mechanicLink} from './mechanics.js';
import {render} from './app.js';
import {afterRender} from './router.js';

const titleOf=c=>c.own?'Its own version of Voracity Corrosion':'Voracity Corrosion, Corruption Level '+c.roman;
/* which of several have it: [1, 0, 0] is the 1st of every 3 */
const nth=n=>n+(n%100>10&&n%100<14?'th':['th','st','nd','rd'][n%10]||'th');
const turnsText=c=>c.turns.length?'Only some of them have it: the '+c.turns.flatMap((x,i)=>x?[nth(i+1)]:[]).join(' and ')+' of every '+c.turns.length+', in the order they appear ['+c.turns.join(', ')+'].':'';
/* the red ① to ④ before a name; Divine Skull's name is underlined instead (nameClass) */
const corrosionSign=c=>c&&!c.own?h('span',{class:'corrosion add',title:[titleOf(c),turnsText(c)].filter(Boolean).join('. '),'aria-label':titleOf(c)},c.sign+' '):null;
const nameClass=c=>c&&c.own?'ownCorrosion':'';
const inStage=(id,ctx)=>{const m=monsterEntry(id);return m?corrosionOf(m.en,m.row,ctx):null};
/* the same for an enemy named on a page that was opened from a stage */
const stageSign=id=>S.stageCtx?corrosionSign(inStage(id,S.stageCtx)):null;
/* the modifier with this enemy's values: on its Abilities tab, in the stage */
function openCorrosion(en,id,ctx,c){
  if(id!==undefined)S.variant[en.key]=id;if(ctx&&S.stageCtx!==ctx)S.levels[en.key]=ctx.level;
  Object.assign(S,{mode:'viewer',sel:en.variants?S.ents.find(e=>e.key===en.key)||en:en,tab:'abilities',def:(S.defs.get(c.modifier)||[])[0]||null,wantDef:null,skillLevel:null,stageCtx:ctx||null,wantStage:null,notFound:null});
  render();afterRender(()=>{const v=document.querySelector('.corrosionvalues')||$('defview');if(v)v.scrollIntoView({block:'start'})});
}
const link=(c,en,id,ctx,title,...kids)=>h('button',{class:'link corrosion',title:title+'\nOpens the modifier '+c.modifier+' with these values',onclick:()=>openCorrosion(en,id,ctx,c)},kids);
const more=n=>n?', healed '+(n>1?n+' more times':'once more')+' on the way':'';
/* a version that stops at the threshold needs more damage the smaller the hits are */
const bestWorst=(best,worst,num)=>best===worst?num(best):num(best)+' at best, '+num(worst)+' at worst';
const rangeTitle=(c,d,num)=>d.elation===d.regularWorst?'Damage to deal after the heal to '+num(d.max)+' HP ('+fmt(c.ratio*100)+'% of the phase’s max HP), of any kind'
  :'Damage to deal after the heal to '+num(d.max)+' HP ('+fmt(c.ratio*100)+'% of the phase’s max HP).\nAll of it Elation DMG: '+bestWorst(d.elation,d.elationWorst,num)+more(d.elationRefills)+'\nNone of it Elation DMG: '+bestWorst(d.regular,d.regularWorst,num)+more(d.regularRefills)+
    (d.stops?'\nAt worst: many small hits, as it stops taking extra HP once enough of its HP is Dirty HP':'');
const NOT_COUNTED='\nWithout overkill and Dirty HP from other sources';
/* whole numbers: they are a guide, and the exact ones are on the enemy's page */
const whole=x=>Math.round(x).toLocaleString('en-US'),rangeText=(d,num)=>d.elation===d.regularWorst?[num(d.elation)]:[num(d.elation),' – ',num(d.regularWorst)];
/* under an enemy's HP in a stage */
function corrosionLine(c,en,id,ctx,phases){
  const p=phases[Math.min(c.phase,phases.length)-1],hp=p&&p.hp;if(hp===undefined)return null;
  const d=corrosionDamage(c,hp);
  return h('div',{class:'add'},h('span',{class:'k'},'Corrosion damage'+(phases.length>1?' (phase '+c.phase+')':'')+': '),link(c,en,id,ctx,rangeTitle(c,d,whole)+NOT_COUNTED,rangeText(d,x=>stat3(x,true))));
}
/* on an enemy's Overview, for the level the slider shows */
function corrosionBlock(en,r,t,levelRow,ctx){
  const c=corrosionOf(en,r,ctx),stat=c&&monsterStat(r,t,levelRow,'HPBase','HPModifyRatio','HPRatio',undefined,undefined,ctx);if(!stat)return null;
  const cfg=en.config&&S.configs.get(en.config),phase=(cfg&&cfg.d.PhaseList||[])[c.phase-1],ratio=phase&&phase.PhaseMaxHPRatio!==undefined?evaluate(phase.PhaseMaxHPRatio,paramMap(en,null)):1;
  if(ratio===undefined)return null;
  const d=corrosionDamage(c,stat.value*ratio),to=(title,...kids)=>link(c,en,r.MonsterID,ctx,title,kids),num=x=>stat3(x);
  const card=(label,value,...notes)=>h('div',{class:'stat'},label,h('b',null,value),notes.filter(Boolean).map(n=>h('div',{class:'small mute'},n)));
  return h('div',{class:'add corrosionbox'},h('div',{class:'cap'},mechanicLink('voracity-corrosion','Voracity Corrosion'),c.phase>1?' · phase '+c.phase:''),h('div',{class:'stats'},
      card('Corruption level',to(titleOf(c),c.own?'its own version':c.sign+' Level '+c.roman)),
      card('Corrosion HP',to('The new max HP after the first killing blow',num(d.max)),fmt(c.ratio*100)+'% of '+(c.phase>1?'phase '+c.phase+'’s max HP':'its max HP')),
      card('Damage to Corrosion needed',to(rangeTitle(c,d,whole)+NOT_COUNTED,rangeText(d,num)),d.elation===d.regularWorst?'of any kind':d.stops?'all Elation DMG at best – no Elation DMG at worst':'all Elation DMG – no Elation DMG')),
    c.turns.length?h('div',{class:'small mute'},turnsText(c)):null,
    c.body?h('div',{class:'small mute'},'In phase '+c.phase+' it is on ',monsterLink(c.body),', the body that fights then.'):null);
}
/* above the modifier's definition: the values it runs with here */
function corrosionValues(c){
  const own=c.params.map((x,i)=>[i,x]);
  return h('div',{class:'ref add corrosionvalues'},h('b',null,titleOf(c)),h('span',{class:'mute small'},' · '+c.source+' · ',mechanicLink('voracity-corrosion','all levels')),c.desc?textBody(c.desc):null,
    h('table',null,own.map(([i,x])=>h('tr',null,h('td',{class:'mono'},'MDF_Param'+(i+1)),h('td',{class:'formula'},i===2||i===3?'× '+fmt(x):fmt(x*100)+'%'),h('td',null,c.own&&i===4?PARAM_MEANING[i].replace('its last phase','phase 2'):PARAM_MEANING[i],(i===1||i===4)&&(c.phase>1)!==(i===4)?h('span',{class:'mute'},' (not this enemy)'):null)))));
}
/* the groups of the Abilities tab: the modifier, its Dirty HP, and the stage ability that adds it */
const corrosionNames=c=>[c.modifier,'MCommon_Gluttony_DirtyHp',...(c.ability?[c.ability]:[])];
export {corrosionSign, stageSign, nameClass, inStage, corrosionLine, corrosionBlock, corrosionValues, corrosionNames, titleOf};
