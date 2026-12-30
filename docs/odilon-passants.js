import {Volume} from './odilon-volumes.js';
import {materials} from './odilon-vehicules.js';
import {hash} from './odilon-vent.js';
import {tirage} from './odilon-hasard.js';
import {smooth} from './odilon-stage.js';
import {section} from './odilon-voie.js';

const {paint,steel,glass,rubber,headlamp,tail,coat,boots,hair,face,bag,cloth,lining,fur,screen}=materials;
const turn=Math.PI*2;
function cycle(g,motor){
  const r=motor?.235:.338;
  for(const s of [-1,1]){
    const y=s*(motor?.662:.541);
    if(motor){
      g.rod(rubber,[-.068,y,r],[.068,y,r],r,r,12);
      g.rod(steel,[-.071,y,r],[.071,y,r],r*.58,r*.58,8);
    }else{
      let before=[0,y,r*2];
      for(let j=1;j<=14;j++){
        const a=turn*j/14,point=[0,y+Math.sin(a)*r,r*(1+Math.cos(a))];
        g.rod(rubber,before,point,.024,.024,3);
        before=point;
      }
    }
    const axle=[0,y,r],seat=[0,-.153,.78],crank=[0,0,.32],fork=[0,.439,.763];
    g.rod(steel,axle,s<0?seat:fork,.034);
    g.rod(paint,axle,crank,.031);
    g.rod(paint,crank,s<0?seat:fork,.029);
  }
  g.rod(paint,[0,-.153,.708],[0,.439,.763],.03);
  g.rod(steel,[0,.439,.763],[0,.408,1.049],.031);
  g.rod(rubber,[-.327,.408,1.049],[.327,.408,1.049],.022);
  g.oval(rubber,0,-.166,.81,.115,.189,.047);
  if(motor){
    g.oval(paint,0,-.332,.482,.245,.521,.226);
    g.oval(rubber,0,-.311,.707,.22,.426,.09);
    g.oval(paint,0,.532,.638,.242,.166,.411);
    g.oval(headlamp,0,.699,.913,.117,.055,.077);
    g.box(tail,0,-.804,.554,.277,.057,.091);
    g.box(steel,0,-.815,.428,.21,.03,.095);
    for(const s of [-1,1]){
      g.rod(steel,[s*.309,.433,1.021],[s*.386,.449,1.244],.013);
      g.oval(rubber,s*.391,.452,1.261,.059,.023,.042);
    }
  }else{
    g.box(tail,0,-.602,.704,.086,.073,.064);
    g.rod(rubber,[0,-.646,.697],[0,-.132,.697],.038);
  }
}

function trottinette(g){
  for(const s of [-1,1]){
    const axle=x=>[x,s*.478,.122];
    g.rod(rubber,axle(-.04),axle(.04),.122,.122,10);
    g.rod(steel,axle(-.042),axle(.042),.073,.073,8);
  }
  g.box(rubber,0,-.045,.108,.166,.829,.056);
  g.box(paint,0,-.045,.067,.148,.711,.036);
  g.rod(steel,[0,.337,.099],[0,.466,.329],.041);
  g.rod(paint,[0,.478,.122],[0,.341,1.139],.029);
  g.rod(rubber,[-.287,.341,1.139],[.287,.341,1.139],.025);
  g.box(tail,0,-.533,.216,.082,.041,.046);
  g.box(headlamp,0,.387,1.073,.081,.066,.081);
}

function umbrella(g,side=1){
  const x=.129*side,y=.134;
  g.rod(steel,[x,y,1.11],[x,y,2.088],.014);
  const tip=g.point(x,y,2.096);
  const crown=[],hem=[];
  for(let i=0;i<16;i++){
    const a=turn*i/16,c=Math.cos(a),s=Math.sin(a);
    crown.push(g.point(x+.343*c,y+.343*s,2.008+.035*c));
    hem.push(g.point(x+.589*c,y+.589*s,1.814+.065*c+.05*(i%2)));
  }
  for(let i=0;i<16;i++){
    const j=(i+1)%16,colour=i%4<2?cloth:lining;
    g.face(colour,tip,crown[i],crown[j]);
    g.face(colour,crown[i],hem[i],hem[j],crown[j]);
  }
}

// Le pied d'appui recule dans le repère du bassin. L'autre se dégage,
// le genou se plie et les bras balancent à contretemps. Un vélo impose
// la position des pieds par le pédalier, indépendamment des bras.
function person(type,phase,pack,cover,stop=false){
  const g=new Volume(),ped=type==='walk',bike=type==='bike',motor=type==='scooter';
  const kick=type==='kick';
  if(kick)trottinette(g);
  else if(!ped)cycle(g,motor);
  const hip=ped?.917-.028*Math.cos(phase*2):bike?.894:kick?1.026:.803;
  const lean=bike?.236:motor?.067:kick?.088:.024,rock=ped?.032*Math.sin(phase):.008*Math.sin(phase);
  const base=bike?-.146:ped?0:kick?-.068:-.12;
  const shoulder=hip+(bike?.461:.513);
  g.rod(coat,[0,base,hip-(ped?.12:.033)],[rock,base+lean,shoulder],
    ped?.171:.144,.209,7);
  g.oval(coat,rock,base+lean,shoulder,.218,.154,.103);
  for(const s of [-1,1]){
    const t=phase+(s<0?Math.PI:0),c=Math.cos(t),wave=Math.sin(t);
    const down=stop&&s===1;
    const x=s*(motor?.26:down?.21:kick?.044:.107);
    const rise=Math.max(0,-wave);
    const foot=ped?[x,.326*c,.086+.137*rise*rise]:
      down?[x,-.037,.091]:kick?[x,-.045+s*.175,.226]:
      bike?[x,.156*c,.342+.156*wave]:[x,.162,.26];
    const d=foot[1]-base,h=hip-foot[2];
    const bend=Math.sqrt(Math.max(0,.448**2-(d*d+h*h)*.25)/(d*d+h*h));
    const knee=[x,base+.5*d+bend*h,hip-.5*h+bend*d];
    g.rod(boots,[x,base,hip],knee,.092,.073);
    g.rod(boots,knee,foot,.074,.047);
    g.oval(rubber,x,foot[1]+.049,foot[2]-.033,.062,.131,.057);
    const side=rock+s*.201,raised=cover&&s===1;
    const hand=ped?(raised?[.129,.134,1.126]:[side,.079-.249*c,hip-.052+.056*wave]):
      kick?[s*.256,.341,1.139]:[s*.313,.411,1.053];
    const elbow=[side+s*.053,ped?(raised?.017:-.073-.123*c):.126,shoulder-.276];
    g.rod(coat,[side,base+lean,shoulder],elbow,.079,.062);
    g.rod(coat,elbow,hand,.064,.043);
    g.oval(face,...hand,.044,.04,.063,4);
  }
  const neck=base+lean+(bike?.083:.021),head=shoulder+.209;
  g.oval(face,rock,neck,head,.094,.116,.15);
  g.oval(motor?paint:hair,rock,neck-.032,head+.046,.11,.122,.129);
  if(!ped)g.oval(motor?glass:cloth,rock,neck+.012,head+.098,.134,.161,motor?.131:.088);
  if(pack){
    g.oval(bag,rock,base+lean-.185,shoulder-.161,.155,.095,.206);
    g.box(cloth,rock,base+lean-.276,shoulder-.196,.187,.013,.024);
  }
  if(cover)umbrella(g);
  return g.finish();
}

// Une foulée contient deux pas. Le talon reste au sol jusqu'à la poussée,
// puis la pointe sert de pivot. La durée d'appui est inférieure à une
// demi-foulée en course, ce qui donne deux suspensions par cycle.
function shoe(phase,stride,run,move){
  const u=phase-Math.floor(phase),contact=run?.37:.588;
  const swing=smooth(contact,1,u);
  const anchor=stride*((run?.162:.245)-u+swing)*move;
  const air=run?Math.max(0,u-contact)/(1-contact):swing;
  const rise=(run?.206:.076)*4*air*(1-air)*move;
  const pitch=move*(.256*(1-smooth(0,.085,u)+smooth(.86,1,u))
    -(run?1.103:.796)*smooth(contact*.71,contact+.061,u)*(1-smooth(contact+.12,.866,u)));
  const c=Math.cos(pitch),s=Math.sin(pitch);
  const heel=anchor-.072+.228*(pitch<0?1-c:0)-.052*s;
  const z=rise+.052*c-.228*Math.min(s,0);
  return {heel,z,toe:heel+.228*c,tip:z+.228*s};
}

function chien(g,a,hand,phase,scale){
  // La laisse suit réellement le chien entre le potelet et le promeneur.
  const dx=(section(a.dogX).centre-a.dogY-a.u)/scale,dy=(a.dogX-a.v)/scale;
  const c=Math.cos(a.angle),s=Math.sin(a.angle);
  const x=dx*c-dy*s,y=dy*c+dx*s;
  const reach=a.state==='dog',swing=reach?0:.133*Math.sin(phase*2);
  const collar=[x,y+.19,reach?.294:.4];
  const low=[(x+hand[0])*.5,(y+hand[1])*.5,(hand[2]+collar[2])*.5-.125];
  g.rod(bag,hand,low,.013,.013,3);g.rod(bag,low,collar,.013,.013,3);
  for(const u of [-1,1])for(const v of [-1,1]){
    const leg=[x+.069*u,y+.138*v,.303];
    g.rod(fur,leg,[leg[0],leg[1]+u*v*swing,.018],.043,.032,4);
  }
  g.oval(fur,x,y,.317,.123,.27,.12,5);
  g.rod(fur,[x,y-.19,.34],[x+.11*Math.sin(7*(a.time??0)),y-.373,.501],.039,.021,4);
  const head=reach?.16:.456;
  g.rod(fur,[x,y+.153,.332],[x,y+.278,head],.104,.094,5);
  g.oval(fur,x,y+.31,head,.11,.125,.11,5);
  g.oval(hair,x,y+.421,head-.027,.061,.084,.057,4);
}

// Le gabarit d'un habitué est exprimé à l'échelle de sa taille. Le moteur
// applique une seule fois le facteur taille/1,76 à tout le maillage.
function passant(a){
  const {id,person,kind,state}=a,scale=a.height/1.76,g=new Volume();
  const run=kind==='run',dog=kind==='dog',groceries=kind==='groceries';
  const phone=state==='phone',chat=state==='chat';
  const cover=a.umbrella>.35&&!phone&&!run&&!dog&&state!=='shelter';
  // Le cabas reste à droite, du côté extérieur quand deux piétons
  // se croisent. L'autre main peut tenir le parapluie.
  const handle=groceries?-1:1;
  const move=smooth(.015,.42,a.speed),stride=a.stride/scale;
  const phase=a.distance/a.stride+tirage(person,129);
  const t=phase*turn,swing=move*Math.cos(t);
  const rock=move*(.031+.105*a.arm)*Math.sin(t);
  const bounce=run?-.068*Math.cos(2*t-2.32):.024*Math.cos(2*t-3.69);
  const hip=.966+move*(bounce-(run?.073:.028));
  const lean=a.lean+(phone?.058:0),shoulder=hip+.478-lean*lean;
  const w=a.width*.5/scale,hem=hip-(run?.023:.048+.248*tirage(id,125));
  g.rod(coat,[0,0,hem],[rock,lean,shoulder],w*(run?.72:.91),w*.93,7);
  g.oval(coat,rock,lean,shoulder,w,.149,.092,5);
  for(const s of [-1,1]){
    const foot=shoe(phase+(s<0?.5:0),stride,run,move);
    const x=s*.097;
    g.rod(rubber,[x,foot.heel,foot.z],[x,foot.toe,foot.tip],.052,.052,4);
    const y=foot.heel*.69+foot.toe*.31,z=foot.z+.048;
    const d=y-.029*s*swing,h=hip-z;
    const bend=Math.sqrt(Math.max(.001,.441**2/(d*d+h*h)-.25));
    const knee=[x+.44*rock,y-.5*d+bend*h,hip-.5*h+bend*d];
    g.rod(boots,[x+rock,.029*s*swing,hip],knee,w*.416,w*.341,4);
    g.rod(boots,knee,[x,y,z],w*.348,w*.231,4);
    const raised=cover&&s===handle,load=groceries&&s===1;
    const leash=dog&&s===1,mobile=phone&&s===1,talk=chat&&s===-1;
    const drive=-a.arm*s*swing*(load||leash?.19:1);
    const side=rock+s*w;
    // Deux rotations autour de l'épaule et du coude. Le coude du coureur
    // reste fléchi à l'aller comme au retour, celui du porteur s'ouvre.
    const gesture=talk?.45+.34*Math.sin(3.21*(a.time??0)+t):0;
    const upper=raised||mobile?.29:run?2.36*drive-.37:1.75*drive-.144+gesture;
    const lower=upper+(run?1.57:mobile?1.88:talk?1.29:leash?.89:.439);
    const elbow=[side+s*(.033+.21*Math.abs(drive)),
      lean+.308*Math.sin(upper),shoulder-.308*Math.cos(upper)];
    const hand=raised?[.129*s,.134,1.126]:
      [side+s*(load?.08:mobile?-.142:.047-.166*drive),
       elbow[1]+.284*Math.sin(lower),elbow[2]-.284*Math.cos(lower)];
    g.rod(coat,[rock+s*w*.87,lean-.037*s*swing,shoulder],elbow,.079,.062,4);
    g.rod(coat,elbow,hand,.064,.043,4);
    g.oval(face,...hand,.044,.04,.063,4);
    if(load){
      const [x,y,z]=hand;
      for(const d of [-1,1])g.rod(bag,hand,[x,y+.096*d,z-.139],.013,.013,3);
      g.box(cloth,x,y,z-.291,.194,.315,.312);
      g.rod(bag,[x,y,z-.16],[x-.046,y-.166,z+.117],.049,.04,5);
    }
    if(leash)chien(g,a,hand,t,scale);
    if(mobile){
      const [x,y,z]=hand;
      g.box(rubber,x,y,z+.061,.105,.04,.17);
      g.box(screen,x,y-.023,z+.061,.091,.012,.139);
    }
  }
  const head=shoulder+.173-(phone?.066:0),neck=lean+.034+.042*tirage(person,128);
  g.oval(face,rock,neck,head,.102,.116,.14,5);
  g.oval(hair,rock,neck-.036,head+.046,.116,.129,.117,5);
  if(tirage(person,123)<.236)g.oval(hair,rock,neck-.11,head-.044,.125,.076,.157,5);
  if(tirage(id,127)<.167)g.oval(cloth,rock,neck,head+.123,.129,.149,.071,5);
  if(tirage(id,130)<.215)g.oval(cloth,rock,lean,shoulder+.047,w*.83,.147,.065,5);
  if(kind==='walk'&&tirage(id,128)<.155)g.oval(bag,rock,lean-.171,shoulder-.19,.148,.105,.212,5);
  if(cover)umbrella(g,handle);
  return g.finish();
}

// La banque discrétise le mouvement des articulations, jamais le déplacement
// dans la rue. Une roue et la visière restent fixes à l'arrêt.
const bank=new Map();
export const poseIndex=a=>a.type==='bike'&&a.pedal!=null?Math.round(a.pedal*24)%24:
  a.speed<.1||a.type==='scooter'||a.type==='kick'?6:
  Math.round(24*(a.distance/(a.type==='walk'?1.39:4.7)+hash(a.id)))%24;
export function traveller(a,angle){
  if(a.type==='walk'&&a.person!=null)return passant(a);
  if(a.parked){
    if(!bank.has(a.type)){
      const g=new Volume();
      cycle(g,a.type==='scooter');
      bank.set(a.type,g.finish());
    }
    return bank.get(a.type);
  }
  angle??=poseIndex(a);
  const walk=a.type==='walk',cover=walk&&a.umbrella>.35;
  const pack=a.type!=='scooter'&&hash(a.id+46)<.36;
  const stop=(a.type==='kick'||a.type==='bike'&&a.pedal!=null)&&a.speed<.15;
  const key=[a.type,cover,pack,angle,stop].join('/');
  if(!bank.has(key))bank.set(key,person(a.type,angle*turn/24,pack,cover,stop));
  return bank.get(key);
}
