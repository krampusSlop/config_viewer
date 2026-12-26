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
   Light Cones: ItemBGDesc of the item with the Light Cone's ID. Relics: RelicDataInfo (relicPiece), a row per piece.
   And the two short facts that the game shows beside a character's stories, for its Overview: profilesData, below. */
import {S} from './state.js';
import {rows, text, keyText} from './text.js';
import {itemsByID} from './items.js';
import {piecesOf} from './entities.js';
import {need} from './remote.js';

/* ----- made by the build ----- */
const by=(kind,key)=>new Map(rows(kind).map(r=>[r[key],r]));
/* an unlock's ID -> what it says, in the game's words, and what #1 in them stands for (no: the mission's number, where MainMission lacks it) */
function unlockReader(){
  const texts=by('storyUnlockText','UnlockID'),unlocks=by('storyUnlock','UnlockID'),missions=by('mission','MainMissionID');
  return id=>{
    const t=texts.get(id);if(!t)return undefined;
    const c=((unlocks.get(id)||{}).Conditions||[]).find(x=>x.Type==='FinishMainMission'),m=c&&missions.get(Number(c.Param));
    return {text:t.UnlockDesc,mission:m&&m.Name,no:c&&!m?Number(c.Param):undefined};
  };
}
/* returns: entry -> its lore, or null without any */
function loreReader(){
  const groups=(kind,key)=>{const m=new Map();for(const r of rows(kind)){if(!m.has(r[key]))m.set(r[key],[]);m.get(r[key]).push(r)}return m};
  const stories=groups('story','AvatarID'),names=by('storyName','StoryID'),unlock=unlockReader(),paths=by('pathAvatar','AvatarID'),shown=by('pathAtlas','AvatarID'),items=itemsByID();
  const character=id=>{
    const own=stories.get(id)||stories.get((paths.get(id)||{}).BaseAvatarID)||[],ids=(shown.get(id)||{}).StoryIDList||[];
    const list=own.filter(r=>text(r.Story)!==undefined&&(!ids.length||ids.includes(r.StoryID))).sort((a,b)=>(a.SortID??a.StoryID)-(b.SortID??b.StoryID)||a.StoryID-b.StoryID);
    /* the part whose place it takes, directly or as the next version of a later one; its own if that part is not there */
    const at=new Map(list.map(r=>[r.StoryID,r])),first=r=>{for(let x=r,n=0;;n++){const y=at.get(x.ReplaceID);if(!y||n>9)return x;x=y}};
    const part=r=>({text:r.Story,unlock:r.Unlock?unlock(r.Unlock):undefined});
    const parts=list.filter(r=>first(r)===r).map(r=>{const later=list.filter(x=>x!==r&&first(x)===r).map(part);return {name:(names.get(r.StoryID)||{}).StoryName,...part(r),later:later.length?later:undefined}});
    return parts.length?{parts,paths:shown.has(id)||undefined,mixed:paths.has(id)&&!shown.size||undefined}:null;
  };
  const cone=id=>{const r=items.get(id);return r&&r.ItemMainType==='Equipment'&&text(r.ItemBGDesc)!==undefined?{text:r.ItemBGDesc}:null};
  /* a story's title is the piece's name again; one that is not is kept */
  const relics=id=>{
    const list=piecesOf(id).filter(p=>[p.ItemBGDesc,p.BGStoryContent].some(k=>keyText(k)!==undefined))
      .map(p=>({type:p.Type,name:p.RelicName,icon:p.IconPath,text:p.ItemBGDesc,title:keyText(p.BGStoryTitle)!==keyText(p.RelicName)?p.BGStoryTitle:undefined,story:p.BGStoryContent}));
    return list.length?{pieces:list}:null;
  };
  const of={Characters:character,'Light Cones':cone,Relics:relics};
  return e=>Object.hasOwn(of,e.group)?of[e.group](e.id):null;
}
/* The faction and the introduction of each character (user, 2026-12-26: "apart from Voice and Story there is also Faction and a Character Introduction
   … to be displayed in their Overview tab"), all in one file, profiles: character -> {camp, faction, of, later, intro}
     faction   the Name in AvatarCamp of the CampID in AvatarAtlas (undefined if it has none, camp: the CampID). Of a character with several Paths only
               the first version has a row there: the others get its faction, and of is whose it is (MultiplePathAvatarConfig BaseAvatarID)
     later     the factions that it gets during the story, in order, each with what unlocks it: factionChanges. null: that can't be read
     intro     ItemBGDesc of the item with the character's ID, as for Light Cones. For Himeko it is word for word what the game shows there (user) */
function profilesData(){
  const changes=factionChanges(),unlock=unlockReader(),atlas=by('avatarAtlas','AvatarID'),camps=by('avatarCamp','ID'),paths=by('pathAvatar','AvatarID'),items=itemsByID(),out={};
  const shown=t=>text(t)===undefined?undefined:t,name=camp=>shown((camps.get(camp)||{}).Name);
  for(const {id,group} of S.ents)if(group==='Characters'){
    const own=atlas.get(id),of=own?undefined:(paths.get(id)||{}).BaseAvatarID,camp=(own||atlas.get(of)||{}).CampID,item=items.get(id)||{};
    const then=changes&&(changes.get(id)||changes.get(of)||[]).map(c=>({camp:c.camp,faction:name(c.camp),unlock:unlock(c.unlock)}));
    const x={camp,faction:name(camp),of:camp===undefined?undefined:of,later:camp===undefined||then&&!then.length?undefined:then,intro:item.ItemMainType==='AvatarCard'?shown(item.ItemBGDesc):undefined};
    if(x.camp!==undefined||x.intro)out[id]=x;
  }
  return Object.keys(out).length?out:null;
}
/* AtlasAvatarChangeInfo: the factions that characters get during the story (user, 2026-12-26: "Acheron should be Self-Annihilator after you complete some
   trailblaze mission", "Sunday also changes to Astral Express"); 4.8: Acheron, Sunday twice, Ashveil. character -> [{camp, unlock}, …] in the order of the
   table's running number; null if it can't be read. Its columns have scrambled names, which nearly every version changes, so they are told from their values: one has nothing
   but characters, one nothing but factions, one nothing but unlocks (exactly one each in all versions of the table, 2.6 to 4.8). Rows kept from an older
   version have the names of their time, so each file is read by itself */
function factionChanges(){
  const files=new Map(),out=new Map(),ids=(kind,key)=>new Set(rows(kind).map(r=>r[key])),sets=[ids('avatarAtlas','AvatarID'),ids('avatarCamp','ID'),ids('storyUnlock','UnlockID')];
  for(const r of rows('factionChange')){if(!files.has(r.__file))files.set(r.__file,[]);files.get(r.__file).push(r)}
  for(const list of files.values()){
    const fields=[...new Set(list.flatMap(Object.keys))].filter(f=>f!=='__file'),[who,camp,unlock]=sets.map(s=>fields.filter(f=>list.every(r=>s.has(r[f])))).map(l=>l.length===1?l[0]:undefined);
    if(!who||!camp)return null;
    /* the column that is left is a running number */
    const no=fields.find(f=>![who,camp,unlock].includes(f)&&list.every(r=>typeof r[f]==='number'));
    for(const r of list){const l=out.get(r[who])||[];out.set(r[who],l);if(!l.some(x=>x.camp===r[camp]&&x.unlock===r[unlock]))l.push({camp:r[camp],unlock:r[unlock],no:r[no]||0})}
  }
  for(const l of out.values())l.sort((a,b)=>a.no-b.no);
  return out;
}
/* how many entries go into one file: about 8 KB of text each */
const LORE_PIECE={Characters:1,'Light Cones':10,Relics:2};
/* of tables the browser gets, the texts that only the lore shows (the relic pieces' are 390 KB per language) */
const LORE_FIELDS={relicPiece:['ItemBGDesc','BGStoryTitle','BGStoryContent']};

/* ----- in the browser ----- */
const profileOf=en=>(need('profiles')||{})[en.id]||{};
/* its factions: {camp, faction, unlock}, the first one and those it gets later */
const factionsOf=en=>{const {camp,faction,later}=profileOf(en);return camp===undefined?[]:[{camp,faction},...(later||[])]};
const hasLore=en=>!!en.lore,loreKey=en=>'lore:'+en.lore[0],loreOf=en=>need(loreKey(en))[en.lore[1]];

export {loreReader, profilesData, LORE_PIECE, LORE_FIELDS, profileOf, factionsOf, hasLore, loreKey, loreOf};
