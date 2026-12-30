// Préparer les vues légères et leurs contrôles à partir des rendus de Paris.
// On peut fournir un second dossier pour les passes de mesure à résolution réduite.
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';

const root=fileURLToPath(new URL('../',import.meta.url));
const src=resolve(process.argv[2]||join(root,'dist','architecture'));
const aux=resolve(process.argv[3]||src);
const detail=resolve(process.argv[4]||join(src,'loupe'));
const out=join(root,'atelier','architecture');
await mkdir(out,{recursive:true});
const load=async path=>JSON.parse(await readFile(path,'utf8'));
const checks=await load(join(aux,'mesures.json'));
const scene=await load(join(src,'scene.json'));
const shadows=await load(join(src,'ombres.json'));
const close=await load(join(detail,'scene.json'));
assert.deepEqual(scene.camera,checks.camera);
assert.deepEqual(scene.layers,checks.lights);
assert.equal(shadows.road.count,checks.road.count);
assert(shadows.road.maxError<1);
assert.equal(shadows.attic.count,17);
assert(shadows.attic.maxError<.001);
const {stacks,dishes,probes,minDepth}=shadows.supports;
assert.equal(probes,3*stacks+dishes);
assert(minDepth>0,'Une souche ou un mât ne rejoint pas la couverture');
for(const light of scene.layers.slice(1))
  assert(shadows[light.light].vector.every((n,i)=>Math.abs(n-light.vector[i])<1e-5));
for(const key of ['camera','layers','objects','materials'])assert.deepEqual(scene[key],close[key]);
const {width,height}=await sharp(join(src,'jour.png')).metadata();
assert.equal(width/height,2.4);
assert.deepEqual(scene.resolution,[width,height]);
assert.equal(scene.crop,null);
const [left,top,cw,ch]=close.crop;
const [sw,sh]=close.resolution;
assert.equal(sw/sh,2.4);
assert(sh>height);
const views=['jour','est','ouest','brume','platre-jour','platre-est','platre-ouest'];
for(const name of views){
  const input=sharp(join(src,name+'.png'));
  const info=await input.metadata();
  assert.equal(info.height,height);
  assert.equal(info.width,width);
  // Les 2 400 lignes de l'atelier gardent les deux côtés du champ optique.
  const h=Math.min(height,2400);
  const target=join(out,name+'.webp');
  const result=await input.removeAlpha().resize({height:h})
    .webp({quality:name.startsWith('platre')?91:94,effort:5,smartSubsample:true}).toFile(target);
  console.log(name,result.width,result.height,result.size);
  if(name!=='brume'){
    const zoom=sharp(join(detail,name+'.png'));
    const info=await zoom.metadata();
    assert.deepEqual([info.width,info.height],[cw,ch]);
    await zoom.removeAlpha().webp({quality:name.startsWith('platre')?90:93,effort:5,smartSubsample:true})
      .toFile(join(out,'loupe-'+name+'.webp'));
  }
}
for(const [file,channels] of [['direct-est.gray',1],['direct-ouest.gray',1],['diffus.rgb',3],['contours.rgba',4]]){
  const [width,height]=checks.resolution;
  const pixels=await readFile(join(aux,file));
  assert.equal(pixels.length,width*height*channels);
  const photo=sharp(pixels,{raw:{width,height,channels}});
  await photo.webp({quality:93,alphaQuality:96,effort:5,lossless:channels===4})
    .toFile(join(out,file.split('.')[0]+'.webp'));
}
const loupe={u:1656+(left-sw/2)*4416/sh,v:top*4416/sh,factor:sh/4416,width:cw,height:ch};
const metadata={...checks,render:[width,height],display:[2.4*Math.min(height,2400),Math.min(height,2400)],loupe,shadows};
await writeFile(join(out,'mesures.json'),JSON.stringify(metadata,null,2)+'\n');
console.log('Passages contrôlés',checks.road.count,'· Écart diffus maximal',checks.maxDiffuseError);
