import {coupes} from './odilon-vestiaire.js';
// Repère du passant, en mètres pour 1,76 m. Le vêtement suit les deux
// ceintures, le cou relie le col à la base du crâne. Le visage, les cheveux
// et le couvre-chef tournent d'un seul bloc autour de cette articulation.
import {materials} from './odilon-vehicules.js';
import {tirage} from './odilon-hasard.js';
import {clamp,mix,smooth} from './odilon-stage.js';

const {coat,collar,fold,trim,neck}=materials;
const cercle=Array.from({length:16},(_,i)=>{
  const a=i*Math.PI/8;
  return [Math.sin(a),Math.cos(a)];
});

export function veste(g,{rock,lean,shoulder,w,hem,hip,lateral,recul,torse,roll,legs,pelvis,person,summer,winter,assis,look}){
  // Le pan inférieur garde le pli des hanches. Resserrer la taille puis
  // arrondir les deltoïdes avant de remonter vers la nuque.
  const d=clamp(.65*w,.123,.164);
  // Le bas du manteau enveloppe les deux cuisses à la hauteur de
  // l'ourlet. Le pan qui couvre le genou en avant se soulève un peu.
  const pans=legs.map(({root,knee})=>{
    const u=clamp((root[2]-hem)/Math.max(.13,root[2]-knee[2]));
    const avance=(knee[1]-root[1])*u;
    return [mix(root[0],knee[0],u),root[1]+avance,.22*Math.max(0,avance)];
  });
  const coupe=tirage(person,3613),aisance=tirage(person,3614);
  const cut=look?.cut,shape=coupes[cut],skirt=['skirt','dress'].includes(look?.bottom);
  const chemise=summer&&coupe>.38,ouverte=look?['cardigan','shirt','blazer','trench','denim','work','suede','wool'].includes(cut):chemise||!summer;
  const niveaux=[],ampleur=.68+.48*aisance;
  const tension=(torse-pelvis)*.051;
  let prev=cercle.map(([a,b])=>{
    const k=clamp(.5+1.15*a);
    if(assis){
      // La cuisse est presque horizontale. Le pan avant se replie sur
      // la ceinture pendant que le dos de la veste descend vers la selle.
      const genou=mix(legs[0].knee[2],legs[1].knee[2],k);
      return g.point(.96*w*a,recul+d*b,hip+.041*b+.019*a*a+
        Math.max(0,genou-hip)*.17*Math.max(0,b));
    }
    const x=mix(pans[0][0],pans[1][0],k),y=mix(pans[0][1],pans[1][1],k);
    const levee=mix(pans[0][2],pans[1][2],k);
    const ample=g.detail?.33*Math.abs(pans[1][1]-pans[0][1])*Math.max(0,1-2.6*Math.abs(a)):0;
    return g.point(x+(skirt?.773:.522)*w*a,y+(d+(skirt?.061:.012)+.014*a*b+ample)*b,
      hem+.5*levee*(1+b)+.026*a*a-a*roll*.65+.009*a*b);
  });
  niveaux.push(prev);
  g.face(skirt?materials.boots:coat,...prev);
  function rang(z,largeur,profondeur,u,pente,teinte=coat,pli=0,encolure=0){
    const angle=mix(pelvis,torse,u),c=Math.cos(angle),s=Math.sin(angle);
    const x=mix(lateral,rock,u),y=mix(recul,lean,u);
    const ids=cercle.map(([a,b],i)=>{
      // Deux plis sous les omoplates convergent en direction de la
      // taille. Le pan comprimé change de côté pendant la foulée.
      const dos=Math.max(0,-b);
      const creux=Math.cos(11*a+(u-.4)*2+coupe)*dos;
      const biais=pli*ampleur*(.58*Math.sin(5*i+coupe*3)+.28*Math.cos(i*2)+.55*creux);
      const dx=(w*largeur+biais)*a,dy=(profondeur+biais+tension*a*dos)*b;
      return g.point(x+c*dx-s*dy,y+s*dx+c*dy,
        z-a*roll*u-pente*a*a-encolure*Math.max(0,b)**3+pli*a*b*(2+aisance));
    });
    g.join(prev,ids,teinte);
    niveaux.push(ids);
    prev=ids;
  }
  const taille=shape?.[2]??(.84+aisance*.111);
  const capuche=cut==='hoodie'||cut==='shell';
  if(capuche&&!g.detail)g.oval(fold,rock,lean-d,shoulder-.034,.148,.085,.118,8);
  rang(hip+.056,.96,d+.003,.15,.007,skirt?materials.boots:coat,.012);
  rang(hip+.138,taille,d-.006,.32,.01,coat,-.011);
  rang(hip+.184,taille+.034,d+.004,.41,.018,coat,.014);
  if(cut==='stripe'||cut==='puffer'){
    const rayures=g.detail&&cut==='stripe',count=rayures?12:6;
    for(let i=1;i<count;i++){
      const rib=i%2===1,u=(i-(rayures&&rib?.52:0))/count;
      rang(mix(hip+.184,shoulder-.083,u),1+(rib?.018:0),d+(rib?(rayures?.005:.015):0),.41+.45*u,.018,
        rib?(rayures?materials.canvas:cut==='stripe'?materials.cloth:fold):coat);
      niveaux.pop(); // Ces côtes ne déplacent pas les attaches des sacs.
    }
  }
  rang(shoulder-.083,1.03,d+.012,.86,.021,coat,-.013);
  const creux=summer?.059:winter?.023:.049;
  const gorge=mat=>ouverte?cercle.map((_,i)=>i===0||i===15?summer?neck:collar:mat):mat;
  rang(shoulder+.044,1.02,d*.88,1,.043,coat,.006,creux*.69);
  rang(shoulder+.073,.75,d*.72,1,.019,gorge(coat),0,creux*.95);
  rang(shoulder+.079,.48,.086,1,0,gorge(fold),0,creux);
  rang(shoulder+(shape?.[3]??(winter?.131:summer?.087:.108)),.44,.081,1,0,gorge(coat),0,creux);
  const centre=g.point(rock,lean+.005,shoulder+.058);
  for(let i=0;i<16;i++)g.face(summer?neck:collar,centre,prev[i],prev[(i+1)%16]);

  // Les bords de la patte, les revers et les bretelles épousent les
  // mêmes panneaux que le tissu, même en torsion ou en appui sur un mur.
  function point(n,t,marge=.005,dz=0){
    const row=niveaux[n],i=Math.floor(t),a=row[i&15]*3,b=row[(i+1)&15]*3;
    const v=g.vertices,angle=t*Math.PI/8-mix(pelvis,torse,Math.min(1,n/5));
    return [mix(v[a],v[b],t-i)+marge*Math.sin(angle),
      mix(v[a+1],v[b+1],t-i)+marge*Math.cos(angle),mix(v[a+2],v[b+2],t-i)+dz];
  }
  if(cut==='trench'||cut==='work'||cut==='bomber'){
    const n=cut==='trench'?2:1;
    for(let i=0;i<16;i++)g.panel(fold,point(n,i),point(n,i+1),point(n,i+1,.005,.03),point(n,i,.005,.03));
  }
  if(cut==='denim'||cut==='work'){
    for(const s of [-1,1]){
      const a=s*.83,b=s*2.15;
      g.panel(fold,point(3,a),point(3,b),point(4,b),point(4,a));
      g.panel(trim,point(4,a,.01),point(4,b,.01),point(4,b,.01,-.032),point(4,a,.01,-.032));
    }
  }
  if(g.detail){
    // Patte de boutonnage, empiècement dorsal et couture de milieu dos.
    // Chaque détail reste raccordé à la surface déformée de la veste.
    const veste=ouverte||capuche||cut==='bomber'||cut==='puffer';
    if(!veste||skirt){
      for(let i=0;i<16;i++){
        if(!veste)g.panel(fold,point(7,i),point(7,i+1),point(8,i+1),point(8,i));
        g.panel(skirt?materials.seam:fold,point(0,i),point(0,i+1),
          point(0,i+1,.005,.013),point(0,i,.005,.013));
      }
      if(skirt){
        for(let i=0;i<16;i+=2){
          const bord=point(0,i),sommet=point(1,i);
          g.panel(materials.seam,bord,point(0,i+.16),sommet);
          g.panel(materials.boots,bord,point(0,i-.42,.015),sommet);
        }
      }
    }
    if(veste){
      for(let i=5;i<11;i++){
        g.panel(fold,point(4,i),point(4,i+1),point(4,i+1,.007,.012),point(4,i,.007,.012));
      }
      for(let i=skirt?1:0;i<4;i++){
        g.panel(fold,point(i,7.94),point(i,8.06),point(i+1,8.06),point(i+1,7.94));
        if(ouverte){
          const button=point(i,cut==='blazer'?.44:.27,.012,.014);
          g.oval(materials.leather,...button,.011,.007,.011,7);
        }else{
          g.panel(collar,point(i,-.07),point(i,.07),point(i+1,.07),point(i+1,-.07));
        }
      }
    }
    if(capuche){
      // Le bourrelet suit la nuque. Le fond de la capuche se replie sur
      // le dos et les deux cordons partent des extrémités du même col.
      let prev;
      for(let i=0;i<=12;i++){
        const n=(i-6)/6,t=8+4.4*n,centre=point(6,t);
        const row=[[.004,.012],[.056,.022],[.112,-.018],[.129,-.061],[.066,-.124],[-.016,-.148]]
          .map(([r,z])=>{
            const x=Math.sin(t*Math.PI/8-torse),y=Math.cos(t*Math.PI/8-torse);
            const v=1-.81*n*n;
            return g.point(centre[0]+x*r*v,centre[1]+y*r*v,centre[2]+z*v);
          });
        if(prev)for(let j=0;j<row.length-1;j++)g.face(j===1?trim:j===2?fold:coat,
          prev[j],row[j],row[j+1],prev[j+1]);
        prev=row;
      }
      for(const s of [-1,1])g.rod(collar,point(7,s*1.46),point(4,s*1.19,.018,-.029*s),.004);
    }
  }
  if(ouverte){
    for(let i=skirt?1:0;i<4;i++){
      const gap=look?.layer ? (cut==='trench'||cut==='wool'?.11:cut==='blazer'?.3:.52) : .14;
      for(const s of [-1,1])g.panel(look?.layer?materials.lining:fold,point(i,0),point(i,s*gap),
        point(i+1,s*gap),point(i+1,0));
      const bord=look?.layer?gap:0;
      g.panel(trim,point(i,bord-.06,.007),point(i,bord+.06,.007),
        point(i+1,bord+.06,.007),point(i+1,bord-.06,.007));
    }
    for(const s of [-1,1]){
      const col=point(8,2*s,.007),pli=point(5,s*.69,.013);
      g.panel(summer?neck:collar,point(5,0,.007),pli,point(4,0,.006));
      g.panel(collar,col,point(5,1.48*s,.01),point(4,s*.16,.009));
      g.panel(trim,col,point(5,1.42*s,.013),pli);
      g.panel(trim,point(5,1.42*s,.013),pli,point(4,.05*s,.011));
      if(!summer)g.panel(fold,point(1,1.04*s),point(1,1.39*s),point(2,2.1*s),point(2,1.8*s));
    }
  }
  return point;
}

// Le piéton baisse parfois les yeux vers un joint de pierre puis retrouve
// l'horizon. Un paquet incite à vérifier le sol devant soi. Le regard
// reste disponible pour la conversation ou un véhicule qui approche.
function sol(a,pas){
  if(a.state!=='walk'||!pas.move)return 0;
  const attention=.5+.5*Math.sin(.51*(a.x??0)+pas.style.decalage);
  const libre=1-Math.max(Math.abs(a.look??0),a.expression??0);
  return pas.move*clamp(libre)*smooth(.04,.91,a.rise??0)*
    (.008+.027*attention+.022*pas.charge);
}

// Le regard a trois degrés de liberté. Une flexion vers la montre fait
// d'abord avancer la nuque et pivoter le menton sous le nez. La tête
// compense une partie du roulis et de l'oscillation verticale du bassin.
export function port(a,pas,{rock,lean,shoulder,yaw,bend,listen}){
  const {move,t,shift,roll}=pas;
  const trait=n=>tirage(a.person,3510+n)-.5;
  bend+=sol(a,pas);
  const pitch=clamp(.064+.19*trait(0)+6.52*bend-.092*pas.charge+.023*move*Math.sin(2*t-.43)+(a.gaze??0),-.58,.98);
  const bank=clamp(.088*trait(1)-1.12*roll+.098*listen*(a.look??0),-.19,.19);
  const turn=clamp(yaw,-1.62,1.62);
  const dx=Math.sin(turn),dy=Math.cos(turn),c=Math.cos(pitch),s=Math.sin(pitch);
  const r=Math.cos(bank),q=Math.sin(bank);
  const reach=.035+.49*clamp(bend,-.06,.12);
  const x=rock-.4*shift*move+dx*reach+.112*q;
  const y=lean+.023+.043*trait(2)+dy*reach+.009*move*Math.sin(2*t-1.09);
  const z=shoulder+.193+.025*trait(3)-clamp(.71*bend,-.052,.093)
    -.32*move*pas.style.rebond*Math.cos(2*t-3.69);
  function point(u,v,h){
    const forward=c*v+s*h,up=c*h-s*v,right=r*u+q*up;
    return [x+dy*right+dx*forward,y-dx*right+dy*forward,z+r*up-q*u];
  }
  return {x,y,z,point};
}
