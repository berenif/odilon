// Devantures vues en enfilade. Conserver les emplacements du relevé et
// le tampon de profondeur du quartier, y compris derrière les passants.
import {lieux} from './odilon-adresses.js';
import {Volume} from './odilon-volumes.js';
import {materials} from './odilon-vehicules.js';
import {section} from './odilon-voie.js';
import {shadeFor} from './odilon-phares.js';
import {transmission} from './odilon-eclairement.js';
import {rgba} from './odilon-relief.js';

const {coat,cloth,glass,steel,rubber,plate,boots,bag}=materials;
const interieur=30,ampoule=31;
const toiles=[0xd09d57,0xa66052,0x697f89,0x8c9148,0x706093];
const cache=new Map();
export function devanture(f){
  const {nom,guirlande}=f;
  const ouverture=Math.round(f.porte*10),deploiement=Math.round(f.store*16);
  const cle=[nom,ouverture,deploiement,guirlande].join('.');
  if(cache.has(cle))return cache.get(cle);
  const g=new Volume(),d=deploiement/16;
  const etal=nom==='table'||nom==='pain'||nom==='galerie';
  // Deux vantaux coulissants, un filet de lumière là où la porte s'ouvre.
  g.box(interieur,-.06,0,1.43,.07,3.55,2.77);
  for(const s of [-1,1]){
    g.box(coat,-.17,s*1.78,1.48,.21,.128,2.94);
    g.box(glass,-.13,s*(.42+.069*ouverture),1.31,.074,.83,2.49);
    g.box(steel,-.18,s*(.05+.069*ouverture),1.31,.06,.052,2.49);
    g.box(steel,-.19,s*.91,1.42,.09,.075,2.71);
    g.box(coat,-.22,s*1.34,.26,.18,.84,.42);
    if(etal){
      g.box(bag,-.25,s*1.32,.81,.24,.84,.09);
      if(nom==='pain')for(let k=-1;k<=1;k++)
        g.rod(cloth,[-.27,s*1.32+k*.195,.82],[-.35,s*1.32+k*.23,1.4],.058,.081);
      if(nom==='galerie'){
        g.box(bag,-.23,s*1.33,1.69,.13,.74,1.09);
        g.box(cloth,-.31,s*1.33,1.69,.04,.62,.97);
      }
    }
  }
  g.box(coat,-.19,0,2.93,.32,3.82,.31);
  // L'enseigne est perpendiculaire à la façade. Les petits motifs
  // géométriques distinguent le four, le cadre et la table du restaurant.
  if(etal){
    g.box(steel,-.65,-1.89,3.73,1.33,.06,.072);
    g.box(coat,-.97,-1.89,3.34,.74,.12,.65);
    if(nom==='pain'){
      for(const x of [-1.12,-.9])g.rod(cloth,[x-.09,-1.98,3.12],[x+.09,-1.98,3.53],.07);
    }else{
      g.box(cloth,-.97,-1.97,3.34,.48,.06,.42);
      g.box(nom==='table'?interieur:coat,-.97,-2.015,3.34,.32,.045,.27);
    }
    const w=.27+1.47*d,z=3.12-.55*d;
    for(let i=0;i<11;i++){
      const y=-1.87+i*.34,mat=i%2&&nom==='pain'?plate:coat;
      g.panel(mat,[-.1,y,3.18],[-w,y,z],[-w,y+.34,z],[-.1,y+.34,3.18]);
      g.box(mat,-w,y+.17,z-.078,.048,.34,.16);
    }
    if(!deploiement&&!ouverture)
      for(let j=0;j<9;j++)g.box(boots,-.345,0,.24+j*.277,.05,3.45,.249);
  }else if(nom==='porche'){
    g.rod(steel,[-.1,-.35,3.28],[-.82,-.35,3.15],.045);
    g.oval(interieur,-.81,-.35,3.02,.16,.16,.19);
  }else{
    g.box(coat,-.52,0,2.93,1.04,3.85,.127);
    for(const s of [-1,1])g.box(steel,-.92,s*1.74,2.87,.08,.08,.24);
  }
  if(guirlande)for(let k=-4;k<=4;k++){
    const x=etal?-.32-1.47*d:-.43;
    g.oval(ampoule,x,k*.43,2.85-(etal?.55*d:0)+.009*k*k,.057,.063,.071,4);
  }
  const mesh=g.finish();
  if(cache.size>=100)cache.clear();
  cache.set(cle,mesh);
  return mesh;
}

export function vitrines(buffer,faces,map,p,weather,time){
  for(const f of faces){
    const {v,u,color}=lieux[f.nom];
    const actor={v,u,z:section(v).z+.14,angle:0,parked:true,id:v,person:v,coat:color,
      accent:f.nom==='galerie'?toiles[f.expo]:0xe5bd73};
    const material=shadeFor(actor,map,p,weather,time);
    const [r,g,b]=p.horizon,d=transmission(v+12,weather.visibility);
    const warm=l=>rgba(r+(244*l-r)*d+.5,g+(181*l-g)*d+.5,b+(100*l-b)*d+.5);
    // L'éclairement des réverbères dépasse l'unité au crépuscule.
    // Limiter la couleur avant l'empaquetage des canaux sur huit bits.
    const nuit=Math.min(1,p.lamps/2.08);
    const vitre=warm(.13+(.34+.38*nuit)*f.lampe);
    const diode=warm(.35+.65*nuit);
    buffer.draw(devanture(f),actor,1,(m,x,y,z)=>m===interieur?vitre:
      m===ampoule?diode:material.shade(m,x,y,z));
  }
}
