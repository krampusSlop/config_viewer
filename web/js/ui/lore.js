/* The Story tab of characters and the Lore tab of Light Cones and relic sets (user, 2026-12-22: "should be a new tab … like
   abilities tab and such"). What they show is collected by the build (core/lore.js). Also the tabs of the Viewer's pages. */
import {hasLore, loreOf} from '../core/lore.js';
import {text, richText, richKeyText, keyText} from '../core/text.js';
import {h} from './dom.js';
import {imgEl} from './images.js';

/* ----- tabs ----- */
/* a Mechanics page and an item's have none: there the chosen tab waits for the next entry */
const NO_TABS=['Mechanics','Items'];
const tabsOf=en=>NO_TABS.includes(en.group)?[]:[['overview','Overview'],['abilities','Abilities'],['text','Skill text'],...(hasLore(en)?[['lore',en.group==='Characters'?'Story':'Lore']]:[])];
/* the tab a page shows when this one is chosen */
const tabOn=(en,tab)=>tabsOf(en).some(([k])=>k===tab)?tab:'overview';
/* the chosen tab once this entry is opened from another: the same where the entry has it (not Recipes, which only Currency Wars has,
   or the story of an entry without one) */
const tabFor=(en,tab)=>NO_TABS.includes(en.group)?tab:tabOn(en,tab);

/* ----- texts to read ----- */
/* as the game sets them: with italics, bold, lines to the right and coloured words, which descriptions go without (ui/text.js
   gameText). The colours are the theme's own, as the game's are for its dark pages: red (what is hidden in Acheron's stories) and
   gold. No numbers are filled in: "Genius Society #83" is just that */
const TAG=/<(\/?)(i|b|u|s|align|color|size)(?:="?([^">]*)"?)?>|\{RUBY_B#([^}]*)\}([\s\S]*?)\{RUBY_E#\}/gi;
const red=c=>{const [r,g]=[1,3].map(i=>parseInt(String(c).slice(i,i+2),16));return r>2*g};
function prose(raw){
  const out=h('div',{class:'desc prose'}),open=[['',out]],top=()=>open[open.length-1][1];
  const str=String(raw).replace(/\{NICKNAME\}/g,'Trailblazer').replace(/\\n/g,'\n').replace(/(<\/align>)\n/gi,'$1');let last=0;
  for(const m of str.matchAll(TAG)){
    top().append(str.slice(last,m.index));last=m.index+m[0].length;
    if(m[4]!==undefined){top().append(h('ruby',null,m[5],h('rt',null,m[4])));continue}
    const tag=m[2].toLowerCase();
    if(!m[1]){
      const e=tag==='align'?h('span',{class:'at-'+m[3]}):tag==='color'?h('span',{class:red(m[3])?'red':'gold'}):tag==='size'?h('span'):h(tag);
      top().append(e);open.push([tag,e]);
    }else{
      /* an end without its start (Portuguese has one) is left out */
      let i=open.length-1;while(i&&open[i][0]!==tag)i--;
      if(i)open.length=i;
    }
  }
  top().append(str.slice(last));
  return out;
}
const missing=()=>h('p',{class:'mute'},'Its text is not in the TextMap.');
const told=v=>{const t=typeof v==='string'?richKeyText(v):richText(v);return t===undefined?missing():prose(t)};

/* ----- the tab ----- */
/* what unlocks a part, in the game's words; #1 is a mission's name */
const unlocked=u=>{const t=u&&text(u.text);return t?h('div',{class:'small mute'},t.replace(/<[^>]*>/g,'').replace('#1',()=>String(text(u.mission)??'#1').replace(/<[^>]*>/g,''))):null};
function loreTab(en){
  const x=loreOf(en),from=(...names)=>h('p',{class:'small mute'},'From '+names.join(', ')+'.');
  if(en.group==='Characters')return h('div',{class:'lore'},
    x.parts.map(p=>h('section',null,h('h3',null,text(p.name)||'Story'),unlocked(p.unlock),told(p.text),
      (p.later||[]).map(l=>h('div',{class:'later'},h('div',{class:'cap'},'Later in its place'),unlocked(l.unlock),told(l.text))))),
    x.parts.some(p=>p.later)?h('p',{class:'small mute'},'“Later in its place”: the data names the part such a text replaces (ReplaceID), and what unlocks it. That the game then shows it instead of the first one is concluded from that name.'):null,
    from('StoryAtlas','StoryAtlasTextmap','AtlasUnlockTextmap','AtlasUnlockData','MainMission',...x.paths?['MultiplePathAvatarConfig','MultiplePathAvatarAtlas (which parts each Path shows)']:[]));
  if(en.group==='Light Cones')return h('div',{class:'lore'},told(x.text),from('ItemConfigEquipment (ItemBGDesc)'));
  return h('div',{class:'lore'},x.pieces.map(p=>h('section',null,h('h3',null,imgEl(p.icon,'','thumb'),keyText(p.name)||p.name,h('span',{class:'mute small'},' '+p.type)),
    h('div',{class:'mute'},told(p.text)),p.title?h('h4',null,keyText(p.title)||''):null,told(p.story))),from('RelicDataInfo'));
}

export {tabsOf, tabOn, tabFor, prose, loreTab};
