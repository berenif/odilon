// Tirage muet du parcours de l'atelier. Une image développée par pas, même
// sur une machine lente. Aucune interpolation vidéo, aucune commande du jeu.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {sequences} from '../atelier/lumiere/sequences.js';

const fps=25;
const breaks=process.argv.includes('--eclaircies');
const [file,count]=process.argv.slice(2).filter(s=>!s.startsWith('--'));
const track=breaks?sequences.eclaircies:sequences.pluie;
const frames=Number(count??track.duration*fps);
const target=resolve(file??'dist/lumiere/'+(breaks?'Eclaircies':'Apres-l-averse')+'.mp4');
const input=new URL('../dist/lumiere/Lumiere.html',import.meta.url);
const browser=await chromium.launch();
const elapsed=performance.now();
try{
  const page=await browser.newPage({viewport:{width:1600,height:900},deviceScaleFactor:1,
    reducedMotion:'no-preference',locale:'fr-FR'});
  const source=process.argv.includes('--https')?'https://fichier.invalid/Lumiere.html':input.href;
  await page.route(/^https?:/,route=>route.request().url()===source?
    route.fulfill({path:fileURLToPath(input)}):route.abort());
  await page.goto(source+(breaks?'#eclaircies':''));
  await page.waitForFunction(()=>document.querySelector('#stage').getAttribute('aria-busy')==='false');
  const film=spawn(process.env.FFMPEG??'ffmpeg',['-hide_banner','-loglevel','error','-y',
    '-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0','-an',
    '-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
    '-c:v','libx264','-preset','slow','-crf','15','-threads','4','-g',String(fps*4),
    '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart',
    '-metadata','title=Odilon · '+track.name,'-metadata','comment=Reconstitution · Paris, '+track.date+' 2026',
    target],{stdio:['pipe','ignore','inherit'],windowsHide:true});
  const exit=once(film,'close');
  let problem;
  film.stdin.on('error',e=>{problem=e});
  film.on('error',e=>{problem=e});
  try{
    for(let i=0;i<frames;i++){
      if(problem)throw problem;
      const frame=await page.evaluate(async k=>{
        const el=document.querySelector('#position'),stage=document.querySelector('#stage');
        el.value=k;
        el.dispatchEvent(new Event('input'));
        if(stage.getAttribute('aria-busy')==='true'){
          await new Promise((resolve,reject)=>{
            const timeout=setTimeout(()=>reject(Error('Développement interrompu')),30000);
            const observer=new MutationObserver(()=>{
              if(stage.getAttribute('aria-busy')==='false'){
                observer.disconnect();
                clearTimeout(timeout);
                resolve();
              }
            });
            observer.observe(stage,{attributes:true,attributeFilter:['aria-busy']});
          });
        }
        const canvas=document.querySelector('#presence');
        if(canvas.width!==1600||canvas.height!==900)throw Error('Format du tirage');
        return canvas.toDataURL('image/jpeg',.987).split(',')[1];
      },i/(frames-1));
      if(!film.stdin.write(Buffer.from(frame,'base64')))await once(film.stdin,'drain');
      if(i%100===0||i+1===frames)console.log(i+1,'/',frames,Math.round((performance.now()-elapsed)/100)/10,'s');
    }
  }finally{film.stdin.end()}
  const [code]=await exit;
  if(code)throw Error('FFmpeg · '+code);
  console.log(target);
}finally{await browser.close()}
