import {sun,zone} from './odilon-soleil.js';

const hour=new Intl.DateTimeFormat('fr-FR',{timeZone:zone,hour:'2-digit',minute:'2-digit'});
const date=new Intl.DateTimeFormat('fr-FR',{timeZone:zone,day:'numeric',month:'short'});
const decimal=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1});

export function visibilityLabel(v){
  return v<1000?Math.round(v)+' m':decimal.format(v/1000)+' km';
}
export function description({code,rate,snow,visibility,clouds}){
  if(code>=95)return 'Orage';
  if(snow>.015||code>=71&&code<=77||code===85||code===86)return 'Neige';
  if(rate>.02)return rate>=5?'Pluie soutenue':rate>=1?'Pluie':'Pluie fine';
  if(visibility<1000||code===45||code===48)return 'Brouillard';
  if(visibility<3500)return 'Brume';
  if(clouds>.86)return 'Ciel couvert';
  if(clouds>.53)return 'Nuageux';
  if(clouds>.18)return 'Éclaircies';
  return 'Ciel dégagé';
}

// L'heure affichée est celle du modèle, même si on a reçu le bulletin plus tard.
export function bulletin(station,now){
  const solar=sun(now);
  const {source,at,online,pending,weight}=station.status(now);
  const label={
    local:'Simulation locale',
    simulation:pending?'Recherche du bulletin…':online?'Simulation locale':'Simulation hors ligne',
    cache:weight<1?'Bulletin et simulation':'Bulletin en mémoire',
    live:'Estimation Open-Meteo'
  }[source];
  const model=source==='live'?station.report:station.sample(now,solar);
  const stamp=at&&source!=='local'?'Dernier bulletin du '+date.format(at)+' à '+hour.format(at)+'.':'';
  return {
    heure:hour.format(now),origine:label,actualisation:stamp,
    horaires:'Lever à '+hour.format(solar.sunrise)+' · Coucher à '+hour.format(solar.sunset),
    ciel:description(model)+' · '+decimal.format(model.temperature)+' °C',
    vent:'Vent de '+Math.round(model.speed*3.6)+' km/h · Visibilité de '+visibilityLabel(model.visibility)
  };
}
