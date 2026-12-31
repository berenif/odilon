import {reserve} from './odilon-reserve.js';
import {avenueLife} from './odilon-avenue.js';
import {silhouettes,distant} from './odilon-mobilite.js';
import {camera,project} from './odilon-projection.js';
import {relief} from './odilon-relief.js';
import {shadeFor,lightsOn} from './odilon-phares.js';
import {cityView} from './odilon-lumiere.js';
const {width,height,box,origin}=camera;
const lamps=camera.lamps.map(([u,v,z])=>({u,v,z}));
function frame(c,f){
  c.beginPath();c.rect(f.left,0,f.right-f.left,f.seam);c.clip();
  const k=Math.max(f.seam/height,(f.right-f.left)/width);
  c.translate((f.left+f.right-width*k)/2,f.seam-height*k);
  c.scale(k,k);
}
function glow(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,'transparent');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}

function masks(reliefImage){
  const sheet=document.createElement('canvas');
  sheet.width=width;sheet.height=height;
  const c=sheet.getContext('2d',{willReadFrequently:true});
  function read(image){
    if(image.naturalWidth!==width||image.naturalHeight!==height)throw Error('Prise de Manhattan incompatible');
    c.clearRect(0,0,width,height);
    c.drawImage(image,0,0);
    return c.getImageData(0,0,width,height).data;
  }
  const map=read(reliefImage);
  const depth=new Float32Array(box.w*box.h);
  for(let i=0;i<depth.length;i++){
    const j=4*(box.y*width+i);
    depth[i]=(256*map[j]+map[j+1])*.01+.055;
  }
  // Les scintillements suivent uniquement les surfaces visibles de l’étang.
  const pond=new Path2D();
  let first=height,end=0;
  for(let y=0;y<height;y++){
    let left=-1;
    for(let x=0;x<width;x++){
      const water=map[(y*width+x)*4+2]===2;
      if(water&&left<0){left=x;first=Math.min(first,y);end=y+1}
      if(!water&&left>=0){pond.rect(left,y,x-left,1);left=-1}
    }
  }
  function ripples(ctx,sheet,t,w){
    ctx.save();ctx.clip(pond);
    ctx.globalAlpha=.23;
    const amplitude=.4+Math.abs(w.wind)*2;
    for(let y=first;y<end;y+=2){
      const offset=amplitude*Math.sin(t*2.7+y*1.72)*Math.cos(y*.25-t);
      ctx.drawImage(sheet,0,y,width,2,offset,y,width,2);
    }
    ctx.restore();
  }
  return {depth,ripples};
}

function signalHead(c,signal){
  const z={green:2.91,amber:3.22,red:3.53}[signal.signal];
  const color={green:'#5effb2',amber:'#ffc437',red:'#ff4523'}[signal.signal];
  for(const [x,y] of [[-7.27,19],[7.27,13]]){
    const p=project(x,y-.245,z);
    c.fillStyle=color;c.beginPath();c.arc(p.x,p.y,p.k*.112,0,Math.PI*2);c.fill();
    glow(c,p.x,p.y,p.k*.27,color+'99');
  }
}

// Empreinte métrique sur le plan de contact. L'orientation des ombres
// de la file suit les axes du véhicule jusque dans le premier plan.
function contact(c,a,intensity,sun){
  const bus=a.kind==='bus';
  const rx=a.vehicle?(bus?1.23:.92):.27;
  const ry=a.vehicle?(bus?4.56:2.08):.27;
  const reach=intensity*(a.vehicle?.49:.63);
  c.fillStyle='rgba(12,14,24,.23)';
  for(const size of [1.14,.91]){
    c.beginPath();
    for(let i=0;i<16;i++){
      const angle=Math.PI*i/8;
      const x=Math.cos(angle),y=Math.sin(angle);
      const along=Math.min(0,x*sun[0]+y*sun[1]);
      const pt=project(a.u+x*rx*size+along*reach*sun[0],a.v+y*ry*size+along*reach*sun[1],a.z);
      if(!i)c.moveTo(pt.x,pt.y);
      else c.lineTo(pt.x,pt.y);
    }
    c.fill();
  }
}

function headlights(c,a,light,buffer){
  const front=a.angle!==0;
  const power=Math.max(lightsOn(light),!front&&a.stopped?1:0);
  if(power<.04)return;
  const length={bus:4.54,taxi:2.22,compact:1.55,van:2.52,saloon:2.29}[a.kind];
  const color=front?'#ffebc4':'#ff2a0a';
  for(const side of [-1,1]){
    const x=a.u+side*(a.kind==='bus'?.86:.67),y=a.v-length;
    const p=project(x,y,a.kind==='bus'?.72:.63);
    if(p.depth<2)continue;
    const visible=buffer.coverage(p,p.k*.08);
    if(!visible)continue;
    c.save();c.globalAlpha=power*visible;
    glow(c,p.x,p.y,p.k*.27,color);
    if(light.road>.02){
      const road=project(x,y,-.63);
      c.globalAlpha*=light.road*.69;
      c.translate(road.x,road.y);c.scale(1,4.2);
      glow(c,0,0,road.k*.24,color);
    }
    c.restore();
  }
}

export async function newYorkView({redraw}={}){
  const {depth,ripples}=masks(await reserve('lumiere/').image('masques'));
  const model=silhouettes(),buffer=relief(1,camera);
  buffer.develop(depth);buffer.save();
  let pixels,p;
  function develop(data,light){
    pixels=data;
    p=light;
    stamp=null;
  }
  function sunlight(pos){
    const x=Math.floor(pos.x),y=Math.floor(pos.y)-box.y;
    if(x<0||x>=width||y<0||y>=box.h)return 0;
    return pixels[4*(y*width+x)+2]/255;
  }
  let last,status,stamp;
  const layer=document.createElement('canvas');
  layer.width=width;layer.height=height;
  const c=layer.getContext('2d');
  function street(ctx,f,w,time,frozen,managed,detail){
    if(!frozen||last==null)last=time;
    const key=[Math.floor(last*30),w.key,detail].join('/');
    if(stamp===key){
      ctx.save();frame(ctx,f);ctx.drawImage(layer,0,0);ctx.restore();
      return status;
    }
    stamp=key;
    const {signal,list}=avenueLife(last,w);
    c.save();c.clearRect(0,0,width,height);signalHead(c,signal);
    buffer.clear();
    const vehicles=[];
    let pedestrians=0;
    for(const a of list){
      const pos=project(a.u,a.v,a.z);
      if(pos.depth<4||pos.x< -3*pos.k||pos.x>width+3*pos.k||pos.y>height+5*pos.k)continue;
      if(!a.vehicle&&pos.k<(detail===0?10:5))continue;
      const full=model(a,w);
      const mesh=pos.k<(detail===0?48:32)?distant(full):full;
      const view={lamps,depth:pos.depth,sun:sunlight(pos),x:(a.u-origin[0])/pos.depth,
        y:(a.v-origin[1])/pos.depth,z:(a.z+.9-origin[2])/pos.depth};
      const {shade}=shadeFor(a,null,p,w,last,view);
      if(buffer.coverage(pos,pos.k*.12)>.25)contact(c,a,w.sunlit*view.sun,p.sun);
      buffer.draw(mesh,a,1,shade);
      if(a.vehicle)vehicles.push(a);
      else pedestrians++;
    }
    buffer.print();
    c.drawImage(buffer.paper,box.x,box.y);
    c.globalCompositeOperation='lighter';
    for(const a of vehicles)headlights(c,a,w,buffer);
    c.restore();
    ctx.save();frame(ctx,f);ctx.drawImage(layer,0,0);ctx.restore();
    status={time:last,signal,vehicles:vehicles.length,pedestrians};
    return status;
  }
  const {right,down,forward,focal}=camera;
  return cityView({redraw,path:'new-york/lumiere/',view:{
    name:'manhattan',box,ripples,camera:{right,down,forward,focus:focal/height},
    framing:{x:width/2,height},region:()=>({width,height,x0:0,w:width,fullRoad:true}),
    street:{develop,draw:street,stop(){}}
  }});
}
