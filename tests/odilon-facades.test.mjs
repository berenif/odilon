import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {facades,calendrier,jourLocal} from '../docs/odilon-adresses.js';
import {devanture,seuil,vitrines} from '../docs/odilon-devantures.js';
import {oriel,aLaFenetre,decorOriel,bois,tissu,livre,plante} from '../docs/odilon-oriels.js';
import {relief} from '../docs/odilon-relief.js';
import {streetBox} from '../docs/odilon-voie.js';
import {illumination,timeOutside} from '../docs/odilon-paris.js';
import {exposure} from '../docs/odilon-eclairement.js';

const time=Date.UTC(2026,4,22,10)/1000;
const plan=calendrier(71129,jourLocal(time));
const rue=facades(plan,time,[]).map(a=>({...a,porte:.5,store:1,wet:0,leaves:0,bins:0,
  stock:1,parcels:0,growth:.69,art:2,yearAge:2,rooms:[
    {person:'andre',lit:.93,action:'water',curtain:.05,coat:0x8e3233},
    {person:'lea',lit:.86,action:'read',curtain:.01,coat:0x186c46}
  ]}));
const [four,porche,,,galerie]=rue;
function valide(m){
  assert(m.vertices.every(Number.isFinite)&&m.normals.every(Number.isFinite));
  assert(m.faces.every((v,i)=>i%4===3||3*v<m.vertices.length));
  assert.equal(3*m.faces.length,4*m.normals.length);
  return m;
}

test('Façades · les meubles et les étoffes restent à leur adresse',()=>{
  const couleurs=new Set();
  for(const f of rue){
    const [bas,haut]=[0,1].map(i=>decorOriel(f.nom,i));
    assert.notEqual(bas.type,haut.type);
    for(const i of [0,1]){
      couleurs.add(decorOriel(f.nom,i).textile);
      const piece=fields=>valide(oriel({...f,rooms:f.rooms.map(r=>({...r,...fields}))},i));
      const jour=piece({lit:0,person:null});
      assert.equal(jour,piece({lit:1,action:'read'}));
      const meuble=m=>m.faces.some((v,j)=>j%4===3&&[bois,tissu,livre,plante].includes(v));
      assert(meuble(jour)&&!meuble(piece({vacant:true})));
    }
  }
  assert.equal(couleurs.size,2*rue.length);
});

test('Façades · les voilages passent devant les gestes sans immobiliser la personne',()=>{
  const formes=new Set();
  for(const action of ['look','close','read','water']){
    const r={...four,rooms:[{...four.rooms[0],action}]};
    const pose=valide(aLaFenetre(r,0)),suite={...r,time:time+.9};
    formes.add(pose.faces.length);
    assert.notDeepEqual(pose.vertices,aLaFenetre(suite,0).vertices);
    assert.deepEqual(pose.vertices,aLaFenetre(r,0).vertices);
    assert.equal(oriel(r,0),oriel(suite,0));
    const shut={...r,rooms:[{...r.rooms[0],curtain:1}]};
    assert.notDeepEqual(oriel(r,0).vertices,oriel(shut,0).vertices);
    assert.notDeepEqual(oriel(r,0).vertices,oriel({...r,growth:0},0).vertices);
  }
  assert(formes.size>=3);
});

test('Façades · les traces sèchent, les bacs et les paquets repartent',()=>{
  assert.equal(seuil(porche),null);
  const tas=valide(seuil({...porche,leaves:.71}));
  const pluie=valide(seuil({...porche,leaves:.71,wet:.82}));
  assert.deepEqual(pluie.vertices.slice(-tas.vertices.length),tas.vertices);
  assert.equal(tas,seuil({...porche,leaves:.71,time:time+72}));
  const bac=n=>valide(seuil({...porche,bins:n})).faces.length;
  assert.equal(bac(2),2*bac(1));
  for(let n=1;n<=3;n++)assert(devanture({...porche,parcels:n}).faces.length>
    devanture({...porche,parcels:n-1}).faces.length);
});

test('Façades · le nouveau locataire garde sa marquise après les travaux',()=>{
  const faces=[undefined,'vacant','scaffold','refit','new'].map(works=>valide(devanture({...galerie,works})));
  assert.equal(new Set(faces.map(mesh=>mesh.vertices.length)).size,5);
  assert.deepEqual(faces[4].vertices,devanture({...galerie,reopened:true}).vertices);
  assert.notDeepEqual(faces[0].vertices,devanture({...galerie,yearAge:0}).vertices);
});

// Projeter les vrais triangles contre la carte de profondeur, sans DOM.
// Les vitrines du fond sont masquées de face par le coude de la rue.
test('Façades · les chambres et les enseignes restent visibles dans le relief de la rue',async()=>{
  const {x:left,y:top,w:width,h:height}=streetBox;
  const map=await sharp(fileURLToPath(new URL('../docs/lumiere/relief.webp',import.meta.url)))
    .extract({left,top,width,height}).ensureAlpha().raw().toBuffer();
  for(let i=0;i<map.length;i+=4){
    if(!map[i+2])map[i]=0;
    map[i+2]=0;
  }
  const previous=globalThis.OffscreenCanvas;
  let buffer,pixels;
  try{
    globalThis.OffscreenCanvas=class {
      getContext(){
        return {createImageData(w,h){
          pixels=new Uint32Array(w*h);
          return {data:new Uint8ClampedArray(pixels.buffer)};
        }};
      }
    };
    buffer=relief();
  }finally{
    if(previous)globalThis.OffscreenCanvas=previous;
    else delete globalThis.OffscreenCanvas;
  }
  const weather=illumination(timeOutside(time*1000),0),p=exposure(weather);
  buffer.develop(map);buffer.save();
  const draw=faces=>{buffer.clear();vitrines(buffer,faces,map,p,weather,time)};
  draw(rue);
  const initial=pixels.slice();
  // Les deux sources d'eau teintent la pierre sans la recouvrir.
  const opacity=fields=>{
    draw(rue.map(f=>({...f,...fields})));
    const data=new Uint8Array(pixels.buffer);
    let peak=0;
    for(let i=0;i<pixels.length;i++)if(!initial[i])peak=Math.max(peak,data[4*i+3]);
    return peak;
  };
  for(const field of ['wet','splash']){
    const damp=opacity({[field]:.5}),soaked=opacity({[field]:1});
    assert(damp>0&&damp<soaked&&soaked<255,field+' · '+damp+' / '+soaked);
  }
  function change(nom,fields,min){
    draw(rue.map(a=>a.nom===nom?{...a,...fields}:a));
    let n=0;
    for(let i=0;i<pixels.length;i++)if(initial[i]!==pixels[i])n++;
    assert(n>min,nom+' · '+Object.keys(fields)+' · '+n);
  }
  for(const f of rue.slice(0,4)){
    const room=fields=>({rooms:f.rooms.map(r=>({...r,...fields}))});
    change(f.nom,room({person:null}),70);
    change(f.nom,room({lit:0}),300);
    change(f.nom,room({curtain:1}),300);
    change(f.nom,{parcels:2},100);
    change(f.nom,{bins:2},20);
  }
  change('galerie',{art:4},100);
  change('galerie',{works:'scaffold'},100);
  change('galerie',{reopened:true},100);
  change('galerie',{parcels:1},50);
  change('table',{parcels:2},100);
  change('table',{rooms:rue[5].rooms.map(r=>({...r,person:null}))},25);
  change('pain',{stock:0},100);
  change('table',{stock:0},40);
  for(const fields of [{curtain:1},{curtain:.99},{vacant:true}]){
    const closed=person=>rue.map(f=>({...f,rooms:f.rooms.map(r=>({...r,...fields,person}))}));
    draw(closed('lea'));
    const hidden=pixels.slice();
    draw(closed(null));
    assert.deepEqual(pixels,hidden);
  }
  draw(rue);
  assert.deepEqual(pixels,initial);
});
