import {cle,tirage} from './odilon-hasard.js';
import {feelsLike,outfitSeed,streetColours} from './shared/npc/wardrobe.js';

// Longueur sous le bassin, aisance aux épaules, cintrage, hauteur du col.
export const coupes={
  puffer:[.061,.026,1.04,.138],shell:[.127,.012,.98,.126],trench:[.374,.012,.84,.114],
  wool:[.31,.019,.96,.127],denim:[.045,.006,.98,.101],suede:[.092,.009,.91,.093],
  bomber:[.036,.02,.88,.094],work:[.154,.013,1,.086],blazer:[.136,.003,.85,.11],
  tee:[.06,0,.94,.081],stripe:[.076,.007,.98,.084],shirt:[.1,0,.9,.097],
  knit:[.043,.002,.89,.086],jumper:[.068,.016,.98,.108],cardigan:[.108,.008,.92,.084],
  hoodie:[.079,.018,1,.117],running:[.024,-.006,.85,.077]
};
const tones=[0x56352c,0x794736,0x976047,0xbc8061,0xce9473,0xe3aa88,0xeac09f,0xf1c9ad];
const hair=[0x241d21,0x312523,0x45312a,0x714939,0x9c5036,0xc79962,0x736c67,0xd4cdc1];
const accents=[0xbd6947,0x698b90,0xa43e49,0x5971a2,0xc7ad78,0x65774a,0x985e75,0xe3d5bc];
const picks=(a,n)=>a[n%a.length];
// Chaque ligne propose deux hauts, deux bas, une veste et deux paires.
const styles=[
 ['knit','stripe','jeans','tailored','denim','trainers','boots'],
 ['shirt','cardigan','tailored','wide','blazer','loafers','flats'],
 ['tee','jumper','jeans','cargo','work','workboots','trainers'],
 ['hoodie','tee','loose','joggers','bomber','trainers','running'],
 ['stripe','shirt','wide','skirt','suede','flats','boots'],
 ['jumper','knit','loose','dress','denim','boots','loafers'],
 ['cardigan','stripe','skirt','wide','blazer','loafers','sandals']
];
const lockers=new Map();
export function identite(a){
  const person=a.person??a.id,d=a.profile?.design;
  const child=(a.age??99)<18||(a.profile?.height??2)<1.49;
  const key=[person,a.resident,child,a.age,d?.cut,a.coat,a.accent,a.profile?.width].join('/');
  if(lockers.has(key))return lockers.get(key);
  const n=i=>cle(person,18700+i),r=i=>tirage(person,18700+i);
  const age=a.age??(child?6+n(8)%7:18+n(8)%61);
  const style=d?.style??picks([0,0,0,0,1,1,2,2,3,4,5,6],n(1));
  const palette=streetColours(style,n(12));
  const result={person,age,style,cut:d?.cut??picks(['bob','crop','waves','short','bun','coils','fade','tail'],n(2)),
    texture:r(3),skin:tones[d?.skin??n(4)%8],hair:hair[d?.hair??(age>62?6+n(5)%2:n(5)%6)],
    beard:child?'none':d?.beard??picks(['none','none','none','none','stubble','moustache','full'],n(6)),
    glasses:d?.glasses??r(7)<(age>56?.52:.19),torso:(r(9)-.5)*.064,
    build:a.profile?.width??.358+.145*r(10),tilt:(r(11)-.5)*.098,
    colour:a.coat??palette.coat,accent:a.accent??picks(accents,n(13)),
    dark:palette.bottom,
    winter:r(15)<.5?'wool':'puffer',hat:picks(['cap','none','none','none','beanie'],n(16)),
    bag:picks(['pack','tote','none','none','satchel'],n(17))};
  if(lockers.size>=512)lockers.delete(lockers.keys().next().value);
  lockers.set(key,result);
  return result;
}

const jobs=new Set(['luc','alma','samir','yan','pauline','abel','solene','louise','marcel','ines']);
export function tenue(a,plan,weather){
  const p=identite(a),{person,style}=p;
  const rider=['bike','kick','scooter'].includes(a.type);
  const delivery=!!a.courier||rider&&!a.resident&&a.type!=='kick'&&tirage(person,18800)<.19;
  const run=a.kind==='run'||a.activity==='run',school=a.figure==='family'||a.resident==='iris';
  const evening=a.activity==='evening'||a.resident==='chiara'&&[3,4].includes(a.leg)||a.leg>=11||a.resident==='lila'&&a.leg>=3;
  const work=a.activity==='work'||delivery||a.figure==='trade'||a.figure==='commuter'||jobs.has(a.resident);
  const activity=run?1:school?2:evening?3:work?4:0;
  const id=outfitSeed(person,plan.day,activity),r=i=>tirage(id,i);
  const warm=plan.saison==='summer',cold=plan.saison==='winter';
  const office=!evening&&work&&(a.figure==='commuter'||['yan','pauline','alma','louise'].includes(a.resident));
  const [first,second,base,other,jacket,pair,extra]=styles[style];
  const casual=plan.weekend&&!work&&!school&&!evening;
  const top=run?'running':office||evening?r(1)<.6?'shirt':'knit':
    warm?r(1)<.53?'tee':'stripe':r(1)<(casual?.42:.68)?first:second;
  let bottom=run?warm?'shorts':'leggings':office?'tailored':delivery?'cargo':
    warm&&casual&&r(2)<.33?'shorts':r(2)<.66?base:other;
  if((rider||a.ride||work&&!office)&&['dress','skirt','wide'].includes(bottom))bottom='jeans';
  const shoes=run?'running':delivery?'workboots':office||evening?'loafers':
    casual&&warm&&r(3)<.24?'sandals':r(3)<.72||extra==='sandals'&&!warm?pair:extra;
  const wet=weather.rain>.27,temp=feelsLike(weather.temperature??(cold?6:warm?24:16),weather.rain,weather.gust);
  let layer=wet?'shell':temp<10&&!run?p.winter:temp>(run?11:19)?null:
    run?'shell':office||evening?'blazer':delivery?'work':jacket;
  if((rider||a.ride)&&['wool','trench'].includes(layer))layer='puffer';
  else if(!rider&&!a.ride&&layer===jacket&&!run&&!delivery&&temp<16&&style%2===0)layer='trench';
  const head=rider?(a.type==='scooter'?'visor':'helmet'):p.cut==='bun'?'bun':
    a.profile?.design?'none':a.signature==='cap'?'cap':temp<8?'beanie':p.hat==='beanie'?'none':p.hat;
  const busy=a.cargo||a.mission||a.commerce||a.kind==='groceries'||a.kind==='dog';
  const bag=delivery&&rider?'delivery':rider?tirage(person,18801)<.38?'pack':'none':run||busy?'none':school&&p.age<18?'pack':
    a.signature==='satchel'||!a.signature&&tirage(person,679)<.14?'satchel':a.signature==='pack'?'pack':a.ride?'none':p.bag;
  const statement=style===6&&r(6)<.39;
  const inner=run?p.accent:r(4)<.41?p.colour:r(5)<.63?0xd9cbb4:p.accent;
  return {p,activity,top,bottom,shoes,layer,head,bag,inner,
    cut:layer??(bottom==='dress'?'knit':top),coat:layer?statement?p.accent:r(7)<.68?p.colour:p.dark:inner,
    scarf:!run&&!rider&&(a.signature==='scarf'&&!a.figure||temp<11&&style!==3),
    phones:!rider&&head==='none'&&!busy&&r(8)<(run?.42:.09)};
}

// Les coupes, les parements et la palette sont communs au dessin de la
// rue et aux planches du carnet. Les indices restent stables à l'export.
export const coupesCarnet=[
  // Nom, saison, longueur sous la hanche, aisance aux épaules, détail, coupe
  ['Blouson de toile','mid',.045,0,'bord','bomber'],
  ['Veste de travail','mid',.13,.008,'poche','work'],
  ['Vareuse du dimanche','mid',.09,.016,'col','denim'],
  ['Veste de cérémonie','mid',.16,-.004,'revers','blazer'],
  ['Chemise en lin','summer',.036,-.012,'col','shirt'],
  ['Tunique légère','summer',.15,-.008,'poche','tee'],
  ['Marinière','summer',.044,-.009,'rayures','stripe'],
  ['Pardessus','winter',.34,.021,'revers','wool'],
  ['Caban','winter',.19,.027,'col','wool'],
  ['Doudoune','winter',.10,.038,'bord','puffer'],
  ['Imperméable','mid',.29,.018,'capuche','shell'],
  ['Parka doublée','winter',.24,.033,'capuche','shell']
];
export function patronDuCarnet({code,outfit}){
  const cut=coupesCarnet[Math.floor(code/4)]?.[5];
  return cut?{cut,layer:outfit==='summer'?null:cut}:null;
}
export function vestiaire(p){
  return coupesCarnet.flatMap(([label,outfit,hem,ease,detail],cut)=>
    p.wardrobe.map((coat,tone)=>({code:cut*4+tone,label,coat,accent:p.accent,outfit,hem,ease,detail})));
}
export function choisirTenue(p,day,flow,usage){
  const n=day+p.person,weekend=[0,6].includes((day+4)%7);
  const feel=feelsLike(flow.temperature,flow.rain,flow.gust);
  const wet=flow.rain>.18||flow.snow>.1;
  const cut=wet?(feel<9?11:10):feel<9?7+n%3:feel>21?4+n%3:
    usage==='fete'?3:usage==='travail'?1:weekend?2:0;
  // Rotation sans répétition sur deux jours successifs. Le vert de la
  // restauratrice reste reconnaissable en hiver.
  const tone=p.i===132&&feel<9?0:n%4;
  const [label,outfit,hem,ease,detail]=coupesCarnet[cut];
  return {code:cut*4+tone,label,coat:p.wardrobe[tone],outfit,hem,ease,detail};
}
