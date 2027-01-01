import {closeImages,parallel,transfer} from './odilon-fil.js';
import {cadrage} from './odilon-optique.js';
import {clipStreet} from './odilon-stage.js';
import {hash} from './odilon-vent.js';
import {cle} from './odilon-hasard.js';
import {identite} from './odilon-population.js';
import {project,sensor,streetBox} from './odilon-voie.js';
import {traffic,parked} from './odilon-trafic.js';
import {quartier} from './odilon-quartier.js';
import {traveller} from './odilon-passants.js';
import {automobile,occupants} from './odilon-vehicules.js';
import {driverGlance} from './shared/vehicle.js';
import {shadeFor} from './odilon-phares.js';
import {asphalt} from './odilon-asphalte.js';
import {relief} from './odilon-relief.js';
import {vitrines} from './odilon-devantures.js';
import {jourLocal} from './odilon-adresses.js';
import {journal} from './odilon-souvenirs.js';
import {sources} from './odilon-echo.js';

function compose(c,f,{road,water,paper,halos},close){
  const {x:left,y:top,w,h}=streetBox;
  c.save();
  if(!close){
    const {x,height}=cadrage(f),k=height/sensor.height;
    clipStreet(c,f);
    c.translate(x-sensor.width*.5*k,0);
    c.scale(k,k);
  }
  c.imageSmoothingQuality='medium';
  c.drawImage(road,left,top,w,h);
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

function renderer(live=false){
  const buffers=[],paving=asphalt();
  let simulate=traffic(),map,p,frame,dirty,last,world,origin,history,rangee;
  function remember(events){
    history=events;simulate=null;frame=null;
  }
  function develop(pixels,light){
    map=pixels;
    p=light;
    paving.develop(map,p);
    dirty=true;
  }
  function render({weather,time:t,detail,seed,report,since,sample,cull,revision}){
    if(!map)return;
    // Changer le grossissement sans recommencer la simulation. Une seule
    // surface par résolution, réutilisée d'une prise à la suivante.
    const buffer=buffers[sample]??=relief(sample);
    if(buffer.paper!==last?.paper)dirty=true;
    if(!simulate||seed!==world||origin!==since){
      world=seed;
      origin=since;
      simulate=seed==null?traffic():quartier(seed,undefined,since,history,live||history?.expanded);
      frame=null;
    }
    if(!dirty&&frame&&t===frame.time&&last.status.detail===detail&&last.status.cull===cull)return last;
    // Dans une prise fixe, on peut changer l'heure de Paris en gardant
    // la même seconde de circulation. Reconstituer alors la file propre
    // à cette heure, comme si on avait ouvert l'étude directement ici.
    if(seed==null&&dirty&&frame?.time===t)simulate=traffic();
    frame=simulate(t,weather,report);
    // Changer le fond de profondeur seulement lors d'une rotation. Les
    // prises de lumière sans carnet conservent les repères de la maquette.
    const stationnes=frame.stationnes??parked;
    if(stationnes!==rangee){
      rangee=stationnes;
      dirty=true;
    }
    if(dirty)buffer.develop(map);
    paving.begin(weather,p,detail,dirty,sample);
    let culled=0,cars=0,walking=0,riding=0;
    const candidates=[];
    function draw(a){
      const walk=a.type==='walk',bike=a.type==='bike'||a.type==='scooter'||a.type==='kick';
      const parked=a.parked,count=walk||bike?null:occupants(a);
      if(count===0&&!parked)a={...a,parked:true};
      const material=shadeFor(a,map,p,weather,frame.time);
      if(material.alpha<.002)return;
      const model=walk||bike?traveller(a,undefined,sample>=4):
        automobile(a.type,a.signal!=null,a.delivery?.cargo,sample>=4?count:undefined);
      const scale=a.height?a.height/1.76:walk?.911+.144*hash(a.id+24):1;
      paving.actor(a,material,sample>=4?model:null,scale);
      const glance=model.driver?driverGlance(frame.time+a.id%61,a.curvature??0,a.wheelbase??0):0;
      if(buffer.draw(model,a,scale,material.shade,cull,glance)===false)culled++;
      if(walk){
        walking++;
        if(live&&material.alpha>.6&&a.alpha>.75&&(a.resident||a.neighbor||a.figure&&a.i!=null))
          candidates.push(a);
      }
      else if(bike&&!parked)riding++;
      else if(!parked)cars++;
    }
    // Les voitures garées conservent leurs couleurs, leurs ombres et leur
    // profondeur entre deux lectures de la lumière. Une roue peut en cacher
    // une autre, quel que soit l'ordre dans lequel les passants arrivent.
    if(dirty){
      stationnes.forEach(draw);
      paving.save();
      buffer.save();
      dirty=false;
    }else buffer.clear();
    if(frame.facades)vitrines(buffer,frame.facades,map,p,weather,frame.time);
    frame.interieur?.forEach(draw);
    frame.actors.forEach(draw);
    paving.finish(frame.signals);
    buffer.print();
    paving.lights(buffer);
    const status={revision,cull,culled,cars,walking,riding,signals:frame.signals,time:frame.time,detail,sample};
    if(live){
      status.visible=[];
      for(const a of candidates){
        const point=project(a.u,a.v,a.z+a.height*.7);
        // Le corps possède lui-même une épaisseur. Tester un peu devant
        // le buste une fois toutes les voitures et les façades dessinées.
        if(point.x<streetBox.x||point.x>=streetBox.x+streetBox.w||point.y<streetBox.y||point.y>=sensor.height||
           buffer.coverage({...point,depth:point.depth-.32},point.k*.13)<.7)continue;
        const group=a.infant?a.id:a.group;
        if(a.infant){
          const baby=project(a.u,a.v,a.z+a.height*.79);
          if(buffer.coverage({...baby,depth:baby.depth-.4},baby.k*.09)>.78)
            status.visible.push({who:a.infant,trip:cle(a.id,39214),group,x:baby.x,y:baby.y,v:Math.round(a.v),coat:a.accent});
        }
        status.visible.push({who:a.resident??a.neighbor??identite(a.i+20),trip:a.id,
          x:point.x,y:point.y,v:Math.round(a.v),group,code:a.garment?.code,outfit:a.outfit,coat:a.coat??0x495661});
      }
    }
    if(frame.events)Object.assign(status,{events:frame.events,sources:sources(frame,weather)});
    return last={road:paving.road,water:weather.road>.005?paving.water:null,
      paper:buffer.paper,halos:paving.halos,status};
  }
  return {render,develop,remember};
}

// Le balcon peut confier le travail de profondeur à un autre fil. Un seul
// instant en cours, sans file d'images à rattraper après une pause.
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){
  const job=renderer(true);
  self.onmessage=({data})=>{
    if(data.pixels)return job.develop(data.pixels,data.p);
    if(data.history)return job.remember(data.history);
    const {status,...images}=job.render(data);
    transfer(status,images);
  };
  self.postMessage(null);
}

// L'horloge des poses et le tirage sont indépendants. Une nouvelle
// lumière ou un autre carnet invalide aussi les images déjà en vol.
// En pause on peut garder un tirage plus fin au même grossissement.
function compatible({status},request){
  return status.revision===request.revision&&status.sample===request.sample&&
    status.cull===request.cull&&(request.detail<1||status.detail===1);
}

export function streetView(animate=false){
  let helper,local,exposure,localExposure,revision=0,world,frozen,shown,previous,origin,carnet,day,history;
  const receive=e=>{if(carnet&&e.key===carnet.key)carnet.update(previous,e.newValue)};
  function develop(pixels,p){
    exposure={pixels,p};
    revision++;
    helper?.send(exposure);
  }
  function remember(events){
    history=events;
    revision++;
    local?.remember(history);
    helper?.send({history});
  }
  function drop(){
    closeImages(shown);
    shown=null;
  }
  function draw(c,f,weather,t,reduced=false,managed=false,detail=1,seed,report,since,review,cull=false,close=false){
    if(!exposure)return;
    if(world!==seed||origin!==since){
      stop();
      helper=previous=frozen=day=history=undefined;
      world=seed;
      origin=since;
      if(animate&&seed!=null&&!managed){
        carnet=journal(seed,since,t);
        globalThis.addEventListener?.('storage',receive);
      }
    }
    // Garder le tirage complet, jusqu'aux clignotants, pendant la pause.
    // La reprise se recale sur l'instant absolu même après plusieurs jours.
    if(reduced&&!managed)frozen??=shown?.status.time??t;
    else frozen=undefined;
    const time=frozen??t;
    if(!animate&&history!==review)remember(review);
    // Figé jusqu'au lendemain, le programme social ne peut pas réagir
    // en boucle à la scène qu'il est en train de produire.
    if(carnet&&day!==jourLocal(time)){
      day=jourLocal(time);
      carnet.sync(time);
      remember(carnet.events);
    }
    // Garder les poses au même instant quand le grossissement change
    // ou que Paris reçoit une nouvelle lumière en mouvement réduit.
    const study=!animate&&!managed&&seed!=null&&c.getTransform().a*f.seam>2*sensor.height;
    // Au grand écran, la hauteur du gros plan n'est que de 135 pixels
    // sur le capteur. Garder les cheveux et les coutures à la résolution
    // de l'écran jusqu'à 810 lignes, sans alourdir la vue du balcon.
    const sample=close&&!cull&&detail>0?(c.getTransform().a>4?6:4):study?4:2;
    const request={revision,weather,time,detail,seed,report,since,cull,sample};
    if(frozen!=null&&shown&&compatible(shown,request)){
      compose(c,f,shown,close);
      return {...shown.status,mode:shown.local?'canvas':'worker'};
    }
    if(animate&&helper===undefined&&!managed&&!reduced&&shown){
      helper=parallel(import.meta.url,'Passants')??null;
      helper?.send(exposure);
      if(history)helper?.send({history});
    }
    const live=helper?.running&&!managed&&!reduced;
    const lapse=time-previous;
    let advanced=false;
    // Une image lente du navigateur n'est pas en soi une panne du worker.
    // Accepter la réponse à la demande précédente pendant le temps de
    // cette image. Après une vraie interruption, reprendre en synchrone.
    if(live&&lapse>0&&lapse<=.55){
      const next=helper.take(request);
      // Un dessin de secours a pu dépasser une réponse tardive. Ne pas
      // remonter la file d'une image à l'arrivée de cette réponse.
      if(next&&compatible(next,request)&&next.status.time<=time&&(!shown||next.status.time>=shown.status.time)){
        advanced=next.status.time>shown?.status.time;
        drop();
        shown=next;
      }else closeImages(next);
    }
    const refine=shown&&!compatible(shown,request);
    const late=shown&&lapse!==0&&(time<shown.status.time||
      time-shown.status.time>Math.min(.55,.16+(advanced?lapse:0)));
    if(!live||!shown||refine||late){
      if(!local){
        local=renderer(animate);
        if(history)local.remember(history);
      }
      if(localExposure!==exposure){
        local.develop(exposure.pixels,exposure.p);
        localExposure=exposure;
      }
      if(refine&&previous===time)request.time=shown.status.time;
      drop();
      shown=local.render(request);
      shown.local=true;
    }
    previous=time;
    compose(c,f,shown,close);
    if(!reduced&&!managed)carnet?.note(shown.status.events,shown.status.time);
    return {...shown.status,mode:shown.local?'canvas':'worker'};
  }
  function stop(){
    helper?.stop();
    globalThis.removeEventListener?.('storage',receive);
    carnet=undefined;
    drop();
  }
  return {draw,develop,stop};
}
