/* Texts to read, set as the game does: stories and lore (ui/lore.js, ui/items.js) and the texts of readables (ui/books.js). With italics,
   bold, sizes, coloured words, lines in the middle or to the right, pictures, icons, and readings above words, most of which descriptions
   go without (ui/text.js gameText). No numbers are filled in: "Genius Society #83" is just that */
import {h} from './dom.js';
import {imgEl, textIcon} from './images.js';

const TAG=/<(\/?)(i|b|u|s|align|color|size)(?:="?([^">]*)"?)?>|\{RUBY_(B#[^}]*|E#)\}|\{Img[# ](\d+)\}|<icon\b([^>]*)>/gi;
/* the theme's own colours, as the game's are for its dark pages: red (what is hidden in Acheron's stories), light blue, gold */
const colour=c=>{const [r,g,b]=[1,3,5].map(i=>parseInt(String(c).slice(i,i+2),16));return r>2*g?'red':b>r?'blue':'gold'};
/* <size=28> is a size of its own, <size=+2> that much more than the normal one. No table says what that is: more than 20, the
   answers in a form being smaller than its headings (190454), and less than 25, the headlines of a flyer (190106). Taken: 22 */
const NORMAL=22,times=v=>{const n=parseFloat(v);return isNaN(n)?1:Math.max(.7,(/^[+-]/.test(v)?NORMAL+n:n)/NORMAL)};
/* a tag's element, and what its contents are appended to: a word with a reading above it stands before that, in no element of its own (lines
   would break elsewhere) */
function element({tag,value}){
  if(tag==='ruby'){const rt=h('rt',null,value);return [h('ruby',null,rt),{append:(...x)=>rt.before(...x)}]}
  const e=tag==='color'?h('span',{class:colour(value)}):tag==='size'?h('span',{class:'size',style:'font-size:'+times(value).toFixed(2)+'em'}):h(tag);
  return [e,e];
}
/* A paragraph that is a drawing or notes made of signs needs letters of one width: three lines or more in a row, each at least a third
   signs, of more than one kind (a row of ==== is just a line). It finds the same two texts in every language, a cow and a melody for
   the lyre (192002, 190749) */
const SIGNS=/[|\\/_\-~=+*()<>^\u2500-\u257f]/g;
const signs=t=>{const own=t.match(SIGNS)||[];return own.length>2&&own.length*3>=t.replace(/\s/g,'').length&&new Set(own).size>1};
/* A long stretch of letters and signs without a space (████████…) may break where the line ends; Chinese, Thai and the like do so by
   themselves. The rest of the text does without the page's rule for that (styles.css .panel), which would also split the words that have
   a reading above them, wherever they stand */
const LONG=/([!-~\u00a1-\u00bf\u2010-\u259f\p{sc=Latin}\p{sc=Cyrillic}]{20,})/u;
const texts=({text,open})=>open.some(x=>x.tag==='ruby')?[text]:text.split(LONG).map((x,i)=>i%2?h('span',{class:'long'},x):x).filter(Boolean);
/* the length of a part of a line, without spaces */
const weight=pieces=>pieces.reduce((n,p)=>n+(p.picture?99:p.icon!==undefined?1:p.text.replace(/\s/g,'').length),0);
/* A line by its alignment. A line of the text is one here too, but where only a part of it is aligned, that part gets a line of its
   own: some translations lack the line break before a signature. A few letters or signs stay with what is beside them (Portuguese
   has quotation marks around many centred lines) */
function bySide(line){
  const out=[];
  for(const p of line){
    const mark=p.open.filter(x=>x.tag==='align').pop(),side=mark&&/^(center|right)$/i.test(mark.value)?mark.value.toLowerCase():'',last=out[out.length-1];
    if(last&&last.side===side)last.pieces.push(p);else out.push({side,pieces:[p]});
  }
  return out.reduce((list,x)=>{
    const last=list[list.length-1],n=weight(x.pieces),m=last&&weight(last.pieces);
    if(!last||x.side!==last.side&&n>=8&&m>=8)return [...list,x];
    if(n>m)last.side=x.side;
    last.pieces.push(...x.pieces);return list;
  },[]).map(({side,pieces})=>{
    /* spaces that pushed a part to the side */
    while(side&&pieces.length>1&&pieces[0].text!==undefined&&!pieces[0].text.trim())pieces.shift();
    return {side,pieces};
  });
}
/* pictures: the paths that {Img#1}, {Img#2}, … stand for */
function prose(raw,pictures){
  /* the lines: pieces, each a stretch of text, an icon or a picture with the tags it is in, the outermost first, and end, the tags its line break
     is in (it gives an empty line its height). A picture has a line of its own */
  const lines=[{pieces:[],end:[]}],now=()=>lines[lines.length-1],str=String(raw).replace(/\{NICKNAME\}/g,'Trailblazer').replace(/\\n/g,'\n').replace(/ *\n?(\{Img[# ]\d+\})\n?/g,'\n$1\n');let open=[],last=0;
  const put=t=>t.split('\n').forEach((x,i)=>{if(i){now().end=open;lines.push({pieces:[],end:[]})}if(x)now().pieces.push({text:x,open})});
  for(const m of str.matchAll(TAG)){
    put(str.slice(last,m.index));last=m.index+m[0].length;
    if(m[5]){now().pieces.push({picture:Number(m[5]),open});continue}
    /* an icon, in the colour of its text */
    if(m[6]!==undefined){const c=open.filter(x=>x.tag==='color').pop();now().pieces.push({icon:m[6]+(c&&!/\bcolor=/i.test(m[6])?' color='+c.value:''),open});continue}
    const tag=m[4]?'ruby':m[2].toLowerCase();
    if(m[4]?m[4]!=='E#':!m[1])open=[...open,{tag,value:m[4]?m[4].slice(2):m[3]}];
    /* an end without its start (Portuguese has one) is left out */
    else{const i=open.map(x=>x.tag).lastIndexOf(tag);if(i>=0)open=open.filter((x,k)=>k!==i)}
  }
  put(str.slice(last));
  const plain=l=>l.pieces.map(p=>p.text??'#').join(''),blank=l=>!plain(l).trim();
  while(lines.length>1&&blank(lines[0]))lines.shift();
  while(lines.length>1&&blank(lines[lines.length-1]))lines.pop();
  const drawing=new Set();
  for(let i=0;i<lines.length;i++){
    let end=i,run=0,most=0;for(;end<lines.length&&!blank(lines[end]);end++){run=signs(plain(lines[end]))?run+1:0;most=Math.max(most,run)}
    if(most>2)for(let k=i;k<end;k++)drawing.add(k);
    i=end;
  }
  /* lines set the same way are one block; an empty line belongs to the one before it */
  const blocks=[],add=(side,art,pieces,end)=>{const b=blocks[blocks.length-1],l={pieces,end};if(b&&(b.side===side&&b.art===art||!pieces.length&&!b.art))b.lines.push(l);else blocks.push({side,art,lines:[l]})};
  lines.forEach((l,i)=>{if(blank(l))add('',false,[],l.end);else for(const x of bySide(l.pieces))add(x.side,drawing.has(i),x.pieces,l.end)});
  const out=h('div',{class:'desc prose'});
  const picture=n=>{const path=(pictures||[])[n-1];return imgEl(path,'Picture '+n,'bookpic')||h('span',{class:'bookpic mute small'},'[Picture: '+(path?path.split('/').pop():n)+']')};
  for(const {side,art,lines:own} of blocks){
    const cls=[side&&'at-'+side,art&&'art'].filter(Boolean).join(' '),box=blocks.length>1||cls?out.appendChild(h('div',{class:cls||null})):out;
    /* the elements that are open now; a stretch goes on in those of the one before as far as their tags are the same */
    let chain=[];const inner=()=>chain.length?chain[chain.length-1].inner:box;
    const into=marks=>{
      const tags=marks.filter(x=>x.tag!=='align');let n=0;while(n<chain.length&&chain[n].mark===tags[n])n++;
      chain=chain.slice(0,n);
      for(const mark of tags.slice(n)){const [e,own]=element(mark);inner().append(e);chain.push({mark,inner:own})}
      return inner();
    };
    /* A line break at the end of a block shows nothing, so an empty last line needs its own too. A picture ends its line by itself */
    own.forEach((l,i)=>{
      for(const p of l.pieces)into(p.open).append(...p.picture?[picture(p.picture)]:p.icon!==undefined?[textIcon(p.icon)]:texts(p));
      if(!l.pieces.some(p=>p.picture)&&(i<own.length-1||!l.pieces.length))into(l.end).append('\n');
    });
  }
  return out;
}

export {prose};
