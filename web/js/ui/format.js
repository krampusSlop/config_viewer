import {val} from '../core/decode.js';
import {S} from '../core/state.js';
import {rows, text} from '../core/text.js';
import {gameName} from '../core/entities.js';
import {h, fmt} from './dom.js';
import {imageRefs, imgEl} from './images.js';
import {openEntity} from './text.js';

/* readable Path name with the internal name in small print; the description is a hover tooltip */
function pathName(id){
  if(!id)return id;
  const r=rows('baseType').find(x=>x.ID===id),name=r&&(text(r.BaseTypeText)||r.FirstWordText);
  if(!name)return id;
  const desc=text(r.BaseTypeDesc);
  return h('span',null,imgEl(r.BaseTypeIconSmall,'','inlineicon'),h('span',desc?{class:'tip',title:String(desc).replace(/\\n/g,'\n').replace(/<[^>]*>/g,'')}:{},name),h('span',{class:'mute small'},' '+id));
}
/* element names are not located in the tables yet, so they are fixed here; shown like Path names */
const ELEMENT={Physical:'Physical',Fire:'Fire',Ice:'Ice',Thunder:'Lightning',Wind:'Wind',Quantum:'Quantum',Imaginary:'Imaginary'};
function elementName(id){
  const name=Object.hasOwn(ELEMENT,id)?ELEMENT[id]:id;
  /* the internal name is only worth showing when it differs */
  return name===id?id:h('span',null,name,h('span',{class:'mute small'},' '+id));
}
const percent=x=>fmt(Number(val(x))*100)+'%';
const dict=pairs=>h('span',{class:'mono'},'{ ',pairs.map(([k,v],i)=>[i?', ':'',k,': ',v]),' }');
const array=items=>h('span',null,'[',items.map((x,i)=>[i?', ':'',x]),']');
/* a text of an older version is filed under "4.6|<hash>" (core/indexer.js addTexts): raw rows show the hash that the file has (for JSON.stringify) */
const ownHash=(k,v)=>k==='Hash'&&typeof v==='string'?v.replace(/^[\d.]+\|/,''):v;
/* the table row (and any image references) behind a page */
function tableData(sources){
  const out=h('div'),all=sources.filter(([,r])=>r&&Object.keys(r).length);
  const gallery=imageRefs(Object.assign({},...all.map(([,r])=>r)));if(gallery)out.append(gallery);
  for(const [label,r] of all){const clean=Object.assign({},r);delete clean.__file;out.append(h('details',null,h('summary',null,label),h('pre',null,JSON.stringify(clean,ownHash,2))))}
  return out;
}
/* at the top of the page of what the current files lack: it is shown from the folder of an older version (core/classify.js keptFrom) */
const keptNote=version=>version?h('p',{class:'note'},'The files of the current version no longer have this. It is shown as it was in version '+version+', the last one that had it.'):null;
function monsterLink(id){
  const target=S.ents.find(e=>e.group==='Monsters'&&e.variants.some(r=>r.MonsterID===id));
  if(!target)return h('span',{class:'missing',title:'Not in MonsterConfig'},String(id));
  const r=target.variants.find(x=>x.MonsterID===id);
  /* a summon opened from a page with a stage context keeps that context */
  return h('button',{class:'link',title:'Monster ID '+id,onclick:()=>{const ctx=S.stageCtx;S.variant[target.key]=id;if(ctx)S.levels[target.key]=ctx.level;openEntity(target,ctx)}},gameName(r.MonsterName)||target.label);
}

export {pathName, ELEMENT, elementName, percent, dict, array, ownHash, tableData, keptNote, monsterLink};
