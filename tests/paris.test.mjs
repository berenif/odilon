import test from 'node:test';
import assert from 'node:assert/strict';
import {addresses,archive,compare,current} from '../docs/controle/paris.js';
import {rooftop} from '../docs/odilon-soleil.js';
import {weatherURL} from '../docs/odilon-meteo.js';
import {bulletinAt} from './bulletins.mjs';

// Séries de test inventées. Les résultats d'archive n'utilisent pas ces valeurs.
const dni='direct_normal_irradiance_instant',dhi='diffuse_radiation_instant';
function fixtures(sat=false){
  const hourly_units={time:'unixtime',[dni]:'W/m²',[dhi]:'W/m²'};
  if(!sat)Object.assign(hourly_units,{cloud_cover:'%',cloud_cover_low:'%'});
  const hourly=Object.fromEntries(Object.keys(hourly_units).map(k=>[k,[]]));
  for(let day=2;day<=5;day++){
    const cloudy=day%2===1;
    for(let i=0;i<180;i+=sat?10:60){
      hourly.time.push(Date.UTC(2026,3,day,10,i)/1000);
      hourly[dni].push((cloudy?12:762)+(i%60?230:sat?8:0));
      hourly[dhi].push((cloudy?185:115)-(sat?6:0));
      if(!sat){
        hourly.cloud_cover.push(cloudy?90:15);
        hourly.cloud_cover_low.push(cloudy?83:1);
      }
    }
  }
  return {latitude:rooftop.lat,longitude:rooftop.lon,utc_offset_seconds:0,hourly_units,hourly};
}
test('Comparaison au toit avec la même seconde UTC, moyenne, biais et erreur absolue',async()=>{
  const results=await archive(async(url,options)=>{
    const u=new URL(url);
    assert.equal(u.searchParams.get('latitude'),String(rooftop.lat));
    assert.equal(u.searchParams.get('longitude'),String(rooftop.lon));
    assert.equal(u.searchParams.get('timezone'),'UTC');
    assert.equal(options.credentials,'omit');
    const sat=url===addresses.satellite;
    if(sat)assert.equal(u.searchParams.get('models'),'dwd_sis_europe_africa_v4');
    else assert.equal(url,addresses.forecast);
    return {ok:true,json:async()=>fixtures(sat)};
  });
  assert.equal(results.clear.episodes,2);
  assert.equal(results.clear.all.count,6);
  assert.equal(results.clear.first.length,3);
  assert.equal(results.clear.first[0].utc,'2026-04-02T10:00:00.000Z');
  assert.match(results.clear.first[0].paris,/12:00:00/);
  assert.deepEqual(results.clear.summary.dni,{scene:762,satellite:770,bias:-8,mae:8,rmse:8});
  assert.deepEqual(results.overcast.all.dhi,{scene:185,satellite:179,bias:6,mae:6,rmse:6});
});
test('Ne pas substituer de point satellite voisin, de valeur nulle ou de mauvaise unité',()=>{
  const sat=fixtures(true),model=fixtures();
  sat.hourly.time[6]+=1;
  assert.equal(compare(model,sat).clear.first[0].utc,'2026-04-04T10:00:00.000Z');
  sat.hourly[dni][36]=null;
  assert.throws(()=>compare(model,sat),/consécutives/);
  sat.hourly_units[dhi]='kWh';
  assert.throws(()=>compare(model,sat),/unités/);
  assert.throws(()=>compare({...model,utc_offset_seconds:7200},fixtures(true)),/UTC/);
  assert.throws(()=>compare({...model,latitude:45},fixtures(true)),/toit/);
  model.hourly.time.reverse();
  assert.throws(()=>compare(model,fixtures(true)),/ordonnée/);
});
test('Les erreurs de requête restent distinctes du bulletin réellement validé',async()=>{
  const t=Date.now();
  const report=await current(async(url,options)=>{
    assert.equal(url,weatherURL);
    assert.equal(options.cache,'no-store');
    return {ok:true,json:async()=>bulletinAt(t)};
  });
  assert.equal(report.source,'live');
  assert.equal(report.at,Math.floor(t/1000)*1000);
  await assert.rejects(current(async()=>({ok:true,json:async()=>bulletinAt(t-7200000)})),/bulletin/);
  await assert.rejects(archive(async()=>({ok:false,status:403})),/HTTP 403/);
});
