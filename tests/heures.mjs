// Planche horaire du vrai rendu, à pixels physiques 1:1 pour les deux
// ouvertures. Même pose, même instant de la rue et même masse d'air.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {chromium} from 'playwright';
import {createHash} from 'node:crypto';
import {film} from './tirage.mjs';
import {conditions,Weather} from '../docs/odilon-meteo.js';
import {sun} from '../docs/odilon-soleil.js';
import {rushHour,sceneAt} from '../atelier/lumiere/sequences.js';
import {frameOf} from '../docs/odilon-stage.js';
import {cadrage} from '../docs/odilon-optique.js';

const root=new URL('../',import.meta.url),site=new URL(process.env.ODILON_SITE??'docs/',root);
const pilot=process.argv.includes('--pilote');
const base='https://horaires.invalid/odilon/';
const out=new URL(pilot?(process.env.ODILON_RESULTATS??'dist/pilote/apres/'):'dist/controle/',root);
const fixed={temperature:14,humidity:59,clouds:.22,low:.11,visibility:28500,
  speed:3.1,gust:4.7,cross:2.4,along:1.96,rate:0,snow:0,dni:null,dhi:null,code:1};
const pad=x=>String(x).padStart(2,'0');
const filename=(tag,format)=>fileURLToPath(new URL(tag+'-'+format+'.png',out));
// Les 1 024 cases des horaires comprennent une réserve et la lumière
// diffuse d'indice zéro. Ne compter que les circuits peints sur le capteur.
async function homeCircuits(){
  const map=await sharp(fileURLToPath(new URL('lumiere/circuits.webp',site))).removeAlpha().raw().toBuffer();
  const ids=new Set();
  for(let i=0;i<map.length;i+=3){
    const id=map[i]+256*map[i+1];
    if(id)ids.add(id);
  }
  assert(ids.size>0&&Math.max(...ids)<1024);
  return [...ids];
}
const homes=await homeCircuits();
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

const pair=new Map(),measurements=[],levels=[];
// À densité 1, comparer les pixels du même instant sans confondre
// l'adaptation des détails avec un redimensionnement de la toile.
async function compareLevels(page,tag,format,reference,shot){
  const {width,height}=shot;
  const base=await sharp(reference).removeAlpha().raw().toBuffer();
  for(const name of ['standard','fond','plumage','retour','ultra']){
    const {image,quality,street,feet}=await page.evaluate(key=>window.level(key),name);
    const pixels=Buffer.from(image,'base64');
    const {detail,...common}=street;
    const {detail:fine,...same}=shot.street;
    assert.deepEqual(common,same);
    assert.deepEqual(feet,shot.feet);
    assert.equal(fine,1);
    assert.equal(quality.mode,name==='ultra'?'ultra':'standard');
    assert.equal(quality.compact,name==='plumage');
    assert(!quality.software&&!quality.fallback);
    const full=name!=='fond'&&name!=='plumage';
    assert.equal(detail,full?1:0);
    assert.equal(quality.detail,detail);
    const result={tag,name,width,height,quality,changed:0,peak:0,box:null};
    levels.push(result);
    if(full){
      assert(reference.equals(pixels),tag+' · '+format+' · '+name);
      continue;
    }
    const rgb=await sharp(pixels).removeAlpha().raw().toBuffer();
    assert.equal(rgb.length,base.length);
    let left=width,top=height,right=0,bottom=0;
    for(let i=0;i<rgb.length;i+=3){
      const gap=Math.max(Math.abs(base[i]-rgb[i]),Math.abs(base[i+1]-rgb[i+1]),Math.abs(base[i+2]-rgb[i+2]));
      if(!gap)continue;
      const x=i/3%width,y=Math.floor(i/3/width);
      left=Math.min(x,left);right=Math.max(x,right);
      top=Math.min(y,top);bottom=Math.max(y,bottom);
      result.peak=Math.max(gap,result.peak);
      result.changed++;
    }
    if(result.changed)result.box=[left,top,right+1,bottom+1];
    if(name==='fond'&&result.changed)assert(top>height*.7&&left>width*.5,JSON.stringify(result));
    if(name==='plumage'||tag==='vues/pluie')assert(result.changed>0);
    await writeFile(filename('niveaux/'+name+'-'+tag.split('/')[1],format),pixels);
  }
}
const browser=await chromium.launch();
const figures=process.argv.includes('--figures');
const movie=process.argv.includes('--film');
const sequences=new URL('solstices/',out);
try{
  if(movie)await mkdir(sequences,{recursive:true});
  for(const dir of ['heures','vues','niveaux'])await mkdir(new URL(dir+'/',out),{recursive:true});
  for(const [width,height] of [[1600,900],[390,844]]){
    if(movie&&(width===390&&process.argv.includes('--bureau')||width===1600&&process.argv.includes('--mobile')))continue;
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
    await page.evaluate(async homes=>{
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
      // Appliquer des durées prescrites au contrôleur réel, sans avancer
      // l'oiseau, la rue ni le ciel. La cadence réelle est mesurée séparément.
      window.level=name=>{
        if(name==='standard'||name==='ultra')scene.resize(f,name);
        if(name==='fond'||name==='plumage'){
          for(let i=0;i<(name==='fond'?13:6);i++)scene.quality.observe(42,50,false,14);
        }
        if(name==='retour')for(let i=0;i<210;i++)scene.quality.observe(10,1000/60,false,8);
        scene.draw(life,{managed:true});
        return {quality:scene.status,street:scene.street,feet:scene.pose.feet,
          image:canvas.toDataURL('image/png').split(',')[1]};
      };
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
        const n=p.homes?homes.filter(id=>p.rooms*p.homes[id]>.1).length:0;
        return {width:canvas.width,height:canvas.height,crop:city.status.crop,position:[x,y],dome,roofs,
          hour:l.h,altitude:l.altitude,azimuth:l.azimuth,penumbra:p.penumbra,lamps:p.lamps,rooms:n,
          direct:l.dni,diffuse:l.dhi,street:scene.street,feet:scene.pose.feet,renderer:scene.crow.renderer,
          image:canvas.toDataURL('image/png').split(',')[1]};
      };
    },homes);
    let fixedView;
    const render=async shot=>{
      const {image,...data}=await page.evaluate(state=>window.expose(state),shot);
      assert(data.width===width&&data.height===height);
      const framing={crop:data.crop,feet:data.feet,position:data.position};
      fixedView??=framing;
      assert.deepEqual(framing,fixedView);
      assert(data.roofs.sd>2&&data.dome.sd>1&&data.dome.clipped===0,shot.tag+' '+JSON.stringify(data.dome));
      return {pixels:Buffer.from(image,'base64'),data};
    };
    if(pilot){
      // Coordonnées du cliché de référence, comme dans blender/architecture/controle.py.
      const {point}=cadrage(frameOf(width,height));
      const boxes={lorette:[860,2010,2000,3330],lucarne:[2340,1770,3120,2840],
        montmartre:[650,410,2380,1470]};
      const noon=Date.UTC(2026,5,21,12);
      for(const [tag,state] of Object.entries({
        couvert:bulletin(noon,{clouds:1,low:.85,code:3}),
        rasant:sceneAt('pluie',.77),pluie:sceneAt('pluie',.404),
        crepuscule:sceneAt('pluie',.88),nuit:sceneAt('pluie',1)
      })){
        const shot={tag,light:state.light,t:51};
        const {pixels,data}=await render(shot);
        const replay=await render(shot);
        assert(pixels.equals(replay.pixels),tag+' · prise instable');
        await writeFile(filename(tag,format),pixels);
        const crops={};
        for(const [name,[x,y,u,v]] of Object.entries(boxes)){
          const [left,top]=point([x,y]).map(Math.round);
          const [right,bottom]=point([u,v]).map(Math.round);
          // La lucarne est hors champ en portrait. Ne pas déplacer la caméra.
          if(left>=width||right<=0){crops[name]=null;continue}
          const crop={left:Math.max(0,left),top,width:Math.min(width,right)-Math.max(0,left),height:bottom-top};
          crops[name]=crop;
          await sharp(pixels).extract(crop).toFile(filename(tag+'-'+name,format));
        }
        measurements.push({tag,format,at:new Date(state.at).toISOString(),crops,...data});
      }
      assert.deepEqual(errors,[]);
      await page.close();
      continue;
    }
    if(movie){
      // Une minute civile par photogramme. Les quarante-huit heures
      // entières peuvent être confrontées aux PNG sans décoder le H.264.
      for(const month of [6,12]){
        if(month===6&&process.argv.includes('--decembre')||month===12&&process.argv.includes('--juin'))continue;
        const name=(month===6?'Juin':'Decembre')+'-'+format;
        const encoder=film(new URL(name+'.mp4',sequences),1440),series=[];
        try{
          for(const hour of hours(month)){
            for(let minute=0;minute<60;minute++){
              const {at,light}=bulletin(hour.at+minute*60000);
              const {pixels,data}=await render({tag:hour.tag+'-'+pad(minute),light});
              const {dome,roofs,altitude,lamps,rooms,street}=data;
              const checksum=minute===0?createHash('sha256').update(pixels).digest('hex'):undefined;
              series.push({at:new Date(at).toISOString(),hour:light.h,altitude,lamps,rooms,dome,roofs,
                cars:street.cars,walking:street.walking,riding:street.riding,checksum});
              await encoder.frame(pixels);
            }
            console.log(new Date().toISOString(),name,hour.tag,series.length);
          }
        }finally{await encoder.end()}
        assert.equal(series.length,1440);
        const notes={browser:browser.version(),fixed,homeCircuits:homes.length,width,height,...fixedView,series};
        await writeFile(new URL(name+'.json',sequences),JSON.stringify(notes)+'\n');
      }
      assert.deepEqual(errors,[]);
      await page.close();
      continue;
    }
    const take=async shot=>{
      const {pixels,data}=await render(shot);
      // Arriver par les premières minutes qui partagent une teinte arrondie
      // avec l'heure entière, en commençant juste avant le changement de clé.
      const gap={'heures/06-08':18,'heures/06-22':1,'heures/12-12':27,'heures/12-18':10}[shot.tag];
      if(gap){
        for(const n of [gap+1,gap])await render({tag:'approche',...bulletin(shot.at-n*60000)});
        const replay=await render(shot);
        assert(pixels.equals(replay.pixels),'Teinte héritée des minutes précédentes · '+shot.tag+' · '+format);
      }
      if(pair.has(shot.tag))assert.deepEqual(data.street,pair.get(shot.tag));
      else pair.set(shot.tag,data.street);
      measurements.push({tag:shot.tag,at:new Date(shot.at).toISOString(),...data});
      await writeFile(filename(shot.tag,format),pixels);
      if(shot.tag.startsWith('vues/'))await compareLevels(page,shot.tag,format,pixels,data);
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
  if(pilot){
    await writeFile(new URL('prises.json',out),JSON.stringify(measurements,null,2)+'\n');
    console.log(measurements.length,'prises répétées · recadrages limités au champ visible');
  }else if(!movie){
    const frames=measurements.filter(item=>item.tag.startsWith('heures/'));
    assert.equal(frames.length,figures?0:96);
    const report={browser:browser.version(),fixed,homeCircuits:homes.length,measurements};
    await writeFile(new URL(figures?'figures.json':'heures.json',out),JSON.stringify(report,null,2)+'\n');
    assert.equal(levels.length,40);
    await writeFile(new URL('niveaux.json',out),JSON.stringify(levels,null,2)+'\n');
    console.log(frames.length,'prises horaires ·',measurements.length-frames.length,'témoins');
  }
}finally{await browser.close()}
