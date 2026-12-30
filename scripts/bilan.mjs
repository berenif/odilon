// Album autonome. Garder les PNG natifs et les relevés bruts à côté de
// l'album, dont les illustrations sont des copies WebP pour la consultation.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {data} from './modules.mjs';

const root=new URL('../',import.meta.url),out=new URL('dist/controle/',root);
const read=name=>readFile(new URL(name,root),'utf8');
const json=async name=>JSON.parse(await readFile(new URL(name+'.json',out),'utf8'));
const durations=['auto','ultra'];
const modes=[],views={},switches=[];
async function image(name,width=1600,quality=92){
  const input=fileURLToPath(new URL(name+'.png',out));
  const bytes=await sharp(input).resize({width,withoutEnlargement:true})
    .webp({quality,effort:4,smartSubsample:true}).toBuffer();
  return data('image/webp',bytes);
}
const {measurements,fixed}=await json('heures');
const {days,clearing}=await json('continuite/mesures');
const daysInfo=days.map(({month,dawn,dusk,same,morning,evening,noon})=>({
  month,dawn:dawn.summary,dusk:dusk.summary,same,morning,evening,noon
}));
const sum=daysInfo.flatMap(d=>[d.dawn,d.dusk]);
assert(sum.every(x=>x.halo===0&&x.clipped===0));
let machine,browser;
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
  }
  const check=await json('charge/bascule-'+width);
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
  const name=tag+'-'+width+'x'+height;
  entry[width]=await image(name,large?1600:1120,large?94:86);
  entry['stone'+width]=dome.sd;
  assert.equal(dome.clipped,0);
}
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
const report={views,gestures,closeups,days:daysInfo,clearing,fixed,modes,switches,browser,machine};
if(process.argv.includes('--films')){
  report.films=await Promise.all(['Envol','Laffitte'].map(async name=>
    data('video/mp4',await readFile(new URL(name+'.mp4',out)))));
}
const text=await read('atelier/bilan/index.html');
const cover=await readFile(new URL('docs/mark.svg',root));
const font=await readFile(new URL('docs/vendor/inter.woff2',root));
const html=text.replace('<!--RESULTS-->',()=>JSON.stringify(report).replaceAll('<','\\u003c'))
  .replace('INTER_FONT',data('font/woff2',font)).replaceAll('MARK_SVG',data('image/svg+xml',cover))
  .replace('<!--OFL-->',await read('docs/vendor/inter-LICENSE.txt'));
await writeFile(new URL('Review.html',out),html);
console.log('dist/controle/Review.html · '+Buffer.byteLength(html)+' octets');
