import test from 'node:test';
import assert from 'node:assert/strict';
import {plumeWind,plumeLift} from '../docs/odilon-rafale.js';
import {createCrow} from '../docs/odilon-model.js';

test('La rafale traverse le dos dans les deux sens et laisse une aile sous le vent',()=>{
  assert.equal(plumeWind(2,{gust:0,wind:0,turbulence:.065},0),null);
  assert.equal(plumeWind(2,{gust:9,wind:1},0,0),null);
  for(const wind of [-1,1]){
    const air={wind,turbulence:.5,gust:7},front=[],rear=[];
    for(let i=0;i<240;i++){
      const {back}=plumeWind(i/60,air,0);
      front.push(plumeLift(back,-98*wind,0,3));
      rear.push(plumeLift(back,98*wind,0,3));
    }
    // Sur 20 cm, comparer les profils synchrones et décalés de 100 ms.
    const error=delay=>rear.slice(6).reduce((sum,v,i)=>sum+Math.abs(v-front[i+6-delay]),0);
    assert(error(6)<error(0)*.35);
    const {wing}=plumeWind(0,{wind,turbulence:0,gust:7},Math.PI/2);
    assert(plumeLift(wing[wind],0,0)>1.5*plumeLift(wing[-wind],0,0));
  }
});

test('Le vent fléchit les mèches sèches, sans affecter leur base, les appuis ni la reprise',()=>{
  const pose={lean:0,crouch:0,wing:0,flap:0,look:0,nod:0,roll:0,hop:0,step:0,stride:0,
    eyes:1,open:0,crest:0,gaze:0,aim:0,squint:0,tail:0,turn:.29};
  const air={wind:.85,turbulence:1.04,gust:14};
  for(const compact of [false,true]){
    const bird=createCrow(undefined,{compact});
    const parts=['calotte','gorge','poitrine et manteau','aile droite','aile gauche'].map(name=>{
      const part=bird.root.getObjectByName(name);
      return part.geometry??part.children[0].geometry;
    });
    const sample=(t,wetness=0)=>{
      bird.pose({...pose,wetness,breeze:t==null?null:plumeWind(t,air,pose.turn)});
      return parts.map(g=>g.attributes.position.array.slice());
    };
    const rest=sample(null),feet=bird.toeEnds();
    const dry=sample(0),damp=sample(null,1),wet=sample(0,1);
    assert.deepEqual(bird.toeEnds(),feet);
    for(const [k,g] of parts.entries()){
      const {barbs}=g.userData;
      let peak=0,soaked=0;
      for(let i=0;i<barbs.length;i+=12){
        const j=barbs[i];
        for(let d=j;d<j+3;d++){
          if(!barbs[i+11])assert.equal(rest[k][d],dry[k][d]);
          peak=Math.max(peak,Math.abs(rest[k][d]-dry[k][d]));
          soaked=Math.max(soaked,Math.abs(damp[k][d]-wet[k][d]));
        }
      }
      assert(peak>1&&peak<5&&soaked<peak*.5);
    }
    sample(5.5);
    assert.deepEqual(sample(0),dry);
    assert.deepEqual(sample(null),rest);
  }
});
