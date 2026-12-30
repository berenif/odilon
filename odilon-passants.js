import {Volume} from './odilon-volumes.js';
import {materials} from './odilon-vehicules.js';
import {hash} from './odilon-vent.js';
import {tirage} from './odilon-hasard.js';
import {clamp,mix,smooth} from './odilon-stage.js';
import {section} from './odilon-voie.js';
import {foulee,jambes} from './odilon-appuis.js';
import {repos,viser} from './odilon-attente.js';
import {cibleGant} from './odilon-gant.js';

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

function umbrella(g,side=1,hunch=0,ouvert=1){
  const x=(.129+.164*(1-ouvert))*side,y=.134+.144*(1-ouvert);
  const rayon=.089+.911*ouvert;
  g.rod(steel,[x,y,1.11],[x,y,2.088],.014);
  const tip=g.point(x,y,2.096);
  const crown=[],hem=[];
  for(let i=0;i<16;i++){
    const a=turn*i/16,c=Math.cos(a),s=Math.sin(a);
    crown.push(g.point(x+rayon*.343*c,y+rayon*.343*s,1.741+ouvert*(.267+.035*c-.06*hunch*s)));
    hem.push(g.point(x+rayon*.589*c,y+rayon*.589*s,1.473+ouvert*(.341+.065*c+.05*(i%2)-.119*hunch*s)));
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

// L'arête inférieure garde le contact sur toute la largeur de la semelle.
function bottine(g,{heel,toe,yaw,pitch}){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const a=Math.sin(pitch),b=Math.cos(pitch);
  const point=([x,y,z],large,h)=>g.point(x+c*large-s*a*h,y-s*large-c*a*h,z+b*h);
  const talon=[point(heel,-.049,0),point(heel,.049,0),point(heel,.046,.117),point(heel,-.046,.117)];
  const bout=[point(toe,-.059,0),point(toe,.059,0),point(toe,.044,.067),point(toe,-.044,.067)];
  g.join(talon,bout,rubber);
  g.face(rubber,...talon);g.face(rubber,...bout);
}

function chien(g,a,hand,phase,scale){
  // La laisse suit réellement le chien entre le potelet et le promeneur.
  const dx=(section(a.dogX).centre-a.dogY-a.u)/scale,dy=(a.dogX-a.v)/scale;
  const c=Math.cos(a.angle),s=Math.sin(a.angle);
  const x=dx*c-dy*s,y=dy*c+dx*s;
  const pull=a.gesture==='pull'?(a.expression??1):0;
  const reach=a.state==='dog',swing=reach?0:.133*Math.sin(phase*2);
  const collar=[x,y+.19,(reach?.294:.4)+.04*pull];
  const low=[(x+hand[0])*.5,(y+hand[1])*.5,(hand[2]+collar[2])*.5-.125*(1-pull)];
  g.rod(bag,hand,low,.013,.013,3);g.rod(bag,low,collar,.013,.013,3);
  for(const u of [-1,1])for(const v of [-1,1]){
    const leg=[x+.069*u,y+.138*v,.303];
    g.rod(fur,leg,[leg[0],leg[1]+u*v*swing,.018],.043,.032,4);
  }
  g.oval(fur,x,y,.317,.123,.27,.12,5);
  g.rod(fur,[x,y-.19,.34],[x+.11*Math.sin(7*(a.time??0)),y-.373,.501],.039,.021,4);
  const head=mix(reach?.164+.027*Math.sin(6.6*(a.time??0)):.456,.549,pull);
  const turn=(x<0?1:-1)*pull+(reach?.36*Math.sin(3.9*(a.time??0))*(1-pull):0);
  g.rod(fur,[x,y+.153,.332],[x+.094*turn,y+.278,head],.104,.094,5);
  g.oval(fur,x+.094*turn,y+.31,head,.11,.125,.11,5);
  g.oval(hair,x+.205*turn,y+.421-.124*pull,head-.027,.061,.084,.057,4);
  g.rod(cloth,[x-.085,collar[1],collar[2]],[x+.085,collar[1],collar[2]],.071,.071,4);
}

// Une main reste disponible pour la laisse ou le parapluie. Les fleurs
// s'ouvrent au-dessus du poignet, le cabas pend à ses deux anses.
function provisions(g,cargo,[x,y,z]){
  if(cargo==='luggage'){
    for(const d of [-1,1]){
      g.rod(steel,[x,y+d*.067,z],[x,y+d*.067,z-.11],.016);
      g.oval(rubber,x,y+d*.181,z-.496,.054,.042,.044);
    }
    g.rod(rubber,[x,y-.079,z],[x,y+.079,z],.024);
    g.box(bag,x,y,z-.292,.213,.485,.391);
    g.box(cloth,x+.109,y,z-.29,.028,.384,.247);
    g.box(lining,x+.13,y-.045,z-.24,.018,.013,.124);
  }else if(cargo==='flowers'){
    g.rod(bag,[x,y-.068,z-.198],[x+.052,y+.136,z+.282],.023,.113,5);
    g.rod(lining,[x,y,z],[x+.045,y+.113,z+.241],.032,.142,5);
    for(let i=-1;i<=1;i++){
      const tip=[x+.051+.112*i,y+.168-.057*i,z+.386-.074*Math.abs(i)];
      g.rod(bag,[x+.041,y+.106,z+.201],tip,.021,.036,3);
      g.oval(fur,...tip,.084,.085,.084,4);
    }
  }else if(cargo==='bread'){
    // Deux baguettes sous le bras, dont une dépasse du sachet de papier.
    for(const s of [-1,1])g.rod(fur,[x+.046*s,y-.162,z-.215],
      [x+.072*s,y+.232,z+.479+.056*s],.046,.037,5);
    g.rod(bag,[x,y-.156,z-.237],[x,y+.077,z+.184],.083,.119,5);
  }else{
    for(const d of [-1,1])g.rod(bag,[x,y,z],[x,y+.096*d,z-.139],.013,.013,3);
    g.box(cloth,x,y,z-.291,.194,.315,.312);
    g.rod(fur,[x,y,z-.16],[x-.046,y-.166,z+.117],.049,.04,5);
  }
}

// Les mains saisissent les côtés au même niveau, même pendant le pas.
function colis(g,cargo,x,y,z){
  if(cargo==='frame'){
    for(const s of [-1,1]){
      g.box(bag,x+s*.251,y,z+.107,.044,.055,.636);
      g.box(bag,x,y,z+.107+s*.296,.498,.055,.044);
    }
    g.box(lining,x,y,z+.107,.463,.019,.556);
    g.box(cloth,x,y+.012,z+.107,.358,.012,.437);
  }else if(cargo==='crate'){
    g.box(bag,x,y,z,.523,.324,.237);
    for(const s of [-1,1]){
      g.box(fur,x,y,z+.089*s,.549,.353,.054);
      g.box(bag,x+.169*s,y,z+.132,.042,.087,.08);
    }
  }else{
    g.box(bag,x,y,z,.532,.336,.212);
    g.box(fur,x-.039,y+.014,z+.193,.394,.306,.174);
    g.box(lining,x-.021,y,z,.05,.342,.216);
    g.box(cloth,x+.013,y+.014,z+.193,.036,.311,.18);
  }
}

// Flexion et écartement sont deux rotations du segment. Lever le bras
// n'allonge ni l'humérus ni l'avant-bras, même à mi-chemin du salut.
function joint([x,y,z],length,pitch,spread){
  const r=length*Math.cos(spread);
  return [x+length*Math.sin(spread),y+r*Math.sin(pitch),z-r*Math.cos(pitch)];
}

// Même articulation pour le cadenas et le fruit. Le coude se replie
// vers l'extérieur quand la main se rapproche du buste.
function atteindre(root,tip,s,pole,poids=1){
  const delta=tip.map((v,i)=>v-root[i]),d=Math.hypot(...delta)||.001;
  const u=delta.map(v=>v/d),r=clamp(d,.051,.5919);
  const x=(r*r+.308*.308-.284*.284)/(2*r),h=Math.sqrt(.308*.308-x*x);
  const axis=[.55*s,-.18,-.71];
  if(pole)for(let i=0;i<3;i++)axis[i]=mix((pole[i]-root[i])/.308,axis[i],poids);
  const dot=axis.reduce((sum,v,i)=>sum+u[i]*v,0);
  const normal=axis.map((v,i)=>v-u[i]*dot),length=Math.hypot(...normal)||1;
  return [root.map((v,i)=>v+x*u[i]+h*normal[i]/length),root.map((v,i)=>v+r*u[i])];
}

function pomme(a,scale){
  const dx=(section(a.fruitX).centre-a.fruitY-a.u)/scale,dy=(a.fruitX-a.v)/scale;
  const c=Math.cos(a.angle),s=Math.sin(a.angle);
  return [dx*c-dy*s,dy*c+dx*s,a.fruitZ/scale];
}

function accessoire(g,signature,head,body){
  const {x,y,z,dx,dy}=head,{rock,lean,w,shoulder,hip,flow,bagY,bagZ}=body;
  switch(signature){
    case 'bun':
      g.oval(cloth,x-.079*dx,y-.079*dy,z+.116,.099,.098,.041,5);
      g.oval(hair,x-.091*dx,y-.091*dy,z+.145,.091,.092,.096,5);
      break;
    case 'hat':
      g.oval(lining,x,y,z+.083,.231,.225,.029,8);
      g.rod(cloth,[x,y,z+.078],[x,y,z+.191],.137,.11,7);
      break;
    case 'cap':
      g.oval(cloth,x,y,z+.116,.134,.149,.084,6);
      g.oval(lining,x+.108*dx,y+.108*dy,z+.078,.125,.125,.022,6);
      break;
    case 'scarf':
      g.oval(cloth,rock,lean,shoulder+.056,w*.89,.168,.069,6);
      g.rod(cloth,[rock+.086,lean-.123,shoulder+.061],
        [rock+.165+.063*flow,lean-.228,shoulder-.275],.066,.054,4);
      g.rod(lining,[rock-.106,lean+.098,shoulder+.037],
        [rock-.062,lean+.177,shoulder-.263],.058,.061,4);
      break;
    case 'pack':
      g.oval(cloth,rock,lean-.17,shoulder-.19,.173,.125,.233,6);
      g.box(lining,rock,lean-.256,shoulder-.218,.241,.077,.139);
      for(const s of [-1,1])g.rod(bag,[rock+s*.121,lean,shoulder+.069],
        [s*.144,lean+.112,shoulder-.308],.03,.024,4);
      break;
    case 'satchel':{
      const side=-w-.021,shift=flow*.074+bagY;
      for(const s of [-1,1])g.rod(bag,[rock+.139,lean+s*.088,shoulder+.029],
        [side,-.056+s*.126+shift,hip+.041+bagZ],.028,.026,4);
      g.box(cloth,side,-.056+shift,hip-.073+bagZ,.139,.312,.264);
      g.box(lining,side-.059,-.056+shift,hip-.03+bagZ,.041,.33,.15);
      break;
    }
  }
}

// Le gabarit d'un habitué est exprimé à l'échelle de sa taille. Le moteur
// applique une seule fois le facteur taille/1,76 à tout le maillage.
function passant(a){
  const {person,kind,state}=a,scale=a.height/1.76,g=new Volume();
  const run=kind==='run',dog=kind==='dog',phone=state==='phone';
  const cargo=a.cargo??(kind==='groceries'&&!a.courier?'shopping':null);
  const heavy=cargo==='frame'||cargo==='parcels'||cargo==='crate';
  const lock=state==='lock'||state==='unlock';
  const balai=a.commerce?.tache==='balai';
  const apple=a.episode?.kind==='apple'&&a.fruitX!=null?pomme(a,scale):null;
  const gant=a.mission==='glove'&&a.objet&&state==='shop';
  const cover=a.umbrella>.35&&!phone&&!run&&!dog&&!heavy&&!lock&&!apple&&!balai&&!gant&&state!=='shelter';
  const handle=cargo?-1:1;
  const winter=a.outfit==='winter',summer=a.outfit==='summer';
  const signature=a.signature??(tirage(person,679)<.14?'satchel':tirage(person,127)<.167?'cap':
    !summer&&tirage(person,130)<.215?'scarf':kind==='walk'&&tirage(person,128)<.155?'pack':null);
  const gesture=a.gesture??(state==='chat'?'talk':null),strength=a.expression??1;
  const act=name=>gesture===name?strength:0;
  const watch=act('watch'),flinch=act('flinch'),listen=act('listen')+act('accept');
  const hold=act('hold'),point=act('point'),invite=act('invite'),shield=act('shield');
  const squat=act('collect'),twist=(a.twist??0)*.62;
  const pull=act('pull'),wave=act('wave')+act('farewell'),talk=act('talk');
  const hunch=a.hunch??0,look=a.look??0,clock=a.time??0;
  const tempo=clock*(.91+.18*tirage(person,133))+turn*tirage(person,127);
  const frotte=act('sweep'),balancement=frotte*Math.sin((clock-(a.waitingSince??clock))*2.87);
  const sniff=dog&&state==='dog'?.79+.21*Math.sin(tempo*1.93):0;
  const free=cargo||dog||phone||gant?-1:cover?-handle:
    gesture==='point'&&look?Math.sign(look):gesture==='hold'?-a.side*a.faceX:
    tirage(person,134)<.75?1:-1;
  const pas=foulee(a),r=repos(a);
  const {t,swing,move,charge,shift}=pas;
  const w=a.width*.5/scale+(winter?.024:summer?-.012:0);
  const lateral=shift-.032*(cargo&&!heavy?1:0)-.022*pull;
  const recul=-.04*charge-.124*squat;
  const {legs,hip}=jambes(pas,w,pas.hip+r.hip-.068*flinch-.531*squat,lateral,recul);
  // Le bassin accompagne la jambe. La ceinture scapulaire lui répond un
  // peu plus tard. La main chargée reste près du corps pour amortir le sac.
  const torse=pas.shoulders-twist;
  const rock=r.roll+(1-act('wall'))*(shift*move*1.14+.047*look*listen-(cargo&&!heavy?.041:0)-.044*pull);
  const lean=mix(a.lean+(phone?.058:0)+.111*hunch+.059*watch+.066*listen+
    .052*talk-.081*flinch+.051*pull+.047*sniff-.078*charge-.063*shield+r.lean+.075*frotte,.394,squat);
  const souffle=(.005+.004*(1-move))*Math.sin(tempo*1.78);
  const shoulder=hip+.478-lean*lean-.032*hunch-.146*squat+souffle;
  const hem=hip-(run?.023:summer?.036:winter?.216:.048)-
    (run||summer?0:.192*tirage(person,125));
  const loadX=.66*rock,loadY=lean+.338-.045*charge;
  const loadZ=hip+.134-.051*charge-.013*move*Math.sin(t*2-.66);
  g.rod(coat,[lateral,recul,hem],[rock,lean,shoulder],w*(run?.72:.91),w*.93,7);
  const epaule=s=>[rock+s*w*.87*Math.cos(torse),lean+s*w*.87*Math.sin(torse),
    shoulder-s*pas.roll*.66];
  g.rod(coat,epaule(-1),epaule(1),.101,.101,6);
  let manche;
  if(balai){
    // Deux mains sur le même manche rigide. Au retour, le balai se relève.
    const x=.29*(1-frotte)+.41*balancement;
    const bas=[x,.22,.059+.11*(1-frotte)+.023*Math.abs(balancement)];
    const dx=.28*(1-frotte)-.13*frotte+.093*balancement-x;
    const haut=[x+dx,.239,bas[2]+Math.sqrt(1.39**2-dx**2-.019**2)];
    manche=u=>bas.map((n,i)=>mix(n,haut[i],u));
    g.rod(bag,bas,haut,.021,.017,5);
    g.box(bag,...bas,.302,.084,.049);
    g.box(fur,x,bas[1],bas[2]-.033,.321,.094,.051);
  }
  for(const s of [-1,1]){
    const leg=legs[s<0?0:1];
    bottine(g,leg.foot);
    g.rod(boots,leg.root,leg.knee,w*.416,w*.341,5);
    g.rod(boots,leg.knee,leg.foot.ankle,w*.348,w*.231,5);
    const raised=cover&&s===handle,load=cargo&&!heavy&&s===1;
    const leash=dog&&s===1,mobile=phone&&s===1;
    const drive=-a.arm*s*move*Math.cos(t-.23)*(load||leash?.19:1)*(1-.32*charge)*
      (1+s*pas.style.dominant*.063);
    const root=epaule(s);
    if(load)root[2]-=.044;
    let up=run?2.36*drive-.37:1.75*drive-.144;
    let low=up+(run?1.57:.439+.42*hunch),out=.194+.53*Math.abs(drive),side=-.09;
    if(leash){
      up=.072+.79*pull+drive;low=1.135+.134*pull+drive;out=.33;
    }else if(mobile){
      if(a.episode?.kind==='directions'){up=.66;low=1.97;side=-.48}
      else{up=.32;low=2.21;side=-.84}
    }else if(load){
      up+=.135;low+=cargo==='shopping'||cargo==='luggage'?0:.786;out=.341;
      up=mix(up,1.35,squat);low=mix(low,2.38,squat);
    }else if(!heavy&&!raised){
      // On salue de la main libre. Changer de direction du regard au
      // milieu du geste ne doit pas faire passer le salut à l'autre main.
      if(s===free){
        if(wave){
          const farewell=act('farewell');
          up=mix(up,(cover?1.54:2.06)-.49*farewell,wave);low=mix(low,3.07,wave);
          out=mix(out,.58,wave);side=mix(side,.13+.424*Math.sin(11.2*tempo),wave);
        }else if(watch){
          up=mix(up,.58,watch);low=mix(low,1.98,watch);
          out=mix(out,.088,watch);side=mix(side,-.867,watch);
        }else if(point&&a.cercleActif){
          // Présenter le compagnon avec la paume ouverte à hauteur de
          // poitrine. Garder le coude près du corps quand on se croise.
          up=mix(up,.31,point);low=mix(low,1.71,point);
          out=mix(out,.29,point);side=mix(side,.18,point);
        }else if(invite||point||hold||shield){
          const sign=invite+point+hold+shield;
          up=mix(up,invite?.89:hold?1.26:shield?1.07:1.55,sign);
          low=mix(low,hold?1.98:shield?2.74:1.68,sign);
          out=mix(out,hold?1.11:shield?.36:point?.75:.67,sign);
          side=mix(side,hold?.92:shield?-.74:point?.89:.28,sign);
        }else if(talk||act('ask')){
          const beat=Math.sin(tempo*3.47);
          const beatStrength=talk+act('ask');
          up=mix(up,.38+.28*beat,beatStrength);low=mix(low,1.82+.46*beat,beatStrength);
          out=mix(out,.405,beatStrength);side=mix(side,-.423+.37*beat,beatStrength);
        }
      }
      if(flinch){
        up=mix(up,.95,flinch);low=mix(low,2.77,flinch);
        out=mix(out,.54,flinch);side=mix(side,-.44,flinch);
      }
      if(squat&&s!==free){
        up=mix(up,-.68,squat);low=mix(low,.94,squat);
        side=mix(side,-.36,squat);
      }
    }
    let elbow=joint(root,.308,up,s*out);
    let hand=joint(elbow,.284,low,s*side);
    const but=gant&&s===free?cibleGant(a,hand,scale):
      balai&&(s>0||frotte>0)?(s>0?manche(.637):
      hand.map((x,i)=>mix(x,manche(.837)[i],frotte))):
      heavy?[loadX+s*.254,loadY,loadZ]:raised?[(.129+.164*(1-(a.ouverture??1)))*s,.134+.144*(1-(a.ouverture??1)),1.126]:
      !load&&!leash&&!mobile&&!lock?viser(a,s,{rock,lean,w,shoulder,hip},hand):null;
    if(but)[elbow,hand]=atteindre(root,but,s,heavy||raised||balai&&s>0?null:elbow,smooth(0,.67,strength));
    if(lock&&!load||apple&&s===free){
      const u=clock-a.episode?.at;
      const amount=lock?(a.grasp??1):smooth(gesture==='collect'?.48:1.84,
        gesture==='collect'?1.26:2.33,u)*(1-smooth(a.episode.first?2.88:2.33,3.16,u));
      const goal=lock?[s*.082,.5/scale,hip+.05]:[apple[0],apple[1],apple[2]+.025];
      if(amount>0)[elbow,hand]=atteindre(root,hand.map((v,i)=>mix(v,goal[i],amount)),s);
    }
    g.rod(coat,root,elbow,winter?.095:.079,winter?.076:.062,4);
    g.rod(summer?face:coat,elbow,hand,winter?.076:.064,.043,4);
    if(state==='wait'&&s===free&&!heavy&&!raised){
      const wrist=f=>hand.map((q,i)=>mix(q,elbow[i],f));
      g.rod(steel,wrist(.16),wrist(.29),.056,.058,5);
    }
    g.oval(face,...hand,.044,.04,.063,4);
    if(load)provisions(g,cargo,hand);
    if(leash)chien(g,a,hand,t,scale);
    if(mobile){
      const [x,y,z]=hand;
      g.box(rubber,x,y,z+.061,.105,.04,.17);
      g.box(screen,x,y-.023,z+.061,.091,.012,.139);
    }
  }
  if(heavy)colis(g,cargo,loadX,loadY,loadZ);
  if(apple&&a.episode.first){
    const [x,y,z]=apple;
    g.oval(tail,x,y,z,.081/scale,.077/scale,.077/scale,6);
    g.rod(bag,[x,y,z+.055],[x+.026,y,z+.117],.013);
  }
  // Le regard entraîne le visage avant les épaules. Les cheveux et le
  // bord de la casquette permettent de lire le mouvement de dos aussi.
  const yaw=1.02*look+twist-.16*pas.shoulders+.39*act('look')*Math.sin(tempo*2.35)+.63*act('avert');
  const dx=Math.sin(yaw),dy=Math.cos(yaw);
  const bend=(phone?.066:0)+.065*hunch+.083*watch+.085*act('nod')+
    .062*flinch+.049*pull+.069*sniff+.026*listen+.015*talk*Math.sin(tempo*3.47)+
    .078*squat+.05*shield+.05*act('avert')+.069*frotte+r.bend;
  const x=rock+.085*dx,y=lean+.034+.042*tirage(person,128)+.74*bend;
  const z=shoulder+.173-bend;
  g.oval(face,x+.037*dx,y+.031*dy,z-bend*.38,.102,.116,.14,5);
  g.oval(hair,x-.036*dx,y-.036*dy,z+.046,.116,.129,.117,5);
  if(tirage(person,123)<.236&&signature!=='bun')
    g.oval(hair,x-.11*dx,y-.11*dy,z-.044,.125,.076,.157,5);
  accessoire(g,signature,{x,y,z,dx,dy},{rock,lean,w,shoulder,hip,flow:swing,
    bagY:r.bagY,bagZ:r.bagZ});
  if(cover)umbrella(g,handle,hunch,a.ouverture);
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
  const pack=a.journey?a.journey.who?.signature==='pack':a.type!=='scooter'&&hash(a.id+46)<.36;
  const stop=(a.type==='kick'||a.type==='bike'&&a.pedal!=null)&&a.speed<.15;
  const key=[a.type,cover,pack,angle,stop].join('/');
  if(!bank.has(key))bank.set(key,person(a.type,angle*turn/24,pack,cover,stop));
  return bank.get(key);
}
