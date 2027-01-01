import {localKey,ny} from './odilon-ville.js';
import {hourlyRain,rainIntensity} from './shared/weather.js';
// Estimations de modèle Open-Meteo (CC BY 4.0), à l'adresse fixe du toit.
// Aucun identifiant du carnet ni emplacement du visiteur n'entre dans l'URL.
import {clamp,mix,smooth} from './odilon-stage.js';
import {noise} from './odilon-vent.js';
import {rooftop,sun} from './odilon-soleil.js';

const minute=60000,rad=Math.PI/180;
const variables=['temperature_2m','relative_humidity_2m','precipitation','snowfall',
  'weather_code','cloud_cover','cloud_cover_low','visibility','wind_speed_10m',
  'wind_direction_10m','wind_gusts_10m','direct_normal_irradiance_instant','diffuse_radiation_instant'];
export const endpoint='https://api.open-meteo.com/v1/forecast';
export const weatherURL=endpoint+'?latitude='+rooftop.lat+'&longitude='+rooftop.lon+
  '&current='+variables.join(',')+'&timeformat=unixtime&wind_speed_unit=ms&timezone=UTC&forecast_days=1';
export const weatherKey=localKey('odilon-meteo-v1');
const inRange=(x,min,max)=>Number.isFinite(x)&&x>=min&&x<=max;

export function readWeather(data,now){
  const c=data?.current,u=data?.current_units;
  // Le modèle arrondit les coordonnées au centre de sa maille.
  if(!c||!u||!inRange(data.latitude,rooftop.lat-.12,rooftop.lat+.12)||
    !inRange(data.longitude,rooftop.lon-.16,rooftop.lon+.16)||
    u.time!=='unixtime'||u.visibility!=='m'||u.wind_speed_10m!=='m/s'||u.wind_gusts_10m!=='m/s'||
    u.temperature_2m!=='°C'||u.relative_humidity_2m!=='%'||u.wind_direction_10m!=='°'||
    u.cloud_cover!=='%'||u.cloud_cover_low!=='%'||u.weather_code!=='wmo code'||
    u.precipitation!=='mm'||u.snowfall!=='cm'||u.interval!=='seconds'||
    u.direct_normal_irradiance_instant!=='W/m²'||u.diffuse_radiation_instant!=='W/m²')return;
  const {temperature_2m:temperature,relative_humidity_2m:humidity,cloud_cover:cover,
    cloud_cover_low:low,visibility,wind_speed_10m:speed,wind_direction_10m:direction,
    wind_gusts_10m:gust,precipitation,snowfall,weather_code:code,
    direct_normal_irradiance_instant:dni,diffuse_radiation_instant:dhi,interval}=c;
  const at=c.time*1000;
  if(!Number.isSafeInteger(c.time)||!inRange(at,now-90*minute,now+2*minute)||
    !inRange(interval,300,3600)||!inRange(visibility,0,200000)||
    !inRange(humidity,0,100)||!inRange(temperature,-50,60)||
    !inRange(speed,0,100)||!inRange(gust,0,150)||!inRange(direction,0,360)||
    !inRange(cover,0,100)||!inRange(low,0,100)||!inRange(code,0,99)||
    !inRange(precipitation,0,300)||!inRange(snowfall,0,100)||
    !inRange(dni,0,1700)||!inRange(dhi,0,1400))return;
  const angle=(direction-rooftop.bearing)*rad;
  // Le vent météo est donné par sa provenance. Projeter le déplacement sur
  // les axes de la fenêtre avant d'interpoler, notamment au passage du nord.
  const rate=hourlyRain(precipitation,interval);
  const snow=clamp(snowfall*3600/interval/1.6);
  return {at,temperature,humidity,clouds:cover/100,low:low/100,visibility:Math.max(20,visibility),
    speed,gust:Math.max(speed,gust),cross:-speed*Math.sin(angle),along:-speed*Math.cos(angle),
    rate,snow,dni,dhi,code};
}

const humidity=m=>noise(m/68+.265)*.7+noise(m/31)*.3;
const shower=m=>smooth(.55,.809,humidity(m));
export function typical(now,solar){
  const m=now/minute;
  const rain=shower(m);
  const clouds=clamp(.12+.62*noise(m/18)+rain*.66),wind=noise(m/8.2+86)*2-1;
  const wetAir=clamp(.52+.28*clouds+.21*rain+.1*noise(m/191));
  const temperature=12+(ny?13:8.8)*solar.season+3.1*Math.cos((solar.angle-32)*rad)+5*(noise(m/583)-.5);
  const haze=smooth(.74,.97,noise(m/155+43))*smooth(.69,.94,wetAir);
  const speed=1.2+Math.abs(wind)*5+1.3*rain;
  const visibility=1/(1/(14200+17100*noise(m/121+93))+rain/3500+haze/1300);
  const snow=rain*(1-smooth(-.3,1.8,temperature));
  return {temperature,humidity:100*wetAir,clouds,low:clouds*(.47+.4*rain),
    visibility,speed,gust:speed*1.72,cross:wind*6.2,along:3.5*(noise(m/46)-.5),
    rate:rain*(1+6*rain),snow,dni:null,dhi:null,code:rain>.1?61:clouds>.75?3:1};
}

// Les flux instantanés sont remis à l'élévation du moment. Un relevé nocturne
// à 0 W/m² ne doit pas retarder le lever du soleil si la connexion est coupée.
function lightAt(model,solar){
  const {altitude}=solar;
  const sin=Math.max(0,Math.sin(rad*altitude));
  const direct=h=>1020*Math.exp(-.145/Math.max(.038,Math.sin(rad*h)));
  const then=model.at?sun(model.at).altitude:altitude;
  const weather=1-smooth(.11,1,model.clouds)*.98;
  const measured=model.dni==null?0:smooth(.4,6,then);
  const clarity=mix(weather,clamp(model.dni/direct(then),0,1.23),measured);
  const sky=mix(92+174*model.clouds-112*model.low**3,
    clamp(model.dhi/Math.sqrt(Math.max(.04,Math.sin(rad*then))),0,660),measured);
  return {...model,dni:direct(altitude)*clarity*smooth(-.6,.6,altitude),dhi:sky*Math.sqrt(sin)};
}

const fields=['temperature','humidity','clouds','low','speed','gust','cross','along','rate','snow','dni','dhi'];
function blend(a,b,t){
  if(t<=0)return a;
  if(t>=1)return b;
  const out={code:t<.5?a.code:b.code};
  for(const name of fields)out[name]=mix(a[name],b[name],t);
  // L'extinction optique est proportionnelle à l'inverse de la portée.
  out.visibility=1/mix(1/a.visibility,1/b.visibility,t);
  return out;
}

function damp(now){
  // Quelques traces de la dernière averse, même au démarrage hors connexion.
  let stone=0,metal=0,road=0;
  for(let i=0;i<28;i++){
    const m=i*3,r=shower(now/minute-m);
    stone=Math.max(stone,r*Math.exp(-m/31));
    metal=Math.max(metal,r*Math.exp(-m/11));
    road=Math.max(road,r*Math.exp(-m/48));
  }
  return {at:now,stone,metal,road};
}
export function moisture(water,now,model){
  const dt=Math.max(0,(now-water.at)/1000);
  const dry=clamp(.72+model.speed*.055+model.dni/910+.018*model.temperature-.006*model.humidity,.29,2.88);
  const damp=clamp(1-Math.exp(-model.rate*1.38)+.42*model.snow);
  const vary=(value,minutes,fill)=>{
    const tau=damp>value?fill:minutes*60/dry;
    return mix(value,damp,-Math.expm1(-dt/tau));
  };
  return {at:now,stone:vary(water.stone,36,49),metal:vary(water.metal,13,16),road:vary(water.road,51,60)};
}

// État de la station indépendant du jeu. L'atelier lui fournit des relevés
// synthétiques, sans remplacer l'heure de l'ordinateur ni modifier le carnet.
export class Weather {
  constructor(now,enabled=true){
    this.enabled=enabled;
    this.water=damp(now);
  }
  weight(now){
    if(!this.enabled||!this.report||this.report.at>now+2*minute)return 0;
    return 1-smooth(20,80,(now-this.report.at)/minute);
  }
  sample(now,solar=sun(now)){
    const local=lightAt(typical(now,solar),solar);
    const k=this.weight(now);
    let model=k>0?blend(local,lightAt(this.report,solar),k):local;
    const change=this.change;
    if(change&&now>=change.start&&now<change.until)model=blend(change.from,model,smooth(change.start,change.until,now));
    return model;
  }
  record(now,report){
    if(!this.enabled||!report||report.at>now+2*minute)return false;
    if(this.report&&this.report.at<=now+2*minute&&report.at<this.report.at)return false;
    const from=this.sample(now);
    this.advance(now,from);
    const delay=this.report?75:20;
    this.change={start:now,until:now+delay*1000,from};
    this.report=report;
    return true;
  }
  setEnabled(on,now){
    if(on===this.enabled)return;
    const from=this.sample(now);
    this.advance(now,from);
    this.change={start:now,until:now+30000,from};
    this.enabled=on;
  }
  advance(now,model){
    if(now<this.water.at||now-this.water.at>180*minute)this.water=damp(now);
    // En sortant d'une longue pause, intégrer le séchage à travers le front
    // et la perte progressive du bulletin, pas uniquement au dernier instant.
    for(let t=this.water.at+minute;t<now;t+=minute)this.water=moisture(this.water,t,this.sample(t));
    this.water=moisture(this.water,now,model);
    return this.water;
  }
}

export function conditions(now,station){
  const solar=sun(now);
  const weather=station?station.sample(now,solar):lightAt(typical(now,solar),solar);
  const water=station?station.advance(now,weather):damp(now);
  const {clouds,visibility,dni,dhi,cross,speed,gust,snow,rate}=weather;
  const {altitude}=solar;
  const day=smooth(4,16,altitude);
  const night=1-smooth(-8.5,-2.5,altitude);
  const soleil=smooth(-3.3,2.5,altitude)*(1-day)*(1-night);
  const blue=clamp(1-night-soleil-day);
  const rain=rainIntensity(rate,snow);
  const wind=clamp(cross/7,-1,1);
  const sunlit=clamp(dni/805);
  const diffuse=clamp(dhi/175);
  const sky=(day+.81*soleil+.54*blue+.33*night)*
    (1-.15*rain-.09*clouds+.065*diffuse-.08*(1-smooth(100,2300,visibility)));
  const warm=soleil*(.18+.79*sunlit)+blue*.12+.09*night;
  const street=.42+.64*day+.53*soleil+.51*blue;
  const wet=water.stone,wetDay=(day+.43*soleil+.045*blue)*rain;
  const key=[day,soleil,night,wetDay,rain,wet,snow,clouds].map(x=>Math.round(x*255)).join('/');
  return {...solar,...weather,day,night,soleil,blue,sky,sunlit,warm,rain,wet,wetDay,
    zinc:water.metal,road:water.road,wind,street,key,gustiness:clamp((gust-speed)/9),
    turbulence:clamp(.065+.052*speed+.105*(gust-speed),.06,1.31)};
}
