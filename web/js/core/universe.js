/* Simulated Universe and Divergent Universe: the Universe section (user, 2026-12-26: "a simulated/divergent universe section, similar to
   currency wars / it should have categories such as blessings, curios, occurences etc."). The game calls these modes Rogue.

   The build reads their tables (classify.js UNIVERSE_TABLES, all by name) and makes the entries of the section with all that their pages show;
   the browser never gets the tables. What it gets:
     universe/index       which entries there are (parallel lists), loaded when the section is opened
     universe/<n>         the details of the entries of one category and mode, of a few occurrences at a time
     universe/words       the texts of every entry, for the section's search, as places in one list of texts
     text/<lang>/…        the names and texts of each

   Modes. A mode is what the season is in Currency Wars: su, sd, gg, ud (Simulated Universe, Swarm Disaster, Gold and Gears, Unknowable Domain) and
   du1, du2, … (the seasons of Divergent Universe, which come from RogueTournModule, so a new one appears by itself). The four have tables of
   their own, so they are named here; which rows of a table that several share belong to which mode is read off the data:
     - Divergent Universe's tables have a TournMode (Tourn1, …), but for Blessings (the pools that list them have it) and occurrences;
     - Curios of the others go by the thousands of their IDs, occurrences by the first digit of theirs (six digits; the shorter ones are one
       group). What a group is: the mode that every index entry of its members names (RogueHandbookMiracle MiracleTypeList, RogueHandBookEvent
       EventTypeList); an occurrence group of Divergent Universe: the season in the folder most of its dialogues are in (RogueEventTourn<n>). */
import {S} from './state.js';
import {rows, text, noTags} from './text.js';
import {stem, val, isObj} from './decode.js';
import {keptFrom, UNIVERSE_TABLES} from './classify.js';
import {gameName} from './entities.js';
import {itemsByID} from './items.js';
import {need, getBoot} from './remote.js';

const UNI='Universe';
/* the categories in their order: title; path in the address; one: a single entry */
const KIND={
  blessing:{title:'Blessings',path:'blessings',one:'Blessing'},
  resonance:{title:'Path Resonances',path:'path-resonances',one:'Path Resonance'},
  equation:{title:'Equations',path:'equations',one:'Equation'},
  curio:{title:'Curios',path:'curios',one:'Curio'},
  weighted:{title:'Weighted Curios',path:'weighted-curios',one:'Weighted Curio'},
  occurrence:{title:'Occurrences',path:'occurrences',one:'Occurrence'},
  boon:{title:'Golden Blood’s Boons',path:'golden-bloods-boons',one:'Golden Blood’s Boon'},
  titan:{title:'Titans',path:'titans',one:'Titan'},
  mask:{title:'Masks',path:'masks',one:'Mask'},
  miracle:{title:'Miracles',path:'miracles',one:'Miracle'},
  domain:{title:'Domains',path:'domains',one:'Domain'},
  beacon:{title:'Beacons',path:'beacons',one:'Beacon'},
  scepter:{title:'Scepters',path:'scepters',one:'Scepter'},
  component:{title:'Components',path:'components',one:'Component'},
  die:{title:'Dice',path:'dice',one:'Die'},
  face:{title:'Dice Faces',path:'dice-faces',one:'Dice Face'},
  talent:{title:'Ability Trees',path:'ability-trees',one:'Ability Tree'},
};
const KINDS=Object.keys(KIND);

/* the groups of the categories that have a name of ours, in their order; the others (Paths, Titans, dice, the types of occurrences) have the
   game's. all: a category without groups (a new section gets one "All …" group). Stars: the tables have words (Common, Rare, Legendary; for
   Equations Rare, Epic, Legendary), the game's texts say 1-star to 3-star */
const TAB={resonance:'Path Resonance',formation:'Resonance Formation',interplay:'Resonance Interplay',stars3:'3★',stars2:'2★',stars1:'1★',echo:'Boundary Equations',negative:'Negative',more:'Others in the index',
  sideDay:'Day',sideNight:'Night',giftCore:'Grand Miracles',giftEpic:'Extraordinary Miracles',giftRare:'Rare Miracles',giftCommon:'Ordinary Miracles',
  beaconPositive:'Positive',beaconNegative:'Negative',beaconSpecial:'Special',beaconTutorial:'Tutorial',styleBreak:'Break',styleDot:'DoT',styleUltimate:'Ultimate',styleFollow:'Follow-Up ATK',
  unitActive:'Active',unitAttach:'Supplementary',unitPassive:'Passive',unitUltra:'Passive, Ultra',rarity3:'3★',rarity2:'2★',rarity1:'1★',all:'',hidden:'Kept from view',other:'Not in the game’s index',noindex:'Index not in the data folder',notype:'Type not in the data folder'};
const TAB_ORDER=Object.keys(TAB);

/* ===== made by the build ===== */
/* key of the mode, its number among the types of the game's index (RogueHandBookEventType) and its name in RogueCommonModeTitle */
const OWN_MODES=[['su',100,'CosmosRogue'],['sd',130,'ChessRogue'],['gg',160,'ChessRogueNous'],['ud',260,'MagicRogue']];
const seasonKey=n=>'du'+n,ofTourn=m=>{const n=/^Tourn(\d+)$/.exec(m||'');return n?seasonKey(+n[1]):undefined};

/* Tables whose columns have scrambled names: [name from 4.3 to 4.8, what it is, kind of value], in the order of the table. The names change
   with some updates (4.1, 4.2 and 4.3), the order stays. n number, t text, v parameters, l list of numbers, i picture, j file, s word, o objects,
   b yes/no. Columns are taken by these names while the table has them, else by order, and only if number and kinds of columns fit; else the page
   says that the table can't be read (columnsOf) */
const COLUMNS={
  RoguePersonaStyle:[['KLOEJIMMPJM','id','n'],['BCGJNNDCIFH','picture','i'],['LCNLDGGAOBH','picture2','i'],['DOKOMKFGOOC','icon','i'],['OHBMLDNKGMD','icon2','i'],['MJOOFPBABEA','name','t'],['DDGDJCKKHPH','lore','t'],
    ['NMAHGFAPENI','short','t'],['PJNNPOKJEFD','effect','t'],['FBOICELIKNJ','effect2','t'],['PBLPLDJKPEI','params','v'],['JJKLIJNFIBB','no1','n'],['JEHDKAKMCGC','rooms','l'],['GIFCDPFAKKP','flag','b'],['PILOLAAEAHB','order','n']],
  RoguePersonaStyleGift:[['FMDMDDCBPAM','id','n'],['MJOOFPBABEA','name','t'],['OLOIFNNLKJP','icon','i'],['NMAHGFAPENI','effect','t'],['DEGHFCJNECP','counter','t'],['HILFNIOLPHN','flag','b'],['PBLPLDJKPEI','params','v'],['PMIEAEGJNMJ','rarity','s'],
    ['NIKKAPEIDJO','masks','l'],['KGOEAGHJFKD','no1','n']],
  RoguePersonaRoomCompType:[['LLICIMBCNPF','id','n'],['HCBADDHNIDG','most','n'],['LHLKJIDFLIN','word','s'],['JPLIONFJGCL','colour','s'],['BAAOGIMCALN','name','t'],['NMAHGFAPENI','effect','t'],['LJPBJNANBLB','levels','t'],['OLOIFNNLKJP','icon','i'],
    ['CILPGJAFCOK','icon2','i'],['LOBGFEKCOHM','flag','b'],['ENFPMJCLEON','words','s*']],
  RoguePersonaRoomAttribute:[['HHPFKDEBMGP','id','n'],['MJOOFPBABEA','name','t'],['NMAHGFAPENI','effect','t'],['PBLPLDJKPEI','params','v'],['OOMBNFMJLEO','type','s'],['OLOIFNNLKJP','icon','i']],
  RoguePersonaTalent:[['PHFMCACHFIJ','id','n'],['DBALOLNOLGL','group','n'],['DPCMGDIIAKN','before','n'],['AAGKEBFHLMC','level','n'],['OICGFNGNLOE','cost','o'],['MJOOFPBABEA','name','t'],['NMAHGFAPENI','effect','t'],['PBLPLDJKPEI','params','v'],
    ['OLOIFNNLKJP','icon','i'],['MOEDOCHOCPJ','story','t'],['OMKFHNLHBBB','file','j'],['HGHFCLHKJNJ','got','t']],
  RoguePersonaTalentGroup:[['PHFMCACHFIJ','id','n'],['MJOOFPBABEA','name','t'],['OLOIFNNLKJP','icon','i']],
  RoguePersonaRoomPreset:[['LIIPLGLNPGB','id','n'],['LLICIMBCNPF','domain','n'],['AAGKEBFHLMC','level','n'],['FJIKMHCJMKH','beacons','l']],
  RogueBuffGroup:[['GMLOGNJAIGI','id','n'],['HECJCAMDGNO','tags','l']],
};
const kindOfValue=v=>typeof v==='number'?'n':typeof v==='boolean'?'b':typeof v==='string'?(/\.(png|webp)$/i.test(v)?'i':/\.json$/i.test(v)?'j':v===''?'':'s'):Array.isArray(v)?(v.length?({n:'l',v1:'v',o:'o',s:'s*'})[kindOfValue(v[0])]||'?':'[]'):isObj(v)?('Hash' in v?'t':'Value' in v&&Object.keys(v).length===1?'v1':'o'):'?';
const FITS={'':['i','j','s'],'[]':['l','v','o','s*']};
const fits=(list,f,kind)=>list.every(r=>{if(!(f in r))return true;const k=kindOfValue(r[f]);return k===kind||(FITS[k]||[]).includes(kind)});
/* the fields of a table in the order they have in its rows, each of which leaves out what is 0 or empty (as in indexer.js) */
function orderOf(list){
  const out=[],known=new Set();
  for(const r of [...list].sort((a,b)=>Object.keys(b).length-Object.keys(a).length)){let next;for(const f of Object.keys(r).reverse()){if(f==='__file')continue;if(!known.has(f)){known.add(f);out.splice(next?out.indexOf(next):out.length,0,f)}next=f}}
  return out;
}
/* the rows of such a table with readable names (raw: the row itself), and in failed the files whose columns are not the known ones. Rows kept from
   an older version have the names of their time: each file is read by itself, and as a whole, of which only some rows may be in use (addKept) */
function columnsOf(kind,failed=[]){
  const spec=COLUMNS[kind],old=spec.map(x=>x[0]),out=[];
  for(const [file,list] of byFile(rows(kind))){
    const whole=((S.files.get(file)||{}).d||[]).length>list.length?S.files.get(file).d:list,fields=orderOf(whole),known=old.filter(f=>fields.includes(f)).length;
    /* a column that only some rows have can be missing in all of them: an unknown name in its place is no reason to go by order */
    const f=(known>=spec.length-1||known===fields.length)&&spec.every(([f,,k])=>fits(whole,f,k))?old:fields.length===spec.length&&spec.every(([,,k],i)=>fits(whole,fields[i],k))?fields:null;
    if(!f){failed.push(file);continue}
    for(const r of list){const o={raw:r};spec.forEach(([,name],i)=>{if(r[f[i]]!==undefined)o[name]=r[f[i]]});out.push(o)}
  }
  return out;
}
const byFile=list=>{const m=new Map();for(const r of list){if(!m.has(r.__file))m.set(r.__file,[]);m.get(r.__file).push(r)}return m};

/* What the pages look for and the data folder does not have: files, and rows as [table, field, value]. Much of it never was there (most choices have
   no row in RogueDialogueOption); tools/update_data.mjs takes from it what the game's files do have, new or until the update */
const absent={files:new Set(),rows:new Map()};
/* a Map of rows that notes what is asked for in vain */
const noting=(kinds,field,map)=>{const get=map.get;map.get=k=>{const r=get.call(map,k);if(r===undefined&&k!==undefined&&k!=='')for(const t of [kinds].flat())absent.rows.set(t+' '+field+' '+k,[t,field,k]);return r};return map};
const rowsBy=(kinds,field)=>noting(kinds,field,new Map([kinds].flat().flatMap(k=>rows(k)).map(r=>[r[field],r])));

/* the numbers of a row's parameters */
const nums=l=>(l||[]).map(x=>Number(val(x)));
/* a row as the page's raw data shows it */
const own=r=>{if(!r)return undefined;const {__file,...x}=r;return x};
/* whether a text key or hash has a text (an empty name is none) */
const said=t=>{const x=t&&text(t);return typeof x==='string'&&/\S/.test(x)};

/* ----- a dialogue as a story with choices ----- */
/* An occurrence is a graph of steps (a file of Act: OnStartSequece). A sequence that begins by waiting for a word (WaitCustomString) is the step
   of that name; the one that opens the dialogue (ShowRogueTalkUI) is the first. A step says lines, and ends with choices, with the name of the
   next step, or with the end of the dialogue. A choice names its next step itself (TriggerCustomString) or has an event under its own number
   that leads there (WaitDialogueEvent). Where neither is so, or no step waits for the name, what follows is decided elsewhere ('?'): 527 of the 3,950
   choices of 4.8, mostly those with odds; the outcomes that only events lead to are kept apart (free).
   In 4.8 every one of the 766 dialogues is made like this. IGNORED are tasks that change nothing on a page; a task that is in neither list is
   named on the page, as the site does not know what it does */
const SAYS=new Set(['PlayAndWaitRogueSimpleTalk','PlayRogueSimpleTalk','PlayAeonTalk']);
const IGNORED=new Set(['ShowRogueTalkUI','SetAsRogueDialogue','WaitRogueSimpleTalkFinish','WaitPerformanceEnd','TriggerSound','AdvNpcFaceToPlayer','SwitchUIMenuBGM','TutorialTaskUnlock','ShowUI','ShowRogueTalkBg','FinishLevelGraph','WaitCustomString','WaitDialogueEvent']);
const task=x=>String(x.$type||'').split('.').pop(),word=x=>x&&isObj(x.CustomString)?x.CustomString.Value:x&&x.CustomString;
function storyReader(){
  const talk=rowsBy('TalkSentenceConfig','TalkSentenceID'),row=rowsBy('RogueDialogueOption','OptionID'),shown=rowsBy('RogueDialogueOptionDisplay','OptionDisplayID'),part=rowsBy('RogueDialogueDynamicDisplay','DisplayID'),
    special=rowsBy('RogueEventSpecialOption','SpecialOptionID'),aeonBy=new Map(rows('RogueAeonDisplay').map(r=>[r.AeonIcon,r]));
  const line=x=>{const r=talk.get(x.TalkSentenceID);return r?[r.TalkSentenceText,...(said(r.TextmapTalkSentenceName)?[r.TextmapTalkSentenceName]:[])]:[{missing:x.TalkSentenceID}]};
  /* The numbers in a choice's text. A row of RogueDialogueOption for it (since Season 3 of Divergent Universe) has them in order: #1 is the first.
     The files of choices have up to four, for #2, #5, #6 and #7, and in #1 a word (DynamicMap), one of several. Six choices of Season 3 have the
     old numbers in their text and the values in the row: then these are taken in the old order. What is not among them (#4: how often it is still
     possible, #3 of the chances) is counted during a run */
  const values=o=>{
    const r=row.get(o.OptionID),d=shown.get(o.DisplayID),list=r&&r.OptionDisplayID===o.DisplayID?nums(r.ParamList):[],used=new Set();
    for(const k of ['OptionTitle','OptionDesc'])for(const m of String(d&&text(d[k])||'').matchAll(/#(\d+)/g))used.add(+m[1]);
    const out={};
    if(list.length&&(used.has(1)||![2,5,6,7].some(n=>used.has(n))))list.forEach((v,i)=>{out[i+1]=v});
    else{const v=list.length?list:[o.DescValue,o.DescValue2,o.DescValue3,o.DescValue4];[2,5,6,7].forEach((n,i)=>{if(v[i]!==undefined)out[n]=v[i]})}
    const names=[...new Set(Object.values(o.DynamicMap||{}).map(x=>isObj(x)?x.DisplayID:x))].map(id=>part.get(id)).filter(Boolean).map(x=>x.ContentText);
    if(names.length&&out[1]===undefined)out[1]=names;
    return Object.fromEntries(Object.entries(out).filter(([n])=>used.has(+n)));
  };
  /* act, options: the paths of the two files */
  return (act,options)=>{
    const a=graphOf(act),q=graphOf(options);if(!a)return act?{missing:stem(act.trim())}:null;
    const opts=new Map(((q||{}).OptionList||[]).map(o=>[o.OptionID,o])),seqs=(a.OnStartSequece||[]).map(s=>s.TaskList||[]).filter(l=>l.length);
    const at=new Map(),events=new Map(),first=[],unknown=new Set((a.OnInitSequece||[]).flatMap(s=>s.TaskList||[]).map(x=>'OnInitSequece: '+task(x)));
    seqs.forEach((l,i)=>{
      const k=task(l[0]);
      if(k==='WaitCustomString')at.set(word(l[0]),i);
      else if(!['WaitDialogueEvent','WaitPerformanceEnd'].includes(k))first.push(i);
      for(const x of l)if(task(x)==='WaitDialogueEvent')for(const e of x.DialogueEventList||[])events.set(e.DialogueEventID,e);
    });
    /* where a name leads: a step's number, 'end', or '?' where no step waits for it: what follows is then decided elsewhere (the stakes of “Fast & Engines”,
       whose outcomes only events lead to). A step without a word of its own is passed over */
    const end=l=>l.every(x=>IGNORED.has(task(x)))&&l.some(x=>task(x)==='FinishLevelGraph');
    const go=(name,seen=new Set())=>{
      const i=at.get(name);if(i===undefined||seen.has(name))return '?';
      const l=seqs[i];if(end(l))return 'end';
      const rest=l.filter(x=>!IGNORED.has(task(x)));if(rest.length===1&&task(rest[0])==='TriggerCustomString')return go(word(rest[0]),new Set([...seen,name]));
      return i;
    };
    const steps=seqs.map((l,i)=>{
      const s={say:[]};
      for(const x of l){
        const k=task(x);
        if(SAYS.has(k))s.say.push(...(x.SimpleTalkList||[]).map(line));
        else if(k==='PlayRogueOptionTalk')s.ask=[...(s.ask||[]),...(x.OptionList||[]).map(o=>{
          const id=o.RogueOptionID,f=opts.get(id),e=events.get(id),out={id};
          if(f){const d=shown.get(f.DisplayID)||{};if(said(d.OptionTitle))out.title=d.OptionTitle;if(said(d.OptionDesc))out.desc=d.OptionDesc;const v=values(f);if(Object.keys(v).length)out.v=v;
            const sp=f.SpecialOptionID&&special.get(f.SpecialOptionID);if(sp){const p=aeonBy.get(sp.AeonIcon);out.special=p?{name:p.RogueAeonPathName2,icon:sp.AeonIcon}:{icon:sp.AeonIcon}}
            if(!d.OptionDisplayID)out.missing=f.DisplayID}
          else if(o.TalkSentenceID!==undefined){const r=talk.get(o.TalkSentenceID);if(r)out.title=r.TalkSentenceText;else out.missing='sentence '+o.TalkSentenceID;delete out.id}
          else out.missing='choice '+id;
          const t=word({CustomString:o.TriggerCustomString});
          if(t)out.to=go(t);else if(e){if(e.SuccessCustomString)out.to=go(e.SuccessCustomString);if(e.FailureCustomString)out.fail=go(e.FailureCustomString)}
          if(o.DeleteAfterSelection)out.once=true;
          return out})];
        else if(k==='TriggerCustomString')s.to=go(word(x));
        else if(k==='TriggerDialogueEvent'){const e=events.get(x.DialogueEventID);if(e&&e.SuccessCustomString)s.to=go(e.SuccessCustomString)}
        else if(!IGNORED.has(k))unknown.add(k);
      }
      if(!s.ask&&!('to' in s))s.to=l.some(x=>task(x)==='FinishLevelGraph')?'end':'?';
      return s;
    });
    /* outcomes of events that no choice has as its number: which choice leads there is not in the files */
    const asked=new Set(steps.flatMap(s=>(s.ask||[]).map(o=>o.id))),reached=new Set(),walk=i=>{if(typeof i!=='number'||reached.has(i))return;reached.add(i);const s=steps[i];walk(s.to);for(const o of s.ask||[]){walk(o.to);walk(o.fail)}};
    first.forEach(walk);
    const free=[];
    for(const [id,e] of events)if(!asked.has(id))for(const w of [e.SuccessCustomString,e.FailureCustomString])if(w){const i=go(w);if(typeof i==='number'&&!reached.has(i)&&!free.includes(i))free.push(i)}
    free.forEach(walk);
    /* and steps that nothing names */
    const loose=[...at.values()].filter(i=>!reached.has(i)&&typeof go([...at].find(x=>x[1]===i)[0])==='number');loose.forEach(walk);
    /* only the steps that are reached, numbered anew */
    const no=new Map([...reached].sort((x,y)=>x-y).map((i,n)=>[i,n])),to=x=>typeof x==='number'?no.get(x):x;
    const pic=(seqs[first[0]]||[]).find(x=>task(x)==='ShowRogueTalkBg');
    return {file:stem((act||'').trim()),options:q?stem(options.trim()):undefined,start:first.map(to),free:free.length?free.map(to):undefined,loose:loose.length?loose.map(to):undefined,bg:pic&&pic.TalkBgID,unknown:unknown.size?[...unknown]:undefined,
      steps:[...no.keys()].map(i=>{const s=steps[i],o={say:s.say};if(s.ask)o.ask=s.ask.map(x=>({...x,...('to' in x?{to:to(x.to)}:{}),...('fail' in x?{fail:to(x.fail)}:{})}));if('to' in s)o.to=to(s.to);return o})};
  };
}
/* the file of a dialogue or of its choices, by its path in the game (S.graphs, indexer.js), else by its name, which no two of them share */
const graphOf=p=>{const q=(p||'').trim();if(!q)return undefined;const d=S.graphs.get(q)||S.graphs.get(stem(q));if(!d)absent.files.add(q);return d};

/* ----- modes ----- */
function modesOf(warn){
  const types=rows('RogueHandBookEventType').filter(r=>r.RogueHandBookEventType>1),title=new Map(rows('RogueCommonModeTitle').map(r=>[r.SubMode,r.TitleTextmapID])),out=[];
  for(const r of types){
    const m=OWN_MODES.find(x=>x[1]===r.RogueHandBookEventType);
    if(!m)warn.push('a mode the site does not know: '+r.RogueHandBookEventType+' '+(text(r.RogueEventTypeTitle)||'')+' (RogueHandBookEventType); only its Curios and Occurrences are shown');
    out.push({key:m?m[0]:'m'+r.RogueHandBookEventType,type:r.RogueHandBookEventType,name:m&&title.get(m[2])||r.RogueEventTypeTitle,long:r.RogueEventTypeTitle,icon:r.TypeIcon,rows:[r,...rows('RogueCommonModeTitle').filter(x=>m&&x.SubMode===m[2])]});
  }
  /* the seasons of Divergent Universe: the ActivityPanel of the activity that has one of the season's modules */
  const panel=new Map(rows('ActivityPanel').map(r=>[r.PanelID,r])),seasons=[...new Set(rows('RogueTournModule').map(r=>r.MainTournID))].sort((a,b)=>b-a);
  const du=seasons.map(n=>{
    const mods=rows('RogueTournModule').filter(r=>r.MainTournID===n),own=new Set(mods.map(r=>r.ActivityModuleID)),a=rows('ActivityConfig').find(r=>(r.ActivityModuleIDList||[]).some(x=>own.has(x))&&panel.has(r.ActivityPanelID)),p=a&&panel.get(a.ActivityPanelID);
    if(!p)warn.push('no name found for season '+n+' of Divergent Universe (ActivityConfig, ActivityPanel)');
    return {key:seasonKey(n),season:n,of:title.get('TournRogue'),name:p&&p.TabName,intro:p&&p.IntroDesc,icon:p&&p.TabIcon,panel:p&&stem(p.UIPrefab||''),rows:[...mods,a,p].filter(Boolean)};
  });
  return [...du,...out];
}
/* Which mode a group of IDs is (above): of(id) -> group, lists: [[id, the types its index entry names], …]. A group whose entries leave several
   types open is the one that no other group is */
function groupModes(lists,of,modes){
  const open=new Map();for(const [id,types] of lists){const g=of(id);open.set(g,open.has(g)?open.get(g).filter(t=>types.includes(t)):[...types])}
  for(let more=true;more;){more=false;const taken=new Set([...open.values()].filter(l=>l.length===1).map(l=>l[0]));for(const [g,l] of open)if(l.length>1){const left=l.filter(t=>!taken.has(t));if(left.length&&left.length<l.length){open.set(g,left);more=true}}}
  return new Map([...open].filter(([,l])=>l.length===1).map(([g,[t]])=>[g,(modes.find(m=>m.type===t)||{}).key]));
}

/* {modes, entries, warnings, absent} of the section, or null without its tables. An entry: kind, id, modes (keys), tab (its group in the sidebar), order,
   name (a text, or several words as a string where the data has none), stars, icon, and detail, what its page shows:
     texts    [{cap, levels:[{name, text, params, terms}]}], effects first
     lore     the story of a Blessing, Curio, … ({Hash}); a story file with choices is among the parts
     facts    [[label, value]]: a value is a word, a number, {t: text}, {k: kind, id} for an entry, {item, n}, {path}, {element}, {type, n} for a Path
              of the Blessings, {small: …}, or a list of them
     parts    dialogues: {name, sub, npc, progress, story}
     abilities, rows (the table rows, for the raw data), refs (what #{miracle:9258} in the texts stands for) */
/* What of the section the data folder lacks: tables, and files that the tables name ([folder, how many]). undefined with all files of a version. The
   landing page and the build's log say it, as what needs them is left out or incomplete (user, 2026-12-26: "the site does work properly if data from
   SU/DU … is missing right ?") */
function lacksOf(){
  const tables=Object.keys(UNIVERSE_TABLES).filter(t=>!S.tables[t]),n=new Map();
  for(const f of absent.files){const d=f.split('/').slice(0,-1).slice(0,4).join('/')||'?';n.set(d,(n.get(d)||0)+1)}
  return tables.length||n.size?{tables,files:[...n]}:undefined;
}
function universeData(stageAbilities){
  if(!rows('RogueMiracleDisplay').length&&!rows('RogueNPC').length&&!rows('RogueBuff').length&&!rows('RogueTournBuff').length)return null;
  absent.files.clear();absent.rows.clear();
  const warn=[],modes=modesOf(warn),out=[],has=k=>modes.some(m=>m.key===k),by=rowsBy,many=(list,f)=>{const m=new Map();for(const r of list){const k=f(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return m};
  /* tabs: the groups, with their name (ours, or a text of the game) and place */
  const tabs=new Map();
  const add=(kind,id,x)=>{
    const tab=x.tab||'all',k=kind+'|'+tab;if(!tabs.has(k))tabs.set(k,{kind,tab,name:x.tabName??TAB[tab]??tab,order:x.tabOrder??(TAB_ORDER.includes(tab)?TAB_ORDER.indexOf(tab):900),n:0});tabs.get(k).n++;
    const e={kind,id,modes:x.modes.filter(has),tab,order:x.order??0,name:x.name,stars:x.stars,icon:x.icon||undefined,kept:keptFrom((x.row||{}).__file),detail:x.detail};out.push(e);return e;
  };
  const readable=k=>{const failed=[],l=columnsOf(k,failed);if(failed.length)warn.push('the columns of '+k+' are not the ones the site knows; its pages are left out ('+failed.join(', ')+')');return l};
  /* the season whose own system some tables are: its panel is named after it (QuestRogueTournTitanPanel, QuestRogueTournPersonaPanel) */
  const seasonOf=w=>{const m=modes.find(x=>(x.panel||'').includes(w));if(!m)warn.push('no season of Divergent Universe has a panel named after '+w+'; what belongs to it is shown without a mode');return m?m.key:'none'};
  const table=r=>stem((r||{}).__file||''),shown=l=>l.filter(Boolean).map(r=>[table(r.raw||r),r.raw||r]);

  /* the abilities that stage buffs name; levels: the names of the levels, where a buff has several and they do not all name the same */
  const abilitiesOf=(list,levels)=>{const all=stageAbilities(list);return all&&all.map(a=>{const at=levels?levels.filter((n,i)=>(list[i]||{}).InBattleBindingKey===a.name):[];return {...a,buffs:[...new Set(a.buffs)],of:levels&&at.length<levels.length?at.join(', '):undefined}})};
  /* what the index does not have: that is only known with its table */
  const notIn=t=>rows(t).length?{tab:'other',facts:[['In the game’s index','No']]}:{tab:'noindex',facts:[['In the game’s index','Not known: '+t+' is not in the data folder']]};
  /* ----- Blessings ----- */
  const buffsIn=t=>noting(t,'ID',many(rows('abilityParams').filter(r=>stem(r.__file)===t),r=>r.ID)),buffRows=buffsIn('RogueMazeBuff'),magicRows=buffsIn('RogueMagicMazeBuff'),lv=r=>r.Lv??1,buffAt=(id,n)=>{const l=buffRows.get(id)||[];return l.find(r=>lv(r)===n)||l[0]};
  const STARS={Common:1,Rare:2,Legendary:3},sortOf=new Map(['RogueNousAeon','RogueDLCAeon','RogueAeon'].flatMap(rows).map(r=>[r.RogueBuffType,r.Sort])),pathOrder=t=>sortOf.get(t)??90+t%100;
  const ofPath=t=>({tab:'type'+t,tabName:(typeRow.get(t)||{}).RogueBuffTypeSubTitle||'Path '+t,tabOrder:pathOrder(t)});
  const typeRow=new Map([...rows('RogueTournBuffType'),...rows('RogueBuffType')].map(r=>[r.RogueBuffType,r]));
  /* levels: a Blessing's rows, by level; the second is the enhanced one */
  const blessing=(kind,levels,x)=>{
    const l=[...levels].sort((a,b)=>a.MazeBuffLevel-b.MazeBuffLevel),b=l.map(r=>buffAt(r.MazeBuffID,r.MazeBuffLevel)),r=l[0];if(!b[0])return null;
    const text=(cap,f)=>({cap,levels:l.map((r,i)=>({name:i?'Enhanced':l.length>1?'Normal':undefined,text:(b[i]||{})[f],params:nums((b[i]||{}).ParamList),terms:(r.ExtraEffectIDList||[]).length?r.ExtraEffectIDList:undefined}))});
    return add(kind,r.MazeBuffID,{modes:x.modes,tab:x.tab,tabName:x.tabName,tabOrder:x.tabOrder,order:x.order,name:b[0].BuffName,stars:x.stars,icon:b[0].BuffIcon,row:r,detail:{texts:[text('Effect','BuffDesc'),...(said(b[0].BuffSimpleDesc)?[{...text('Short description','BuffSimpleDesc'),short:true}]:[])],
      facts:x.facts,abilities:abilitiesOf(b,l.length>1?l.map((r,i)=>i?'Enhanced':'Normal'):undefined),rows:[...shown(l),...shown([...new Set(b)])]}});
  };
  {
    const paths=(kind)=>new Set(rows(kind).map(r=>r.RogueBuffType)),of=[['su',paths('RogueAeon')],['sd',paths('RogueDLCAeon')],['gg',paths('RogueNousAeon')]];
    const base=many(rows('RogueBuff'),r=>r.MazeBuffID),byTag=many(rows('RogueBuff'),r=>r.RogueBuffTag),groups=new Map(readable('RogueBuffGroup').map(r=>[r.id,r.tags||[]])),inGroup=g=>(groups.get(g)||[]).flatMap(t=>byTag.get(t)||[]).map(r=>r.MazeBuffID);
    for(const l of base.values()){const r=l[0];if(r.BattleEventBuffType||!r.IsShow||!STARS[r.RogueBuffCategory])continue;
      blessing('blessing',l,{modes:of.filter(([,p])=>p.has(r.RogueBuffType)).map(x=>x[0]),...ofPath(r.RogueBuffType),order:pathOrder(r.RogueBuffType)*1000-STARS[r.RogueBuffCategory]*100,stars:STARS[r.RogueBuffCategory],
        facts:[['Path',{type:r.RogueBuffType}],['Rarity',[STARS[r.RogueBuffCategory]+'★',{small:r.RogueBuffCategory}]]]})}
    /* Path Resonances, their Formations, and the Interplays of two Paths: the groups the Paths of each mode name */
    const RES={resonance:'Path Resonance',formation:'Resonance Formation',interplay:'Resonance Interplay'},aeon=new Map([...rows('RogueDLCAeon'),...rows('RogueNousAeon'),...rows('RogueAeon')].map(r=>[r.AeonID,r]));
    const found=new Map(),put=(id,mode,tab,facts,order)=>{if(!found.has(id))found.set(id,{modes:[],tab,facts,order});const x=found.get(id);if(!x.modes.includes(mode))x.modes.push(mode)};
    for(const [mode,kind,cross] of [['su','RogueAeon'],['sd','RogueDLCAeon','RogueDLCAeonCross'],['gg','RogueNousAeon','RogueNousAeonCross']]){
      for(const a of rows(kind)){
        for(const id of inGroup(a.BattleEventBuffGroup))put(id,mode,'resonance',[['Path',{type:a.RogueBuffType}]],a.Sort);
        for(const id of inGroup(a.BattleEventEnhanceBuffGroup))put(id,mode,'formation',[['Path',{type:a.RogueBuffType}]],a.Sort);
      }
      for(const c of cross?rows(cross):[]){const p=[aeon.get(c.MainAeonID),aeon.get(c.SubAeonID)];
        for(const id of inGroup(c.BuffGroup))put(id,mode,'interplay',[['Paths',p.map((a,i)=>a?{type:a.RogueBuffType,n:i?c.SubAeonNum:c.MainAeonNum}:'Path '+(i?c.SubAeonID:c.MainAeonID))]],(p[0]||{}).Sort)}
    }
    for(const [id,x] of found)blessing('resonance',base.get(id)||[],{modes:x.modes,tab:x.tab,order:(x.order||0)*10,facts:[['Kind',RES[x.tab]],...x.facts]});
    const left=[...base.values()].filter(l=>l[0].BattleEventBuffType&&!found.has(l[0].MazeBuffID)).length;if(left)warn.push(left+' Path Resonances are in no mode’s groups and left out');
  }
  {
    /* the seasons whose pools (RogueTournBuffGroup with a TournMode) list a Blessing: by its tag, also through other groups */
    const groups=new Map(rows('RogueTournBuffGroup').map(r=>[r.RogueBuffGroupID,r])),seasons=new Map(),expand=(id,seen)=>{const g=groups.get(id);if(!g)return [id];if(seen.has(id))return [];seen.add(id);return (g.RogueBuffDrop||[]).flatMap(x=>expand(x,seen))};
    for(const g of groups.values()){const m=ofTourn(g.TournMode);if(m)for(const t of (g.RogueBuffDrop||[]).flatMap(x=>expand(x,new Set([g.RogueBuffGroupID])))){if(!seasons.has(t))seasons.set(t,new Set());seasons.get(t).add(m)}}
    let left=0;
    for(const l of many(rows('RogueTournBuff'),r=>r.MazeBuffID).values()){const r=l[0],m=[...new Set(l.flatMap(x=>[...(seasons.get(x.RogueBuffTag)||[])]))];if(!m.length)left++;
      blessing('blessing',l,{modes:m,...ofPath(r.RogueBuffType),order:pathOrder(r.RogueBuffType)*1000-(STARS[r.RogueBuffCategory]||0)*100,stars:STARS[r.RogueBuffCategory],
        facts:[['Path',{type:r.RogueBuffType}],['Rarity',[STARS[r.RogueBuffCategory]+'★',{small:r.RogueBuffCategory}]],...(r.IsInHandbook?[]:[['In the game’s index','No']])]})}
    if(left)warn.push(left+' Blessings of Divergent Universe are in no season’s pools');
  }

  /* ----- Equations ----- */
  const read=storyReader();
  {
    const display=by('RogueTournFormulaDisplay','FormulaDisplayID'),icons=by('RogueTournFormulaAeonIcon','BuffTypeID'),LEVEL={Rare:1,Epic:2,Legendary:3};
    for(const r of rows('RogueTournFormula')){
      const b=buffAt(r.MazeBuffID,1),d=display.get(r.FormulaDisplayID),m=ofTourn(r.TournMode),i=icons.get(r.MainBuffTypeID)||{},echo=r.FormulaCategory==='PathEcho',stars=LEVEL[r.FormulaCategory];if(!b)continue;
      if(!echo&&!stars)warn.push('an Equation of a kind the site does not know: '+r.FormulaID+' '+r.FormulaCategory);
      const needs=[{type:r.MainBuffTypeID,n:r.MainBuffNum},...(r.SubBuffTypeID?[{type:r.SubBuffTypeID,n:r.SubBuffNum}]:[])],story=r.FormulaStoryJson?read(r.FormulaStoryJson):null;
      const effect=(cap,text)=>({cap,levels:[{text,params:nums(b.ParamList),terms:d&&(d.ExtraEffect||[]).length?d.ExtraEffect:undefined}]});
      add('equation',r.FormulaID,{modes:m?[m]:[],tab:echo?'echo':stars?'stars'+stars:r.FormulaCategory||'–',order:(echo?0:-(stars||0)*1e4)+pathOrder(r.MainBuffTypeID)*100+pathOrder(r.SubBuffTypeID||0)%100,stars,name:b.BuffName,icon:echo?i.UltraFormulaIcon:i.FormulaIcon,row:r,
        detail:{texts:[effect('Effect',b.BuffDesc),...(said(b.BuffSimpleDesc)?[{...effect('Short description',b.BuffSimpleDesc),short:true}]:[])],
          lore:d&&said(d.FormulaStory)?d.FormulaStory:undefined,needs,facts:[['Kind',echo?'Boundary Equation':[(stars||'?')+'★',{small:r.FormulaCategory}]],...(r.IsInHandbook?[]:[['In the game’s index','No']])],
          parts:story?[{story}]:undefined,abilities:abilitiesOf([b]),rows:shown([r,b,d])}});
    }
  }

  /* ----- Curios ----- */
  {
    const display=rowsBy(['RogueTournMiracleDisplay','RogueMiracleDisplay'],'MiracleDisplayID'),effect=by('RogueMiracleEffect','MiracleEffectID'),index=by('RogueHandbookMiracle','MiracleHandbookID'),tournIndex=by('RogueTournHandbookMiracle','HandbookMiracleID');
    const list=[...rows('RogueMiracle'),...rows('RogueMagicMiracle')],group=id=>Math.floor(id/1000),modeOf=groupModes(list.filter(r=>index.has(r.UnlockHandbookMiracleID)).map(r=>[r.MiracleID,index.get(r.UnlockHandbookMiracleID).MiracleTypeList||[]]),group,modes);
    /* an effect's texts, with the terms that RogueMiracleEffectDisplay lists for it under the same ID: six of its 769 rows in 4.8 have some, all of Weighted
       Curios. That table's own texts are not in the TextMap */
    const listed=by('RogueMiracleEffectDisplay','MiracleEffectDisplayID');
    const effectText=(r,e)=>{const l=((e&&listed.get(e.MiracleEffectID))||{}).ExtraEffect||[],terms=l.length?l:undefined,params=nums(e&&e.ParamList);
      return [{cap:'Effect',levels:[{text:e&&e.MiracleDesc,params,terms}]},...(e&&said(e.MiracleDynamicHint)?[{cap:'Shown during a run',levels:[{text:e.MiracleDynamicHint,params,terms}]}]:[])]};
    /* the rows of one index entry in one mode are versions of one Curio: one page */
    const make=(kind,l,x)=>{
      const v=l.map(r=>{const d=display.get(r.MiracleDisplayID),e=effect.get(r.MiracleEffectID??r.MiracleEffectDisplayID);return {r,d,e}}).filter(y=>y.d&&said(y.d.MiracleName));if(!v.length)return;
      const {r,d,e}=v[0];
      add(kind,r.MiracleID,{modes:x.modes,tab:x.tab,order:x.order,stars:x.stars,name:d.MiracleName,icon:d.MiracleIconPath,row:r,detail:{texts:effectText(r,e),lore:said(d.MiracleBGDesc)?d.MiracleBGDesc:undefined,facts:x.facts,
        versions:v.length>1?v.map(y=>({id:y.r.MiracleID,name:y.d.MiracleName,icon:y.d.MiracleIconPath,texts:effectText(y.r,y.e),lore:y.d.MiracleBGDesc&&val(y.d.MiracleBGDesc)!==val(d.MiracleBGDesc)&&said(y.d.MiracleBGDesc)?y.d.MiracleBGDesc:undefined})):undefined,
        rows:shown([...v.map(y=>y.r),...new Set([...v.map(y=>y.d),...v.map(y=>y.e)]),x.index])}});
    };
    const nameless=[];
    for(const l of many(list,r=>r.UnlockHandbookMiracleID&&index.has(r.UnlockHandbookMiracleID)?modeOf.get(group(r.MiracleID))+'|'+r.UnlockHandbookMiracleID:'own|'+r.MiracleID).values()){
      const r=l[0],m=modeOf.get(group(r.MiracleID)),i=index.get(r.UnlockHandbookMiracleID),no=notIn('RogueHandbookMiracle');
      if(!said((display.get(r.MiracleDisplayID)||{}).MiracleName)){nameless.push(r.MiracleID);continue}
      make('curio',l,{modes:m?[m]:[],tab:i?'all':no.tab,order:i?-i.Order:1e6+r.MiracleID,index:i,facts:i?[['Entry of the game’s index',i.MiracleHandbookID]]:no.facts});
    }
    const chars=by('RogueTournHexAvatarBaseType','MiracleID'),fact=x=>[...((x.AvatarType||[]).length?[['Path of characters',x.AvatarType.map(p=>({path:p}))]]:[]),...((x.AvatarDamageType||[]).length?[['Type of characters',x.AvatarDamageType.map(p=>({element:p}))]]:[])];
    for(const l of many(rows('RogueTournMiracle'),r=>r.TournMode+'|'+(r.HandbookMiracleID&&tournIndex.has(r.HandbookMiracleID)?r.HandbookMiracleID:'own'+r.MiracleID)).values()){
      const r=l[0],m=ofTourn(r.TournMode),i=tournIndex.get(r.HandbookMiracleID),w=chars.get(r.MiracleID),stars=STARS[r.MiracleCategory],c=r.MiracleCategory;
      const no=notIn('RogueTournHandbookMiracle'),facts=i?[['Entry of the game’s index',r.HandbookMiracleID]]:no.facts;
      if(w)make('weighted',l,{modes:m?[m]:[],order:r.MiracleID,index:i,facts:[...fact(w),...facts]});
      else make('curio',l,{modes:m?[m]:[],tab:!i?no.tab:stars?'stars'+stars:c==='Negative'?'negative':'more',order:r.MiracleID,stars,index:i,facts:[['Rarity',stars?[stars+'★',{small:c}]:c||'–'],...facts]});
    }
    /* since Season 3 the Weighted Curios are a table of their own; their effect is a stage buff's text (MazeBuff) */
    const hexShown=by('RogueTournHexDisplay','HexDisplayID'),stageBuff=by('stageBuff','ID');
    for(const r of rows('RogueTournHex')){const d=hexShown.get(r.DisplayID),b=stageBuff.get(r.MazeBuffID),m=ofTourn(r.TournMode);if(!d)continue;
      add('weighted',r.HexID,{modes:m?[m]:[],order:r.HexID,name:d.Name,icon:d.IconPath,row:r,detail:{texts:[{cap:'Effect',levels:[{text:b&&b.BuffDesc,params:nums(b&&b.ParamList),terms:(r.ExtraEffect||[]).length?r.ExtraEffect:undefined}]}],lore:said(d.BgDesc)?d.BgDesc:undefined,facts:fact(r),abilities:b?abilitiesOf([b]):undefined,rows:shown([r,d,b])}})}
  }

  /* ----- Occurrences ----- */
  {
    const npcs=rowsBy(['RogueNPC','RogueMagicNPC','RogueTournNPC'],'RogueNPCID'),names=by('RogueTalkNameConfig','TalkNameID'),images=by('RogueImage','ImageID'),group=id=>id<1e5?0:id<1e6?Math.floor(id/1e5):'long';
    /* the items of UnlockNPCProgressIDList have scrambled names, in each version's file its own: the number of an occurrence, and which of its dialogues
       where it is not the first */
    const refs=all=>{const idOf=new Map([...byFile(all)].map(([file,list])=>{const keys=new Map();for(const r of list)for(const x of r.UnlockNPCProgressIDList||[])for(const [k,v] of Object.entries(x))keys.set(k,(keys.get(k)||0)+(npcs.has(v)?1:0));
        return [file,([...keys].sort((a,b)=>b[1]-a[1]).find(x=>x[1])||[])[0]]}));
      return r=>{const id=idOf.get(r.__file);return id===undefined?[]:(r.UnlockNPCProgressIDList||[]).map(x=>({npc:x[id],progress:Object.entries(x).filter(([k])=>k!==id).map(x=>x[1])[0]}))}};
    const index=rows('RogueHandBookEvent'),tourn=rows('RogueTournHandBookEvent'),inIndex=refs(index),inTourn=refs(tourn);
    const modeOf=groupModes(index.flatMap(r=>inIndex(r).map(x=>[x.npc,r.EventTypeList||[]])),group,modes);
    /* Divergent Universe: the season most of the group's dialogues are filed under */
    const folders=new Map();for(const r of rows('RogueTournNPC'))for(const d of ((graphOf(r.NPCJsonPath)||{}).DialogueList||[])){const n=/\/RogueEventTourn(\d+)\//.exec(d.DialoguePath||'');if(n){const g=group(r.RogueNPCID),m=folders.get(g)||new Map();folders.set(g,m.set(n[1],(m.get(n[1])||0)+1))}}
    for(const [g,m] of folders)modeOf.set(g,seasonKey(+[...m].sort((a,b)=>b[1]-a[1])[0][0]));
    const dialogues=id=>{const r=npcs.get(id),f=r&&graphOf(r.NPCJsonPath);return ((f||{}).DialogueList||[]).map(d=>({npc:id,progress:d.DialogueProgress,row:r,d}))};
    const part=x=>{const n=names.get(x.d.TalkNameID);return {npc:x.npc,progress:x.progress,name:n&&said(n.Name)?n.Name:undefined,sub:n&&said(n.SubName)?n.SubName:undefined,story:read(x.d.DialoguePath,x.d.OptionPath)}};
    const typeName=by('RogueTournContentDisplay','DisplayID'),types=new Map(),typeKey=t=>{const w=text(t);if(!types.has(w))types.set(w,val(t));return 'type'+types.get(w)},used=new Set(),key=x=>x.npc+'|'+(x.progress??''),made=[];
    const entry=(l,x)=>{const p=l.map(part).filter(y=>y.story);if(!p.length)return null;
      const e=add('occurrence',l[0].progress===undefined?l[0].npc:l[0].npc+'-'+l[0].progress,{...x,row:l[0].row,detail:{parts:p,facts:x.facts,picture:x.picture,rows:[...shown([x.index]),...[...new Set(l.map(y=>y.npc))].map(n=>[table(npcs.get(n)),npcs.get(n)]),
        ...[...new Set(l.map(y=>y.npc))].map(n=>[stem(npcs.get(n).NPCJsonPath.trim())+'.json',graphOf(npcs.get(n).NPCJsonPath)])]}});made.push([e,l[0].npc]);return e};
    for(const [list,find,du] of [[index,inIndex],[tourn,inTourn,true]])for(const r of list){
      /* one page per mode: the occurrences of the entry in it */
      const per=many(find(r).filter(x=>npcs.has(x.npc)),x=>modeOf.get(group(x.npc)));
      for(const [m,l] of per){
        const all=l.flatMap(x=>dialogues(x.npc).filter(d=>d.progress===x.progress));all.forEach(x=>used.add(key(x)));
        const type=du?(typeName.get(r.TypeDisplayID)||{}).DisplayContent:r.EventType,pic=images.get(r.ImageID);
        entry(all,{modes:m?[m]:[],tab:type?typeKey(type):'notype',tabName:type,order:r.Order??r.Priority??r.EventHandbookID,name:r.EventTitle,index:r,picture:pic&&pic.ImagePath,
          facts:[['Type',type?{t:type}:'–'],['Entry of the game’s index',r.EventHandbookID]]});
      }
    }
    /* dialogues of these occurrences that the index leaves out, on the page of the first entry with their occurrence; occurrences that are in no
       index: a page each where they have a name, else only counted */
    const first=new Map();for(const [e,n] of made)if(!first.has(n))first.set(n,e);
    const nameless={};
    for(const id of npcs.keys()){
      const rest=dialogues(id).filter(x=>!used.has(key(x)));if(!rest.length)continue;
      if(first.has(id)){first.get(id).detail.parts.push(...rest.map(part).filter(y=>y.story).map(y=>({...y,extra:true})));continue}
      const m=modeOf.get(group(id)),n=rest.map(x=>names.get(x.d.TalkNameID)).find(n=>n&&said(n.Name));
      if(!n){const t=(graphOf(npcs.get(id).NPCJsonPath)||{}).DialogueType||'';nameless[t]=(nameless[t]||0)+1;continue}
      const pic=images.get(n.ImageID);
      const no=notIn(table(npcs.get(id))==='RogueTournNPC'?'RogueTournHandBookEvent':'RogueHandBookEvent');
      entry(rest,{modes:m?[m]:[],tab:no.tab,order:1e6+id,name:n.Name,picture:pic&&pic.ImagePath,facts:[...(said(n.SubName)?[['Type',{t:n.SubName}]]:[]),...no.facts]});
    }
    for(const x of tabs.values())if(x.kind==='occurrence'&&!['other','noindex','notype'].includes(x.tab))x.order=-x.n;
    if(Object.keys(nameless).length)out.nameless=nameless;
  }

  /* ----- Divergent Universe: Protean Hero ----- */
  const items=itemsByID(),item=l=>(l||[]).map(x=>{const r=items.get(x.ItemID)||{};return {item:x.ItemID,n:x.ItemNum,name:r.ItemName,icon:r.ItemIconPath||undefined}});
  /* the node before one can be on another page */
  const onPage=(k,own,id,level)=>id!==undefined&&id!==own?{afterOf:{k,id,after:' Lv. '+level}}:{};
  const titans=by('RogueTournTitanType','RogueTitanType');
  if(titans.size){
    const titanMode=seasonOf('Titan');
    /* the nodes of all Titans are one chain: before most is one of another Titan */
    const no=[...titans.keys()],ofNode=by('RogueTournTitanTalent','ID'),DAY={Day:'Day',Night:'Night'},talents=many(rows('RogueTournTitanTalent'),r=>r.TitanType),boons=many(rows('RogueTournTitanBless'),r=>r.TitanType);
    for(const r of rows('RogueTournTitanBless')){const b=buffAt(r.MazeBuffID,1),t=titans.get(r.TitanType);if(!b)continue;
      const shows=r.BlessBattleDisplayCategoryList||[],effect=(cap,text)=>({cap,levels:[{text,params:nums(b.ParamList),terms:(r.ExtraEffectIDList||[]).length?r.ExtraEffectIDList:undefined}]});
      add('boon',r.TitanBlessID,{modes:[titanMode],tab:'titan'+r.TitanType,tabName:(t||{}).TitanTitle||'Titan '+r.TitanType,tabOrder:no.indexOf(r.TitanType),order:no.indexOf(r.TitanType)*1000+r.TitanBlessLevel*100,stars:r.TitanBlessLevel,name:b.BuffName,icon:b.BuffIcon||(t||{}).RogueTitanTalentIcon,row:r,
        detail:{texts:[effect('Effect',b.BuffDesc),...(said(b.BuffSimpleDesc)?[{...effect('Short description',b.BuffSimpleDesc),short:true}]:[])],
          facts:[['Titan',{k:'titan',id:r.TitanType}],['Level',r.TitanBlessLevel],...(shows.length?[['Shown in battle for',shows.map(x=>DAY[x]||x).join(', ')]]:[])],abilities:abilitiesOf([b]),rows:shown([r,b])}})}
    for(const [id,r] of titans){
      const l=(talents.get(id)||[]).sort((a,b)=>a.Level-b.Level);
      add('titan',id,{modes:[titanMode],tab:'side'+r.RogueTitanCategory,order:no.indexOf(id),name:r.TitanTitle,icon:r.RogueTitanTalentIcon,row:r,detail:{facts:[['Character',{t:r.CharacterName}],['Side',DAY[r.RogueTitanCategory]||r.RogueTitanCategory]],picture:r.RogueTitanCardIcon,
        links:[['Golden Blood’s Boons',[1,2,3].flatMap(n=>(boons.get(id)||[]).filter(b=>b.TitanBlessLevel===n)).map(b=>({k:'boon',id:b.TitanBlessID}))]],
        nodes:l.map(x=>({id:x.ID,level:x.Level,name:x.TalentTitle,icon:x.TalentIconPath,text:x.TalentDesc,params:nums(x.DescParamList),cost:item(x.Cost),after:x.PreID,...onPage('titan',id,(ofNode.get(x.PreID)||{}).TitanType,(ofNode.get(x.PreID)||{}).Level)})),
        parts:l.filter(x=>x.ActJson).map(x=>({name:said(x.ActTitle)?x.ActTitle:x.TalentTitle,node:x.TalentTitle,story:read(x.ActJson)})).filter(x=>x.story),rows:shown([r,...l])}});
    }
  }

  /* ----- Divergent Universe: Arcadian Chronicles (tables with scrambled columns) ----- */
  if(rows('RoguePersonaStyle').length||rows('RoguePersonaRoomCompType').length){
    const mode=seasonOf('Persona'),rooms=readable('RoguePersonaRoomCompType'),room=new Map(rooms.map(r=>[r.id,r])),beacons=readable('RoguePersonaRoomAttribute'),preset=new Map(readable('RoguePersonaRoomPreset').map(r=>[r.id,r]));
    const hidden=new Set((((rows('RoguePersonaConstClient').find(r=>r.ConstValueName==='RogueTournPersona_CantViewStyleIDList')||{}).Value||{}).ArrayValue||[]).map(x=>x.IntValue)),styles=readable('RoguePersonaStyle'),gifts=readable('RoguePersonaStyleGift');
    const effect=(cap,t,p)=>said(t)?[{cap,levels:[{text:t,params:nums(p)}]}]:[];
    for(const s of styles){
      const start=many((s.rooms||[]).map(id=>preset.get(id)||{id}),x=>x.id);
      add('mask',s.id,{modes:[mode],tab:hidden.has(s.id)?'hidden':'all',order:s.order,name:s.name,icon:s.icon,row:s.raw,detail:{texts:[...effect('Short description',s.short,s.params),...effect('Effect',s.effect,s.params),...effect('Effect',s.effect2,s.params)],lore:said(s.lore)?s.lore:undefined,picture:s.picture,
        facts:[...(hidden.has(s.id)?[['In the game','Kept from view (RoguePersonaConstClient, RogueTournPersona_CantViewStyleIDList)']]:[]),
          ...(start.size?[['Domains it starts with',[...start.values()].map(l=>{const p=l[0],r=room.get(p.domain);return r?{k:'domain',id:p.domain,after:(p.level?' Lv. '+p.level:'')+((p.beacons||[]).length?' with Beacons '+p.beacons.join(', '):'')+(l.length>1?' ×'+l.length:'')}:'card '+p.id+(l.length>1?' ×'+l.length:'')})]]:[])],
        links:[['Miracles listed for this Mask alone',gifts.filter(g=>(g.masks||[]).length===1&&g.masks[0]===s.id).map(g=>({k:'miracle',id:g.id}))],['Miracles listed for this and other Masks',gifts.filter(g=>(g.masks||[]).length>1&&g.masks.includes(s.id)).map(g=>({k:'miracle',id:g.id}))]],rows:shown([s])}});
    }
    const LEVELS=['Core','Epic','Rare','Common'];
    for(const g of gifts)add('miracle',g.id,{modes:[mode],tab:'gift'+g.rarity,order:(LEVELS.indexOf(g.rarity)+1||9)*1e4+((g.masks||[]).length===1?g.masks[0]:0),name:g.name,icon:g.icon,row:g.raw,detail:{texts:[...effect('Effect',g.effect,g.params),...effect('Its counter',g.counter,g.params)],
      facts:[['Rarity',g.rarity],['Masks it is listed for',(g.masks||[]).length?g.masks.map(id=>({k:'mask',id})):'none (its list is empty)']],rows:shown([g])}});
    for(const r of rooms)add('domain',r.id,{modes:[mode],order:r.id,name:r.name,icon:r.icon,row:r.raw,detail:{texts:[...effect('What it is',r.effect),...effect('Levels',r.levels)],facts:[['Highest level',r.most>=99?'none ('+r.most+')':r.most],['Kind',[r.word,...(r.colour?[{small:r.colour}]:[])]]],
      links:[['Masks that start with it',styles.filter(s=>!hidden.has(s.id)&&(s.rooms||[]).some(id=>(preset.get(id)||{}).domain===r.id)).map(s=>({k:'mask',id:s.id}))]],rows:shown([r])}});
    for(const b of beacons)add('beacon',b.id,{modes:[mode],tab:'beacon'+b.type,order:b.id,name:b.name,icon:b.icon,row:b.raw,detail:{texts:effect('Effect',b.effect,b.params),facts:[['Kind',b.type]],rows:shown([b])}});
    const groups=new Map(readable('RoguePersonaTalentGroup').map(r=>[r.id,r])),ofTalent=new Map(readable('RoguePersonaTalent').map(r=>[r.id,r]));
    for(const [id,l] of many(readable('RoguePersonaTalent'),r=>r.group)){const g=groups.get(id);l.sort((a,b)=>a.level-b.level);
      add('talent',id,{modes:[mode],tab:'all',order:id,name:g&&g.name,icon:g&&g.icon,row:(g||l[0]).raw,detail:{facts:[],nodes:l.map(x=>({id:x.id,level:x.level,name:x.name,icon:x.icon,text:x.effect,params:nums(x.params),cost:item(x.cost),after:x.before,...onPage('talent',id,(ofTalent.get(x.before)||{}).group,(ofTalent.get(x.before)||{}).level)})),
        parts:l.filter(x=>x.file).map(x=>({name:said(x.story)?x.story:x.name,node:x.name,story:read(x.file)})).filter(x=>x.story),rows:shown([g,...l])}})}
  }

  /* ----- Simulated Universe: Unknowable Domain ----- */
  {
    const mode='ud',names=by('RogueMagicScepterDisplay','ScepterID'),units=many(rows('RogueMagicUnit'),r=>r.MagicUnitID),unitShown=by('RogueMagicUnitDisplay','MagicUnitID'),magic=(id,n)=>{const l=magicRows.get(id)||[];return l.find(r=>lv(r)===n)||l[0]};
    /* the field that names a component among the two scrambled ones of a slot that is filled from the start */
    const locked=l=>(l||[]).map(x=>Object.values(x).find(v=>units.has(v))).filter(Boolean);
    const LIMIT={Eject:'Bounce',Spread:'Blast',AOE:'AoE ATK',Concentrate:'Focus'};
    for(const [id,l] of many(rows('RogueMagicScepter'),r=>r.ScepterID)){
      const d=names.get(id);if(!d)continue;l.sort((a,b)=>a.ScepterLevel-b.ScepterLevel);const b=l.map(r=>magic(r.StaffMazeBuffID,r.ScepterLevel)),slots=r=>r.TrenchCount||{};
      add('scepter',id,{modes:[mode],tab:'style'+l[0].StyleType,order:id,name:d.ScepterName,icon:d.ScepterIconPath,row:l[0],detail:{texts:[{cap:'When it attacks',levels:l.map((r,i)=>({name:'Lv. '+r.ScepterLevel,text:d.ScepterTriggerDesc,params:nums((b[i]||{}).ParamList)}))}],lore:said(d.ScepterBGDesc)?d.ScepterBGDesc:undefined,picture:d.ScepterFigurePath,
        facts:[['Style',[TAB['style'+l[0].StyleType]||l[0].StyleType,{small:l[0].StyleType}]],['Attack',[LIMIT[l[0].LimitRangeType]||l[0].LimitRangeType,{small:l[0].LimitRangeType}]],['Component it always has',locked(l[0].LockMagicUnit).map(u=>({k:'component',id:u}))]],
        grid:{head:['Level','Base power','Active slots','Supplementary slots','Passive slots'],rows:l.map(r=>[r.ScepterLevel,val(r.ScepterBasicPower),slots(r).Active||0,slots(r).Attach||0,slots(r).Passive||0])},abilities:abilitiesOf(b,l.map(r=>'Lv. '+r.ScepterLevel)),rows:shown([...l,d,...new Set(b)])}});
    }
    const TYPE={Active:'Active',Attach:'Supplementary',Passive:'Passive'};
    for(const [id,l] of units){
      const d=unitShown.get(id)||{};l.sort((a,b)=>a.MagicUnitLevel-b.MagicUnitLevel);const r=l[0],b=l.map(x=>magic(x.MagicUnitMazeBuffID,x.MagicUnitLevel)),ultra=r.MagicUnitCategory!=='Common';
      const text=(cap,f)=>({cap,levels:l.map((x,i)=>({name:l.length>1?'Lv. '+x.MagicUnitLevel:undefined,text:x[f],params:nums((b[i]||{}).ParamList),terms:(x.ExtraEffectID||[]).length?x.ExtraEffectID:undefined}))});
      /* the 24 Active ones have no name in the data; they belong to a Scepter, whose name says which is meant */
      const of=rows('RogueMagicScepter').filter(s=>locked(s.LockMagicUnit).includes(id)),owner=of.length&&names.get(of[0].ScepterID);
      add('component',id,{modes:[mode],tab:'unit'+(ultra?r.MagicUnitCategory:r.MagicUnitType),order:id,name:said(d.MagicUnitName)?d.MagicUnitName:owner?{of:owner.ScepterName,after:' (Active)'}:undefined,icon:d.MagicUnitIcon,row:r,detail:{texts:[text('Effect','MagicUnitDesc'),...(said(r.MagicUnitSimpleDesc)?[{...text('Short description','MagicUnitSimpleDesc'),short:true}]:[])],
        facts:[['Kind',[TYPE[r.MagicUnitType]||r.MagicUnitType,{small:r.MagicUnitCategory==='Common'?r.MagicUnitType:r.MagicUnitCategory+' '+r.MagicUnitType}]],...(of.length?[['Scepter that always has it',[...new Set(of.map(s=>s.ScepterID))].map(s=>({k:'scepter',id:s}))]]:[]),...(l.some(x=>x.UnitBasicPower)?[['Base power it adds',l.map(x=>Number(val(x.UnitBasicPower))||0).join(' / ')]]:[])],abilities:abilitiesOf(b,l.map(x=>'Lv. '+x.MagicUnitLevel)),rows:shown([...l,d.MagicUnitID?d:null,...new Set(b)])}});
    }
  }

  /* ----- the dice of Swarm Disaster and of Gold and Gears ----- */
  const effectOf=(cap,t,p,terms)=>said(t)?[{cap,levels:[{text:t,params:nums(p),terms:(terms||[]).length?terms:undefined}]}]:[];
  {
    const aeonOfDie=new Map(rows('RogueDLCAeon').map(r=>[r.AeonDiceID,r])),faces=many(rows('RogueDLCAeonDiceSurface'),r=>r.AeonDiceID);
    for(const r of rows('RogueDLCAeonDice')){const a=aeonOfDie.get(r.AeonDiceID),p=a&&typeRow.get(a.RogueBuffType);
      add('die',r.AeonDiceID,{modes:['sd'],order:a?a.Sort:r.AeonDiceID,name:p?{before:'Audience Die: ',of:p.RogueBuffTypeSubTitle}:undefined,icon:r.DiceIcon,row:r,detail:{texts:[...effectOf('Effect',r.DiceShortDesc,r.DescParam,r.ExtraEffect),...effectOf('At the start',r.DiceStartEffectDesc,r.StartDescParam,r.ExtraEffect)],
        facts:a?[['Path',{type:a.RogueBuffType}]]:[],links:[['Its faces',[...(faces.get(r.AeonDiceID)||[])].sort((x,y)=>x.Sort-y.Sort).map(f=>({k:'face',id:f.AeonSurfaceDiceID}))]],rows:shown([r,a])}})}
    for(const r of rows('RogueDLCAeonDiceSurface'))add('face',r.AeonSurfaceDiceID,{modes:['sd'],tab:'die'+r.AeonDiceID,tabName:(typeRow.get((aeonOfDie.get(r.AeonDiceID)||{}).RogueBuffType)||{}).RogueBuffTypeSubTitle||'Die '+r.AeonDiceID,tabOrder:(aeonOfDie.get(r.AeonDiceID)||{}).Sort,order:r.AeonDiceID*100+r.Sort,stars:r.Rarity,name:r.DiceSurfaceName,icon:r.DiceSurfaceIcon,row:r,detail:{texts:effectOf('Effect',r.DiceSurfaceDesc,r.DescParam,r.ExtraEffect),
      facts:[['Die',{k:'die',id:r.AeonDiceID}],['Rarity',r.Rarity+'★']],rows:shown([r])}});
    /* the names of the lists of terms don't say so, but they belong to the texts in this order: only the last has “Path Boost”, which only the third text underlines */
    const tag=by('RogueNousDiceBranchTag','TagID'),values=many(rows('RogueNousDiceBranchValue'),r=>r.BranchID),nous=by('RogueNousAeon','AeonID');
    for(const r of rows('RogueNousDiceBranch')){
      const t=tag.get(r.BranchTag),n=x=>({k:'face',id:x});
      add('die',r.BranchID,{modes:['gg'],tab:'branch'+r.BranchTag,tabName:t&&t.BranchTagName||'Kind '+r.BranchTag,tabOrder:r.BranchTag,order:r.BranchID,name:r.BranchName,icon:r.BranchIcon,row:r,detail:{texts:[...effectOf('Initial effect',r.EffectDescParam1,r.ParamValue1,r.EffectExtraDesc),...effectOf('Passive effect',r.EffectDescParam2,r.ParamValue2,r.ExtraDesc),...effectOf('With it',r.EffectDescParam3,r.ParamValue3,r.PassiveEffectExtraDesc)],
        lore:said(r.BranchIntroduction)?r.BranchIntroduction:undefined,facts:[...(t?[['Kind',{t:t.BranchTagName}]]:[]),['Faces it starts with',[r.DefaultUltraSurface,...(r.DefaultCommonSurfaceList||[])].filter(Boolean).map(n)],['Faces the game suggests',(r.SuggestiveSurfaceList||[]).map(n)]],
        table:{head:['Path','Path Boost'],rows:(values.get(r.BranchID)||[]).map(v=>[{type:(nous.get(v.AeonID)||{}).RogueBuffType},{text:v.BranchEffectDesc,params:nums(v.ParamList)}])},rows:shown([r,t,...(values.get(r.BranchID)||[])])}});
    }
    for(const r of rows('RogueNousDiceSurface')){const all=rows('RogueNousDiceBranch').length,l=r.BranchLimitaion||[];
      add('face',r.SurfaceID,{modes:['gg'],tab:'rarity'+r.Rarity,order:r.Sort,stars:r.Rarity,name:r.SurfaceName,icon:r.Icon,row:r,detail:{texts:effectOf('Effect',r.SurfaceDesc,r.DescParam,r.ExtraDesc),
        facts:[['Rarity',r.Rarity+'★'],['Dice it fits',l.length===all||!l.length?'all':l.map(x=>({k:'die',id:x}))],['Slots it fits',(r.SlotList||[]).length===6?'all six':(r.SlotList||[]).join(', ')]],rows:shown([r])}})}
  }

  /* ----- what a mode's own ability tree gives ----- */
  {
    /* one page per tree: a mode's, in Swarm Disaster one for each Path */
    const tree=(id,mode,list,x)=>{if(!list.length)return;
      add('talent',id,{modes:[mode],tab:'all',order:x.order??0,name:x.name,icon:x.icon,row:list[0],detail:{facts:x.facts||[],nodes:list.map(r=>({id:r.TalentID??r.AeonTalentID,name:r.EffectTitle,tag:r.EffectTag,icon:r.Icon||r.TalentIcon,text:r.EffectDesc,params:nums(r.EffectDescParamList),cost:item(r.Cost),next:r.NextTalentIDList,points:r.UnlockAeonDimensionPoint,important:r.IsImportant||undefined})),rows:shown(list)}})};
    const title=k=>(modes.find(m=>m.key===k)||{}).name;
    tree('su','su',rows('RogueTalent'),{name:title('su')});tree('gg','gg',rows('RogueNousTalent'),{name:title('gg')});
    /* the tree of Divergent Universe has no season: it is on the page of every one */
    if(rows('RogueTournPermanentTalent').length){const all=modes.filter(m=>m.season).map(m=>m.key);tree('du',all[0],rows('RogueTournPermanentTalent'),{name:(modes.find(m=>m.season)||{}).of,facts:[['Season','No season is named in its table (RogueTournPermanentTalent)']]});const e=out[out.length-1];e.modes=all}
    for(const [d,l] of many(rows('RogueDLCAeonTalent'),r=>r.AeonDimensionID)){const x=rows('RogueDLCAeonDimension').find(r=>r.AeonDimensionID===d);tree('sd-'+d,'sd',l.sort((a,b)=>a.UnlockAeonDimensionPoint-b.UnlockAeonDimensionPoint),{name:x&&x.PlayShortDesc,icon:x&&x.DimensionIcon,order:d,facts:x?[['Points',x.AeonDimensionMaxPoint+' at most']]:[]})}
    const words=by('RogueMagicContentDisplay','DisplayID'),number=l=>(l||[]).map(x=>Number(Object.values(x).find(v=>v!==''&&!isNaN(Number(v)))));
    if(rows('RogueMagicTalent').length)add('talent','ud',{modes:['ud'],tab:'all',name:title('ud'),row:rows('RogueMagicTalent')[0],detail:{facts:[],nodes:rows('RogueMagicTalent').map(r=>({id:r.TalentID,level:r.Level,name:(words.get(r.NameDisplayID)||{}).DisplayContent,icon:r.TalentIcon,text:r.EffectDesc,params:number(r.DescParams),cost:item(r.Cost)})),rows:shown(rows('RogueMagicTalent'))}});
  }

  /* what #{room_comp_type:5}, #{miracle:9258} and #{room_attribute:128} in a text name: the entry, for a link */
  const REF={room_comp_type:'domain',miracle:'curio',room_attribute:'beacon'},find=new Map(out.map(e=>[e.kind+':'+e.id,e]));
  for(const e of out){
    const refs={},visit=o=>{if(Array.isArray(o))o.forEach(visit);else if(isObj(o)){if('Hash' in o){for(const m of String(text(o)||'').matchAll(/#\{(\w+):(\d+)\}/g)){const k=REF[m[1]],t=k&&find.get(k+':'+m[2]);if(t)refs[m[1]+':'+m[2]]=[k,t.id,t.name]}}else for(const k in o)visit(o[k])}};
    const {rows:raw,...d}=e.detail;visit(d);if(Object.keys(refs).length)e.detail.refs=refs;
    if(!e.modes.length)e.modes=[];
  }
  const seen=new Set();for(const e of out){const k=e.kind+':'+e.id;if(seen.has(k))warn.push('two entries with one address: '+k);seen.add(k)}
  return {modes,entries:out,tabs:[...tabs.values()].sort((a,b)=>KINDS.indexOf(a.kind)-KINDS.indexOf(b.kind)||a.order-b.order),warnings:warn,nameless:out.nameless,lacks:lacksOf(),absent:{files:[...absent.files],rows:[...absent.rows.values()]},types:Object.fromEntries([...typeRow].map(([k,r])=>[k,{name:r.RogueBuffTypeSubTitle,icon:r.RogueBuffTypeIcon,order:pathOrder(k)}]))};
}

/* ----- the files for the browser ----- */
/* how many entries go into one file: a category's of one mode together, as its table shows them all; occurrences are long, and their table has
   only names */
const PIECE=1000,PIECE_OF={occurrence:8};
/* the texts in a value, once each: what the search finds an entry by */
function textsIn(o,out=new Map()){if(Array.isArray(o))for(const x of o)textsIn(x,out);else if(isObj(o)){if('Hash' in o)out.set(String(o.Hash),o);else for(const k in o)textsIn(o[k],out)}return out}
/* the texts that list terms: [{text, terms}] */
function textsWithTerms(o,out=[]){if(Array.isArray(o))for(const x of o)textsWithTerms(x,out);else if(isObj(o)){if(o.terms&&isObj(o.text)&&'Hash' in o.text)out.push(o);for(const k in o)textsWithTerms(o[k],out)}return out}
/* what goes into universe/… of universeData's entries, in the order the lists show them: {list, index, pieces, raw, words, of} (words: the texts, once
   each; of: which of them each entry has), and kinds: the categories of the newest season, for the home page */
function universeFiles(u){
  const no=new Map(u.modes.map((m,i)=>[m.key,i])),tabNo=new Map(u.tabs.map((t,i)=>[t.kind+'|'+t.tab,i])),first=e=>e.modes.length?Math.min(...e.modes.map(m=>no.get(m))):99;
  const list=[...u.entries].sort((a,b)=>KINDS.indexOf(a.kind)-KINDS.indexOf(b.kind)||first(a)-first(b)||tabNo.get(a.kind+'|'+a.tab)-tabNo.get(b.kind+'|'+b.tab)||a.order-b.order||(a.id>b.id?1:-1));
  const pieces=[],raw=[],where=new Map(),words=new Map();
  for(const e of list){
    const k=e.kind+'|'+first(e),last=pieces[pieces.length-1];if(!last||last.k!==k||last.list.length>=(PIECE_OF[e.kind]||PIECE)){pieces.push({k,list:[]});raw.push([])}
    const p=pieces[pieces.length-1],{rows,...d}=e.detail;where.set(e,[pieces.length-1,p.list.length]);p.list.push(d);raw[raw.length-1].push(rows.map(([t,r])=>[t,own(r)]));
  }
  const index={kinds:KINDS,modes:u.modes.map(m=>({key:m.key,season:m.season,icon:m.icon})),tabs:u.tabs.map(t=>[KINDS.indexOf(t.kind),t.tab]),types:Object.fromEntries(Object.entries(u.types).map(([k,t])=>[k,t.icon])),nameless:u.nameless,lacks:u.lacks,
    kind:list.map(e=>KINDS.indexOf(e.kind)),id:list.map(e=>e.id),mode:list.map(e=>e.modes.reduce((n,m)=>n|1<<no.get(m),0)),tab:list.map(e=>tabNo.get(e.kind+'|'+e.tab)),stars:list.map(e=>e.stars||0),icon:list.map(e=>e.icon||''),
    piece:list.map(e=>where.get(e)[0]),at:list.map(e=>where.get(e)[1]),abilities:list.map(e=>e.detail.abilities?1:0).join(''),kept:Object.fromEntries(list.map((e,i)=>[i,e.kept]).filter(x=>x[1]))};
  const of=list.map(e=>{const {rows,refs,...d}=e.detail;return [...textsIn(d)].map(([k,t])=>{if(!words.has(k))words.set(k,[words.size,t]);return words.get(k)[0]})});
  const newest=u.modes[0]&&u.modes[0].key,kinds=KINDS.filter(k=>list.some(e=>e.kind===k&&e.modes.includes(newest)));
  return {list,index,kinds,pieces:pieces.map(p=>p.list),raw,words:[...words.values()].map(x=>x[1]),of};
}
/* a mode's short and long name; a season whose name can't be found goes by its number */
const modeNames=m=>[seasonName(m)||(m.season?'Season '+m.season:''),gameName(m.season?m.name:m.long)||(m.season?(gameName(m.of)||'Divergent Universe')+', season '+m.season:'')];
/* a name in the current language: a text, words of ours, or both */
const nameOf=x=>!x?'':typeof x==='string'?x:x.of?(gameName(x.of)?(x.before||'')+gameName(x.of)+(x.after||''):''):gameName(x)||'';
const universeNames=(u,files)=>({names:files.list.map(e=>nameOf(e.name)),tabs:u.tabs.map(t=>nameOf(t.name)),modes:u.modes.map(modeNames),types:Object.fromEntries(Object.entries(u.types).map(([k,t])=>[k,gameName(t.name)||''])),intro:Object.fromEntries(u.modes.filter(m=>said(m.intro)).map(m=>[m.key,text(m.intro)]))});
/* "Divergent Universe: Protean Hero" as "Protean Hero"; the others have a short name of their own */
function seasonName(m){
  const name=gameName(m.name)||'',of=m.season&&gameName(m.of);
  return of&&name.startsWith(of)?name.slice(of.length).replace(/^[\s:：•・·‧∙|/~,\-–—]+/,'')||name:name;
}
/* the texts in the order of universeFiles' words, plain */
const universeWords=files=>files.words.map(t=>noTags(text(t)||'').replace(/\{NICKNAME\}/g,'Trailblazer').replace(/\\n/g,' ').replace(/#\d+(\[\w+\])?%?|#\{[^}]*\}/g,'…').replace(/\s+/g,' ').trim());

/* ===== in the browser ===== */
const ALL_MODES='all';
const hasUniverse=()=>!!(getBoot()||{}).universe;
/* the section's entries (remote.js makeUniverse): loaded when they are first asked for */
const uniEnts=()=>hasUniverse()?need('universe'):[];
const uniInfo=()=>{need('universe');return S.uni};
const isUni=e=>!!(e&&e.un);
const uniById=(kind,id)=>uniEnts().find(e=>e.un.kind===kind&&String(e.id)===String(id))||null;
/* the chosen mode; the newest season of Divergent Universe until another is picked */
const uniModes=()=>uniInfo().modes;
const uniMode=()=>{const l=uniModes().map(m=>m.key);return S.uniMode===ALL_MODES||l.includes(S.uniMode)?S.uniMode:l[0]};
const inMode=(e,mode=uniMode())=>mode===ALL_MODES||e.un.modes.includes(mode);
/* the newest season is chosen by none: one place has one entry in the history, however it was reached */
const setUniMode=key=>{S.uniMode=key===uniModes()[0].key?undefined:key};
/* the abilities its stage buffs name: [{name, more (those named after it), buffs, of (levels, if not all)}] */
const uniAbilities=en=>(S.remote?en.un.abilities?pageOf(en).abilities:null:en.un.abilities)||[];
function uniAbilityBasis(en){
  const l=uniAbilities(en),missing=l.filter(a=>a.missing).map(a=>a.name),buffs=[...new Set(l.flatMap(a=>a.buffs))],table=['scepter','component'].includes(en.un.kind)?'RogueMagicMazeBuff':en.un.kind==='weighted'?'MazeBuff':'RogueMazeBuff';
  return 'The abilit'+(l.length>1?'ies':'y')+' that '+(buffs.length>1?'its stage buffs ':'its stage buff ')+buffs.join(', ')+' ('+table+') name'+(buffs.length>1?'':'s')+' (InBattleBindingKey), with those whose names go on from there.'+(missing.length?' Not in the data folder: '+missing.join(', ')+'.':'');
}
/* what an entry's page shows, and the table rows it comes from */
const pageKey=e=>'unipage:'+e.un.piece,rawKey=e=>'uniraw:'+e.un.piece;
const pageOf=e=>need(pageKey(e))[e.un.at],rawOf=e=>need(rawKey(e))[e.un.at];

export {UNI, KIND, KINDS, COLUMNS, universeData, universeFiles, nameOf, seasonName, universeNames, universeWords, textsWithTerms, columnsOf, storyReader, graphOf, ALL_MODES, hasUniverse, uniEnts, uniInfo, isUni, uniById, uniModes, uniMode, setUniMode, inMode, pageKey, rawKey, pageOf, rawOf, uniAbilities, uniAbilityBasis};
