import {reserve} from './odilon-reserve.js';
import {cadrage} from './odilon-optique.js';
import {cityKernel,exposure} from './odilon-eclairement.js';
import {weatherSky,colours} from './odilon-voute.js';
import {clamp} from './odilon-stage.js';
import {sensor,streetBox} from './odilon-voie.js';
import {streetView} from './odilon-rue.js';

export {sensor};
function strip(a,b){
  const {width,height}=sensor;
  const x0=Math.max(0,Math.floor(a)-2);
  return {x0,w:Math.min(width,Math.ceil(b)+2)-x0,width,height};
}
export function region(f,rect){
  const {width,height}=sensor,{x}=cadrage(f);
  const a=width*.5+height*(f.left-x)/f.seam;
  const b=width*.5+height*(f.right-x)/f.seam;
  // Garder le balcon prêt pour le retour. Seul un gros plan qui déborde
  // de l'ouverture (écran très étroit, passant en bordure) élargit la bande.
  return rect?strip(Math.min(a,rect.x),Math.max(b,rect.x+rect.w)):strip(a,b);
}
function canvas(w,h){
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  return c;
}

export function sources(p,crop){
  const list=['relief','ciel','versants'];
  if(p.beam[0]>.0001){
    list.push('mur');
    for(const k of [p.lo,p.hi])list.push('soleil-'+k+'-0','soleil-'+k+'-1');
  }
  if(p.rooms>.00001||p.lamps>.00001)list.push('circuits');
  if(p.lamps>.00001)list.push('veille');
  if(p.road>.002)list.push('eau');
  if(!crop?.fullRoad||p.rooms>.00001)list.push('logement');
  return list;
}

async function read(id,image,crop){
  const img=await image(id);
  const {w,x0,height}=img.tile?{w:crop.width/8,height:crop.height/8}:
    id==='eau'?{w:img.naturalWidth,x0:0,height:img.naturalHeight}:crop;
  const buffer=canvas(w,height);
  const c=buffer.getContext('2d',{alpha:false,willReadFrequently:true});
  if(img.tile)c.drawImage(img,img.tile[0]*w,img.tile[1]*height,w,height,0,0,w,height);
  else c.drawImage(img,x0,0,w,height,0,0,w,height);
  const data=c.getImageData(0,0,w,height).data;
  buffer.width=buffer.height=1;
  img.removeAttribute('src');
  return data;
}

function updateStore(maps,request){
  for(const name in maps)if(!request.keep.includes(name))delete maps[name];
  Object.assign(maps,request.add);
}
function workerLoop(kernel,update){
  const maps={};
  self.onmessage=({data})=>{
    const {crop,p}=data;
    update(maps,data);
    const out=new Uint8ClampedArray(crop.w*crop.height*4);
    const street=new Uint8ClampedArray(crop.street.w*crop.street.h*4);
    kernel.prepare(p);
    kernel.render(maps,p,crop,out,0,crop.height,street);
    self.postMessage({out,street},[out.buffer,street.buffer]);
  };
}

function thread(){
  const url=URL.createObjectURL(new Blob(['(',workerLoop.toString(),')((',cityKernel.toString(),')(),',
    updateStore.toString(),');'],{type:'text/javascript'}));
  try{
    // WebKit lit l'URL de manière différée. Attendre la première réponse
    // avant de la libérer et garder le repli si le chargement échoue.
    const worker=new Worker(url,{name:'Rue Laffitte'});
    const job={worker,url};
    worker.onerror=e=>{e.preventDefault();job.failed=true};
    return job;
  }catch{
    URL.revokeObjectURL(url);
    return null;
  }
}

// Même calcul par bandes si le navigateur n'autorise pas les Workers.
// Une aile continue à battre pendant la préparation de la lumière.
async function local(kernel,maps,data){
  const {p,crop}=data;
  const out=new Uint8ClampedArray(crop.w*crop.height*4);
  const street=new Uint8ClampedArray(crop.street.w*crop.street.h*4);
  updateStore(maps,data);
  kernel.prepare(p);
  let t=performance.now();
  for(let y=0;y<crop.height;y+=36){
    kernel.render(maps,p,crop,out,y,Math.min(crop.height,y+36),street);
    if(performance.now()-t>9){
      await new Promise(resolve=>setTimeout(resolve,0));
      t=performance.now();
    }
  }
  return {out,street};
}

function developer(image){
  let job=thread(),kernel;
  function release(){
    if(job?.url)URL.revokeObjectURL(job.url);
    if(job)job.url=null;
  }
  function stop(){
    job?.worker.terminate();
    release();
    job=null;
  }
  let previous,loaded=[];
  const maps={};
  async function render(p,crop){
    if(previous?.w!==crop.w||previous.x0!==crop.x0||previous.generation!==crop.generation)loaded=[];
    const keep=sources(p,crop),add={};
    const todo=keep.filter(name=>!loaded.includes(name));
    async function batch(){
      while(todo.length){
        const id=todo.pop();
        add[id]=await read(id,image,crop);
      }
    }
    await Promise.all([batch(),batch()]);
    const data={add,keep,crop,p};
    let pixels;
    if(job){
      const {worker}=job;
      let timer;
      try{
        pixels=await new Promise((resolve,reject)=>{
          if(job.failed)return reject();
          timer=setTimeout(reject,8000);
          worker.onmessage=e=>resolve(e.data);
          worker.onerror=event=>{event.preventDefault();reject()};
          worker.onmessageerror=reject;
          worker.postMessage(data,Object.values(add).map(a=>a.buffer));
        });
        release();
      }catch{
        stop();
        loaded=[];
        return render(p,crop);
      }finally{clearTimeout(timer)}
    }else pixels=await local(kernel??=cityKernel(),maps,data);
    previous=crop;
    loaded=keep;
    return pixels;
  }
  return {render,stop,get mode(){return job?'worker':'canvas'}};
}

export const parisView=options=>cityView(options);
export async function cityView({view,path='lumiere/',redraw=()=>{},animate=false}={}){
  const store=reserve(path);
  const render=developer(store.image),sky=weatherSky(await store.image('nuages'));
  const street=view?.street??streetView(animate);
  const regionFor=view?.region??region;
  let band;
  let shown,last,waiting=0,stamp=-Infinity,serial=0,error=null,change=0;
  let next=null,blending=false,tick=0,duration=.86,previousLight;
  const scratch=canvas(1,1),prints=new WeakMap();
  function paint(frame,pixels,old){
    const c=old??canvas(frame.w,frame.height);
    if(prints.has(c))prints.get(c).key=null;
    if(c.width!==frame.w)c.width=frame.w;
    c.getContext('2d').putImageData(new ImageData(pixels,frame.w,frame.height),0,0);
    return c;
  }
  function request(f,light,options){
    return develop(regionFor(f),light,options);
  }
  async function develop(crop,light,{instant=false,t=0,fade=.86}={}){
    // Pendant un redimensionnement, laisser finir la passe en cours puis
    // aller directement à la dernière taille demandée.
    if(waiting){
      next={crop,light,instant,t,fade};
      return;
    }
    const p=exposure(light);
    crop.generation=store.generation;
    crop.street=view?.box??streetBox;
    if(view){
      p.camera=view.camera;
      p.autumn=light.calendar>=901?clamp((.55-light.season)*1.6):0;
      p.winter=clamp(-light.season*1.6-.42);
    }
    waiting=performance.now()||1;
    stamp=t;
    try{
      const data=await render.render(p,crop);
      const canvas=paint(crop,data.out,last?.canvas);
      // Les pixels du trottoir portent déjà la part locale du faisceau.
      // Ne pas appliquer au trafic l'ombre de la fenêtre une deuxième fois.
      street.develop(data.street,p.cloud?{...p,cloud:null,beam:p.cloud.beam,sunlit:p.cloud.sunlit}:p);
      const same=crop.w===shown?.crop.w&&crop.x0===shown.crop.x0;
      last=shown;
      shown={canvas,crop,at:light.h,elevation:light.altitude,visibility:light.visibility,
        layers:sources(p,crop).length,coarse:store.coarse,ms:performance.now()-waiting};
      error=null;
      blending=!!same&&!instant;
      previousLight=light;
      band=p;
      change=Math.max(t,tick);
      duration=fade;
      serial++;
    }catch(e){
      if(!shown)throw e;
      error=String(e);
      stamp=t+7;
    }finally{
      waiting=0;
    }
    if(next){
      const latest=next;
      next=null;
      return develop(latest.crop,latest.light,latest);
    }
    redraw();
  }
  function update(f,light,t,reduced=false,rect){
    const crop=regionFor(f,rect);
    refresh(crop,light,t,reduced);
    // Le gros plan peut déjà être prêt pendant le tirage du balcon élargi.
    const {x0,w}=rect?strip(rect.x,rect.x+rect.w):crop;
    return !!shown&&shown.crop.x0<=x0&&shown.crop.x0+shown.crop.w>=x0+w;
  }
  function refresh(crop,light,t,reduced){
    // Si le mouvement s'arrête pendant un fondu, le balcon mettra en
    // cache ce fond fixe. Prendre la dernière lumière en entier.
    if(reduced)blending=false;
    if(band&&!waiting)void store.prepare(band.lo,band.hi);
    const moved=shown&&(shown.crop.w!==crop.w||shown.crop.x0!==crop.x0);
    if(waiting)return;
    if(error&&t<stamp&&t>=stamp-9)return;
    const reset=t<stamp-9||t<tick-.1;
    const refine=shown?.crop.generation!==store.generation;
    const delay=reduced?2.45:light.shade>.025||light.rain>.01?.99:1.55;
    if(!moved&&!reset&&!refine&&t-stamp<delay)return;
    // Quand le ciel et les ombres sont stables, le passage du temps seul
    // ne justifie pas une nouvelle lecture de chaque pixel de la rue.
    const a=previousLight,b=light;
    const drift=a?.cloudsAbove&&b.cloudsAbove?
      Math.hypot(a.cloudsAbove.x-b.cloudsAbove.x,a.cloudsAbove.y-b.cloudsAbove.y)*b.cloudsAbove.amount:0;
    if(!moved&&!reset&&!refine&&!error&&a&&t-stamp<30&&a.yearDay===b.yearDay&&Math.abs(a.h-b.h)<.009&&
       drift<3&&!!a.cloudsAbove===!!b.cloudsAbove&&
       (a.night===1&&b.night===1||Math.abs(a.angle-b.angle)<.033)&&
       Math.abs(a.shade-b.shade)<.015&&Math.abs(a.sunlit-b.sunlit)<.009&&
       Math.abs(a.dhi-b.dhi)<2&&Math.abs(a.rain-b.rain)<.012&&
       Math.abs(a.clouds-b.clouds)<.014&&Math.abs(a.snow-b.snow)<.018&&
       Math.abs(a.wet-b.wet)<.012&&Math.abs(a.road-b.road)<.012&&Math.abs(a.zinc-b.zinc)<.012&&
       Math.abs(a.visibility/b.visibility-1)<.01)return;
    void develop(crop,light,{t,instant:reduced||moved||reset});
  }
  function draw(ctx,f,light,t,reduced){
    tick=t;
    const filter=ctx.imageSmoothingQuality;
    // Les nuages glissent lentement. Ne pas recalculer la réduction du
    // capteur et de ses arêtes à chaque infime déplacement du ciel.
    ctx.imageSmoothingQuality='low';
    sky(ctx,f,light,t,reduced);
    ctx.imageSmoothingQuality=filter;
    if(!shown)return;
    const {x,height}=view?.framing??cadrage(f),{crop}=shown;
    const k=height/crop.height;
    const l=x+(crop.x0-crop.width*.5)*k;
    const amount=blending?clamp((t-change)/duration):1;
    const dpr=ctx.getTransform().a;
    const left=Math.floor(l*dpr),dx=l*dpr-left;
    const width=crop.w*k*dpr,high=(height+.01)*dpr;
    const w=Math.ceil(width+dx),h=Math.ceil(high);
    const key=[dx,width,high,filter].join('/');
    function print(source){
      let copy=prints.get(source);
      if(copy?.key===key)return copy.sheet;
      const sheet=copy?.sheet??canvas(w,h);
      if(sheet.width!==w||sheet.height!==h){sheet.width=w;sheet.height=h}
      const c=sheet.getContext('2d');
      c.clearRect(0,0,w,h);
      c.imageSmoothingQuality=filter;
      c.drawImage(source,dx,0,width,high);
      prints.set(source,{key,sheet});
      return sheet;
    }
    let result=print(shown.canvas);
    if(amount<1&&last){
      // Même position fractionnaire aux deux extrémités du fondu.
      // Addition prémultipliée pour conserver la couverture de la brume.
      if(scratch.width!==w||scratch.height!==h){scratch.width=w;scratch.height=h}
      const c=scratch.getContext('2d');
      c.clearRect(0,0,w,h);
      c.globalCompositeOperation='lighter';
      c.globalAlpha=1-amount;
      c.drawImage(print(last.canvas),0,0);
      c.globalAlpha=amount;
      c.drawImage(result,0,0);
      result=scratch;
    }else blending=false;
    ctx.save();
    ctx.scale(1/dpr,1/dpr);
    ctx.drawImage(result,left,0);
    ctx.restore();
    if(!reduced)view?.ripples(ctx,result,t,light);
  }
  // La matrice du contexte projette directement le capteur sur le cadre
  // rapproché. Ne pas agrandir en mémoire les 3 456 colonnes de la ville.
  function detail(ctx,rect,light,t){
    tick=t;
    const amount=blending?clamp((t-change)/duration):1;
    // La ville est translucide dans la brume. Remettre le ciel derrière
    // la pierre à chaque image, même pendant le fondu entre deux lumières.
    const {x,y,w,h}=rect;
    ctx.fillStyle='rgb('+colours(light).horizon.map(Math.round).join(',')+')';
    ctx.fillRect(x-1,y-1,w+2,h+2);
    if(amount<1&&last){
      const left=Math.floor(x)-1,top=Math.floor(y)-1;
      const width=Math.ceil(w)+3,height=Math.ceil(h)+3;
      if(scratch.width!==width||scratch.height!==height){scratch.width=width;scratch.height=height}
      const c=scratch.getContext('2d');
      c.clearRect(0,0,width,height);
      c.save();
      c.globalCompositeOperation='lighter';
      c.globalAlpha=1-amount;
      c.drawImage(last.canvas,last.crop.x0-left,-top);
      c.globalAlpha=amount;
      c.drawImage(shown.canvas,shown.crop.x0-left,-top);
      c.restore();
      ctx.drawImage(scratch,left,top);
    }else{
      blending=false;
      ctx.drawImage(shown.canvas,shown.crop.x0,0);
    }
  }
  return {request,update,draw,detail,street:street.draw,stop(){render.stop();street.stop()},
    get serial(){return serial},get blending(){return blending},
    get status(){
      if(!shown)return {ready:false};
      const {canvas,...fields}=shown;
      return {...fields,ready:true,serial,lo:band.lo,hi:band.hi,mode:view?.name??render.mode,backend:render.mode,waiting:!!waiting,error};
    }};
}
