// Les petits mouvements ne tirent rien dans la suite des intentions.
// Une pose, même échantillonnée plusieurs fois, ne fait pas avancer l'heure.
import {smooth} from './odilon-stage.js';
import {hash} from './odilon-vent.js';

// Le bréchet ouvre la poitrine. Les flancs puis les couvertures de
// l'aile suivent avec un léger retard. Le retour est plus lent et se
// termine par une pause de durée variable au même volume de repos.
export function respiration(t,seed,sleeping=false,gain=1){
  const phase=.08+(sleeping?.295:.349)*t+.051*Math.sin(.63*t+seed)+.105*Math.sin(.314*t);
  const i=Math.floor(phase),u=phase-i,n=seed+5*i;
  const peak=.27+.115*hash(n),end=.75+.21*hash(n+1);
  const volume=1.03+.49*hash(n+2)+.32*smooth(.87,1,hash(n+3));
  const depth=gain*(sleeping?1:.8+.12*Math.sin(.41*t+seed));
  // Les trois signaux rejoignent leur plancher avant le souffle suivant.
  const wave=lag=>{
    const rise=smooth(lag,peak+lag,u);
    const fall=smooth(peak+lag,Math.min(1,end+lag),u);
    return depth*(volume*rise*(1-fall)-.6);
  };
  return {breath:wave(0),flank:wave(.038),shoulder:wave(.069)};
}

// Entre deux pas, fléchir les jarrets, prendre appui sur une patte,
// puis relâcher la charge. Laisser de vrais temps d'arrêt entre les gestes.
// La queue rattrape le déplacement du bassin un peu plus tard.
export function settleFeet(a,t,seed,free){
  if(!free)return;
  const i=Math.floor(t/8),n=seed+43+11*i;
  const s=t-8*i-.68-3.1*hash(n);
  const rise=.38+.36*hash(n+1),hold=rise+.52+1.6*hash(n+2);
  const end=hold+.58+.4*hash(n+3);
  if(s<0||s>end+.2)return;
  const size=free*(.49+.32*hash(n+4))*(1-.23*a.perch)*(1-.67*Math.min(1,Math.abs(a.weight)));
  const side=hash(n+5)<.5?-1:1;
  const load=u=>smooth(.09,rise,u)*(1-smooth(hold,end,u));
  const dip=u=>smooth(0,.22,u)*(1-smooth(.22,.62,u));
  const press=load(s);
  a.restLoad=size*side*press;
  a.weight+=a.restLoad;
  a.sink=size*(2.5*dip(s)+.8*press+1.6*dip(s-hold));
  a.counter=size*side*load(s-.14);
}
