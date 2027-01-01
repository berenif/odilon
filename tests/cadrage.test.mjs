import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {clipOpening,clipStone,clipStreet,frameOf,streetFrame} from '../docs/odilon-stage.js';
import {cadrage,chaussee,objectif,vue} from '../atelier/cadrage/optique.js';

const survey=JSON.parse(readFileSync(new URL('../blender/cadrage/prise.json',import.meta.url)));
const project=objectif(survey);
const views=[[1600,900],[390,844]];

test('la rue et la pierre se partagent toute l’ouverture, sans jour ni recouvrement',()=>{
  const bounds=(frame,clip)=>{
    let area;
    clip({beginPath(){},rect(x,y,w,h){area={x,y,w,h}},clip(){}},frame);
    return area;
  };
  for(const [w,h] of [...views,[844,390],[321,693],[2520,920]]){
    for(const frame of [frameOf(w,h),streetFrame(w,h)]){
      const all=bounds(frame,clipOpening),street=bounds(frame,clipStreet),stone=bounds(frame,clipStone);
      assert.deepEqual(street,{...all,h:stone.y});
      assert.deepEqual(stone,{...all,y:street.h,h:h-street.h});
      assert.equal(stone.h>0,!!frame.ground);
      if(!frame.ground)assert.deepEqual(street,{x:0,y:0,w,h});
    }
  }
});

test('le modèle et la photo gardent toute la hauteur jusqu’au calcaire',()=>{
  for(const [w,h] of views){
    const f=frameOf(w,h);
    for(const centered of [true,false]){
      const {x,point,height,photoLeft,photoWidth,shift}=cadrage(f,centered);
      const width=f.right-f.left;
      assert.equal(height,f.seam);
      assert(Math.abs(point([0,0])[0]-photoLeft)<1e-8);
      assert(Math.abs(point(survey.image)[1]-f.seam)<1e-8);
      assert.equal(point([1656,2208])[0],x);
      assert(Math.abs((x-shift)-(f.right+f.left)/2)<1e-8);
      assert.equal(shift===0,centered);
      if(w>h)assert(Math.abs(photoWidth/width-.483)<.001);
      else assert(photoLeft<f.left&&photoLeft+photoWidth>f.right);
      const fraction=1-point(survey.landmarks.at(-1).slice(4,6))[1]/f.seam;
      assert(fraction>.21&&fraction<.22);
      assert(x-1.2*height<f.left&&x+1.2*height>f.right);
    }
  }
});

test('la photographie, les tracés et la maquette ont le même axe et le même rapport',()=>{
  for(const [w,h] of views){
    const f=frameOf(w,h);
    const art={model:{naturalWidth:3600,naturalHeight:1500},reference:{},outline:{}};
    const draws=[];
    const paint=vue(art,.5,true);
    const g={drawImage:(...args)=>draws.push(args)};
    paint(g,f);
    assert.equal(draws.length,3);
    const [[model,x,y,width,height],[photo,u,v,pw,ph],[trace,...bounds]]=draws;
    assert.equal(model,art.model);
    assert.equal(photo,art.reference);
    assert.equal(trace,art.outline);
    assert.deepEqual(bounds,[x,y,width,height]);
    assert(Math.abs((u+.5*pw)-(x+.5*width))<1e-8);
    assert.equal(v,0);
    assert.equal(ph,height);
    assert.equal(height,f.seam);
    assert.equal(pw/ph,.75);
    assert.equal(g.globalAlpha,1);
  }
});

test('calage de Lorette, de la butte et des bords de rue, puis contrôle des toits à part',()=>{
  assert.equal(survey.holdouts.length,4);
  const fitSites=new Set([...survey.landmarks,...survey.street].map(row=>row.slice(1,4).join()));
  for(const row of survey.holdouts)assert(!fitSites.has(row.slice(1,4).join()));
  for(const [w,h] of views){
    const f=frameOf(w,h);
    const {point}=cadrage(f);
    for(const [group,limit] of [['landmarks',1],['street',4.5],['holdouts',10]]){
      for(const [name,u,v,z,x,y] of survey[group]){
        const {photo}=project([u,v,z]);
        const actual=point(photo),expected=point([x,y??photo[1]]);
        const delta=Math.hypot(actual[0]-expected[0],actual[1]-expected[1]);
        assert(delta<limit,`${name} à ${w} × ${h} · ${delta} px`);
      }
    }
    const [dome,tower]=survey.landmarks.slice(0,2).map(row=>point(project(row.slice(1,4)).photo));
    assert(dome[0]>tower[0]&&dome[1]<tower[1]);
    assert(dome[1]>.12*f.seam&&dome[1]<.14*f.seam);
    assert(tower[0]>f.left&&dome[0]<f.right);
  }
  assert.equal(project([0,-20,62]),null);
});

test('la passe de profondeur mesure la distance axiale même hors du centre',()=>{
  const {position:[x,y,z]}=survey.camera;
  const flat=objectif({...survey,streetBearing:0,effectiveRadius:Infinity,
    camera:{...survey.camera,bearing:0,pitch:0,roll:0}});
  const a=flat([x,y+500,z]),b=flat([x+40,y+500,z+20]);
  assert.equal(a.depth,500);
  assert.equal(a.depth,b.depth);
  assert.notDeepEqual(a.photo,b.photo);
});

test('la chaussée converge et reste dans l’ouverture jusqu’au pied du portique',()=>{
  assert.equal(chaussee(survey,188,.5),null);
  assert.equal(chaussee(survey,600,.5),null);
  assert.deepEqual(chaussee(survey,400,1),[13.24,400,33.43]);
  for(const [w,h] of views){
    const f=frameOf(w,h),{point}=cadrage(f);
    const edge=(v,t)=>point(project(chaussee(survey,v,t)).photo);
    const width=v=>edge(v,1)[0]-edge(v,0)[0];
    assert(width(400)>width(490)&&width(490)>width(550));
    let y=f.seam;
    for(let v=310;v<=552;v++){
      const [x,row]=edge(v,.9);
      assert(row<y&&row>f.seam*.80);
      assert(x>f.left&&x<f.right);
      y=row;
    }
  }
});
