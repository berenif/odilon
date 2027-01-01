import {cadrage} from './odilon-optique.js';
import {sensor} from './odilon-voie.js';
import {sun} from './odilon-soleil.js';

// Le tampon de profondeur a déjà écarté les corps masqués dans la rue.
// Reste à retirer ceux qui sont hors du cadre effectivement regardé.
export function dansLeCadre(visible,f,view){
  if(!view){
    const {x,height}=cadrage(f),k=sensor.height/height;
    view={x:sensor.width/2+(f.left-x)*k,y:0,w:(f.right-f.left)*k,h:sensor.height};
  }
  return visible.filter(p=>p.x>=view.x&&p.x<view.x+view.w&&p.y>=view.y&&p.y<view.y+view.h);
}

const vues=(book,who)=>book.histories.get(who+'/vue')??[];
export const passage=(book,p)=>vues(book,p.who).find(e=>e.trip===p.trip);
const heure=e=>sun(e.at*1000).h;
const ecart=(a,b)=>Math.min(Math.abs(a-b),24-Math.abs(a-b));
const priorite=['familier','changement','retour','attente'];

function motif(book,p,row,visible,events,time){
  // Les faits du journal de la rue peuvent s'être déroulés hors champ.
  // Seules les vues du carnet témoignent des habitudes d'un passant.
  const past=vues(book,p.who).filter(e=>e.trip!==p.trip&&e.at<row.at).sort((a,b)=>b.at-a.at);
  const [last,...older]=past;
  const previous=older.find(e=>e.trip!==last.trip);
  if(!previous)return null;
  const companion=last.other&&last.other===previous.other?last.other:null;
  if(companion&&!row.other&&!visible.some(q=>q.who===companion)){
    const {start}=book.last.get(p.trip);
    if(events.some(e=>e.kind==='missed'&&e.who===p.who&&e.trip===p.trip&&e.other===companion&&
      e.at>=start&&e.at<=time&&time-e.at<1.6))return 'attente';
    // Laisser le temps au duo de se retrouver. Sur une sortie solitaire
    // ou après avoir dépassé le lieu habituel, le regard ordinaire suffit.
    const direction=Math.sign(p.v-row.v);
    if(p.group!=null&&direction*(p.v-last.v)<=5)return null;
  }
  if(row.day-last.day>=7)return 'retour';
  if(row.day>last.day&&last.day>previous.day){
    const a=heure(last),b=heure(previous),now=heure(row);
    if(ecart(a,b)<=.75&&Math.min(ecart(a,now),ecart(b,now))>=1.5)return 'changement';
  }
  return 'familier';
}

export function reconnaitre(book,visible,events,time,pending){
  let cue=null;
  for(const p of visible){
    const row=passage(book,p);
    if(!pending.has(row)||row.at>time||time-book.last.get(p.trip).start<.8)continue;
    const kind=motif(book,p,row,visible,events,time);
    if(kind&&priorite.indexOf(kind)>priorite.indexOf(cue?.kind)){
      const {who,trip,x,y}=p;
      cue={kind,who,trip,x,y};
    }
  }
  return cue;
}
