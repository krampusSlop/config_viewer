/* The Story tab of characters and the Lore tab of Light Cones and relic sets (user, 2026-12-22: "should be a new tab … like
   abilities tab and such"). What they show is collected by the build (core/lore.js). Also the tabs of the Viewer's pages. */
import {hasLore, loreOf} from '../core/lore.js';
import {hasAi} from '../core/ai.js';
import {hasAuto} from '../core/autoplay.js';
import {AI_TABS} from './aitabs.js';
import {AUTO_TABS} from './autoplay.js';
import {text, richText, richKeyText, keyText} from '../core/text.js';
import {h} from './dom.js';
import {imgEl} from './images.js';
import {prose} from './prose.js';

/* ----- tabs ----- */
/* a Mechanics page and an item's have none: there the chosen tab waits for the next entry */
const NO_TABS=['Mechanics','Items'];
const tabsOf=en=>NO_TABS.includes(en.group)?[]:[['overview','Overview'],['abilities','Abilities'],['text','Skill text'],...(hasAi(en)?AI_TABS:hasAuto(en)?AUTO_TABS:[]),...(hasLore(en)?[['lore',en.group==='Characters'?'Story':'Lore']]:[])];
/* the tab a page shows when this one is chosen */
const tabOn=(en,tab)=>tabsOf(en).some(([k])=>k===tab)?tab:'overview';
/* the chosen tab once this entry is opened from another: the same where the entry has it (not Recipes, which only Currency Wars has,
   or the story of an entry without one) */
const tabFor=(en,tab)=>NO_TABS.includes(en.group)?tab:tabOn(en,tab);

/* ----- the texts (ui/prose.js) ----- */
const missing=()=>h('p',{class:'mute'},'Its text is not in the TextMap.');
const told=v=>{const t=typeof v==='string'?richKeyText(v):richText(v);return t===undefined?missing():prose(t)};

/* ----- the tab ----- */
/* what unlocks a part, in the game's words; #1 is a mission's name */
const unlockWords=u=>{const t=u&&text(u.text);return t?t.replace(/<[^>]*>/g,'').replace('#1',()=>String(text(u.mission)??(u.no?'mission '+u.no:'…')).replace(/<[^>]*>/g,''))+(t.includes('#1')&&!u.mission&&!u.no?' (which one is not in the data folder)':''):undefined};
const unlocked=u=>{const t=unlockWords(u);return t?h('div',{class:'small mute'},t):null};
function loreTab(en){
  const x=loreOf(en),from=(...names)=>h('p',{class:'small mute'},'From '+names.join(', ')+'.');
  if(en.group==='Characters')return h('div',{class:'lore'},
    x.mixed?h('p',{class:'note'},'This character has several Paths. MultiplePathAvatarAtlas, which says what parts each of them shows, is not in the data folder: these are the parts of all of them.'):null,
    x.parts.map(p=>h('section',null,h('h3',null,text(p.name)||'Story'),unlocked(p.unlock),told(p.text),
      (p.later||[]).map(l=>h('div',{class:'later'},h('div',{class:'cap'},'Later in its place'),unlocked(l.unlock),told(l.text))))),
    x.parts.some(p=>p.later)?h('p',{class:'small mute'},'“Later in its place”: the data names the part such a text replaces (ReplaceID), and what unlocks it. That the game then shows it instead of the first one is concluded from that name.'):null,
    from('StoryAtlas','StoryAtlasTextmap','AtlasUnlockTextmap','AtlasUnlockData','MainMission',...x.paths?['MultiplePathAvatarConfig','MultiplePathAvatarAtlas (which parts each Path shows)']:[]));
  if(en.group==='Light Cones')return h('div',{class:'lore'},told(x.text),from('ItemConfigEquipment (ItemBGDesc)'));
  return h('div',{class:'lore'},x.pieces.map(p=>h('section',null,h('h3',null,imgEl(p.icon,'','thumb'),keyText(p.name)||p.name,h('span',{class:'mute small'},' '+p.type)),
    h('div',{class:'mute'},told(p.text)),p.title?h('h4',null,keyText(p.title)||''):null,told(p.story))),from('RelicDataInfo'));
}

export {tabsOf, tabOn, tabFor, loreTab, unlockWords};
