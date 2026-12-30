// Au balcon les actions sont déjà terminées quand leur bruit nous parvient.
// Les silences et les décalages proviennent des mêmes pas que l'image.
import {lieux} from './odilon-adresses.js';
import {origin} from './odilon-voie.js';
import {clamp} from './odilon-stage.js';
import {tirage} from './odilon-hasard.js';

export function sources(frame,weather){
  const sons=[];
  function ajoute(key,kind,u,v,z=34,velocity=0){
    const d=Math.hypot(u-origin[0],v-origin[1],z-origin[2]);
    const pan=clamp(11*((u-origin[0])/d-.019),-.82,.82);
    const wet=weather.road??weather.rain??0;
    sons.push({key,kind,d,pan,wet,velocity,screened:v>455});
  }
  for(const a of frame.actors){
    const {id,u,v,z}=a;
    if(v<284||v>555)continue;
    if(a.type==='walk'){
      if(a.gesture==='talk')ajoute('voix'+id+'-'+Math.floor((frame.time-(a.metAt??a.start))/3.18),'voix',u,v,z);
      if(a.gesture==='pull')ajoute('chien'+id,'chien',u,v,z);
      if(a.state==='lock'||a.state==='unlock')ajoute(a.state+id,'chaine',u,v,z);
      if(a.receivedAt!=null)ajoute('caisse'+id,'caisse',u,v,z);
      if(a.kind==='run'&&a.resident&&v<362){
        const contact=a.leftFoot&&a.rightFoot?Math.max(a.leftFoot.phase,a.rightFoot.phase):
          Math.floor(2*a.step/a.stride);
        ajoute('pas'+id+'-'+contact,'pas',u,v,z);
      }
    }else if(!a.parked){
      if(a.curbside||a.maneuver==='parked'){
        if(!a.rider)ajoute('portiere'+id,'portiere',u,v,z);
      }else if(a.speed>3.6&&v>=321&&v<336)
        ajoute('roues'+id,a.rider?'chaine':'roues',u,v,z,a.speed);
    }
  }
  for(const f of frame.facades??[]){
    const {v,u}=lieux[f.nom];
    if(f.porte>.6)ajoute('seuil'+f.nom,'seuil',u,v);
    if(f.store>.03&&f.store<.97)ajoute('store'+f.nom,'store',u,v);
    for(const r of f.rooms??[])if(r.action==='close')ajoute('volet'+r.person,'volet',u,v,40);
  }
  return sons;
}

// Bruit filtré. Fréquence, largeur de bande, durée, gain, impacts.
// Aucun échantillon de voix ni aucune parole enregistrée.
const timbres={
  roues:[260,.63,1.56,.075,1],voix:[510,3.8,.29,.089,3],
  chien:[735,5.4,.23,.128,2],seuil:[298,1.7,.14,.12,2],chaine:[2350,4,.09,.078,3],
  caisse:[177,1.5,.23,.18,2],pas:[550,1.38,.086,.052,1],portiere:[159,2.1,.29,.18,1],
  store:[408,2.8,.41,.097,3],volet:[355,2,.19,.093,2]
};
const buffers=new WeakMap();
function souffle(c){
  if(buffers.has(c))return buffers.get(c);
  const buffer=c.createBuffer(1,c.sampleRate*2,c.sampleRate);
  const data=buffer.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=tirage(i,4850)*2-1;
  buffers.set(c,buffer);return buffer;
}

export function paysage(){
  const playing=new Set();
  let avant=new Set(),last;
  function silence(){
    for(const voice of playing){
      voice.disconnect();
      try{voice.stop()}catch{}
    }
    playing.clear();avant.clear();last=undefined;
  }
  function ecouter(audio,street,active=true){
    const c=audio?.ctx;
    if(!active||!street?.sources||audio.silent||!audio.enabled||!c||c.state!=='running'&&!c.startRendering){
      if(last!=null)silence();
      return;
    }
    const now=street.time;
    if(last===now)return;
    const reprise=last==null||now<last||now-last>.8;
    if(reprise)silence();
    const precedents=avant;
    avant=new Set(street.sources.map(s=>s.key));last=now;
    // Un retour d'onglet ne fait jamais claquer toutes les portes à la fois.
    if(reprise)return;
    for(const s of street.sources){
      if(precedents.has(s.key)||playing.size>=18)continue;
      const [hz,q,duree,gain,n]=timbres[s.kind];
      const proche=clamp(340/s.d,.41,1.08);
      const volume=gain*proche*proche*(s.screened?.42:1)*(s.kind==='roues'?1+.7*s.wet:1);
      const air=c.createBiquadFilter(),pan=c.createStereoPanner();
      air.type='lowpass';air.frequency.value=(s.screened?1200:3400)*proche;
      pan.pan.value=s.pan;
      air.connect(pan).connect(audio.master);
      const mur=c.createDelay(.2),retour=c.createGain(),second=c.createStereoPanner();
      mur.delayTime.value=.052+.015*s.wet;retour.gain.value=.18+.09*s.wet;
      second.pan.value=-.74*s.pan;
      air.connect(mur).connect(retour).connect(second).connect(audio.master);
      for(let i=0;i<n;i++){
        const debut=c.currentTime+s.d/343+i*duree*1.14;
        const hauteur=hz*(.87+.28*tirage(Math.floor(now),i+73))*343/(343+s.velocity);
        const source=c.createBufferSource(),filtre=c.createBiquadFilter(),amp=c.createGain();
        source.buffer=souffle(c);filtre.type='bandpass';filtre.Q.value=q;
        filtre.frequency.setValueAtTime(hauteur,debut);
        filtre.frequency.exponentialRampToValueAtTime(hauteur*(s.kind==='roues'?1.17:.66),debut+duree);
        amp.gain.setValueAtTime(.00001,debut);
        amp.gain.exponentialRampToValueAtTime(volume*(i===0?1:.67),debut+duree*(s.kind==='roues'?.42:.09));
        amp.gain.exponentialRampToValueAtTime(.00001,debut+duree);
        source.connect(filtre).connect(amp).connect(air);
        playing.add(source);
        source.onended=()=>playing.delete(source);
        source.start(debut,.36*tirage(i,Math.floor(now*8)),duree);
      }
    }
  }
  return {ecouter,silence};
}
