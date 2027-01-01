import {seed,since,portraits} from './prises.js';
import {jourLocal,calendrier} from '../../docs/odilon-adresses.js';
import {annees} from '../../docs/odilon-annees.js';
import {population,situation,dateJour} from '../../docs/odilon-population.js';
import {programme} from '../../docs/odilon-routines.js';
import {sorties,passagesFamiliers} from '../../docs/odilon-sorties.js';
import {departs} from '../../docs/odilon-departs.js';
import {arbre,planche,portrait} from '../../docs/odilon-arbre.js';
import {residence} from '../../docs/odilon-generations.js';

const origin=jourLocal(since);
const date=d=>new Date(d*86400000).toLocaleDateString('fr-FR',{timeZone:'UTC'});
const time=new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',timeStyle:'short'});

// Les scènes du répertoire étendu passent par le même calendrier que le balcon.
function passage(p,from){
  for(let day=from;day<from+366&&day<p.departure;day++){
    const plan=annees(calendrier(seed,day),origin);
    let trip;
    if(p.i<20||p.id==='iris'){
      const book=programme(seed,day*86400+43200,since);
      trip=(p.id==='iris'?book.visitors:book.list).find(a=>a.resident===p.id&&!a.type);
    }else if(p.i<132)trip=passagesFamiliers(plan).find(a=>a.i===p.i-20);
    if(!trip)for(const [minute,slots] of sorties(plan).slots){
      if(!slots.some(s=>s.p===p||s.infant===p.id))continue;
      trip=departs(seed,minute,since,undefined,true).find(a=>a.neighbor===p.id||a.infant===p.id);
      if(trip)break;
    }
    if(!trip)continue;
    return {titre:p.name,at:trip.at+(trip.x<272?20:3),duree:40,expanded:true,
      texte:p.past+' '+situation(p,day).text.replace(/\.$/,'')+'. Départ à '+time.format(trip.at*1000)+'.',
      cadre:[1492,1080,1]};
  }
  return portraits[p.i];
}

export function registre(show){
  const $=id=>document.getElementById(id);
  const registry=population(seed,origin),{members}=registry;
  const normalize=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
  const menu=$('annuaire'),search=$('nom'),file=$('fiche'),when=$('au');
  const dayOf=()=>Math.min(origin+10958,Math.max(origin,Date.parse(when.value)/86400000||origin));
  function display(){
    const p=members.get(menu.value);
    file.replaceChildren();
    $('passage').disabled=!p;
    if(!p){file.textContent='Aucun résultat.';return}
    const day=dayOf(),principal=p.i<20?programme(seed,day*86400+43200,since).people[p.id]:null;
    const {years,job}=situation(p,day);
    function line(tag,text){
      const el=document.createElement(tag);el.textContent=text;file.append(el);return el;
    }
    const pic=portrait(p,p.coat,0,years);pic.className='effigie';file.append(pic);
    line('h2',p.name);
    line('p',p.group+' · '+years+' ans · '+(principal?.job??job));
    line('p','Naissance à '+p.city+' le '+date(Date.parse(p.birth)/86400000)+'. '+p.past);
    const history=line('ol','');history.className='chapitres';
    const episodes=[{day:p.arrival,text:'Projet — '+p.project+'.'},...p.timeline,
      ...(principal?.history.slice(1).map(e=>({day:e.day,text:e.kind}))??[]),
      ...p.stages.map(d=>({day:d,text:situation(p,d).text}))];
    for(const e of episodes.sort((a,b)=>a.day-b.day)){
      if(e.day>p.departure||e.day>origin+10958)continue;
      const row=document.createElement('li'),stamp=document.createElement('time');
      stamp.textContent=date(e.day);row.append(stamp,e.text);
      if(e.day>day){
        const see=document.createElement('button');see.textContent='Aller à cette date';
        see.onclick=()=>{when.value=dateJour(e.day);filter(p.id)};
        row.replaceChildren(stamp,see);
      }
      history.append(row);
    }
    const household=[...members.values()].filter(q=>q!==p&&residence(q,day)&&residence(q,day)===residence(p,day));
    if(household.length)line('p','Sous le même toit — '+household.map(q=>q.name).join(', ')+'.');
    const contacts=[...p.ties].filter(([id,kind])=>members.get(id).arrival<=day&&
      !['enfant','parent','colocation'].includes(kind));
    if(contacts.length)line('p','Entourage — '+contacts.map(([id,kind])=>members.get(id).name+' ('+kind+')').join(', ')+'.');
    $('passage').disabled=day>=p.departure;
    $('passage').textContent=day>=p.departure?'Départ du quartier':'Voir le prochain passage';
    $('passage').onclick=()=>{
      const scene=passage(p,day);
      if(!scene){$('passage').textContent='Pas de passage prévu cette année';return}
      show([scene]);$('image').scrollIntoView({block:'center'});
    };
    arbre(file,registry,p,day,{go:q=>{search.value='';filter(q.id);menu.focus()}});
    planche(file,p,day);
  }
  function filter(selected){
    const q=normalize(search.value),day=dayOf();
    const matches=[...members.values()].filter(p=>p.arrival<=day&&
      normalize([p.name,p.group,p.city,p.job,p.project,p.past].join(' ')).includes(q));
    menu.replaceChildren(...matches.map(p=>new Option(p.name+(day>=p.departure?' · archives':''),p.id)));
    if(matches.some(p=>p.id===selected))menu.value=selected;
    display();
  }
  when.min=dateJour(origin);when.max=dateJour(origin+10958);when.value=dateJour(origin);
  when.onchange=()=>filter(menu.value);menu.onchange=display;search.oninput=()=>filter();
  function reveal(id,day){
    search.value='';when.value=dateJour(day);filter(id);
    file.scrollIntoView({block:'start'});
  }
  $('fratrie').onclick=()=>reveal(registry.people[132].id,origin);
  $('rentree').onclick=()=>reveal('iris',members.get('iris').arrival);
  $('naissance').onclick=()=>{
    const child=registry.added.find(q=>q.id.startsWith('petit'))??members.get('cadeta');
    reveal(child.id,child.arrival);
  };
  $('descendance').onclick=()=>reveal(registry.people[93].id,origin+9131);
  $('registre').ontoggle=()=>{if($('registre').open&&!menu.options.length)filter()};
}
