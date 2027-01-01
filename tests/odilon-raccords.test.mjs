import test from 'node:test';
import assert from 'node:assert/strict';
import {quartier} from '../docs/odilon-quartier.js';
import {lieux,fournil} from '../docs/odilon-adresses.js';
import {timeOutside} from '../docs/odilon-paris.js';
import {foulee,jambes} from '../docs/odilon-appuis.js';
import {jambesConducteur} from '../docs/odilon-cycles.js';

const seed=71129,at=Date.parse('2026-06-17T10:42:00Z')*.001;
const sec={rain:0,snow:0,speed:0};
function traversée(mode){
  const libre=mode==='seul',loin=mode==='élan',suivi=mode==='file';
  const date=at;
  const entrees=[
    ...libre?[]:[{at:date,id:9,type:'bike',v:loin?392:412,speed:4}],
    ...suivi?[{at:date,id:27,type:'saloon',v:400,speed:4},{at:date,id:74,type:'taxi',v:387,speed:4}]:[],
    ...mode==='peloton'?[{at:date,id:204,type:'bike',v:404,speed:4.1},
      {at:date,id:210,type:'bike',v:396,speed:4.05}]:[],
    {at:date,id:101,kind:'cross',x:427.8,side:-1,dir:1,goalX:430,speed:1.35},
    ...suivi||mode==='peloton'?[{at:date+4.65,id:152,kind:'cross',x:433.4,side:-1,dir:-1,goalX:431.2,speed:1.29}]:[]
  ];
  const rue=quartier(seed,(_,m)=>entrees.filter(p=>Math.floor(p.at/60)===m));
  return t=>rue(at+t,sec).actors;
}
const trouver=(rows,id)=>rows.find(p=>p.id===id);

test('Laffitte · les deux regards pendant l’arrêt visent les vrais passants',()=>{
  const rue=traversée('file'),simple=traversée('arrêt');
  const regard=new Set(),freinages=new Map();
  let avant,sortie,reprise,unique,position;
  for(let i=1;i<=360;i++){
    const t=i/20,rows=rue(t),a=trouver(rows,9),b=trouver(simple(t),9);
    if(!a)continue;
    for(const voiture of rows.filter(p=>p.brake))if(!freinages.has(voiture.id))freinages.set(voiture.id,t);
    if(t>8&&b.speed>.21)unique??=t;
    if(avant&&a.speed>.21)reprise??=t;
    if(trouver(rows,152)?.state==='cross')sortie=t;
    if(a.speed===0){
      avant??=t;position??=a.v;
      assert.equal(a.v,position);
      const marcheur=trouver(rows,a.focusId);
      if(marcheur&&Math.abs(marcheur.u-a.u)>1.24&&Math.abs(a.headTurn)>.36&&
        Math.sign(marcheur.u-a.u)===Math.sign(a.headTurn))regard.add(marcheur.id);
      if(a.plant===1){
        const {legs}=jambesConducteur('bike',-a.pedal*2*Math.PI,a.plant,a);
        assert.equal(legs[1].foot.toe[2],0);
      }
    }
  }
  assert.deepEqual([...regard],[101,152]);
  assert.ok(reprise>sortie&&reprise>unique+1);
  assert.ok(freinages.get(9)<freinages.get(27)&&freinages.get(27)<freinages.get(74));
});

test('Laffitte · rouler en roue libre et repartir sans piétiner',()=>{
  const rue=traversée('élan');
  const a=trouver(rue(3.5),9),b=trouver(rue(8.125),9),pris=trouver(rue(10),9),c=trouver(rue(13),9);
  assert.ok(a.coasting&&b.coasting&&!c.coasting);
  assert.equal(a.pedal,b.pedal);
  assert.ok(pris.coasting&&pris.pedal>b.pedal&&pris.pedal-b.pedal<.31&&pris.speed<=b.speed+.002);
  assert.ok(b.distance-a.distance>10&&c.pedal>b.pedal);
  for(let i=4;i<=16;i+=.125){
    const rows=rue(i),p=trouver(rows,101),bike=trouver(rows,9);
    assert.ok(bike.speed>1.45&&bike.plant===0&&!bike.brake);
    if(p.state==='cross')assert.ok(bike.v+bike.half<p.v-1.3);
  }
});

test('Laffitte · le premier appui et l’arrêt en file se rejouent à toute cadence',()=>{
  const rue=traversée('peloton'),seul=traversée('seul');
  const p=trouver(rue(1.7),101);
  assert.equal(p.checkBike.id,9);
  assert.ok(p.v<trouver(seul(1.7),101).v-.18);
  const lecture=(rue,t)=>rue(t).map(p=>[p.id,p.v,p.u,p.leftFoot,p.rightFoot,p.focusId,p.headTurn,
    p.chestTurn,p.pedal,p.plant,p.speed,p.gait,p.coasting]);
  const temps=[1.25,3.8,5.25,6.45,7.7,8.35,11.28,13.4,15.85,18.43];
  const avant=temps.map(t=>lecture(rue,t));
  for(const fps of [12,25,60]){
    const relu=traversée('peloton');
    for(let i=temps.length-1;i>=0;i--){
      for(let j=7;j;j--)relu(temps[i]-j/fps);
      assert.deepEqual(lecture(relu,temps[i]),avant[i]);
    }
  }
  const file=rue(11).filter(q=>q.type==='bike');
  assert.equal(file.length,3);
  assert.ok(file.every(q=>q.speed===0&&q.plant===1));
  assert.ok(file[0].u-file[1].u>.2);
  assert.equal(file[1].focusId,file[0].id);
});

test('Laffitte · la file du boulanger avance devant une place libérée sans changer la commande',()=>{
  const passages=[];
  for(const [date,id] of [['2026-06-02T06:08:20Z',3788048984],['2026-06-30T16:25:55Z',1053601280]]){
    const rue=quartier(seed),start=Date.parse(date)*.001,meteo=timeOutside(1000*start);
    const voir=t=>trouver(rue(start+t,meteo).actors,id);
    const debut=voir(0);
    let arrive;
    for(let i=1;i<112;i++){
      const p=voir(i/8);
      assert.equal(p.blocked,0);
      assert.equal(p.exitX,debut.exitX);
      assert.equal(p.end,debut.end);
      if(Math.abs(p.v-debut.v)>.14)arrive??=i/8;
    }
    const fin=voir(14);
    if(id===1053601280){
      // La main quitte la poche à la fin du geste. L'expression du
      // regard suivant ne doit pas relever le coude entre deux poses.
      let t=14;
      while(t<20){
        const p=voir(t);
        if(p.gesture==='pocket'&&p.idlePhase>.93)break;
        t+=.125;
      }
      assert.ok(t<20);
      let avant=voir(t);
      for(let j=1;j<=6;j++){
        const p=voir(t+j/50);
        assert.equal(p.gesture,'pocket');
        assert.ok(p.expression<=avant.expression&&p.idlePhase>=avant.idlePhase);
        avant=p;
      }
      assert.equal(voir(t+.125).gesture,'look');
    }
    assert.ok(Math.abs((fin.v-debut.v)*debut.dir-1.11)<.01);
    assert.equal(fin.speed,0);
    assert.deepEqual(fin.commerce,debut.commerce);
    passages.push(arrive);
  }
  assert.ok(passages[1]>passages[0]+.5);
});

test('Laffitte · les deux vélos derrière réagissent successivement à une seconde arrivée du côté opposé',()=>{
  const entrees=[
    {at,id:9,type:'bike',v:367.75,speed:4},
    {at,id:204,type:'bike',v:359.75,speed:4.1},
    {at,id:210,type:'bike',v:351.75,speed:4.05},
    {at,id:101,kind:'cross',x:383.55,side:-1,dir:1,goalX:385.75,speed:1.35},
    {at:at+1.57,id:152,kind:'cross',x:389.15,side:1,dir:-1,goalX:386.95,speed:1.29}
  ];
  const rue=quartier(seed,(_,m)=>entrees.filter(p=>Math.floor(p.at/60)===m));
  const frein=[],depart=[],focus=new Set(),phases=new Map();
  let dernier=0;
  for(let i=8;i<152;i++){
    const t=i/8,gens=rue(at+t,sec).actors;
    if(gens.some(a=>a.state==='cross'))dernier=t;
    for(const [j,id] of [9,204,210].entries()){
      const a=trouver(gens,id);
      if(a.brake)frein[j]??=t;
      if(a.speed===0){
        if(!j&&Math.abs(a.headTurn)>.221)focus.add(a.focusId);
        if(!phases.has(id))phases.set(id,a.v);
        assert.equal(a.v,phases.get(id));
      }else if(phases.has(id))depart[j]??=t;
    }
  }
  assert.deepEqual([...focus],[101,152]);
  assert.ok(frein[0]<frein[1]&&frein[1]<frein[2]);
  assert.ok(dernier<depart[0]&&depart[0]-dernier<1.38);
  assert.ok(depart[0]<depart[1]&&depart[1]<depart[2]);
});

test('Laffitte · préparer la pédale selon le côté sans avancer la sortie du passage',()=>{
  const impulsions=[];
  for(const side of [-1,1]){
    const entrees=[
      {at,id:9,type:'bike',v:347.75,speed:4},
      {at,id:101,kind:'cross',x:385.75+side*2.2,side,dir:-side,goalX:385.75,speed:1.35}
    ];
    const rue=quartier(seed,(_,m)=>entrees.filter(p=>Math.floor(p.at/60)===m));
    let appui,sortie,reprise;
    for(let i=8*40;i<=12*40;i++){
      const t=i/40,gens=rue(at+t,sec).actors;
      const p=trouver(gens,101),a=trouver(gens,9);
      if(a.push>.35)appui??=t;
      if(p.state==='cross'){
        sortie=t;
        assert.ok(a.coasting&&a.v+a.half<p.v-1.3);
      }
      if(a.effort>.12)reprise??=t;
      const m=foulee(p),{legs}=jambes(m,.215,m.hip,m.shift,0);
      assert.ok(legs[1].foot.ankle[0]-legs[0].foot.ankle[0]>.106);
      assert.ok(legs[1].knee[0]-legs[0].knee[0]>.092);
    }
    assert.ok(appui<sortie&&sortie<reprise);
    impulsions.push(appui);
  }
  assert.ok(impulsions[1]-impulsions[0]>.27);
});

test('Laffitte · les trois pointes restent au sol jusqu’au premier élan de leur propre vélo',()=>{
  const rue=traversée('peloton');
  const appuis=new Map(),lancements=new Map(),leves=new Set();
  for(let i=10*60;i<=21*60;i++){
    for(const a of rue(i/60)){
      if(a.type!=='bike')continue;
      if(a.plant===1&&a.speed===0&&!appuis.has(a.id)){
        const {toe}=jambesConducteur('bike',-a.pedal*2*Math.PI,1,a).legs[1].foot;
        appuis.set(a.id,[a.u+toe[0]*Math.cos(a.angle)+toe[1]*Math.sin(a.angle),
          a.v-toe[0]*Math.sin(a.angle)+toe[1]*Math.cos(a.angle)]);
      }
      if(!appuis.has(a.id)||leves.has(a.id))continue;
      if(a.speed>.01&&!lancements.has(a.id))lancements.set(a.id,i);
      const {toe:[x,y,h]}=jambesConducteur('bike',-a.pedal*2*Math.PI,a.plant,a).legs[1].foot;
      if(h>.001){leves.add(a.id);continue}
      const [u,v]=appuis.get(a.id);
      assert.ok(Math.hypot(a.u+x*Math.cos(a.angle)+y*Math.sin(a.angle)-u,
        a.v-x*Math.sin(a.angle)+y*Math.cos(a.angle)-v)<.001);
    }
  }
  assert.equal(leves.size,3);
  assert.deepEqual([...lancements.keys()],[9,204,210]);
  const [un,deux,trois]=lancements.values();
  assert.ok(Math.abs((trois-deux)-(deux-un))>=4);
});

test('Laffitte · les deux clients passent entre les battants avant leur fermeture',()=>{
  const rue=quartier(seed),start=Date.parse('2026-06-02T06:08:20Z')*.001;
  const meteo=timeOutside(1000*start);
  let ouvert,sortie,entree,ferme,precedent,cache;
  const arrivees=new Set();
  for(let i=100;i<=570;i++){
    const t=i/20,{actors,facades,interieur}=rue(start+t,meteo);
    const {porte,service}=facades.find(p=>p.nom==='pain');
    assert.ok(service===0||service===1);
    if(precedent!=null)assert.ok(Math.abs(porte-precedent)<.138,'battant à '+t);
    precedent=porte;
    if(porte>.34)ouvert??=t;
    if(t>9.25&&porte<.26)ferme??=t;
    for(const p of [...actors,...interieur]){
      if(p.seuilSortie===lieux.pain.u&&p.originX===lieux.pain.v&&p.rejoin&&p.u>lieux.pain.u){
        if(p.u-lieux.pain.u>.53)cache??=t;
        if(p.u-lieux.pain.u<.28)sortie??=t;
      }
      if(p.entering&&p.exitX===lieux.pain.v&&p.u>lieux.pain.u){
        assert.ok(Math.abs(p.v-lieux.pain.v)<.48);
        const profondeur=p.u-lieux.pain.u;
        if(profondeur<.428)assert.ok(porte>.91);
        assert.ok(profondeur+.712<fournil.fond);
        entree??=t;
        if(profondeur>1.196&&porte<.15)arrivees.add(p.id);
      }
    }
  }
  assert.ok(cache<ouvert&&ouvert<sortie&&sortie<entree&&entree<ferme);
  assert.ok(arrivees.has(3456514855)&&arrivees.has(3788048984));
});

const amis=(at,busy=false)=>[
  {at,id:2363,kind:'walk',x:317.6,dir:1,group:160,index:1,speed:1.26,
    character:{curiosity:.94,sociability:.63,patience:.93},coat:0xb05240},
  {at,id:2364,kind:'walk',x:316.25,dir:1,group:160,index:0,speed:1.34,coat:0x355570},
  {at,id:154,kind:'walk',x:339.1,dir:-1,speed:1.34,coat:0x678050},
  {at,id:333,kind:'walk',x:337.6,dir:1,speed:1.15,coat:0x755978},
  ...(busy?[{at,id:82,kind:'walk',x:311.1,dir:1,speed:1.8},{at,id:81,kind:'walk',x:309.5,dir:1,speed:1.55},
    {at,id:84,kind:'walk',x:334.6,dir:-1,speed:1.23}]:[])
].map(a=>({...a,side:-1,exitX:a.dir===1?346.6:302,toDoor:true}));

test('Laffitte · les deux amis et le passant atteignent leur porte avec ou sans arrêt en vitrine',()=>{
  let loin;
  for(const foule of [false,true]){
    const entrees=amis(at,foule);
    const rue=quartier(seed,(_,m)=>entrees.filter(p=>Math.floor(p.at/60)===m));
    const fins=new Map(),tableau=[];
    let pause=0,regard=false,attente=0,amorce,sortie;
    for(let i=2;i<266;i++){
      const t=at+i/8,gens=rue(t,sec).actors;
      const a=trouver(gens,2363),b=trouver(gens,2364);
      const marcheur=trouver(gens,333);
      if(marcheur)tableau.push([marcheur.v,marcheur.u,marcheur.gait]);
      for(const p of gens)if([2363,2364,154,333].includes(p.id)){
        assert.equal(p.exitX,p.id===154?302:346.6);
        if(p.entering)fins.set(p.id,p.v);
        if(!p.vitrine)continue;
        assert.ok(!foule&&p.visited&&p.state==='walk'&&!p.turn&&!p.across);
        if(p.speed<.024){
          assert.equal(p.blocked,0);
          assert.equal(p.immobile,undefined);
          if(p.id===2363)pause++;
          if(p.id===2364)attente++;
        }
      }
      if(a?.avisVitrine)regard=true;
      if(a?.vitrine&&b?.vitrine){
        if(b.v>a.v+.89)amorce??=t;
        if(pause>0&&a.speed>.22&&b.speed<.04)sortie??=t;
      }
    }
    assert.equal(fins.size,4);
    for(const [id,x] of fins)assert.ok(Math.abs(x-(id===154?302:346.6))<.021);
    if(foule){
      assert.ok(regard&&!pause&&!attente);
      assert.deepEqual(tableau,loin);
    }else{
      assert.ok(!regard&&pause>8&&attente>pause&&sortie>amorce);
      loin=tableau;
    }
  }
});

test('Laffitte · les deux appuis du détour gardent de l’élan avant et après le fournil',()=>{
  for(const vitrine of [false,true]){
    const entrees=amis(at);
    if(!vitrine)entrees[0].character={curiosity:.13,sociability:.86,patience:.24};
    const rue=quartier(seed,(_,m)=>entrees.filter(p=>Math.floor(p.at/60)===m));
    let dernier,arret=false,ecart=0,couloir=Infinity;
    for(let i=32;i<=122;i++){
      const gens=rue(at+i/8,sec).actors;
      const a=trouver(gens,2363),b=trouver(gens,2364),autre=trouver(gens,154);
      if(dernier)ecart=Math.max(ecart,8*Math.abs(a.offset-dernier.offset));
      if(a.speed<.04)arret=true;
      if(a.v<325||!vitrine&&a.v<332.5)assert.ok(a.speed>.49);
      for(const p of [a,b])if(Math.abs(p.v-autre.v)<.28)couloir=Math.min(couloir,p.offset-autre.offset);
      dernier=a;
    }
    assert.equal(arret,vitrine);
    assert.ok(couloir>.549&&couloir<1.38);
    assert.ok(ecart<.747, String(ecart));
    assert.ok(dernier.v>329.9);
  }
});
