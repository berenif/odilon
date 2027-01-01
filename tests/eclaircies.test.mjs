import test from 'node:test';
import assert from 'node:assert/strict';
import {openings,sceneAt} from '../atelier/lumiere/sequences.js';
import {drift,shadeAt} from '../docs/odilon-eclaircies.js';
import {illumination} from '../docs/odilon-paris.js';
import {cityKernel,exposure} from '../docs/odilon-eclairement.js';

function instant(t){
  const state=sceneAt('eclaircies',t/70);
  return illumination(state.light,state.t);
}

test('Éclaircies · une trouée passe de Lorette à la butte, même en lecture inverse',()=>{
  const start=openings(instant(0)),end=openings(instant(70));
  assert(start[2]>.9&&start[3]<.35);
  assert(end[2]<.2&&end[3]>.95);
  assert(openings(instant(38))[1]>.95);
  assert(openings(instant(20))[0]>.9);
  assert.deepEqual(openings(instant(0)),start);
  const l=instant(38);
  assert.equal(l.shade,shadeAt(l.cloudsAbove));
  for(const patch of [{clouds:0},{clouds:1},{sunlit:0},{rain:.8},{snow:.7},{altitude:-10}]){
    const light=illumination({...l,...patch},38);
    assert.equal(light.cloudsAbove,null);
    assert.equal(exposure(light).cloud,null);
  }
});

test('Vent · pause, changement de bulletin et reprise sans saut de l’ombre',()=>{
  const a={cross:4,along:8},b={cross:-3,along:-6};
  const first=drift(a,120),paused=drift(b,120,first);
  assert.deepEqual(paused,first);
  assert.deepEqual(drift(a,0,first),drift(a,0));
  const next=drift(b,122,paused),move=drift(b,2);
  assert(Math.abs(next.x-first.x-move.x)<1e-10);
  assert(Math.abs(next.y-first.y-move.y)<1e-10);
  const field=instant(20).cloudsAbove;
  const from=shadeAt({...field,...first},75,400);
  const to=shadeAt({...field,...next},75+move.x,400+move.y);
  assert(Math.abs(from-to)<1e-10);
});

test('Vent · au retour du mouvement réduit, les deux étages reprennent au dernier point visible',()=>{
  const a={cross:6,along:4,wind:.7},b={cross:-8,along:2,wind:-.9};
  const first=drift(a,80);
  const stop=drift(a,80,first,true),hold=drift(b,700,stop,true),start=drift(b,705,hold);
  const next=drift(b,707,start),step=drift(b,2);
  for(const key of ['elapsed','travel','x','y']){
    assert.equal(drift(a,10,undefined,true)[key],0);
    for(const frame of [stop,hold,start])assert.equal(frame[key],first[key]);
    assert.equal(next[key],first[key]+step[key]);
  }
});

// Petits plans horizontaux en plein soleil. Le canal du sol lu par les
// passants permet de vérifier le rayon avant toute courbe de contraste.
function planes(p,x0,w){
  const width=240,height=100,size=w*height*4;
  const crop={x0,w,width,height,street:{x:x0,y:0,w,h:height}};
  const make=()=>new Uint8ClampedArray(size);
  const relief=make(),versants=make(),day=make(),empty=make();
  for(let i=0;i<size;i+=4){
    const z=[60,104,133,232,255][(x0+i/4%w)%5];
    relief.set([z,31,255,255],i);
    versants.set([128,224,255,255],i);
    day.set([0,255,0,255],i);
  }
  const maps={relief,versants,ciel:make().fill(108)};
  for(const k of [p.lo,p.hi]){
    maps['soleil-'+k+'-0']=day;
    maps['soleil-'+k+'-1']=empty;
  }
  const out=make(),street=make(),kernel=cityKernel();
  kernel.prepare(p);
  kernel.render(maps,p,crop,out,0,height,street);
  return {out,street};
}

test('La rue et les toits reçoivent la même lumière en portrait et en paysage',()=>{
  const l=instant(38),p=exposure(l),wide=planes(p,0,240),phone=planes(p,94,52);
  const {focus,forward,right,down}=p.camera,[sx,sy,sz]=p.sun;
  let error=0;
  for(let y=0;y<100;y++){
    const start=4*(240*y+94),j=4*52*y;
    for(const key of ['street','out']){
      assert.deepEqual(wide[key].subarray(start,start+208),phone[key].subarray(j,j+208));
    }
    for(let x=0;x<240;x++){
      const i=4*(240*y+x),d=(wide.street[i]/5.45)**2;
      const u=(x+.5-120)/(100*focus),v=(y+.5-50)/(100*focus);
      const ray=forward.map((a,k)=>a+u*right[k]+v*down[k]);
      const [X,Y,Z]=ray.map(a=>a*d/Math.hypot(...ray));
      const shade=shadeAt(l.cloudsAbove,X-Z*sx/sz,Y-Z*sy/sz);
      const expected=(1-.91*shade)**.79;
      assert(wide.street[i+2]>0&&wide.out[i]>0);
      error+=Math.abs(expected-wide.street[i+2]/255);
    }
  }
  assert(error/24000<.01,'Écart moyen de transmission supérieur à 1 %');
});
