import test from 'node:test';
import assert from 'node:assert/strict';
import {pieton,avancerPietons} from '../docs/odilon-trottoir.js';

const dt=1/8;
function suivre(gens,debut,fin,pluie=0){
  const gestes=new Set();
  for(let t=debut;t<fin;t+=dt){
    const avant=gens.map(({x,y})=>({x,y}));
    avancerPietons(gens,t,dt,pluie);
    for(let i=0;i<gens.length;i++){
      const p=gens[i];
      assert(p.expression>=0&&p.expression<=1&&p.hunch>=0&&p.hunch<=1&&Math.abs(p.look)<=1);
      if(p.expression>.2)gestes.add(p.gesture);
      // Distance minimale le long des deux segments entre les poses rendues.
      for(let j=0;j<i;j++){
        const q=gens[j],x=avant[i].x-avant[j].x,y=avant[i].y-avant[j].y;
        const dx=p.x-q.x-x,dy=p.y-q.y-y;
        const u=Math.max(0,Math.min(1,-(x*dx+y*dy)/(dx*dx+dy*dy||1)));
        assert(Math.hypot(x+dx*u,y+dy*u)>p.radius+q.radius);
        for(const [a,b] of [[p,q],[q,p]])if(a.kind==='dog'){
          assert(Math.hypot(a.dogX-b.x,a.dogY-b.y)>b.radius+.15);
        }
      }
    }
  }
  return gestes;
}

function sortie(lien,dir=1){
  const r={kind:'meet',group:812,together:true,togetherDir:dir,goalX:342.4,until:35};
  return [
    pieton({...r,id:1,resident:'jo',ties:{al:lien},x:337,dir:1,exitX:398,togetherExit:dir>0?413:297}),
    pieton({...r,id:2,resident:'al',ties:{jo:lien},index:1,x:354,dir:-1,exitX:320,togetherExit:dir>0?410:300})];
}

test('Voisins · les liens graduent le salut sur le même trajet',()=>{
  const inconnus=sortie(0),voisins=sortie(1),proches=sortie(2);
  const rien=suivre(inconnus,0,5),signe=suivre(voisins,0,5),main=suivre(proches,0,5);
  assert.equal(rien.size,0);
  assert(signe.has('nod')&&!signe.has('wave')&&main.has('wave'));
  assert.equal(proches[0].recognized,'al');
  assert(proches[1].x<inconnus[1].x);
  assert(!suivre(proches,5,20).has('talk'));
});

test('Voisins · la conversation a lieu seulement si les deux arrivent, chacun reprend sa route',()=>{
  const [a,b]=sortie(3);
  const gestes=suivre([a,b],0,9);
  assert(gestes.has('watch')&&gestes.has('wave'));
  assert(a.state==='chat'&&b.state==='chat'&&a.faceX*b.faceX<0);
  assert(a.metWith==='al'&&b.metWith==='jo'&&a.metAt===b.metAt);
  const pas=a.step;
  assert.equal(a.gesture,'talk');assert.equal(b.gesture,'listen');
  suivre([a,b],9,12);
  assert.equal(a.gesture,'listen');assert.equal(b.gesture,'talk');
  assert.equal(a.step,pas);
  assert(suivre([a,b],12,33).has('farewell'));
  assert(a.dir===1&&b.dir===-1&&a.exitX===398&&b.exitX===320);
});

test('Voisins · les amis se mettent en marche ensemble dans les deux sens',()=>{
  for(const dir of [1,-1]){
    const gens=sortie(4,dir);
    suivre(gens,0,34);
    assert(gens.every(a=>a.leftTogether&&a.dir===dir&&a.exitX===a.togetherExit));
    const [a,b]=gens;
    assert(Math.abs(a.x-b.x)<1.6&&Math.abs(a.v-b.v)<.45);
  }
});

test('Voisins · quand le rendez-vous échoue, personne ne prend le trajet du compagnon',()=>{
  const [a,b]=sortie(4,-1);
  const gestes=suivre([a],0,37);
  assert(gestes.has('look')&&gestes.has('watch')&&!gestes.has('talk'));
  assert(a.missed&&a.metAt==null&&a.dir===1&&a.exitX===398);
  suivre([a,b],37,51);
  assert(!a.leftTogether&&!b.leftTogether&&!b.metWith);
});

test('Voisins · le chien repère une connaissance avant les deux promeneurs',()=>{
  const chien=pieton({id:14,resident:'jo',ties:{al:2},kind:'dog',x:317});
  const ami=pieton({id:10,resident:'al',ties:{jo:2},x:326,dir:-1});
  const gens=[chien,ami];
  suivre(gens,0,.5);
  assert.equal(chien.gesture,'pull');
  assert.equal(ami.recognized,undefined);
  assert(chien.dogX-chien.x>.95);
  assert(suivre(gens,.5,6).has('wave'));
  assert(chien.x>ami.x&&chien.noticed<ami.noticed);
});

test('Voisins · sursaut puis marche sous une averse, appui continu et retour au calme',()=>{
  const profile={height:1.75,width:.46,stride:1.34,arm:.164,lean:.06,speed:1.26};
  const a=pieton({id:11,x:304,profile,kind:'run'});
  const b=pieton({id:11,x:304,profile});
  for(const k of Object.keys(profile))assert.equal(b[k],profile[k]);
  assert(a.stride>b.stride&&a.speed>b.speed);
  suivre([a],0,2);
  assert(suivre([a],2,4,1).has('flinch'));
  assert(a.hunch>.7);
  for(let t=4;t<9;t+=dt){
    const cycle=a.step/a.stride+(a.gaitOffset??0);
    suivre([a],t,t+dt,1);
    const ecart=a.step/a.stride+(a.gaitOffset??0)-cycle;
    assert(Math.abs(ecart-Math.round(ecart))<.26);
  }
  assert(a.abandoned&&a.kind==='walk'&&a.speed===profile.speed);
  suivre([a],9,14);
  assert(a.hunch<.01&&a.kind==='walk');
});

test('Voisins · une charge encombrante ralentit la marche et garde les mains prises',()=>{
  const [a,b]=sortie(2);
  const colis=pieton({...a,cargo:'crate'});
  assert(colis.radius>a.radius);
  suivre([a,b],0,5);
  const signes=suivre([colis,sortie(2)[1]],0,5);
  assert(signes.has('nod')&&colis.hunch>.1&&colis.x<a.x);
});

test('Voisins · se tourner vers la porte, laisser passer puis franchir le seuil',()=>{
  const trajet={id:1,x:332.2,dir:-1,speed:1.55,exitX:328.2};
  const a=pieton({...trajet,toDoor:true}),b=pieton({id:2,x:324.8,dir:1,speed:1.29});
  const c=pieton({id:3,x:333.4,dir:-1,speed:1.37});
  const gens=[a,b,c];
  suivre(gens,0,2.375);
  assert(a.faceX<0&&a.faceY<0);
  suivre(gens,2.375,3);
  assert(a.entering&&!a.done&&a.faceX===0&&a.faceY===-1&&b.x>a.x);
  const avant=a.step;
  suivre(gens,3,6);
  assert(a.done&&a.offset>=1.97&&a.step-avant>1.2&&c.x<a.x);
  const autre=pieton(trajet);
  suivre([autre],0,3);
  assert(autre.done&&!autre.entering&&autre.offset<1);
});

test('Voisins · deux clients abordent la porte par les deux côtés de la vitrine occupée',()=>{
  const porte={exitX:328.2,toDoor:true};
  const a=pieton({...porte,id:1,x:332.2,dir:-1,speed:1.55});
  const b=pieton({...porte,id:2,x:324.8,dir:1,speed:1.29});
  const c=pieton({id:3,x:328.2,dir:1,kind:'shop',goalX:328.2});
  suivre([a,b,c],0,4);
  assert(a.done&&b.done&&a.offset>=1.97&&b.offset>=1.97);
  assert(a.x>c.x&&b.x<c.x&&c.state==='shop');
  suivre([c],4,13);
  assert(c.x>330);
});
