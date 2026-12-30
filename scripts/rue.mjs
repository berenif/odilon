// Passage du moteur de rue à la copie Blender. Le fichier intermédiaire
// contient des poses et des énergies, sans aucune image du balcon.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {mkdir,writeFile} from 'node:fs/promises';
import sharp from 'sharp';
import {zone,rooftop} from '../docs/odilon-soleil.js';
import {exposure} from '../docs/odilon-eclairement.js';
import {illumination} from '../docs/odilon-paris.js';
import {signals} from '../docs/odilon-voie.js';
import {traffic,parked} from '../docs/odilon-trafic.js';
import {automobile,materials,bodywork,foyer} from '../docs/odilon-vehicules.js';
import {optiques} from '../docs/odilon-cycles.js';
import {traveller,poseIndex} from '../docs/odilon-passants.js';
import {pigments,blinking,lightsOn} from '../docs/odilon-phares.js';
import {hash} from '../docs/odilon-vent.js';
import {rushHour} from '../atelier/lumiere/sequences.js';

const folder=resolve(process.argv[2]??'dist/calcul');
const clock=new Intl.DateTimeFormat('fr-FR',{timeZone:zone,hour:'2-digit',minute:'2-digit',second:'2-digit'});
const fps=25,last=fps*72,simulate=traffic(),frames=[],lenses=signals.map(s=>({...s,keys:[]}));
const batches=new Map(),types=new Map(),meshes=[];
const fixed=x=>Math.round(x*1e5)*1e-5;
const markers=new Map([[0,'Départ'],[25,'Feu de Lorette'],[36,'Orange'],[39,'Rouge'],
  [42,'Passage piéton'],[51,'Reflets'],[61,'File'],[71,'Avant le vert']]);

function register(a){
  const walk=a.type==='walk',bike=a.type==='bike',human=walk||a.type in optiques;
  const zero=human?traveller(a,0):automobile(a.type);
  if(!types.has(zero)){
    const poses=[Array.from(zero.vertices)];
    if(walk||bike)for(let i=1;i<24;i++){
      const rig=traveller(a,i);
      assert.deepEqual(rig.faces,zero.faces);
      poses.push(Array.from(rig.vertices));
    }
    types.set(zero,meshes.length);
    const smooth=[],n=zero.vertexNormals;
    if(n)for(let i=0;i<zero.faces.length;i+=4){
      const j=3*zero.faces[i];
      smooth.push(Number(!!(n[j]||n[j+1]||n[j+2])));
    }
    meshes.push({type:a.type,poses,faces:Array.from(zero.faces),smooth,rotations:zero.rotations});
  }
  const body=human?null:bodywork(a.type);
  const lamp=body?foyer(body,true):walk?null:[0,...optiques[a.type].slice(2)];
  return {type:a.type,id:a.id,fixed:!!a.parked,shape:types.get(zero),
    body,lamp,scale:walk?.911+.144*hash(a.id+24):1,
    colours:pigments(a),keys:[]};
}
function sample(a,frame,t){
  const key=(a.parked?'stationnement/':'')+a.type+'/'+a.id;
  if(!batches.has(key))batches.set(key,register(a));
  const actor=batches.get(key);
  if(actor.keys.length)assert.equal(actor.keys.at(-1)[0]+1,frame);
  const phase=actor.type==='walk'||actor.type==='bike'?(24+poseIndex(a))%24:0;
  actor.keys.push([frame,...[a.u,a.v,a.z,a.angle].map(fixed),phase,fixed(a.brake??0),
    Number(blinking(a,t)),fixed(a.alpha??1),fixed(a.distance??0)]);
}
parked.forEach(a=>sample(a,1,0));
for(let i=0;i<last;i++){
  const t=i/fps,frame=i+1,{at,light}=rushHour(t);
  const s=illumination(light,t),state=simulate(t,s);
  for(const a of state.actors)sample(a,frame,t);
  state.signals.forEach((value,k)=>{
    const row=lenses[k].keys;
    if(value!==row.at(-1)?.[1])row.push([frame,value]);
  });
  if(i%fps===0||frame===last){
    const {sun,beam,sky,lamps,rooms,penumbra,visibility,road,wet,zinc,homes,city}=exposure(s);
    const {altitude,azimuth,clouds,night,soleil,rain,blue}=s;
    frames.push({frame,time:clock.format(at),at,name:markers.get(t),altitude,azimuth,
      sun,beam,sky,lamps,rooms,penumbra,visibility,road,wet,zinc,clouds,night,soleil,rain,blue,
      power:lightsOn(s),homes:Array.from(homes),city:Array.from(city)});
  }
}
const actors=Array.from(batches.values());
const plan={rooftop,fps,last,frames,actors,meshes,materials,lenses};
await mkdir(folder,{recursive:true});
await writeFile(resolve(folder,'rue.json'),JSON.stringify(plan)+'\n');
const map=await sharp(fileURLToPath(new URL('../docs/lumiere/circuits.webp',import.meta.url))).removeAlpha().raw().toBuffer();
assert.equal(map.length,3456*1440*3);
await writeFile(resolve(folder,'circuits.rgb'),map);
console.log(actors.length,'trajets et stationnements ·',meshes.length,'maillages ·',last,'images');
