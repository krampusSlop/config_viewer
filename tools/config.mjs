/* Settings come from settings.ini: one file per computer, not shared, made from settings.example.ini. One
   "name = value" per line; whole-line comments start with ; or #. Relative paths are relative to the project folder.
   Only dataDir has to be set, so a fresh checkout needs only that one line. */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
export const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export const SETTINGS=path.join(ROOT,'settings.ini');
function readIni(file){
  const out={};if(!fs.existsSync(file))return out;
  for(const line of fs.readFileSync(file,'utf8').split(/\r?\n/)){
    const t=line.trim();if(!t||/^[;#]/.test(t)||/^\[.*\]$/.test(t))continue;
    const i=t.indexOf('=');if(i<0)continue;
    let v=t.slice(i+1).trim();if(/^(["']).*\1$/.test(v))v=v.slice(1,-1);
    out[t.slice(0,i).trim()]=v;
  }
  return out;
}
const s=readIni(SETTINGS),abs=p=>p?path.resolve(ROOT,p):null;
export const config={dataDir:abs(s.dataDir),imageDir:abs(s.imageDir||'images'),
  /* only for endgame_history.mjs; null: not set */
  historyDir:abs(s.historyDir),language:(s.language||'en').toLowerCase(),
  /* which languages to build: null for every TextMap found */
  languages:s.languages?s.languages.toLowerCase().split(/[\s,]+/).filter(Boolean):null,port:Number(s.port)||5173,outDir:path.join(ROOT,'.data')};
/* building needs the data folder; without one, say how to set it */
export function needData(){
  if(!config.dataDir)throw Error(fs.existsSync(SETTINGS)?'settings.ini has no dataDir: set it to the folder with the game data (see settings.example.ini).'
    :'There is no settings.ini: copy settings.example.ini to settings.ini and set dataDir to the folder with the game data.');
  if(!fs.existsSync(config.dataDir))throw Error('The dataDir folder in settings.ini does not exist: '+config.dataDir);
}
export const walk=(dir,test,out=[],rel='')=>{
  if(!dir||!fs.existsSync(dir))return out;
  for(const e of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:1)){
    const p=path.join(dir,e.name),r=rel?rel+'/'+e.name:e.name;
    /* follows links, so an image folder can be linked in */
    const st=e.isSymbolicLink()?fs.statSync(p,{throwIfNoEntry:false}):e;if(!st)continue;
    if(st.isDirectory())walk(p,test,out,r);else if(test(e.name))out.push(r);
  }
  return out;
};
