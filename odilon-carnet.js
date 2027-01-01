import {Archives,decoder,restaurer} from './odilon-archives.js';
import {jourLocal,lieux} from './odilon-adresses.js';
import {journal} from './odilon-souvenirs.js';
import {age,dateJour,situation} from './odilon-population.js';
import {dansLeCadre,passage,reconnaitre} from './odilon-familiers.js';

const $=id=>document.getElementById(id);
const details={satchel:'Sacoche',cap:'Casquette',hat:'Chapeau',scarf:'Écharpe',pack:'Sac à dos',bun:'Chignon'};
const instant=new Intl.DateTimeFormat('fr-FR',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Paris'});
const color=n=>'#'+n.toString(16).padStart(6,'0');
import {portrait,arbre} from './odilon-arbre.js';
import {coupesCarnet as coupes} from './odilon-vestiaire.js';
function render(book){
  const all=new Map(),root=$('observations');
  root.replaceChildren();
  for(const e of book.rows.values())if(e.type==='vue'){
    if(!all.has(e.who))all.set(e.who,[]);
    all.get(e.who).push(e);
  }
  $('stockage').textContent=(all.size?all.size+' silhouettes dans le carnet.':'Les premières silhouettes apparaîtront au fil des passages.')+
    (book.mode==='session'?' Conservation temporaire. Pensez à exporter votre quartier.':'');
  const label=id=>{
    const p=book.registry.members.get(id);
    return all.get(id)?.length>=2?p?.name??'Iris':(details[p?.signature]??'Sac à dos')+' · '+([...all.keys()].indexOf(id)+1);
  };
  const filter=$('recherche').value.trim().toLocaleLowerCase('fr');
  for(const [id,rows] of all){
    const p=book.registry.members.get(id);
    if(!label(id).toLocaleLowerCase('fr').includes(filter))continue;
    rows.sort((a,b)=>a.at-b.at);
    const latest=rows.at(-1),card=document.createElement('details'),head=document.createElement('summary');
    head.append(portrait(p,latest.coat,latest.code,age(p,latest.day)),label(id));
    card.append(head);
    function line(text){
      const el=document.createElement('p');el.textContent=text;card.append(el);
    }
    const nearest=Object.values(lieux).sort((a,b)=>Math.abs(a.v-latest.v)-Math.abs(b.v-latest.v))[0];
    line(instant.format(latest.at*1000)+' · '+(Math.abs(nearest.v-latest.v)<20?nearest.nom:'Rue Laffitte'));
    if(p.birth&&rows.length>=2){
      const years=age(p,latest.day);
      line((rows.length>=5?years:'Environ '+Math.round(years/5)*5)+' ans · '+rows.length+' passages conservés');
      if(rows.length>=5){
        line(p.past+' Projet initial — '+p.project+'.');
        if(p.story||p.i>=132){
          const seen=new Set();
          for(const row of rows){
            const stage=situation(p,row.day);
            if(seen.has(stage.stage))continue;
            seen.add(stage.stage);
            line(dateJour(row.day)+' · '+stage.job+' · '+stage.text);
          }
        }
      }
    }
    const witnessed=new Set(rows.map(e=>e.other).filter(Boolean));
    if(witnessed.size&&rows.length>=2)arbre(card,book.registry,p,latest.day,{
      label:q=>label(q.id),look:q=>all.get(q.id)?.at(-1),
      known:q=>witnessed.has(q.id)&&all.get(q.id)?.length>=2
    });
    for(const e of rows.slice(-8).reverse()){
      const swatch=document.createElement('span');
      swatch.style.backgroundColor=color(e.coat);
      const garment=coupes[Math.floor(e.code/4)]?.[0]??{winter:'Manteau',summer:'Tenue légère',mid:'Veste'}[e.outfit];
      line(instant.format(e.at*1000)+(garment?' · '+garment:'')+(e.other&&all.has(e.other)?' · Rencontre avec '+label(e.other):''));
      card.lastChild.prepend(swatch);
    }
    root.append(card);
  }
}

export function carnetVoisins(memory){
  let book,previous,importing=false;
  function current(){
    const w=memory.world;
    if(!book||book.registry.seed!==w.seed||previous!==w.bond.first){
      book?.flush();
      previous=w.bond.first;
      book=new Archives(w);
      const now=Date.now()/1000;
      book.advance(jourLocal(now));
      book.remember(journal(w.seed,previous/1000,now).events);
    }
    return book;
  }
  $('voisins').ontoggle=async()=>{
    if(!$('voisins').open)return;
    const b=current();await b.flush();render(b);
  };
  $('recherche').oninput=()=>render(current());
  $('exporter').onclick=async()=>{
    try{
      const data=await current().backup(memory.world,Date.now());
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
      a.download='Odilon-Quartier-'+dateJour(jourLocal(Date.now()/1000))+'.json';
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      $('transfert').textContent='Export du quartier et des souvenirs d’Odilon préparé.';
    }catch{$('transfert').textContent='Export impossible.'}
  };
  $('restaurer').onclick=()=>$('fichier').click();
  $('fichier').onchange=async()=>{
    const file=$('fichier').files[0];
    if(!file||importing)return;
    $('fichier').value='';
    try{
      if(file.size>50000000)throw Error();
      const data=JSON.parse(await file.text());
      decoder(data,Date.now());
      if(!confirm('Remplacer le quartier actuel et les souvenirs d’Odilon par cette sauvegarde ?'))return;
      importing=true;
      await current().flush();
      await restaurer(data,Date.now());
      location.reload();
    }catch{
      importing=false;
      $('transfert').textContent='Restauration impossible. Vérifiez le fichier et l’espace disponible.';
    }
  };
  let last=-Infinity;
  // Les lignes déjà chargées ne rejouent pas leur passage à la réouverture.
  // L'archive conserve la mémoire, cette liste ne vit que le temps de la vue.
  const pending=new WeakSet();
  return {
    get importing(){return importing},
    sample(street,f,view,watch){
      if(!street?.visible||importing||street.time>=last&&street.time-last<.45)return null;
      last=street.time;
      const b=current(),events=street.events??[];
      const visible=dansLeCadre(street.visible,f,view);
      const fresh=visible.filter(p=>!passage(b,p));
      b.remember(events);
      b.observe(last,visible.map(({x,y,...row})=>row),events);
      for(const p of fresh){
        const row=passage(b,p);
        if(row)pending.add(row);
      }
      if(!watch)return null;
      const cue=reconnaitre(b,visible,events,last,pending);
      // Tant que l'oiseau est occupé, laisser sa chance à ce même passage.
      if(!cue||!watch(cue))return null;
      pending.delete(passage(b,cue));
      return cue;
    },
    flush(){if(!importing)current().flush()},
    erase(){current().erase().catch(()=>{});book=null;$('observations').replaceChildren();$('recherche').value=''}
  };
}
