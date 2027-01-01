import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,dirname,join,basename} from 'node:path';
import {parseArgs} from 'node:util';
import {createHash} from 'node:crypto';
import {buildSync} from 'esbuild';
import {data} from './modules.mjs';
import {demo,library} from '../atelier/vie/library.js';
import {normalizeProfile} from '../atelier/vie/profile.js';
import {runReview} from '../atelier/vie/lab/review.js';
import {bakerySweep} from '../atelier/vie/lab/index.js';
import {analyze,studio} from './vie-media.mjs';

const root=new URL('../',import.meta.url),dir=fileURLToPath(new URL('atelier/vie/',root));
const dist=fileURLToPath(new URL('dist/',root));
const load=path=>JSON.parse(readFileSync(path,'utf8').replace(/^\uFEFF/,''));
const json=(path,value)=>writeFileSync(path,JSON.stringify(value,null,2)+'\n');

export function build(output,study=demo,report,local=false){
  const bundle=(file,format)=>buildSync({entryPoints:[join(dir,file)],format,
    platform:'browser',target:'es2022',write:false,bundle:true,minify:true}).outputFiles[0].contents;
  const app=data('text/javascript',bundle('app.js','esm'));
  const worker=Buffer.from(bundle('task.js','iife')).toString('base64');
  const read=file=>readFileSync(join(dir,file),'utf8');
  // Ne pas recalculer la même étude témoin à chaque ouverture du studio.
  if(!report&&study===demo){
    const key=createHash('sha256').update(JSON.stringify([demo,worker])).digest('hex');
    const cache=join(dist,'vie-demo.json');
    let saved;
    try{saved=load(cache)}catch{}
    report=key===saved?.key?saved.report:runReview(study);
    if(key!==saved?.key)json(cache,{key,report});
  }
  const embed=(type,file)=>data(type,readFileSync(new URL(file,root)));
  const css=(read('style.css')+read('clip.css')).replace('../../docs/vendor/inter.woff2',embed('font/woff2','docs/vendor/inter.woff2'))
    .replace('../../references/rue-laffitte.jpg',embed('image/jpeg','references/rue-laffitte.jpg'));
  const info=JSON.stringify({study,report,local,worker}).replaceAll('<','\\u003c');
  const html=read('index.html').replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>')
    .replace("connect-src 'self'",local?"connect-src 'self'":"connect-src 'none'")
    .replace('<script type="module" src="app.js"></script>',()=>
      '<script id="initial" type="application/json">'+info+'</script>\n'+
      '<script type="module" src="'+app+'"></script>\n'+
      '<script type="text/plain" id="license">'+read('../../docs/vendor/inter-LICENSE.txt')+'</script>');
  writeFileSync(output,html);
  console.log(output);
}

export async function collect(input){
  const raw=load(input);
  if(!Array.isArray(raw.clips))return library(raw);
  const observations=[...(raw.observations??[])];
  for(const clip of raw.clips){
    const path=resolve(dirname(input),clip.file);
    if(!existsSync(path))throw Error('Missing local recording · '+path);
    console.log('Analyzing',basename(path));
    const rows=await analyze(path,{...clip,source:basename(path)});
    observations.push(...rows);
  }
  return library({observations,profile:raw.profile});
}

async function main(){
  const {values:v,positionals:[cmd,input]}=parseArgs({allowPositionals:true,options:{
    runs:{type:'string'},seed:{type:'string'},fit:{type:'boolean'},out:{type:'string'},
    profile:{type:'string'},port:{type:'string'},demo:{type:'boolean'},delay:{type:'string'}
  }});
  mkdirSync(dist,{recursive:true});
  if(cmd==='serve'){
    const port=Number(v.port??4183);
    if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid port.');
    const page=join(dist,'Paris-studio.html');
    build(page,demo,null,true);
    const server=studio(page);
    server.on('error',e=>{console.error(e.message);process.exitCode=1});
    server.listen(port,'127.0.0.1',()=>console.log('Odilon · http://127.0.0.1:'+port+'/ · Ctrl+C to stop'));
  }else if(cmd==='build')build(join(dist,'Paris.html'));
  else if(cmd==='bakery'){
    const runs=Number(v.runs??100),seed=Number(v.seed??1);
    const profile={soleneDelaySeconds:Number(v.delay??300)};
    console.log(JSON.stringify({reference:bakerySweep({seed,runs}),experiment:bakerySweep({profile,seed,runs})},null,2));
  }else if(cmd==='review'){
    if(!input&&!v.demo)throw Error('Supply a study, a clip manifest or --demo.');
    const out=resolve(v.out??join(dist,'paris-review'));
    mkdirSync(out,{recursive:true});
    const study=input?await collect(resolve(input)):demo;
    if(!study.observations.length)throw Error('No observations.');
    const profile=v.profile?normalizeProfile(load(v.profile)):study.profile;
    const report=runReview({...study,profile,fit:v.fit,runs:Number(v.runs??5),seed:Number(v.seed??71129)},
      ({done,total})=>{if(done===total||done%10===0)console.log('Simulations',done,'/',total)});
    const selected={...study,profile:report.profile};
    json(join(out,'study.json'),selected);
    json(join(out,'review.json'),{...selected,report});
    json(join(out,'profile.json'),report.profile);
    build(join(out,'Paris.html'),selected,report);
    for(const {id,status} of report.results)console.log(status.padEnd(13),id);
  }else throw Error('Use build, serve, bakery or review.');
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
  main().catch(error=>{console.error(error.message);process.exitCode=1});
