// node tests/perchoir.mjs --avant [--source dist/perchoir/avant]
// node tests/perchoir.mjs [--ralenti] [--comparaison] [--source docs]
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {existsSync} from 'node:fs';
import {mkdir,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {chromium} from 'playwright';

const {values:options}=parseArgs({options:{
  avant:{type:'boolean'},source:{type:'string'},ralenti:{type:'boolean'},comparaison:{type:'boolean'}
}});
const {avant,ralenti,comparaison}=options;
assert(!(avant&&(ralenti||comparaison)),'Filmer la prise initiale séparément.');
const repo=fileURLToPath(new URL('../',import.meta.url));
const dst=join(repo,'dist/perchoir');
const root=resolve(repo,options.source??(avant?'dist/perchoir/avant':'docs'));
const local=join(repo,'dist/research-swift/node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe');
const ffmpeg=process.env.FFMPEG||(existsSync(local)?local:'ffmpeg');
const name=avant?'Avant':'Visite',fps=60,rate=4*fps,start=24;
const contact=Math.round(1.65*rate),first=contact-.75*rate,last=contact+.70*rate;
const movie=id=>join(dst,id+'.mp4');
await mkdir(dst,{recursive:true});
if(comparaison)assert(existsSync(movie('Avant')),'Enregistrer la prise --avant au préalable.');

// Les images vont directement à FFmpeg. Une prise incomplète fait échouer le contrôle.
function encoder(id,input=['-framerate',String(fps),'-f','image2pipe','-vcodec','mjpeg','-i','pipe:0']){
  const proc=spawn(ffmpeg,['-loglevel','error','-y',...input,'-an','-vcodec','libx264','-preset','veryfast',
    '-threads','4','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart',movie(id)],
    {stdio:['pipe','ignore','inherit'],windowsHide:true});
  const closed=once(proc,'close');
  return {
    async push(uri){
      const bytes=Buffer.from(uri.slice(uri.indexOf(',')+1),'base64');
      if(!proc.stdin.write(bytes))await once(proc.stdin,'drain');
    },
    async finish(){
      proc.stdin.end();
      const [code]=await closed;
      assert.equal(code,0,id);
      console.log(movie(id));
    }
  };
}

// Deux plans entiers et un même détail fixe du bord de pierre. Le premier
// plan impose sa durée, le carton transparent reste hors des deux cadres.
async function compare(page,center){
  const x=2*Math.round(Math.min(704,Math.max(0,center-448))/2);
  const labels=await page.evaluate(()=>{
    const sheet=document.createElement('canvas');
    sheet.width=1920;sheet.height=1080;
    const c=sheet.getContext('2d');
    c.fillStyle='#f3eee1';c.font='42px Georgia, serif';
    c.fillText('Avant',48,64);c.fillText('Après',976,64);
    c.font='32px Georgia, serif';c.fillText('Le pigeon sur le rebord',48,1032);
    c.fillStyle='#e5c599';c.textAlign='right';c.font='600 21px "Segoe UI", sans-serif';
    c.letterSpacing='2.1px';c.fillText('MÊME INSTANT    /    1 ×',1872,1030);
    return sheet.toDataURL();
  });
  const views=i=>'['+i+':v]split[full'+i+'][near'+i+'];'+
    '[full'+i+']scale=896:504:flags=lanczos,pad=896:526:0:0:0x141c24[wide'+i+'];'+
    '[near'+i+']crop=896:336:'+x+':564[crop'+i+'];'+
    '[wide'+i+'][crop'+i+']vstack[column'+i+'];';
  const filter=views(0)+views(1)+
    '[column0]pad=928:862:0:0:0x141c24[left];[left][column1]hstack,'+
    'pad=1920:1080:48:94:0x141c24[base];[base][2:v]overlay=0:0:eof_action=repeat';
  const pair=encoder('Comparaison',['-i',movie('Avant'),'-i',movie('Visite'),
    '-f','image2pipe','-vcodec','png','-i','pipe:0','-filter_complex',filter]);
  await pair.push(labels);await pair.finish();
}

const browser=await chromium.launch();
try{
  const base='https://balcon.test/';
  const page=await browser.newPage({viewport:{width:1600,height:900},timezoneId:'Europe/Paris'});
  await page.route('**/*',route=>{
    const url=route.request().url();
    if(!url.startsWith(base))return route.abort();
    const file=url.slice(base.length)||'index.html';
    return route.fulfill(file==='presence.js'?{contentType:'text/javascript',body:'// test'}:{path:join(root,file)});
  });
  await page.goto(base);
  const info=await page.evaluate(async({start,rate,avant})=>{
    const {Balcony,balconyImages}=await import('./odilon-scene.js');
    const {Odilon}=await import('./odilon-life.js');
    const {frameOf}=await import('./odilon-stage.js');
    const {randomSource}=await import('./odilon-feathers.js');
    const {createWorld}=await import('./odilon-world.js');
    const canvas=document.querySelector('#presence');
    const scene=new Balcony(canvas,await balconyImages(),()=>{});
    const f=frameOf(innerWidth,innerHeight);
    scene.resize(f);
    const now=()=>+new Date(2026,5,15,14,0);
    const w=createWorld(now());
    w.mode='balcon';w.bird={site:'pierre',x:-.27,z:0,face:1};
    const life=new Odilon(w,f,{now,random:randomSource(71129),observe:false});
    life.streetAt=life.check=life.delay=Infinity;
    life.t=start-1;
    for(let i=0;i<rate;i++)life.update(1/rate);
    if(!avant&&!life.invitePigeon?.())throw Error('Le pigeon ne peut pas se poser dans cette prise.');
    const bird=life.feet,spot=life.guest?.spot,foot=spot&&f.at(spot);
    const detail=document.createElement('canvas');
    detail.width=768;detail.height=432;
    const g=detail.getContext('2d',{alpha:false});
    const left=foot&&Math.round(Math.max(0,Math.min(f.w-detail.width,foot.x-detail.width/2)));
    let tick=0;
    window.frameAt=(index,slow)=>{
      while(tick<index){life.update(1/rate);tick++}
      scene.cost=0;
      scene.draw(life);
      const {feet,s,head,eye,tip}=scene.pose;
      const claws=scene.crow.bird.claws().map(p=>[feet.x+p.x*s,feet.y-p.y*s]);
      if(slow)g.drawImage(canvas,-left,detail.height-f.h);
      return {pose:{t:life.t,head,eye,tip,claws,pigeon:scene.pigeon,look:scene.pose.a.look},
        image:index%4===0?canvas.toDataURL('image/jpeg',.98):null,
        crop:slow?detail.toDataURL('image/jpeg',.99):null};
    };
    return {renderer:scene.crow.renderer,wind:life.weather.wind,rain:life.weather.rain,bird,spot,foot,left,visit:life.guest};
  },{start,rate,avant:!!avant});
  console.log(name,info);
  if(!avant)assert(Number.isFinite(info.foot?.x),'Appui du pigeon manquant.');
  const full=encoder(name),detail=ralenti&&encoder('Ralenti');
  let drift=0;
  const samples=[];
  try{
    for(let i=0;i<10*rate;i++){
      const slow=!!ralenti&&i>=first&&i<last;
      if(!slow&&i%4)continue;
      const {pose,image,crop}=await page.evaluate(([i,slow])=>window.frameAt(i,slow),[i,slow]);
      assert(Math.abs(pose.t-start-i/rate)<1e-8);
      samples.push(pose);
      for(const [j,[x,y]] of pose.claws.entries()){
        const [u,v]=samples[0].claws[j];
        drift=Math.max(drift,Math.hypot(x-u,y-v));
      }
      if(image)await full.push(image);
      if(crop)await detail.push(crop);
    }
  }finally{await Promise.all([full.finish(),detail&&detail.finish()])}
  await writeFile(join(dst,name+'.json'),JSON.stringify({info,start,rate,fps,drift,samples}));
  console.log('Déplacement maximal des griffes d’Odilon (px)',drift);
  assert(drift<.01);
  if(!avant){
    const {touch,lift}=info.visit;
    // Exclure les instants où une seule patte porte le poids.
    const rest=samples.filter(p=>p.t>=touch+.03&&p.t<=lift-.025);
    assert(rest.length>120);
    const slide=Math.max(...rest.flatMap(({pigeon})=>pigeon.claws.map(({x,y},i)=>{
      const a=rest[0].pigeon.claws[i];
      return Math.hypot(x-a.x,y-a.y);
    })));
    console.log('Déplacement maximal des griffes du pigeon (px)',slide);
    assert(slide<.01);
  }
  if(comparaison)await compare(page,(info.bird.x+info.foot.x)/2);
}finally{await browser.close()}
