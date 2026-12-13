import {guard} from '../core/remote.js';
import {val} from '../core/decode.js';

/* Link-style and list buttons (class "link" or "item") are made as spans with role="button": browsers do not let
   text inside a real <button> be selected, so names could not be copied. Keyboard and click handling below. */
const $=id=>document.getElementById(id);
const PSEUDO_BUTTON=/(^|\s)(link|item)(\s|$)/;
function h(tag,attrs,...kids){
  if(tag==='button'&&attrs&&PSEUDO_BUTTON.test(attrs.class||'')){
    const {disabled,...rest}=attrs,e=h('span',Object.assign(rest,{role:'button'}),...kids);
    if(disabled)e.setAttribute('aria-disabled','true');else e.tabIndex=0;
    return e;
  }
  const e=document.createElement(tag),cutOff=[];
  for(const k in attrs||{}){const v=attrs[k];if(k.startsWith('on'))e.addEventListener(k.slice(2),guard(v));else if(v!==false&&v!=null)e.setAttribute(k,v===true?'':typeof v==='string'?v.replace(FULL,'$2$3'):v)}
  for(const c of kids.flat(Infinity)){
    if(c==null||c===false)continue;
    if(c instanceof Node){e.append(c);continue}
    /* an element with a hover text of its own gets the full value of a shortened number added to it */
    const s=String(c);if(!e.title){e.append(...withFull(s));continue}
    for(const m of s.matchAll(FULL))if(!e.title.includes(m[2]))cutOff.push(m[2]+m[3]);
    e.append(s.replace(FULL,'$1$3'));
  }
  if(cutOff.length)e.title+='\nFull value: '+cutOff.join(', ');
  return e;
}
/* Every decimal that is not shown is on hover (user). So a shortened number in a text carries its full value along,
   between two marks (brief), and h makes the hover text of it, wherever the text ends up; in a hover text the full value
   itself is written. Text that does not go through h needs withFull. */
const FULL=/(-?[\d.]+)\uE010([^\uE011]*)\uE011(%?)/g;
function withFull(s){
  if(!s.includes('\uE010'))return [s];
  const out=[];let last=0;
  for(const m of s.matchAll(FULL)){out.push(s.slice(last,m.index),h('span',{class:'exact',title:m[2]+m[3]},m[1]+m[3]));last=m.index+m[0].length}
  return [...out,s.slice(last)];
}
/* every decimal of a number, never as 1e-7; 15 significant digits leave out floating point noise such as 126.56000000000002 */
function exact(n){
  const s=String(Number.isInteger(n)?n:Number(n.toPrecision(15))),m=/^(-?)(\d)\.?(\d*)e-(\d+)$/.exec(s);
  return m?m[1]+'0.'+'0'.repeat(m[4]-1)+m[2]+m[3]:s;
}
/* "text", a shortened form of n, with the full number if anything was cut off */
const brief=(text,n)=>Object.is(Number(text),Number(exact(n)))?text:text+'\uE010'+exact(n)+'\uE011';
/* up to 6 decimals; a number that would become 0 keeps its first two digits */
const fmt=n=>typeof n==='number'?brief(String(Math.round(n*1e6)/1e6||exact(Number(n.toPrecision(2)))),n):String(n);
const list=a=>'['+(a||[]).map(x=>fmt(val(x))).join(', ')+']';
/* shows "text", a shortened form of n, with the full number on hover if anything was cut off */
const cut=(text,n,suffix='')=>Number(text)===Number(exact(n))?text+suffix:h('span',{class:'exact',title:exact(n)+suffix},text+suffix);
const round2=(n,suffix)=>cut(String(Math.round(n*100)/100),n,suffix);
/* HP, ATK, DEF and SPD: up to 3 decimals, no trailing zeros ("grouped" adds thousands separators); the full value
   on hover when decimals were cut off */
const stat3=(n,grouped)=>{const r=Math.round(n*1000)/1000,t=grouped?r.toLocaleString('en-US',{maximumFractionDigits:3}):String(r);return Number(exact(n))===r?t:h('span',{class:'exact',title:exact(n)},t)};

export {$, PSEUDO_BUTTON, h, fmt, list, exact, brief, withFull, cut, round2, stat3};
