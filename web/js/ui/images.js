import {S} from '../core/state.js';
import {ICON, iconOf} from '../core/text.js';
import {h} from './dom.js';
/* Images keep their game paths (SpriteOutput/…). S.imageFiles lists the ones that exist, so a missing image
   is never requested: the page simply goes without it. */
const URL_BASE='images/';
function imageFor(path){
  if(typeof path!=='string')return null;
  const f=S.imageFiles[path.toLowerCase().replace(/\.(png|webp|jpe?g)$/,'')];
  return f?URL_BASE+f.split('/').map(encodeURIComponent).join('/'):null;
}
/* alt '' marks an image that only repeats the text beside it */
function imgEl(path,alt,cls){
  const src=imageFor(path);if(!src)return null;
  const i=h('img',{src,alt:alt||'',class:cls,loading:'lazy',decoding:'async'});
  i.addEventListener('error',()=>i.remove());
  return i;
}
/* a heading or line with an icon in front, or unchanged without the image */
const withIcon=(path,cls,...kids)=>{const i=imgEl(path,'',cls);return i?[i,...kids]:kids};
/* An icon in a text (core/text.js iconOf), as the game shows it (user's screenshots, 2027-01-02): a square of the text's size, in the colour of the text around it. Its pictures
   for coloured text are white for that; coloured ones stand between white tags or in text without a colour. The character that stands for the icon stays in the text beside the
   picture, for copying and for what reads the page's text. Without the picture the character is what shows, with the path on hover where there is one. Chrome gives U+FFFC
   no width, so the page draws its sign: OBJ in a dashed square (styles.css .object) */
function textIcon(attrs){
  const {path,sign,colour}=iconOf(attrs),src=imageFor(path),url='url("'+src+'")',own=()=>h('span',null,sign);
  const bare=()=>h('span',{class:sign==='\uFFFC'?'texticon object':'texticon',title:path},own());
  if(!src)return bare();
  const out=h('span',{class:colour?'texticon drawn tint':'texticon drawn'},own(),h('span',{class:'pic',style:colour?`-webkit-mask-image:${url};mask-image:${url}`:null},
    h('img',{src,alt:'',decoding:'async',onerror:()=>out.replaceWith(bare())})));
  return out;
}
/* a text with nothing but its icons drawn */
function iconed(t){
  const out=[];let last=0;for(const m of t.matchAll(ICON)){out.push(t.slice(last,m.index),textIcon(m[1]));last=m.index+m[0].length}
  return [...out,t.slice(last)];
}
const hasImages=()=>Object.keys(S.imageFiles).length>0;
/* the images a table row names, as a gallery, with the paths */
function imageRefs(row){
  const refs=Object.entries(row||{}).filter(([k,v])=>k!=='__file'&&typeof v==='string'&&/\.(png|webp|jpe?g)$/i.test(v));
  if(!refs.length)return null;
  return h('details',{class:'imagerefs'},h('summary',null,'Images ('+refs.length+')'),h('div',{class:'gallery'},refs.map(([k,v])=>{
    const src=imageFor(v);
    return h('figure',null,src?h('a',{href:src,target:'_blank',rel:'noopener'},imgEl(v,k)):h('div',{class:'noimage'},'not available'),h('figcaption',null,h('b',null,k),h('span',{class:'mono'},v)));
  })));
}
export {imageFor,imgEl,withIcon,textIcon,iconed,hasImages,imageRefs};
