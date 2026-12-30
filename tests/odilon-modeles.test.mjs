import test from 'node:test';
import assert from 'node:assert/strict';
import {Volume} from '../docs/odilon-volumes.js';
import {visage} from '../docs/odilon-visage.js';
import {bras} from '../docs/odilon-manches.js';
import {traveller} from '../docs/odilon-passants.js';
import {pigments} from '../docs/odilon-phares.js';
import {materials} from '../docs/odilon-vehicules.js';
import {pieton} from '../docs/odilon-trottoir.js';

function points(m,nom){
  const ids=new Set();
  for(let i=0;i<m.faces.length;i+=4)if(m.faces[i+3]===materials[nom]){
    for(let j=0;j<3;j++)ids.add(m.faces[i+j]*3);
  }
  return [...ids].map(i=>Array.from(m.vertices.subarray(i,i+3)));
}

test('Volumes · les bandes partagent la lumière, les angles du colis restent francs',()=>{
  const g=new Volume(true);
  g.box(materials.bag,0,0,0,.5,.4,.3);
  const depart=g.vertices.length;
  g.rod(materials.coat,[0,0,0],[0,0,1],.1,.1,12);
  const {vertices:v,vertexNormals:n}=g.finish();
  assert.equal(v.length,n.length);
  assert(n.slice(0,depart).every(x=>x===0));
  for(let i=depart;i<v.length;i+=3){
    assert(Math.abs(Math.hypot(n[i],n[i+1],n[i+2])-1)<1e-6);
    assert(Math.abs(v[i]*n[i]+v[i+1]*n[i+1])>.09999);
  }
  assert.equal(new Volume().finish().vertexNormals,undefined);
});

test('Portrait · nez en relief, regard de chaque côté et même visage sous la casquette',()=>{
  function modele(person,signature){
    const g=new Volume(true);
    visage(g,person,signature,{point:(x,y,z)=>[x,y,z]},0,0,-.19);
    return g.finish();
  }
  const formes=new Set();
  for(let i=1;i<=16;i++){
    const m=modele(i,'none'),casquette=modele(i,'cap');
    const yeux=points(m,'iris'),peau=points(m,'face');
    assert(yeux.some(([x])=>x<-.019)&&yeux.some(([x])=>x>.019));
    const nez=Math.max(...peau.map(p=>p[1]));
    assert(nez>Math.max(...yeux.map(p=>p[1]))+.012);
    for(const nom of ['iris','lips','brow','face'])assert.deepEqual(points(m,nom),points(casquette,nom));
    formes.add(JSON.stringify(points(m,'lips')));
  }
  assert.equal(formes.size,16);
});

test('Manches · du haut du bras au poignet, chaque arête est commune à deux faces',()=>{
  for(const [hiver,ete] of [[false,false],[false,true],[true,false]]){
    for(const t of [0,.5,1.4,2.1,2.65]){
      const g=new Volume(true);
      bras(g,[0,0,.308],[0,0,0],[0,.284*Math.sin(t),-.284*Math.cos(t)],hiver,ete);
      const {faces:f,vertexNormals}=g.finish(),aretes=new Map();
      assert(vertexNormals.every(Number.isFinite));
      for(let i=0;i<f.length;i+=4)for(let j=0;j<3;j++){
        const a=f[i+j],b=f[i+(j+1)%3],k=Math.min(a,b)*65536+Math.max(a,b);
        aretes.set(k,(aretes.get(k)??0)+1);
      }
      assert([...aretes.values()].every(n=>n===2));
    }
  }
});

test('Rue · même topologie et pigments disponibles à chaque phase, guidon compris',()=>{
  const marche={...pieton({x:322,id:41}),type:'walk',angle:0,speed:1.28,time:4};
  const acteurs=['satchel','scarf','pack','hat'].map(signature=>({...marche,signature}));
  for(const type of ['bike','kick','scooter'])acteurs.push({type,id:745,speed:3,distance:0});
  for(const a of acteurs){
    const couleurs=pigments(a);
    let ref;
    for(let i=0;i<24;i++){
      const m=traveller({...a,gait:i/24},i);
      assert(m.vertices.every(Number.isFinite)&&m.vertexNormals.every(Number.isFinite));
      assert(m.faces.every((v,i)=>i%4===3?couleurs[v]?.every(Number.isFinite):3*v<m.vertices.length));
      if(ref)assert.deepEqual(m.faces,ref);
      else{
        assert(points(m,'iris').length&&points(m,'trim').length&&points(m,'lips').length);
        ref=m.faces;
      }
    }
  }
});
