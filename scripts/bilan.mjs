// Album autonome. Garder les PNG natifs et les relevés bruts à côté de
// l'album, dont les illustrations sont des copies WebP pour la consultation.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {data} from './modules.mjs';
import {frameTimes} from './cadence.mjs';
import {checkSignals} from './feux.mjs';
import {publishPair} from './duo.mjs';

const root=new URL('../',import.meta.url),out=new URL('dist/controle/',root);
const read=name=>readFile(new URL(name,root),'utf8');
const json=async name=>JSON.parse(await readFile(new URL(name+'.json',out),'utf8'));
const durations=['standard','ultra'];
const modes=[],views={},switches=[],runs=[];
async function image(name,width=1600,quality=92){
  const input=fileURLToPath(new URL(name+'.png',out));
  const bytes=await sharp(input).resize({width,withoutEnlargement:true})
    .webp({quality,effort:4,smartSubsample:true}).toBuffer();
  return data('image/webp',bytes);
}
const {measurements,fixed,homeCircuits}=await json('heures');
const levels=await json('niveaux');
const {days,clearing}=await json('continuite/mesures');
const clouds={};
const probes=await json('../lumiere/controle-nuages');
assert.deepEqual(probes.map(p=>p.moteur),['WebGL2','Canvas 2D']);
for(const name of ['pierre','zinc','pilier','mur']){
  const rows=clouds[name]={};
  const period=['pierre','zinc'].includes(name)?probes[0].matin:probes[0].midi;
  for(const light of ['clair','ombre']){
    const bytes=await readFile(new URL('continuite/nuage-'+name+'-'+light+'.png',out));
    rows[light]={...period[light].bords[name],image:data('image/png',bytes)};
  }
}
const daysInfo=days.map(({month,dawn,dusk,same,morning,evening,noon})=>({
  month,dawn:dawn.summary,dusk:dusk.summary,same,morning,evening,noon
}));
const sum=daysInfo.flatMap(d=>[d.dawn,d.dusk]);
assert(sum.every(x=>x.halo===0&&x.clipped===0));
let machine,browser,epoch;
for(const width of [1600,390]){
  for(const mode of durations){
    const row=await json('charge/'+mode+'-'+width);
    const {initial,summary,peakPss,samples,os,emulatedPhone}=row;
    assert.equal(initial.quality.mode,mode);
    assert(summary.elapsed>=120000&&initial.screen[0]===width);
    assert.equal(emulatedPhone,width===390);
    if(mode==='ultra'){
      assert(samples.every(s=>s.detail===1&&!s.compact));
      assert(!initial.quality.fallback);
    }
    machine??=os.join(' · ');
    browser??=row.browser;
    assert.equal(machine,os.join(' · '));
    assert.equal(browser,row.browser);
    modes.push({mode,initial,summary,peakPss,emulatedPhone});
    runs.push(row);
  }
  const check=await json('charge/bascule-'+width);
  epoch??=check.standard.street-check.standard.t;
  assert.equal(check.standard.street-check.standard.t,epoch);
  assert(check.lost.quality.fallback&&!check.back.quality.fallback);
  assert.deepEqual(check.back,check.ultra);
  const name='charge/bascule-'+width+'-';
  const restored=(await readFile(new URL(name+'retour.png',out)))
    .equals(await readFile(new URL(name+'ultra.png',out)));
  switches.push({width,restored,at:check.ultra.t});
}
assert.equal(measurements.length,104);
for(const {tag,width,height,at,dome,rooms,altitude,street} of measurements){
  const key=tag.split('/')[1];
  const large=tag.startsWith('vues/');
  const entry=views[key]??={at,rooms,altitude,street};
  assert.equal(entry.at,at);
  assert.equal(entry.rooms,rooms);
  assert(rooms>=0&&rooms<=homeCircuits);
  const name=tag+'-'+width+'x'+height;
  entry[width]=await image(name,large?1600:1120,large?94:86);
  entry['stone'+width]=dome.sd;
  assert.equal(dome.clipped,0);
}
// Conserver les couleurs exactes des deux tirages sur la même grille.
// La troisième image localise l'écart maximal des trois composantes.
async function comparison(key){
  const raw={width:390,height:234,channels:3};
  const crop=path=>sharp(fileURLToPath(new URL(path+'-390x844.png',out)))
    .extract({left:0,top:610,width:raw.width,height:raw.height}).removeAlpha().raw().toBuffer();
  const encode=async rgb=>data('image/webp',await sharp(rgb,{raw}).webp({lossless:true}).toBuffer());
  const original=await crop('vues/'+key);
  const selected=levels.filter(s=>s.tag==='vues/'+key);
  assert.equal(selected.length,10);
  const pair={ultra:await encode(original)};
  for(const name of ['fond','plumage']){
    const rgb=await crop('niveaux/'+name+'-'+key);
    const mask=Buffer.alloc(rgb.length);
    let count=0;
    for(let i=0;i<rgb.length;i+=3){
      let gap=0;
      for(let j=i;j<i+3;j++)gap=Math.max(gap,Math.abs(original[j]-rgb[j]));
      if(gap)count++;
      mask.fill(Math.min(255,16*gap),i,i+3);
    }
    const wide=selected.find(s=>s.name===name&&s.width===1600);
    const tall=selected.find(s=>s.name===name&&s.width===390);
    assert.equal(count,tall.changed);
    pair[name]={standard:await encode(rgb),mask:await encode(mask),wide:wide.changed,tall:count};
  }
  return pair;
}
for(const key of ['jour','couvert','pluie','nuit'])views[key].comparison=await comparison(key);
const gestures={};
for(const name of ['perche','marche','saut','vol','absent']){
  gestures[name]={1600:await image('gestes/'+name+'-1600x900',1280),
    390:await image('gestes/'+name+'-390x844')};
}
const closeups={};
for(const m of [6,12]){
  closeups[m]={};
  for(const tag of ['est','midi','ouest','coucher--30','coucher-0','coucher-15','coucher-30','coucher-60']){
    closeups[m][tag]=await image('continuite/'+m+'-'+tag,400,99);
  }
}
const films=process.argv.includes('--pointe')?await Promise.all(['Pluie-1600x900','Pluie-390x844'].map(json)):[];
const signals=checkSignals(epoch,runs,films);
await writeFile(new URL('Signals.json',out),JSON.stringify(signals,null,2)+'\n');
if(films.length){
  // Les films sont les poses de référence. Les quatre séries de mesures
  // proviennent d'exécutions séparées, sur l'horloge de la même scène.
  const traces=runs.map(({initial,summary,missedAt,samples})=>({
    mode:initial.quality.mode,width:initial.screen[0],missedAt,expected:summary.highStrokes,
    fps:summary.fps,rows:samples.map(s=>[s.t,s.wall,s.lag])
  }));
  const records=films[0].frames.map(({cars,walking,riding,signals},i)=>({
    cars,walking,riding,signals,poses:films.map(f=>f.frames[i].pose)
  }));
  const benchmark={browser,software:runs.every(r=>r.initial.renderer.includes('SwiftShader')),traces,records};
  await publishPair({page:'pointe',values:{RAIN_DATA:benchmark},names:['Pluie-1600x900.mp4','Pluie-390x844.mp4'],
    local:'Flight.html',standalone:'Rain.html'});
}
const report={views,gestures,closeups,clouds,days:daysInfo,clearing,fixed,homeCircuits,modes,switches,browser,machine,signals};
const chart=frameTimes(runs);
await writeFile(new URL('FrameTimes.svg',out),chart);
if(process.argv.includes('--films')){
  report.films=await Promise.all(['Envol','Laffitte'].map(async name=>
    data('video/mp4',await readFile(new URL(name+'.mp4',out)))));
}
const text=await read('atelier/bilan/index.html');
const cover=await readFile(new URL('docs/mark.svg',root));
const font=await readFile(new URL('docs/vendor/inter.woff2',root));
const html=text.replace('<!--RESULTS-->',()=>JSON.stringify(report).replaceAll('<','\\u003c'))
  .replace('TRACE_SVG',data('image/svg+xml',chart))
  .replace('INTER_FONT',data('font/woff2',font)).replaceAll('MARK_SVG',data('image/svg+xml',cover))
  .replace('<!--OFL-->',await read('docs/vendor/inter-LICENSE.txt'));
await writeFile(new URL('Review.html',out),html);
console.log('dist/controle/Review.html · '+Buffer.byteLength(html)+' octets');
