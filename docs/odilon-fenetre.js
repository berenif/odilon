// Repère de l'appui existant dans blender/appui.py. Le nez est à 3,49 m,
// la butée intérieure à 2,97 m. L'ouverture est déduite des deux montants
// et du bord supérieur du plan. Le débord de 12 cm reste une hypothèse.
import {clamp,mix,smooth} from './odilon-stage.js';
import {rooftop} from './odilon-soleil.js';
import {horizon} from './lumiere/horizon.js';

const patches=new WeakMap();
const rad=Math.PI/180,scale=3.49/(40*1672/36);
export const opening=Object.freeze({
  width:(1599-196)*scale,height:941*.961*scale,depth:3.49-2.97,lintel:.12,
  visible:3.49*(1-(.961-.542)/(1-.542))
});

export function through({azimuth,altitude},x=0,inset=.16,z=.18){
  const a=(azimuth-rooftop.bearing)*rad,b=altitude*rad;
  const front=Math.cos(a)*Math.cos(b),right=Math.sin(a)*Math.cos(b),up=Math.sin(b);
  const sector=Math.floor(azimuth);
  const roof=mix(horizon[sector%360],horizon[(sector+1)%360],azimuth-sector);
  if(front<=0||altitude<=roof-.46)return 0;
  // Coordonnées du rayon à la face extérieure du mur puis au bout du linteau.
  const side=opening.width*.5-Math.abs(x+inset*right/front);
  const top=opening.height-z-(inset+opening.lintel)*up/front;
  const softness=.016+.007*(inset+opening.lintel)/(front*front);
  return smooth(roof-.46,roof+.46,altitude)*smooth(0,.049,front)*
    smooth(-softness,softness,side)*smooth(-softness,softness,top);
}

export function ledgeLight(light,frame,pos){
  const {left,right,seam,h}=frame;
  const x=pos?.feet?.x??pos?.x??(left+right)*.5;
  const y=pos?.feet?.y??pos?.y??frame.mid;
  const w=((x-left)/(right-left)-.5)*opening.width;
  const inset=clamp((y-seam)/(h-seam))*opening.visible;
  const a=(light.azimuth-rooftop.bearing)*rad,b=light.altitude*rad;
  const dx=Math.cos(b)*Math.sin(a),dy=Math.sin(b),dz=-Math.cos(b)*Math.cos(a);
  const fly=pos?.air?smooth(.012,.22,(seam-y)/h):0;
  const open=(through(light,w,inset,.17)*2+through(light,w-.12,inset,.12)+
    through(light,w+.12,inset,.22))*.25;
  const direct=mix(open,smooth(.6,5.6,light.altitude),fly);
  // Les façades ensoleillées font face à l'oiseau dans l'ombre de la pièce.
  const bounce=clamp(dz)*light.sunlit;
  const sunlit=light.sunlit*direct;
  const warm=light.warm*(.23+.72*direct)+.19*bounce;
  const sky=light.sky*(.933+.09*direct)+.15*bounce+.082*light.night+.05*light.blue;
  const elevation=Math.max(.098,dy);
  const k=smooth(0,.31,direct);
  const keyDirection=[mix(-.58,dx,k),mix(.674,dy,k),mix(.404,dz,k)];
  const length=Math.hypot(...keyDirection)||1;
  return {...light,sky,warm,sunlit,bounce,direct,
    keyDirection:keyDirection.map(n=>n/length),ray:[dx,dy,dz],
    outsideSun:light.sunlit,projection:[-dx/elevation,-.197*dz/elevation]};
}

export function sillSun(light,f,x,y){
  if(light.outsideSun===undefined)return light.sunlit;
  const w=((x-f.left)/(f.right-f.left)-.5)*opening.width;
  const inset=clamp((y-f.seam)/(f.h-f.seam))*opening.visible;
  return light.outsideSun*through(light,w,inset,.01);
}

// La carte d'ombre du linteau est petite et réutilisée entre les poses.
// Elle garde les mêmes coordonnées sur le calcaire que le calcul du plumage.
export function lightSill(c,f,light){
  const {left,right,seam,h}=f;
  c.save();
  c.beginPath();c.rect(left,seam,right-left,h-seam+.5);c.clip();
  const exposure=clamp(.17+.16*light.shade+.08*light.clouds-.115*light.bounce);
  c.fillStyle='rgb(10 17 30)';
  c.globalAlpha=exposure;
  c.fillRect(left,seam,right-left,h-seam+1);
  if(light.sunlit>.002&&Math.cos((light.azimuth-rooftop.bearing)*rad)>0){
    c.globalCompositeOperation='screen';
    const rows=28,cols=256;
    let map=patches.get(c);
    if(!map){
      const plane=document.createElement('canvas');
      plane.width=cols;plane.height=rows;
      const paint=plane.getContext('2d');
      map={plane,paint,pixels:paint.createImageData(cols,rows)};
      patches.set(c,map);
    }
    const {plane,paint,pixels}=map;
    const green=228-49*light.soleil,blue=191-70*light.soleil;
    for(let i=0,k=0;i<rows;i++){
      const inset=(i+.5)*opening.visible/rows;
      for(let j=0;j<cols;j++,k+=4){
        const w=((j+.5)/cols-.5)*opening.width;
        pixels.data[k]=255;
        pixels.data[k+1]=green;
        pixels.data[k+2]=blue;
        pixels.data[k+3]=through(light,w,inset,0)*light.sunlit*127;
      }
    }
    paint.putImageData(pixels,0,0);
    c.globalAlpha=1;
    c.imageSmoothingEnabled=true;
    c.drawImage(plane,left,seam,right-left,h-seam+.5);
  }
  c.restore();
}
