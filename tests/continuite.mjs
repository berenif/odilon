// Relever des zones fixes du capteur sans déplacer le cadrage. Même noyau
// photométrique et cartes sans perte que dans le worker de la fenêtre.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {cityKernel,exposure} from '../docs/odilon-eclairement.js';
import {Weather,conditions} from '../docs/odilon-meteo.js';
import {sun,zone} from '../docs/odilon-soleil.js';
import {illumination} from '../docs/odilon-paris.js';
import {sensor,streetBox} from '../docs/odilon-voie.js';
import {sceneAt} from '../atelier/lumiere/sequences.js';

const root=new URL('../',import.meta.url),site=new URL(process.env.ODILON_SITE??'docs/',root);
const out=new URL('dist/controle/continuite/',root);
const clock=new Intl.DateTimeFormat('fr-FR',{timeZone:zone,day:'2-digit',month:'2-digit',hourCycle:'h23',
  hour:'2-digit',minute:'2-digit',second:'2-digit'});
const file=name=>fileURLToPath(new URL(name,out));
const minute=60000;
const core=cityKernel(),crop={...sensor,x0:1536,w:484,street:streetBox};
const pixels=new Uint8ClampedArray(crop.height*crop.w*4),street=new Uint8ClampedArray(streetBox.w*streetBox.h*4);
const dome=[1612,184,158,248],chimneys=[1817,782,185,120],paving=[1657,1110,184,318];
const fixed={temperature:14,humidity:59,clouds:.22,low:.11,visibility:28500,
  speed:3.1,gust:4.7,cross:2.4,along:1.96,rate:0,snow:0,dni:null,dhi:null,code:1};
const air=new Weather(0),maps={};
const round=x=>Math.round(x*1000)/1000;
const describe=at=>({utc:new Date(at).toISOString(),paris:clock.format(at)});
const box=([x,y,w,h])=>({left:x-crop.x0,top:y,width:w,height:h});
const raw={width:crop.w,height:crop.height,channels:4};
async function load(id){
  const img=sharp(fileURLToPath(new URL('lumiere/'+id+'.webp',site)));
  if(id!=='eau')img.extract({top:0,height:crop.height,left:crop.x0,width:crop.w});
  maps[id]=await img.ensureAlpha().raw().toBuffer();
}
function weather(at,patch={}){
  air.report={...fixed,...patch,at};
  air.water={stone:0,metal:0,road:0,at};
  return illumination(conditions(at,air),51);
}
function develop(p,rect,road=false){
  core.prepare(p);
  core.render(maps,p,crop,pixels,rect[1],rect[1]+rect[3],road?street:null);
}
function stats([x,y,w,h],p){
  let sum=0,square=0,clipped=0,n=0,halo=0;
  for(let row=y;row<y+h;row++){
    const end=4*(row*crop.w+x-crop.x0+w);
    for(let i=end-w*4;i<end;i+=4){
      if(!maps.relief[i+2]){
        if(pixels[i+3])halo++;
        continue;
      }
      if(maps.relief[i+2]<230)continue;
      const l=pixels[i]*.2126+pixels[i+1]*.7152+pixels[i+2]*.0722;
      if(l>251)clipped++;
      n++;sum+=l;square+=l*l;
    }
  }
  const mean=sum/n;
  return {mean:round(mean),sd:round(Math.sqrt(square/n-mean**2)),clipped,halo,n,lamps:round(p.lamps*p.city?.[3]||0)};
}
async function picture(name,rect){
  await sharp(Buffer.from(pixels),{raw}).extract(box(rect)).png().toFile(file(name+'.png'));
}
async function direction(at,tag){
  const light=weather(at),p=exposure(light);
  develop(p,chimneys);
  await picture(tag,chimneys);
  const a=stats(chimneys,p);
  develop(p,paving,true);
  let dark=0,sunlit=0,count=0;
  for(let i=0;i<street.length;i+=4){
    if(street[i+1]!==31&&street[i+1]!==32)continue;
    count++;if(!street[i+2])dark++;
    if(street[i+2]>243)sunlit++;
  }
  assert(dark>100&&count>1000);
  const blocked=Array.from({length:street.length/4},(_,j)=>{
    const i=4*j;
    return (street[i+1]===31||street[i+1]===32)&&!street[i+2];
  });
  return {blocked,sample:{...describe(at),azimuth:round(light.azimuth),altitude:round(light.altitude),
    ray:p.sun.map(round),chimneys:a,paving:{count,dark,sunlit}}};
}
async function passage(at,name){
  const rows=[];
  let previous,peak=0,contrast=255,clipped=0,halo=0;
  for(let delta=-45;delta<=60;delta+=.5){
    const t=at+delta*minute,l=weather(t),p=exposure(l);
    develop(p,dome);
    const data=stats(dome,p);
    if(previous)peak=Math.max(peak,Math.abs(data.mean-previous.mean));
    contrast=Math.min(contrast,data.sd);
    clipped+=data.clipped;halo+=data.halo;
    if([-30,0,15,30,45,60].includes(delta))await picture(name+'-'+delta,dome);
    rows.push({...describe(t),altitude:round(l.altitude),...data});
    previous=data;
  }
  const dusk=name.endsWith('coucher');
  const ordered=dusk?rows:[...rows].reverse();
  const limit=ordered.find(r=>r.lamps>.01);
  const half=ordered.find(r=>r.lamps>=1.04);
  const summary={count:rows.length,peak:round(peak),sd:contrast,clipped,halo,
    [dusk?'first':'last']:limit?.paris,half:half?.paris};
  console.log(name,summary);
  assert(!halo&&contrast>3&&peak<12);
  return {summary,rows};
}
await mkdir(out,{recursive:true});
for(const k of ['ciel','versants','mur','relief','veille','logement','circuits','eau'])await load(k);
const result={sensor,boxes:{dome,chimneys,paving},fixed,days:[]};
for(const month of [6,12]){
  const solar=sun(Date.UTC(2026,month-1,21,12));
  const {lo,hi}=exposure(weather(solar.noon));
  for(const k of [lo,hi])for(const i of [0,1])await load('soleil-'+k+'-'+i);
  const morning=await direction(solar.sunrise+70*minute,month+'-est');
  const evening=await direction(solar.sunset-70*minute,month+'-ouest');
  const noon=await direction(solar.noon,month+'-midi');
  const same=morning.blocked.filter((v,i)=>v&&evening.blocked[i]&&noon.blocked[i]).length;
  assert(morning.sample.ray[0]>0&&evening.sample.ray[0]<0&&same>0);
  const dawn=await passage(solar.sunrise,month+'-lever');
  const dusk=await passage(solar.sunset,month+'-coucher');
  assert(dusk.summary.first&&dusk.summary.half&&dusk.summary.clipped===0);
  result.days.push({month,same,morning:morning.sample,noon:noon.sample,evening:evening.sample,dawn,dusk});
  for(const key of Object.keys(maps))if(key.startsWith('soleil-'))delete maps[key];
}
// Même front reconstitué que dans Lumiere.html, de l'averse au séchage.
const water=[];
for(let i=0;i<=2000;i++){
  const {at,light}=sceneAt('pluie',i/2000);
  water.push({at,...describe(at),rate:round(light.rate),stone:round(light.wet),
    metal:round(light.zinc),road:round(light.road)});
}
const clearing=water.find(r=>r.at>=Date.UTC(2026,8,14,18,0));
assert(clearing.metal<clearing.stone&&clearing.stone<clearing.road);
result.clearing=clearing;
result.moisture=water.filter((_,i)=>!(i%10));
await writeFile(file('mesures.json'),JSON.stringify(result,null,2)+'\n');
