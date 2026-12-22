/* Readables: the text of a book, a letter or a notice, the series it is part of and the world it is from (user, 2026-12-22). They are
   items (core/items.js) whose own texts only repeat the title; this is what their pages show on top (ui/books.js).
   Tables, by exact name (classify.js ITEM_TABLES), all read by the build only (build-data.mjs BUILD_ONLY):
     LocalbookConfig (book)         a row per text: BookID is the item's ID, BookContent the text, BookInsideName its title within the
                                    series ("Page 1"), LocalBookImagePath the pictures that {Img#1}, … in the text stand for
     BookSeriesConfig (bookSeries)  the name, description and world of a series. Most have one part. The worlds of those that the
                                    game's bookshelf leaves out (no IsShowInBookshelf) are partly wrong: Serval's Resume, from the
                                    museum in Belobog, has The Xianzhou Luofu
     BookSeriesWorld (bookWorld)    the names of the worlds
   The texts are 3 to 8 MB per language, so the browser gets a few at a time, when the page of one is opened: book/<n>.
   The four texts without an item (190418, 190419, 190513, 190623) have no page. */
import {rows, text} from './text.js';
import {wordingReader, aboutReader} from './items.js';
import {need} from './remote.js';

/* how many texts go into one file: in English they have 2,700 characters on average, 13,300 at most */
const BOOK_PIECE=10;

/* ----- made by the build ----- */
/* returns: an item's ID -> its text with all that belongs to it, or null */
function bookReader(){
  const by=(kind,key)=>new Map(rows(kind).map(r=>[r[key],r])),own=r=>{if(!r)return undefined;const {__file,...x}=r;return x};
  const books=by('book','BookID'),series=by('bookSeries','BookSeriesID'),worlds=by('bookWorld','BookSeriesWorld'),vary=wordingReader(),about=aboutReader(),parts=new Map();
  for(const r of books.values()){if(!parts.has(r.BookSeriesID))parts.set(r.BookSeriesID,[]);parts.get(r.BookSeriesID).push(r)}
  /* BookSeriesInsideID is their order, except where several parts have the same one (the sixth letter of six has 1 again): then the IDs are */
  for(const l of parts.values()){const counted=new Set(l.map(r=>r.BookSeriesInsideID)).size===l.length;l.sort((a,b)=>counted?a.BookSeriesInsideID-b.BookSeriesInsideID:a.BookID-b.BookID)}
  return id=>{
    const r=books.get(id);if(!r||text(r.BookContent)===undefined)return null;
    const s=series.get(r.BookSeriesID),versions=vary([r.BookContent]);
    return {row:own(r),series:own(s),about:about(s),world:own(s&&worlds.get(s.BookSeriesWorld)),parts:s&&parts.get(r.BookSeriesID).map(p=>({id:p.BookID,name:p.BookInsideName})),vary:versions.length?versions:undefined};
  };
}

/* ----- in the browser ----- */
/* en.book: which of all texts it has (remote.js makeItems) */
const hasBook=en=>en.book!==undefined,bookKey=en=>'book:'+Math.floor(en.book/BOOK_PIECE),bookOf=en=>need(bookKey(en))[en.book%BOOK_PIECE];

export {BOOK_PIECE, bookReader, hasBook, bookKey, bookOf};
