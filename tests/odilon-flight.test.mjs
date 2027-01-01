import test from 'node:test';
import assert from 'node:assert/strict';
import {Odilon} from '../docs/odilon-life.js';
import {createCrow} from '../docs/odilon-model.js';
import {frameOf,hideout} from '../docs/odilon-stage.js';
import {createWorld} from '../docs/odilon-world.js';

const now=()=>Date.UTC(2026,4,22,8,5);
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
      const event=life.trip.release??life.trip.touchdown;
      const first=(event-(kind==='depart'?.15:.31))/life.trip.duration;
      let seen=0;
      for(let u=first;u<first+.27;u+=.002){
        const pose=sample(u);
        assert.equal(pose.floor,height);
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

function approach(options,changes={},frame=frameOf(1600,900)){
  const w=createWorld(now()),sounds=[],lines=[];
  w.mode='absent';
  const life=new Odilon(w,frame,{now,observe:false,random:()=>.37,
    sound:name=>sounds.push(name),notify:line=>lines.push(line)});
  life.check=life.streetAt=Infinity;
  Object.assign(life.weather,{wind:0,rain:0},changes);
  life.startTrip('retour',options);
  return {life,sounds,lines,trip:life.trip};
}

test('La correction suffit par vent faible, une forte dérive impose un seul second passage',()=>{
  const rig=createCrow(undefined,{compact:true});
  for(const sign of [-1,1]){
    const route={sign,approach:'powered',site:'fer'};
    const direct=approach({...route,drift:.21*sign});
    const {life,trip,sounds,lines}=approach({...route,drift:1.5*sign});
    assert(!direct.trip.missed&&trip.missed);
    assert.equal(direct.trip.touchdown,trip.approachTime);
    assert.deepEqual(direct.trip.bird,trip.first);
    assert.equal(trip.bird.face,-trip.first.face);
    assert.equal(trip.bird,trip.alternative);
    const sample=t=>life.flightPose(t/trip.duration);
    let before=sample(0),lastDelta;
    for(let i=1;i<trip.touchdown*480;i++){
      const current=sample(i/480);
      assert(current.air);
      assert.equal(current.more.grip,0);
      assert(current.more.contact<0);
      const delta=[current.x-before.x,current.y-before.y];
      assert(Math.hypot(...delta)<6);
      if(lastDelta)assert(Math.hypot(delta[0]-lastDelta[0],delta[1]-lastDelta[1])<.6);
      assert(Math.abs(current.s-before.s)<.006);
      assert(Math.abs(current.turn-before.turn)<.028);
      assert(Math.abs(current.more.beat-before.more.beat)<.12);
      if(current.more.wingMotion)assert.equal(current.more.wingMotion.glide,0);
      before=current;lastDelta=delta;
    }
    life.update(trip.approachTime+.035);
    const first=life.sample(rig);
    assert(first.air&&Math.abs(first.a.bank)>.2);
    assert(first.feet.y<life.frame.seam-80);
    assert.deepEqual(sounds,['in']);
    assert(!lines.some(s=>s.includes('se pose')));
    assert.equal(lines.filter(s=>s.includes('vire')).length,1);
    const at=life.t,wet=life.wetness;
    life.sample(rig,false,.011);
    life.sample(rig,false,-.011);
    assert.deepEqual(life.sample(rig),first);
    assert.equal(life.t,at);
    assert.equal(life.wetness,wet);
    const phone=frameOf(390,844);
    life.setFrame(phone);
    assert.equal(life.trip,trip);
    assert(trip.missed&&life.sample(rig).air);
    life.update(trip.touchdown-life.t-.013);
    assert.deepEqual(sounds,['in']);
    life.sample(rig,false,.022);
    assert.deepEqual(sounds,['in']);
    life.update(.29);
    assert(!life.sample(rig).air);
    assert.equal(trip.touched,true);
    life.update(.4);
    assert.equal(life.trip,null);
    assert.deepEqual(sounds,['in','step']);
    assert.equal(lines.filter(s=>s.includes('se pose')).length,1);
    assert.deepEqual(life.w.bird,phone.safe(trip.bird,trip.bird.face));
    direct.life.update(direct.trip.duration+.01);
    assert.deepEqual(direct.sounds,['in','step']);
    assert(!direct.lines.some(s=>s.includes('vire')));
  }
});

test('En mouvement réduit et au crépuscule, Odilon prend directement la voie sûre',()=>{
  const storm={drift:1.55};
  assert(!approach({...storm,reduced:true}).trip.missed);
  assert(!approach(storm,{h:19.1,dusk:19.3}).trip.missed);
  assert(approach(storm,{h:13,dusk:19.3}).trip.missed);
});

test('Sur le second passage le bec change de côté au sommet du virage, en portrait et en paysage',()=>{
  const clock=()=>Date.UTC(2026,1,7,11,10);
  for(const sign of [-1,1])for(const approach of ['glide','powered']){
    const w=createWorld(clock());
    w.mode='absent';
    const wide=frameOf(1600,900);
    const life=new Odilon(w,wide,{now:clock,observe:false,random:()=>.37});
    life.startTrip('retour',{approach,sign,drift:1.55,site:'fer'});
    const {breakaway,duration}=life.trip;
    const at=t=>life.flightPose((breakaway+t)/duration);
    for(const frame of [wide,frameOf(390,844),wide]){
      life.setFrame(frame);
      let apex,heading;
      for(let i=1000;i<=2280;i++){
        const t=i/1000;
        const dx=at(t+.001).x-at(t-.001).x;
        const facing=Math.cos(at(t).turn);
        if(dx*sign>0)apex??=t;
        if(facing*sign>0)heading??=t;
        if(Math.abs(dx)>.01)assert(dx*facing>0);
      }
      assert(Math.abs(apex-heading)<.002);
      assert(Math.abs(Math.cos(at(apex).turn))<.015);
    }
  }
});

test('Par temps calme les deux allures existent, les fortes rafales provoquent surtout des corrections',()=>{
  const {life}=approach({});
  const arrivals=new Set(),departures=new Set();
  for(let i=0;i<32;i++){
    life.t=i*31;
    Object.assign(life.weather,{wind:0,turbulence:.07,gustiness:0});
    life.startTrip('depart');
    departures.add(life.trip.launch);
    life.startTrip('retour');
    arrivals.add(life.trip.approach);
    assert(!life.trip.missed);
  }
  assert.deepEqual(arrivals,new Set(['glide','powered']));
  assert.deepEqual(departures,new Set(['low','climb']));
  Object.assign(life.weather,{wind:1,turbulence:1.28,gustiness:1});
  let missed=0;
  for(let i=0;i<120;i++){
    life.t=i*31.12;
    life.startTrip('retour');
    if(life.trip.missed)missed++;
  }
  assert(missed>0&&missed<60);
});

test('Un changement de format, de cadence ou de bulletin ne retire pas le virage déjà décidé',()=>{
  const options={site:'pierre',approach:'glide',drift:-1.55,sign:-1};
  const a=approach(options),b=approach(options);
  const model=createCrow(undefined,{compact:true});
  const target={...a.trip.bird},touch=a.trip.touchdown;
  assert.equal(target.site,'pierre');
  for(let i=0;i<48;i++){
    a.life.update(1/12);
    for(let n=0;n<10;n++)b.life.update(1/120);
    if(i===27){
      a.life.weather={...a.life.weather,wind:-1,cross:-9,rain:.91};
      a.life.setFrame(frameOf(390,844));
      assert.equal(a.trip.bird.site,'fer');
      assert.equal(a.trip.touchdown,touch);
      assert(a.trip.missed&&a.trip.banked);
      a.life.setFrame(frameOf(1600,900));
      assert.deepEqual(a.trip.bird,target);
    }
    const p=a.life.sample(model),q=b.life.sample(model);
    assert(Math.abs(p.a.beat-q.a.beat)<1e-8);
    assert(Math.hypot(p.feet.x-q.feet.x,p.feet.y-q.feet.y)<1e-7);
    assert.equal(a.trip.missed,b.trip.missed);
  }
  assert.deepEqual(a.sounds,b.sounds);
  assert.deepEqual(a.lines,b.lines);
});

test('Les deux ailes passent entre les montants pour rejoindre la pierre, les griffes restent à plat',()=>{
  for(const compact of [false,true])for(const sign of [-1,1]){
    const options={site:'pierre',approach:'powered',sign,drift:.35};
    const {life,trip}=approach(options);
    assert.equal(trip.bird.site,'pierre');
    const phone=approach(options,{},frameOf(390,844));
    assert.equal(phone.trip.bird.site,'fer');
    const rig=createCrow(undefined,{compact});
    const arms=['secondaires gauches','secondaires droites'].map(name=>rig.root.getObjectByName(name));
    let toes;
    for(let j=-28;j<=59;j++){
      life.t=trip.touchdown+j/120;
      const pose=life.sample(rig);
      assert.equal(pose.a.grip,0);
      if(j>=0){
        assert(!pose.air);
        toes??=pose.toes;
        assert.deepEqual(pose.toes,toes);
      }
      for(const arm of arms)arm.traverseVisible(mesh=>{
        if(!mesh.geometry)return;
        const v=mesh.geometry.attributes.position.array,m=mesh.matrixWorld.elements;
        for(let i=0;i<v.length;i+=3){
          const x=pose.feet.x+pose.s*(m[0]*v[i]+m[4]*v[i+1]+m[8]*v[i+2]+m[12]);
          const y=pose.feet.y-pose.s*(m[1]*v[i]+m[5]*v[i+1]+m[9]*v[i+2]+m[13]);
          assert(x>life.frame.left&&x<life.frame.right);
          assert(y<life.frame.at(trip.bird).y);
        }
      });
    }
  }
});
