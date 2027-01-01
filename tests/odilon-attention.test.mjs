import test from 'node:test';
import assert from 'node:assert/strict';
import {Odilon} from '../docs/odilon-life.js';
import {intention,events} from '../docs/odilon-intentions.js';
import {createCrow} from '../docs/odilon-model.js';
import {frameOf} from '../docs/odilon-stage.js';
import {createWorld} from '../docs/odilon-world.js';

const now=()=>Date.UTC(2026,4,22,8,5);
const rig=createCrow(undefined,{compact:true});
function scene(face=1,frame=frameOf(1672,941)){
  const world=createWorld(now()),sounds=[],lines=[];
  world.bird={site:'fer',x:-.4*face,z:0,face};
  const life=new Odilon(world,frame,{now,observe:false,random:()=>.18,
    sound:(name,x)=>sounds.push({name,x}),notify:line=>lines.push(line)});
  return {life,sounds,lines};
}
function until(life,condition){
  const deadline=life.t+22;
  while(!condition()&&life.t<deadline)life.update(.01);
  assert(condition());
}

const voisin={who:'andre',trip:717,x:1822,y:1347,kind:'familier'};

test('Un passant attire d’abord l’œil puis le bec, sans déplacer les griffes',()=>{
  for(const frame of [frameOf(1672,941),frameOf(390,844)])for(const face of [-1,1]){
    const {life,lines,sounds}=scene(face,frame);
    const before=life.sample(rig);
    assert(life.canWatchStreet()&&life.watchStreet(voisin));
    const v=life.attention;
    assert.equal(life.summary,lines.at(-1));
    assert(!life.summary.includes('André'));
    assert(!life.canWatchStreet()&&!life.watchStreet(voisin));
    life.update(v.at+.033);
    const early=life.sample(rig);
    assert.equal(early.a.look,before.a.look);
    assert(early.a.aim<-.1);
    life.update(.6);
    const hold=life.sample(rig);
    assert(hold.tip.y>before.tip.y+20);
    assert.deepEqual(hold.toes,before.toes);
    assert.deepEqual(hold,life.sample(rig));
    life.followStreet([{...voisin,x:1740,y:1240}]);
    const moved=life.sample(rig);
    assert(moved.a.gaze<hold.a.gaze&&moved.a.nod<hold.a.nod);
    assert.deepEqual(v.cue,voisin);
    assert.equal(sounds.length,0);
    const end=v.until;
    life.update(.14);life.followStreet([]);
    assert.equal(v.until,end);
    life.update(.15);life.followStreet([{...voisin,trip:718},{...voisin,who:'madeleine'}]);
    assert(v.until<end&&v.until>life.t);
    until(life,()=>!life.attention);
    assert.equal(lines.at(-1),events.balcon);
    assert.deepEqual(life.w.bond.history,[]);
  }
});

test('Le retour, l’attente et le changement de trajet ont chacun leur mouvement',()=>{
  const pose=kind=>{
    const {life}=scene();
    assert(life.watchStreet({...voisin,kind}));
    life.update(life.attention.up);
    const start=life.sample(rig).a;
    life.update(.9);
    const middle=life.sample(rig).a;
    life.update(.95);
    return {start,middle,end:life.sample(rig).a};
  };
  const simple=pose('familier'),back=pose('retour'),waiting=pose('attente'),change=pose('changement');
  assert(back.start.lift>simple.start.lift+9&&back.middle.nod>back.start.nod+.15);
  assert(waiting.middle.look<waiting.start.look-.2);
  assert.equal(waiting.end.look,waiting.start.look);
  assert(change.middle.roll>simple.middle.roll+.2);
});

test('Au milieu de la toilette, un bruit ne remplace pas le passant et la passe reprend au même endroit',()=>{
  const {life,sounds}=scene();
  life.begin(intention('toilette',now(),life.random,life.w));
  until(life,()=>life.current.stroke&&life.current.called);
  const before=life.sample(rig),{current,task,elapsed}=life;
  assert(life.watchStreet(voisin));
  const v=life.attention;
  life.windowOpened();
  assert(!life.visitor&&!life.invitePigeon());
  life.streetAt=life.t+.1;
  until(life,()=>life.t>=v.up);
  assert.equal(life.attention,v);
  assert.equal(life.sample(rig).a.preen,0);
  assert(life.sample(rig,true).a.preen>0);
  until(life,()=>!life.attention);
  assert.equal(life.current,current);
  assert.equal(life.w.pending,task);
  assert.equal(life.elapsed,elapsed);
  const after=life.sample(rig);
  assert(Math.hypot(after.tip.x-before.tip.x,after.tip.y-before.tip.y)<3);
  life.update(.03);
  assert(life.elapsed>elapsed);
  assert.deepEqual(sounds.map(s=>s.name),['preen','street']);
});

test('Le trottoir laisse la priorité aux autres gestes, à la pause et au mouvement réduit',()=>{
  for(const block of [l=>l.w.mode='repos',l=>l.w.mode='absent',l=>l.startTrip('depart'),
    l=>l.w.paused=true,l=>l.w.settings.motion='oui',l=>l.update(.01,true),
    l=>l.visitor={},l=>l.guest={},l=>l.skyLook.follow=.8,l=>l.carry='noisette',
    l=>l.task={kind:'dortoir'},l=>l.current={pose:{}},l=>l.current={jump:{}},
    l=>l.current={go:{}},l=>l.current={reach:'goutte'},l=>l.attention={} ]){
    const {life}=scene();
    block(life);
    assert.equal(life.canWatchStreet(),false);
    assert.equal(life.watchStreet(voisin),false);
  }
  const {life}=scene();
  assert(!life.watchStreet({...voisin,x:NaN}));
  assert(!life.watchStreet({...voisin,y:0}));
  assert(life.watchStreet(voisin));
  life.update(.15,true);
  assert.equal(life.attention,null);
  life.update(.15);
  assert(life.canWatchStreet());
});

test('Un bruit interrompt une passe de toilette puis le bec retrouve la même plume',()=>{
  for(const face of [-1,1]){
    const {life,sounds,lines}=scene(face);
    life.begin(intention('toilette',now(),life.random,life.w));
    until(life,()=>life.current.stroke&&life.current.called);
    const {current,task,elapsed,expression}=life;
    const before=life.sample(rig);
    life.streetAt=life.t+.005;
    life.update(.01);
    const listen=life.attention;
    assert(listen&&listen.at>life.t);
    assert.equal(sounds.at(-1).name,'street');
    assert.equal(sounds.at(-1).x,listen.x);
    assert.equal(lines.at(-1),events.rue);
    life.windowOpened();
    assert(!life.visitor);
    until(life,()=>life.t>=listen.up);
    const hold=life.sample(rig);
    assert.equal(hold.a.preen,0);
    assert(hold.a.eyes>.95&&Math.abs(hold.a.look-before.a.look)>.7);
    assert(hold.a.aim<0);
    assert(life.sample(rig,true).a.preen>0);
    assert.deepEqual(hold.toes,before.toes);
    until(life,()=>!life.attention);
    assert.equal(life.current,current);
    assert.equal(life.w.pending,task);
    assert.equal(life.elapsed,elapsed);
    assert.deepEqual(life.expression,expression);
    const after=life.sample(rig);
    assert(Math.hypot(after.tip.x-before.tip.x,after.tip.y-before.tip.y)<3);
    life.update(.035);
    assert(life.elapsed>elapsed&&life.current===current);
    assert.equal(sounds.filter(s=>s.name==='preen').length,1);
    until(life,()=>!life.task);
    assert.deepEqual(life.finished.map(p=>p.kind),['toilette']);
  }
});

test('Un bruit pendant la rotation suspend aussi la levée de la nuque',()=>{
  const {life,sounds}=scene(-1,frameOf(390,844));
  life.begin(intention('toilette',now(),life.random,life.w));
  until(life,()=>life.current.stroke&&life.expression.preen>.54);
  const before=life.sample(rig),elapsed=life.elapsed;
  assert.equal(before.a.comb,0);
  assert(before.a.lift>8);
  life.streetAt=life.t+.005;
  life.update(.01);
  const {up}=life.attention;
  until(life,()=>life.t>=up);
  const alert=life.sample(rig);
  assert.equal(alert.a.lift,8);
  assert.deepEqual(alert.toes,before.toes);
  until(life,()=>!life.attention);
  const back=life.sample(rig);
  assert.equal(life.elapsed,elapsed);
  assert.equal(back.a.lift,before.a.lift);
  assert(Math.hypot(back.tip.x-before.tip.x,back.tip.y-before.tip.y)<3);
  until(life,()=>life.expression.comb===1);
  assert.equal(sounds.filter(s=>s.name==='preen').length,1);
});

test('Le bruit peut rester sans réponse, sans modifier la passe ni les souvenirs',()=>{
  const {life,sounds,lines}=scene();
  life.begin(intention('toilette',now(),life.random,life.w));
  until(life,()=>life.current.stroke&&life.expression.preen>.5);
  const {elapsed,current}=life;
  life.random=()=>.99;
  life.streetAt=life.t+.006;
  life.update(.01);
  assert.equal(sounds.at(-1).name,'street');
  assert.equal(life.attention,null);
  assert(!lines.includes(events.rue));
  assert(life.current===current&&life.elapsed>elapsed);
  assert.equal(life.w.bond.history.length,0);
});

test('La patte d’appui précède le pas et reste fixe pendant le pivot et la marche',()=>{
  for(const face of [-1,1]){
    const {life}=scene(face);
    life.begin(intention('marche',now(),life.random,life.w));
    life.current={go:{x:.21*face,z:0},pose:{},face:-face,slow:true};
    life.walk(life.current);
    let previous=[],supported=0,transfers=0;
    while(life.path){
      life.update(.006);
      if(!life.path)break;
      const {toes,a}=life.sample(rig);
      if(a.feet.every(q=>q.planted)&&Math.abs(a.weight)>.18)transfers++;
      assert(a.feet.some(q=>q.planted));
      for(const [i,q] of a.feet.entries()){
        const toe=toes[i],heading=a.turn-(q.yaw??0);
        const p=previous[i];
        if(q.planted&&p){
          assert(Math.hypot(toe.x-p.x,toe.y-p.y)<.01);
          assert(Math.abs(heading-p.heading)<.001);
          supported++;
        }
        previous[i]=q.planted?{...toe,heading}:null;
      }
    }
    assert(supported>60&&transfers>0);
  }
});

test('Au retour, les doigts prennent appui sur la pierre après le premier contact, sans glisser',()=>{
  for(const frame of [frameOf(1672,941),frameOf(390,844)]){
    const {life,sounds}=scene(1,frame);
    life.w.mode='absent';
    life.startTrip('retour');
    const trip=life.trip,target=frame.at(trip.bird);
    assert.equal(trip.bird.site,'fer');
    assert(Math.abs(target.y-frame.seam-.003*frame.h-3.6*frame.sy)<1e-7);
    let atContact,grip=0,closing=0,maxCrouch=0,recovered=false;
    while(life.trip){
      life.update(1/120);
      const pose=life.sample(rig);
      if(!trip.touched){
        assert.equal(pose.a.grip,0);
        assert(pose.feet.y<target.y);
        assert(!sounds.some(s=>s.name==='step'));
        continue;
      }
      if(!atContact){
        atContact=pose;
        assert(pose.a.grip<.02);
        assert.equal(sounds.at(-1).name,'step');
      }
      assert(!pose.air);
      assert(Math.hypot(pose.feet.x-target.x,pose.feet.y-target.y)<1e-7);
      assert.deepEqual(pose.toes,atContact.toes);
      assert(pose.a.grip>=grip&&pose.a.grip<=1);
      grip=pose.a.grip;
      if(grip>0&&grip<1)closing++;
      maxCrouch=Math.max(maxCrouch,pose.a.crouch);
      if(maxCrouch>.6&&pose.a.tail<-.08)recovered=true;
    }
    assert(grip===1&&closing>=10&&recovered);
    assert.deepEqual(sounds.map(s=>s.name),['in','step']);
  }
});
