/* The list of abilities and modifiers beside a definition (Abilities tab, ui/ability.js). It stays in view while the page scrolls
   and has a scrollbar of its own: a click in it moves neither the list nor, while the start of the definition is in view,
   the page (user, 2026-12-22). On narrow screens it is above the definition and scrolls with the page. */
import {$} from './dom.js';
import {settlePlace} from './router.js';

/* asked when needed, not once here: the data build loads this file too (core/queries.js uses ui modules), and Node has no matchMedia */
const narrow=()=>matchMedia('(max-width:760px)').matches;
const rect=x=>x.getBoundingClientRect();
const listIn=x=>x.querySelector&&x.querySelector('.deflist'),itemsOf=list=>[...list.querySelectorAll('.item')];
/* what scrolls by itself besides the definition: the list, in it the boxes of Modifiers and Task templates, and above it those of the
   config file, each known by the heading it opens with */
const boxesOf=list=>[list,...list.parentElement.parentElement.querySelectorAll('.navbox>div,.cfgbox .scroll,.cfgbox pre')];
const headingOf=box=>{const d=box.closest('.navbox,.cfgbox>details');return d?d.firstElementChild.textContent:''};
/* the ones around an entry, from the inside out */
const around=(x,list)=>[x.closest('.navbox>div'),list].filter(Boolean);
const inSight=(x,list)=>!x.closest('details:not([open])')&&[...around(x,list),$('main')].every(b=>{const p=rect(x),v=rect(b);return p.bottom>v.top+4&&p.top<v.bottom-4});
/* a bar of buttons that stays at the top of the page (Currency Wars) */
const barOf=m=>m.querySelector('.cwpair');
const set=(e,k,v)=>{if(e.style.getPropertyValue(k)!==v)e.style.setProperty(k,v)};

/* The list ends where the page's box ends, however far the page is scrolled, so all of it can be reached from anywhere. The page
   can be scrolled until the list has the full height, and once it is scrolled, a short definition does not pull it back.
   scroll: how far the page is scrolled, or is about to be */
function fitList(scroll=$('main').scrollTop){
  const m=$('main'),list=listIn(m);if(!list)return;
  const split=list.parentElement;
  if(narrow()){set(split,'min-height','');set(list,'max-height','');return}
  const pad=parseFloat(getComputedStyle(m).paddingTop),bar=barOf(m),under=bar?bar.offsetHeight-pad:0;
  /* top: where the page's text starts; the list is at the top of its columns or, once they are above it, there (below a bar) */
  const top=rect(m).top+m.clientTop+pad,full=m.clientHeight-2*pad-under,room=full-Math.max(0,rect(split).top-top-under),own=list.scrollHeight;
  set(split,'--under',under+'px');
  set(split,'min-height',(scroll?full:Math.min(full,own))+'px');
  set(list,'max-height',Math.max(room,Math.min(full,240))+'px');
}
/* once, at the start: whatever changes how much room there is (scrolling, the window, a box opened above the list, a picture) */
function watchList(){
  const m=$('main'),fit=()=>fitList(),soon=()=>requestAnimationFrame(fit);
  m.addEventListener('scroll',fit,{passive:true});
  m.addEventListener('toggle',soon,true);m.addEventListener('load',soon,true);
  new ResizeObserver(soon).observe(m);
}
/* Called before the page on screen is replaced by "page" (its elements). The function it returns is called when the new page is on
   screen and scrolled: the list and every box go back to where they were (same: it is the same page), and the
   entry of a definition that was just opened stays where it was in the list or, if it was out of sight (opened by a link, Back or
   an address), comes into view. asked: the definition was asked for, not the page's own first choice. */
function keepList(page,same,asked){
  const m=$('main'),next=page.map(listIn).find(Boolean);if(!next)return ()=>{};
  const old=same?listIn(m):null,at=new Map(old?boxesOf(old).map(b=>[headingOf(b),[b.scrollTop,b.scrollLeft]]):[]);
  /* a name can be in two groups, so there can be two marked entries: the one in sight counts */
  const was=old?itemsOf(old):[],now=itemsOf(next),marked=now.flatMap((x,i)=>x.classList.contains('on')?[i]:[]);
  const seen=marked.find(i=>was[i]&&was[i].textContent===now[i].textContent&&inSight(was[i],old)),i=seen??marked[0];
  const place=(x,list)=>rect(x).top-rect(list).top,y=seen===undefined?null:place(was[seen],old),opened=i!==undefined&&(old?!(was[i]&&was[i].classList.contains('on')):asked);
  return ()=>{
    fitList();
    for(const b of boxesOf(next)){const p=at.get(headingOf(b));if(p)[b.scrollTop,b.scrollLeft]=p}
    if(!opened)return;
    const x=now[i];
    if(y!==null)for(const b of around(x,next)){const off=place(x,next)-y;if(Math.abs(off)>=1)b.scrollTop+=off}
    if(!inSight(x,next))for(const b of around(x,next)){const p=rect(x),v=rect(b);b.scrollTop+=(p.top+p.bottom-v.top-v.bottom)/2}
  };
}
/* a definition that was opened starts in view; while its heading already is, the page stays where it is */
function startInView(){
  const v=$('defview');if(!v)return;
  const m=$('main'),bar=barOf(m),p=rect(v.querySelector('h3')),top=Math.max(0,rect(bar||m)[bar?'bottom':'top']);
  if(p.top>=top&&p.bottom<=Math.min(innerHeight,rect(m).bottom))return;
  v.parentElement.scrollIntoView({block:'start'});settlePlace();
}

export {fitList, watchList, keepList, startInView};
