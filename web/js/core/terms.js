/* Matching underlined phrases in game text to the terms the text lists. Pure functions: the page (ui/text.js) uses them
   for the hover explanations, and the build uses them to match other languages through the default language's text. */
/* Underlined phrases (any language). The game underlines a term's name or a form of it ("action advances" for Action Advance, "Crowd
   Control debuffs", "Weakness Broken", "Path of Elation ascends"), so words are compared loosely: case, quotes, plurals,
   word order and word endings (the first five letters) do not matter, "State" is left out and ATK means Attack. Only the
   terms the text itself lists are candidates; the closest wins, several when they are equally close. */
const STOP=new Set('the a an of its their to who that can is are be it and or this these those will with in on for from into state в на и с к по о об от до для из за что это эти этот'.split(' '));
const SAME={atk:'attack',broken:'break',downed:'down',knocked:'knock','доп':'дополнительный'};
/* compared by characters: Chinese, Japanese and Thai have no spaces between words, and Korean attaches particles to words */
const CYR=/[\u0400-\u04FF]/,CJK=/[\u3040-\u30FF\u3400-\u9FFF\uF900-\uFAFF\uAC00-\uD7AF\u0E00-\u0E7F]/,
  NOSPACE=/[\u3040-\u30FF\u3400-\u9FFF\uF900-\uFAFF\u0E00-\u0E7F]/,THAI=/[\u0E00-\u0E7F]/;
/* words in any script (a run of Japanese or Chinese characters counts as one word); plural and ending rules are for
   Latin-script words only */
const words=s=>(String(s).toLowerCase().replace(/\(s\)/g,'').replace(/[‘’]/g,"'").match(/[\p{L}\p{M}\p{N}]+(?:['-][\p{L}\p{M}\p{N}]+)*/gu)||[])
  .map(w=>{w=w.replace(/'s?$/,'').replace(/^(?:l|d|qu|j|n|s|c|m|t)'(?=\p{L})/u,'');if(/^[a-z]/.test(w)&&w.length>3&&!w.endsWith('ss'))w=w.replace(/ies$/,'y').replace(/s$/,'');return SAME[w]||w}).filter(w=>!STOP.has(w));
/* Russian words change their endings (Грозовых туч, Грозовые тучи): case and verb endings are taken off before
   comparing, twice (веселье → весел); a two-letter stem counts only when both are the same (Ахи, Аха) */
const RU_END=/(ями|ами|ыми|ими|его|ого|ему|ому|ется|ится|ются|ятся|ает|яет|ует|ит|ет|ют|ят|ия|ие|ий|ый|ой|ая|яя|ое|ее|ые|ых|их|ую|юю|ом|ем|ам|ям|ах|ях|ов|ев|а|я|ы|и|у|ю|е|о|ь|й)$/;
const ruStem=(w,short)=>{const s=w.replace(RU_END,''),s2=s.replace(RU_END,'');return s2.length>=3?s2:s.length>=3?s:short&&s.length>=2?s:w};
/* a's characters appear in b in that order (Chinese and Japanese phrases have no spaces: 连携追加攻击 holds 连携攻击) */
const subseq=(a,b)=>{const c=[...a];let i=0;for(const x of b)if(x===c[i])i++;return i===c.length};
/* the length of the longest run of characters two words share */
const shared=(a,b)=>{const x=[...a];let best=0;for(let i=0;i<x.length;i++)for(let j=i+best+1;j<=x.length;j++){if(b.includes(x.slice(i,j).join('')))best=j-i;else break}return best};
const near=(a,b,single)=>{
  if(a===b)return 1;
  /* a hyphenated word holds the term as one of its parts (German Wind-WDS-DUR: WDS-DUR); parts of 3 letters or more */
  {const [s,l]=a.length<=b.length?[a,b]:[b,a];if(s.length>=3&&(l.endsWith('-'+s)||l.startsWith(s+'-')))return .9}
  if(CJK.test(a)||CJK.test(b)){
    const [s,l]=a.length<=b.length?[a,b]:[b,a];if([...s].length>=2&&(l.includes(s)||subseq(s,l)))return .9;
    /* scripts without spaces: a shared run of characters is a weaker match (2 in Chinese and Japanese, 4 in Thai, which
       writes vowels and tone marks as separate characters) */
    return NOSPACE.test(a)&&NOSPACE.test(b)&&shared(s,l)>=(THAI.test(a+b)?4:2)?.7:0;
  }
  if(CYR.test(a)&&CYR.test(b)){
    const x=ruStem(a),y=ruStem(b);if(x===y||ruStem(a,true)===ruStem(b,true))return .95;
    const n=Math.min(x.length,y.length,5);if(n>=3&&x.slice(0,n)===y.slice(0,n))return .9;
    /* one stem inside the other word (чинит, Починка): only for single words when the stem is short */
    const [s,l]=x.length<=y.length?[x,y]:[y,x];return s.length>=(single?3:4)&&l.includes(s)?.8:0;
  }
  const n=Math.min(a.length,b.length,5);return n>=4&&a.slice(0,n)===b.slice(0,n)?.9:0;
};
/* the field with the terms of the text in field f of the same row */
const termList=f=>/^(Condition)?Simple/.test(f)?'SimpleExtraEffectIDList':'ExtraEffectIDList';
/* aliases confirmed in game that no rule can find (they share no words with the term's name): term ID → phrases */
const ALIASES={70000302:['unleashed additional times'],10000016:['покидают поле боя']};
/* strict: leave out terms taken only because the text lists nothing closer (the last two rules below) */
function termsFor(phrase,terms,strict){
  const P=words(phrase);if(!P.length||!terms||!terms.length)return [];
  const alias=terms.filter(t=>(ALIASES[t.id]||[]).some(a=>words(a).join(' ')===P.join(' ')));if(alias.length)return alias;
  const found=[];
  for(const t of terms){
    const T=words(t.name);if(!T.length)continue;const single=P.length===1&&T.length===1;
    const best=T.map(x=>Math.max(0,...P.map(y=>near(x,y,single)))),hit=best.filter(Boolean).length;if(!hit)continue;
    found.push({t,shared:Math.round(best.reduce((a,b)=>a+b,0)*1000),miss:T.length-hit,coverT:hit/T.length,coverP:P.filter(y=>T.some(x=>near(x,y,single))).length/P.length,hit,weak:best.every(b=>b<=.7)});
  }
  found.sort((a,b)=>b.shared-a.shared||a.miss-b.miss);
  /* accepted: covers all of the term's or the phrase's words, or most of a longer term, or is the text's only term,
     or the only listed term that shares anything with the phrase */
  const only=found.length===1;
  const out=found.filter(x=>x.shared===found[0].shared&&x.miss===found[0].miss&&(x.coverT===1||x.coverP===1||x.hit>=2&&x.coverT>=.6||!strict&&(terms.length===1||only)));
  /* terms tied only by a shared run of characters (Japanese 行動順 shares 行動 with 行動前倒し and 行動制限系デバフ) say nothing */
  return out.length>1&&out.every(x=>x.weak)?[]:out.map(x=>x.t);
}

/* the form underlined strings are compared in (text/<lang>/aliases): words() without numbers, so "#1[i]%" in the text
   and the number the page shows for it compare equal */
const aliasKey=p=>words(String(p).replace(/#\d+\[[^\]]*\]/g,' ')).filter(w=>!/^\p{N}+$/u.test(w)).join(' ');

export {words, termsFor, aliasKey, termList, ALIASES};
