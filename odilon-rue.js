import {closeImages,parallel,transfer} from './odilon-fil.js';
import {cadrage} from './odilon-optique.js';
import {hash} from './odilon-vent.js';
import {sensor,streetBox} from './odilon-voie.js';
import {traffic,parked} from './odilon-trafic.js';
import {quartier} from './odilon-quartier.js';
import {traveller} from './odilon-passants.js';
import {automobile} from './odilon-vehicules.js';
import {shadeFor} from './odilon-phares.js';
import {asphalt} from './odilon-asphalte.js';
import {relief} from './odilon-relief.js';
import {vitrines} from './odilon-devantures.js';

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
  const buffer=relief(),paving=asphalt();
  let simulate=traffic(),map,p,frame,dirty,last,world,origin;
  function develop(pixels,light){
    map=pixels;
    p=light;
    buffer.develop(map);
    paving.develop(map,p);
    dirty=true;
  }
  function render(weather,t,detail,seed,report,since){
    if(!map)return;
    if(seed!==world||origin!==since){
      world=seed;
      origin=since;
      simulate=seed==null?traffic():quartier(seed,undefined,since);
      frame=null;
    }
    if(!dirty&&frame&&t===frame.time&&last.status.detail===detail)return last;
    // Dans une prise fixe, on peut changer l'heure de Paris en gardant
    // la même seconde de circulation. Reconstituer alors la file propre
    // à cette heure, comme si on avait ouvert l'étude directement ici.
    if(seed==null&&dirty&&frame?.time===t)simulate=traffic();
    frame=simulate(t,weather,report);
    paving.begin(weather,p,detail,dirty);
    let cars=0,walking=0,riding=0;
    function draw(a){
      const walk=a.type==='walk',bike=a.type==='bike'||a.type==='scooter'||a.type==='kick';
      const material=shadeFor(a,map,p,weather,frame.time);
      if(material.alpha<.002)return;
      paving.actor(a,material);
      const model=walk||bike?traveller(a):automobile(a.type,a.signal!=null);
      const scale=a.height?a.height/1.76:walk?.911+.144*hash(a.id+24):1;
      buffer.draw(model,a,scale,material.shade);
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
    if(frame.facades)vitrines(buffer,frame.facades,map,p,weather,frame.time);
    frame.actors.forEach(draw);
    paving.finish(frame.signals);
    buffer.print();
    paving.lights(buffer);
    const status={cars,walking,riding,signals:frame.signals,time:frame.time,detail};
    return last={road:paving.road,water:weather.road>.005?paving.water:null,
      paper:buffer.paper,halos:paving.halos,status};
  }
  return {render,develop};
}

// Le balcon peut confier le travail de profondeur à un autre fil. Un seul
// instant en cours, sans file d'images à rattraper après une pause.
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){
  const job=renderer();
  self.onmessage=({data})=>{
    if(data.pixels)return job.develop(data.pixels,data.p);
    const {status,...images}=job.render(data.weather,data.time,data.detail,data.seed,data.report,data.since);
    transfer(status,images);
  };
  self.postMessage(null);
}

export function streetView(animate=false){
  let helper,local,pixels,light,dirty,world,frozen,shown,previous;
  function develop(map,p){
    pixels=map;
    light=p;
    dirty=true;
    helper?.send({pixels:map,p});
  }
  function drop(){
    closeImages(shown);
    shown=null;
  }
  function draw(c,f,weather,t,reduced=false,managed=false,detail=1,seed,report,since){
    if(!pixels)return;
    if(world!==seed){
      stop();
      helper=previous=frozen=undefined;
      world=seed;
    }
    // Garder le tirage complet, jusqu'aux clignotants, pendant la pause.
    // La reprise se recale sur l'instant absolu même après plusieurs jours.
    if(reduced&&!managed)frozen??=shown?.status.time??t;
    else frozen=undefined;
    const time=frozen??t;
    if(frozen!=null&&shown){
      compose(c,f,shown);
      return {...shown.status,mode:shown.local?'canvas':'worker'};
    }
    if(animate&&helper===undefined&&!managed&&!reduced&&shown){
      helper=parallel(import.meta.url,'Passants')??null;
      helper?.send({pixels,p:light});
    }
    const live=helper?.running&&!managed&&!reduced;
    const lapse=time-previous;
    let advanced=false;
    // Une image lente du navigateur n'est pas en soi une panne du worker.
    // Accepter la réponse à la demande précédente pendant le temps de
    // cette image. Après une vraie interruption, reprendre en synchrone.
    if(live&&lapse>0&&lapse<=.55){
      const next=helper.take({weather,time,detail,seed,report,since});
      // Un dessin de secours a pu dépasser une réponse tardive. Ne pas
      // remonter la file d'une image à l'arrivée de cette réponse.
      if(next&&next.status.time<=time&&(!shown||next.status.time>=shown.status.time)&&
        (detail<1||next.status.detail===1)){
        advanced=next.status.time>shown?.status.time;
        drop();
        shown=next;
      }else closeImages(next);
    }
    const refine=detail===1&&shown&&shown.status.detail!==1;
    const late=shown&&lapse!==0&&(time<shown.status.time||
      time-shown.status.time>Math.min(.55,.16+(advanced?lapse:0)));
    if(!live||!shown||refine||late){
      local??=renderer();
      if(dirty){local.develop(pixels,light);dirty=false}
      const at=refine&&previous===time?shown.status.time:time;
      drop();
      shown=local.render(weather,at,detail,seed,report,since);
      shown.local=true;
    }
    previous=time;
    compose(c,f,shown);
    return {...shown.status,mode:shown.local?'canvas':'worker'};
  }
  function stop(){
    helper?.stop();
    drop();
  }
  return {draw,develop,stop};
}
