// Le ciel n'occupe qu'une bande de quelques degrés au-dessus de la butte.
// Même lumière de l'air dans les trouées, sur l'horizon et entre les plans.
import {clamp,mix,smooth} from './odilon-stage.js';
import {rooftop} from './odilon-soleil.js';
import {cadrage} from './odilon-optique.js';
import {skySpeed} from './odilon-eclaircies.js';

const palette=[
  // Hauteur solaire, haut du cadre, ligne d'horizon, lumière et ombre des nuages
  [-15,[15,24,44],[48,52,68],[79,72,76],[19,27,42]],
  [-9,[22,40,67],[70,76,97],[98,90,103],[36,46,68]],
  [-6,[48,73,112],[102,111,145],[152,132,147],[49,63,93]],
  [-3.6,[68,97,146],[167,148,174],[247,164,137],[73,82,119]],
  [-1.4,[96,129,174],[218,161,156],[255,157,113],[103,98,134]],
  [.7,[112,148,190],[242,181,150],[255,188,128],[129,117,146]],
  [4.6,[124,156,195],[254,203,162],[255,214,177],[133,133,156]],
  [10,[122,163,205],[249,224,204],[254,240,217],[136,151,170]],
  [23,[118,164,203],[225,227,224],[250,248,237],[127,144,167]],
  [46,[98,151,201],[210,222,229],[247,248,246],[129,148,174]],
  [68,[88,144,203],[211,226,239],[249,249,250],[125,147,173]]
];
const blend=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
const rgb=c=>'rgb('+c.map(Math.round).join(',')+')';
export function colours(l){
  const k=l.altitude>=palette.at(-1)[0]?palette.length-1:Math.max(1,palette.findIndex(x=>x[0]>=l.altitude));
  const a=palette[k-1],b=palette[k],t=clamp((l.altitude-a[0])/(b[0]-a[0]));
  const [high,low,lit,shadow]=a.slice(1).map((v,i)=>blend(v,b[1+i],t));
  const wet=clamp(l.rain+.74*l.snow);
  const ceiling=smooth(.41,1,l.clouds);
  const fog=1-smooth(350,8900,l.visibility);
  const dark=smooth(7,-9,l.altitude);
  const mist=blend([174-48*wet,183-47*wet,189-45*wet],[67,65,68],dark);
  const over=blend([151-80*wet,165-76*wet,181-73*wet],[40,42,52],dark);
  const bottom=blend([212-60*wet,215-56*wet,216-53*wet],[80,68,67],dark);
  const zenith=blend(blend(high,over,ceiling),mist,fog*.92);
  const horizon=blend(blend(low,bottom,ceiling),mist,fog);
  const crown=blend(blend(lit,bottom,ceiling*.82),mist,fog);
  const shade=blend(blend(shadow,over.map(x=>x*.7),ceiling*.86),mist,fog);
  return {zenith,horizon,crown,shade,dark,fog,ceiling};
}

export function weatherSky(source){
  const tile=document.createElement('canvas'),s=tile.getContext('2d',{willReadFrequently:true});
  const w=tile.width=source.naturalWidth,h=tile.height=source.naturalHeight;
  s.drawImage(source,0,0);
  const volume=s.getImageData(0,0,w,h).data;
  let key='',travel=0,prior,hour,day;
  // Deux canaux d'éclairement du même nuage. Son côté clair change avec
  // l'azimut, même si le mouvement des nuages est réduit.
  const texture=s.createImageData(w,h);
  function paint(l,{shade,crown,ceiling,fog}){
    const toward=.5+.5*Math.sin((l.azimuth-rooftop.bearing)*Math.PI/180);
    const pixels=texture.data;
    const opacity=smooth(0,.53,l.clouds)*(.947-.27*l.night)*(1-.8*fog);
    const ramp=1.18-.41*ceiling;
    for(let y=0;y<h;y++){
      const high=1-y/h;
      const fade=smooth(0,.41,high)*opacity;
      for(let j=4*w*y;j<4*w*(y+1);j+=4){
        const density=volume[j];
        const d=mix(volume[j+2],volume[j+1],toward)/Math.max(1,density);
        const white=clamp((d-.126)*ramp+.114*(1-high));
        pixels[j]=mix(shade[0],crown[0],white);
        pixels[j+1]=mix(shade[1],crown[1],white);
        pixels[j+2]=mix(shade[2],crown[2],white);
        pixels[j+3]=fade*density;
      }
    }
    s.putImageData(texture,0,0);
  }
  return (ctx,f,l,t,reduced)=>{
    const col=colours(l),{zenith,horizon,dark,fog,ceiling}=col;
    const {x,height}=cadrage(f);
    const gradient=ctx.createLinearGradient(0,0,0,height*.6);
    gradient.addColorStop(0,rgb(zenith));
    gradient.addColorStop(.265,rgb(blend(zenith,horizon,.36)));
    gradient.addColorStop(.77,rgb(horizon));
    gradient.addColorStop(1,rgb(horizon));
    ctx.fillStyle=gradient;
    ctx.fillRect(f.left-1,0,f.right-f.left+2,height+1);
    const sig=[Math.round(l.altitude*3),Math.round(l.clouds*48),Math.round(fog*30),
      Math.round(l.rain*26),Math.round(l.snow*16),Math.round(l.azimuth*.3)].join('/');
    // En continu, de petites variations peuvent partager la même texture.
    // Si l'horloge de Paris change à pose fixe, ou si on rembobine, le
    // ciel doit prendre la teinte demandée sans hériter de la vue précédente.
    const seek=t<prior||t===prior&&(l.h!==hour||l.yearDay!==day);
    if(key!==sig||seek){paint(l,col);key=sig}
    const dt=t-(prior??t);
    if(l.travel==null&&!reduced&&dt>0&&dt<2)travel+=dt*skySpeed(l);
    prior=t;hour=l.h;day=l.yearDay;
    const span=height*5.87;
    const offset=((l.travel??travel)/5.87+.44)%1;
    let left=x+(offset-.5)*span;
    while(left>f.left)left-=span;
    // Le vent déplace le champ sans réinitialiser son origine à chaque relevé.
    for(let a=left;a<f.right;a+=span)ctx.drawImage(tile,a,-.022*height,span,.439*height);
    // À l'aube, l'est est à droite de la rue. Au couchant, l'ouest est à gauche.
    const side=Math.sin((l.azimuth-rooftop.bearing)*Math.PI/180);
    const warm=(1-dark)*(1-smooth(2,20,l.altitude))*(1-fog)*(1-ceiling);
    if(warm>.001){
      const wash=ctx.createLinearGradient(x-height*.94,0,x+height*.94,0);
      wash.addColorStop(side>0?1:0,'#ffb566');
      wash.addColorStop(side>0?0:1,'#da9e8d00');
      ctx.globalAlpha=warm*.28*Math.abs(side);
      ctx.fillStyle=wash;
      ctx.fillRect(f.left-1,0,f.right-f.left+2,height);
      ctx.globalAlpha=1;
    }
  };
}
