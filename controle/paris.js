// Ce module reste dans l'atelier. Aucune requête au chargement du balcon.
// Open-Meteo, archives de prévision et rayonnement DWD SIS Europe/Afrique v4.
import {rooftop,sun,zone} from '../odilon-soleil.js';
import {Weather,weatherURL} from '../odilon-meteo.js';
import {Station} from '../odilon-station.js';

const direct='direct_normal_irradiance_instant',diffuse='diffuse_radiation_instant';
const base='latitude='+rooftop.lat+'&longitude='+rooftop.lon+
  '&start_date=2026-04-01&end_date=2026-04-30&timeformat=unixtime&timezone=UTC&hourly='+direct+','+diffuse;
export const addresses={
  forecast:'https://historical-forecast-api.open-meteo.com/v1/forecast?'+base+',cloud_cover,cloud_cover_low',
  satellite:'https://satellite-api.open-meteo.com/v1/archive?'+base+
    '&models=dwd_sis_europe_africa_v4&temporal_resolution=native'
};
const local=new Intl.DateTimeFormat('fr-FR',{timeZone:zone,day:'2-digit',month:'2-digit',
  year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const valid=(n,max)=>Number.isFinite(n)&&n>=0&&n<=max;
const one=x=>Math.round(x*10)/10;
const mean=values=>values.reduce((a,b)=>a+b,0)/values.length;

function observations(data,clouds){
  const u=data?.hourly_units,h=data?.hourly;
  if(!valid(Math.abs(data?.latitude-rooftop.lat),.12)||!valid(Math.abs(data?.longitude-rooftop.lon),.16)||
    data.utc_offset_seconds!==0||u?.time!=='unixtime'||u[direct]!=='W/m²'||u[diffuse]!=='W/m²'||
    clouds&&(u.cloud_cover!=='%'||u.cloud_cover_low!=='%')||!Array.isArray(h?.time))
    throw Error('Vérifier la maille du toit, les unités instantanées et le fuseau UTC.');
  const fields=[direct,diffuse];
  if(clouds)fields.push('cloud_cover','cloud_cover_low');
  if(fields.some(k=>!Array.isArray(h[k])||h[k].length!==h.time.length))
    throw Error('Longueurs de séries incompatibles.');
  const out=new Map();
  for(const [i,t] of h.time.entries()){
    if(!Number.isSafeInteger(t)||i&&t<=h.time[i-1])throw Error('Chronologie non ordonnée.');
    const dni=h[direct][i],dhi=h[diffuse][i];
    if(!valid(dni,1700)||!valid(dhi,1400))continue;
    const cover=h.cloud_cover?.[i],low=h.cloud_cover_low?.[i];
    if(clouds&&(!valid(cover,100)||!valid(low,100)))continue;
    out.set(t,{dni,dhi,cover,low});
  }
  return out;
}

function series(points){
  const result={count:points.length};
  for(const k of ['dni','dhi']){
    const model=points.map(p=>p.scene[k]),sat=points.map(p=>p.satellite[k]);
    const deltas=model.map((x,i)=>x-sat[i]);
    result[k]={scene:one(mean(model)),satellite:one(mean(sat)),bias:one(mean(deltas)),
      mae:one(mean(deltas.map(Math.abs))),rmse:one(Math.sqrt(mean(deltas.map(v=>v*v))))};
  }
  return result;
}

export function compare(forecast,satellite){
  const hourly=observations(forecast,true),native=observations(satellite,false);
  const runs={clear:[],overcast:[]};
  for(const [t,value] of hourly){
    // Même seconde UTC. Une mesure proche ou un trou ne remplacent pas le point.
    const sat=native.get(t);
    if(!sat||t%3600)continue;
    const at=t*1000,solar=sun(at);
    if(solar.altitude<20)continue;
    const kind=value.cover<=15?'clear':value.cover>=90?'overcast':null;
    if(!kind)continue;
    const report=new Weather(at);
    report.report={at,dni:value.dni,dhi:value.dhi,clouds:value.cover/100,low:value.low/100};
    const sampled=report.sample(at,solar);
    const list=runs[kind];
    if(list.at(-1)?.at(-1)?.t!==t-3600)list.push([]);
    list.at(-1).push({t,utc:new Date(at).toISOString(),paris:local.format(at),clouds:value.cover,
      altitude:one(solar.altitude),scene:{dni:sampled.dni,dhi:sampled.dhi},
      satellite:{dni:sat.dni,dhi:sat.dhi}});
  }
  const pull=kind=>{
    const spells=runs[kind].filter(points=>points.length>=3);
    if(!spells.length)throw Error('Trois heures consécutives manquent pour un ciel '+(kind==='clear'?'dégagé.':'couvert.'));
    // Le premier épisode est choisi avant tout examen des écarts. Conserver
    // les statistiques de tous les épisodes répondant aux mêmes critères.
    return {first:spells[0],summary:series(spells[0]),episodes:spells.length,all:series(spells.flat())};
  };
  return {units:'W/m²',rooftop,grid:{forecast:[forecast.latitude,forecast.longitude],
    satellite:[satellite.latitude,satellite.longitude]},clear:pull('clear'),overcast:pull('overcast')};
}

export async function archive(request=fetch){
  const responses=await Promise.all(Object.values(addresses).map(async url=>{
    const response=await request(url,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',
      signal:AbortSignal.timeout(30000)});
    if(!response.ok)throw Error(new URL(url).hostname+' · HTTP '+response.status);
    return response.json();
  }));
  return {...compare(...responses),addresses,source:'Open-Meteo · DWD SIS v4 · EUMETSAT MTG'};
}

export async function current(request=fetch){
  const storage=()=>({getItem:()=>null,setItem:()=>{}});
  // Appeler fetch comme une fonction, sans lui passer Station comme receveur.
  const station=new Station({storage,request:(...args)=>request(...args)});
  await station.update();
  const status=station.status();
  if(status.source!=='live')throw Error('Aucun bulletin récent validé pour le toit.');
  return {url:weatherURL,at:status.at,paris:local.format(status.at),received:Date.now(),
    observation:station.report,source:status.source};
}
