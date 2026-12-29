import {clamp,mix,smooth} from './odilon-stage.js';

// Baies repérées sur la photo de nuit, dans le cadrage de 1672 × 941 pixels.
// Les deux vues du soir ont le même cadrage. Rien ne se superpose aux vues
// diurnes, où les immeubles ne se trouvent pas aux mêmes endroits.
// x, y, largeur, hauteur, geste, début, durée, intervalle entre deux gestes.
const rooms=[
  [951,675,17,14,'passage',.38,2.52,31.7],
  [745,658,13,15,'rideau',6.9,45.1,173],
  [940,676,7,14,'lampe',12.6,51,123.5],
  [740,692,10,12,'passage',17.2,2.02,47.8],
  [850,654,9,9,'rideau',38,35.6,152],
  [926,656,6,11,'lampe',46.8,49,133],
  [390,671,16,12,'passage',10.4,2.5,53.8],
  [482,648,12,14,'rideau',-18,32.8,137],
];
const boulevardPanes=[
  [1009,713,8,15,'lampe',-39,42.4,147.2],
  [923,770,10,19,'passage',5.2,2.49,49.2],
  [804,708,7,16,'rideau',24.6,69.3,150],
  [1286,735,10,17,'lampe',-25,43.2,105],
  [482,771,8,17,'passage',22.2,3.22,66.8],
  [1048,792,8,17,'lampe',-16.5,52.3,146],
  [531,727,9,15,'lampe',29.5,68,124],
  [555,781,9,17,'rideau',13.32,54,143]
];

const plates=new WeakMap();
function develop(photo,rooms,dx,dy){
  // Ne faire varier que la lumière déjà présente. La différence rouge-bleu
  // permet de conserver les croisillons, les bords flous et les occultations.
  const strip=document.createElement('canvas');
  strip.width=rooms.length*24;strip.height=24;
  const b=strip.getContext('2d',{willReadFrequently:true});
  rooms.forEach(([x,y,w,h],i)=>b.drawImage(photo,x-2-dx,y-2-dy,w+4,h+4,i*24,0,w+4,h+4));
  let plate;
  try{
    plate=b.getImageData(0,0,strip.width,strip.height).data;
  }catch(error){
    // Certains navigateurs refusent la lecture des photos ouvertes en file://.
    if(error.name==='SecurityError')return null;
    throw error;
  }
  b.clearRect(0,0,strip.width,strip.height);
  const panes=rooms.map(([x,y,w,h,gesture,start,duration,period],i)=>{
    const frame=b.createImageData(w+4,h+4),pixels=[];
    for(let v=0;v<h+4;v++)for(let u=0;u<w+4;u++){
      const j=4*(strip.width*v+i*24+u);
      const emission=plate[j]-plate[j+2];
      if(emission<15)continue;
      // Garder les bords moins clairs que le centre, même lampe éteinte.
      const alpha=255*smooth(14,35,emission)*emission/(emission+11);
      pixels.push({k:4*(v*frame.width+u),u:(u-1.5)/w,v:(v-1.5)/h,alpha});
    }
    return {x:x-2,y:y-2,w:w+4,h:h+4,gesture,start,duration,period,
      source:i*24,frame,pixels,previous:null};
  });
  return {strip,b,panes};
}

// Une tête et les épaules traversent la lumière au fond de la pièce.
// La pénombre est large à cette distance. Le haut de la vitre reste clair.
function shade(u,v,p){
  const x=mix(-.56,1.56,p);
  const upper=.36+.015*Math.sin(19*p);
  const d=Math.hypot((u-x)/.14,(v-upper)/.153);
  const head=1-smooth(.52,1.47,d);
  const shoulder=smooth(upper+.01,upper+.26,v)*
    (1-smooth(.11,.34,Math.abs(u-x+.055)));
  return .8*Math.max(head,shoulder);
}

export function quartier(c,f,art,light,t,rue=false){
  const {night=0,blue=0,soleil=0,rain=0,wetDay=0}=light;
  // Reprendre le fondu entre coucher du soleil et heure bleue de photograph().
  const dusk=soleil>0&&blue>0?(soleil+blue)*smooth(.045,.51,blue):blue;
  const opacity=(night+.79*dusk)*(1-.18*rain)*(1-wetDay);
  if(!(opacity>.001))return;
  const image=rue?art.lanternes:art.nuit;
  if(!plates.has(image))plates.set(image,rue?develop(image,boulevardPanes,260,500):develop(image,rooms,0,0));
  const atlas=plates.get(image);
  if(!atlas)return;
  const {strip,b,panes}=atlas;
  const height=Math.min(904,(f.seam-f.y0)/f.unit);
  const sy=(f.seam-f.y0+.5)/height;
  const tint=Math.round(32*dusk/(night+dusk));
  c.save();
  c.translate(f.x0,f.y0);
  c.scale(f.unit,sy);
  for(const a of panes){
    const {x,y,w,h,gesture,start,duration,period,source,frame}=a;
    if(f.px(x+w)<f.left||f.px(x)>f.right||y+h>=height)continue;
    const cycle=Math.floor((t-start)/period);
    const crossing=gesture==='passage';
    // Au passage suivant on traverse la pièce en sens inverse, après
    // une attente un peu différente. Aucun tirage à chaque image.
    const delay=crossing&&cycle!==0 ? .115*period*(1-Math.cos(2.4*cycle+.34*x)) : 0;
    const elapsed=t-start-cycle*period-delay;
    if(elapsed<0||elapsed>=duration)continue;
    const reverse=cycle%2!==0;
    const curtain=gesture==='rideau';
    const amount=crossing?elapsed/duration:
      smooth(0,curtain?2.54:.38,elapsed)*smooth(0,curtain?1.92:.29,duration-elapsed);
    // Une pièce éteinte ou un rideau immobile se redessine sans recalcul.
    if(a.previous!==amount||a.tint!==tint||a.reverse!==reverse){
      for(const {k,u,v,alpha} of a.pixels){
        const side=reverse?1-u:u;
        const shadow=crossing?shade(side,v,amount):curtain?
          .71*smooth(-.12,.12,mix(-.28,1.28,amount)-side+.084*(v-.5)):.90*amount;
        frame.data[k]=17+tint;
        frame.data[k+1]=20+1.32*tint;
        frame.data[k+2]=29+1.65*tint;
        frame.data[k+3]=alpha*clamp(shadow);
      }
      b.putImageData(frame,source,0);
      a.previous=amount;a.tint=tint;a.reverse=reverse;
    }
    c.globalAlpha=opacity;
    c.drawImage(strip,source,0,w,h,x,y,w,h);
  }
  c.restore();
}
