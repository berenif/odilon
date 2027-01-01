// Une même surface du haut du bras au poignet. Les sections tournent
// progressivement autour du coude, y compris au retour d'un salut.
import {materials} from './odilon-vehicules.js';
import {clamp,mix,smooth} from './odilon-stage.js';

export const humerus=.308,avantBras=.284;
const {coat,boots,face,fold,trim}=materials;
const tour=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4),Math.sin(i*Math.PI/4)]);
const axe=(a,b)=>{
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],d=Math.hypot(x,y,z)||1;
  return [x/d,y/d,z/d];
};
const produit=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];

function membre(g,a,b,c){
  const haut=axe(a,b),bas=axe(b,c);
  const milieu=axe(haut.map(x=>-x),bas);
  const courbe=.5*(1-produit(haut,bas));
  const [x,y,z]=haut,h=Math.hypot(y,z);
  const droit=h?[h,-x*y/h,-x*z/h]:[0,1,0];
  // Transporter l'axe du premier anneau en passant par la bissectrice.
  // Un tour de poignet ne doit pas vriller le tissu sur le coude.
  function repere(u){
    const k=produit(droit,u)/Math.max(.0001,1+produit(haut,u));
    const d=droit.map((v,i)=>v-k*(haut[i]+u[i]));
    const p=[u[1]*d[2]-u[2]*d[1],u[2]*d[0]-u[0]*d[2],u[0]*d[1]-u[1]*d[0]];
    return [d,p];
  }
  const entree=repere(haut),pli=repere(milieu),sortie=repere(bas);
  let prev;
  // t = 0 à l'épaule, 1 au coude, 2 dans la paume.
  function section(t,r,mat,fronce=0,profondeur=1,compression=0){
    const [d,p]=t===1?pli:t<1?entree:sortie;
    const u=t<1?t:t-1,A=t<1?a:b,B=t<1?b:c;
    const x=mix(A[0],B[0],u),y=mix(A[1],B[1],u),z=mix(A[2],B[2],u);
    const row=tour.map(([l,f])=>{
      const q=r+fronce*l*f,m=l*q,n=f*q*profondeur;
      const dx=m*d[0]+n*p[0],dy=m*d[1]+n*p[1],dz=m*d[2]+n*p[2];
      // Le pli se creuse du côté où le poignet se rapproche du biceps.
      const creux=(dx*(bas[0]-haut[0])+dy*(bas[1]-haut[1])+dz*(bas[2]-haut[2]))/r;
      const k=1-compression*Math.max(0,creux);
      return g.point(x+k*dx,y+k*dy,z+k*dz);
    });
    if(prev)g.join(prev,row,mat);
    else g.face(mat,...row);
    prev=row;
  }
  return {section,courbe,fermer:mat=>g.face(mat,...prev)};
}

export function bras(g,root,elbow,hand,winter,summer,cut){
  const {section,courbe,fermer}=membre(g,root,elbow,hand);
  const r=winter?.095:g.detail?summer?.064:.074:.079,q=winter?.076:summer?.047:.062;
  section(-.94*r/humerus,.35*r,coat);
  section(-.61*r/humerus,.82*r,coat);
  section(0,r,coat);
  section(.29,.98*r,coat,-.009);
  if(g.detail&&cut==='stripe')for(const u of [.32,.45]){
    section(u,.982*r,coat);
    section(u+.035,.98*r,materials.canvas);
  }
  if(summer){
    section(.54,.91*r,coat,.006);
    section(.6,.9*r,trim,.006);
    section(.604,.69*r,fold);
  }
  const mat=summer?face:coat;
  section(.75,1.05*q,mat,.006);
  section(1,q,mat,-.01*courbe,1,summer?.065:.15);
  section(1.25,q*(summer?1.06:1.04),mat,.012*courbe);
  section(1.61,summer?.036:winter?.064:.055,mat,-.006);
  if(summer){
    section(1.78,.029,face);
    section(1.855,.021,face);
  }else{
    section(1.71,winter?.061:.051,coat,.008);
    section(1.74,winter?.052:.045,fold);
    if(g.detail)section(1.765,winter?.054:.046,trim);
    section(1.84,winter?.05:.043,coat);
  }
  fermer(summer?face:fold);
}

export function pantalon(g,{root,knee,foot},w,cut,hem){
  const {section,courbe,fermer}=membre(g,root,knee,foot.ankle);
  const skin=cut==='shorts'||cut==='dress'||cut==='skirt';
  const calf=skin?face:boots;
  const flare=({wide:1.49,loose:1.31,tailored:.94,cargo:1.18,joggers:.88,leggings:.78})[cut]??1;
  const couture=g.detail&&!skin?[boots,boots,boots,materials.seam,boots,boots,boots,materials.seam]:calf;
  if(cut==='cargo')g.box(fold,...root.map((v,i)=>.42*v+.58*knee[i]),w*.87,w*.9,.114);
  if(cut==='leggings')w*=.87;
  // Le haut du pantalon se resserre sous le manteau. Faire suivre le
  // départ de chaque cuisse au pan qui la recouvre quand le genou avance.
  const couvert=hem==null?0:clamp((root[2]-hem)/Math.max(.13,root[2]-knee[2]),0,.76);
  const pli=smooth(0,.35,couvert);
  // Le haut de la cuisse reste derrière le tissu, même lorsque la pointe
  // du manteau se soulève au-dessus du genou qui avance.
  if(g.detail&&hem!=null)section(mix(-.081,couvert-.294,pli),w*mix(.36,.185,pli),boots);
  section(mix(-.04,couvert-.11,pli),w*mix(.428,.22,pli),boots,0,1.12);
  section(mix(.38,.81,couvert),w*(.404-.078*couvert),boots,.009,1.13);
  section(.83,w*.328,couture,-.013*courbe,1.08);
  section(1,w*.322,couture,.011*courbe);
  section(1.17,w*.298,couture,-.012*courbe);
  if(g.detail)section(1.26,w*(.302+.167*(flare-1)),couture,.005,1.07);
  section(1.39,w*.309*flare,couture,0,1.13);
  if(g.detail)section(1.56,w*.293*flare,couture,-.005,1.08);
  section(1.84,w*.226*flare,couture,.007);
  section(1.93,w*.249*flare,couture,-.012);
  if(g.detail&&!skin)section(1.954,w*.25*flare,materials.seam,-.009);
  section(2,w*.24*flare,calf);
  fermer(calf);
}
