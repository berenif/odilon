import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {fileURLToPath} from 'node:url';
import {sensor} from '../docs/odilon-voie.js';

test('Lorette · pierre nettoyée, relief du tympan et grille sombre',async()=>{
  const [geo,mur,ciel]=await Promise.all(['relief','mur','ciel'].map(name=>
    sharp(fileURLToPath(new URL('../docs/lumiere/'+name+'.webp',import.meta.url)))
      .removeAlpha().raw().toBuffer()));
  // Fenêtres du capteur 1440. Écarter les immeubles devant le portique
  // et derrière la tour par la portée du premier triangle rencontré.
  const mean=a=>a.reduce((s,n)=>s+n,0)/a.length;
  for(const [name,x,y,w,h,near,far,minSky] of [
    ['clocher',1620,701,58,150,136,140,96],
    ['fronton',1560,844,180,120,131,135,74],
    ['portique',1590,966,148,91,131,135,61]
  ]){
    const stone=[],ambient=[],other=[];
    for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){
      const k=3*(j*sensor.width+i);
      if(geo[k]<near||geo[k]>far)continue;
      if(geo[k+1]<=5){
        stone.push(mur[k+1]);
        ambient.push(ciel[k+1]);
      }else other.push(mur[k+1]);
    }
    assert(stone.length>3500,name);
    assert(mean(stone)>166&&mean(stone)<208,name);
    assert(mean(ambient)>minSky,name);
    if(name==='clocher')assert(mean(other)<80);
    if(name==='fronton')assert(Math.max(...ambient)-Math.min(...ambient)>60);
  }
});
