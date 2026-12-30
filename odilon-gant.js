// Une seule courbe en coordonnées de rue pour l'objet et la main.
// Le rendez-vous du calendrier donne une estimation de la pose sur le
// potelet. Le geste du passant en vue prime sur cette heure.
import {smooth,mix,clamp} from './odilon-stage.js';
import {section} from './odilon-voie.js';

export const bas={x:.49,h:.047},haut={x:.316,h:.895};

export function gesteGant(a,t){
  const u=clamp((t-a.waitingSince)/a.duration);
  const sol=a.objet.stage==='lost';
  const phase=smooth(.318,.714,u);
  const approche=smooth(.044,.27,u)*(1-smooth(.756,.975,u));
  const penche=smooth(.007,.263,u)*(1-smooth(.742,.997,u));
  const courbe=Math.sin(phase*Math.PI);
  const x=sol?mix(bas.x,haut.x,phase)+.118*courbe:haut.x+.365*phase;
  const h=sol?mix(bas.h,haut.h,phase)+.042*courbe:haut.h+.158*courbe-.039*phase;
  const flexion=penche*(sol?1-.62*phase:.38*(1-.83*phase));
  return {x,h,approche,flexion,u};
}

export function cibleGant(a,hand,scale){
  const {x,h,approche}=gesteGant(a,a.time),v=a.objet.v;
  const {east,z}=section(v),dx=(east+x-a.u)/scale,dy=(v-a.v)/scale;
  const c=Math.cos(a.angle),s=Math.sin(a.angle);
  const but=[dx*c-dy*s,dy*c+dx*s,(z+.14+h+.019-a.z)/scale];
  return hand.map((v,i)=>mix(v,but[i],approche));
}

export function synchroniserGant(traces,a,t){
  const e=a.objet;
  const i=traces.findIndex(obj=>obj.id===e.id);
  if(a.mission==='drop'){
    const d=(a.v-e.v)*a.dir;
    if(d>.59){
      if(i<0&&t<e.start)traces.push(e);
      return;
    }
    if(i>=0)traces.splice(i,1);
    // Le gant quitte la poche côté bordure puis tombe derrière le passant.
    const u=clamp((d+.07)/.66),h=bas.h+(.91*a.height/1.76-bas.h)*(1-u*u);
    const x=mix(a.u-section(a.v).east-.22,bas.x,smooth(0,1,u));
    traces.push({...e,x,h,y:(a.v-e.v)*(1-u)});
    return;
  }
  if(a.state!=='shop'){
    if(a.visited){
      if(a.waitingSince!=null&&i>=0&&traces[i].stage===e.stage){
        traces.splice(i,1);
        if(e.stage==='lost')traces.push({...e,stage:'rail'});
      }
      return;
    }
    if(i>=0&&traces[i].stage===e.stage)return;
    if(i>=0)traces.splice(i,1);
    traces.push(e);
    return;
  }
  if(i>=0)traces.splice(i,1);
  const {x,h,u}=gesteGant(a,t);
  if(e.stage==='lost'||u<.718)traces.push({...e,x,h,stage:h<.23?'lost':'rail'});
}
