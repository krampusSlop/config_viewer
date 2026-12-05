import {tableRows} from './remote.js';
import {xxh64, val} from './decode.js';
import {S} from './state.js';

/* the build holds every table in S.tables; in the browser tables arrive on demand */
const rows=k=>S.remote?tableRows(k):S.tables[k]||[];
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

export {rows, noWrapTags, noRuby, text, keyText, richText, richKeyText};
