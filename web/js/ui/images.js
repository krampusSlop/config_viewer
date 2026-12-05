import {S} from '../core/state.js';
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
export {imageFor,imgEl,withIcon,hasImages,imageRefs};
