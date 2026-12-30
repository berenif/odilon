import {Volume} from './odilon-volumes.js';
import {materials} from './odilon-vehicules.js';
import {hash} from './odilon-vent.js';

const {paint,steel,glass,rubber,headlamp,tail,coat,boots,hair,face,bag,cloth,lining}=materials;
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

function umbrella(g){
  g.rod(steel,[.129,.134,1.11],[.129,.134,2.088],.014);
  const x=.129,y=.134;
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
function person(type,phase,pack,cover){
  const g=new Volume(),ped=type==='walk',bike=type==='bike',motor=type==='scooter';
  if(!ped)cycle(g,motor);
  const hip=ped?.917-.028*Math.cos(phase*2):bike?.894:.803;
  const lean=bike?.236:motor?.067:.024,rock=ped?.032*Math.sin(phase):.008*Math.sin(phase);
  const base=bike?-.146:ped?0:-.12;
  const shoulder=hip+(bike?.461:.513);
  g.rod(coat,[0,base,hip-(ped?.12:.033)],[rock,base+lean,shoulder],
    ped?.171:.144,.209,7);
  g.oval(coat,rock,base+lean,shoulder,.218,.154,.103);
  for(const s of [-1,1]){
    const t=phase+(s<0?Math.PI:0),c=Math.cos(t),wave=Math.sin(t);
    const x=s*(motor?.26:.107);
    const rise=Math.max(0,-wave);
    const foot=ped?[x,.326*c,.086+.137*rise*rise]:
      bike?[x,.156*c,.342+.156*wave]:[x,.162,.26];
    const d=foot[1]-base,h=hip-foot[2];
    const bend=Math.sqrt(Math.max(0,.448**2-(d*d+h*h)*.25)/(d*d+h*h));
    const knee=[x,base+.5*d+bend*h,hip-.5*h+bend*d];
    g.rod(boots,[x,base,hip],knee,.092,.073);
    g.rod(boots,knee,foot,.074,.047);
    g.oval(rubber,x,foot[1]+.049,foot[2]-.033,.062,.131,.057);
    const side=rock+s*.201,raised=cover&&s===1;
    const hand=ped?(raised?[.129,.134,1.126]:[side,.079-.249*c,hip-.052+.056*wave]):
      [s*.313,.411,1.053];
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

// La banque discrétise le mouvement des articulations, jamais le déplacement
// dans la rue. Une roue et la visière restent fixes à l'arrêt.
const bank=new Map();
export const poseIndex=a=>a.speed<.1||a.type==='scooter'?6:
  Math.round(24*(a.distance/(a.type==='walk'?1.39:4.7)+hash(a.id)))%24;
export function traveller(a,angle=poseIndex(a)){
  if(a.parked){
    if(!bank.has(a.type)){
      const g=new Volume();
      cycle(g,a.type==='scooter');
      bank.set(a.type,g.finish());
    }
    return bank.get(a.type);
  }
  const walk=a.type==='walk',cover=walk&&a.umbrella>.35;
  const pack=a.type!=='scooter'&&hash(a.id+46)<.36;
  const key=[a.type,cover,pack,angle].join('/');
  if(!bank.has(key))bank.set(key,person(a.type,angle*turn/24,pack,cover));
  return bank.get(key);
}
