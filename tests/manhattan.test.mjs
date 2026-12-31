import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {avenueLife,lights} from '../docs/odilon-avenue.js';

const rush={sunrise:Date.UTC(2026,5,29,9),h:17,rain:0,snow:0};
test('Central Park · circulation et traversées séparées même sous la neige',()=>{
  for(const snow of [0,1])for(let t=0;t<144;t+=.25){
    const {list,signal}=avenueLife(t,{...rush,snow});
    assert.deepEqual(signal,lights(t+72));
    assert.ok(list.every(a=>Number.isFinite(a.x+a.y+a.angle+a.k)&&a.k>0));
    if(signal.walk){
      assert.equal(signal.signal,'red');
      assert.ok(!list.some(a=>a.vehicle&&a.y>=743&&a.y<925));
    }
  }
});
test('Central Park · fréquentation, mouvement et accès direct',()=>{
  const a=avenueLife(52,rush);
  assert.deepEqual(a,avenueLife(52,rush));
  assert.ok(a.list.length>avenueLife(52,{...rush,h:3}).list.length);
  assert.ok(a.list.some(p=>p.kind==='bus'));
  assert.ok(a.list.some(p=>p.y>765&&p.x>300&&p.x<1100&&!p.vehicle));
  assert.notDeepEqual(a.list,avenueLife(52.25,rush).list);
});
test('Central Park · heure locale, changements d’heure et clés séparées',()=>{
  execFileSync(process.execPath,['--input-type=module','-e',`
    import assert from 'node:assert/strict';
    globalThis.document={getElementById:()=>true};
    globalThis.location={href:'https://example.org/?city=new-york'};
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
