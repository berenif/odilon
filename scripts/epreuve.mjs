// Planche de comparaison à la résolution de la loupe, sans redessiner la ville.
import {chromium} from 'playwright';
import {readFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {data} from './modules.mjs';

const root=new URL('../',import.meta.url),out=new URL('dist/architecture/',root);
const read=name=>readFile(new URL(name,root));
const {loupe}=JSON.parse(await read('atelier/architecture/mesures.json'));
const columns=[
  ['photo','Photographie','25 novembre 2010'],
  ['platre-jour','Plâtre','Jour voilé'],
  ['jour','Matières','Jour voilé'],
  ['est','Sud-est','Soleil à 17,5°'],
  ['ouest','Sud-ouest','Soleil à 17,5°']
];
const scenes=[
  [1435,2822,1480,648],
  [2751,2457,649,498]
];
const width=434;
async function strip([key,label,description]){
  const photo=key==='photo';
  const img=await read(photo?'references/rue-laffitte.jpg':'atelier/architecture/loupe-'+key+'.webp');
  const {u,v,factor}=photo?{u:0,v:0,factor:1}:loupe;
  const images=[];
  for(const [x,y,size,height] of scenes){
    const w=size*width/height;
    const rect={left:Math.round((x-w/2-u)*factor),top:Math.round((y-size/2-v)*factor),
      width:Math.round(w*factor),height:Math.round(size*factor)};
    const slice=await sharp(img).extract(rect).resize(width,height,{fit:'fill'}).png().toBuffer();
    images.push('<img src="'+data('image/png',slice)+'" alt="">');
  }
  return '<section><h2>'+label+'</h2><p>'+description+'</p>'+images.join('')+'</section>';
}
const font=data('font/woff2',await read('docs/vendor/inter.woff2'));
const icon=data('image/svg+xml',await read('docs/mark.svg'));
const content=await Promise.all(columns.map(strip));
const browser=await chromium.launch();
try{
  const page=await browser.newPage({viewport:{width:2326,height:1100}});
  await page.setContent(`<!doctype html><html lang="fr"><meta charset="utf-8">
  <style>
  @font-face{font-family:Inter;src:url("${font}");font-weight:100 900}
  *{margin:0;box-sizing:border-box}
  body{font:23px Inter,sans-serif;background:#141d21;color:#f5f0e8;padding:44px 48px 40px}
  header,footer,main{display:flex;align-items:center;justify-content:space-between}
  header{padding-bottom:32px;border-bottom:1px solid #405057}
  h1{font-size:48px;display:flex;align-items:center;gap:22px;letter-spacing:-.04em;font-weight:595}
  header p{color:#e4c39f;letter-spacing:.025em;font-size:26px;font-weight:490}
  main{padding-block:29px}
  h2{font-size:30px;font-weight:550;letter-spacing:-.026em}
  section p{color:#b3c2c6;font-size:21px;margin:6px 0 23px}
  section img{display:block;border-radius:4px}
  section img+img{margin-top:15px}
  footer{color:#b3c2c6;font-size:21px;border-top:1px solid #405057;padding-top:26px}
  </style>
  <header><h1><img src="${icon}" width="62" height="62" alt="Odilon">Rue Laffitte</h1>
    <p>02 &nbsp; / &nbsp; Architecture et matières</p></header>
  <main>${content.join('')}</main>
  <footer><span>Notre-Dame-de-Lorette et la lucarne d’angle · Même caméra pour les cinq vues</span>
    <span>Photographie de Tangopaso · Domaine public</span></footer></html>`);
  await page.evaluate(()=>document.fonts.ready);
  await mkdir(out,{recursive:true});
  await page.screenshot({path:fileURLToPath(new URL('Comparaison.png',out)),fullPage:true});
}finally{await browser.close()}
