// Images clés du soleil et de l'air pour la copie de travail de Blender.
// Toute date passe par les mêmes calculs que l'observation et l'atelier.
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {zone,rooftop} from '../docs/odilon-soleil.js';
import {exposure} from '../docs/odilon-eclairement.js';
import {illumination} from '../docs/odilon-paris.js';
import {sequences,sceneAt} from '../atelier/lumiere/sequences.js';

const path=resolve(process.argv[2]??'dist/lumiere');
const clock=new Intl.DateTimeFormat('fr-FR',{timeZone:zone,hour:'2-digit',minute:'2-digit'});
const fps=25,last=fps*sequences.pluie.duration,keys=new Map();
function place(frame,study,k,name){
  const scene=sceneAt(study,k);
  const s=illumination(scene.light,scene.t),light=exposure(s);
  const {sun,beam,sky,lamps,rooms,penumbra,visibility,road,wet,zinc}=light;
  const {altitude,azimuth,clouds,night,soleil,rain,blue}=s;
  keys.set(frame,{frame,study,time:clock.format(scene.at),at:scene.at,name,altitude,azimuth,
    sun,beam,sky,lamps,rooms,penumbra,visibility,road,wet,zinc,clouds,night,soleil,rain,blue});
}

for(let i=1;i<=last;i+=10)place(i,'pluie',(i-1)/(last-1));
for(const [k,name] of sequences.pluie.stops)place(1+Math.round(k*(last-1)),'pluie',k,name);
place(1+Math.round(.63*(last-1)),'pluie',.63,'Retour du bulletin');
// Contrôles indépendants hors de la plage de lecture du parcours.
place(last+1,'juin',.5,'21 juin · midi solaire');
place(last+2,'decembre',.5,'21 décembre · midi solaire');
place(last+3,'brume',1,'Visibilité de 45 km');
place(last+4,'brume',4/7,'Visibilité de 3 km');
place(last+5,'brume',1/7,'Visibilité de 600 m');

const frames=Array.from(keys.values()).sort((a,b)=>a.frame-b.frame);
await mkdir(path,{recursive:true});
await writeFile(resolve(path,'chronologie.json'),JSON.stringify({rooftop,fps,last,frames},null,2)+'\n');
console.log(frames.length,'instants de Paris ·',last,'images et cinq positions fixes');
