// Mesurer la précision de la vue livrée sur des angles distincts des trajectoires
// du précalcul. Les témoins géométriques sont produits par lumiere/controle.py.
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {position,sun} from '../docs/odilon-soleil.js';
import {cityKernel,exposure} from '../docs/odilon-eclairement.js';
import {conditions} from '../docs/odilon-meteo.js';
import {illumination} from '../docs/odilon-paris.js';

const dir=process.argv[2];
if(!dir)throw Error('Indiquer le répertoire des témoins');
const load=name=>JSON.parse(readFileSync(join(dir,name+'.json'),'utf8'));
const almanac=load('almanach');
let altitude=0,azimuth=0;
for(const [at,h,a] of almanac){
  const pt=position(at);
  altitude=Math.max(altitude,Math.abs(pt.altitude-h));
  const diff=Math.abs(pt.azimuth-a);
  azimuth=Math.max(azimuth,Math.min(diff,360-diff));
}
const {samples:n,times}=load('temoins');
const bytes=readFileSync(join(dir,'temoins.bin'));
assert.equal(bytes.length,n*(4+times.length*2));
const ids=new Int32Array(bytes.buffer,bytes.byteOffset,n);
const maps=new Map();
async function data(k,part){
  const name='soleil-'+k+'-'+part;
  if(maps.has(name))return maps.get(name);
  const buffer=readFileSync(new URL('../docs/lumiere/'+name+'.webp',import.meta.url));
  const values=await sharp(buffer).removeAlpha().raw().toBuffer();
  const cut=new Uint8Array(3*n);
  for(let i=0;i<n;i++)for(let c=0;c<3;c++)cut[3*i+c]=values[3*ids[i]+c];
  maps.set(name,cut);
  return cut;
}

const kernel=cityKernel();
const scores=[];
let offset=n*4,incident=0,offscreen=0,wrong=0,error=0,received=0;
for(const t of times){
  const l=illumination(conditions(t),0);
  const p=exposure({...l,clouds:.09,shade:0,rain:0,snow:0});
  const [a,b,c,d]=await Promise.all([data(p.lo,0),data(p.lo,1),data(p.hi,0),data(p.hi,1)]);
  let count=0,extra=0,miss=0,err=0,incoming=0;
  for(let j=0;j<n;j++){
    const dot=bytes[offset+j]/255;
    if(dot<.02)continue;
    count++;
    const truth=bytes[offset+n+j],lit=truth&1;
    const mask=kernel.lightThrough(a,b,c,d,j*3,p);
    incoming+=dot;
    if(!lit&&truth&2)extra++;
    if((mask>.5)!==!!lit)miss++;
    err+=dot*Math.abs(mask-lit);
  }
  offset+=2*n;
  incident+=count;
  offscreen+=extra;
  wrong+=miss;
  error+=err;
  received+=incoming;
  scores.push({utc:new Date(t).toISOString(),altitude:l.altitude,azimuth:l.azimuth,
    incidence:count,horsChamp:extra,accord:1-miss/count,erreurPonderee:err/incoming});
}
const shadow=month=>{
  const noon=sun(Date.UTC(2026,month,21,12)).noon;
  const {altitude,azimuth}=position(noon);
  return {utc:new Date(noon).toISOString(),altitude,azimuth,ombreMetres:1/Math.tan(altitude*Math.PI/180)};
};
const summary={ephemeride:{reference:'PyEphem, pression nulle',heures:almanac.length,
  ecartMaxHauteur:altitude,ecartMaxAzimut:azimuth},juin:shadow(5),decembre:shadow(11),
  ombres:{heures:times.length,echantillons:n,incidences:incident,horsChamp:offscreen,
    accord:1-wrong/incident,erreurPonderee:error/received}};
console.log(JSON.stringify(summary,null,2));
assert(altitude<.05&&azimuth<.05);
assert(offscreen>0&&wrong/incident<.08&&error/received<.08);
const out=new URL('../dist/lumiere/',import.meta.url);
mkdirSync(out,{recursive:true});
writeFileSync(new URL('controle-soleil.json',out),JSON.stringify({...summary,scores},null,2)+'\n');
