import {cadrage} from '../../docs/odilon-optique.js';
export {cadrage};

// Même convention que camera.py. U croît vers l'est de la rue, V vers le
// nord de la rue et Z désigne l'altitude NGF. La passe Z de Cycles mesure
// la profondeur dans l'axe optique de cette caméra perspective.
export function objectif({image,streetBearing,effectiveRadius,camera}){
  const {bearing,pitch,roll,focalPixels,position}=camera;
  const [a,b,c]=[bearing-streetBearing,pitch,roll].map(t=>t*Math.PI/180);
  const [u0,v0,z0]=position;
  return ([u,v,z])=>{
    const du=u-u0,dv=v-v0,dz=z-z0-(u*u+v*v)/(2*effectiveRadius);
    const east=du*Math.cos(a)-dv*Math.sin(a);
    const along=du*Math.sin(a)+dv*Math.cos(a);
    const up=dz*Math.cos(b)-along*Math.sin(b);
    const front=along*Math.cos(b)+dz*Math.sin(b);
    if(front<=0)return null;
    const x=image[0]/2+focalPixels*(east*Math.cos(c)-up*Math.sin(c))/front;
    const y=image[1]/2-focalPixels*(east*Math.sin(c)+up*Math.cos(c))/front;
    return {photo:[x,y],depth:front};
  };
}

// Position d'un point sur la chaussée. Part vaut 0 au trottoir ouest et 1 à l'est.
export function chaussee({sections},v,part){
  const i=sections.findIndex(s=>v<=s[0]);
  if(i<0||v<sections[0][0])return null;
  const a=sections[Math.max(i-1,0)],b=sections[i];
  const t=i?(v-a[0])/(b[0]-a[0]):0;
  const at=k=>a[k]+(b[k]-a[k])*t;
  return [at(2)+(at(3)-at(2))*part,v,at(1)];
}

export function vue({model,reference,outline},mix=0,trace=false,centered=false){
  return (ctx,f)=>{
    const {x,height,photoLeft,photoWidth}=cadrage(f,centered);
    const width=height*model.naturalWidth/model.naturalHeight;
    ctx.drawImage(model,x-width/2,0,width,height);
    if(mix>0){
      ctx.globalAlpha=mix;
      ctx.drawImage(reference,photoLeft,0,photoWidth,height);
      ctx.globalAlpha=1;
    }
    if(trace)ctx.drawImage(outline,x-width/2,0,width,height);
  };
}
