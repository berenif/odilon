import test from 'node:test';
import assert from 'node:assert/strict';
import {avancerTrafic,passageLibre,vehicule} from '../docs/odilon-file.js';
import {lengths,parked,phaseAt,signalAt} from '../docs/odilon-trafic.js';
import {section,signals} from '../docs/odilon-voie.js';
import {bodywork} from '../docs/odilon-vehicules.js';
import {tirage} from '../docs/odilon-hasard.js';

const dt=.125;
const voiture=(v,id=42)=>vehicule({id,type:'car',v,speed:8.7});
const velo=(v,id=624)=>vehicule({id,type:'bike',v,speed:3.1});
const immobilises=parked.map(a=>({...a,half:lengths[a.type]/2,w:a.type==='scooter'?.45:bodywork(a.type).w}));

// Intersection des intervalles de temps d'occupation de chaque axe. Les
// centres interpolés sont les mêmes qu'entre deux dessins du navigateur.
function libres(a,b){
  let debut=0,fin=1;
  for(const [key,r] of [['u',a.w+b.w+.13],['v',a.half+b.half+.09]]){
    const x=(a.avant?.[key]??a[key])-(b.avant?.[key]??b[key]);
    const delta=a[key]-b[key]-x;
    if(Math.abs(x)>=r&&Math.abs(delta)<1e-10)return true;
    if(!delta)continue;
    const t0=(-r-x)/delta,t1=(r-x)/delta;
    debut=Math.max(debut,Math.min(t0,t1));
    fin=Math.min(fin,Math.max(t0,t1));
  }
  return debut>=fin;
}

function avancer(file,passants,t,slow=1){
  for(const a of file)a.avant={v:a.v,u:a.u};
  avancerTrafic(file,passants,t,dt,slow);
  for(const [i,a] of file.entries()){
    assert(a.v>=a.avant.v&&a.speed>=0&&Number.isFinite(a.angle));
    assert(a.brake>=0&&a.brake<=1);
    if(i)assert(a.v<=file[i-1].v);
    for(let j=0;j<i;j++)assert(libres(a,file[j]),'contact entre voyageurs à '+t);
    if(a.v<554){
      assert(a.u-a.w>section(a.v).west&&a.u+a.w<section(a.v).east);
      for(const b of immobilises)if(Math.abs(a.v-b.v)<7)assert(libres(a,b),'stationnement à '+t);
    }
    for(const s of signals){
      if(signalAt(t,s)==='rouge'&&a.avant.v+a.half<=s.line+1e-6)assert(a.v+a.half<=s.line+1e-6);
      if(phaseAt(t,s)>44)assert(Math.abs(a.v-s.side)>a.half+1,'transversale à '+t);
    }
  }
}

test('File · le geste visible déclenche le freinage du vélo puis des deux voitures',()=>{
  const rencontre=state=>{
    const file=[vehicule({id:9,type:'bike',v:412,speed:4}),vehicule({id:27,type:'saloon',v:400,speed:4}),
      vehicule({id:74,type:'taxi',v:387,speed:4})];
    const p={id:101,state,x:430},freins=[];
    for(let t=0;t<17;t+=dt){
      if(t>=1&&p.state==='intent'&&passageLibre(file,430))p.state='cross';
      avancer(file,t<10?[p]:[],t);
      for(const [i,a] of file.entries()){
        if(a.brake)freins[i]??=t;
        if(p.state==='cross'&&t<10)assert(a.v+a.half<=p.x-1.3);
      }
    }
    assert(file[0].v>430);
    return freins;
  };
  assert.deepEqual(rencontre('turn'),[]);
  const [velo,berline,taxi]=rencontre('intent');
  assert(velo<berline&&berline<taxi);
  const proche=voiture(425);
  assert(!passageLibre([proche],430));
  for(let t=0;t<1.5;t+=dt)avancer([proche],[{state:'intent',x:430}],t);
  assert(passageLibre([proche],430));
});

test('File · un dépassement annoncé reste conditionnel jusqu’au déboîtement',()=>{
  function essai(v,obstacle){
    const a=voiture(v),b=velo(v+8),file=[b,a],etapes=new Set(),gestes=[];
    for(let t=0;t<8.5;t+=dt){
      if(obstacle==='retour'&&!t||obstacle==='tardif'&&t===.5)file.unshift(velo(v+32,638));
      const p=obstacle==='intention'?[{state:'intent',x:430}]:[];
      avancer(file,p,t);
      etapes.add(a.maneuver);
      if(a.blink)gestes.push(a.signal);
      if(Math.abs(a.v-b.v)<a.half+b.half)assert(b.u-a.u-b.w-a.w>=1);
      if(a.maneuver==='pass'){
        assert(!passageLibre(file,a.v+3));
        if(v===453)assert(a.v-a.half>470);
      }
    }
    return {etapes,gestes,a,b};
  }
  const oui=essai(391);
  assert.deepEqual([...oui.etapes],['pass-signal','pass','return','cruise']);
  assert(oui.gestes.includes(-1)&&oui.gestes.includes(1));
  assert(oui.a.v-oui.b.v>5);
  for(const motif of ['retour','tardif','intention']){
    const non=essai(391,motif);
    assert(!non.etapes.has('pass')&&non.a.v<non.b.v);
    if(motif==='tardif')assert(non.etapes.has('pass-signal'));
  }
  for(const v of [315,339,421,513])assert(!essai(v).etapes.has('pass'));
  assert(essai(453).etapes.has('pass'));
});

test('File · arrêt à droite, attente du cycle puis réinsertion à gauche',()=>{
  const a=vehicule({id:42,type:'car',v:485,speed:8.7,stopV:496}),b=velo(465);
  const file=[a,b],etapes=new Set();
  let double=false,reprise=false;
  for(let t=0;t<17;t+=dt){
    avancer(file,[],t);
    etapes.add(a.maneuver);
    if(a.maneuver==='pull-over')assert.equal(a.signal,1);
    if(a.maneuver==='parked'){
      assert(Math.abs(a.v-496)<.003&&a.brake===1&&a.signal===0);
      if(Math.abs(b.v-a.v)<1)double=true;
    }
    if(a.maneuver==='merge'){
      assert(double&&b.v-a.v>4&&a.signal===-1);
      if(!a.brake&&a.blink)reprise=true;
    }
  }
  assert(reprise&&a.v>501);
  assert.deepEqual([...etapes],['pull-over','parked','merge-signal','merge','cruise']);
  for(const stopV of [486,514,534,548.29]){
    assert.equal(vehicule({id:42,type:'car',speed:7,stopV}).stopV,null);
  }
});

test('File · pas de contact entre deux images, au sec et sous la pluie',()=>{
  const types=Object.keys(lengths),vus=new Set();
  for(const slow of [1,.75]){
    const file=[];
    let n=0,prochain=0;
    for(let t=0;t<576;t+=dt){
      if(t>=prochain&&(!file.length||file.at(-1).v>252)){
        const id=++n+2345,type=types[n%types.length];
        const speed=(type==='bike'||type==='kick'?3:6)+tirage(id,2)*2.1;
        const a=vehicule({id,type,speed,stopV:n%7?null:496});
        a.speed*=slow;a.born=t;
        file.push(a);
        prochain=t+3.3+7*tirage(id,3);
      }
      avancer(file,[],t,slow);
      for(const a of file){
        if(a.v>554)vus.add(a.type);
        assert(t-a.born<300);
      }
      while(file.length&&file[0].v>575)file.shift();
    }
  }
  assert.equal(vus.size,types.length);
});
