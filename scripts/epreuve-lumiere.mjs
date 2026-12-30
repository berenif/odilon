// Tirages du moteur, sans retouche. Le jeu et l'atelier doivent être produits
// avant cette étape, ainsi que les vues de tests/lumiere.mjs --vues.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {chromium} from 'playwright';
import {worldKey,createWorld} from '../docs/odilon-world.js';
import {weatherKey} from '../docs/odilon-meteo.js';
import {zone} from '../docs/odilon-soleil.js';
import {illumination} from '../docs/odilon-paris.js';
import {cityKernel,exposure} from '../docs/odilon-eclairement.js';
import {sceneAt,sequences} from '../atelier/lumiere/sequences.js';
import {bulletinAt} from '../tests/bulletins.mjs';
import {data} from './modules.mjs';

const root=new URL('../',import.meta.url),out=new URL('dist/lumiere/',root);
const font=data('font/woff2',await readFile(new URL('docs/vendor/inter.woff2',root)));
const img=p=>'<img alt="" src="'+data('image/png',p)+'">';
const photo=async id=>sharp(await readFile(new URL('vues/'+id+'.png',out)));
const clock=new Intl.DateTimeFormat('fr-FR',{timeZone:zone,hour:'2-digit',minute:'2-digit'});
const hour=i=>clock.format(sceneAt('pluie',sequences.pluie.stops[i][0]).at).replace(':',' h ');
const browser=await chromium.launch();

// Copie du balcon en fonctionnement avec un bulletin d'essai, jamais de données du carnet.
async function cover(){
  const tick=Date.UTC(2026,8,14,18,34);
  const page=await browser.newPage({viewport:{width:1600,height:900},locale:'fr-FR'});
  const world=createWorld(tick);
  world.settings.motion='oui';
  const report={data:bulletinAt(tick,{cloud_cover:35,visibility:35000,
      direct_normal_irradiance_instant:0,diffuse_radiation_instant:0}),
    water:{at:tick,metal:.03,stone:.12,road:.36}};
  await page.context().setOffline(true);
  await page.clock.setFixedTime(tick);
  await page.addInitScript(values=>{
    for(const [k,value] of values)localStorage.setItem(k,JSON.stringify(value));
  },[[worldKey,world],[weatherKey,report]]);
  await page.goto(new URL('dist/Odilon.html',root).href);
  await page.waitForFunction(()=>window.__lhPresence?.state.ready);
  const {sleeping,station}=await page.evaluate(()=>window.__lhPresence.state);
  assert(sleeping&&station.source==='cache');
  const image=await page.locator('#presence').evaluate(el=>el.toDataURL('image/png').split(',')[1]);
  const photo=await sharp(Buffer.from(image,'base64')).resize(1600,900)
    .jpeg({quality:93,mozjpeg:true,chromaSubsampling:'4:4:4'}).toBuffer();
  await writeFile(new URL('docs/balcon.jpg',root),photo);
  await page.close();
}

async function print(file,title,detail,body,width,columns){
  const page=await browser.newPage({viewport:{width,height:720},deviceScaleFactor:1});
  await page.setContent('<!doctype html><meta charset="utf-8"><style>'+
    '@font-face{font-family:Inter;src:url('+font+');font-weight:100 900}'+
    '*{box-sizing:border-box}body{margin:0;color:#f7f0e2;background:#121b1f;font:24px Inter;padding:44px 52px 46px}'+
    'header,h2,figcaption{display:flex;align-items:baseline;gap:24px}header{justify-content:space-between;margin-bottom:32px}'+
    'h1,h2,figure,p{margin:0}h1{font:56px Georgia,serif;letter-spacing:-.9px}p,span{color:#b4c6cc}'+
    'section{display:grid;grid-template-columns:repeat('+columns+',1fr);gap:30px 24px}'+
    'img{display:block;width:100%;height:auto}figcaption{padding-top:13px;font-size:26px;font-weight:510}'+
    'figcaption b,h2{color:#f5ca91}figcaption b{font-weight:570;font-variant-numeric:tabular-nums}'+
    'figcaption span{margin-left:auto;font-size:22px}h2{border-top:1px solid #495355;font-weight:570;font-size:28px;padding-top:20px;margin:32px 0 17px}'+
    'h2 span{font-size:23px;font-weight:425}</style><header><h1>'+title+'</h1><p>'+detail+'</p></header>'+body);
  await page.evaluate(async()=>{
    await document.fonts.ready;
    await Promise.all([...document.images].map(p=>p.decode()));
  });
  assert(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
  const path=fileURLToPath(new URL(file+'.png',out));
  await page.screenshot({path,fullPage:true});
  await page.close();
  console.log(path);
}

async function evening(){
  const samples=[[0,'01-soleil','Soleil','32,9 km de visibilité'],[2,'03-averse','Averse','2,4 km de visibilité'],
    [5,'06-couchant','Soleil couchant','Zinc humide'],[6,'07-bleu','Heure bleue','Chaussée encore mouillée']];
  const views=await Promise.all(samples.map(async([i,id,label,note])=>{
    const frame=await (await photo(id)).resize(960).png().toBuffer();
    return '<figure>'+img(frame)+'<figcaption><b>'+hour(i)+'</b>'+label+'<span>'+note+'</span></figcaption></figure>';
  }));
  await print('Comparaison','Odilon · Après l’averse',
    'Rue Laffitte, Paris · 14 septembre 2026 · Reconstitution','<section>'+views.join('')+'</section>',2048,2);
}

// Seul le réservoir de la chaussée varie. Même position du soleil, même
// intensité de chaque foyer, même gabarit et même humidité pour les murs.
async function roadway(){
  const crop={height:1440,width:3456,x0:1536,w:408};
  const maps={},kernel=cityKernel(),out=[];
  for(const name of ['relief','ciel','versants','veille','logement','eau']){
    const layer=sharp(fileURLToPath(new URL('docs/lumiere/'+name+'.webp',root))).ensureAlpha();
    if(name!=='eau')layer.extract({left:crop.x0,top:0,width:crop.w,height:crop.height});
    maps[name]=await layer.raw().toBuffer();
  }
  const state=sceneAt('pluie',.88);
  assert(state.light.sunlit===0);
  for(const road of [1,.51,0]){
    const p=exposure(illumination({...state.light,road},state.t));
    const pixels=new Uint8ClampedArray(crop.w*crop.height*4);
    kernel.prepare(p);
    kernel.render(maps,p,crop,pixels,0,crop.height);
    const detail=await sharp(Buffer.from(pixels),{raw:{width:crop.w,height:crop.height,channels:4}})
      .extract({left:22,top:1167,width:364,height:273}).flatten({background:'#77667b'})
      .resize(480).png().toBuffer();
    out.push(detail);
  }
  return out;
}

async function details(){
  async function cut(names,left,top,width,height){
    return Promise.all(names.map(async name=>(await photo(name)).extract({left,top,width,height}).resize(480).png().toBuffer()));
  }
  const row=(title,comment,images,captions)=>'<h2>'+title+'<span>'+comment+'</span></h2><section>'+
    images.map((p,i)=>'<figure>'+img(p)+'<figcaption>'+captions[i]+'</figcaption></figure>').join('')+'</section>';
  const brume=await cut(['11-degage-portrait','09-brume-portrait','10-brouillard-portrait'],128,158,630,903);
  const dormer=await cut(['01-soleil','06-couchant','07-bleu'],1040,360,300,225);
  const street=await roadway();
  const body=row('La butte dans la brume','Visibilité à heure fixe · 16 h 45',brume,['45 km','3 km','600 m'])+
    row('La lucarne','La vitre garde son reflet quand la pièce s’éclaire.',dormer,[hour(0),hour(5),hour(6)])+
    row('Rue Laffitte','Même éclairage · 20 h 25',street,['Après l’averse','En cours de séchage','Chaussée sèche']);
  await print('Reperes','Odilon · Du dôme à la rue','Paris · Détails de la reconstitution',body,1592,3);
}

try{
  if(process.argv.includes('--couverture'))await cover();
  await evening();
  await details();
}finally{await browser.close()}
