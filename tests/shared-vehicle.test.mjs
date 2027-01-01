import test from 'node:test';
import assert from 'node:assert/strict';
import {automobile,bodywork,materials,occupants} from '../docs/odilon-vehicules.js';
import {rouler} from '../docs/odilon-volumes.js';
import {lightsOn,pigments} from '../docs/odilon-phares.js';
import {Ensemble} from '../docs/le-quartier/app/ensemble.js';
import {autoPose} from '../docs/le-quartier/app/rides.js';
import {rainIntensity} from '../docs/shared/weather.js';
import {indicatorPulse,steeringAngle} from '../docs/shared/vehicle.js';
import catalog from '../docs/le-quartier/assets/actors.json' with {type:'json'};
import scene from '../docs/le-quartier/assets/scene.json' with {type:'json'};

const rig=catalog.meshes.find(m=>m.key==='saloon').rig;
const car={x:0,y:0,z:0,yaw:0,roll:0,curvature:0,speed:0,accel:0,local:2,
  trip:{id:'test',type:'car',asset:'saloon',colour:0,events:[{kind:'signal',at:2,until:7,side:'left'}]},
  phase:{action:'yield'}};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' vs '+b);

test('Both Paris streets switch on wet-weather lights and preserve brake lights under a turn signal',()=>{
  const cast=new Ensemble(scene,catalog.meshes);
  const state={sun:{altitude:32},lamp:0,weather:{rain:4.7,wet:1}};
  const lamps=lightsOn({altitude:32,visibility:40000,rain:rainIntensity(4.7),snow:0});
  assert.ok(lamps>.5);
  for(const dt of [-.01,0,.24,.52,.79,5.6]){
    const {records,contacts}=cast.frame(state,{all:[{...car,local:2+dt}]});
    const blink=dt<5&&indicatorPulse(dt);
    assert.deepEqual(records[0].vehicle,[lamps,1,+blink,0]);
    assert.equal(contacts.filter(c=>c[6]>0).length,2);
    assert.equal(contacts.filter(c=>c[7]>0).length,+blink);
  }
  const away={...car,local:4,trip:{...car.trip,driverAway:[1,8]}};
  const {records,contacts}=cast.frame(state,{all:[away]});
  assert.deepEqual(records[0].vehicle,[0,0,0,0]);
  assert.ok(contacts.every(c=>!c[5]&&!c[6]&&!c[7]));
});

test('Inner front wheels steer further on both rigs with opposite handedness',()=>{
  const curvature=.116;
  const pose=autoPose(rig,{...car,curvature}).pose;
  const left=pose[rig.joints.indexOf('Front.L')],right=pose[rig.joints.indexOf('Front.R')];
  assert.ok(left[4]>right[4]&&right[4]>0);
  near(Math.atan2(left[4],left[0]),steeringAngle(curvature,rig.wheelbase,rig.track,1));
  const mesh=automobile('saloon',true,null,1);
  const {vertices:v}=mesh;
  const work=new Float32Array(v.length);
  const out=rouler(mesh,1,work,0,null,{curvature,yawTravel:curvature,frontLeft:.04,frontRight:.06});
  for(const {wheel,y,r,start} of mesh.rotations){
    const {x,wheelbase,front}=wheel;
    const turn=front?steeringAngle(curvature,wheelbase,Math.abs(x),Math.sign(x)):0;
    const yaw=Math.atan2(out[wheel.start]-x,out[wheel.start+1]-y);
    near(yaw-Math.atan2(v[wheel.start]-x,v[wheel.start+1]-y),turn);
    const spin=(1-x*curvature+(front?(x<0?.04:.06):0))/r;
    near(out[start+2],r+(v[start+2]-r)*Math.cos(spin)-(v[start+1]-y)*Math.sin(spin));
  }
  assert.equal(rouler(mesh,0,work),v);
});

test('The driver stays in a taxi and leaves a delivery van during the handoff',()=>{
  const taxi={type:'taxi',id:19,owner:721};
  const driver=pigments(taxi),withPassenger=pigments({...taxi,person:23,coat:0xabcdef});
  for(const key of ['hair','face','coat'])assert.deepEqual(driver[materials[key]],withPassenger[materials[key]]);
  assert.equal(occupants({type:'taxi',journey:{},person:23}),2);
  assert.equal(occupants({type:'taxi',journey:{},person:null}),1);
  assert.equal(occupants({delivery:{},service:'handoff'}),0);
  assert.equal(occupants({delivery:{},service:'done'}),1);
  assert.equal(occupants({parked:true}),0);
  for(const type of ['car','compact','estate','saloon','taxi','van']){
    const empty=automobile(type,false,null,0),full=automobile(type,false,null,1);
    assert.ok(!empty.driver&&full.driver);
    assert.ok(full.normals.every(Number.isFinite));
    const {start,end}=full.driver;
    const v=full.vertices,turned=rouler(full,0,new Float32Array(v.length),.4);
    assert.notDeepEqual(v.subarray(start,end),turned.subarray(start,end));
    assert.deepEqual(v.subarray(end),turned.subarray(end));
    for(let i=start+2;i<end;i+=3)assert.ok(v[i]<bodywork(type).roof);
  }
});
