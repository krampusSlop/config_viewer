/* Lore: the stories of characters, the text of a Light Cone, and the texts of each piece of a relic set (user, 2026-12-22: "and lore
   to LC/relics, character story to characters", in "a new tab"). Pages: ui/lore.js.
   The build collects it (loreReader), as its tables are of no other use to a page, and writes a few entries to a file: lore/<n>
   (build-data.mjs). An entry that has some says where: en.lore = [file, place in it]; the others have no such tab.
   Tables, by exact name (classify.js LORE_TABLES):
   Characters: StoryAtlas (story: AvatarID, StoryID, Story, Unlock, SortID, ReplaceID), StoryAtlasTextmap (storyName: a part's name by
     StoryID), AtlasUnlockTextmap (storyUnlockText: what unlocks a part, in the game's words: 'Unlocked after completing the Trailblaze
     Mission "#1"') and AtlasUnlockData (storyUnlock: the condition, whose mission's name in MainMission (mission) is that #1).
     The versions of a character with several Paths (March 7th, the Trailblazer) have the stories of the first one
     (MultiplePathAvatarConfig, pathAvatar: BaseAvatarID); MultiplePathAvatarAtlas (pathAtlas: StoryIDList) says which of them
     each one shows. A part with a ReplaceID takes the place of that part once it is unlocked: Acheron's four after "A Walk Among
     the Tombstones", for one. That is concluded from the field's name, the condition, and the parts having the same names.
   Light Cones: ItemBGDesc of the item with the Light Cone's ID. Relics: RelicDataInfo (relicPiece), a row per piece. */
import {rows, text, keyText} from './text.js';
import {itemsByID} from './items.js';
import {need} from './remote.js';

/* ----- made by the build ----- */
/* returns: entry -> its lore, or null without any */
function loreReader(){
  const by=(kind,key)=>new Map(rows(kind).map(r=>[r[key],r])),groups=(kind,key)=>{const m=new Map();for(const r of rows(kind)){if(!m.has(r[key]))m.set(r[key],[]);m.get(r[key]).push(r)}return m};
  const stories=groups('story','AvatarID'),names=by('storyName','StoryID'),unlockTexts=by('storyUnlockText','UnlockID'),unlocks=by('storyUnlock','UnlockID'),missions=by('mission','MainMissionID'),
    paths=by('pathAvatar','AvatarID'),shown=by('pathAtlas','AvatarID'),items=itemsByID(),pieces=groups('relicPiece','SetID');
  /* the game's words, and what #1 in them stands for */
  const unlock=id=>{
    const t=unlockTexts.get(id);if(!t)return undefined;
    const c=((unlocks.get(id)||{}).Conditions||[]).find(x=>x.Type==='FinishMainMission'),m=c&&missions.get(Number(c.Param));
    return {text:t.UnlockDesc,mission:m&&m.Name};
  };
  const character=id=>{
    const own=stories.get(id)||stories.get((paths.get(id)||{}).BaseAvatarID)||[],ids=(shown.get(id)||{}).StoryIDList||[];
    const list=own.filter(r=>text(r.Story)!==undefined&&(!ids.length||ids.includes(r.StoryID))).sort((a,b)=>(a.SortID??a.StoryID)-(b.SortID??b.StoryID)||a.StoryID-b.StoryID);
    /* the part whose place it takes, directly or as the next version of a later one; its own if that part is not there */
    const at=new Map(list.map(r=>[r.StoryID,r])),first=r=>{for(let x=r,n=0;;n++){const y=at.get(x.ReplaceID);if(!y||n>9)return x;x=y}};
    const part=r=>({text:r.Story,unlock:r.Unlock?unlock(r.Unlock):undefined});
    const parts=list.filter(r=>first(r)===r).map(r=>{const later=list.filter(x=>x!==r&&first(x)===r).map(part);return {name:(names.get(r.StoryID)||{}).StoryName,...part(r),later:later.length?later:undefined}});
    return parts.length?{parts,paths:shown.has(id)||undefined}:null;
  };
  const cone=id=>{const r=items.get(id);return r&&r.ItemMainType==='Equipment'&&text(r.ItemBGDesc)!==undefined?{text:r.ItemBGDesc}:null};
  /* a story's title is the piece's name again; one that is not is kept */
  const relics=id=>{
    const seen=new Set(),list=(pieces.get(id)||[]).filter(p=>!seen.has(p.Type)&&seen.add(p.Type)).filter(p=>[p.ItemBGDesc,p.BGStoryContent].some(k=>keyText(k)!==undefined))
      .map(p=>({type:p.Type,name:p.RelicName,icon:p.IconPath,text:p.ItemBGDesc,title:keyText(p.BGStoryTitle)!==keyText(p.RelicName)?p.BGStoryTitle:undefined,story:p.BGStoryContent}));
    return list.length?{pieces:list}:null;
  };
  const of={Characters:character,'Light Cones':cone,Relics:relics};
  return e=>Object.hasOwn(of,e.group)?of[e.group](e.id):null;
}
/* how many entries go into one file: about 8 KB of text each */
const LORE_PIECE={Characters:1,'Light Cones':10,Relics:2};
/* of tables the browser gets, the texts that only the lore shows (the relic pieces' are 390 KB per language) */
const LORE_FIELDS={relicPiece:['ItemBGDesc','BGStoryTitle','BGStoryContent']};

/* ----- in the browser ----- */
const hasLore=en=>!!en.lore,loreKey=en=>'lore:'+en.lore[0],loreOf=en=>need(loreKey(en))[en.lore[1]];

export {loreReader, LORE_PIECE, LORE_FIELDS, hasLore, loreKey, loreOf};
