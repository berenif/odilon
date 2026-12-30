// Le départ de l'épreuve n'est pas le zéro du cycle des feux. Retrouver
// son origine dans la prise d'envol et mesurer le premier dessin de chaque
// état. Ne pas confondre ce délai avec le temps de présentation par l'écran.
import assert from 'node:assert/strict';
import {signalAt} from '../docs/odilon-trafic.js';
import {signals} from '../docs/odilon-voie.js';
import {rushStart} from '../docs/controle/pointe.js';

const lightsAt=t=>signals.map(signal=>signalAt(t,signal));
export function checkSignals(epoch,runs,films=[]){
  assert.equal(epoch,rushStart/1000,'Le contrôle ne suit pas le début de la pointe à Paris.');
  const sequence=[],appearances={};
  for(let i=0;i<3000;i++){
    const t=i/25,lights=lightsAt(epoch+t).join('/');
    if(sequence.at(-1)?.lights!==lights)sequence.push({t,lights});
  }
  for(const {changes,initial} of runs){
    const key=initial.quality.mode+'-'+initial.screen[0];
    const states=changes.filter((q,i)=>q.lights!==changes[i-1]?.lights);
    assert.deepEqual(states.map(q=>q.lights),sequence.map(q=>q.lights),key+' · séquence des feux');
    const delay=states.slice(1).map((q,i)=>Math.round(q.t*10-sequence[i+1].t*10000)/10);
    assert(delay.every(d=>d>=-.1),key+' · feu en avance');
    const ordered=delay.toSorted((a,b)=>a-b);
    appearances[key]={n:delay.length,delay,peak:Math.max(...delay),median:ordered[Math.floor(delay.length/2)]};
  }
  const result={method:'Sequence times are in seconds. Delay in ms from a scheduled signal change to the first submitted draw with that state. Includes street image age and any gap between draws. Actual screen presentation times were not measured.',epoch,sequence,appearances};
  if(!films.length)return result;
  assert.equal(films.length,2);
  const captures=[];
  for(const {width,height,fps,frames} of films){
    assert.equal(fps,25);
    assert.equal(frames.length,3000);
    const shifts=[];
    let maxCars=0,maxWalking=0,maxRiding=0;
    for(const [i,row] of frames.entries()){
      assert.equal(row.time,i/fps);
      assert.equal(row.at,epoch+row.time);
      assert.equal(row.renderer,'WebGL2');
      assert.deepEqual(row.signals,lightsAt(row.at));
      if(row.pose!==frames[i-1]?.pose)shifts.push({time:row.time,pose:row.pose});
      maxCars=Math.max(maxCars,row.cars);
      maxWalking=Math.max(maxWalking,row.walking);
      maxRiding=Math.max(maxRiding,row.riding);
    }
    for(const pose of ['depart','retour'])assert.equal(shifts.filter(r=>r.pose===pose).length,5);
    captures.push({width,height,shifts,maxCars,maxWalking,maxRiding});
  }
  assert.deepEqual(captures.map(c=>[c.width,c.height]),[[1600,900],[390,844]]);
  for(let i=0;i<3000;i++){
    const [a,b]=films.map(f=>f.frames[i]);
    for(const k of ['time','at','signals','walking','cars','riding'])assert.deepEqual(a[k],b[k],k+' · image '+i);
  }
  return {...result,captures,common:3000};
}
