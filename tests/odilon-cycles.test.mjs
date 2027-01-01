import test from 'node:test';
import assert from 'node:assert/strict';
import {deuxRoues,jambesConducteur} from '../docs/odilon-cycles.js';
import {traveller,poseIndex} from '../docs/odilon-passants.js';
import {traffic} from '../docs/odilon-trafic.js';
import {Volume,rouler} from '../docs/odilon-volumes.js';
import {materials} from '../docs/odilon-vehicules.js';

function modele(type,phase=0,equipe=false){
  const g=new Volume(true);
  deuxRoues(g,type,phase,equipe);
  return g.finish();
}

// Un point de la semelle doit se projeter à l'intérieur d'un triangle du
// plateau à la bonne hauteur. Une simple boîte englobante ne suffit pas.
function appui({vertices:v,faces:f},x,y,z){
  const cote=(a,b)=>(v[b]-v[a])*(y-v[a+1])-(v[b+1]-v[a+1])*(x-v[a]);
  for(let i=0;i<f.length;i+=4){
    const a=3*f[i],b=3*f[i+1],c=3*f[i+2];
    if(Math.max(Math.abs(v[a+2]-z),Math.abs(v[b+2]-z),Math.abs(v[c+2]-z))>1e-6)continue;
    const u=cote(a,b),w=cote(b,c),t=cote(c,a);
    if(Math.min(u,w,t)>-1e-8||Math.max(u,w,t)<1e-8)return true;
  }
  return false;
}

test('Cycles · les roues posent au sol et chaque triangle a une normale',()=>{
  for(const [type,axe,rayon] of [['bike',.539,.336],['scooter',.662,.235],['kick',.478,.122]]){
    const {vertices:v,faces:f,normals:n,vertexNormals}=modele(type);
    assert(v.every(Number.isFinite)&&vertexNormals.every(Number.isFinite));
    for(let i=0;i<n.length;i+=3)assert(Math.hypot(n[i],n[i+1],n[i+2])>.99);
    for(const s of [-1,1]){
      let contact=false,points=0;
      for(let j=0;j<v.length;j+=3){
        const y=v[j+1]-s*axe,z=v[j+2];
        assert(z>=-1e-6);
        if(Math.abs(y)+Math.abs(z)<1e-6)contact=true;
        if(Math.abs(Math.hypot(y,z-rayon)-rayon)<1e-6)points++;
      }
      assert(contact&&points>=16);
    }
    const mat=f.filter((_,i)=>i%4===3);
    assert(mat.includes(materials.tail)&&mat.includes(materials.headlamp));
  }
});

test('Vélo · la pédale sous chaque pied tourne en opposition sur les 24 poses',()=>{
  const ref=modele('bike');
  for(let i=0;i<24;i++){
    const phase=i*Math.PI/12,m=modele('bike',phase);
    assert.deepEqual(m.faces,ref.faces);
    for(const s of [-1,1]){
      const t=phase+(s<0?Math.PI:0);
      assert(appui(m,s*.107,.06+.156*Math.cos(t),.252+.156*Math.sin(t)));
    }
  }
  assert.deepEqual(modele('bike',2*Math.PI).vertices,ref.vertices);
});

test('Scooter et trottinette · appuis sur le plancher et sur la selle',()=>{
  const scooter=modele('scooter'),kick=modele('kick');
  assert(appui(scooter,0,-.201,.761));
  for(const s of [-1,1])for(const avance of [-.082,.18]){
    for(const bord of [-.05,.05])assert(appui(scooter,s*.23+bord,.117+avance,.17));
    assert(appui(kick,s*.044,-.045+s*.175+avance,.136));
  }
});

test('Deux-roues · la semelle rejoint le bitume sans sauter au dernier instant',()=>{
  for(const type of ['scooter','kick','bike']){
    const a={id:681,type,distance:340,pedal:.75};
    let last;
    for(let i=30;i>=0;i--){
      const {faces,vertices:v}=traveller({...a,speed:i*.05});
      // Isoler le caoutchouc des bottines après la première jambe, sans
      // retenir les pneumatiques ni la garniture des pédales.
      const debut=faces.findIndex((m,j)=>j%4===3&&m===materials.boots);
      let floor=Infinity;
      for(let j=debut;j<faces.length;j+=4)if(faces[j]===materials.rubber){
        const k=3*faces[j-3];
        if(v[k]>0)floor=Math.min(floor,v[k+2]);
      }
      if(i===30)assert(floor>.1);
      if(i===0)assert.equal(floor,0,type);
      if(last!=null)assert(Math.abs(floor-last)<.05,type);
      last=floor;
    }
  }
});

test('Deux-roues · les genoux fléchissent sans allonger les jambes ni traverser les appuis',()=>{
  const longueur=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
  for(const type of ['bike','scooter','kick'])for(let i=0;i<(type==='bike'?24:1);i++){
    const phase=i*Math.PI/12,m=modele(type,phase);
    const pied=t=>jambesConducteur(type,phase,t).legs;
    const [fixe,droite]=pied(0),[x,y,z]=droite.foot.heel;
    assert(appui(m,x,y+.142,z));
    for(let j=0;j<=32;j++){
      const legs=pied(j/32);
      for(const {root,knee,foot} of legs){
        assert(Math.abs(longueur(root,knee)-.448)<1e-8);
        assert(Math.abs(longueur(foot.ankle,knee)-.448)<1e-8);
      }
      assert.deepEqual(legs[0].foot,fixe.foot);
      const [u,,h]=legs[1].foot.heel;
      if(h<z)assert(u-.059>({bike:.1555,scooter:.312,kick:.1095})[type]);
    }
  }
});

test('Vélo · la file sans carnet conserve la phase atteinte au feu rouge',()=>{
  const sim=traffic(),light={h:12,sunrise:Date.UTC(2026,5,21),rain:0,snow:0};
  const rider=t=>sim(t,light).actors.find(a=>a.id===681);
  const slow=rider(39.5),stopped=rider(40.5);
  assert(slow.speed>.1&&stopped.speed===0);
  assert.equal(poseIndex(slow),poseIndex(stopped));
});

test('Deux-roues · la rotation entraîne les rayons, sans déplacer cadre, pneus ou bagages',()=>{
  for(const type of ['bike','scooter']){
    const simple=modele(type),m=modele(type,0,true),pose=modele(type,.721,true);
    assert.deepEqual(pose.faces,m.faces);
    assert(m.faces.length>simple.faces.length);
    assert.equal(m.rotations.length,2);
    const v=m.vertices,roue=rouler(m,.267,new Float32Array(v.length));
    const mobile=new Set();
    for(const {start,end,y,r} of m.rotations){
      assert(start%3===0&&end%3===0&&end>start&&end<=v.length);
      for(let i=start;i<end;i+=3){
        mobile.add(i);
        const rayon=p=>Math.hypot(p[i+1]-y,p[i+2]-r);
        assert(rayon(v)>0&&rayon(v)<r);
        assert(Math.abs(rayon(v)-rayon(roue))<1e-6);
        assert(Math.hypot(v[i+1]-roue[i+1],v[i+2]-roue[i+2])>.002);
        assert.equal(v[i],roue[i]);
      }
    }
    for(let i=0;i<v.length;i+=3)if(!mobile.has(i))
      assert(v[i]===roue[i]&&v[i+1]===roue[i+1]&&v[i+2]===roue[i+2]);
  }
});
