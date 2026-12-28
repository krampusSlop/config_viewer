/* Currency Wars: pages of the characters' servants, their memosprites (#/cw/servant/ID, the character's ID; user, 2026-12-14:
   "add servants to CW section"). Like the characters' pages: On-Field and Off-Field versions, a star switch where the version
   differs by star, and the tabs Overview, Abilities and Skill text. Model: core/cw.js servantEntities and servantView. Their
   landing page and table: ui/cwmore.js; the links from the characters' pages: ui/cw.js. */
import {S} from '../core/state.js';
import {rows} from '../core/text.js';
import {val, stem} from '../core/decode.js';
import {roleById, roleView, servantView, frontSkillRows, roleLevelNote, seasonOf} from '../core/cw.js';
import {skillRows, levelsOf, pickRow, defaultLevel} from '../core/queries.js';
import {h, fmt} from './dom.js';
import {imgEl} from './images.js';
import {tableData} from './format.js';
import {openEntity} from './text.js';
import {abilitiesTab, levelPicker} from './ability.js';
import {render} from './app.js';
import {AUTO_TABS, isAutoTab, versionAutoplay} from './autoplay.js';
import {hasAutoTabs} from '../core/autoplay.js';
import {offFieldSource, offFieldLacks, VERSION_NAME, versionsText, roleVersion, roleStar, roleSwitches, cwSkillArticles, openVersion, plainText, from} from './cw.js';

function servantPage(en){
  const v=roleVersion(en),star=roleStar(en),perStar=en.cw.own.includes(v),role=roleById(en.id),view=servantView(en,v,star),tab=['abilities','text'].includes(S.tab)||hasAutoTabs(en)&&isAutoTab(S.tab)?S.tab:'overview';
  const head=h('div',{class:'head'}),pic=imgEl(en.icon,en.label,'portrait');if(pic)head.append(pic);
  head.append(h('div',null,h('h2',null,en.label),h('div',{class:'mute small'},'Servant of ',h('button',{class:'link',title:'Currency Wars character '+en.id,onclick:()=>openVersion(role,v,star)},role.label),
    ' · '+(en.cw.versions.length>1?VERSION_NAME[v]:versionsText(en))+' · Season '+seasonOf(en))));
  const tabs=h('div',{class:'tabs',role:'tablist'},[['overview','Overview'],['abilities','Abilities'],['text','Skill text'],...(hasAutoTabs(en)?AUTO_TABS:[])].map(([k,l])=>h('button',{class:tab===k?'on':'',role:'tab','aria-selected':String(tab===k),onclick:()=>{S.tab=k;render()}},l)));
  /* what is on screen, said above the abilities and skills as on the characters' pages */
  const which=VERSION_NAME[v]+' version'+(perStar?', '+star+'-star':', the same at every star')+'.';
  return h('div',null,head,roleSwitches(en,v,tab,perStar),tabs,
    tab==='abilities'?h('div',null,h('p',{class:'small mute'},which),abilitiesTab(view)):tab==='text'?servantText(view,which,perStar):isAutoTab(tab)?versionAutoplay(tab,en,v,star):servantOverview(en,v,role));
}
function servantText(view,which,perStar){
  const back=view.cwv.v==='Back';
  return h('div',null,h('p',{class:'small mute'},which+' '+(back?'Skills BESkillIDList (GridFightBackServant), from GridFightBackBESkillConfig'+offFieldSource()
    :perStar?'Skills SkillOverrideDest and ServantShowSkiilIDList (GridFightServantStar), from GridFightServantSkill, then the normal game’s that it keeps (AvatarServantSkillConfig).'
    :'Its skills in the normal game (AvatarServantConfig SkillIDList, AvatarServantSkillConfig): Currency Wars changes none.')),
    back?[offFieldLacks(),h('p',{class:'small mute'},roleLevelNote(view))]:h('div',{class:'row'},levelPicker(view,levelsOf(skillRows(view)))),...cwSkillArticles(view),
    back?null:h('details',{class:'small mute'},h('summary',null,'Which skill level is used'),roleLevelNote(view)));
}
/* the On-Field servant's Max HP and SPD: a share of its character's (HPInherit, SpeedInherit) plus a fixed amount (HPBase,
   SpeedBase). "#5" is parameter 5 of the character's skill named beside it (HPSkill, SpeedSkill), here at its default level.
   The skills' texts say the same, e.g. Aglaea's: "a Max HP equal to #5% of Aglaea's Max HP plus #6" */
function servantStat(role,r,key,name){
  const base=r[key+'Base'],inherit=r[key+'Inherit'],id=r[key+'Skill'];if(base===undefined&&inherit===undefined)return undefined;
  let row;
  if(id){const own=rows('avatarSkill').filter(x=>x.SkillID===id),l=own.length?own:frontSkillRows([id]);if(l.length)row=pickRow(l,defaultLevel(l[0],roleView(role,'Front',role.cw.stars[0])))}
  const value=x=>{const m=/^#(\d+)$/.exec(x||'0');return m?row&&(row.ParamList||[])[m[1]-1]!==undefined?Number(val(row.ParamList[m[1]-1])):undefined:Number(x||0)};
  const share=value(inherit),flat=value(base),fields=key+'Inherit '+inherit+', '+key+'Base '+base;
  /* Netherwing's: both are 0, and Castorice's skill 140703 says "a set Max HP equal to #3% of max Newbud" */
  if(key==='HP'&&!share&&!flat&&share!==undefined&&flat!==undefined)return h('span',null,'not in this table',from(fields+'; see '+role.label+'’s skills'));
  if(share===undefined||flat===undefined)return h('span',null,h('span',{class:'mute'},'unknown'),from(fields+' of skill '+id+', which has no row'));
  return h('span',null,[share?fmt(share*100)+'% of '+role.label+'’s '+name:null,flat||!share?fmt(flat):null].filter(Boolean).join(' + '),
    from(fields+(row&&/#/.test(fields)?': parameters of '+role.label+'’s skill '+id+' “'+(plainText(row.SkillName)||'')+'”, Lv. '+(row.Level||1):'')));
}
function servantOverview(en,v,role){
  const back=v==='Back',view=servantView(en,v,en.cw.stars[0]),w=view.cwv,out=h('div'),own=en.cw.own.includes(v);
  out.append(h('p',null,back?'Off-Field it is a Battle Event of its own, with its own skills at each star.':own?'On-Field, Currency Wars gives it its own version of some skills at each star. Everything else is as in the normal game.'
    :'On-Field it is the same as in the normal game: Currency Wars has nothing of its own for it.'));
  const facts=[],f=(k,x)=>{if(x!==undefined&&x!==''&&x!==null)facts.push(h('dt',null,k),h('dd',null,x))};
  const viewer=(group,id)=>{const e=S.ents.find(x=>x.group===group&&x.id===id);return e?h('button',{class:'link',title:'Its page in the Viewer',onclick:()=>openEntity(e)},e.label):null};
  const star=rows('cwServantStar').find(x=>x.ID===en.id&&x.Star===en.cw.stars[0]);
  f('ID',h('span',null,String(en.cw.sid),from(star?'ServantID in GridFightServantStar':'the normal game’s: Currency Wars has none of its own for it')));
  f('Character',h('button',{class:'link',title:'Currency Wars character '+en.id,onclick:()=>openVersion(role,v)},imgEl(role.icon,'','thumb'),role.label));
  f('In the normal game',h('span',null,viewer('Servants',en.cw.normal)||'servant',' '+en.cw.normal,from('AvatarServantConfig')));
  f('On-Field / Off-Field',versionsText(en));
  if(!back){const r=star||en.row;f('Max HP',servantStat(role,r,'HP','Max HP'));f('SPD',servantStat(role,r,'Speed','SPD'))}
  /* the skills only Currency Wars has, with what each replaces */
  const names=new Map();for(const r of own?skillRows(view):[])if(!names.has(r.SkillID))names.set(r.SkillID,plainText(r.SkillName));
  const normal=id=>{const r=rows('servantSkill').find(x=>x.SkillID===id);return r&&plainText(r.SkillName)};
  const skills=w.ids.filter(id=>names.has(id)).map(id=>{const src=back?undefined:(w.r.SkillOverrideSrc||[])[(w.r.SkillOverrideDest||[]).indexOf(id)];
    return [names.get(id)||src&&normal(src)||'Skill '+id,back?null:src?'instead of the normal game’s '+src:'only in Currency Wars']});
  f(back?'Skills':'Currency Wars’ own skills',skills.length?h('span',null,skills.map(([n,note],i)=>[i?h('br'):null,h('button',{class:'link',title:'Opens the Skill text tab',onclick:()=>{S.tab='text';render()}},n),note?h('span',{class:'mute small'},' ('+note+')'):null])):undefined);
  f('Battle Event',back?h('span',null,viewer('Battle Events',w.be),' '+w.be,from('GridFightBackServant ServantBEID')):undefined);
  f('Config',view.config?h('span',null,h('span',{class:'mono'},view.config+'.json'),from(back?'its Battle Event’s, GridFightBackBEData':w.r.JsonOverrideConfig?'GridFightServantStar JsonOverrideConfig':'the normal game’s, AvatarServantConfig')):undefined);
  f('Seasons',en.cw.seasons.join(', '));
  out.append(h('dl',{class:'facts'},facts),tableData([back?['GridFightBackServant row (star '+w.r.Star+')',w.r]:['GridFightServantStar row'+(star?' (star '+star.Star+')':''),star],['AvatarServantConfig row',en.row]]));
  return out;
}

export {servantPage};
