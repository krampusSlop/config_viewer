/* Currency Wars' pages that are not lists of entries: Standard Gambit (#/cw/standard-gambit), Overclock Gambit, Ascension
   Levels, Startup Guide and Season Guide (user, 2026-12-22), and Expected Profit (2026-12-12). What they show is made by the
   build (core/cwseason.js, where the tables and what is inferred from them are described) and read as cwpage:<name>. Season: the
   one chosen in the sidebar, or every season, the latest first. */
import {S} from '../core/state.js';
import {rows, keyText} from '../core/text.js';
import {need} from '../core/remote.js';
import {PAGE, sumRewards} from '../core/cwseason.js';
import {WRENCH} from '../core/cwmore.js';
import {ALL_SEASONS, seasonName, cwById, roleById, kindById, cwSeason, latestSeason} from '../core/cw.js';
import {h, fmt} from './dom.js';
import {imgEl} from './images.js';
import {render} from './app.js';
import {tableLink, tableRole} from './cwtables.js';
import {itemLink, rewardItem} from './items.js';
import {shownItem, kindLink} from './cwmore.js';
import {openCw, openAbility, defLink, description, plainText, chip, roleLink, plotChip, plural} from './cw.js';

const pageData=view=>need('cwpage:'+PAGE[view].data);
const num=n=>n.toLocaleString('en-US');
const pageLink=(view,label)=>h('button',{class:'link',onclick:()=>openCw(null,false,view)},label||PAGE[view].title);
const table=(head,body,cls)=>h('table',cls?{class:cls}:null,h('thead',null,h('tr',null,head.map(c=>h('th',null,c)))),h('tbody',null,body));
const lacking=(view,tables)=>h('div',null,h('h2',null,PAGE[view].title),h('p',{class:'mute'},'The data folder lacks its tables ('+tables+').'));
/* the seasons a page shows, the latest first, of those it has something for */
const shownSeasons=has=>{const season=cwSeason(),all=[...new Set(has)].sort((a,b)=>b-a);return season===ALL_SEASONS?all:all.filter(s=>s===season)};
/* 1, 2, 3, 7 -> "1–3, 7" */
function ranges(list){
  const out=[];for(const n of list){const l=out[out.length-1];if(l&&n===l[1]+1)l[1]=n;else out.push([n,n])}
  return out.map(([a,b])=>a===b?String(a):a+'–'+b).join(', ');
}

/* ----- quests: conditions (FinishWay) and rewards (RewardData) ----- */
/* a FinishWay parameter that names an entry, by the FinishType's name: …Trait… Bonds, …Role… characters, … */
const PARAM_KIND=[[/Trait/,'bond'],[/SpotLight/,'plot'],[/Augment/,'strategy'],[/Portal/,'environment'],[/Camp/,'opponent'],[/Affix/,'affix'],[/PetPal/,'companion'],[/Role|Avatar/,'role'],[/Equip|Item|Consumable/,'equip']];
function paramLink(type,v,season){
  const k=(PARAM_KIND.find(([re])=>re.test(type))||[])[1];
  if(k==='plot'){const e=S.ents.find(x=>x.group==='Currency Wars Plot Armor'&&x.id===v);if(e)return plotChip(v)}
  else if(k==='role'){const e=roleById(v);if(e)return roleLink(v)}
  else if(k==='equip'){if(cwById(v))return chip(v)}
  else if(k&&kindById(k,v))return kindLink(k,v);
  return h('span',{class:'mono'},String(v));
}
/* what more of a quest's condition can be followed (user, 2026-12-12: link it, without explaining the numbers): the
   definitions that set or raise what it counts (core/cwseason.js finishSources), and the table it is about */
const QUEST_TABLE={GridFightBuyJadeGoodsCnt:()=>'market',GridFightSettleWithClaraEnhanceNum:()=>'modifications',GridFightTraitSelectEnhanceGainAll:()=>'cards',
  GridFightGainSpecialGoods:f=>f.ParamInt1===1?'poems':'miracles',GridFightGlobalSavedValue:f=>rows('cwTorch').some(r=>Object.hasOwn(r.SavedValueAddList||{},f.ParamStr1))?'torchflame':null};
function questLinks(f,by,season){
  const key=QUEST_TABLE[f.FinishType]&&QUEST_TABLE[f.FinishType](f),role=key&&tableRole(key,season);
  const source=b=>{const e=b.role?roleById(b.role):b.bond?kindById('bond',b.bond):null;return e?h('button',{class:'link mono',title:'Open it on the Abilities tab of '+e.label,onclick:()=>openAbility(e,b.name,b.version)},b.name):defLink(b.name)};
  return [(by||[]).length?h('div',{class:'small'},h('span',{class:'k'},f.FinishType==='BattleChallenge'?'Checked by ':'Raised by '),by.map((b,i)=>[i?', ':'',source(b)])):null,role?h('div',{class:'small'},h('span',{class:'k'},'See '),tableLink(role)):null];
}
function finishText(f,season,by){
  if(!f)return h('span',{class:'missing'},'no FinishWay row');
  const ps=[];
  for(const k of ['ParamInt1','ParamInt2','ParamInt3'])if(f[k]!==undefined&&f[k]!==0)ps.push([k,paramLink(f.FinishType,f[k],season)]);
  /* FinishQuest: a quest that counts others, whose IDs mostly follow each other (the 67 Bond Link Missions) */
  if((f.ParamIntList||[]).length)ps.push(['ParamIntList',f.FinishType==='FinishQuest'?h('span',null,plural(f.ParamIntList.length,'quest','quests')+': ',h('span',{class:'mono'},ranges(f.ParamIntList))):h('span',null,'[',f.ParamIntList.map((v,i)=>[i?', ':'',paramLink(f.FinishType,v,season)]),']')]);
  if((f.ParamItemList||[]).length)ps.push(['ParamItemList',h('span',{class:'mono'},JSON.stringify(f.ParamItemList))]);
  if(f.ParamStr1)ps.push(['ParamStr1',h('span',{class:'mono'},f.ParamStr1)]);
  return h('span',null,h('span',{class:'mono'},f.FinishType),ps.length?h('div',{class:'small'},ps.map(([k,v],i)=>[i?' · ':'',h('span',{class:'k'},k+' '),v])):null,questLinks(f,by,season),
    f.Progress!==undefined?h('div',{class:'small mute'},'Progress '+f.Progress):null);
}
const rewardText=r=>!r?h('span',{class:'mute'},'none'):r.missing?h('span',{class:'missing'},'RewardData has no row '+r.id):
  h('span',null,(r.items||[]).map((x,i)=>[i?h('br'):null,rewardItem(x)]),r.id?h('div',{class:'small mute sid nw'},'RewardData '+r.id):null);
/* one item a line, the row on hover */
const rewardLines=r=>!r?null:r.missing?rewardText(r):h('div',{title:r.id?'RewardData '+r.id:null},(r.items||[]).map(x=>h('div',null,rewardItem(x))));
/* in one line, for long tables; the row on hover */
const rewardLine=r=>!r?h('span',{class:'mute'},'none'):r.missing?rewardText(r):h('span',{title:r.id?'RewardData '+r.id:null},(r.items||[]).map((x,i)=>[i?', ':'',rewardItem(x)]));
/* the title's #1, #2, #3 and #4 are FinishWay ParamInt1, ParamInt2, ParamInt3 and Progress */
const questTitle=q=>q.title?description(q.title,[q.finish&&q.finish.ParamInt1,q.finish&&q.finish.ParamInt2,q.finish&&q.finish.ParamInt3,q.finish&&q.finish.Progress].map(v=>v===undefined?undefined:{Value:v})):h('span',{class:'mute'},'no title');
/* unlock: how to show what unlocks a quest, as one more column */
function questTable(quests,season,unlock,last){
  return table(['Quest','Completion condition (FinishWay)',...(unlock?['Unlocked by']:[]),'Reward','ID'],[...quests.map(q=>h('tr',null,h('td',null,q.missing?h('span',{class:'missing'},'not in QuestData'):questTitle(q)),
    h('td',null,q.missing?null:finishText(q.finish,season,q.by)),unlock?h('td',{class:'small'},q.missing?null:unlock(q)):null,h('td',{class:'small'},q.missing?null:rewardText(q.reward)),h('td',{class:'mono small nw'},String(q.id)))),last]);
}

/* ----- Expected Profit: the season's quests by tab, as the game shows them ----- */
function profitPage(){
  const x=pageData('profit'),season=cwSeason();
  if(!x)return lacking('profit','GridFightSeasonModule, ActivityQuestReward…, QuestData, FinishWay, RewardData, ItemConfig');
  /* with all seasons, each season's quests in turn, the latest first */
  const every=season===ALL_SEASONS,groups=every?x.seasons.slice().sort((a,b)=>b.season-a.season):x.seasons.filter(s=>s.season===season);
  if(!groups.length)return h('div',null,h('h2',null,PAGE.profit.title),h('p',{class:'mute'},'No Expected Profit quests for '+seasonName(season)+'.'));
  const unlock=[...new Set(groups.flatMap(g=>g.tabs.flatMap(t=>t.quests.filter(q=>q.unlock&&q.unlock.type==='FinishQuest').flatMap(q=>q.unlock.params))))];
  const out=h('div',null,h('h2',null,plainText(groups[0].name)||PAGE.profit.title),
    h('p',{class:'mute'},[...new Set(groups.map(g=>g.season))].map(n=>'Season '+n+': '+groups.filter(g=>g.season===n).flatMap(g=>g.tabs).map(t=>(plainText(t.name)||'tab '+t.id)+' ('+t.quests.length+')').join(', ')).join('. ')+'. GridFightSeasonModule → ActivityQuestRewardConfig '+groups.map(g=>g.config).join(', ')+' → ActivityQuestRewardTab '+groups.map(g=>g.group).join(', ')+' → ActivityQuestRewardData (the tabs) → QuestData; each quest’s completion condition is its FinishWay row (FinishType and parameters: what a FinishType counts is game code, only its name and parameters are data), its reward a RewardData row.'),
    unlock.length?h('p',{class:'small mute'},'Every quest here unlocks after quest'+(unlock.length>1?'s ':' ')+unlock.map(id=>{const u=x.unlockers[id];return id+(u&&u.finish?' (FinishWay '+u.finish.FinishType+[1,2,3].filter(n=>u.finish['ParamInt'+n]!==undefined).map(n=>', ParamInt'+n+' '+u.finish['ParamInt'+n]).join('')+(u.finish.Progress!==undefined?', Progress '+u.finish.Progress:'')+')':'')}).join(', ')+' (UnlockType FinishQuest), which has no title.'):null);
  for(const g of groups)for(const t of g.tabs)out.append(h('h3',{class:'plothead'},(every?'Season '+g.season+': ':'')+(plainText(t.name)||'Tab '+t.id),h('span',{class:'mute small'},' '+t.quests.length+' · tab '+t.id)),questTable(t.quests,g.season));
  out.append(h('p',{class:'small mute'},'Titles: #1, #2, #3 and #4 are the FinishWay’s ParamInt1, ParamInt2, ParamInt3 and Progress. A parameter is a link where the FinishType’s name says what it is (…Trait… a Bond, …Role… a character, …SpotLight… a Plot Armor, …), else a number. Stellar Jade is RewardData Hcoin (ItemConfig 1).'));
  return out;
}

/* ----- Ascension Levels: every level's reward, and at the end a season's total (user, 2026-12-22) ----- */
function levelsPage(){
  const x=pageData('levels');if(!x)return lacking('levels','GridFightSeasonModule, OfferingTypeConfig, OfferingLevelConfig, RewardData, ItemConfig');
  const seasons=shownSeasons(x.seasons.map(s=>s.season)),title=h('h2',null,PAGE.levels.title);
  if(!seasons.length)return h('div',null,title,h('p',{class:'mute'},'No Ascension Levels for '+seasonName(cwSeason())+'.'));
  const part=g=>{
    let sum=0;const last='cwtotal-'+g.offering,cost=[...new Set(g.levels.map(l=>l.cost))];
    const lines=g.levels.map(l=>{sum+=l.cost;return h('tr',null,h('td',null,l.reward.special?h('b',null,String(l.level)):String(l.level)),h('td',null,num(l.cost)),h('td',null,num(sum)),h('td',null,l.reward.special?h('b',null,rewardLine(l.reward)):rewardLine(l.reward)))});
    return [h('h3',{class:'plothead'},'Season '+g.season,h('span',{class:'mute small'},' '+g.levels.length+' levels')),
      h('p',{class:'mute'},(cost.length===1?'Each level takes '+num(cost[0]):'The levels take '+num(Math.min(...cost))+' to '+num(Math.max(...cost)))+' ',itemLink(g.item.id,'Ascension Points',g.item.icon),', all '+g.levels.length+' together '+num(sum)+'. ',
        h('button',{class:'link',onclick:()=>{const e=document.getElementById(last);if(e)e.scrollIntoView({block:'center'})}},'To the total of the season'),
        g.season===latestSeason()?'. More levels can come with later versions: Season 1 had 80 at first (3.7), 110 from 4.0, 140 from 4.2 and 170 from 4.4 on.':'.'),
      table(['Level','Points for it','Points in total','Reward'],[...lines,h('tr',{class:'cwpart',id:last},h('td',null,h('b',null,'Total of Season '+g.season)),h('td',null),h('td',null,h('b',null,num(sum))),h('td',null,sumRewards(g.levels.map(l=>l.reward)).items.map(y=>h('div',null,rewardItem(y)))))])];
  };
  return h('div',null,title,h('p',{class:'mute'},'Ascension Points come from runs (',pageLink('standard'),' and ',pageLink('overclock'),': how many is on their pages), from reaching a rank for the first time, and from quests (',pageLink('startup'),', ',pageLink('guide'),'). Each season has levels of its own. In bold: the rewards the game marks as special (RewardData IsSpecial).'),
    seasons.map(s=>x.seasons.filter(g=>g.season===s).map(part)),
    h('p',{class:'small mute'},'GridFightSeasonModule OfferingID '+x.seasons.map(s=>s.offering).join(', ')+' → OfferingTypeConfig → OfferingLevelConfig → RewardData.'));
}

/* ----- Startup Guide and Season Guide: chapters of quests, each with a reward for all of them ----- */
function guidePage(view){
  const x=pageData(view);if(!x)return lacking(view,'GridFightGuideQuest, GridFightSeasonGuideQuest, QuestData, FinishWay, RewardData, ItemConfig');
  const own=view==='startup';if(!(own?x.startup:x.season).length)return lacking(view,(own?'GridFightGuideQuest':'GridFightSeasonGuideQuest')+', QuestData, FinishWay, RewardData, ItemConfig');
  const seasons=own?[undefined]:shownSeasons(x.season.map(c=>c.season)),title=h('h2',null,PAGE[view].title);
  if(!seasons.length)return h('div',null,title,h('p',{class:'mute'},'No Season Guide for '+seasonName(cwSeason())+'. The data has one for '+[...new Set(x.season.map(c=>c.season))].map(seasonName).join(', ')+'.'));
  const aims=new Map(x.startup.map(c=>[c.aim&&c.aim.id,c])),part=chapters=>{
    /* unlocked by a chapter as a whole, by another quest of the guide, or by one the game does not show, told by its condition */
    const chapterOf=id=>aims.get(id),raw=f=>f?h('span',{class:'mono'},f.FinishType+' '+['ParamInt1','ParamInt2','ParamInt3'].map(k=>f[k]).filter(v=>v!==undefined).join(', ')):null;
    const unlock=q=>!q.unlock?h('span',{class:'mute'},'–'):q.unlock.type!=='FinishQuest'?h('span',{class:'mono'},q.unlock.type):
      q.unlock.params.map((id,i)=>{const c=chapterOf(id),u=x.unlockers[id];return h('div',null,i?'and ':'',c?'chapter '+c.id+' of the Startup Guide':['quest '+id,u&&u.finish?[': ',raw(u.finish)]:null])});
    const all=chapters.flatMap(c=>[...c.quests,...(c.aim?[c.aim]:[])]);
    return [chapters.map(c=>[h('h3',{class:'plothead'},chapters.length>1?'Chapter '+c.id:'Quests',h('span',{class:'mute small'},' '+plural(c.quests.length,'quest','quests'))),questTable(c.quests.concat(c.aim?[c.aim]:[]),c.season??latestSeason(),unlock)]),
      h('h3',{class:'plothead'},'Total of the '+PAGE[view].title,h('span',{class:'mute small'},' '+plural(all.length,'quest','quests')+(chapters.length>1?', '+chapters.length+' chapters':''))),
      h('div',null,sumRewards(all.map(q=>q.reward)).items.map(y=>h('div',null,rewardItem(y))))];
  };
  return h('div',null,title,
    h('p',{class:'mute'},own?'The quests that explain the mode, in chapters. They belong to no season, and were the same in every version from 3.7 to 4.8. ':'The season’s own quests: Season 2’s are about what it brought. In game: “Unlocks after completing Chapter 2 of "Startup Guide"”. ','The last quest of a chapter is the chapter’s own: it is done with all the others, and gives the chapter’s reward.'),
    seasons.map(s=>[seasons.length>1?h('h3',null,'Season '+s):null,part(own?x.startup:x.season.filter(c=>c.season===s))]),
    h('p',{class:'small mute'},(own?'GridFightGuideQuest':'GridFightSeasonGuideQuest')+' (QuestList; ChapterAimQuest is the chapter’s own quest) → QuestData → FinishWay, RewardData. What a FinishType counts is game code; only its name and parameters are data.'));
}

/* ----- Standard Gambit and Overclock Gambit ----- */
const ORE={White:'White Crystal Ore',Blue:'Blue Crystal Ore',Glod:'Gold Crystal Ore',Colorful:'Prismatic Crystal Ore'};
const QUALITY={Gold:'Golden',Prismatic:'Prismatic',Silver:'Silver'};
/* a number of BonusNumberList: 1.1 is read as one and a 10% chance of another, 0.12 as a 12% chance of one */
const chance=n=>{const whole=Math.floor(n),p=Math.round((n-whole)*100);return h('span',{class:'mute'},!p?whole===1?'':' ×'+whole:whole?' ×'+whole+', '+p+'% for one more':' '+p+'%')};
const none=()=>h('span',{class:'mute'},'–');
const oreName=(x,id)=>{const o=x.ores[id]||{};return h('span',{class:'nw'},imgEl(x.oreIcons[o.type],'','thumb'),ORE[o.type]||o.type||'ore',h('span',{class:'mute mono small'},' '+id))};
const times=(items,n)=>items.map(y=>({...y,n:(y.n||1)*(n||1)===1?undefined:(y.n||1)*(n||1)}));
const listNo=id=>h('span',{class:'missing',title:'Only its number is in the game data, not what is in it'},'reward list '+id);
const things=(items,season)=>items.map((y,i)=>[i?', ':'',shownItem(y,season)]);
/* Plot Armor: in no table of nodes; the game's rules (TextMap 8860294821098531498) say "Before the boss battles in Planes 1 and 2, the
   Trailblazer can select one employee on the field to become this battle's 'protagonist,' granting them the powerful Plot Armor
   effect". For seasons that have Plot Armor */
const PLOT_PLANES=[1,2],plotSeason=season=>S.ents.some(e=>e.cw&&e.cw.plot&&e.cw.seasons.includes(season)),givesPlot=(n,season)=>n.type==='Boss'&&PLOT_PLANES.includes(n.c)&&plotSeason(season);
/* what a node gives besides Gold and EXP of its own */
function nodeReward(x,n,season){
  const out=[];
  if(givesPlot(n,season))out.push(h('div',null,'a ',h('button',{class:'link',onclick:()=>openCw(null,false,'plot')},'Plot Armor'),' for one character',h('span',{class:'mute'},', before the fight')));
  if(n.strategy)out.push(h('div',null,'one of three ',h('button',{class:'link',onclick:()=>openCw(null,false,'strategy')},'Investment Strategies'),h('span',{class:'mute'},', before the fight')));
  for(const d of n.drops||[])out.push(h('div',null,d.ore!==undefined?[oreName(x,d.ore),chance(d.n),x.ores[d.ore].items?h('span',{class:'mute'},': ',things(x.ores[d.ore].items,season)):null]:d.items?things(times(d.items,d.n),season):[listNo(d.list),chance(d.n)]));
  const e=n.encounter;
  if(e)out.push(h('div',null,'by the difficulty chosen',(e.lists||[]).some(Boolean)?[': reward lists ',h('span',{class:'missing',title:'Only their numbers are in the game data, not what is in them'},ranges(e.lists.filter(Boolean)))]:null,e.need?h('span',{class:'mute'},', none below '+e.need+'% progress'):null));
  if(n.type==='Supply')out.push(h('div',null,'one of several Supply Packs ',h('span',{class:'mute'},'(characters and equipment; which is not in the data)')));
  return out.length?out:none();
}
/* squad HP: ThresholdPassBasicPlayerHPPenalty, ProgressPenaltyCoefficient, and below ThresholdPosition ThresholdFailPlayerHPPenalty more */
const lossText=n=>n.turns===undefined?none():!n.pass&&!n.part&&!n.fail?h('span',{class:'mute'},'none'):h('span',null,n.pass+(n.part?' + up to '+n.part:''),n.fail?h('div',{class:'small'},'below '+n.least+'%: '+n.fail+' more'):null);
/* percent: a rank's Ascension Points, which can differ between its levels */
const byPercent=(n,ps)=>{const l=[...new Set(ps.map(p=>Math.round(n*p/100)))].sort((a,b)=>a-b);return l.length>1?num(l[0])+' to '+num(l[l.length-1]):num(l[0]??n)};
function nodesTable(x,mode,route,rule,season,rank){
  const types=new Map(x.types.map(t=>[t.type,t])),points=x.points[rule]||{},exp=x.exp[mode]||{},ps=rank?rank.levels.map(l=>l.points||100):[100],ws=rank?rank.levels.map(l=>l.weekly||100):[100];
  return table(['Node','Type','Gold','EXP','Rewards','Countdown','Squad HP lost without a win','Points','Ascension Points'],route.nodes.map((n,i)=>{
    const t=types.get(n.type),p=points[n.c+'-'+n.s],fight=n.type!=='Supply',gain=(exp[n.type==='Boss'?'boss':'node']||[])[n.c-1];
    return h('tr',{class:i&&route.nodes[i-1].c!==n.c?'cwpart':null},h('td',{class:'nw'},h('b',null,n.c+'-'+n.s)),h('td',{class:'nw'},imgEl(t&&t.icon,'','thumb'),t&&plainText(t.name)||n.type),
      h('td',null,n.gold?String(n.gold):none()),h('td',null,fight&&gain!==undefined?String(gain):none()),h('td',{class:'small'},nodeReward(x,n,season)),
      h('td',null,n.turns===undefined?none():n.turns>=99?'unlimited':fmt(n.turns)),h('td',null,lossText(n)),h('td',null,p&&p[0]?byPercent(p[0],ws):none()),h('td',null,p&&p[1]?byPercent(p[1],ps):none()))}));
}
/* what is in effect at a rank: what is new at it and at those below (UniqueEnvironmentDescList); of the texts on the wrench a run
   starts with, only the latest */
function inEffect(ranks,rank){
  const list=ranks.filter(r=>r.season===rank.season&&r.level<=rank.level).flatMap(r=>r.news.map(k=>[k,r.level===rank.level])),wrenches=list.filter(([k])=>WRENCH[k]);
  return list.filter(([k])=>!WRENCH[k]||k===wrenches[wrenches.length-1][0]).map(([k,fresh])=>{const t=(keyText(k)||k).replace(/<[^>]*>/g,'');return h('li',null,fresh?h('b',null,t):t)});
}
const rankName=r=>[plainText(r.name)||'Rank '+r.level,r.abbr?h('span',{class:'mute'},' '+(plainText(r.abbr)||'')):null];
const plus=l=>l.map(n=>'+'+n).join(', ');
function ranksTable(x,mode,season){
  const standard=mode==='standard',one=v=>Math.min(...v)===Math.max(...v)?v[0]+'%':Math.min(...v)+'% to '+Math.max(...v)+'%';
  return table(['Rank','Levels','Enemy difficulty','Affixes','Ascension Points','Difficulty per strategy','Encounter difficulties',...(standard?['For reaching it']:[])],x.ranks.filter(r=>r.season===season).map(r=>{
    const at=promotion=>ranges(r.levels.filter(l=>!!l.promotion===promotion).map(l=>l.difficulty).filter(n=>n!==undefined)),match=at(true);
    return h('tr',null,h('td',{class:'nw'},imgEl(r.icon,'','thumb'),rankName(r)),h('td',null,String(r.levels.length)),h('td',null,at(false),match?h('div',{class:'small mute'},'Ascension Match: '+match):null),
      h('td',null,r.affixes?String(r.affixes):none()),h('td',{class:'nw'},one(r.levels.map(l=>l.points))),
      h('td',{class:'small'},Object.keys(r.strategies).length?Object.entries(r.strategies).map(([q,n])=>h('div',{class:'nw'},(QUALITY[q]||q)+' +'+n)):none()),h('td',{class:'small nw'},r.encounter.length?plus(r.encounter):none()),
      standard?h('td',{class:'small'},rewardLines(r.reward),rewardLines(r.special)):null)}));
}
const effectsTable=(x,season)=>table(['Rank','In effect (bold: new at this rank)'],x.ranks.filter(r=>r.season===season).map(r=>h('tr',null,h('td',{class:'nw'},imgEl(r.icon,'','thumb'),rankName(r)),h('td',{class:'small'},h('ul',{class:'effects'},inEffect(x.ranks,r))))));
const scoreTable=l=>table(['Points','Reward'],[...l.map(s=>h('tr',null,h('td',null,num(s.score)),h('td',null,rewardLine(s.reward)))),h('tr',{class:'cwpart'},h('td',null,h('b',null,'Total')),h('td',null,sumRewards(l.map(s=>s.reward)).items.map(y=>h('div',null,rewardItem(y)))))]);
/* Gold by wins in a row: [wins, Gold], the last also for more */
function streakText(l){
  const out=[];for(const [wins,gold] of l){const g=out[out.length-1];if(g&&g[2]===gold)g[1]=wins;else out.push([wins,wins,gold])}
  return out.map(([a,b,g],i)=>g+' at '+(i===out.length-1?a+' or more':a===b?a:a+' to '+b)).join(', ');
}
function gambitPage(mode){
  const x=pageData(mode),standard=mode==='standard',title=h('h2',null,PAGE[mode].title);
  if(!x)return lacking(mode,'GridFightStageRoute, GridFightNodeTemplate, GridFightDivisionStage, …');
  const seasons=shownSeasons(x.ranks.map(r=>r.season)),season=seasons[0]??latestSeason(),ranks=x.ranks.filter(r=>r.season===season);
  const rank=ranks.find(r=>r.level===S.cwRank)||ranks[ranks.length-1],id=rank&&rank.route[mode],routeOf=n=>x.routes.find(r=>r.ids.includes(n)),route=routeOf(id);
  const out=h('div',null,title,h('p',{class:'mute'},standard?'The long mode: '+(route?route.nodes.length+' nodes on '+new Set(route.nodes.map(n=>n.c)).size+' planes. ':'')+'A win raises the rank; a loss does not lower it. ':'The short mode: '+(route?route.nodes.length+' nodes on '+new Set(route.nodes.map(n=>n.c)).size+' planes, ':'')+'with more Gold and EXP per node and no Interest. It can be played at any rank reached in a Standard Gambit, and does not change the rank. ',
    (l=>l.length>1&&new Set(l.map(s=>x.ranks.filter(r=>r.season===s).map(r=>r.route[mode]).join())).size===1?'The nodes are the same in every season; the ranks’ levels differ.':'')([...new Set(x.ranks.map(r=>r.season))])));
  if(!x.ranks.length)out.append(h('p',{class:'mute'},'The data folder lacks the tables of the ranks (GridFightDivisionLevelShow, GridFightDivisionInfo), which say what nodes a run has.'));
  /* the nodes of the chosen rank */
  if(route){
    const same=ranks.filter(r=>route.ids.includes(r.route[mode])),ores=[...new Set(route.nodes.flatMap(n=>(n.drops||[]).map(d=>d.ore)).filter(o=>o!==undefined))].sort((a,b)=>a-b),interest=x.interest[mode];
    out.append(h('h3',{class:'plothead'},'Nodes'),h('div',{class:'chips',role:'group','aria-label':'Rank'},h('span',{class:'mute small'},'At rank '),ranks.map(r=>h('button',{class:r===rank?'on':'','aria-pressed':String(r===rank),onclick:()=>{S.cwRank=r.level;render()}},rankName(r)))),
      h('p',{class:'small mute'},(same.length>1?'The nodes are the same at '+same.map(r=>plainText(r.name)||r.level).join(', ')+'. ':'')+'Points and Ascension Points: what a run gives that ends at the node, the latter with the rank’s percentage. Gold: plus '+(interest?'Interest (1 for every '+x.interest.per+' you have, up to '+interest+') and ':'')+'the Gold for wins in a row ('+streakText(x.streak)+').'+(standard?'':' No Interest.'),' The enemies are those of the plane’s opponent: ',h('button',{class:'link',onclick:()=>openCw(null,false,'opponent')},'Opponents'),'.'),
      nodesTable(x,mode,route,rank.rule[mode],season,rank));
    out.append(h('p',{class:'small mute'},'Countdown: TotalTurn. Squad HP: a fixed part, one by how much of the fight is left (as the name ProgressPenaltyCoefficient says), and at Encounter and Boss Nodes more below the minimum progress.'+(x.hp?' A run starts with '+x.hp+' squad HP, unless the rank says otherwise.':'')+' “10% for one more” reads the count 1.1 as one, and one more at 10%. A “reward list” is only a number in the game data.'+(route.nodes.some(n=>givesPlot(n,season))?' Plot Armor is in no table of nodes: the game’s rules say that one character gets it before the boss battles of planes 1 and 2.':'')));
    /* the two gambits' Ascension Points of a whole run, before the rank's percentage */
    const whole=m=>Math.max(0,...Object.values(x.points[rank.rule[m]]||{}).map(p=>p[1]));
    if(!standard&&x.overclockExp&&x.overclockExp!==100&&whole('overclock'))out.append(h('p',{class:'small mute'},'Ascension Points are those of GridFightSeasonExpScore, which has '+num(whole('overclock'))+' for a whole run here and '+num(whole('standard'))+' for a Standard Gambit, before the rank’s percentage. The game says it gives “slightly fewer” than a Standard Gambit. Its constants also have GridFight_OCSeasonExpRatio '+x.overclockExp+': whether that takes them down to '+x.overclockExp+'% once more is not known.'));
    /* a route next to this one that no rank has */
    for(const m of x.more.filter(n=>Math.floor(n/100)*100===id)){
      const other=routeOf(m).nodes,diff=other.map((n,i)=>[n,route.nodes[i]]).filter(([a,b])=>JSON.stringify(a)!==JSON.stringify(b));
      out.append(h('p',{class:'small mute'},'The table also has route '+m+', which no rank has: '+(diff.length?diff.map(([a,b])=>a.c+'-'+a.s+' has the number '+a.param+(b?' instead of '+b.param:'')).join(', ')+'; everything else is the same':'the same nodes')+'. Likely the higher levels of this rank.'));
    }
    if(ores.length)out.append(h('h4',null,'The ores'),table(['Ore','What is in it','Rated at','Nodes'],ores.map(o=>{const y=x.ores[o];return h('tr',null,h('td',null,oreName(x,o)),h('td',{class:'small'},y.items?things(y.items,season):listNo(y.list)),h('td',null,y.worth?String(y.worth):none()),h('td',null,route.nodes.filter(n=>(n.drops||[]).some(d=>d.ore===o)).map(n=>n.c+'-'+n.s).join(', ')))})),
      h('p',{class:'small mute'},'Rated at: the value the bonus table gives the ore (GridFightBasicBonusPoolV2 Value). ',x.rated.samples.length?['In the same table: ',x.rated.samples.map((s,i)=>[i?', ':'',things(s.items,season),' '+s.worth]),'. ']:'',x.rated.ores?'A rough clue at most to what is in an ore: the '+x.rated.ores[2]+' rated ones whose content is known are at '+fmt(Math.round(x.rated.ores[0]*10)/10)+' to '+fmt(Math.round(x.rated.ores[1]*10)/10)+' times what their content is rated.':''));
    out.append(h('h4',null,'The types of nodes'),table(['Type','In the game’s words'],[...x.types,...x.plugIns].map(t=>h('tr',null,h('td',{class:'nw'},imgEl(t.icon,'','thumb'),plainText(t.name)||t.type),h('td',{class:'small'},t.desc?description(t.desc,[]):null,
      t.type==='Bonfire'&&x.heal.length?h('div',{class:'mute'},'The tea restores '+[...new Set(x.heal)].join(' / ')+' squad HP (GridFightBonfireHeal). It takes the place of a plane’s last Reward Node, by effects of ',h('button',{class:'link',onclick:()=>openCw(null,false,'companion')},'Voyage Companions'),'.'):null)))));
  }else if(rank)out.append(h('p',{class:'mute'},'The data has no nodes for this rank (route '+id+' is not in GridFightStageRoute).'));
  for(const s of seasons)out.append(h('h3',{class:'plothead'},'Ranks'+(seasons.length>1?' of Season '+s:'')),h('p',{class:'small mute'},'Affixes: how many random ones the enemies have. '+(l=>l?'Encounter difficulties: what each of the '+l.encounter.length+' choices of an Encounter Node adds to the enemy difficulty. ':'')(x.ranks.find(r=>r.encounter.length))+'Difficulty per strategy: what each Investment Strategy of that quality adds to it.'+(x.ranks.some(r=>r.season===s&&r.levels.some(l=>l.promotion))?' An Ascension Match has to be won for the next rank.':'')),ranksTable(x,mode,s),
    standard?h('p',null,h('b',null,'All rewards for ranks: '),sumRewards(x.ranks.filter(r=>r.season===s).flatMap(r=>[r.reward,r.special])).items.map((y,i)=>[i?', ':'',rewardItem(y)])):'',h('h4',null,'What is in effect at each rank'),effectsTable(x,s));
  if(standard&&x.ratings.length)out.append(h('h3',{class:'plothead'},'Rating'),h('p',{class:'small mute'},'After a win, by the squad HP left: how many levels the rank goes up.'),
    table(['Rating','Squad HP left','Levels up'],x.ratings.map(r=>h('tr',null,h('td',null,h('b',null,plainText(r.name)||'')),h('td',null,r.to===undefined?String(r.from):r.to>9999?r.from+' or more':r.from+' to '+r.to),h('td',null,String(r.up))))));
  if(x.cycle.scores.length)out.append(h('h3',{class:'plothead'},'Point rewards'),h('p',{class:'small mute'},'Points count for a period'+(x.cycle.days?' of '+x.cycle.days+' days':'')+', which starts on a Monday at 04:00 server time. Currency Wars, Divergent Universe and Simulated Universe share these points and rewards since version 4.2 (CycleScoreReward).'),scoreTable(x.cycle.scores));
  if(x.before.scores.length)out.append(h('details',{class:'small'},h('summary',null,'Before version 4.2: the points of Currency Wars alone'),h('p',{class:'mute'},'GridFightScoreReward'+(x.before.days?', for '+x.before.days+' days each':'')+(x.before.until?', until '+x.before.until.slice(0,10):'')+'.'),scoreTable(x.before.scores)));
  if(x.extra)out.append(h('p',{class:'small'},'The first win of a week, in either gambit, gives extra Ascension Points, up to '+num(x.extra)+' (GridFight_ExtraSeasonExp_Limit).'));
  /* the beginner stages and the first run of all, which have nodes of their own */
  if(standard){
    const first=x.firstRun&&routeOf(x.firstRun),one=(name,r,rule,reward,note)=>r?h('details',null,h('summary',null,name+' ('+r.nodes.length+' nodes)'),h('p',{class:'small mute'},note,reward?[' Reward: ',rewardLine(reward),'.']:null),nodesTable(x,mode,r,rule,1)):null;
    out.append(h('div',null,h('h3',{class:'plothead'},'The first runs'),x.beginner.map(b=>one(plainText(b.name)||'Stage '+b.id,routeOf(b.route),b.route,b.reward,'A stage for beginners.')),first?one('The first run after them',first,x.firstRun,null,'It has nodes of its own (GridFight_FirstPlay_StageRouteID '+x.firstRun+').'):null));
  }
  if(route)out.append(h('p',{class:'small mute'},'GridFightStageRoute → GridFightNodeTemplate, with the number of its rule → GridFightPenaltyRule, GridFightCombinationBonus. That a rank’s route is its score rule × 1000 + 100 for each rank above the first (here '+id+') is inferred: no table says so, but the routes change where the ranks’ texts do. So are the rules of the Encounter Nodes’ difficulties.'));
  return out;
}

const PAGE_OF={standard:()=>gambitPage('standard'),overclock:()=>gambitPage('overclock'),levels:levelsPage,startup:()=>guidePage('startup'),guide:()=>guidePage('guide'),profit:profitPage};
const seasonPage=view=>PAGE_OF[view]();

export {seasonPage, questTitle};
