import test from 'node:test';
import assert from 'node:assert/strict';
import {main} from '../docs/odilon-mains.js';
import {Volume} from '../docs/odilon-volumes.js';

function pose(options={},s=1,direction=[0,0,-1]){
  const g=new Volume(true),longueur=Math.hypot(...direction);
  const elbow=direction.map(v=>-.284*v/longueur);
  main(g,{idleHand:s,...options},s,elbow,[0,0,0],{free:s,...options});
  const mesh=g.finish();
  // Après les quatre sections de la paume chaque doigt se termine
  // par un sommet commun aux cinq triangles du bout de la phalange.
  const bouts=Array.from({length:5},(_,i)=>{
    const n=(4*6+(i+1)*(4*5+1)-1)*3;
    return Array.from(mesh.vertices.slice(n,n+3));
  });
  return {...mesh,bouts};
}

test('Main · les deux côtés se répondent, même nombre de faces à chaque pas',()=>{
  const repos=pose();
  assert(repos.faces.length/4<=220);
  for(let i=0;i<24;i++){
    const t=i*Math.PI/12,y=.52*Math.sin(t),x=.13*Math.cos(t);
    const d=pose({},1,[x,y,-1]),g=pose({},-1,[-x,y,-1]);
    assert.deepEqual(d.faces,repos.faces);
    assert(d.vertices.every((v,j)=>Math.abs(v-(j%3===0?-1:1)*g.vertices[j])<1e-6));
    assert(d.vertexNormals.every(Number.isFinite)&&d.normals.every(Number.isFinite));
  }
});

test('Main · ouverture progressive, index tendu et autres doigts repliés',()=>{
  const repos=pose();
  for(const gesture of ['wave','point','talk','watch','bag']){
    let avant=repos;
    for(let i=0;i<=24;i++){
      const m=pose({gesture,expression:i/24});
      if(!i)assert.deepEqual(m.vertices,repos.vertices);
      assert.deepEqual(m.faces,repos.faces);
      assert(m.vertices.every((v,j)=>Math.abs(v-avant.vertices[j])<.014));
      avant=m;
    }
  }
  const salut=pose({gesture:'wave'},1,[0,0,1]).bouts;
  assert(salut[1][2]>.105&&salut[3][2]>.073);
  assert(Math.abs(salut[0][0]-salut[3][0])>.065);
  const [index,...autres]=pose({gesture:'point'},1,[0,1,0]).bouts;
  assert(index[1]>.09&&autres.every(([,y])=>y<.059));
  const parole=pose({gesture:'talk'},1,[0,1,0]).bouts;
  assert(parole[1][1]>parole[2][1]+.01&&parole[2][1]>parole[3][1]+.02);
});

test('Main · la sacoche, le colis, le téléphone et le manche ont des appuis distincts',()=>{
  const sac=pose({gesture:'bag'},-1,[-.12,.84,-.51]).bouts;
  assert(sac.slice(0,4).every(([x,,z])=>x<.004&&z<-.06));
  assert(sac[4][0]>.02&&Math.abs(sac[4][2]+.028)<.009);
  for(const [cargo,bas] of [['parcels',-.037],['crate',-.0495]]){
    const prise=pose({heavy:true,cargo}).bouts;
    assert(prise.slice(0,4).every(([x,,z])=>x<-.023&&z<bas&&z>bas-.013));
    assert(prise[4][0]>-.009&&prise[4][2]>bas);
  }
  const cadre=pose({heavy:true,cargo:'frame'}).bouts;
  assert(cadre.slice(0,4).every(([x,y])=>x<-.044&&y>.0275));
  assert(cadre[4][1]<-.0275);
  const tel=pose({mobile:true},1,[-.74,.54,.39]).bouts;
  assert(tel.slice(0,4).every(([x,y])=>x<-.04&&y>.012));
  assert(tel[4][0]>.052&&tel[4][1]<0);
  const manche=pose({raised:true},1,[-.37,.76,-.28]).bouts;
  assert(manche.every(([x,y])=>x<0&&Math.hypot(x,y)<.034));
});

test('Main · la main gauche se referme progressivement sur le balai',()=>{
  const approche=expression=>pose({balai:true,gesture:'sweep',expression},-1,[0,.36,-1]);
  let avant=approche(0);
  for(let i=1;i<=24;i++){
    const m=approche(i/24);
    assert.deepEqual(m.faces,avant.faces);
    assert(m.vertices.every((v,j)=>Math.abs(v-avant.vertices[j])<.018));
    avant=m;
  }
  assert.deepEqual(avant.bouts,pose({raised:true},-1).bouts);
});
