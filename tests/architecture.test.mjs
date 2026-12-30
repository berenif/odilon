import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import sharp from 'sharp';
import {frameOf} from '../docs/odilon-stage.js';
import {cadrage} from '../atelier/cadrage/optique.js';

const path=name=>new URL('../atelier/architecture/'+name,import.meta.url);
const file=name=>readFileSync(path(name));
const data=JSON.parse(file('mesures.json'));
const survey=JSON.parse(file('../../blender/cadrage/prise.json'));
const views=['jour','est','ouest','brume','platre-jour','platre-est','platre-ouest'];
const raw=name=>sharp(file(name+'.webp')).greyscale().raw().toBuffer();

test('la ville conserve les paramètres et le décalage de la caméra approuvée',()=>{
  const {position,bearing,pitch,roll,focalPixels}=survey.camera;
  assert.deepEqual(data.camera,[...position,bearing,pitch,roll,focalPixels]);
  assert.deepEqual(data.camera,[2.859232,-12.466573,63.337188,14.85743165,.44984013,.92470897,22626.646859]);
  for(const [w,h,dx] of [[1600,900,91.6794],[390,844,85.974904]]){
    const {height,shift}=cadrage(frameOf(w,h));
    assert(Math.abs(shift-dx)<.00001);
    assert.equal(height,.961*h);
    assert.equal(data.bounds.length,14);
    for(const mark of data.bounds)
      assert(mark.error>=0&&mark.error*height/4416<2.5,mark.label);
  }
  assert.equal(data.visible.length,survey.landmarks.length);
  for(const {error,label} of data.visible)assert(error<2.5,label);
  assert.deepEqual([data.road.first,data.road.last,data.road.count],[310,552,243]);
  assert(data.road.maxError<data.road.tolerance);
  assert.equal(data.shadows.road.count,data.road.count);
  assert(data.shadows.road.maxError<1);
  assert.equal(Object.values(data.shadows.road.surfaces).reduce((a,b)=>a+b),data.road.count);
  assert.equal(data.shadows.attic.count,17);
  assert(data.shadows.attic.maxError<.001);
  const {footprint,roof,tower,survey:point}=data.shadows.church;
  assert(footprint.endsWith('245190217'));
  assert.deepEqual([roof,tower,point],[54.22,70.28,70.18]);
  assert(data.regions.attique.count>120);
});

test('les souches et paraboles de la rive est ont un appui sur la couverture',()=>{
  const {stacks,dishes,probes,minDepth}=data.shadows.supports;
  assert.equal(stacks,8);
  assert.equal(dishes,3);
  assert.equal(probes,3*stacks+dishes);
  assert(minDepth>0);
});

test('la position des surfaces et leur couleur diffuse restent stables sous les deux soleils bas',()=>{
  const {lights,identicalGeometry,maxDiffuseError,regions}=data;
  assert(identicalGeometry);
  assert(maxDiffuseError<.00001);
  const [,a,b]=lights;
  assert.deepEqual([a.elevation,b.elevation],[17.5,17.5]);
  assert.equal(a.energy,b.energy);
  assert.equal(b.azimuth-a.azimuth,70);
  for(const area of Object.values(regions)){
    assert(area.count>120);
    assert(area.reflectanceMaxError<.00001);
  }
  assert(regions.pierre.reflectanceStd>.01);
  for(const part of ['lucarne','entree','colonnes','sousBalcon'])
    assert(regions[part].direct.change>.15,part);
  for(const dir of ['brighter','darker'])assert(regions.entree.direct[dir]>.01);
  assert(Math.abs(regions.fonte.reflets.west-regions.vitrage.reflets.west)>.02);
});

test('les rendus, les passes de contrôle et leurs rapports correspondent aux deux tirages',async()=>{
  for(const name of [...views,'direct-est','direct-ouest','diffus','contours']){
    const meta=await sharp(file(name+'.webp')).metadata();
    assert.equal(meta.format,'webp');
    assert.equal(meta.width/meta.height,2.4);
    assert.deepEqual([meta.width,meta.height],views.includes(name)?data.display:data.resolution);
    assert.equal(meta.hasAlpha,name==='contours');
  }
  assert(data.display[1]<=data.render[1]);
  assert(data.resolution[1]>=1400);
  assert(data.display[1]>=1800);
});

// Une rupture au bord du cliché central formerait une arête verticale
// sur toute la hauteur. La comparer aux colonnes voisines de part et d'autre.
test('le passage du modèle aux deux extensions ne crée pas de raccord vertical',async()=>{
  const [w,h]=data.display;
  for(const name of ['jour','est','ouest','brume']){
    const gray=await raw(name);
    function edge(x){
      let sum=0;
      for(let j=x;j<gray.length;j+=w)sum+=Math.abs(gray[j]-gray[j-1]);
      return sum/h;
    }
    for(const a of [-1,1]){
      const x=Math.round(w*.5+a*.375*h);
      const nearby=Array.from({length:121},(_,i)=>edge(x+i-60)).sort((a,b)=>a-b);
      assert(Math.max(edge(x-1),edge(x),edge(x+1))<nearby[114]*1.6+1,name+' · '+x);
    }
  }
});

test('la brume atténue plus les toits de la butte que les baies proches',async()=>{
  const [w,h]=data.display;
  const [clear,fog]=await Promise.all(['jour','brume'].map(raw));
  function contrast(pixels,u,v,size){
    const x0=Math.round(w/2+(u-1656)*h/4416),y0=Math.round(v*h/4416),d=Math.round(size*h/4416);
    let sum=0,energy=0;
    for(let i=0;i<d;i++)for(let j=0;j<d;j++){
      const l=pixels[(y0+i)*w+x0+j];
      sum+=l;
      energy+=l*l;
    }
    return Math.sqrt(energy/(d*d)-(sum/(d*d))**2);
  }
  const ratio=(...args)=>contrast(fog,...args)/contrast(clear,...args);
  const west=ratio(-1464,2050,822),dormer=ratio(2500,2170,503),church=ratio(1240,2740,446);
  const hill=ratio(643,1456,464),dome=ratio(1195,821,528);
  for(const near of [west,dormer]){
    assert(near>.84&&near<1.06,near);
    assert(church<near-.05&&church>.65,church);
  }
  for(const far of [hill,dome])assert(far>.18&&far<church-.12,far);
});

test('les repères du fichier Blender suivent les montants des deux fenêtres',()=>{
  const {views,packed,est,ouest}=data.shadows;
  assert.equal(packed.length,3);
  for(const [w,h,label] of [[1600,900,'Écran · 1 600 × 900'],[390,844,'Téléphone · 390 × 844']]){
    const f=frameOf(w,h),{x,height}=cadrage(f);
    const [left,right]=views[label].map(factor=>x+height*factor);
    assert(Math.abs(f.left-left)<.001&&Math.abs(f.right-right)<.001);
  }
  assert.deepEqual(est.entrance.map(p=>p.column),[2,3,4]);
  assert.deepEqual(ouest.entrance.map(p=>p.column),[1,2,3]);
  for(const side of [est,ouest]){
    const bars=side.entrance;
    assert(bars.every((v,i)=>v.end>v.start&&(!i||v.start>bars[i-1].end)));
  }
  assert(ouest.glass.fraction-est.glass.fraction>.55);
  assert(ouest.belowBalcony.fraction-est.belowBalcony.fraction>.33);
});

test('la loupe haute définition montre la même zone dans le rendu large et en gros plan',async()=>{
  const [w,h]=data.display,{u,v,width,height,factor}=data.loupe;
  for(const name of views.filter(id=>id!=='brume')){
    const hi=sharp(file('loupe-'+name+'.webp'));
    const info=await hi.metadata();
    assert.deepEqual([info.width,info.height],[width,height]);
    const photo=sharp(file(name+'.webp'));
    const crop={left:Math.round(w*.5+(u-1656)*h/4416),top:Math.round(v*h/4416),
      width:Math.round(width*h/4416/factor),height:Math.round(height*h/4416/factor)};
    const reduce=src=>src.resize(480,364,{fit:'fill'}).greyscale().raw().toBuffer();
    const [a,b]=await Promise.all([reduce(hi),reduce(photo.extract(crop))]);
    const diff=dx=>{
      let sum=0;
      for(let i=1;i<a.length-1;i++)sum+=Math.abs(a[i]-b[i+dx]);
      return sum/a.length;
    };
    const delta=diff(0);
    assert(delta<4.2&&delta<diff(1)&&delta<diff(-1),name+' · '+delta);
  }
});
