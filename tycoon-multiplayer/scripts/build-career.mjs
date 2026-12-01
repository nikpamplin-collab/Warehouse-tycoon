import {execFileSync} from 'node:child_process';
import {cpSync,mkdirSync,rmSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const c=(path)=>fileURLToPath(new URL(path,import.meta.url));
const dir=c('../../tycoon-career/');
for(const script of ['build-engine.mjs','build-site.mjs'])execFileSync(process.execPath,[dir+'scripts/'+script],{env:{...process.env,WT_BUILD_DIR:dir+'solo'},stdio:'inherit'});
const dest=c('../public/career/');rmSync(dest,{recursive:true,force:true});mkdirSync(dest,{recursive:true});
cpSync(dir+'generated/site',dest,{recursive:true});
