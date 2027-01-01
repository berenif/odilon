import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {avenueLife,lights} from '../docs/odilon-avenue.js';

const rush={sunrise:Date.UTC(2026,5,29,9),h:17,rain:0,snow:0};
test('Central Park · circulation et traversées séparées même sous la neige',()=>{
  for(const snow of [0,1])for(let t=0;t<144;t+=.25){
    const {list,signal}=avenueLife(t,{...rush,snow});
    assert.deepEqual(signal,lights(t+72));
    assert.ok(list.every(a=>Number.isFinite(a.u+a.v+a.z+a.angle)));
    if(signal.walk){
      assert.equal(signal.signal,'red');
      assert.ok(!list.some(a=>a.vehicle&&a.v>=11.4&&a.v<20.6));
    }
  }
});
test('Central Park · fréquentation, mouvement et accès direct',()=>{
  const a=avenueLife(52,rush);
  assert.deepEqual(a,avenueLife(52,rush));
  assert.ok(a.list.length>avenueLife(52,{...rush,h:3}).list.length);
  assert.ok(a.list.some(p=>p.kind==='bus'));
  assert.ok(a.list.some(p=>p.crossing&&Math.abs(p.u)<7));
  assert.notDeepEqual(a.list,avenueLife(52.25,rush).list);
});
test('Central Park · heure locale, changements d’heure et clés séparées',()=>{
  execFileSync(process.execPath,['--input-type=module','-e',`
    import assert from 'node:assert/strict';
    globalThis.document={documentElement:{dataset:{city:'new-york'}}};
    const {sun,zone}=await import('./docs/odilon-soleil.js');
    const {weatherURL,weatherKey}=await import('./docs/odilon-meteo.js');
    const {worldKey}=await import('./docs/odilon-world.js');
    assert.equal(zone,'America/New_York');
    assert.equal(sun(Date.UTC(2026,2,8,6)).h,1);
    assert.equal(sun(Date.UTC(2026,2,8,7)).h,3);
    assert.equal(sun(Date.UTC(2026,10,1,5)).h,1);
    assert.equal(sun(Date.UTC(2026,10,1,6)).h,1);
    assert.match(weatherURL,/longitude=-73/);
    for(const key of [weatherKey,worldKey])assert.match(key,/new-york$/);
  `]);
});

test('Central Park · concordance de la caméra avec le Z de Cycles',async()=>{
  const {default:sharp}=await import('sharp');
  const {project,camera}=await import('../docs/odilon-projection.js');
  const {fileURLToPath}=await import('node:url');
  const path=fileURLToPath(new URL('../docs/lumiere/masques.webp',import.meta.url));
  const {data,info}=await sharp(path).raw().toBuffer({resolveWithObject:true});
  assert.equal(info.width,camera.width);
  assert.equal(info.height,camera.height);
  function sample(u,v,z=0){
    const p=project(u,v,z);
    const i=info.channels*(Math.floor(p.y)*info.width+Math.floor(p.x));
    return {delta:p.depth-data.readUInt16BE(i)/100,material:data[i+2]};
  }
  for(const [u,v] of [[-5,24],[2,43],[0,16],[0,20],[-4,53],[1,60]]){
    const {delta,material}=sample(u,v);
    assert.equal(material,1);
    assert.ok(Math.abs(delta)<.11);
  }
  assert.equal(sample(-7.53,22.87,4.14).material,9);
  assert.equal(sample(-30,51,.12).material,2);
  assert.ok(Math.abs(sample(-38,61,3.275).delta)<.06);
  // Ce point au sol est derrière le mât du feu le plus proche.
  assert.ok(sample(9.27,15).delta>3.4);
});

test('Central Park · treize courses complètes et secours annuel au huitième',async()=>{
  const {default:sharp}=await import('sharp');
  const {camera}=await import('../docs/odilon-projection.js');
  const {fileURLToPath}=await import('node:url');
  const layer=name=>sharp(fileURLToPath(new URL('../docs/new-york/lumiere/'+name+'.webp',import.meta.url)));
  const {width,height}=camera;
  assert.deepEqual([width,height],[2560,1440]);
  for(const name of ['ciel','versants','mur','veille','eau','logement','circuits','relief']){
    const info=await layer(name).metadata();
    assert.deepEqual([info.width,info.height],[width,height],name);
  }
  for(let k=0;k<13;k++){
    for(let i=0;i<2;i++){
      const info=await layer('soleil-'+k+'-'+i).metadata();
      assert.deepEqual([info.width,info.height],[width,height]);
    }
  }
  const year=await layer('annee').metadata();
  assert.deepEqual([year.width,year.height],[2*width/8,13*height/8]);
  const winter=await layer('soleil-0-0').raw().toBuffer();
  const summer=await layer('soleil-12-0').raw().toBuffer();
  let changed=0;
  for(let i=0;i<winter.length;i+=3)if(winter[i]!==summer[i]||winter[i+1]!==summer[i+1])changed++;
  assert.ok(changed>width*height*.1);
});

test('Central Park · axes isométriques et échelle constante à toute profondeur',async()=>{
  const {project,camera}=await import('../docs/odilon-projection.js');
  const center=project(-12,36);
  assert.ok(Math.abs(center.x-camera.width/2)<.001);
  assert.ok(Math.abs(center.y-camera.height/2)<.001);
  for(const [x,y,z] of [[1,0,0],[0,1,0],[0,0,1]]){
    const length=(v)=>{
      const a=project(0,v),b=project(x,v+y,z);
      return Math.hypot(a.x-b.x,a.y-b.y);
    };
    assert.ok(Math.abs(length(5)-Math.sqrt(2/3)*camera.width/camera.orthoScale)<.0001);
    assert.ok(Math.abs(length(5)-length(65))<.0001);
  }
});
