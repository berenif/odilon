// Le point d'arrivée de l'avant-bras désigne le creux de la main, ou
// l'axe de la poignée quand elle est prise. Les cotes sont en mètres.
import {materials} from './odilon-vehicules.js';
import {clamp,mix} from './odilon-stage.js';
import {gesteGant} from './odilon-gant.js';
import {avantBras} from './odilon-manches.js';

const {face,neck}=materials;
const poignet=Array.from({length:6},(_,i)=>[-Math.cos(Math.PI*i/3),-Math.sin(Math.PI*i/3)]);
const paume=[[-1,0],[-.76,-.85],[.72,-1],[1,0],[.69,.99],[-.74,.81]];
const doigt=Array.from({length:5},(_,i)=>[Math.cos(2*Math.PI*i/5),Math.sin(2*Math.PI*i/5)]);
const tailles=[.075,.082,.077,.061];
const rayons=[.011,.0114,.0106,.0094];
const segments=[.48,.28,.17,.07];
const profil=[1,.96,.83,.68];
const courbe=[.79,1.73,2.86,2.86],opposition=[.12,.59,1.04,1.04];
const ecran=[[.12,.03,.77,.77],[.39,1.65,2.19,2.19]];
const montant=[[.95,1.65,1.89,1.89],[.48,1.52,1.91,1.91]];
const pliParole=[.06,.18,.39,.57],ecartParole=[.12,.029,.006,-.078];

export function main(g,a,s,elbow,hand,{free,raised,heavy,load,leash,mobile,lock,balai,gant,apple,guidon}){
  const active=s===free;
  const gesture=a.gesture??(a.state==='chat'?'talk':null);
  const geste=nom=>gesture===nom?(a.expression??1):0;
  const salut=active?geste('wave')+geste('farewell'):0;
  const index=active&&!a.cercleActif?geste('point'):0;
  const joue=s===a.idleHand?geste('cheek'):0;
  const sac=s===a.idleHand?geste('bag'):0;
  const parole=active?Math.max(a.speechHand??geste('talk'),geste('ask')):0;
  const montre=active?geste('watch'):0;
  const ouvert=clamp(salut+joue+.68*parole+(active?geste('invite')+geste('hold'):0));
  const manche=raised||balai&&s>0?1:balai?geste('sweep'):0;
  const ramasser=active&&gant&&a.objet?gesteGant(a,a.time).approche:
    active&&apple?geste('collect')+geste('accept'):0;
  const liaison=a.liaison?.main===s?a.liaison.k:0;
  const saisir=load||leash||lock||guidon?1:Math.max(manche,ramasser,.53*liaison);
  const cadre=heavy&&a.cargo==='frame';
  const caisse=heavy&&a.cargo==='crate';
  const dessous=heavy&&!cadre;
  const flexion=heavy?(cadre?.93:.56):mobile?.15:
    mix(mix(.31*(1-ouvert),1,Math.max(index,saisir)),.075,sac);

  // F dans le prolongement du poignet, L vers le pouce, N vers l'objet.
  // Le poignet se retourne avec le salut, sans inverser le côté du pouce.
  const [x,y,z]=hand;
  const longueur=guidon?Math.hypot(x-elbow[0],y-elbow[1],z-elbow[2]):avantBras;
  const [ax,ay,az]=hand.map((v,i)=>(v-elbow[i])/longueur);
  let u=ax,v=ay,w=az;
  if(heavy){
    u=0;v=cadre?1:.37;w=cadre?0:-.93;
  }else if(mobile){
    u=-s;v=0;w=0;
  }else if(guidon){
    u=0;v=1;w=0;
  }else if(manche){
    u*=1-manche;v=mix(v,1,manche);w*=1-manche;
  }else if(joue){
    u=mix(u,.07*s,joue);v=mix(v,-.22,joue);w=mix(w,1,joue);
  }else if(sac){
    u=mix(u,-.033*s,sac);v=mix(v,.26,sac);w=mix(w,-.97,sac);
  }
  const h=Math.hypot(v,w),r=Math.hypot(u,v,w)||1;
  const avant=h?v/h:1,haut=h?w/h:0;
  const fx=u/r,fy=v/r,fz=w/r;
  const angle=guidon?-Math.PI/2:-1.42*salut-1.23*montre+.56*parole-.51*index;
  const c=Math.cos(angle),b=Math.sin(angle);
  const nx=-s*h/r,ny=s*fx*avant,nz=s*fx*haut;
  const lx=-nx*b,ly=-haut*c-ny*b,lz=avant*c-nz*b;
  const px=nx*c,py=ny*c-haut*b,pz=nz*c+avant*b;

  // Pour soutenir le carton les doigts vont sous l'arête inférieure.
  // Pour le téléphone la paume passe derrière, l'écran reste dégagé.
  const retrait=mobile?.028:.023*saisir+.003*manche;
  const prise=heavy?.01:mobile?.036:.022*saisir+.01*manche+.014*sac;
  const ox=x-retrait*fx-prise*px,oy=y-retrait*fy-prise*py;
  const oz=z-retrait*fz-prise*pz+(mobile?.025:caisse?-.011:dessous?.002:0);
  function point(l,f,p){
    return g.point(ox+l*lx+f*fx+p*px,oy+l*ly+f*fy+p*py,oz+l*lz+f*fz+p*pz);
  }
  // Transporter la première section de la paume sur l'axe de l'avant-bras
  // évite le pli du poignet quand la main tourne autour d'un objet.
  const projection=1/Math.max(.01,1+fx*ax+fy*ay+fz*az);
  let prev=poignet.map(([l,p])=>{
    const dx=.027*l*lx+.026*p*px,dy=.027*l*ly+.026*p*py,dz=.027*l*lz+.026*p*pz;
    const t=(dx*ax+dy*ay+dz*az)*projection;
    return g.point(x-.066*ax+dx-t*(fx+ax),y-.066*ay+dy-t*(fy+ay),z-.066*az+dz-t*(fz+az));
  });
  for(const [f,largeur,epaisseur] of [[mobile?-.036:-.015,.035,.021],[.02,.043,.017],[.045,.038,.008]]){
    const row=paume.map(([l,p])=>point(l*largeur,f-(f>.03?.014*l*l-.005*l:0),
      p*epaisseur+(mobile&&f<0?.035:0)));
    g.join(prev,row,face);
    prev=row;
  }
  g.face(face,...prev);

  // Chaque phalange pivote sur la précédente. Le pouce part plus bas,
  // s'écarte pendant le salut et s'oppose aux doigts sur une poignée.
  const pince=mobile?ecran:cadre?montant:null;
  const ombre=raised||balai&&s>0||load;
  for(let i=0;i<5;i++){
    const pouce=i===4;
    // Dans la conversation l'index précède l'auriculaire. L'écart des
    // extrémités vient du pli et de l'abduction, les os gardent leur longueur.
    const pli=flexion+.28*flexion*(1-flexion)*(i-1);
    const k=pouce?flexion:mix(pli,pliParole[i],parole)*(i?1:1-index);
    const taille=pouce?.071:tailles[i],rayon=pouce?.015:rayons[i];
    const ecart=pouce?(mobile?2.16:cadre?2.4:dessous?.95:mix(.87-1.11*k,.43,sac)):
      mix((1.5-i)*(.018+.046*salut)*(1-k),ecartParole[i],parole);
    const lateral=Math.sin(ecart),longitudinal=Math.cos(ecart);
    let l=pouce?.016:.03-.02*i,f=pouce?(mobile?-.017:-.011):.029-.005*Math.abs(i-1);
    let p=pouce?.005:0;
    for(let j=0;j<4;j++){
      // Sur les montants le pouce reste derrière. Sous un carton on
      // replie davantage l'auriculaire pour aligner les pulpes avec le fond.
      let angle;
      if(pince)angle=pince[pouce?1:0][j];
      else if(dessous)angle=pouce?.12:j===0?.33:j===1?1.26+.175*i:2.01+.168*i;
      else angle=pouce?mix(.23+k*opposition[j],.53,sac):k*courbe[j];
      const c=Math.cos(angle),d=Math.sin(angle);
      const radius=rayon*(pouce&&!j?1.24:profil[j]);
      const row=doigt.map(([u,v])=>{
        const x=radius*u,y=radius*v;
        return point(l+x*longitudinal-y*d*lateral,f-x*lateral-y*d*longitudinal,p+y*c);
      });
      if(j)g.join(prev,row,j===3&&(!pouce&&heavy||ombre)?neck:face);
      else if(pouce)g.face(face,...row);
      prev=row;
      const longueur=taille*segments[j];
      l+=longueur*c*lateral;f+=longueur*c*longitudinal;p+=longueur*d;
    }
    const bout=point(l,f,p);
    for(let j=0;j<5;j++)g.face(face,prev[j],prev[(j+1)%5],bout);
  }
}
