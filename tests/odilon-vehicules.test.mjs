import test from 'node:test';
import assert from 'node:assert/strict';
import {automobile,bodywork,foyer,materials} from '../docs/odilon-vehicules.js';
import {traveller} from '../docs/odilon-passants.js';
import {rouler} from '../docs/odilon-volumes.js';
import {pigments,shadeFor} from '../docs/odilon-phares.js';
import {illumination,timeOutside} from '../docs/odilon-paris.js';
import {exposure} from '../docs/odilon-eclairement.js';

const voitures=['car','compact','estate','saloon','taxi','van'];
const proche=(a,b)=>assert(Math.abs(a-b)<1e-6,`${a} ≠ ${b}`);

test('Carrosseries · triangles, teintes et contacts au sol des quatre pneus',()=>{
  for(const type of voitures)for(const live of [false,true]){
    const teintes=pigments({type,id:19});
    const {rear,front,w}=bodywork(type);
    const {faces:f,vertices:v,normals:n,vertexNormals}=automobile(type,live);
    assert(v.every(Number.isFinite)&&vertexNormals.every(Number.isFinite));
    const contacts=new Set();
    for(let i=0,j=0;i<f.length;i+=4,j+=3){
      proche(Math.hypot(n[j],n[j+1],n[j+2]),1);
      assert(teintes[f[i+3]].every(Number.isFinite));
      for(let k=i;k<i+3;k++){
        const p=3*f[k],x=v[p],y=v[p+1],z=v[p+2];
        assert(z>=-1e-6);
        if(z>1e-6)continue;
        assert.equal(f[i+3],materials.tyre);
        proche(y,y<0?rear:front);
        assert(Math.abs(x)<w&&Math.abs(x)>w-.22);
        contacts.add(Math.sign(x)+'/'+Math.sign(y));
      }
    }
    assert.equal(contacts.size,4);
  }
});

test('Jantes · un quart de tour mesuré sur la route laisse les passages de roue fixes',()=>{
  for(const type of voitures){
    const mesh=automobile(type,true),v=mesh.vertices;
    const out=rouler(mesh,bodywork(type).radius*Math.PI/2,new Float32Array(v.length));
    assert.equal(mesh.rotations.length,4);
    const mobile=new Set();
    for(const {start,end,y,r} of mesh.rotations){
      for(let i=start;i<end;i+=3){
        mobile.add(i);
        proche(out[i],v[i]);
        proche(out[i+1],y+v[i+2]-r);
        proche(out[i+2],r-v[i+1]+y);
      }
    }
    for(let i=0;i<v.length;i+=3)if(!mobile.has(i))
      assert(out[i]===v[i]&&out[i+1]===v[i+1]&&out[i+2]===v[i+2]);
    assert.equal(rouler(mesh,0,out),v);
  }
});

// Profondeurs des triangles traversés dans l'axe de la rue ou de profil.
function* profondeurs({faces:f,vertices:v},mat,x,z,profil=false){
  const abscisse=profil?1:0,profondeur=1-abscisse;
  for(let i=0;i<f.length;i+=4){
    if(f[i+3]!==mat)continue;
    const a=3*f[i],b=3*f[i+1],c=3*f[i+2];
    const origine=v[a+abscisse],u=v[b+abscisse]-origine,p=v[c+abscisse]-origine;
    const w=v[b+2]-v[a+2],q=v[c+2]-v[a+2];
    const det=u*q-p*w;
    if(Math.abs(det)<1e-9)continue;
    const h=((x-origine)*q-(z-v[a+2])*p)/det,k=(u*(z-v[a+2])-w*(x-origine))/det;
    if(h<0||k<0||h+k>1)continue;
    yield (1-h-k)*v[a+profondeur]+h*v[b+profondeur]+k*v[c+profondeur];
  }
}

function contient(mesh,mat,[x,y,z]){
  return [...profondeurs(mesh,mat,x,z)].some(d=>Math.abs(y-d)<.005);
}

test('Fourgons · les enseignes couvrent les deux battants sans déborder sur les joints',()=>{
  for(const motif of ['frame','crate']){
    const mesh=automobile('van',true,motif);
    const dos=(mat,x,z)=>Math.min(...profondeurs(mesh,mat,x,z));
    const visible=(x,z)=>{
      const relief=dos(materials.paint,x,z)-dos(materials.plate,x,z);
      assert(relief>0&&relief<.005,`${motif} à ${x}, ${z} : ${relief}`);
    };
    for(const s of [-1,1]){
      for(const z of motif==='frame'?[1.24,1.76]:[1.3,1.61]){
        for(const x of [.06,.32,.67])visible(s*x,z);
        for(const x of [0,.75])assert.equal(dos(materials.plate,s*x,z),Infinity);
      }
      if(motif==='frame')visible(s*.635,1.5);
      for(const [x,z] of [[.11,1.03],[.3,1.45]])
        assert.equal(dos(materials.plate,s*x,z),Infinity);
    }
  }
});

test('Fourgons · les enseignes des flancs laissent libres la glissière et la cabine',()=>{
  for(const motif of ['frame','crate']){
    const mesh=automobile('van',true,motif);
    const cote=(mat,y,z)=>[...profondeurs(mesh,mat,y,z,true)];
    for(const z of motif==='frame'?[1.27,1.87]:[1.3,1.61]){
      for(const y of [-1.5,-.2]){
        const trait=cote(materials.plate,y,z),fond=cote(materials.paint,y,z);
        assert(Math.min(...trait)<Math.min(...fond)&&Math.max(...trait)>Math.max(...fond));
      }
      assert.equal(cote(materials.plate,.82,z).length,0);
    }
    assert.equal(cote(materials.plate,-1.5,1.19).length,0);
  }
});

test('Optiques · le troisième feu stop reste visible et appuyé sur le profil arrière',()=>{
  const fond=[materials.smoke,materials.seal,materials.paint];
  for(const type of voitures)for(const live of [false,true]){
    const mesh=automobile(type,live),{roof}=bodywork(type);
    for(const x of [-.18,0,.18])for(const z of [roof-.128,roof-.113,roof-.098]){
      const feu=[...profondeurs(mesh,materials.brake,x,z)];
      const surface=Math.min(...fond.flatMap(m=>[...profondeurs(mesh,m,x,z)]));
      assert(Math.min(...feu)<surface&&surface<Math.max(...feu),`${type} à ${x}, ${z}`);
    }
  }
});

test('Optiques · les reflets des phares, feux et clignotants partent de leur lentille',()=>{
  for(const type of voitures)for(const avant of [true,false]){
    const mesh=automobile(type,true),forme=bodywork(type);
    assert(contient(mesh,avant?materials.headlamp:materials.tail,foyer(forme,avant)),type);
    const [x,y,z]=foyer(forme,avant,true);
    assert(contient(mesh,materials.indicator,[x,y,z]),type);
    assert(contient(mesh,materials.indicatorLeft,[-x,y,z]),type);
  }
});

test('Vitrages · les reflets changent avec le point de vue et la position dans la rue',()=>{
  const l=illumination(timeOutside(Date.UTC(2026,4,22,10)),0),p=exposure(l);
  const map=new Uint8Array(0);
  function reflet(u,angle){
    const a={type:'car',id:7,u,v:322,z:35,angle,speed:5};
    const {shade}=shadeFor(a,map,p,l,0);
    return [-.32,0,.32].map(x=>shade(materials.glass,0,.8,.6,x,1,1.19));
  }
  const ref=reflet(9,Math.PI);
  assert.notDeepEqual(ref,reflet(16,Math.PI));
  assert.notDeepEqual(ref,reflet(9,Math.PI+.51));
  assert.deepEqual(ref,reflet(9,Math.PI));
});

test('Cycliste · les normales suivent le casque sans modifier la pose partagée',()=>{
  const m=traveller({id:61,type:'bike',speed:4},5);
  const {start,end,first,last}=m.casque;
  const lumiere={normals:m.normals.slice(),vertexNormals:m.vertexNormals.slice()};
  const pose=rouler(m,.2,new Float32Array(m.vertices.length),Math.PI/2,lumiere);
  for(const [cle,a,b] of [['normals',first,last],['vertexNormals',start,end]]){
    for(let i=a;i<b;i+=3){
      proche(lumiere[cle][i],m[cle][i+1]);
      proche(lumiere[cle][i+1],-m[cle][i]);
      proche(lumiere[cle][i+2],m[cle][i+2]);
    }
  }
  assert.notEqual(pose,m.vertices);
  assert.deepEqual(pose.subarray(end),m.vertices.subarray(end));
});
