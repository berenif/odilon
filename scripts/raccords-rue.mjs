// Même caméra, projection, éclairage, relief et occlusions que tests/rue-vues.
// Seules les arrivées du test de file et des études contrôlées sont substituées.
import {chromium} from 'playwright';
import sharp from 'sharp';
import {mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {existsSync} from 'node:fs';
import assert from 'node:assert/strict';
import {film} from './film.mjs';
import {timeOutside} from '../docs/odilon-paris.js';

const [run,...names]=process.argv.slice(2);
assert(run&&names.length,'node scripts/raccords-rue.mjs original lead chain alone coast bakery extraits');
const docs=new URL('../docs/',import.meta.url),base='https://rue.test/',dir='dist/raccords/'+run;
const fps=+(process.env.FPS||20),seed=71129;
await mkdir(dir,{recursive:true});
const scene=(key,at)=>[
 ...(key==='alone'?[]:[{at,id:9,type:'bike',v:key==='coast'?392:412,speed:4}]),
 ...(key==='lead'?[{at,id:27,type:'saloon',v:400,speed:4},{at,id:74,type:'taxi',v:387,speed:4}]:[]),
 ...(key==='chain'?[{at,id:204,type:'bike',v:404,speed:4.1},{at,id:210,type:'bike',v:396,speed:4.05}]:[]),
 {at,id:101,kind:'cross',x:427.8,side:-1,dir:1,goalX:430,speed:1.35,coat:0xc0743c},
 ...(['chain','lead'].includes(key)?[{at:at+4.65,id:152,kind:'cross',x:433.4,side:-1,dir:-1,goalX:431.2,speed:1.29,coat:0x365381}]:[])];

const amis=(at,busy=false)=>[
  {at,id:2363,kind:'walk',x:317.6,dir:1,group:160,index:1,speed:1.26,
    character:{curiosity:.94,sociability:.63,patience:.93},coat:0xb05240},
  {at,id:2364,kind:'walk',x:316.25,dir:1,group:160,index:0,speed:1.34,coat:0x355570},
  {at,id:154,kind:'walk',x:339.1,dir:-1,speed:1.34,coat:0x678050},
  {at,id:333,kind:'walk',x:337.6,dir:1,speed:1.15,coat:0x755978},
  ...(busy?[{at,id:82,kind:'walk',x:311.1,dir:1,speed:1.8},{at,id:81,kind:'walk',x:309.5,dir:1,speed:1.55},
    {at,id:84,kind:'walk',x:334.6,dir:-1,speed:1.23}]:[])
].map(a=>({...a,side:-1,exitX:a.dir===1?346.6:302,toDoor:true}));
const scenes={
  pass:['17T10:42:00',22],friends:['17T10:42:00',22],busy:['17T10:42:00',20],
  returning:['17T10:42:00',15],opposed:['17T10:42:00',23],parallel:['17T10:42:00',23],opposite:['17T10:42:00',17],line:['17T10:42:00',23],free:['17T10:42:00',15],glide:['17T10:42:00',17],
  lead:['17T10:42:00',22],chain:['17T10:42:00',23],coast:['17T10:42:00',17],alone:['17T10:42:00',15],
  bakery:['30T16:25:55',18],morning:['02T06:08:20',18],
  family:['17T06:15:49',14],phone:['17T10:41:54',18],pair:['17T10:43:39',23],
  rush:['17T10:42:35',26],quiet:['21T04:56:11',12]
};
async function extraits(){
  for(const [key,utc,x,y] of [
    ['allures','20T06:57:20',1680,1250],['rencontre','22T06:39:31',1680,1250],
    ['circulation','22T10:07:48',1600,1140],['potelet','23T17:21:36',1680,1250]
  ]){
    const path=dir+'/'+key,start=Date.parse('2026-05-'+utc+'Z');
    const {data,info}=await sharp(path+'.webp',{animated:true}).removeAlpha().raw().toBuffer({resolveWithObject:true});
    const {width,pageHeight:height,pages:frames,channels}=info;
    const size=width*height*channels;
    assert.equal(channels,3);
    assert.equal(data.length,size*frames);
    const {rain,snow,temperature}=timeOutside(start);
    await film(path,{key,seed,utc:new Date(start).toISOString(),start,rain,snow,temperature,x,y,width,height,scale:2,frames,fps:20},
      i=>data.subarray(size*i,size*(i+1)),true);
  }
}
const browser=await chromium.launch();
try{
  for(const argument of names){
    if(argument==='extraits'){await extraits();continue}
    const [key,offset=0,length,zoom=2]=argument.split('/');
    const [date,duration]=scenes[key],scale=+zoom;
    const at=Date.parse('2026-06-'+date+'Z'),start=at+offset*1000;
    const open={line:'chain',free:'alone',glide:'coast',opposite:'coast',opposed:'chain',parallel:'chain',returning:'alone'}[key];
    const friends=['friends','busy','pass'].includes(key);
    const entries=open?scene(open,at/1000).map(p=>p.type?{...p,v:p.v-44.25}:{...p,x:p.x-44.25,goalX:p.goalX-44.25}):
      friends?amis(at/1000,key==='busy'):['lead','chain','alone','coast'].includes(key)?scene(key,at/1000):null;
    if(key==='pass')entries[0].character={curiosity:.13,sociability:.86,patience:.24};
    if(key==='opposed')Object.assign(entries.find(p=>p.id===152),{side:1});
    if(key==='parallel')Object.assign(entries.find(p=>p.id===152),{side:1,at:at/1000+1.57});
    if(key==='opposite'||key==='returning')Object.assign(entries.find(p=>p.kind==='cross'),{side:1,dir:-1,x:387.95});
    const [x,y,w,h]=open?[1598,1218,280,222]:entries&&!friends?[1602,1176,264,218]:[1650,1232,256,208];
    const width=w*scale,height=h*scale,frames=(+length||duration)*fps;
    const {rain,snow,temperature}=timeOutside(start);
    const meta={key,seed,utc:new Date(start).toISOString(),start,rain,snow,temperature,x,y,width,height,scale,frames,fps,
      entries,chromium:browser.version()};
    const page=await browser.newPage({viewport:{width:1672,height:941},serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>{
      const url=r.request().url();
      if(!url.startsWith(base))return r.abort();
      const file=url.slice(base.length).split('?')[0]||'index.html';
      if(file==='odilon-quartier.js'&&entries){
        return r.fulfill({contentType:'text/javascript',body:`
          import {quartier as reel} from './simulation.js';
          const entrees=${JSON.stringify(entries)};
          export function quartier(seed){
            return reel(seed,(_,m)=>entrees.filter(a=>Math.floor(a.at/60)===m));
          }`});
      }
      const src=file==='simulation.js'?'odilon-quartier.js':file;
      const snapshot=process.env.SNAPSHOT+'/docs/'+src;
      return r.fulfill(file==='presence.js'?{contentType:'text/javascript',body:'// contrôle'}:
        {path:process.env.SNAPSHOT&&existsSync(snapshot)?snapshot:fileURLToPath(new URL(src,docs))});
    });
    try{
      await page.goto(base);
      await page.evaluate(async({start,seed,x,y,width,height,scale})=>{
        const {parisView}=await import('./odilon-lumiere.js');
        const {illumination,timeOutside}=await import('./odilon-paris.js');
        const {sensor}=await import('./odilon-voie.js');
        const {cadrage}=await import('./odilon-optique.js');
        const paris=await parisView();
        const light=illumination(timeOutside(start),0);
        const frame={left:0,right:640,seam:sensor.height};
        const offset=cadrage(frame).x-sensor.width/2;
        const surface=document.createElement('canvas');
        surface.width=width;surface.height=height;
        const g=surface.getContext('2d',{willReadFrequently:true});
        g.scale(scale,scale);
        g.translate(-offset-x,-y);
        await paris.request(frame,light,{instant:true});
        window.pose=ms=>{
          paris.draw(g,frame,light,0,true);
          paris.street(g,frame,light,ms/1000,false,false,1,seed);
          return surface.toDataURL('image/png').split(',')[1];
        };
      },meta);
      await film(dir+'/rue-'+key+(scale>2?'-detail':''),meta,async(i,ms)=>{
        const png=await page.evaluate(ms=>window.pose(ms),ms);
        assert.deepEqual(errors,[]);
        return Buffer.from(png,'base64');
      });
    }finally{await page.close()}
  }
}finally{await browser.close()}
