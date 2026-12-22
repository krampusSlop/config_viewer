import {tableRows} from './remote.js';
import {xxh64, val} from './decode.js';
import {S} from './state.js';

/* the build holds every table in S.tables; in the browser tables arrive on demand */
const currentRows=k=>S.remote?tableRows(k):S.tables[k]||[];
/* on a page that shows a past version of an endgame rotation, with the values of then (core/endgame.js) */
const rows=k=>S.old?S.old.rows(k,currentRows(k)):currentRows(k);
/* <unbreak> only controls line wrapping in game, so it is dropped from every text */
/* Himeko • Nova's in-text icon is shown as ✵ (U+2735), a similar-looking character */
/* Markers in game text: the Trailblazer's pronouns ({F#her}{M#him}, shown as her/him; a lone one such as the Russian
   ending in ответил{F#а} becomes ответил(а)), wording per platform (the PC
   one is kept) and {SPACE}. Readings over a word ({RUBY_B#reading}base{RUBY_E#}: furigana in Japanese, glosses in
   other languages) stay for descriptions, which show them above the word (richText); elsewhere only the word is kept. */
const markers=t=>t.replace(/\{F#([^}]*)\}\{M#([^}]*)\}/g,'$1/$2').replace(/\{M#([^}]*)\}\{F#([^}]*)\}/g,'$2/$1').replace(/\{[FM]#([^}]*)\}/g,(m,x)=>x?'('+x+')':'')
  .replace(/\{LAYOUT_(?:MOBILE|CONTROLLER)#[^}]*\}/g,'').replace(/\{LAYOUT_KEYBOARD#([^}]*)\}/g,'$1').replace(/\{SPACE\}/g,' ');
const noRuby=t=>typeof t==='string'?t.replace(/\{RUBY_B#[^}]*\}([\s\S]*?)\{RUBY_E#\}/g,'$1'):t;
const noWrapTags=t=>typeof t==='string'?markers(t.replace(/<\/?unbreak>/gi,'').replace(/<icon SpriteName=AvatarHimekoNova\b[^>]*>/g,'\u2735').replace(/<icon SpriteName=AvatarCyrene\b[^>]*>/g,'\u221E')):t;
const richText=h=>S.textmap&&h!=null?noWrapTags(S.textmap[String(val(h))]):undefined;
const text=h=>noRuby(richText(h));
/* the build files text keys under the key itself, so the browser need not hash them */
const richKeyText=k=>S.textmap&&typeof k==='string'?noWrapTags(S.textmap[S.remote?k:xxh64(k)]):undefined;
const keyText=k=>noRuby(richKeyText(k));

/* a text without its tags. The <大守护者> in a Chinese title is none, nor is the face <(￣︶￣)> */
const noTags=t=>String(t??'').replace(/<\/?[a-z][^>]*>/gi,'');

/* The wordings of a part that varies ({TEXTJOIN#n}, a row of TextJoinConfig), the one shown first: its default, or where that is
   empty (the names in "Record of the Departed") the first that is not. get: a wording's text by its ID */
function wordings(row,get){
  const words=x=>/\S/.test(noTags(get(x)).replace(/\\n/g,'')),all=row.TextJoinItemList||[],own=row.DefaultItem,shown=words(own)?own:all.find(words)??own;
  return [shown,...all.filter(x=>x!==shown)];
}

export {rows, currentRows, wordings, noTags, noWrapTags, noRuby, text, keyText, richText, richKeyText};
