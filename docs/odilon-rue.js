import {cadrage} from './odilon-optique.js';
import {hash} from './odilon-vent.js';
import {sensor,streetBox} from './odilon-voie.js';
import {traffic,parked} from './odilon-trafic.js';
import {traveller} from './odilon-passants.js';
import {automobile} from './odilon-vehicules.js';
import {shadeFor} from './odilon-phares.js';
import {asphalt} from './odilon-asphalte.js';
import {relief} from './odilon-relief.js';

function compose(c,f,{road,water,paper,halos}){
  const {x,height}=cadrage(f),k=height/sensor.height;
  const {x:left,y:top,w,h}=streetBox;
  c.save();
  c.beginPath();c.rect(f.left,0,f.right-f.left,f.seam);c.clip();
  c.translate(x-sensor.width*.5*k,0);
  c.scale(k,k);
  c.imageSmoothingQuality='medium';
  c.drawImage(road,left,top);
  if(water){
    c.globalCompositeOperation='lighter';
    c.drawImage(water,left,top);
    c.globalCompositeOperation='source-over';
  }
  c.drawImage(paper,left,top,w,h);
  c.globalCompositeOperation='lighter';
  c.drawImage(halos,left,top,w,h);
  c.restore();
}

function renderer(){
  const simulate=traffic(),buffer=relief(),paving=asphalt();
  let map,p,frame,dirty,last;
  function develop(pixels,light){
    map=pixels;
    p=light;
    buffer.develop(map);
    paving.develop(map,p);
    dirty=true;
  }
  function render(weather,t){
    if(!map)return;
    if(!dirty&&frame&&t===frame.time)return last;
    frame=simulate(t,weather);
    paving.begin(weather,p,frame.time,dirty);
    let cars=0,walking=0,riding=0;
    function draw(a){
      const walk=a.type==='walk',bike=a.type==='bike'||a.type==='scooter';
      const material=shadeFor(a,map,p,weather,frame.time);
      if(material.alpha<.002)return;
      paving.actor(a,material);
      const model=walk||bike?traveller(a):automobile(a.type);
      buffer.draw(model,a,walk?.911+.144*hash(a.id+24):1,material.shade);
      if(walk)walking++;
      else if(bike&&!a.parked)riding++;
      else if(!a.parked)cars++;
    }
    // Les voitures garées conservent leurs couleurs, leurs ombres et leur
    // profondeur entre deux lectures de la lumière. Une roue peut en cacher
    // une autre, quel que soit l'ordre dans lequel les passants arrivent.
    if(dirty){
      parked.forEach(draw);
      paving.save();
      buffer.save();
      dirty=false;
    }else buffer.clear();
    frame.actors.forEach(draw);
    paving.finish(frame.signals);
    buffer.print();
    paving.lights(buffer);
    const status={cars,walking,riding,signals:frame.signals,time:frame.time};
    return last={road:paving.road,water:weather.road>.005?paving.water:null,
      paper:buffer.paper,halos:paving.halos,status};
  }
  return {render,develop};
}

// Le balcon peut confier le travail de profondeur à un autre fil. Un seul
// instant en cours, sans file d'images à rattraper après une pause.
const layers=['road','water','paper','halos'];
function closeImages(frame){
  if(frame)for(const name of layers)frame[name]?.close?.();
}
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){
  const job=renderer();
  self.onmessage=({data})=>{
    if(data.pixels)return job.develop(data.pixels,data.p);
    const frame=job.render(data.weather,data.time);
    const result={status:frame.status},images=[];
    for(const name of layers)if(frame[name]){
      result[name]=frame[name].transferToImageBitmap();
      images.push(result[name]);
    }
    self.postMessage(result,images);
  };
  self.postMessage(null);
}

// Les workers n'héritent pas de la table d'imports du document. Dans la
// page autonome, résoudre uniquement les dépendances embarquées de la rue.
function moduleURL(url,urls){
  const prefix='data:text/javascript;base64,';
  if(!url.startsWith(prefix))return url;
  if(urls.has(url))return urls.get(url);
  const bytes=Uint8Array.from(atob(url.slice(prefix.length)),c=>c.charCodeAt(0));
  const source=new TextDecoder().decode(bytes).replace(/\bfrom\s*['"](odilon\/odilon-[a-z]+\.js)['"]/g,
    (_,name)=>'from "'+moduleURL(import.meta.resolve(name),urls)+'"');
  const resolved=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
  urls.set(url,resolved);
  return resolved;
}

function parallel(){
  if(!globalThis.OffscreenCanvas?.prototype.transferToImageBitmap)return;
  const urls=new Map();
  let worker,busy=false,ready=false,latest;
  function release(){
    for(const url of urls.values())URL.revokeObjectURL(url);
    urls.clear();
  }
  function discard(){
    closeImages(latest);
    latest=null;
  }
  function stop(){
    worker?.terminate();
    worker=null;
    release();
    discard();
  }
  try{
    worker=new Worker(moduleURL(import.meta.url,urls),{type:'module',name:'Passants'});
    worker.onmessage=({data})=>{
      if(!data){
        release();
        ready=true;
        return;
      }
      discard();
      busy=false;
      latest=data;
    };
    worker.onerror=e=>{e.preventDefault();stop()};
    worker.onmessageerror=stop;
  }catch{stop();return}
  function develop(pixels,p){
    worker?.postMessage({pixels,p});
  }
  function take(weather,time){
    if(!worker||!ready)return;
    const frame=latest;
    latest=null;
    if(!busy){
      busy=true;
      worker.postMessage({weather,time});
    }
    return frame;
  }
  return {develop,take,stop,get running(){return !!worker}};
}

export function streetView(animate=false){
  let helper,local,pixels,light,dirty,epoch,frozen,shown,previous;
  function develop(map,p){
    pixels=map;
    light=p;
    dirty=true;
    helper?.develop(map,p);
  }
  function drop(){
    closeImages(shown);
    shown=null;
  }
  function draw(c,f,weather,t,reduced=false,managed=false){
    if(!pixels)return;
    // L'heure à l'ouverture décale les passages. Seul le temps d'observation
    // les fait ensuite avancer. Le replay a une origine fixe et peut reculer.
    epoch??=Math.floor(weather.h*3600)+weather.yearDay%13*947;
    if(reduced)frozen??=shown?.status.time??t+epoch;
    else if(frozen!=null){epoch=frozen-t;frozen=null}
    const time=managed?t:frozen??t+epoch;
    if(animate&&helper===undefined&&!managed&&!reduced&&shown){
      helper=parallel()??null;
      helper?.develop(pixels,light);
    }
    const live=helper?.running&&!managed&&!reduced;
    if(live&&previous!==time){
      const next=helper.take(weather,time);
      // Un dessin de secours a pu dépasser une réponse tardive. Ne pas
      // remonter la file d'une image à l'arrivée de cette réponse.
      if(next&&next.status.time<=time&&(!shown||next.status.time>=shown.status.time)){
        drop();
        shown=next;
      }else closeImages(next);
    }
    if(!live||!shown||Math.abs(shown.status.time-time)>.16){
      local??=renderer();
      if(dirty){local.develop(pixels,light);dirty=false}
      drop();
      shown=local.render(weather,time);
    }
    previous=time;
    compose(c,f,shown);
    return {...shown.status,mode:live?'worker':'canvas'};
  }
  function stop(){
    helper?.stop();
    drop();
  }
  return {draw,develop,stop};
}
