import {setup,measure} from './charge.js';
import {archive,current} from './paris.js';
import {zone} from '../odilon-soleil.js';

const $=id=>document.getElementById(id);
const clock=new Intl.DateTimeFormat('fr-FR',{timeZone:zone,hourCycle:'h23',
  hour:'2-digit',minute:'2-digit',second:'2-digit'});
const number=n=>n.toLocaleString('fr-FR',{maximumFractionDigits:1});
let stop;
function tick(){if(!stop)$('clock').textContent=clock.format(Date.now())}
tick();
setInterval(tick,1000);
$('stop').onclick=()=>{stop?.('Essai arrêté.')};
document.addEventListener('keydown',e=>{if(e.key==='Escape')stop?.('Essai arrêté.')});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)stop?.('Essai interrompu pendant le passage en arrière-plan.');
});
window.addEventListener('resize',()=>stop?.('Taille de la fenêtre modifiée. Relancez la prise.'));

function add(parent,text,tag='p'){
  const node=document.createElement(tag);
  node.textContent=text;
  parent.append(node);
  return node;
}
function download(parent,name,report){
  const button=add(parent,'Exporter les mesures · JSON','button');
  button.onclick=()=>{
    const file=new Blob([JSON.stringify(report,null,2)+'\n'],{type:'application/json'});
    const url=URL.createObjectURL(file);
    const link=document.createElement('a');
    link.download='odilon-'+name+'.json';
    link.href=url;
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
}
const label=q=>q.fallback?'Secours 2D':q.mode==='ultra'?'Ultra':q.software?'Standard · 2D':'Standard';

// Un même repère UTC pour les trois observations humaines. L'heure visible
// dans un lecteur peut différer. Garder les blancs et le retard éventuel.
function notebook(){
  const date=new Intl.DateTimeFormat('fr-FR',{timeZone:zone,dateStyle:'short',timeStyle:'medium'});
  const rows=[],form=$('views'),out=$('notes');
  let mark;
  const fields=[
    ['Heure affichée','heure',{type:'time',step:1}],
    ['Nuages (%)','nuages',{type:'number',min:0,max:100}],
    ['Brume','brume',['Nulle','Légère','Marquée','Dense']],
    ['Ombres','ombres',['Nettes','Douces','Absentes']],
    ['Dôme','dome',['Éteint','Début','Allumé','Atténué']]
  ];
  const sources=['Balcon','Tour Eiffel et Invalides','Sacré-Cœur'];
  for(const [i,title] of sources.entries()){
    const group=add($('observations'),'','fieldset');
    add(group,title,'legend');
    for(const [text,key,values] of fields){
      const wrap=add(group,text,'label');
      const list=Array.isArray(values),input=add(wrap,'',list?'select':'input');
      input.name=key+i;
      if(list){
        input.add(new Option('—',''));
        for(const value of values)input.add(new Option(value,value));
      }else Object.assign(input,values);
    }
  }
  $('mark').onclick=()=>{
    const t=new Date();
    mark={utc:t.toISOString(),paris:date.format(t)};
    $('moment').textContent='Paris · '+mark.paris;
    $('hint').textContent='';
    form.reset();
    form.hidden=false;
    $('mark').hidden=true;
    form.querySelector('input').focus({preventScroll:true});
  };
  $('cancel').onclick=()=>{
    form.hidden=true;
    $('mark').hidden=false;
    $('mark').focus({preventScroll:true});
  };
  form.onsubmit=e=>{
    e.preventDefault();
    const data=new FormData(form),vues=[];
    for(const [i,source] of sources.entries()){
      const view={source};
      for(const [,key] of fields){
        const value=data.get(key+i);
        if(value)view[key]=key==='nuages'?Number(value):value;
      }
      if(Object.keys(view).length>1)vues.push(view);
    }
    if(!vues.length){
      $('hint').textContent='Indiquez au moins une observation.';
      return;
    }
    rows.push({...mark,vues});
    $('cancel').click();
    out.replaceChildren();
    add(out,rows.length+' '+(rows.length===1?'relevé':'relevés')+' · dernier à '+mark.paris,'strong');
    add(out,vues.map(v=>v.source).join(' · '));
    download(out,'observations',{origine:'Observations manuelles',zone,releves:rows});
  };
}
notebook();

async function start(kind){
  if(stop)return;
  const destination=$('results'),stage=$('stage'),counter=$('counter');
  const crossing=kind==='switch';
  const mode=kind==='ultra'?'ultra':'standard';
  const name=crossing?'Reprise':mode==='standard'?'Standard':'Ultra';
  let session,reason,step=0,lost=false,restored=false;
  const events=[];
  stop=message=>{reason=message;counter.textContent=message};
  function active(){
    if(reason)throw Error(reason);
  }
  function signal(quality){
    events.push({at:performance.now(),quality});
    if(quality.fallback)lost=true;
    else if(lost)restored=true;
  }
  function action(t,scene){
    active();
    if(!crossing)return;
    if(!step&&t>=4.45){
      scene.change('ultra');step++;
    }else if(step===1&&t>=4.9){
      scene.fault?.loseContext();step++;
    }else if(step===2&&t>=5.6&&lost){
      scene.fault?.restoreContext();step++;
    }else if(step===3&&t>=12.45&&restored){
      scene.change('standard');step++;
    }
  }
  function update({t,seconds,quality}){
    counter.textContent=label(quality)+' · '+Math.min(seconds,Math.floor(t))+' / '+seconds+' s';
  }
  const created=new Date().toISOString();
  const panel=document.querySelector('main');
  panel.inert=true;
  const scroll=window.scrollY;
  stage.hidden=false;
  counter.textContent='Préparation du balcon…';
  $('stop').focus({preventScroll:true});
  try{
    session=await setup($('presence'),mode,{signal});
    active();
    const result=await measure(session,{seconds:crossing?18:120,update,action});
    const {initial,summary:s}=result;
    const block=add(destination,'','article');
    const [w,h,d]=initial.screen;
    add(block,name+' · '+w+' × '+h+' · densité '+number(d),'strong');
    add(block,'Préparation '+number(initial.load/1000)+' s · '+number(s.fps)+' i/s · '+
      'médiane '+number(s.frame.p50)+' ms · 95ᵉ centile '+number(s.frame.p95)+' ms.');
    if(s.street)add(block,'Rue · '+number(1000*s.street.n/s.elapsed)+' images distinctes par seconde. '+
      'Le plus long intervalle entre deux vues de la circulation dure '+number(s.street.max)+' ms.');
    add(block,s.frame.over100+' intervalles au-delà de 100 ms. '+s.missed+' sommets d’aile sur '+
      s.highStrokes+' sans pose dessinée dans le champ. '+(s.maxHeap?
      'Pic du tas JavaScript observé à '+number(s.maxHeap/1048576)+' Mio.':'Mesure mémoire indisponible.'));
    if(crossing)add(block,!session.fault?'Extension de perte WebGL indisponible.':
      !lost?'Perte non observée.':!restored?'Perte observée, reprise non observée.':
      'Secours Canvas 2D et retour de WebGL observés.'+(step===4?' Retour en Standard.':''));
    else if(initial.quality.fallback)add(block,'Cette prise a démarré en mode de secours Canvas 2D.');
    download(block,kind,{created,browser:navigator.userAgent,events,...result});
  }catch(e){
    add(destination,reason??e.message);
  }finally{
    session?.stop();
    stage.hidden=true;
    $('presence').width=1;
    panel.inert=false;
    stop=null;
    tick();
    $(kind).focus({preventScroll:true});
    window.scrollTo(0,scroll);
    destination.scrollIntoView({block:'nearest'});
  }
}

function series(parent,title,episode){
  const {first,summary}=episode,range=first[0].paris+' – '+first.at(-1).paris.slice(-8);
  add(parent,title+' · '+range,'strong');
  for(const [key,what] of [['dni','Direct normal'],['dhi','Diffus horizontal']]){
    const s=summary[key];
    add(parent,what+' en W/m² · balcon '+number(s.scene)+' · satellite '+number(s.satellite)+
      ' · écart absolu moyen '+number(s.mae)+'.');
  }
}
function connect(id,out,read,show){
  const button=$(id),destination=$(out);
  button.onclick=async()=>{
    button.disabled=true;
    destination.textContent='Lecture en cours…';
    try{
      const data=await read();
      destination.replaceChildren();
      show(destination,data);
      download(destination,id,data);
    }catch(error){
      destination.textContent='Données indisponibles. '+error.message;
    }finally{button.disabled=false}
  };
}
for(const kind of ['standard','ultra','switch'])$(kind).onclick=()=>start(kind);
connect('now','report',current,(p,{paris,observation:o})=>{
  add(p,'Bulletin validé · Paris · '+paris,'strong');
  add(p,'Nuages '+number(o.clouds*100)+' % · visibilité '+number(o.visibility/1000)+' km · '+
    'pluie '+number(o.rate)+' mm/h · direct normal '+number(o.dni)+' W/m² · diffus '+number(o.dhi)+' W/m².');
});
connect('past','archive',archive,(p,data)=>{
  series(p,'Ciel dégagé',data.clear);
  series(p,'Ciel couvert',data.overcast);
});
