import test from 'node:test';
import assert from 'node:assert/strict';
import {Odilon} from '../docs/odilon-life.js';
import {createCrow} from '../docs/odilon-model.js';
import {frameOf,hideout} from '../docs/odilon-stage.js';
import {createWorld} from '../docs/odilon-world.js';

const now=()=>+new Date(2026,4,22,10,5);
function transit(kind,face,wind){
  const w=createWorld(now());
  w.bird.face=face;
  if(kind==='retour')w.mode='absent';
  const life=new Odilon(w,frameOf(1672,941),{now,random:()=>face===1?.9:.1,observe:false});
  life.weather.wind=wind;
  life.startTrip(kind);
  return life;
}

test('Le vent modifie le trajet et la cadence, sans saut de phase ni dérive au rééchantillonnage',()=>{
  const head=transit('depart',1,-1),tail=transit('depart',1,1);
  const reference=head.flightPose(.54);
  assert.notEqual(reference.x,tail.flightPose(.54).x);
  assert.notEqual(reference.more.beat,tail.flightPose(.54).more.beat);
  const peaks=[];
  let previous,down=0;
  for(let i=0;i<240;i++){
    const time=i/240;
    const {beat,flex}=head.flightPose(.42+time/head.trip.duration).more;
    if(previous!==undefined){
      assert(Math.abs(beat-previous)<.16);
      if(previous>=0&&beat<0)peaks.push(time);
    }
    if(flex<0)down++;
    previous=beat;
  }
  assert(peaks.length>=3&&peaks.length<=5);
  for(let i=1;i<peaks.length;i++)assert(Math.abs(peaks[i]-peaks[i-1]-.26)<.045);
  assert(down>120&&down<190);
  assert.deepEqual(head.flightPose(.54),reference);
});

test('Le point de retour laisse les pattes à distance de la noisette, de la cache et du rameau',()=>{
  for(const frame of [frameOf(1672,941),frameOf(390,844)]){
    const w=createWorld(now()),life=new Odilon(w,frame,{now,observe:false});
    const props=[frame.prop('feuille',hideout),frame.prop('noisette',w.items.noisette),
      frame.prop('brindille',w.items.brindille)];
    for(const sign of [-1,1]){
      for(const variation of [-1,-.5,0,.5,1]){
        const spot=life.landing(sign,variation),feet=frame.at(spot);
        assert.deepEqual(frame.safe(spot,spot.face),spot);
        for(const p of props)assert(Math.abs(feet.x-p.cx)>p.w/2+65*feet.s);
      }
    }
  }
});

test('Les primaires plient sans dérive et ne traversent pas la pierre au poser ni à l’impulsion',()=>{
  for(const compact of [false,true]){
    const rig=createCrow(undefined,{compact});
    const arms=['secondaires gauches','secondaires droites'].map(name=>rig.root.getObjectByName(name));
    const hand=arms[0].children.find(node=>node.isGroup).children[0].geometry.attributes;
    for(const kind of ['depart','retour']){
      const life=transit(kind,compact?1:-1,compact?-.8:.8);
      const height=life.frame.at(life.trip.bird).y;
      const sample=u=>{
        life.t=u*life.trip.duration;
        return life.sample(rig);
      };
      sample(.45);
      const coords=hand.position.array.slice(),normals=hand.normal.array.slice();
      sample(.49);
      assert.notDeepEqual(hand.position.array,coords);
      sample(.45);
      assert.deepEqual(hand.position.array,coords);
      assert.deepEqual(hand.normal.array,normals);
      const first=kind==='depart'?.11:.68;
      let seen=0;
      for(let u=first;u<first+.27;u+=.002){
        const pose=sample(u);
        const gap=(height-pose.feet.y)/pose.s;
        for(const arm of arms)arm.traverseVisible(mesh=>{
          if(!mesh.geometry)return;
          seen++;
          const v=mesh.geometry.attributes.position.array,m=mesh.matrixWorld.elements;
          for(let i=0;i<v.length;i+=3){
            const y=m[1]*v[i]+m[5]*v[i+1]+m[9]*v[i+2]+m[13];
            assert(y+gap>0);
          }
        });
      }
      assert(seen>0);
    }
  }
});
