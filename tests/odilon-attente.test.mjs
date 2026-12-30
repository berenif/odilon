import test from 'node:test';
import assert from 'node:assert/strict';
import {pieton,avancerPietons} from '../docs/odilon-trottoir.js';
import {section} from '../docs/odilon-voie.js';
import {lieux} from '../docs/odilon-adresses.js';
import {repos,viser} from '../docs/odilon-attente.js';
import {traveller} from '../docs/odilon-passants.js';
import {materials} from '../docs/odilon-vehicules.js';

const dt=.125;
function halte(id,state='wait',options={}){
  const x=options.x??342.4,offset=options.offset??1.99;
  const p=pieton({x,id,kind:state==='wait'?'meet':'shop',...options});
  return Object.assign(p,{state,v:0,waitingSince:0,end:24,offset,y:-section(x).half-offset,
    lastU:section(x).east+offset,faceX:state==='wait'?p.dir:0,faceY:state==='wait'?0:p.side});
}
function observer(p,duree=8,autres=[],pluie=0){
  const poses=[];
  for(let t=0;t<duree;t+=dt){
    avancerPietons([p,...autres],t,dt,pluie);
    const {x,y,v,step,heading}=p;
    poses.push({...p,type:'walk',angle:heading,time:t+dt,u:section(x).centre-y,v:x,speed:v,distance:step,z:section(x).z+.14});
  }
  return poses;
}
function exemple(id,geste){
  const p=halte(id,geste==='backstep'?'shop':'wait');
  const pose=observer(p).find(a=>a.gesture===geste&&a.idlePhase>.45&&a.idlePhase<.62);
  assert(pose,geste);
  return pose;
}
function matiere(mesh,nom){
  const {vertices,faces}=mesh,indices=new Set();
  for(let i=0;i<faces.length;i+=4)if(faces[i+3]===materials[nom])
    for(let n=0;n<3;n++)indices.add(3*faces[i+n]);
  return [...indices].map(i=>[vertices[i],vertices[i+1],vertices[i+2]]);
}

test('Haltes · l’appui passe d’une jambe à l’autre sans déplacer les semelles',()=>{
  const poses=observer(halte(17),19).slice(12);
  const premier=poses[0];
  const valeurs=poses.map(p=>p.balance);
  assert(Math.max(...valeurs)>.45&&Math.min(...valeurs)<-.45);
  for(const [i,p] of poses.entries()){
    if(i)assert(Math.abs(valeurs[i]-valeurs[i-1])<=1.95*dt+.0001);
    assert.deepEqual(p.leftFoot,premier.leftFoot);
    assert.deepEqual(p.rightFoot,premier.rightFoot);
  }
  assert.deepEqual(poses,observer(halte(17),19).slice(12));
  assert.notDeepEqual(valeurs,observer(halte(19),19).slice(12).map(p=>p.balance));
});

test('Haltes · la main vise la joue, le poignet opposé, la poche ou la sacoche',()=>{
  const b={rock:0,lean:.06,w:.2,shoulder:1.43,hip:.95},main=[.26,.04,.89];
  for(const [id,geste] of [[5,'cheek'],[2,'sleeve'],[4,'pocket'],[17,'bag']]){
    const a=exemple(id,geste),s=a.idleHand;
    const touche=viser(a,s,b,main),autre=viser(a,-s,b,main);
    assert(touche.every(Number.isFinite));
    if(geste==='sleeve'){
      assert(Math.hypot(...touche.map((v,i)=>v-autre[i]))<.09);
      assert(touche[2]>b.hip+.2);
    }else{
      assert.equal(autre,undefined);
      if(geste==='cheek')assert(touche[2]>b.shoulder+.08);
      if(geste==='pocket')assert(Math.abs(touche[2]-b.hip)<.06);
      if(geste==='bag'){
        assert.equal(s,-1);
        assert(repos(a).bagZ>.07&&repos(a).bagY>.09);
      }
    }
  }
});

test('Haltes · une épaule rejoint le mur accessible, jamais un battant ni le vide',()=>{
  const proche=exemple(7,'wall'),r=repos(proche);
  const echelle=proche.height/1.76;
  const bord=proche.u+(.87*proche.width*.5+(.079+r.roll)*echelle);
  assert(Math.abs(bord-lieux.porche.u)<.001);
  for(const dir of [-1,1]){
    const poses=observer(halte(7,'wait',{dir}),7);
    for(const a of poses.filter(p=>p.gesture==='wall')){
      const limite=Math.max(...matiere(traveller(a),'coat').map(v=>a.u+dir*v[0]*echelle));
      assert(limite<lieux.porche.u+.002);
      if(a.expression===1)assert(limite>lieux.porche.u-.003);
    }
  }
  for(const options of [{offset:1.48},{x:lieux.porche.v},{x:lieux.pain.v},{x:400}]){
    const poses=observer(halte(7,'wait',options),20);
    assert(!poses.some(a=>a.gesture==='wall'));
  }
  assert(repos(exemple(1,'upstairs')).bend<-.06);
});

test('Haltes · avant de reculer le client vérifie le passage, puis avance le pied arrière',()=>{
  const libre=observer(halte(3,'shop'),5);
  const recul=libre.filter(p=>p.backward);
  assert(recul.length>=4);
  assert(libre.some(p=>p.twist>.35&&p.time<recul[0].time));
  const fin=libre.at(-1),d=libre[0].offset-fin.offset;
  assert(d>.22&&d<.31&&Math.abs(fin.distance-d)<.00001);
  assert.equal(fin.speed,0);
  for(const p of recul){
    assert(p.speed<.69&&p.faceY===-1&&p.state==='shop'&&p.x===fin.x);
  }
  const autre=halte(8,'wait',{offset:1.33});
  const occupe=observer(halte(3,'shop'),5,[autre]);
  assert(!occupe.some(p=>p.backward));
  assert.equal(occupe.at(-1).offset,occupe[0].offset);
});

test('Haltes · les bras restent disponibles pour le salut, le colis, la pluie et le service',()=>{
  const gros=['frame','parcels','crate','luggage'];
  for(const cargo of gros){
    assert(!observer(halte(5,'shop',{cargo})).some(a=>a.idlePhase>0));
  }
  assert(!observer(halte(3,'shop',{courier:true})).some(a=>a.backward));
  for(let i=1;i<40;i++){
    const poses=observer(halte(i,'wait',{cargo:'bread'}),15,[],.86);
    assert(!poses.some(a=>['bag','cheek','sleeve','pocket','wall'].includes(a.gesture)));
  }
  const p=halte(5),q=halte(8,'wait',{x:344,dir:-1});
  observer(p,4);
  assert.equal(p.gesture,'cheek');
  p.group=q.group=701;
  avancerPietons([p,q],4,dt);
  avancerPietons([p,q],4+dt,dt);
  assert.equal(p.state,'chat');assert(['talk','listen'].includes(p.gesture));
});

test('Haltes · au rendu, les accessoires suivent les mains et les pieds gardent le contact',()=>{
  for(const [id,geste] of [[5,'cheek'],[2,'sleeve'],[4,'pocket'],[17,'bag'],[1,'upstairs'],[7,'wall']]){
    const a=exemple(id,geste);
    const scene=traveller(a);
    const neutre=traveller({...a,gesture:null,expression:0,look:0,twist:0});
    assert(scene.vertices.every(Number.isFinite)&&scene.normals.every(Number.isFinite));
    assert.deepEqual(matiere(scene,'rubber'),matiere(neutre,'rubber'));
    assert.notDeepEqual(matiere(scene,'face'),matiere(neutre,'face'));
    if(geste==='bag'){
      const haut=mesh=>Math.max(...matiere(mesh,'cloth').map(v=>v[2]));
      assert(haut(scene)>haut(neutre)+.05);
    }
    if(geste==='upstairs'){
      const z=mesh=>Math.max(...matiere(mesh,'hair').map(v=>v[2]));
      assert(z(scene)>z(neutre)+.045);
    }
  }
});
