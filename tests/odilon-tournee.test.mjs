import test from 'node:test';
import assert from 'node:assert/strict';
import {quartier} from '../docs/odilon-quartier.js';

const graine=71129,temps={rain:0};
const vendredi=heure=>Date.parse('2026-05-22T'+heure+'+02:00')/1000;

// Agenda ordinaire du vendredi. Les fenêtres englobent les deux courses
// entières pour laisser varier l'attente au feu, à la porte et à la reprise.
function suivre(rue,de,a,nom,colis){
  const phases=[],passages=new Set(),poses={};
  let personne,annonce,berline,marcheur,scooter;
  for(let t=vendredi(de);t<vendredi(a);t+=.25){
    const vue=rue(t,temps),{actors}=vue;
    const camion=actors.find(q=>q.delivery?.resident===nom);
    if(!camion)continue;
    const livreur=actors.find(q=>q.shipment===camion.id);
    if(phases.at(-1)!==camion.service)phases.push(camion.service);
    if(livreur){
      personne??=livreur.person;
      assert.equal(livreur.person,personne);
      assert.equal(livreur.resident,nom);
      assert.equal(livreur.id,camion.courierId);
      assert.equal(camion.maneuver,'parked');
      assert(camion.speed<.01);
      if(camion.service==='outbound')assert.equal(livreur.cargo,colis);
      if(camion.service==='handoff'){
        assert(Math.abs(livreur.v-camion.delivery.door)<.02);
        poses.depot??=vue;
      }
      if(camion.service==='returning'){
        assert.equal(livreur.cargo,null);
        assert(livreur.dir>0);
      }
    }
    if(camion.maneuver==='merge'){
      assert(!livreur&&camion.service==='done');
      if(camion.speed>.2)poses.reprise??=vue;
    }
    for(const q of actors){
      if(q.type==='saloon'&&q.followVan===camion.id&&q.maneuver==='bypass-signal'&&q.signal<0)
        annonce=q.id;
      if(q.target!==camion.id||q.maneuver!=='bypass')continue;
      if(Math.abs(q.v-camion.v)<camion.half+q.half){
        assert(camion.u-q.u>camion.w+q.w+.15);
        passages.add(q.type);
        if(q.id===annonce)berline=q.id;
        if(q.id===scooter)poses.contournement??=vue;
      }
    }
    const p=actors.find(q=>q.shortcut===camion.id);
    if(!p)continue;
    if(p.state==='intent')marcheur=p.id;
    if(p.id===marcheur&&p.state==='walk'&&p.side===1)poses.trottoir??=vue;
    if(p.state!=='cross')continue;
    assert.equal(p.id,marcheur);
    assert(p.v<camion.v-camion.half);
    for(const q of actors.filter(q=>q.maneuver)){
      assert(Math.abs(q.v-p.v)>q.half+.7);
      if(q.id===berline&&q.v>p.v+q.half)poses.apresBerline??=vue;
      if(q.type==='scooter'&&q.brake&&q.speed<.05&&p.v-q.v>0&&p.v-q.v<4){
        scooter??=q.id;
        poses.traversee??=vue;
      }
    }
  }
  assert.deepEqual(phases,['en-route','unloading','outbound','handoff','returning','boarding','done']);
  assert(poses.depot&&poses.reprise);
  return {passages,poses};
}

test('Tournée · deux livraisons du vendredi, une traversée et la reprise de la file',()=>{
  const rue=quartier(graine);
  const galerie=suivre(rue,'10:31:00','10:33:00','marcel','frame');
  assert(galerie.passages.has('bike'));
  const {poses}=suivre(rue,'11:10:10','11:12:45','ines','crate');
  // La berline est déjà engagée. Le marcheur la laisse passer, le scooter
  // s'arrête puis contourne à son tour le fourgon avant la réinsertion.
  assert(poses.apresBerline&&poses.traversee&&poses.trottoir&&poses.contournement);
  assert(poses.apresBerline.time<=poses.traversee.time&&poses.traversee.time<poses.trottoir.time);
  assert(poses.trottoir.time<poses.contournement.time&&poses.contournement.time<poses.reprise.time);
  // Rouvrir pendant la traversée et revenir en arrière pendant la remise
  // restaure aussi la file, les feux et les personnes sans lien avec le colis.
  assert.deepEqual(quartier(graine)(poses.traversee.time,temps),poses.traversee);
  assert.deepEqual(rue(galerie.poses.depot.time,temps),galerie.poses.depot);
  assert.deepEqual(rue(poses.contournement.time,temps),poses.contournement);
});
