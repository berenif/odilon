import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import sharp from 'sharp';
import {sun,rooftop} from '../docs/odilon-soleil.js';
import {Weather,conditions,readWeather} from '../docs/odilon-meteo.js';
import {axes,cadrage,optics} from '../docs/odilon-optique.js';
import {frameOf} from '../docs/odilon-stage.js';
import {illumination,timeOutside} from '../docs/odilon-paris.js';
import {opening,through,ledgeLight} from '../docs/odilon-fenetre.js';
import {cityKernel,courses,declination,exposure,transmission} from '../docs/odilon-eclairement.js';
import {region,sensor,sources} from '../docs/odilon-lumiere.js';
import {absence,createWorld,readWorld,whereabouts} from '../docs/odilon-world.js';
import {bulletinAt} from './bulletins.mjs';

const close=(a,b,tol=.000001)=>assert(Math.abs(a-b)<tol,a+' ≠ '+b);
const min=60000,day=24*60*min,rad=Math.PI/180;
const tests=[Date.UTC(2026,2,29,1),Date.UTC(2026,9,25,1),Date.UTC(2026,11,31,23)];
const unix=date=>Date.parse(date+'Z');
const summer=sun(Date.UTC(2026,5,21,12)),winter=sun(Date.UTC(2026,11,21,12));
const frame=frameOf(1600,900);
function sunny(now,t=0){
  const w=new Weather(now);
  w.report=readWeather(bulletinAt(now),now);
  return illumination(conditions(now,w),t);
}

test('Instants absolus identiques à Paris, New York, Tokyo et Honolulu',()=>{
  const entry=new URL('../docs/odilon-world.js',import.meta.url).href;
  const script="import {whereabouts,createWorld} from '"+entry+"';"+
    "import {timeOutside} from '"+new URL('../docs/odilon-paris.js',import.meta.url).href+"';"+
    'console.log(JSON.stringify('+JSON.stringify(tests)+'.flatMap(t=>[-1,0,44000000].map(n=>'+
    '[timeOutside(t+n),whereabouts(createWorld(t),t+n)]))));';
  let reference;
  for(const TZ of ['America/New_York','Asia/Tokyo','Pacific/Honolulu','Europe/Paris']){
    const result=spawnSync(process.execPath,['--input-type=module','-e',script],
      {env:{...process.env,TZ},encoding:'utf8'});
    assert.equal(result.status,0,result.stderr);
    reference??=result.stdout;
    assert.equal(result.stdout,reference,TZ);
  }
});

test('Les deux changements d’heure changent l’heure murale, le soleil continue',()=>{
  for(const [index,offset] of [[0,2],[1,1]]){
    const t=tests[index],a=sun(t-1),b=sun(t);
    assert.equal(a.offset,3-offset);
    assert.equal(b.offset,offset);
    assert.equal(b.h,1+offset);
    close(a.h,4-offset,.000001);
    for(const key of ['sunrise','noon','sunset','yearDay'])assert.equal(a[key],b[key]);
    for(const key of ['azimuth','altitude','angle','declination'])close(a[key],b[key],.00001);
    close(sun(b.sunrise).h,b.dawn);
    close(sun(b.sunset).h,b.dusk);
    assert.equal(a.phase,'nuit');
    assert.equal(b.phase,'nuit');
  }
  for(const t of [Date.UTC(2026,6,12,22),tests[2]]){
    assert.equal(sun(t).h,0);
    assert.equal(sun(t-1).yearDay,sun(t).yesterday);
    assert.notEqual(sun(t-1).yearDay,sun(t).yearDay);
  }
});

test('Les horodatages du carnet et le dortoir traversent minuit et les décalages',()=>{
  for(const t of tests){
    const before=t-17000,after=t+31000,w=createWorld(before);
    w.bond.history.push({kind:'visite',at:before-3829322});
    w.firstDay=before-2*day;
    const saved=readWorld(JSON.stringify(w),after);
    assert.deepEqual(saved.bond,w.bond);
    assert.equal(saved.saved,before);
    assert.equal(saved.firstDay,w.firstDay);
    assert.equal(whereabouts(w,before),whereabouts(w,after));
    assert.equal(absence(saved,after),48);
    assert.deepEqual(saved.bird,w.bird);
    assert.deepEqual(saved.bond,w.bond);
  }
});

test('À Paris, les deux journées suivent les éphémérides publiées pour 2026',()=>{
  // IMCCE, table de Paris en TU, passage en dixièmes de minute, crépuscule
  // civil à la minute. Durée du jour selon Time and Date. Voir les liens
  // et les conventions dans references/controle.md.
  for(const [d,month,noon,high,am,pm,length] of [
    [summer,5,11*60+52.5,64.6,3*60+4,20*60+40,16*3600+10*60+50],
    [winter,11,11*60+48.7,17.7,7*60+4,16*60+33,8*3600+14*60+50]
  ]){
    const start=Date.UTC(2026,month,21);
    close((d.noon-start)/min,noon,.1);
    close(sun(d.noon).altitude,high,.05);
    close((d.sunset-d.sunrise)/1000,length,30);
    for(const [m,direction] of [[am,1],[pm,-1]]){
      // Centre du Soleil à -6°. Encadrer la minute donnée pour Paris.
      assert((sun(start+(m-1)*min).altitude+6)*direction<0);
      assert((sun(start+(m+1)*min).altitude+6)*direction>0);
    }
  }
});

test('Solstices, ombres de 1 m et éclairement indirect à midi',()=>{
  for(const [d,altitude,m] of [[summer,64.57,.475],[winter,17.69,3.135]]){
    const l=sunny(d.noon);
    close(l.azimuth,180,.01);
    close(l.altitude,altitude,.02);
    close(1/Math.tan(l.altitude*rad),m,.004);
    close(sun(d.sunrise).altitude,-.833,.001);
    close(sun(d.sunset).altitude,-.833,.001);
    assert(d.sunrise<d.noon&&d.noon<d.sunset);
    assert(l.sunlit>.78);
    const fore=ledgeLight(l,frame);
    assert.equal(fore.direct,0);
    assert.equal(fore.sunlit,0);
    assert(fore.bounce>.29);
    assert(fore.ray[2]>0);
    close(Math.hypot(...fore.keyDirection),1);
  }
});

test('Le rayon traverse les montants, le linteau et le profil des toitures hors champ',()=>{
  const early=sunny(unix('2026-06-21T04:50:00'));
  const morning=sunny(unix('2026-06-21T06:36:00'));
  const late=sunny(unix('2026-06-21T18:41:00'));
  assert(early.altitude>7&&early.azimuth<90);
  assert.equal(through(early,0,.05,.17),0);
  assert.equal(through(morning,-.5,.04,.17),1);
  assert.equal(through(morning,opening.width/2-.012,.28,.13),0);
  assert.equal(through(morning,-.50,.41,1.42),0);
  const a=ledgeLight(morning,frame);
  const b=ledgeLight(late,frame,{x:frame.w*.5,y:frame.barY(0)});
  assert(a.direct>.9&&b.direct>.9);
  assert(a.projection[0]<0&&b.projection[0]>0);
  assert(a.keyDirection[0]>0&&b.keyDirection[0]<0);
});

test('Un nuage réduit le soleil et les reflets, élargit la pénombre et préserve le cadrage',()=>{
  const light={...sunny(unix('2026-06-21T06:36:00')),clouds:.82};
  const list=Array.from({length:360},(_,i)=>illumination(light,i)).sort((a,b)=>a.shade-b.shade);
  const a=list[0],b=list.at(-1),start=exposure(a),end=exposure(b);
  assert(start.penumbra<end.penumbra&&start.beam[0]>2*end.beam[0]);
  assert(ledgeLight(a,frame).sunlit>2*ledgeLight(b,frame).sunlit);
  assert.deepEqual(start.sun,end.sun);
  assert.deepEqual(start.camera,end.camera);
  assert.deepEqual(start.low,end.low);
  assert.deepEqual(start.high,end.high);
  assert.deepEqual(sources(start),sources(end));
});

test('La brume conserve 5 % de contraste au bout de la portée, sans coupure',()=>{
  close(transmission(3000,3000),.05);
  for(const [distance,value] of [[100,.905],[640,.528],[1800,.166]])close(transmission(distance,3000),value,.001);
  assert(transmission(1800,600)<.0002);
  assert(transmission(100,600)>.60);
  assert(transmission(1801,1800)>0);
  const light=sunny(winter.noon),p=exposure({...light,visibility:3000});
  // Les trois distances arrondies passent par le calcul réellement utilisé en ligne.
  const make=()=>new Uint8ClampedArray(12);
  const out=make(),relief=make(),ciel=make(),versants=make();
  for(const [i,d] of [100,640,1800].entries()){
    relief.set([Math.round(Math.sqrt(d)*5.45),1,255,255],i*4);
    ciel.set([125,110,101,255],i*4);
    versants.set([128,128,255,255],i*4);
  }
  const kernel=cityKernel(),crop={w:3,width:3,height:1,x0:0};
  kernel.prepare(p);
  kernel.render({relief,ciel,versants},p,crop,out,0,1);
  for(const [i,d] of [100,640,1800].entries())close(out[i*4+3]/255,transmission(d,3000),.009);
  const lamp=make();
  lamp.fill(244);
  relief[9]=30;
  p.lamps=1;
  kernel.render({relief,ciel,versants,veille:lamp},p,crop,out,0,1);
  assert(out[11]/255>transmission(1800,3000));
});

test('Même ouverture et même optique que la maquette photographique',()=>{
  const {camera,streetBearing}=JSON.parse(readFileSync(new URL('../blender/cadrage/prise.json',import.meta.url)));
  assert.equal(rooftop.altitude,camera.position[2]);
  assert.equal(rooftop.street,streetBearing);
  for(const k of ['bearing','pitch','roll','focalPixels'])assert.equal(optics[k],camera[k]);
  const {right,down,forward}=axes();
  for(const v of [right,down,forward])close(Math.hypot(...v),1);
  for(const [a,b] of [[right,down],[right,forward],[down,forward]])close(a.reduce((s,n,i)=>s+n*b[i],0),0);
  for(const size of [[1600,900],[390,844],[3440,1440],[768,1024],[320,640],[844,390]]){
    const f=frameOf(...size),r=region(f),{height,x}=cadrage(f);
    const pos=u=>x+(u-r.width/2)*height/r.height;
    assert(Math.abs(pos(r.x0)-f.left)<3*f.seam/r.height+.001);
    assert(Math.abs(pos(r.x0+r.w)-f.right)<3*f.seam/r.height+.001);
    assert.equal(height,f.seam);
  }
  assert(region(frameOf(390,844)).w<region(frame).w*.33);
});

test('la couverture en ardoise reste continue au soleil oblique de mars',async()=>{
  // À cette heure les chants des ardoises traçaient des pointillés
  // sur le mur mitoyen et sur le pan courbe de la rotonde.
  const instant=timeOutside(Date.UTC(2026,2,21,15,24));
  const p=exposure(illumination({...instant,visibility:18000,zinc:0,wet:0,rain:0,snow:0,
    road:0,clouds:.19,sunlit:1,dhi:103},9));
  assert(p.beam[0]>1);
  const kernel=cityKernel();
  kernel.prepare(p);
  for(const [name,x0,w,top,bottom] of [['pignon',1196,102,838,984],['rotonde',2152,73,674,803]]){
    const crop={...sensor,x0,w},maps={};
    for(const layer of sources(p)){
      const file=new URL('../docs/lumiere/'+layer+'.webp',import.meta.url);
      maps[layer]=await sharp(readFileSync(file)).extract({left:x0,top:0,width:w,height:sensor.height})
        .ensureAlpha().raw().toBuffer();
    }
    const row=4*w,rgba=new Uint8ClampedArray(row*sensor.height);
    kernel.render(maps,p,crop,rgba,top,bottom);
    // Seules les séries de trois points d'ardoise comptent. Le pignon
    // comprend le fond (15) et les pureaux individuels (16).
    const slate=i=>maps.relief[i]===16||(name==='pignon'&&maps.relief[i]===15);
    let count=0,dashes=0;
    for(let i=(top+1)*row+1;i<(bottom-1)*row;i+=4){
      if(!slate(i-row)||!slate(i)||!slate(i+row))continue;
      count++;
      if(Math.min(rgba[i-row],rgba[i+row])-rgba[i]>=18)dashes++;
    }
    assert(count>.85*w*(bottom-top),name);
    assert(dashes/count<.005,`${name} · ${dashes} traits isolés sur ${count} points d’ardoise`);
  }
});

test('Toits proches · seul le verre au premier plan révèle la pièce de jour',()=>{
  const kernel=cityKernel(),p=exposure(sunny(summer.noon));
  kernel.prepare(p);
  const crop={x0:0,w:3,width:3,height:1};
  const maps={
    relief:[73,28,255,255, 75,28,255,255, 73,1,255,255],
    ciel:new Uint8Array(12).fill(54),versants:new Uint8Array(12).fill(128)
  };
  const render=()=>{
    const out=new Uint8ClampedArray(12);
    kernel.render(maps,p,crop,out,0,1);
    return out;
  };
  const avant=render();
  maps.logement=new Uint8Array(12).fill(132);
  const apres=render();
  assert(apres[0]>avant[0]);
  assert.deepEqual(apres.slice(4),avant.slice(4));
});

test('Seules deux trajectoires saisonnières sont nécessaires par vue',async()=>{
  for(let k=0;k<=12;k++)for(let i=0;i<2;i++){
    const path=new URL('../docs/lumiere/soleil-'+k+'-'+i+'.webp',import.meta.url);
    const m=await sharp(readFileSync(path)).metadata();
    assert.equal(m.width,sensor.width);
    assert.equal(m.height,sensor.height);
    assert.equal(m.hasAlpha,false);
  }
  for(let i=0;i<=365;i++){
    const d=sun(summer.noon+i*day);
    const noon=exposure(sunny(d.noon));
    const {lo,hi,part}=courses(d.declination);
    close(declination(lo)*(1-part)+declination(hi)*part,d.declination);
    assert(lo>=0&&hi<=12&&hi-lo===1);
    assert.equal(sources(noon).filter(s=>s.startsWith('soleil-')).length,4);
    assert(!sources(noon).includes('veille'));
    const night=sources(exposure(sunny(d.noon+day/2)));
    assert(night.includes('veille')&&!night.includes('mur')&&!night.some(s=>s.startsWith('soleil-')));
  }
});
