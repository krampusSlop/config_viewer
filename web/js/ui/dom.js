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
  const e=document.createElement(tag);for(const k in attrs||{}){const v=attrs[k];if(k.startsWith('on'))e.addEventListener(k.slice(2),guard(v));else if(v!==false&&v!=null)e.setAttribute(k,v===true?'':v)}for(const c of kids.flat(Infinity))if(c!=null&&c!==false)e.append(c instanceof Node?c:String(c));return e}
const fmt=n=>typeof n==='number'?String(Math.round(n*1e6)/1e6):String(n);
const list=a=>'['+(a||[]).map(x=>fmt(val(x))).join(', ')+']';
/* every decimal of a number; 15 significant digits leaves out floating point noise such as 126.56000000000002 */
const exact=n=>String(Number(n.toPrecision(15)));
/* shows "text", a shortened form of n, with the full number on hover if anything was cut off */
const cut=(text,n,suffix='')=>Number(text)===Number(exact(n))?text+suffix:h('span',{class:'exact',title:exact(n)+suffix},text+suffix);
const round2=(n,suffix)=>cut(String(Math.round(n*100)/100),n,suffix);
/* HP, ATK, DEF and SPD: up to 3 decimals, no trailing zeros ("grouped" adds thousands separators); the full value
   on hover when decimals were cut off */
const stat3=(n,grouped)=>{const r=Math.round(n*1000)/1000,t=grouped?r.toLocaleString('en-US',{maximumFractionDigits:3}):String(r);return Number(exact(n))===r?t:h('span',{class:'exact',title:exact(n)},t)};

export {$, PSEUDO_BUTTON, h, fmt, list, exact, cut, round2, stat3};
