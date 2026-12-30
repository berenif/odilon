import test from 'node:test';
import assert from 'node:assert/strict';
import {quartier} from '../docs/odilon-quartier.js';
import {foulee,jambes,allure} from '../docs/odilon-appuis.js';
import {pieton,avancerPietons} from '../docs/odilon-trottoir.js';
import {sources} from '../docs/odilon-echo.js';
const t0=Date.UTC(2026,4,22,10,8)/1000;
function suivre(options={}){
  const a={id:1234,person:51,at:t0,x:311,kind:'walk',dir:1,side:-1,...options};
  const q=quartier(71129,(_,m)=>m===t0/60?[a]:[]);
  return s=>q(t0+s,{rain:0}).actors.find(b=>b.id===1234);
}

const ecart=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const proche=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} au lieu de ${b}`);
function rue(a,[x,y,z]){
  const c=Math.cos(a.angle),s=Math.sin(a.angle),k=a.height/1.76;
  return [a.u+k*(x*c+y*s),a.v+k*(y*c-x*s),a.z+k*z];
}

test('la personne garde sa démarche, les pas alternés sont inégaux et le tempo varie à vitesse égale',()=>{
  const lire=suivre(),premier=lire(.125),rythme=[],appuis=new Set();
  assert.deepEqual(premier.style,allure(51));
  assert.notDeepEqual(premier.style,allure(52));
  let minimum=0,maximum=0,torsion=0,correction=0;
  for(let i=1;i<=112;i++){
    const a=lire(i/8),pas=foulee(a);
    assert.ok(Math.abs(a.speed-premier.speed)<.001);
    if(!a.rise)rythme.push(a.cadence);
    correction=Math.max(correction,a.rise);
    minimum=Math.min(minimum,pas.shift);maximum=Math.max(maximum,pas.shift);
    if(pas.pelvis*pas.shoulders<0)torsion++;
    appuis.add(a.leftFoot.phase);
    proche(a.leftFoot.phase-Math.floor(a.leftFoot.phase),.5+a.style.asym);
    proche(a.rightFoot.phase%1,0);
  }
  assert.ok(Math.abs(premier.style.asym)>.005&&appuis.size>=15);
  assert.ok(Math.max(...rythme)-Math.min(...rythme)>.06&&correction>.95);
  assert.ok(minimum<-.025&&maximum>.025&&torsion>80);
});

test('le talon puis la pointe restent au même endroit dans la rue, même en pivotant devant une vitrine',()=>{
  for(const options of [{},{kind:'shop',x:327.8},{fromDoor:true,x:328.2,person:54}]){
    const lire=suivre(options),avant=new Map();
    let talons=0,pointes=0,pivots=0,precedent;
    for(let i=8;i<8*64;i++){
      const a=lire(i/64),pas=foulee(a);
      assert.ok(pas.droite.contact||pas.gauche.contact);
      if(precedent){
        assert.ok(Math.abs(a.angle-precedent.angle)<.076);
        if(Math.abs(a.angle-precedent.angle)>.02)pivots++;
      }
      const {legs}=jambes(pas,.21,pas.hip,pas.shift,0);
      for(const {foot,root,knee,signe} of legs){
        proche(ecart(root,knee),.447);proche(ecart(knee,foot.ankle),.438);
        const point=foot.pitch>=0?'heel':'toe';
        const sol=rue(a,foot[point]),talon=rue(a,foot.heel);
        const dernier=avant.get(signe);
        if(dernier){
          assert.ok(ecart(talon,dernier.talon)<.18);
          if(foot.contact&&dernier.pose&&dernier.point===point){
            proche(ecart(sol,dernier.sol),0);
            if(point==='heel')talons++;
            else pointes++;
          }
        }
        avant.set(signe,{sol,talon,point,pose:foot.contact});
      }
      precedent=a;
    }
    assert.ok(talons>160&&pointes>10);
    if(options.x)assert.ok(pivots>=15);
  }
});

test('au seuil la vitesse monte progressivement, puis les pieds accompagnent le virage',()=>{
  const lire=suivre({x:328.2,fromDoor:true,person:54});
  const debut=Array.from({length:6},(_,i)=>lire((i+1)/8));
  assert.ok(debut[0].speed>0&&debut[0].speed<.3);
  assert.ok(debut.slice(1).every((a,i)=>a.speed>debut[i].speed));
  assert.ok(debut.at(-1).speed>1&&debut.every(a=>a.rejoin));
  const dehors=lire(1.5);
  assert.ok(!dehors.rejoin&&dehors.v>328.2&&Math.abs(dehors.angle)<.1);
});

test('la caisse raccourcit le pas, abaisse le bassin et limite le mouvement des épaules puis le corps se redresse',()=>{
  const options={id:1234,person:51,x:311,start:t0};
  const libre=pieton(options),charge=pieton({...options,cargo:'crate'});
  for(const p of [libre,charge])avancerPietons([p],t0,1/8);
  assert.ok(charge.lengthStep<.94*libre.lengthStep&&charge.v<libre.v);
  // Isoler la posture à phase et élan égaux.
  const pose=p=>foulee({...p,drive:1,gait:1,angle:p.heading,u:p.lastU,v:p.lastV});
  const a=pose(libre),b=pose(charge);
  assert.ok(b.hip<a.hip-.025&&Math.abs(b.shoulders)<.4*Math.abs(a.shoulders));
  charge.cargo=null;
  for(let i=1;i<=5;i++){
    const avant=charge.load;
    avancerPietons([charge],t0+i/8,1/8);
    assert.ok(avant>charge.load&&avant-charge.load<.25);
  }
  proche(charge.load,0);
});

test('une position corrigée avant le départ ne donne aucun élan fictif',()=>{
  const p=pieton({id:42,x:328.2,fromDoor:true,start:t0});
  p.x-=.84;p.state='threshold';p.end=t0+3;
  avancerPietons([p],t0,1/8);
  proche(p.drive,0);proche(p.step,0);
  assert.ok(Math.abs(p.leftFoot.v-p.x)<.17&&Math.abs(p.rightFoot.v-p.x)<.17);
});

test('en course les bruits suivent les contacts inégaux et les deux pieds finissent au sol',()=>{
  const lire=suivre({kind:'run'});
  let avant,impacts=0,vol=0;
  for(let i=8;i<256;i++){
    const a=lire(i/64),pas=foulee(a);
    if(!pas.gauche.contact&&!pas.droite.contact)vol++;
    const bruit=sources({actors:[{...a,resident:true}]},{}).find(s=>s.kind==='pas');
    const phase=Math.max(a.leftFoot.phase,a.rightFoot.phase);
    if(avant){
      assert.equal(bruit.key!==avant.cle,phase!==avant.phase);
      if(bruit.key!==avant.cle)impacts++;
    }
    avant={cle:bruit.key,phase};
  }
  assert.ok(vol>10&&impacts>=8);
  const p=pieton({id:985,kind:'run',x:311,start:t0});
  for(let i=0;i<8;i++)avancerPietons([p],t0+i/8,1/8);
  p.state='wait';p.end=t0+10;p.v=0;p.waitingSince=t0+1;
  for(let i=8;i<22;i++)avancerPietons([p],t0+i/8,1/8);
  const pose=foulee({...p,angle:p.heading,u:p.lastU,v:p.lastV});
  for(const pied of [pose.droite,pose.gauche]){
    assert.ok(pied.contact);
    proche(pied.pitch,0);proche(pied.air,0);
  }
});

test('le même instant au ralenti, après un retour et en accès direct donne les mêmes appuis',()=>{
  const options={x:327.8,kind:'shop'};
  const lire=suivre(options);
  for(let i=8;i<587;i++)lire(i/64);
  const t=587/64,attendu=foulee(lire(t));
  assert.deepEqual(foulee(suivre(options)(t)),attendu);
  lire(.33);assert.deepEqual(foulee(lire(t)),attendu);
});
