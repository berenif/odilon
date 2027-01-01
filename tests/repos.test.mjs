import test from 'node:test';
import assert from 'node:assert/strict';
import {Odilon} from '../docs/odilon-life.js';
import {createCrow} from '../docs/odilon-model.js';
import {createWorld} from '../docs/odilon-world.js';
import {frameOf} from '../docs/odilon-stage.js';
import {respiration,settleFeet} from '../docs/odilon-repos.js';

const stamp=Date.UTC(2026,5,21,6,36);
function still(site,face){
  const w=createWorld(stamp);
  w.seed=553;
  w.bird={site,face,x:0,z:0};
  w.mode='balcon';
  const life=new Odilon(w,frameOf(1600,900),{now:()=>stamp,random:()=>.42,observe:false});
  life.check=life.delay=life.streetAt=life.watch.next=Infinity;
  // Mesurer le regard pendant une fixation, sans autre oiseau dans le ciel.
  Object.assign(life.weather,{night:1,wind:0,along:0,turbulence:0,gust:0});
  return life;
}

test('Souffle · le bréchet précède le flanc et les épaules, sans saut entre deux cycles',()=>{
  const keys=['breath','flank','shoulder'];
  const times=[[],[],[]],peaks=[];
  let previous=respiration(0,553),before=previous;
  for(let i=1;i<=3600;i++){
    const pose=respiration(i/120,553);
    for(const [j,key] of keys.entries()){
      assert(Math.abs(previous[key]-pose[key])<.034);
      if(previous[key]<=0&&pose[key]>0)times[j].push(i);
    }
    if(previous.breath>.1&&before.breath<previous.breath&&previous.breath>=pose.breath)
      peaks.push(previous.breath);
    before=previous;
    previous=pose;
  }
  assert(peaks.length>=9&&Math.max(...peaks)-Math.min(...peaks)>.21);
  const [chest,flank,wing]=times;
  assert(chest.length>=9);
  for(let i=0;i<chest.length;i++){
    assert(flank[i]>chest[i]&&wing[i]>flank[i]&&wing[i]-chest[i]<35);
  }
});

test('Appui · la flexion précède le déplacement et la queue équilibre le corps avec retard',()=>{
  const motion=t=>{
    const a={weight:0,perch:0,sink:0,counter:0};
    settleFeet(a,t,553,1);
    return a;
  };
  const path=Array.from({length:3600},(_,i)=>motion(i/60));
  const first=key=>path.findIndex(a=>Math.abs(a[key])>.001);
  assert(first('sink')>=0&&first('sink')<first('weight')&&first('weight')<first('counter'));
  assert(path.filter(a=>!a.sink&&!a.weight&&!a.counter).length>path.length*.45);
  for(let i=1;i<path.length;i++){
    for(const k of ['weight','counter','sink'])assert(Math.abs(path[i][k]-path[i-1][k])<.25);
  }
  assert.deepEqual(motion(2.4),path[144]);
});

const distance=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
test('Au repos, huit griffes fixes et un regard stable sur les deux bords de la pierre',()=>{
  for(const compact of [false,true]){
    const rig=createCrow(undefined,{compact});
    for(const site of ['pierre','fer'])for(const face of [-1,1]){
      const life=still(site,face),start=life.sample(rig),claws=rig.toeEnds();
      let travel=0;
      for(let i=0;i<60;i++){
        life.update(1/12);
        const p=life.sample(rig);
        assert.deepEqual(rig.toeEnds(),claws);
        assert(distance(start.eye,p.eye)<.35);
        travel=Math.max(travel,distance(p.body,start.body));
      }
      assert(travel>1.5&&travel<4);
    }
  }
});

test('Une même pose à 24 et 120 Hz, en pause et après le mode mouvement réduit',()=>{
  const a=still('fer',1),b=still('fer',1),rig=createCrow(undefined,{compact:true});
  for(const life of [a,b])Object.assign(life.weather,{wind:.74,gust:8,turbulence:.54});
  for(let i=0;i<60;i++){
    a.update(1/24);
    for(let j=0;j<5;j++)b.update(1/120);
    const p=a.sample(rig),q=b.sample(rig);
    for(const field of ['eye','head','body','tip'])assert(distance(p[field],q[field])<1e-8);
  }
  const live=a.sample(rig),quiet=a.sample(rig,true);
  assert(live.a.breeze&&Math.abs(live.a.restLoad)>.3);
  assert(!quiet.a.breeze&&!quiet.a.restLoad);
  assert(Math.abs(quiet.a.breath-.19*live.a.breath)<1e-8);
  assert.deepEqual(live,a.sample(rig));
});
