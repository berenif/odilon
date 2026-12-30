// 19 boulevard des Italiens. Centre optique de prise.json, coordonnées WGS84.
// L'horloge en millisecondes reste absolue, y compris pour le carnet.
import {optics} from './odilon-optique.js';

export const rooftop=Object.freeze({
  lat:48.870943,lon:2.336815,altitude:63.337188,bearing:optics.bearing,street:optics.street
});
export const zone='Europe/Paris';
const hour=3600000,day=24*hour,rad=Math.PI/180;
const {floor,sin,cos,tan,asin,acos,atan2}=Math;
const latitude=rooftop.lat*rad;
const wrap=(v,m)=>v-m*floor(v/m);
const clock=new Intl.DateTimeFormat('fr-FR',{
  timeZone:zone,calendar:'gregory',numberingSystem:'latn',hourCycle:'h23',hour:'2-digit'
});

// Les changements d'heure contemporains ont lieu à une heure UTC entière.
// Décalage de l'instant considéré, jamais celui de l'ordinateur ni celui de midi.
let bucket,offset;
function parisOffset(at){
  const k=floor(at/hour);
  if(k!==bucket){
    const value=clock.formatToParts(new Date(k*hour)).find(item=>item.type==='hour').value;
    offset=wrap(Number(value)-k+12,24)-12;
    bucket=k;
  }
  return offset;
}

// Équations solaires de Meeus (conventions NOAA). Les angles se réfèrent au
// nord géographique. Longitude positive à l'est, angle horaire positif le soir.
function orbit(at){
  const t=(at/day-10957.5)/36525;
  const L=rad*wrap(280.46646+t*(36000.76983+.0003032*t),360);
  const M=rad*(357.52911+t*(35999.05029-.0001537*t));
  const e=.016708634-t*(.000042037+.0000001267*t);
  const omega=rad*(125.04-1934.136*t);
  const C=sin(M)*(1.914602-t*(.004817+.000014*t))+sin(2*M)*(.019993-.000101*t)+sin(3*M)*.000289;
  const lambda=L+rad*(C-.00569-.00478*sin(omega));
  const oblique=rad*(23+(26+(21.448-t*(46.815+t*(.00059-.001813*t)))/60)/60+.00256*cos(omega));
  const y=tan(oblique/2)**2;
  const E=y*sin(2*L)-2*e*sin(M)+4*e*y*sin(M)*cos(2*L)-.5*y*y*sin(4*L)-1.25*e*e*sin(2*M);
  return {dec:asin(sin(oblique)*sin(lambda)),equation:E/rad*4};
}

export function position(at){
  const {dec,equation}=orbit(at);
  const angle=wrap(at/240000+equation/4+rooftop.lon,360)-180;
  const east=-cos(dec)*sin(angle*rad);
  const north=cos(latitude)*sin(dec)-sin(latitude)*cos(dec)*cos(angle*rad);
  const vertical=sin(latitude)*sin(dec)+cos(latitude)*cos(dec)*cos(angle*rad);
  const altitude=asin(vertical)/rad;
  const azimuth=wrap(atan2(east,north)/rad,360);
  return {altitude,azimuth,declination:dec/rad,angle};
}

function event(date,side){
  let at=date+12*hour;
  for(let i=0;i<3;i++){
    const {dec,equation}=orbit(at);
    // Bord supérieur du Soleil, réfraction standard comprise.
    const delta=side*acos((sin(-.833*rad)-sin(latitude)*sin(dec))/(cos(latitude)*cos(dec)))/rad;
    at=date+(720+4*(delta-rooftop.lon)-equation)*60000;
  }
  return Math.round(at);
}
const key=d=>d.getUTCFullYear()*372+d.getUTCMonth()*31+d.getUTCDate();
let midnight,events;
function calendar(date){
  if(date!==midnight){
    const d=new Date(date);
    const sunrise=event(date,-1),noon=event(date,0),sunset=event(date,1);
    const h=t=>(t-date)/hour+parisOffset(t);
    events={sunrise,noon,sunset,dawn:h(sunrise),dusk:h(sunset),yearDay:key(d),
      yesterday:key(new Date(date-day)),calendar:(d.getUTCMonth()+1)*100+d.getUTCDate()};
    midnight=date;
  }
  return events;
}
export function sun(now){
  const offset=parisOffset(now);
  const wall=now+offset*hour;
  const date=floor(wall/day)*day;
  const h=(wall-date)/hour;
  const events=calendar(date),solar=position(now);
  const phase=solar.altitude< -6?'nuit':h<12?'matin':h<events.dusk-1.72?'après-midi':'soir';
  return {...events,...solar,h,offset,phase,season:sin(rad*solar.declination)/sin(23.44*rad)};
}
