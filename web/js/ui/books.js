/* What the page of a readable has on top of an item's (core/books.js): its world and series, what the series is about, and the text
   itself, set as the game does (ui/prose.js) */
import {richText, noTags} from '../core/text.js';
import {lineName} from '../core/items.js';
import {h} from './dom.js';
import {imgEl} from './images.js';
import {itemLink} from './items.js';
import {prose} from './prose.js';

/* only what a reader would call different: "Letter attached to a package" and "Letter Attached to a Package" are the same */
const bare=t=>noTags(t).replace(/\\n/g,'').replace(/\{NICKNAME\}/g,'Trailblazer').replace(/[^\p{L}\p{N}]/gu,'').toLowerCase(),same=(a,b)=>bare(a)===bare(b);
/* for the list of facts: [label, value], … */
function bookFacts({row,series:s,world:w,parts},label){
  const at=(parts||[]).findIndex(p=>p.id===row.BookID),name=p=>lineName(p.name)||'Item '+p.id;
  return [w&&['World',[imgEl(w.BookSeriesWorldIconPath,'','thumb'),lineName(w.BookSeriesWorldTextmapID)||'World '+w.BookSeriesWorld,s.IsShowInBookshelf?null:h('span',{class:'mute small'},' can be wrong, as the game\'s bookshelf does not list this series')]],
    s&&['Series',[lineName(s.BookSeries)||'Series '+s.BookSeriesID,h('span',{class:'mute small'},parts.length>1?' part '+(at+1)+' of '+parts.length:' this is its only part'),
      parts.length>1||!same(name(parts[0]),label)?h('div',null,parts.map((p,i)=>[i?h('span',{class:'mute'},' · '):'',i===at?h('b',null,name(p)):itemLink(p.id,name(p))])):null]]].filter(Boolean);
}
/* what its series is about, where that is more than the title. own: the item has a description too */
function bookAbout({about,parts},label,own){
  const t=about?richText(about):undefined;
  return t===undefined||same(t,label)?null:[h('div',{class:'cap'},parts.length>1||own?'Description of the series':'Description'),prose(t)];
}
/* the versions of the parts that vary ({TEXTJOIN#n}, core/text.js wordings), the one in the text first. What decides is in no table */
function versions(vary){
  const n=vary.length,shown=x=>{const t=richText(x);return t===undefined?'(not in the TextMap)':/\S/.test(noTags(t).replace(/\\n/g,''))?prose(t):h('span',{class:'mute'},'(nothing)')};
  return h('details',{class:'wordings'},h('summary',null,n>1?n+' parts of this text have several versions':'A part of this text has several versions'),
    h('p',{class:'small mute'},'Which one the game shows depends on the player\'s own game; the data does not say on what. In the text above is the first of each: the default, or where that is empty, the first that is not.'),
    vary.map((l,i)=>[n>1?h('div',{class:'cap'},'Part '+(i+1)):null,h('ol',null,l.map(x=>h('li',null,shown(x))))]));
}
function bookText({row,vary}){
  const t=richText(row.BookContent);
  return [h('h3',null,'Text'),t===undefined?h('p',{class:'mute'},'Its text is not in the TextMap.'):prose(t,row.LocalBookImagePath),vary?versions(vary):null];
}

export {same, bookFacts, bookAbout, bookText};
