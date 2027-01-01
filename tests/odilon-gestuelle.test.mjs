import test from 'node:test';
import assert from 'node:assert/strict';
import {traveller} from '../docs/odilon-passants.js';
import {pigments} from '../docs/odilon-phares.js';
import {materials} from '../docs/odilon-vehicules.js';
import {section} from '../docs/odilon-voie.js';
import {sol} from '../docs/odilon-appuis.js';
import {quartier} from '../docs/odilon-quartier.js';
import {pieton} from '../docs/odilon-trottoir.js';

const time=Date.UTC(2026,4,22,10)/1000;
const actor={type:'walk',person:71129,id:9001,kind:'walk',state:'walk',time,
  angle:0,u:section(322).centre+4,v:322,height:1.76,width:.437,stride:1.41,
  distance:0,speed:1.27,arm:.226,lean:.06,signature:'cap',outfit:'mid',
  coat:0x394467,accent:0xbba534};
const pose=fields=>traveller({...actor,...fields});
function points({faces,vertices},material){
  const ids=new Set();
  for(let i=0;i<faces.length;i+=4)if(faces[i+3]===materials[material])
    for(let n=0;n<3;n++)ids.add(faces[i+n]*3);
  return Array.from(ids,i=>[vertices[i],vertices[i+1],vertices[i+2]]);
}
const top=(mesh,mat)=>Math.max(...points(mesh,mat).map(p=>p[2]));
function check(fields){
  const mesh=pose(fields),colours=pigments({...actor,...fields});
  assert(mesh.vertices.every(Number.isFinite)&&mesh.normals.every(Number.isFinite));
  assert(mesh.faces.every((v,i)=>i%4===3?colours[v]?.every(Number.isFinite):3*v<mesh.vertices.length));
  return mesh;
}

test('Gestes · le salut se lit au-dessus de la tête, les appuis ne bougent pas',()=>{
  const neutral=pose();
  for(const gesture of ['wave','farewell','watch','nod','look','talk','listen','flinch']){
    const active=check({gesture,expression:1});
    assert.deepEqual(pose({gesture,expression:0}).vertices,neutral.vertices);
    assert.notDeepEqual(active.vertices,neutral.vertices);
    assert.deepEqual(points(active,'rubber'),points(neutral,'rubber'));
    if(gesture==='wave')assert(top(active,'face')>top(active,'hair')+.04);
    if(gesture==='watch'||gesture==='nod')assert(top(active,'hair')<top(neutral,'hair')-.07);
  }
  assert.deepEqual(pose({gaitOffset:.25}).vertices,pose({distance:actor.stride*.25}).vertices);
});

test('Attente · changement d’appui et de regard, même à distance constante',()=>{
  const stop={state:'wait',speed:0};
  const a=pose(stop),b=pose({...stop,time:time+.67});
  assert.notDeepEqual(a.vertices,b.vertices);
  assert.deepEqual(points(a,'rubber'),points(b,'rubber'));
  const side=look=>points(pose({...stop,look}),'cloth').reduce((sum,p)=>sum+p[0],0);
  assert(side(-1)<0&&side(1)>0);
  const chat={...stop,state:'chat',gesture:'talk',expression:1};
  assert.notDeepEqual(points(pose(chat),'face'),points(pose({...chat,time:time+.6}),'face'));
  assert.deepEqual(pose(chat).vertices,pose({...chat,distance:11}).vertices);
  assert(top(pose({...stop,hunch:1}),'hair')<top(a,'hair')-.09);
});

test('Tenues · le manteau change de coupe, le visage et l’accessoire restent reconnaissables',()=>{
  for(const signature of ['scarf','hat','cap','bun','pack','satchel']){
    const mesh=check({signature});
    assert(points(mesh,'cloth').length>0);
    assert.deepEqual(mesh.vertices,pose({id:82,signature}).vertices);
  }
  const summer=pose({outfit:'summer'}),winter=pose({outfit:'winter'});
  const hem=mesh=>Math.min(...points(mesh,'coat').map(p=>p[2]));
  assert(hem(winter)<hem(summer)-.12);
  assert(points(summer,'face').length>points(winter,'face').length);
  const colour=(id,outfit)=>pigments({...actor,id,outfit,coat:undefined});
  const a=colour(14,'summer'),b=colour(65,'winter');
  for(const mat of ['face','hair','cloth','boots'])assert.deepEqual(a[materials[mat]],b[materials[mat]]);
  assert.notDeepEqual(a[materials.coat],b[materials.coat]);
  assert.deepEqual(a[materials.cloth],[187,165,52].map(x=>(x/255)**2));
});

test('Courses · le porteur à deux mains renonce au parapluie, le chien lève la tête',()=>{
  const shapes=new Set();
  for(const cargo of ['frame','crate','parcels','flowers','shopping','bread']){
    const mesh=check({cargo,umbrella:1});
    const bulky=['frame','crate','parcels'].includes(cargo);
    assert.equal(points(mesh,'steel').length===0,bulky);
    shapes.add(JSON.stringify(points(mesh,'bag')));
  }
  assert.equal(shapes.size,6);
  const dog={kind:'dog',state:'dog',speed:0,dogX:322.82,dogY:-4.6};
  const tug=check({...dog,gesture:'pull',expression:1});
  assert(top(tug,'fur')>top(pose(dog),'fur')+.1);
  assert.notDeepEqual(points(tug,'bag'),points(pose(dog),'bag'));
});

test('Bagages · le flanc intérieur reste au-delà du manteau et du genou pendant la marche',()=>{
  for(const cargo of ['luggage','shopping'])for(const id of [3,7,19]){
    const a=pieton({x:322,id,cargo});
    for(const chestTurn of [-.52,0,.52])for(let i=0;i<8;i++){
      const m=pose({...a,signature:'hat',outfit:'winter',chestTurn,distance:a.stride*i/8});
      const sac=points(m,cargo==='luggage'?'bag':'cloth').filter(p=>p[2]<1.15);
      assert.equal(sac.length,8);
      const bord=Math.min(...sac.map(p=>p[0]));
      assert(Math.abs(Math.max(...sac.map(p=>p[0]))-bord-(cargo==='luggage'?.213:.194))<1e-6);
      const bas=Math.min(...sac.map(p=>p[2])),haut=Math.max(...sac.map(p=>p[2]));
      for(const mat of ['boots','coat'])
        assert(points(m,mat).every(([x,,z])=>z<bas||z>haut||x<bord));
    }
  }
});

test('Manteau · les cuisses se glissent sous les pans sans remonter à travers la taille',()=>{
  for(let i=0;i<24;i++){
    const fields={gait:i/24,outfit:'winter'};
    const court=pose({...fields,garment:{hem:.04}}),long=pose({...fields,garment:{hem:.34}});
    assert.deepEqual(points(court,'rubber'),points(long,'rubber'));
    assert(top(long,'boots')<top(court,'boots')-.17);
  }
});

test('Chien · les diagonales prennent appui sur la dalle et se reposent au potelet',()=>{
  for(const dir of [-1,1]){
    const balade={x:329.948-3*dir,id:3,kind:'dog',dir,side:-1,at:time};
    const rue=quartier(7124,(_,minute)=>time/60===minute?[balade]:[]);
    const empreintes=new Map();
    let fixes=0,vole=0,arret=0;
    for(let i=3;i<120;i++){
      const [a]=rue(time+i/24,{rain:0}).actors;
      const {u,v,z,angle}=a,m=traveller(a);
      const c=Math.cos(angle),s=Math.sin(angle),k=a.height/1.76;
      let appuis=0;
      points(m,'fur').forEach(([x,y,h],index)=>{
        const U=u+k*(x*c+y*s),V=v+k*(y*c-x*s);
        const air=z+k*h-sol(U,V);
        if(air>1e-5){empreintes.delete(index);return}
        assert(air>=-1e-5);
        appuis++;
        if(empreintes.has(index)&&a.speed>1){
          const [oldU,oldV]=empreintes.get(index);
          assert(Math.hypot(U-oldU,V-oldV)<1e-5);
          fixes++;
        }
        empreintes.set(index,[U,V]);
      });
      assert(appuis>=2);
      if(a.speed>1&&appuis===2)vole++;
      if(a.state==='dog'&&a.time-a.waitingSince>.4){assert.equal(appuis,4);arret++}
    }
    assert(fixes>30&&vole>15&&arret>20);
  }
});
