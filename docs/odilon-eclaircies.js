// Ombres des cumulus proches. Le banc visible dans le téléobjectif est
// beaucoup plus loin (14 à 16 km). Seul le vent leur est commun.
import {ease,mix,smooth} from './odilon-stage.js';
import {noise} from './odilon-vent.js';
import {ny} from './odilon-ville.js';
import {optics} from './odilon-optique.js';

// Déplacement en mètres dans les axes de la rue. En direct, intégrer les
// vents successifs sans déplacer tout le ciel à la réception d'un bulletin.
// Les prises de l'atelier peuvent revenir à un instant sans lire les précédents.
const angle=(optics.bearing-optics.street)*Math.PI/180;
const sin=Math.sin(angle),cos=Math.cos(angle);
export function drift({cross=0,along=0},t,previous){
  const last=previous&&t>=previous.t?previous:{t:0,x:0,y:0};
  const dt=t-last.t;
  return {t,x:last.x+dt*(cos*cross+sin*along),y:last.y+dt*(cos*along-sin*cross)};
}

export function bank(light,t,uniform,wind){
  if(ny)return null;
  const {altitude,clouds,rain,snow,sunlit}=light;
  const weight=smooth(.12,.47,clouds)*(1-smooth(.79,.99,clouds))*
    smooth(8,18,altitude)*smooth(.04,.31,sunlit)*(1-smooth(0,.41,rain+snow));
  if(!(weight>.001))return null;
  const {x,y}=wind??light.displacement??drift(light,t);
  return {x,y,base:uniform*(1-weight),amount:.96*weight,threshold:.76+(.5-clouds)*.81};
}

// Deux échelles de turbulence. Les axes obliques évitent de projeter un
// quadrillage régulier sur les îlots. Le point (0,0) est celui de l'appui.
function layer(x,y){
  const line=Math.floor(y);
  return mix(noise(x+line*173),noise(x+(line+1)*173),ease(y-line));
}
export function shadeAt(bank,u=0,v=0){
  const {base,amount,threshold}=bank,x=bank.x-u,y=bank.y-v;
  const density=layer(1.61+(x+.32*y)/206,y/276)+.5*layer(11.15+(x-.57*y)/96,(y+.14*x)/135);
  return base+amount*smooth(threshold-.265,threshold+.265,density);
}

// Sur le plan horizontal de l'appui, l'intersection d'un rayon solaire
// issu de P est (Px-Pz*Sx/Sz, Py-Pz*Sy/Sz). Seule la différence de hauteur
// intervient. Prélever les densités une fois par tirage, en mètres, avant
// tout recadrage. Le capteur couvre ±0,24 en largeur et ±0,11 en hauteur.
export function shadowMap(bank,[sx,sy,sz]){
  const step=20,reach=(255/5.45)**2/step;
  const dx=sx/sz,dy=sy/sz;
  const mid=Math.ceil(reach*(.27+.11*Math.abs(dx)))+1;
  const cols=mid*2+1,rows=Math.ceil(reach*(1.01+.11*Math.abs(dy)))+2;
  const data=new Float32Array(cols*rows);
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    data[y*cols+x]=shadeAt(bank,(x-mid)*step,y*step);
  }
  return {step,dx,dy,mid,cols,data};
}
