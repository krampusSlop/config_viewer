/* The history of the game's files, for endgame_history.mjs and update_data.mjs: a full git clone of turnbasedgamedata (historyDir in
   settings.ini), where a commit "OSPRODWin4.6.0_D…" is an upload of version 4.6. It is only read, and nothing is downloaded. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {config,needData} from './config.mjs';

export const stop=message=>{console.error(message);process.exit(1)};
/* [data folder, clone]: those given on the command line, else dataDir and historyDir */
export function folders(given){
  if(!given[0])try{needData()}catch(e){stop(e.message)}
  const dirs=[config.dataDir,config.historyDir].map((dir,i)=>given[i]?path.resolve(given[i]):dir);
  if(!dirs[1])stop('settings.ini has no historyDir: set it to a full git clone of turnbasedgamedata (see settings.example.ini).');
  for(const dir of dirs)if(!fs.existsSync(dir))stop('This folder does not exist: '+dir);
  return dirs;
}
/* {git, uploads}: git(…) runs a git command there; uploads: [{id, at, version}], the oldest first */
export function openHistory(dir){
  const git=(...a)=>execFileSync('git',a,{cwd:dir,env:{...process.env,GIT_NO_LAZY_FETCH:'1'},maxBuffer:2**30});
  let shallow;
  try{shallow=git('rev-parse','--is-shallow-repository').toString().trim()==='true'}catch(e){stop(e.code==='ENOENT'?'This needs git, which was not found.':'This folder is not a git clone: '+dir)}
  /* the older uploads are what both scripts are about */
  if(shallow)stop('This clone has only the newest uploads, but the older ones are needed ("git fetch --unshallow" gets them): '+dir);
  const uploads=git('log','--reverse','--format=%h %aI %s').toString().trim().split('\n').map(l=>{const [,id,at,subject]=/^(\S+) (\S+) (.*)$/.exec(l)||[],v=/Win(\d+\.\d+)\./.exec(subject||'');return v&&{id,at:Date.parse(at),version:v[1]}}).filter(Boolean);
  if(!uploads.length)stop('There is no upload of the game (a commit "OSPRODWin4.6.0_D…") in the history of '+dir);
  return {git,uploads};
}
/* git's name for a file's content, by which it can be looked up in the history */
export const contentName=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
/* the time of an upload as the game counts it (UTC+8): "2026-12-22 11:32" */
export const timeText=ms=>new Date(ms+8*36e5).toISOString().slice(0,16).replace('T',' ');

/* TextMapEN, TextMapMainEN, TextMapKR_0: the language, or null */
export const langOf=name=>(/^TextMap(?:Main)?([A-Za-z]+?)(?:_\d+)?$/.exec(name)||[])[1]?.toUpperCase()||null;
