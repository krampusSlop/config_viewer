/* dist/: the whole site as static files, for any web host. Only images the data refers to are copied. */
import fs from 'node:fs';
import path from 'node:path';
import {ROOT,config} from './config.mjs';
import {buildData,current,lock,imageManifest} from './build-data.mjs';
const dist=path.join(ROOT,'dist');
try{await buildData()}catch(e){console.error(e.message);process.exit(1)}
/* copied under the build lock, so a dev server cannot replace the build halfway through; only the current build goes */
const release=await lock();
try{
  const id=current().build;
  fs.rmSync(dist,{recursive:true,force:true});
  fs.cpSync(path.join(ROOT,'web'),dist,{recursive:true});
  fs.cpSync(path.join(config.outDir,id),path.join(dist,'data',id),{recursive:true});
  fs.writeFileSync(path.join(dist,'data/current.json'),JSON.stringify({build:id}));
  const m=imageManifest();
  for(const f of [...Object.values(m.files),...Object.values(m.items)]){const to=path.join(dist,'images',f);fs.mkdirSync(path.dirname(to),{recursive:true});fs.copyFileSync(path.join(config.imageDir,f),to)}
  fs.writeFileSync(path.join(dist,'data/images.json'),JSON.stringify({files:m.files}));
  fs.writeFileSync(path.join(dist,'data/itemimages.json'),JSON.stringify({files:m.items}));
  console.log(`dist/ is ready: build ${id}, ${m.found} of ${m.wanted} images`);
}finally{release()}
