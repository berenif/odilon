// Prises à cadrage et horloge fixes. Voir references/faune.md.
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';

const dir=resolve(process.argv[2]??'dist/faune/apres');
const root=resolve(process.argv[3]??'docs');
const takes={
  pigeon:[13.5,10,14,0],
  martinet:[2,6,14,0],
  crecerelle:[34,9,14,0],
  pipistrelle:[2,7,21,56]
};
const base='https://balcon.test/',fps=60;
const browser=await chromium.launch();
try{
  const page=await browser.newPage({viewport:{width:1600,height:900},timezoneId:'Europe/Paris'});
  await page.route('**/*',route=>{
    const url=route.request().url();
    if(!url.startsWith(base))return route.abort();
    const file=url.slice(base.length)||'index.html';
    return route.fulfill(file==='presence.js'?{contentType:'text/javascript',body:'// test'}:{path:join(root,file)});
  });
  await page.goto(base);
  await page.evaluate(async fps=>{
    const {Balcony,balconyImages}=await import('./odilon-scene.js');
    const {Odilon}=await import('./odilon-life.js');
    const {frameOf}=await import('./odilon-stage.js');
    const {randomSource}=await import('./odilon-feathers.js');
    const {createWorld}=await import('./odilon-world.js');
    const {city,passage}=await import('./odilon-paris.js');
    const canvas=document.querySelector('#presence');
    const scene=new Balcony(canvas,await balconyImages(),()=>{});
    const f=frameOf(innerWidth,innerHeight);
    scene.resize(f);
    // Isoler la volée sur fond transparent. Ne compter ni les détails
    // de la coupole ni les feuilles devant les oiseaux.
    const layer=document.createElement('canvas');
    layer.width=f.w;layer.height=420;
    const g=layer.getContext('2d',{willReadFrequently:true});
    function silhouette(t,light){
      const lead=passage(t,light,f),x=Math.round(lead.x*f.w);
      if(!lead.visible||x<250||x>1350)return;
      g.clearRect(0,0,f.w,420);
      city(g,f,light,t,false);
      const pixels=g.getImageData(x-25,65,44,354).data;
      let top=Infinity,bottom=-1,left=Infinity,right=-1;
      for(let k=3;k<pixels.length;k+=4){
        if(pixels[k]<28)continue;
        const col=(k>>2)%44+x-25,row=Math.floor((k>>2)/44)+65;
        left=Math.min(left,col);right=Math.max(right,col);
        top=Math.min(top,row);bottom=Math.max(bottom,row);
      }
      if(bottom>=0)return {cx:(left+right)/2,mid:(top+bottom)/2};
    }
    window.take=([start,,h,m])=>{
      const now=()=>+new Date(2026,5,15,h,m);
      const w=createWorld(now());
      w.mode='balcon';
      w.bird={site:'pierre',x:-.32,z:0,face:1};
      const life=new Odilon(w,f,{now,random:randomSource(71129),observe:false});
      life.check=life.delay=life.streetAt=Infinity;
      life.t=start-1;
      life.update(1);
      let tick=0;
      window.frameAt=i=>{
        while(tick<i*2){life.update(.5/fps);tick++}
        scene.cost=0;
        scene.draw(life);
        const {feet,s}=scene.pose;
        const claws=scene.crow.bird.claws().map(p=>[feet.x+p.x*s,feet.y-p.y*s]);
        const outline=start===13.5?silhouette(life.t,life.weather):null;
        return {image:canvas.toDataURL('image/jpeg',.98),claws,t:life.t,outline};
      };
      return {wind:life.weather.wind,rain:life.weather.rain,renderer:scene.crow.renderer};
    };
  },fps);
  for(const [name,params] of Object.entries(takes)){
    if(process.argv[4]&&process.argv[4]!==name)continue;
    await mkdir(join(dir,name),{recursive:true});
    console.log(name,await page.evaluate(p=>window.take(p),params));
    const trace=[];
    let first,drift=0;
    for(let i=0;i<params[1]*fps;i++){
      const {image,claws,t,outline}=await page.evaluate(i=>window.frameAt(i),i);
      if(outline)trace.push({i,t,...outline});
      assert(Math.abs(t-params[0]-i/fps)<1e-8);
      first??=claws;
      for(const [j,[x,y]] of claws.entries())drift=Math.max(drift,Math.hypot(x-first[j][0],y-first[j][1]));
      await writeFile(join(dir,name,String(i).padStart(4,'0')+'.jpg'),Buffer.from(image.split(',')[1],'base64'));
    }
    console.log('Déplacement maximal des griffes (px)',drift);
    assert(drift<.01);
    if(name==='pigeon'){
      const cross=x=>trace.find(p=>p.cx<=x).i;
      const local=trace.filter(p=>p.t>=16.94&&p.t<18.84);
      const peaks=local.filter(({mid},i,a)=>i>=2&&i<a.length-2&&
        mid<Math.min(a[i-2].mid,a[i-1].mid)&&mid<=Math.min(a[i+1].mid,a[i+2].mid));
      const hz=fps*(peaks.length-1)/(peaks.at(-1).i-peaks[0].i);
      console.log({centre:cross(800),pixelsParSeconde:800*fps/(cross(400)-cross(1200)),hz});
      await writeFile(join(dir,'contour.json'),JSON.stringify({trace,peaks}));
    }
  }
}finally{await browser.close()}
