// Une pluie de fin de journée à reproduire sur chaque appareil.
import {sun} from '../odilon-soleil.js';
import {Weather,conditions} from '../odilon-meteo.js';

const rad=Math.PI/180;
export function report(at,clouds,visibility,transmission,diffuse,rate,cross){
  const sin=Math.max(0,Math.sin(rad*sun(at).altitude));
  const dni=sin===0?0:1020*Math.exp(-.145/Math.max(.038,sin))*transmission;
  return {at,temperature:16+sin*8-3*clouds,humidity:57+37*clouds,
    clouds,low:clouds*(.42+.36*clouds),visibility,speed:Math.hypot(cross,2.3),
    gust:Math.abs(cross)*1.61+2.6,cross,along:2.3,rate,snow:0,dni,dhi:diffuse*Math.sqrt(sin),
    code:rate>.05?63:clouds>.68?3:1};
}

export function dry(at){
  const w=new Weather(at);
  w.water={at,stone:0,metal:0,road:0};
  return w;
}

export const rushStart=Date.UTC(2026,9,19,17,18),rushSeed=71129;

// Le quartier reconstitue jusqu'à dix minutes de trajets avant le départ.
// Conserver un seul bulletin pendant la mesure, y compris dans le worker.
// Un bulletin daté de chaque image obligerait à reconstruire toute la file.
export function rushStation(at=rushStart-10*60000){
  const w=dry(at);
  w.report=report(at,.731,12800,.064,104,1.33,2.1);
  w.water={at,stone:.574,metal:.79,road:.967};
  return w;
}

// Un cycle complet, sans accélérer les passants ni les clignotants.
// Les horaires et les conditions du soir sont inventés pour la comparaison.
export function rushHour(seconds){
  const at=rushStart+Math.round(seconds*1000);
  return {at,link:'Circulation simulée',light:conditions(at,rushStation(at))};
}
