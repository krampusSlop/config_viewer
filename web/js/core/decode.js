/* ---------- core ---------- */
function stableHash(s){let a=5381,b=5381;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);if(i%2===0)a=((Math.imul(a,33))^c)|0;else b=((Math.imul(b,33))^c)|0}return (a+Math.imul(b,1566083941))|0}
/* two-value operators; 08 has not appeared in the data, so it counts as unsupported */
const BINARY={2:'+',3:'-',4:'*',5:'/',6:'mod',7:'==',9:'<',10:'>',11:'<=',12:'>='};
/* older data (last byte 0A) numbers negate and call differently, and nothing else above division is known there */
const opcode=(raw,old)=>!old?raw:raw===0x07?0x0e:raw===0x09?0x10:raw>5?-1:raw;
/* opcodes that are not understood are shown as <XX> between their values and listed in "unsupported" */
function decode(code,fixed,inputs,unsupported=[]){
  const b=Uint8Array.from(atob(code),c=>c.charCodeAt(0));let i=0;const s=[];
  const old=b[b.length-1]===0x0a,end=old?0x0a:0x11;
  const pop=()=>{if(!s.length)throw Error('stack underflow');return s.pop()};
  while(b[i]!==end){
    if(i>=b.length)throw Error('no end opcode');
    const raw=b[i++],op=opcode(raw,old);
    if(op===0||op===1){const v=(op?inputs:fixed)[b[i++]];if(v===undefined)throw Error('bad index');s.push(String(v))}
    else if(BINARY[op]){const y=pop(),x=pop();s.push('('+x+' '+BINARY[op]+' '+y+')')}
    else if(op===0x0d){const z=pop(),y=pop(),x=pop();s.push('('+x+' ? '+y+' : '+z+')')}
    else if(op===0x0e)s.push('(-'+pop()+')');
    else if(op===0x10){const n=b[i++],args=[];for(let j=0;j<n;j++)args.unshift(pop());s.push(pop()+'('+args.join(', ')+')')}
    else{
      /* how many values it takes is unknown: one if only one is there, otherwise two are assumed */
      const tag=raw.toString(16).toUpperCase().padStart(2,'0'),y=pop(),two=s.length>0;unsupported.push({tag,two});
      s.push(two?'('+pop()+' <'+tag+'> '+y+')':'(<'+tag+'> '+y+')');
    }
  }
  /* a wrong guess about an unsupported opcode can leave several values; show them all */
  if(s.length!==1&&!(s.length&&unsupported.length))throw Error('bad stack');
  const r=s.join(', ');return s.length===1&&r[0]==='('&&r[r.length-1]===')'?r.slice(1,-1):r;
}
/* xxHash64 (seed 0): string text keys such as AvatarRankName_150401 are looked up in TextMap by this number */
function xxh64(str){
  const b=new TextEncoder().encode(str),M=(1n<<64n)-1n,P1=11400714785074694791n,P2=14029467366897019727n,P3=1609587929392839161n,P4=9650029242287828579n,P5=2870177450012600261n;
  const rot=(x,r)=>((x<<r)|(x>>(64n-r)))&M,mul=(a,c)=>(a*c)&M;
  const read=(i,n)=>{let v=0n;for(let j=n-1;j>=0;j--)v=(v<<8n)|BigInt(b[i+j]);return v};
  const round=(a,v)=>mul(rot((a+mul(v,P2))&M,31n),P1);
  let i=0,x;const len=b.length;
  if(len>=32){const v=[(P1+P2)&M,P2,0n,(-P1)&M];while(i<=len-32)for(let k=0;k<4;k++,i+=8)v[k]=round(v[k],read(i,8));
    x=(rot(v[0],1n)+rot(v[1],7n)+rot(v[2],12n)+rot(v[3],18n))&M;for(const y of v)x=(mul(x^round(0n,y),P1)+P4)&M}
  else x=P5;
  x=(x+BigInt(len))&M;
  for(;i+8<=len;i+=8)x=(mul(rot(x^round(0n,read(i,8)),27n),P1)+P4)&M;
  if(i+4<=len){x=(mul(rot(x^mul(read(i,4),P1),23n),P2)+P3)&M;i+=4}
  for(;i<len;i++)x=mul(rot(x^mul(BigInt(b[i]),P5),11n),P1);
  x=mul(x^(x>>33n),P2);x=mul(x^(x>>29n),P3);return String(x^(x>>32n));
}
/* the same expression as decode(), but as a number; undefined if any input has no value */
function evaluate(v,pm){
  if(!isObj(v))return typeof v==='number'?v:undefined;
  if(!v.IsDynamic)return v.FixedValue?v.FixedValue.Value||0:('Value' in v&&typeof v.Value==='number'?v.Value:undefined);
  const e=v.PostfixExpr;if(!e)return undefined;
  const b=Uint8Array.from(atob(e.OpCodes),c=>c.charCodeAt(0)),old=b[b.length-1]===0x0a,end=old?0x0a:0x11,st=[];
  for(let i=0;i<b.length&&b[i]!==end;){
    const op=opcode(b[i++],old);
    if(op===0){const x=(e.FixedValues||[])[b[i++]];st.push(x?x.Value||0:undefined)}
    else if(op===1){const x=pm.get((e.DynamicHashes||[])[b[i++]]);st.push(x&&x.value!==undefined?Number(x.value):undefined)}
    else if(BINARY[op]){const y=st.pop(),x=st.pop();if(x===undefined||y===undefined)return undefined;st.push(compute(BINARY[op],x,y))}
    /* only the condition and the chosen side need a value */
    else if(op===0x0d){const z=st.pop(),y=st.pop(),x=st.pop();if(x===undefined)return undefined;st.push(x?y:z)}
    else if(op===0x0e){const x=st.pop();if(x===undefined)return undefined;st.push(-x)}
    else return undefined;
  }
  return st.length===1&&Number.isFinite(st[0])?st[0]:undefined;
}
/* comparisons give 1 or 0 */
function compute(op,x,y){
  switch(op){case '+':return x+y;case '-':return x-y;case '*':return x*y;case '/':return x/y;case 'mod':return x%y;
    case '==':return +(x===y);case '<':return +(x<y);case '>':return +(x>y);case '<=':return +(x<=y);case '>=':return +(x>=y)}
}
/* 64-bit text hashes do not fit in a JavaScript number, so quote them before parsing. */
const parseGame=t=>JSON.parse(t.replace(/^﻿/,'').replace(/("Hash"\s*:\s*)(-?\d{16,})/g,'$1"$2"'));
const stem=n=>n.split('/').pop().replace(/^[0-9a-f]{8}-/,'').replace(/\.json$/i,'');
const isObj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const short=t=>String(t).replace(/^RPG\.GameCore\./,'');
const val=v=>isObj(v)?('Value' in v?v.Value:('Hash' in v?v.Hash:0)):v;

export {stableHash, BINARY, opcode, decode, xxh64, evaluate, compute, parseGame, stem, isObj, short, val};
