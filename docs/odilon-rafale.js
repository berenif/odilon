// Le front d'air qui anime les feuilles traverse aussi le plumage.
// Reconstituer les dernières fractions de seconde à l'heure de la pose,
// sans intégrateur dépendant de la cadence ou de l'ordre des sous-images.
import {clamp,smooth} from './odilon-stage.js';
import {gustAt,noise} from './odilon-vent.js';

export function plumeWind(t,{wind=0,gust=0,along=0,turbulence=0},turn,gain=1){
  const strength=gain*smooth(0,1.3,Math.max(gust,7*Math.abs(wind),Math.abs(along)));
  if(!(strength>0))return null;
  const pressure=new Float32Array(12);
  const inward=clamp(-along/17,-.55,.55);
  let across=0,wrist=0,tail=0,up=0;
  for(let i=0;i<pressure.length;i++){
    const time=t-i*.033;
    const air=gustAt(time,wind,turbulence);
    const speed=Math.min(1,Math.hypot(air,inward));
    // Les pointes légères vibrent surtout quand la rafale prend
    // sous les couvertures. Les longues rémiges filtrent ces remous.
    const ripple=.67*(noise(time*7.9+18)-.5)+.39*(noise(time*12.7+37)-.5);
    pressure[i]=strength*speed*(1+ripple*Math.min(1.28,turbulence*1.41));
    if(i<5)across+=air*.2;
    if(i>=2&&i<7){
      wrist+=air*.2;
      up+=speed*.2;
    }
    if(i>=4)tail+=air*.125;
  }
  // Axes locaux du torse. Amortir le changement de direction lorsque
  // le vent tombe. Un vent de dos prend à rebrousse-plume.
  const c=Math.cos(turn),s=Math.sin(turn),speed=Math.hypot(across,inward,.12);
  const x=(across*c+inward*s)/speed,z=(inward*c-across*s)/speed;
  const passage=.024/(1+.85*speed);
  // Origine de chaque pièce au repos, en millimètres depuis le bassin.
  // Le côté abrité est atteint plus tard, avec une pression moindre.
  function patch(u,v,lag,lift){
    return {pressure,x,z,passage,lag:lag+passage*(u*x+v*z),lift:lift*(1+.25*x)};
  }
  const wing=side=>patch(54,39*side,4.7,.84-.34*side*z);
  // La pointe d'une longue plume est derrière son pivot. Pour suivre
  // le vent, son angle de lacet est opposé à la composante locale en Z.
  const yaw=air=>strength*(air*s-inward*c);
  return {
    crown:patch(90,0,3.8,.59),neck:patch(72,0,4.2,.82),back:patch(0,0,4.6,.81),
    wing:{'-1':wing(-1),1:wing(1)},wrist:yaw(wrist),tail:yaw(tail),up:strength*up
  };
}

// Interpolation le long du front. Les brins voisins partagent une
// impulsion, même si la définition du maillage change entre deux poses.
// Les mèches les plus souples finissent leur course un peu plus tard.
export function plumeLift({pressure,x,z,passage,lag,lift},u,v,flex=0){
  const index=clamp(lag+passage*(u*x+v*z)+.27*flex,0,pressure.length-1);
  const i=Math.min(index|0,pressure.length-2);
  return lift*(pressure[i]+(pressure[i+1]-pressure[i])*(index-i));
}
