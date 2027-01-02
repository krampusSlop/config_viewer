import {abilityGroups, overworldView, PARTICIPANT_TERM, participantId, traceBlocks, relicRows, properties, lcRowAtLevel, skillRows, linkedEntities, entityLink, ranksOf, exRanksOf, traceRows, mazeBuffs, mazeBuffParams, mazeBuffOn, levelsOf, seriesRows, rowAtLevel} from '../core/queries.js';
import {$, h, list, cut, round2, withFull} from './dom.js';
import {withIcon, textIcon, iconed} from './images.js';
import {guard, need} from '../core/remote.js';
import {afterRender} from './router.js';
import {xxh64, val, stem} from '../core/decode.js';
import {S} from '../core/state.js';
import {rows, text, keyText, richText, richKeyText, iconOf} from '../core/text.js';
import {words, termsFor, aliasKey, termList} from '../core/terms.js';
import {uniqueBy, pathText, variantKey, gameName} from '../core/entities.js';
import {byKey, monsterText, nextActionLine} from './monster.js';
import {ref, showDef, levelPicker, eidolonPicker, LEVEL_NOTE, warsNote} from './ability.js';
import {render} from './app.js';
import {isCw} from '../core/cw.js';
import {isUni} from '../core/universe.js';
import {openUni} from './universe.js';
import {openCw, openCwView, cwText, conditionBlock, shortCondition} from './cw.js';
import {tabFor} from './lore.js';

/* why a page has no skill text: the entity lists no skills (most GridFight Battle Events), or none of its skill IDs has a row */
function noSkillText(en){
  const [field,row,table]={Characters:['SkillList',en.row,'AvatarConfig'],'Battle Events':['SkillIDList',en.dataRow,'BattleEventData'],Servants:['SkillIDList',en.row,'AvatarServantConfig']}[en.group]||[];
  const ids=en.group==='Light Cones'?[en.skillId]:en.group==='Skill pools'?(en.pool.SkillList||[]).map(x=>x.SkillID):field?row&&row[field]:null;
  if(field&&!row)return 'No skill text: there is no '+table+' row for it.';
  if(!ids)return 'Skill text is attached to characters, Battle Events, servants, Light Cones and skill pools.';
  if(!ids.length)return 'No skill text: it lists no skills ('+(field||'SkillList')+' is empty'+(row&&row.__file?' in '+stem(row.__file):'')+').';
  return 'No skill text: there are no skill rows for skill ID'+(ids.length>1?'s ':' ')+ids.join(', ')+'.';
}
/* a matched phrase shows its term on hover (with the term's name when the wording differs); an unmatched one says so */
/* text without the readings over words */
const plainOf=el=>{const c=el.cloneNode(true);c.querySelectorAll('rt').forEach(x=>x.remove());return c.textContent};
function underlined(u,terms){
  /* with an icon it stands for linked skills (withTerms), not for a term */
  if(u.querySelector('.texticon'))return;
  const phrase=plainOf(u).trim();let found=termsFor(phrase,terms);
  /* no rule places it: the underlined strings each listed term stands for in this language (text/<lang>/aliases,
     loaded the first time one is needed), when exactly one listed term has this one */
  if(!found.length&&terms&&terms.length){const A=need('aliases'),k=aliasKey(phrase),c=terms.filter(t=>A.has(t.id)&&A.get(t.id).has(k));if(c.length===1)found=c}
  if(found.length){u.className='tip';u.title=found.map(t=>(found.length>1||words(t.name).join(' ')!==words(phrase).join(' '))&&!t.plain.toLowerCase().startsWith(t.name.toLowerCase())?t.name+': '+t.plain:t.plain).join('\n\n');return}
  u.title=terms&&terms.length?'Underlined in the game text, but none of the terms this text lists matches it':'Underlined in the game text; this text lists no terms';
}
/* The tags for colours are dropped, but not around an icon: the game draws it in the colour of its text, and the two mark what opens linked skills. So that stretch becomes
   <own=#DE7A66>…</own>, and the icon's tag gets the colour. In most languages it is an underlined phrase; in Portuguese it has the colour alone, and in French Cyrene's
   icon stands in the middle of it */
function iconsInColour(s){
  if(!/<icon\b/i.test(s))return s;
  const parts=s.split(/(<\/?color\b[^>]*>|<icon\b[^>]*>)/i),open=[];
  parts.forEach((p,i)=>{
    if(!(i%2))return;
    if(/^<icon/i.test(p)){const on=open[open.length-1];if(on&&on.colour&&!/\bcolor=/i.test(p)){parts[i]=p.slice(0,-1)+' color='+on.colour+'>';parts[on.i]='<own='+on.colour+'>';on.icon=true}return}
    parts[i]='';
    if(p[1]!=='/')open.push({i,colour:iconOf(p).colour});else if((open.pop()||{}).icon)parts[i]='</own>';
  });
  return parts.join('');
}
/* game text: colour and style tags are dropped (but see above), #n[fmt] is filled from ParamList; underlined phrases get their terms */
function gameText(str,params,terms){
  const clean=iconsInColour(String(str)).replace(/\{NICKNAME\}/g,'Trailblazer').replace(/\\n/g,'\n').replace(/<\/?(color|unbreak|i|b|size|align)(=[^>]*)?>/gi,'');
  const out=h('div',{class:'desc'});let last=0,at=out;
  /* the end of an underlined phrase or of a coloured stretch, and of what is open in it */
  const close=e=>{for(;e&&at!==e.parentNode;at=at.parentNode)if(at.tagName==='U')underlined(at,terms)};
  for(const m of clean.matchAll(/<(\/?)u>|#(\d+)\[(i|f\d)\](%?)|\{RUBY_B#([^}]*)\}([\s\S]*?)\{RUBY_E#\}|<s>([\s\S]*?)<\/s>|<icon\b([^>]*)>|<\/?own(?:=([^>]*))?>/gi)){
    at.append(...withFull(clean.slice(last,m.index)));last=m.index+m[0].length;
    /* a reading over a word (furigana) */
    if(m[5]!==undefined){at.append(h('ruby',null,iconed(m[6]),h('rt',null,m[5])));continue}
    /* a word struck through */
    if(m[7]!==undefined){at.append(h('s',null,iconed(m[7])));continue}
    if(m[8]!==undefined){at.append(textIcon(m[8]));continue}
    if(m[9]!==undefined){const e=h('span',{class:'own',style:'--own:'+m[9]});at.append(e);at=e;continue}
    if(m[0]==='</own>'){close(at.closest('.own'));continue}
    if(m[2]===undefined){
      if(m[1])close(at.closest('u'));else if(!at.closest('u')){const e=h('u');at.append(e);at=e}
      continue;
    }
    const p=params&&params[m[2]-1];
    if(p===undefined){at.append(m[0]);continue}
    const x=Number(val(p))*(m[4]?100:1),digits=m[3]==='i'?0:+m[3].slice(1);
    at.append(h('mark',null,m[3]==='i'?round2(x,m[4]):cut(x.toFixed(digits),x,m[4])));
  }
  at.append(...withFull(clean.slice(last)));return out;
}
/* a text's terms: the row's own list only, as in game (phrases without a listed entry get no explanation there either) */
const termsOf=ids=>(ids||[]).map(id=>{const r=byKey('extraEffect','ExtraEffectID').get(id);if(!r)return {id,name:'Term '+id,body:h('div',{class:'mute'},rows('extraEffect').length?'not in ExtraEffectConfig':'ExtraEffectConfig is not in the data folder, so there is no explanation.'),plain:''};const body=textBody(r.ExtraEffectDesc,r.DescParamList);return {id,name:gameName(r.ExtraEffectName)||'Term '+id,body,plain:plainOf(body)}});
const termIds=(row,f)=>row[termList(f)]||[];
/* a window over the page with one or more parts, each [title, content]. Several are tabs, the first of them open; each keeps its place when scrolled, and the window has the height
   of the highest, so that the tabs stay where they are on a click */
function popup(...parts){
  const several=parts.length>1,bodies=parts.map(p=>h('div',null,p[1])),titles=parts.map(([title],i)=>several?h('button',{role:'tab',onclick:()=>show(i)},title):h('b',null,title)),scrolled=parts.map(()=>0);
  let open=0;
  const d=h('dialog',{class:several?'popup tabbed':'popup','aria-label':parts.map(p=>p[0]).join(' and ')},h('div',{class:'row'},several?h('div',{class:'tabs',role:'tablist'},titles):titles,h('button',{onclick:()=>d.close()},'Close')),bodies);
  const show=n=>{
    scrolled[open]=d.scrollTop;open=n;
    bodies.forEach((b,i)=>{b.hidden=i!==n});titles.forEach((t,i)=>{t.classList.toggle('on',i===n);t.setAttribute('aria-selected',String(i===n))});
    d.scrollTop=scrolled[n];
  };
  d.addEventListener('close',()=>d.remove());
  d.addEventListener('click',e=>{if(e.target===d)d.close()});
  document.body.append(d);d.showModal();
  if(several){const most=Math.max(...parts.map((p,i)=>{show(i);return d.offsetHeight}));show(0);d.style.minHeight='min('+most+'px,85vh)'}
}
/* skills tied to certain characters (Companion Protocols, Cyrene's Odes): same owner, so the same ID apart from the last two digits */
const linkedSkillIds=skillId=>{const n=Math.floor(skillId/100),own=r=>Math.floor(r.SkillID/100)===n;return [...new Set([...rows('skillLink').filter(own),...rows('servantSkillLink').filter(own).sort((a,b)=>a.Order-b.Order)].map(r=>r.SkillID))]};
function linkedSkills(ids){
  return ids.map(id=>{
    const own=[...rows('avatarSkill'),...rows('servantSkill')].filter(r=>r.SkillID===id),n=Math.floor(id/100);
    if(!own.length)return h('article',{class:'skill'},h('h3',null,'Skill '+id),h('div',{class:'mute'},'no skill row'),linkedBlock(id));
    const row=rowAtLevel(own,S.ents.find(e=>(e.group==='Characters'||e.group==='Servants')&&e.id===n)||S.ents[0]);
    return h('article',{class:'skill'},h('h3',null,withIcon(row.SkillIcon,'icon',text(row.SkillName)||'Skill '+id)),h('div',{class:'small mute'},'ID '+id+(row.Level?' · Lv. '+row.Level:'')),linkedBlock(id),textBlock(row,'Description','SkillDesc',row.ParamList||[]));
  });
}
/* clicking the text opens its terms, and where it has an icon the linked skills, with the terms as a second tab: in the game the linked skills are what opens there (user, 2027-01-02);
   selecting text opens nothing */
function withTerms(raw,ids,make,row){
  const linked=row&&row.SkillID&&/<icon\b/i.test(raw||'')?linkedSkillIds(row.SkillID):[];
  if(!linked.length&&!(ids||[]).length)return make();
  const terms=termsOf(ids),box=make(terms);
  const open=guard(()=>popup(...[linked.length?['Linked skills',linkedSkills(linked)]:null,
    terms.length?['Terms',termsOf(ids).map(t=>h('div',{class:'term'},h('b',null,t.name),h('span',{class:'mute small'},' '+t.id),t.body))]:null].filter(Boolean)));
  box.classList.add('terms');box.tabIndex=0;box.setAttribute('role','button');
  box.addEventListener('click',()=>{const sel=getSelection();if(sel&&!sel.isCollapsed&&sel.containsNode(box,true))return;open()});
  box.addEventListener('keydown',e=>{if(e.target===box&&(e.key==='Enter'||e.key===' ')){e.preventDefault();open()}});
  return box;
}
/* The row of a skill can have fewer parameters than its text needs: the text keeps its # there, and this says why. In 4.8 so with Netherwing's enhanced “Breath
   Scorches the Shadow”, the forms of Himeko • Nova's Assist Skill, some skills of Battle Events and, in Currency Wars, two On-Field skills of Feixiao and the
   Off-Field talent of Clara, which has the text of the skill it replaces */
function withLack(box,t,params,row){
  const n=row&&row.SkillID?[...new Set([...String(t).matchAll(/#(\d+)\[/g)].map(m=>+m[1]))].filter(x=>x>(params||[]).length).sort((a,b)=>a-b).map(x=>'#'+x):[];
  return n.length?h('div',null,box,h('p',{class:'small mute add'},'This skill’s row has no value'+(n.length>1?'s':'')+' for '+(n.length>1?n.slice(0,-1).join(', ')+' and '+n[n.length-1]:n[0])+'.')):box;
}
function textBody(hash,params,ids,row){
  /* the skills of Currency Wars' Battle Events have the section's markers (<property …>) */
  const x=richText(hash),t=x!==undefined&&row&&/^GridFight/.test(stem(row.__file||''))?cwText(x,params):x;
  return t!==undefined?withLack(withTerms(t,ids,terms=>gameText(t,params,terms),row),t,params,row):h('div',{class:'mono mute'},'hash '+val(hash)+(S.textmap?' (not in TextMap)':''));
}
function textBlock(row,label,f,params){
  return row[f]?h('div',null,h('div',{class:'cap'},label),textBody(row[f],params,termIds(row,f),row)):null;
}
/* collapsed until opened; the choice is remembered while the page is redrawn. first: what stands above the text */
function shortBlock(row,f,params,key,title,first){
  if(!row[f])return null;
  const d=h('details',{open:!!S.openShort[key]},h('summary',{class:'cap'},title||'Short description'),first,textBody(row[f],params,termIds(row,f),row));
  d.addEventListener('toggle',()=>{S.openShort[key]=d.open});
  return d;
}
/* a Currency Wars entry opens in its own section; an enemy as it was in a past version (core/endgame.js view) is its entry */
function openEntity(e,ctx){if(isCw(e))return e.cwv?openCwView(e):openCw(e);if(isUni(e))return openUni(e);Object.assign(S,{sel:e.group==='Monsters'?S.ents[e.no]:e,tab:tabFor(e,S.tab),def:null,wantDef:null,notFound:null,skillLevel:null,stageCtx:ctx||null,wantStage:null,mode:'viewer'});render();afterRender(()=>{$('main').scrollTop=0})}
/* AvatarSkillLink lists the characters tied to a skill; every version of a listed character is included */
/* the characters a skill is linked to (AvatarSkillLink, AvatarServantSkillLink). An ID that is the BaseAvatarID of several versions (MultiplePathAvatarConfig) stands for the character
   on every Path: 8001 at Companion Protocol: Verdict, 1001 at Decimation. Any other stands for its version alone: 8007 at Ode to Genesis, which is for the Trailblazer (Remembrance)
   only, as its text and Demiurge's ability have it (user, 2027-01-02). Without that table the first version's ID counts as the base */
function linkedBlock(skillId){
  const ids=rows('skillLink').filter(r=>r.SkillID===skillId).flatMap(r=>r.LinkToAvatarIDList||[]).concat(rows('servantSkillLink').filter(r=>r.SkillID===skillId).map(r=>r.LinkToAvatarID));
  if(!ids.length)return null;
  const chars=S.ents.filter(e=>e.group==='Characters').sort((a,b)=>a.id-b.id),bases=new Set(rows('pathAvatar').map(r=>r.BaseAvatarID)),found=new Map();
  const button=(e,label)=>h('button',{class:'link',title:'ID '+e.id,onclick:()=>openEntity(e)},label);
  for(const id of ids){
    const me=chars.find(e=>e.id===id);
    if(!me){found.set(id,'Avatar '+id+' (not in the data)');continue}
    const key=variantKey(me),all=chars.filter(e=>variantKey(e)===key);
    /* one entry per Path, so the two Trailblazers of a Path appear once */
    const versions=(bases.size?bases.has(id):all[0]===me)?uniqueBy(all.reverse(),e=>e.row.AvatarBaseType).reverse():[me];
    if(versions.length===1){found.set(me.label,button(me,me.label));continue}
    found.set(key,[(key==='Avatar_Player'?'Trailblazer':gameName(me.row.AvatarName)||me.name)+' (',versions.map((e,i)=>[i?', ':'',button(e,pathText(e.row.AvatarBaseType))]),')']);
  }
  return h('div',null,h('div',{class:'cap'},'Linked characters'),h('div',null,[...found.values()].map((x,i)=>h('span',null,i?'; ':'',x))));
}
/* ParamList is an array: game text #1 is its first item, formulas count it as [0] */
const paramLine=params=>h('div',{class:'small'},h('span',{class:'k'},'Parameters: '),h('span',{class:'mono'},list(params)));
function keyBlock(label,key,params,ids){
  if(!key)return null;const t=richKeyText(key);
  return h('div',null,h('div',{class:'cap'},label),t!==undefined?withTerms(t,ids,terms=>gameText(t,params,terms)):h('div',{class:'mono mute'},key+' → TextMap key '+xxh64(key)+(S.textmap?' (not in TextMap)':'')));
}
function rankArticle(title,r,extra){
  const name=keyText(r.Name);
  return h('article',{class:'skill'},h('h3',null,withIcon(r.IconPath||Object.values(r.__raw||{}).find(v=>typeof v==='string'&&/SkillIcons.*\.png$/i.test(v)),'icon',title+(name?': '+name:''))),
    h('div',{class:'small mute'},['Rank ID '+r.RankID,...(extra||[])].filter(Boolean).join(' · ')),
    name===undefined?keyBlock('Name',r.Name):null,keyBlock('Description',r.Desc,r.Param,r.ExtraEffectIDList),paramLine(r.Param||[]),
    (r.RankAbility||[]).length?h('div',{class:'small'},h('span',{class:'k'},'Abilities: '),r.RankAbility.map((n,i)=>[i?', ':'',ref(n,null,true)])):null);
}
/* a skill's section on the Abilities tab (its group there, by skill ID or trigger; a Light Cone has one group): an
   ability defined in it, or null */
function abilityOfSkill(en,row){
  /* those of the overworld come last, so a Technique leads to what it does in battle, where it has that */
  const world=overworldView(en),gs=[...abilityGroups(en).groups,...world?abilityGroups(world).groups:[]].filter(g=>g.names.some(n=>S.defs.has(n)));
  const g=en.group==='Light Cones'?gs[0]:gs.find(x=>x.skillId?x.skillId===row.SkillID:x.attack?x.attack===row.AttackType:x.trigger&&x.trigger===row.SkillTriggerKey);
  /* camera abilities are visual only, so another one comes first where there is one */
  const names=g?g.names.filter(n=>S.defs.has(n)):[],name=names.find(n=>!/Camera/i.test(n))||names[0];return name?S.defs.get(name)[0]:null;
}
/* a skill's name, linking to its section on the Abilities tab where it has one */
function skillHeading(en,row,label){
  const d=abilityOfSkill(en,row);
  return d?h('button',{class:'link',title:'Opens '+d.name+' on the Abilities tab',onclick:()=>showDef(d)},label):label;
}
/* one block per skill, at the selected level or the entity's default */
function skillArticles(en,sr){
  return [...new Set(sr.map(r=>r.SkillID))].map(id=>{
    const own=sr.filter(r=>r.SkillID===id),row=en.group==='Light Cones'?lcRowAtLevel(own):rowAtLevel(own,en),params=row.ParamList||[];
    const kind=row.AttackType==='Maze'?'Technique (overworld only)':row.AttackType==='MazeNormal'?'Overworld attack':null;
    /* an Elation Skill: its Participant ID above the description, and its term among the description's tooltips, as in game */
    const pid=participantId(id),withPid=list=>[PARTICIPANT_TERM,...(list||[]).filter(x=>x!==PARTICIPANT_TERM)];
    const trow=pid===undefined?row:Object.assign({},row,{ExtraEffectIDList:withPid(row.ExtraEffectIDList),SimpleExtraEffectIDList:withPid(row.SimpleExtraEffectIDList)});
    const pterm=pid===undefined?null:termsOf([PARTICIPANT_TERM])[0];
    return h('article',{class:'skill','data-skill':id},h('h3',null,withIcon(row.SkillIcon||row.UltraSkillIcon,'icon',skillHeading(en,row,text(row.SkillName)||row.SkillTriggerKey||'Skill '+id))),
      h('div',{class:'small mute'},['ID '+id,row.SkillTriggerKey,kind,text(row.SkillTypeDesc),text(row.SkillTag),row.Level?'Lv. '+row.Level:null].filter(Boolean).join(' · ')),
      pid===undefined?null:h('div',{class:'small sid'},h('span',pterm&&pterm.plain?{class:'k tip',title:pterm.plain}:{class:'k'},pterm&&pterm.name!=='Term '+PARTICIPANT_TERM?pterm.name:'Participant ID'),': ',h('b',null,String(pid))),
      nextActionLine(row),
      text(row.SkillName)===undefined&&row.SkillName?h('div',{class:'mono small mute'},'name hash '+val(row.SkillName)):null,
      conditionBlock(row,'ConditionDesc',params),textBlock(trow,'Description','SkillDesc',params),shortBlock(trow,'SimpleSkillDesc',row.SimpleParamList||params,en.key+':'+id,null,shortCondition(row)),
      seriesBlock(id,en),linkedBlock(id),paramLine(params));
  });
}
/* the owner's Eidolon selector and, on the owner's trace, the related characters */
function seriesBlock(id,en){
  const list=seriesRows(id);if(!list.length)return null;
  const who=x=>S.ents.find(e=>e.group==='Characters'&&e.id===x);
  const out=h('div',null,eidolonPicker(id));
  const related=(list[0].RelateAvatarIDList||[]).filter(x=>x!==en.id),links=new Map();
  for(const x of related){
    const e=who(x),sid=(rows('seriesSkill').find(r=>r.AvatarID===x)||{}).SkillID,own=rows('avatarSkill').filter(r=>r.SkillID===sid);
    /* the two Trailblazers of a Path appear once */
    const label=e?e.label:'Avatar '+x+' (not in the data)';if(links.has(label))continue;
    const row=e&&own.length?rowAtLevel(own,e):null;
    if(!e){links.set(label,label);continue}
    const title=row?(text(row.SkillName)||'Skill '+sid)+'\n'+gameText(text(row.SkillDesc)||'',row.ParamList||[]).textContent:'ID '+x;
    links.set(label,h('button',{class:'link',title,onclick:()=>openTrace(e,sid)},label));
  }
  if(links.size)out.append(h('div',{class:'cap'},'Related characters'),h('div',null,[...links.values()].map((l,i)=>h('span',null,i?'; ':'',l))));
  return out;
}
function openTrace(e,sid){S.tab='text';openEntity(e);afterRender(()=>{const a=document.querySelector('article[data-skill="'+sid+'"]');if(a)a.scrollIntoView({block:'start'})})}
/* a set can be in the tables before what it does is (Loyal Dreamward Empressguard, in 4.8): its effect then has a text key without a text, and nothing else */
const noEffect=x=>S.textmap&&keyText(x.SkillDesc)===undefined&&!x.AbilityName&&!(x.PropertyList||[]).length&&!(x.AbilityParamList||[]).length;
function textTab(en){
  if(en.group==='Monsters')return monsterText(en);
  const sr=skillRows(en);
  const globals=en.group==='Characters'?uniqueBy(rows('globalBuff').filter(r=>r.AvatarID===en.id),r=>r.MazeBuffID):[];
  if(en.group==='Relics'){
    const effects=relicRows(en);
    if(!effects.length)return h('div',{class:'note'},'RelicSetSkillConfig has no rows for this set.');
    return h('div',null,S.textmap?null:h('div',{class:'note'},'TextMapEN.json is not loaded, so text appears as keys.'),effects.map(x=>noEffect(x)?h('article',{class:'skill'},h('h3',null,x.RequireNum+'-piece effect'),h('p',null,'No effect in the data yet: the game’s files have no text, no values and no ability for it.')):h('article',{class:'skill'},h('h3',null,x.RequireNum+'-piece effect'),
      keyBlock('Description',x.SkillDesc,x.AbilityParamList),
      (x.PropertyList||[]).length?h('div',{class:'small'},h('span',{class:'k'},'Stat bonuses: '),h('span',{class:'mono'},'{ '+properties(x).join(', ')+' }')):null,
      paramLine(x.AbilityParamList||[]),
      x.AbilityName?h('div',{class:'small'},h('span',{class:'k'},'Ability: '),ref(x.AbilityName,null,true)):null)));
  }
  /* a character's page also lists the servant's skills */
  const servants=en.group==='Characters'?linkedEntities(en).map(x=>({en:x.en,sr:skillRows(x.en)})).filter(x=>x.sr.length):[];
  if(!sr.length&&!servants.length&&!ranksOf(en).length&&!(en.group==='Characters'&&traceRows(en).length)&&!mazeBuffs(en).length&&!globals.length)return h('div',{class:'note'},noSkillText(en));
  const levels=levelsOf([sr,...servants.map(x=>x.sr)].flat()),out=h('div',null,h('div',{class:'row'},levelPicker(en,levels)),(sr.length||servants.length)&&!['Light Cones','Skill pools'].includes(en.group)?h('div',{class:'small mute'},LEVEL_NOTE):null,warsNote(en));
  if(!S.textmap)out.append(h('div',{class:'note'},'TextMapEN.json is not loaded, so text appears as hashes.'));
  out.append(...skillArticles(en,sr));
  for(const b of mazeBuffs(en)){const {params,skill}=mazeBuffParams(b),on=mazeBuffOn(b);out.append(h('article',{class:'skill'},h('h3',null,withIcon(b.BuffIcon,'icon',text(b.BuffName)||'Technique buff '+b.ID)),
    h('div',{class:'small mute'},['Buff ID '+b.ID,b.ModifierName].filter(Boolean).join(' · '),on?h('span',{class:'add'},' · '+on):null),
    text(b.BuffName)===undefined&&b.BuffName?h('div',{class:'mono small mute'},'name hash '+val(b.BuffName)):null,
    textBlock(b,'Description','BuffDesc',params),paramLine(params),skill?h('div',{class:'small mute add'},'Values from skill '+skill+' (BuffDescParamByAvatarSkillID).'):null))}
  for(const g of globals)out.append(h('article',{class:'skill'},h('h3',null,'Global skill'+(text(g.Name)?': '+text(g.Name):'')),
    h('div',{class:'small mute'},['Skill ID '+g.SkillID,'Buff ID '+g.MazeBuffID,text(g.SkillTag)].filter(Boolean).join(' · ')),
    textBlock(g,'Description','Desc',g.ParamList),shortBlock(g,'SimpleDesc',g.SimpleParamList,en.key+':global:'+g.SkillID),paramLine(g.ParamList||[])));
  if(en.group==='Characters')out.append(...traceBlocks(en));
  const ranks=en.group==='Characters'?ranksOf(en):[];
  if(ranks.length)out.append(h('div',{class:'cap'},'Eidolons (AvatarRankConfig)'),...ranks.map(r=>rankArticle('Eidolon '+r.Rank,r)));
  const ex=en.group==='Characters'?exRanksOf(en):[];
  if(ex.length)out.append(h('div',{class:'cap'},'EX (Affinitive) Eidolon (AvatarExRankConfig)'),...ex.map(r=>{
    const related=[...new Set(sr.filter(x=>(x.RelatedExRankIDList||[]).includes(r.RankID)).map(x=>x.SkillTriggerKey))];
    return rankArticle('EX Eidolon',r,[text(r.Tag),related.length?'Linked from skill '+related.join(', '):null]);
  }));
  for(const x of servants)out.append(h('div',{class:'linked'},'Servant skills: ',entityLink(x.en)),...skillArticles(x.en,x.sr));
  return out;
}

export {skillHeading, gameText, termsOf, termIds, popup, linkedSkillIds, linkedSkills, withTerms, withLack, textBody, textBlock, shortBlock, openEntity, linkedBlock, paramLine, keyBlock, rankArticle, skillArticles, seriesBlock, openTrace, textTab};
