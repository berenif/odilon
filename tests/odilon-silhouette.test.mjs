import test from 'node:test';
import assert from 'node:assert/strict';
import {pieton,avancerPietons} from '../docs/odilon-trottoir.js';
import {orienter} from '../docs/odilon-gestes.js';
import {traveller} from '../docs/odilon-passants.js';
import {materials} from '../docs/odilon-vehicules.js';
import {quartier} from '../docs/odilon-quartier.js';
import {section} from '../docs/odilon-voie.js';
import {allures,seed,since} from '../atelier/voisins/prises.js';
import {timeOutside} from '../docs/odilon-paris.js';

const dt=1/8;
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
function points({faces,vertices},mat){
  const ids=new Set();
  for(let i=0;i<faces.length;i+=4)if(faces[i+3]===materials[mat])
    for(let n=0;n<3;n++)ids.add(faces[i+n]*3);
  return [...ids].map(i=>Array.from(vertices.subarray(i,i+3)));
}
const centre=(p,axis)=>p.reduce((sum,v)=>sum+v[axis],0)/p.length;
const acteur={...pieton({x:322,id:416}),type:'walk',angle:0,signature:'cap',time:4,distance:0};

test('Nuque · la visière tourne avec le crâne et les semelles restent en place',()=>{
  const pose=options=>traveller({...acteur,state:'wait',speed:0,balance:0,...options});
  const tete=m=>points(m,'hair').concat(points(m,'cloth'),points(m,'lining'));
  const neutre=pose(),reference=tete(neutre);
  for(const options of [{look:1},{look:-1},{gesture:'watch',expression:1},{hunch:1}]){
    const m=pose(options),p=tete(m);
    assert.deepEqual(points(m,'rubber'),points(neutre,'rubber'));
    assert.notDeepEqual(p,reference);
    for(let i=0;i<p.length;i++){
      const j=(i+27)%p.length;
      assert(Math.abs(distance(p[i],p[j])-distance(reference[i],reference[j]))<.000001);
    }
  }
  assert(centre(points(pose({look:1}),'lining'),0)>.09);
  assert(centre(points(pose({look:-1}),'lining'),0)<-.09);
  assert(centre(points(pose({gesture:'watch',expression:1}),'lining'),2)<
    centre(points(neutre,'lining'),2)-.09);
});

test('Marche · la tête oscille moins que le col et le regard peut quitter l’horizon',()=>{
  const x=mat=>Array.from({length:32},(_,i)=>
    centre(points(traveller({...acteur,gait:i/32}),mat),0));
  const amplitude=p=>Math.max(...p)-Math.min(...p);
  const tete=amplitude(x('hair')),col=amplitude(x('collar'));
  assert(tete>.01&&tete<.85*col);
  const bord=rise=>centre(points(traveller({...acteur,rise}),'lining'),2);
  assert(bord(1)<bord(0)-.007);
});

test('Attente · la tête reste au-dessus des pieds et le poignet redescend entre les gestes',()=>{
  const p=Object.assign(pieton({x:342.4,id:17,kind:'meet',signature:'satchel'}),
    {state:'wait',v:0,waitingSince:0,end:32});
  let calme=0,montre=0,appui=0;
  for(let t=0;t<29;t+=dt){
    avancerPietons([p],t,dt);
    if(p.gesture==='watch')montre+=dt;
    if(!p.gesture)calme+=dt;
    if(p.gesture&&p.gesture!=='watch')continue;
    const m=traveller({...p,time:t+dt,type:'walk',u:section(p.x).centre-p.y,
      speed:0,v:p.x,z:section(p.x).z+.14,angle:p.heading,distance:p.step});
    const y=centre(points(m,'hair'),1),pieds=points(m,'rubber').map(v=>v[1]);
    assert(y>Math.min(...pieds)&&y<Math.max(...pieds));
    if(Math.abs(p.balance)>.48)appui++;
  }
  assert(calme>9&&montre>1&&montre<4.2&&appui>30);
});

test('Conversation · le regard précède les épaules, la main finit le geste',()=>{
  const p={gesture:'talk',state:'walk',expression:.82,look:1,twist:.32};
  orienter(p,0,dt);
  assert(p.headTurn>p.chestTurn*3&&p.speechHand<p.expression);
  for(let i=1;i<6;i++)orienter(p,i*dt,dt);
  assert(p.headTurn>1&&p.chestTurn>.22&&p.speechHand===p.expression);
  Object.assign(p,{gesture:undefined,expression:0,look:0,twist:0});
  for(let i=6;i<9;i++)orienter(p,i*dt,dt);
  assert.equal(p.headTurn,0);
  assert(p.speechHand>.2);
  for(let i=9;i<14;i++)orienter(p,i*dt,dt);
  assert.equal(p.speechHand,0);
  assert.equal(p.chestTurn,0);
});

test('Regard · la tête se tourne avant le départ et le ralenti retrouve le même instant',()=>{
  const at=Date.UTC(2026,4,22,10,8)/1000;
  const agenda=(_,m)=>m===at/60?[{id:403,kind:'shop',at,x:327,dir:1,side:-1}]:[];
  const lire=()=>{
    const q=quartier(71129,agenda);
    return t=>q(at+t,{rain:0}).actors.find(a=>a.id===403);
  };
  const rue=lire();
  let vu=false;
  for(let t=dt;t<13;t+=dt){
    const a=rue(t);
    if(a.state!=='shop'||a.end-a.time>.34||a.end-a.time<.21)continue;
    const b=rue(t+dt/2),c=rue(t+dt);
    assert(Math.abs(a.headTurn)>.49);
    for(const key of ['headTurn','chestTurn','speechHand'])
      assert(Math.abs(b[key]-(a[key]+c[key])/2)<1e-8);
    assert.deepEqual(traveller(b).vertices,traveller(lire()(t+dt/2)).vertices);
    vu=true;break;
  }
  assert(vu);
});

test('Virage · Madeleine anticipe la sortie du porche sans s’affaisser sur son dernier appui',()=>{
  const {at}=allures[3],rue=quartier(seed,undefined,since),meteo=timeOutside(at*1000);
  let avant,anticipe=false,sortie=false;
  for(let i=0;i<36;i++){
    const a=rue(at+5.875+i/24,meteo).actors.find(p=>p.resident==='madeleine');
    if(a.rejoin&&Math.abs(a.headTurn)>.33)anticipe=true;
    if(!a.rejoin&&anticipe)sortie=true;
    const hauteur=centre(points(traveller(a),'hair'),2);
    if(avant!=null)assert(Math.abs(hauteur-avant)<.036);
    avant=hauteur;
  }
  assert(sortie);
});

test('Prises sans carnet · mêmes triangles sur les 24 poses et appui distinct à l’arrêt',()=>{
  for(const umbrella of [0,1]){
    const a={type:'walk',id:51,speed:1,distance:2,umbrella};
    const zero=traveller(a,0);
    assert(points(zero,'neck').length>0);
    for(let phase=1;phase<24;phase++)assert.deepEqual(traveller(a,phase).faces,zero.faces);
    const halte=traveller({...a,speed:0});
    assert.notDeepEqual(halte.vertices,traveller(a,6).vertices);
    assert.deepEqual(halte.faces,zero.faces);
  }
});
