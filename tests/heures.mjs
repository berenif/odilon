// Planche horaire du vrai rendu, à pixels physiques 1:1 pour les deux
// ouvertures. Même pose, même instant de la rue et même masse d'air.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {chromium} from 'playwright';
import {conditions,Weather} from '../docs/odilon-meteo.js';
import {sun} from '../docs/odilon-soleil.js';
import {rushHour} from '../atelier/lumiere/sequences.js';

const root=new URL('../',import.meta.url),site=new URL(process.env.ODILON_SITE??'docs/',root);
const base='https://horaires.invalid/odilon/',out=new URL('dist/controle/',root);
const fixed={temperature:14,humidity:59,clouds:.22,low:.11,visibility:28500,
  speed:3.1,gust:4.7,cross:2.4,along:1.96,rate:0,snow:0,dni:null,dhi:null,code:1};
const pad=x=>String(x).padStart(2,'0');
const filename=(tag,format)=>fileURLToPath(new URL(tag+'-'+format+'.png',out));
function bulletin(at,patch={}){
  const w=new Weather(at);
  w.report={at,...fixed,...patch};
  w.water={at,stone:0,metal:0,road:0};
  return {at,light:conditions(at,w)};
}
function hours(month){
  const date=Date.UTC(2026,month-1,21);
  const first=date-sun(date).offset*3600000;
  return Array.from({length:24},(_,h)=>{
    const state=bulletin(first+h*3600000);
    assert.equal(state.light.h,h);
    return {tag:'heures/'+pad(month)+'-'+pad(h),...state};
  });
}
async function contact(month,format){
  const landscape=format==='1600x900',cols=landscape?4:6;
  const w=landscape?388:188,h=landscape?218:407,margin=8;
  const width=cols*(w+margin)+margin,height=24/cols*(h+31)+53;
  const entries=[];
  const label=(title,x,y,size,color='#e7e4d9')=>{
    const xml='<svg width="'+(width-x)+'" height="'+(size+8)+'"><text x="0" y="'+size+'" fill="'+color+'" font-family="DejaVu Sans" font-size="'+size+'">'+title+'</text></svg>';
    entries.push({input:Buffer.from(xml),left:x,top:y});
  };
  label('Rue Laffitte   /   21 '+(month===6?'juin':'décembre')+' 2026   /   Paris   /   '+format,margin,10,19);
  for(const [i,{tag}] of hours(month).entries()){
    const x=margin+(w+margin)*(i%cols),y=45+Math.floor(i/cols)*(h+31);
    const img=await sharp(filename(tag,format)).resize(w,h,{fit:'fill'}).png().toBuffer();
    entries.push({input:img,left:x,top:y});
    label(pad(i)+' h',x,y+h+2,14,'#c7cecb');
  }
  await sharp({create:{width,height,channels:3,background:'#131b1f'}}).composite(entries)
    .jpeg({quality:95,chromaSubsampling:'4:4:4'}).toFile(fileURLToPath(new URL('planche-'+pad(month)+'-'+format+'.jpg',out)));
}

const pair=new Map(),measurements=[];
const browser=await chromium.launch();
const figures=process.argv.includes('--figures');
try{
  for(const dir of ['heures','vues'])await mkdir(new URL(dir+'/',out),{recursive:true});
  for(const [width,height] of [[1600,900],[390,844]]){
    const format=width+'x'+height;
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',e=>errors.push(String(e).slice(0,200)));
    await page.route(/^https?:/,r=>{
      const url=r.request().url();
      if(!url.startsWith(base)){errors.push(url);return r.abort()}
      const path=url.slice(base.length)||'index.html';
      if(path==='presence.js')return r.fulfill({contentType:'text/javascript',body:''});
      return r.fulfill({path:fileURLToPath(new URL(path,site))});
    });
    await page.goto(base);
    await page.evaluate(async()=>{
      const {Balcony,balconyImages}=await import('./odilon-scene.js');
      const {parisView}=await import('./odilon-lumiere.js');
      const {illumination}=await import('./odilon-paris.js');
      const {Odilon}=await import('./odilon-life.js');
      const {createWorld}=await import('./odilon-world.js');
      const {randomSource}=await import('./odilon-feathers.js');
      const {frameOf}=await import('./odilon-stage.js');
      const {exposure}=await import('./odilon-eclairement.js');
      const {cadrage}=await import('./odilon-optique.js');
      const [art,city]=await Promise.all([balconyImages(),parisView()]);
      const f=frameOf(innerWidth,innerHeight),canvas=document.querySelector('#presence');
      const scene=new Balcony(canvas,art,()=>{},city);
      scene.resize(f,'ultra');
      const stamp=Date.UTC(2026,4,22,7,5),world=createWorld(stamp);
      world.seed=71129;world.mode='balcon';
      world.bird={x:-.54,z:0,site:'fer',face:1};
      const life=new Odilon(world,f,{now:()=>stamp,random:randomSource(world.seed),observe:false});
      life.check=Infinity;
      life.update(.39);
      const optics=cadrage(f);
      function patch(x,y,w,h){
        const {data}=scene.ctx.getImageData(x,y,w,h);
        let sum=0,square=0,clipped=0,lo=255,hi=0;
        for(let i=0;i<data.length;i+=4){
          const l=data[i]*.2126+data[i+1]*.7152+data[i+2]*.0722;
          lo=Math.min(lo,l);hi=Math.max(hi,l);
          sum+=l;square+=l*l;
          if(l>251)clipped++;
        }
        const mean=sum/(w*h);
        return {mean,lo,hi,sd:Math.sqrt(square/(w*h)-mean**2),clipped};
      }
      window.expose=async({light,t=51})=>{
        life.weather=light;
        life.t=t;
        const l=illumination(light,t),p=exposure(l);
        await city.request(f,l,{instant:true,t});
        if(city.status.error||city.status.coarse)throw Error(city.status.error??'Grille de secours');
        scene.draw(life,{managed:true});
        const [x,y]=optics.point([1532,577]);
        const k=f.seam/4416;
        const dome=patch(Math.round(x-136*k),Math.round(y+182*k),Math.round(250*k),Math.round(335*k));
        const roofs=patch(Math.round(x-813*k),Math.round(y+1051*k),Math.round(1212*k),Math.round(591*k));
        const n=p.homes?.reduce((s,q)=>s+(q>.1),0)??0;
        return {width:canvas.width,height:canvas.height,crop:city.status.crop,position:[x,y],dome,roofs,
          hour:l.h,altitude:l.altitude,azimuth:l.azimuth,penumbra:p.penumbra,lamps:p.lamps,rooms:n,
          direct:l.dni,diffuse:l.dhi,street:scene.street,feet:scene.pose.feet,renderer:scene.crow.renderer,
          image:canvas.toDataURL('image/png').split(',')[1]};
      };
    });
    let fixedView;
    const take=async shot=>{
      const {image,...data}=await page.evaluate(state=>window.expose(state),shot);
      assert(data.width===width&&data.height===height);
      const framing={crop:data.crop,feet:data.feet,position:data.position};
      fixedView??=framing;
      assert.deepEqual(framing,fixedView);
      assert(data.roofs.sd>2&&data.dome.sd>1&&data.dome.clipped===0,shot.tag+' '+JSON.stringify(data.dome));
      if(pair.has(shot.tag))assert.deepEqual(data.street,pair.get(shot.tag));
      else pair.set(shot.tag,data.street);
      measurements.push({tag:shot.tag,at:new Date(shot.at).toISOString(),...data});
      await writeFile(filename(shot.tag,format),Buffer.from(image,'base64'));
    };
    if(!figures)for(const month of [6,12]){
      for(const shot of hours(month)){
        await take(shot);
        if(shot.light.h%6===5)console.log(format,shot.tag);
      }
      await contact(month,format);
    }
    const noon=Date.UTC(2026,5,21,12);
    for(const shot of [
      {tag:'vues/jour',...bulletin(noon)},
      {tag:'vues/couvert',...bulletin(noon,{clouds:1,low:.85,code:3})},
      {tag:'vues/pluie',...rushHour(51)},
      {tag:'vues/nuit',...bulletin(Date.UTC(2026,9,19,20,30))}
    ])await take(shot);
    assert.deepEqual(errors,[]);
    await page.close();
  }
  const frames=measurements.filter(item=>item.tag.startsWith('heures/'));
  assert.equal(frames.length,figures?0:96);
  const report={browser:browser.version(),fixed,measurements};
  await writeFile(new URL(figures?'figures.json':'heures.json',out),JSON.stringify(report,null,2)+'\n');
  console.log(frames.length,'prises horaires ·',measurements.length-frames.length,'témoins');
}finally{await browser.close()}
