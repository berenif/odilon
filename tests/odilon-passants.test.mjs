import test from 'node:test';
import assert from 'node:assert/strict';
import {pieton} from '../docs/odilon-trottoir.js';
import {section} from '../docs/odilon-voie.js';
import {traveller} from '../docs/odilon-passants.js';
import {tenue} from '../docs/odilon-vestiaire.js';
import {automobile,materials} from '../docs/odilon-vehicules.js';
import {pigments,shadeFor} from '../docs/odilon-phares.js';
import {exposure} from '../docs/odilon-eclairement.js';
import {illumination,timeOutside} from '../docs/odilon-paris.js';

const walk=(kind,person=71129)=>{
  const a=pieton({x:322,kind,id:561,person});
  const row=section(a.x);
  return {...a,type:'walk',angle:0,u:row.centre-a.y,v:a.x,z:row.z+.14,distance:0};
};
function points({faces,vertices},mat){
  const ids=new Set();
  for(let i=0;i<faces.length;i+=4)if(faces[i+3]===mat)
    for(let n=0;n<3;n++)ids.add(faces[i+n]*3);
  return Array.from(ids,i=>[vertices[i],vertices[i+1],vertices[i+2]]);
}

test('Passants · les semelles du maillage restent en place, le coureur quitte le sol',()=>{
  for(const kind of ['walk','run']){
    const a=walk(kind),scale=a.height/1.76;
    let flight=0,clearance=0,fixed=0;
    const anchors=new Map();
    for(let i=0;i<=200;i++){
      a.distance=a.stride*i/200;
      const shoes=points(traveller(a),materials.rubber);
      const low=Math.min(...shoes.map(p=>p[2]))*scale;
      assert(low>-.000001);
      if(low>1e-6)flight++;
      clearance=Math.max(clearance,low);
      // Suivre le même sommet du talon ou de la pointe jusqu'au décollage.
      shoes.forEach(([x,y,z],i)=>{
        if(z>1e-6){anchors.delete(i);return}
        const pos=a.distance+y*scale;
        if(anchors.has(i)){
          assert(Math.abs(pos-anchors.get(i))<.00001);
          fixed++;
        }else anchors.set(i,pos);
      });
    }
    assert(fixed>120);
    if(kind==='run')assert(flight>25&&flight<70&&clearance>.045);
    else assert.equal(flight,0);
    const stop=pose=>traveller({...a,speed:0,distance:pose});
    assert.deepEqual(stop(2).vertices,stop(2.4).vertices);
  }
});

test('Passants · une autre tenue garde les appuis, le balancement et la carnation',()=>{
  const a=walk('walk'),b={...a,id:6719},c={...walk('walk',8591),coat:0x536275};
  a.coat=c.coat;
  assert.deepEqual(pigments(a)[materials.coat],pigments(c)[materials.coat]);
  assert.deepEqual(pigments(a)[materials.face],pigments(b)[materials.face]);
  assert.notDeepEqual(pigments(a)[materials.coat],pigments(b)[materials.coat]);
  const pose=(p,d,mat)=>points(traveller({...p,distance:d}),mat);
  for(const d of [0,.45,1.18]){
    for(const mat of [materials.face,materials.rubber]){
      assert.deepEqual(pose(a,d,mat),pose(b,d,mat));
      assert.notDeepEqual(pose(a,d,mat),pose(c,d,mat));
    }
  }
  assert(points(traveller({...walk('phone'),state:'phone'}),materials.screen).length);
  assert(points(traveller(walk('groceries')),materials.bag).length);
  const dog=walk('dog');
  const feet=p=>points(traveller(p),materials.fur).filter(q=>q[2]<.08);
  const paw=feet(dog),near=feet({...dog,dogY:dog.dogY+.16});
  assert(paw.length);
  assert(Math.abs((paw[0][0]-near[0][0])*dog.height/1.76-.16)<1e-5);
  const height=a=>Math.max(...traveller(a).vertices.filter((_,i)=>i%3===2));
  assert(height({...a,umbrella:1})>height({...a,umbrella:1,state:'shelter'})+.2);
});

test('Parapluie · le manche reste en main et la toile s’ouvre au-dessus de la coiffure',()=>{
  for(const kind of ['walk','groceries'])for(const person of [4,6,1,7]){
    const a=walk(kind,person),side=kind==='walk'?1:-1;
    const signature=['hat','bun','cap','pack'][person%4];
    for(const detail of [false,true])for(const k of [0,2,3,6])for(const ouverture of [0,.15,.25,.35,.6,1]){
      const {faces,vertices}=traveller({...a,signature,umbrella:1,ouverture,hunch:person%4/3,
        distance:a.stride*k/8,look:Math.sin(k*Math.PI/4),chestTurn:.73*Math.cos(k*Math.PI/4)},0,detail);
      // La coiffe précède la tige. La toile dispose des mêmes pigments que dans Le Quartier.
      const debut=faces.findIndex((v,i)=>i%4===3&&v===materials.steel)-3;
      assert(debut>0);
      const corps={vertices,faces:faces.subarray(0,debut)};
      const abri={vertices,faces:faces.subarray(debut)};
      const tete=['hair','brow','socket','cloth','lining'].flatMap(m=>points(corps,materials[m]))
        .filter(p=>p[2]>1.45);
      const bord=Math.max(...tete.map(p=>side*p[0]));
      const tige=points(abri,materials.steel);
      const centre=i=>tige.reduce((s,p)=>s+p[i],0)/tige.length;
      const x=centre(0),y=centre(1),z=Math.min(...tige.map(p=>p[2]));
      const rayon=Math.hypot(tige[0][0]-x,tige[0][1]-y);
      assert(side*x-rayon>bord);
      assert(points(corps,materials.face).some(([u,v,h])=>
        h>=z&&h<=z+.1&&Math.hypot(u-x,v-y)<=rayon));
      const toile=[...points(abri,materials.canopy),...points(abri,materials.gore)];
      assert(toile.length>0);
      if(toile.some(p=>side*p[0]<=bord))
        assert(Math.min(...toile.map(p=>p[2]))>Math.max(...tete.map(p=>p[2])));
    }
  }
});

test('Passants · le gros plan conserve les appuis et les matières des achats',()=>{
  for(const cargo of ['flowers','shopping','bread','luggage']){
    const a={...walk('walk',41),speed:1.28,time:4,gait:.52,cargo,umbrella:1};
    a.lookbook=tenue(a,{day:20517},{temperature:14,rain:0});
    const base=traveller(a),zoom=traveller(a,0,true),palette=pigments(a);
    assert.deepEqual(zoom.legs,base.legs);
    assert.ok(points(zoom,materials.face).length>points(base,materials.face).length);
    assert.ok(zoom.vertices.every(Number.isFinite));
    assert.ok(zoom.vertexNormals.every(Number.isFinite));
    for(let i=0;i<zoom.faces.length;i+=4){
      for(let j=0;j<3;j++)assert.ok(zoom.faces[i+j]*3<zoom.vertices.length);
      assert.ok(palette[zoom.faces[i+3]]);
    }
    assert.deepEqual(zoom.faces,traveller({...a,gait:.98},0,true).faces);
    if(cargo==='flowers'||cargo==='shopping')assert.ok(points(zoom,materials.leaf).length);
    if(cargo==='bread')assert.ok(points(zoom,materials.fur).length>points(base,materials.fur).length);
  }
});

test('Deux-roues · la position des manivelles reste fixe en roue libre',()=>{
  const a={id:745,type:'bike',distance:3,speed:4,pedal:.23};
  assert.equal(traveller(a),traveller({...a,distance:6}));
  assert.notEqual(traveller(a),traveller({...a,pedal:.54}));
  const height=type=>Math.max(...traveller({...a,type}).vertices.filter((_,i)=>i%3===2));
  assert(height('kick')>height('bike')+.13);
});

test('Clignotants · la lentille choisie et son halo sont indépendants du freinage',()=>{
  const l=illumination(timeOutside(Date.UTC(2026,0,9,21)),0),p=exposure(l);
  p.horizon=[24,27,42];
  const a={id:379,type:'estate',u:9.41,v:386,z:33.92,angle:0,brake:1,blink:true};
  const map=new Uint8ClampedArray(0);
  const model=automobile(a.type,true);
  const off=shadeFor({...a,signal:1,blink:false},map,p,l,0);
  const lit=(shading,material)=>shading.shade(material,0,-1,0);
  for(const signal of [-1,1]){
    const lens=signal<0?materials.indicatorLeft:materials.indicator;
    const other=signal>0?materials.indicatorLeft:materials.indicator;
    const vertices=points(model,lens);
    assert(vertices.length&&vertices.every(q=>q[0]*signal>0));
    for(const t of [0,.49,20.56]){
      const on=shadeFor({...a,signal},map,p,l,t);
      assert.equal(on.turn,signal);
      assert.notEqual(lit(on,lens),lit(off,lens));
      for(const mat of [materials.tail,materials.brake,other])
        assert.equal(lit(on,mat),lit(off,mat));
    }
  }
});
