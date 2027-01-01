// Forme au repos dans le repère des oreilles. La même personne conserve
// sa mâchoire, sa coiffure et ses traits, même en changeant de tenue.
import {Volume} from './odilon-volumes.js';
import {materials} from './odilon-vehicules.js';
import {tirage} from './odilon-hasard.js';
import {smooth} from './odilon-stage.js';
import {points,triangles} from './odilon-anatomie.js';

const {face,hair,cloth,lining,neck,brow,lips,socket,beard,iris,lid,lock,glass,paint}=materials;
// Davantage de sommets à la naissance du nez et aux deux coins de l'œil.
const demi=[0,.11,.221,.348,.47,.641,.868,1.15,1.57,2.03,2.44,2.8,Math.PI];
const tours=Array.from({length:2*(demi.length-1)},(_,i)=>{
  const k=Math.min(i,2*(demi.length-1)-i),t=demi[k]*(i>=demi.length?-1:1);
  return [Math.sin(t),Math.cos(t),k];
});
const zones=f=>tours.map((_,i)=>f(Math.min(i,tours.length-1-i)));
const portraits=new Map();

// Même étude anatomique que le portrait du Quartier. Le repère de la
// rue tourne autour des oreilles et non autour du sol du modèle Blender.
function etude(g,{largeur,menton,joue,nez,bas,ombre,arcade}){
  const debut=g.faces.length;
  for(let i=0;i<points.length;i+=3){
    const x=-points[i]*.0001,y=-points[i+1]*.0001,z=points[i+2]*.0001;
    const jaw=smooth(.282,.17,z),cheek=smooth(.237,.278,z)*smooth(.311,.278,z);
    const tip=smooth(.021,0,Math.abs(x))*smooth(0,.14,y)*cheek;
    const u=x*.907*largeur*(1+(menton-1)*jaw*.74+(joue-1)*cheek);
    const v=y*.921-.0214+(nez-.021)*tip;
    const blend=smooth(.191,.132,z)*smooth(.107,.027,y);
    const fit=1-blend*Math.max(0,1-.79/Math.hypot((v+.003)/.065,u/.06));
    g.point(u*fit,(v+.003)*fit-.003,(z-.31)*.911+bas*jaw);
  }
  for(let i=0;i<triangles.length;i+=3){
    const a=triangles[i],b=triangles[i+1],c=triangles[i+2];
    const centre=k=>(points[a*3+k]+points[b*3+k]+points[c*3+k])/30000;
    const x=Math.abs(centre(0)),y=-centre(1),z=centre(2);
    const bouche=y>.125&&x<.029&&Math.abs(z-.225+.006*(x/.032)**2)<.008;
    const yeux=y>.098&&Math.abs(x-.036)<.019&&Math.abs(z-.306)<.011;
    const barbe=z<.213+.043*smooth(.018,.074,x)&&y>.061;
    const mat=bouche?lips:yeux?socket:barbe?ombre:z<.178||x>.074&&y<.045?neck:face;
    g.faces.push(a,b,c,mat);
  }
  g.surfaces=[[debut,g.faces.length]];
  for(const s of [-1,1]){
    const x=s*.0325*largeur;
    g.oval(materials.lens,x,.085,0,.0122,.0123,.0114,10);
    g.oval(iris,x,.097,-.0006,.0054,.0014,.0056,8);
    g.oval(materials.lens,x+.0014,.0985,.0011,.001,.0008,.001,4);
    const pic=[s*.035*largeur,.104,arcade+.003];
    g.rod(brow,[s*.012*largeur,.108,arcade-.002],pic,.0016,.0032);
    g.rod(brow,pic,[s*.056*largeur,.09,arcade-.004],.0032,.0007);
    g.rod(lid,[x-s*.01,.096,.001],[x,.098,.004],.001,.0016);
    g.rod(lid,[x,.098,.004],[x+s*.011,.095,.001],.0016,.001);
  }
}

function portrait(person,signature,look,detail){
  const p=look?.p;
  const g=new Volume(true),r=n=>tirage(person,3600+n);
  const largeur=.91+.16*r(0),joue=.92+.15*r(1),menton=.79+.35*r(2);
  const nez=.016+.01*r(3),arcade=.017+.007*r(4),raie=r(5)-.5;
  const ombre=(p?['full','stubble'].includes(p.beard):signature!=='bun'&&r(8)<.29)?beard:face,oreille=.019+.011*r(9);
  const tempe=.95+.1*r(11),joues=.009*(r(12)-.5),bas=.018*(r(15)-.5);
  let prev;
  function rang(mat,point){
    const row=tours.map(([a,b,k])=>g.point(...point(a,b,k)));
    if(prev)g.join(prev,row,mat);
    else g.face(mat,...row);
    prev=row;
  }
  function fermer(){
    g.face(hair,...prev);
    prev=null;
  }
  // Pommettes en avant du plan des yeux. Les deux ailes du nez se
  // raccordent à la joue et le dessous du menton revient vers le cou.
  function peau(mat,z,x,devant,arriere,saillie=0,pente=0,pli=null){
    rang(mat,(a,b,k)=>{
      const y=b>0?devant*b*(1+.26*a*a):arriere*b;
      return [largeur*x*a,y+saillie*(k===0?1:k===1?.71:0),
        z-pente*b+(pli?.[k]??0)];
    });
  }
  if(detail)etude(g,{largeur,menton,joue,nez,bas,ombre,arcade});
  else{
    rang(neck,(a,b)=>[.032*a,.046+.032*b,-.089-.008*b]);
    peau(ombre,-.07+bas,.057*menton,.097,.038,0,.015);
    peau(ombre,-.054+.37*bas,.065*menton,.102,.064,.001,.008);
    peau(ombre,-.047,.067*menton,.1,.073,.004,.006);
    peau(zones(k=>k<3?lips:ombre),-.042,.068*menton,.102,.077,.005,.005,
      [0,.001,-.001,-.004+joues]);
    peau(zones(k=>k<3?face:ombre),-.031,.071,.101,.082,.003,.003);
    peau(face,-.021,.075*joue,.102,.085,nez,0,[-.001,0,-.006]);
    peau(face,-.006,.078*joue,.101+joues,.092,nez*.71);
    // La paupière et l'arcade sont des bandes du visage même. Elles ne
    // peuvent ni passer derrière la peau ni scintiller au même niveau.
    const creux=zones(k=>k>=2&&k<=4?socket:face);
    const paupiere=zones(k=>k===3?iris:k===2||k===4?lid:face);
    const pente=.007*(r(10)-.5),arc=.009*(r(16)-.5);
    peau(creux,0,.077,.097,.094,.014,0,[0,0,.003,0,0,.003+pente]);
    peau(paupiere,.007,.077,.099,.095,.011,0,[0,0,-.003,.002,.001,-.003+pente]);
    peau(creux,arcade-.004,.078,.101,.097,.007,0,[0,0,-arc,.001,.002,arc]);
    peau(zones(k=>k>=2&&k<=5?brow:face),arcade,.078,.104,.099,.003,0,
      [0,0,.001-arc,.002,.003,.001+arc,-.006]);
    peau(face,.055,.078*tempe,.101,.098);
    peau(face,.09,.064,.079,.077);
    prev=null;
    for(const s of [-1,1]){
      const p=(x,y,z)=>[s*x*largeur,y,z];
      g.oval(neck,...p(.078,.004,-.009),.012,.017,oreille+.003,6);
      g.oval(face,...p(.083,.005,-.009),.009,.013,oreille,5);
    }
  }

  const casque=signature==='helmet'||signature==='visor';
  const long=(p?['bob','waves'].includes(p.cut):tirage(person,123)<.236)&&signature!=='bun'&&!casque;
  const volume=signature==='hat'||signature==='cap'||casque?0:p?({coils:1.55,fade:.17,crop:.04,waves:1.11}[p.cut]??.57):r(6);
  const rayon=.085+.012*volume;
  const frange=p?.cut==='fade'?1.7:r(7),degage=volume<.34,meche=.45+1.7*raie;
  const limite=(a,b)=>-.044+(.098+.018*frange+(degage?.009:0))*smooth(-.32,.79,b)
    -.012*Math.abs(a)+.022*raie*a-(degage?.003:.012)*smooth(.71,1,b)*Math.cos(5*a+4*meche);
  const reflets=tours.map(([a,b])=>Math.cos(11*a+3*b+meche)>.23?lock:hair);
  // Les tempes s'arrêtent devant les oreilles. Plus de matière du côté
  // opposé à la raie et dans la nuque quand les cheveux sont longs.
  const crâne=[
    (a,b)=>[.073*a*largeur,-.018+.099*b,limite(a,b)-(long?.069:0)*smooth(.32,-.35,b)],
    (a,b)=>[rayon*a*largeur,-.007+.115*b,limite(a,b)+.004],
    (a,b)=>[(rayon+.003)*a*largeur,-.009+.117*b,.056+.026*b+.012*raie*a],
    (a,b)=>[.074*a*largeur+.009*raie,-.009+.097*b,.098+.012*volume+.009*raie*a],
    (a,b)=>[.044*a+.018*raie,-.012+.063*b,.121+.012*volume+.008*raie*a],
    (a,b)=>[.019*a+.023*raie,-.012+.026*b,.128+.012*volume]
  ];
  crâne.forEach((section,i)=>rang(i===2||i===3?reflets:hair,section));
  fermer();
  // Les mèches suivent les mêmes anneaux que le cuir chevelu. La raie
  // se décale du sommet aux tempes et les pointes perdent de l'épaisseur.
  if(detail&&!casque&&!['beanie','hat','cap'].includes(signature)){
    const n=long?48:38;
    for(let i=0;i<n;i++){
      const theta=(i+.41*r(35+i))*2*Math.PI/n;
      const mat=i%3?hair:lock;
      let prev;
      for(let j=5;j>=1;j--){
        const f=(j-1)/4,t=theta+.56*f*Math.sin(theta-meche);
        const u=Math.sin(t),v=Math.cos(t),centre=crâne[j](u,v);
        const w=.009*(.44+Math.sin(Math.PI*f));
        const lift=.004+.005*volume*r(90+i);
        const end=j===1?(long?.073:.014)*smooth(.64,-.26,v)*r(150+i):0;
        const row=[-1,0,1].map(s=>{
          const d=s?.001:lift;
          return g.point(centre[0]+u*d+s*w*v,centre[1]+v*d-s*w*u,centre[2]+f*d-end);
        });
        if(prev)for(let k=0;k<2;k++)g.face(mat,prev[k],prev[k+1],row[k+1],row[k]);
        prev=row;
      }
    }
  }
  if(p){
    if(p.beard==='full')g.oval(hair,0,.053,detail?-.089:-.062,.071,.061,.048,8);
    if(p.beard==='moustache')for(const s of [-1,1])
      g.rod(hair,[0,detail?.118:.106,detail?-.065:-.032],[s*.036,detail?.101:.099,detail?-.073:-.032],.007,.004,6);
    if(p.glasses&&signature!=='visor'){
      for(const s of [-1,1]){
        const x=s*.039;
        g.rod(hair,[s*.075,.104,.012],[s*.085,.003,.009],.004,.003,4);
        for(let i=0;i<8;i++){
          const pt=t=>[x+.033*Math.cos(t),.113-.006*s*Math.cos(t),.006+.024*Math.sin(t)];
          g.rod(hair,pt(i*Math.PI/4),pt((i+1)*Math.PI/4),.0035,.0035,3);
        }
      }
      g.rod(hair,[-.013,.115,.011],[.013,.115,.011],.004);
    }
    if(!casque&&signature==='none'){
      if(p.cut==='tail')g.oval(hair,0,-.131,-.029,.041,.045,.116,7);
      if(p.cut==='bob')for(const s of [-1,1])g.oval(hair,s*.078,-.032,-.018,.032,.091,.099,6);
      if(p.cut==='coils'||!detail&&p.cut==='waves')for(let i=0;i<9;i++){
        const a=i*2*Math.PI/9,r=.036+.013*p.texture;
        g.oval(i%3?hair:lock,.078*Math.sin(a),.089*Math.cos(a),
          (p.cut==='coils'?.079:.046)+.024*Math.cos(a),r,r,p.cut==='coils'?r:.079,8);
      }
    }
    if(look.phones){
      for(const s of [-1,1]){
        g.oval(cloth,s*.105,0,0,.027,.049,.048,6);
        g.rod(materials.bag,[s*.108,0,.014],[s*.079,0,.133],.012);
        g.rod(materials.bag,[s*.079,0,.133],[0,0,.15],.012);
      }
    }
  }
  if(signature==='beanie'){
    g.oval(cloth,0,-.005,.091,.111,.134,.093,9);
    g.oval(lining,0,0,.063,.117,.141,.032,9);
  }else if(casque){
    const ferme=signature==='visor',teinte=ferme?paint:cloth;
    if(p){
      for(const s of [-1,1]){
        g.rod(materials.bag,[s*.101,.023,.043],[s*.066,.048,-.073],.006,.005,4);
        if(!ferme&&p.texture>.5)g.rod(lining,[s*.046,-.093,.122],[s*.046,.073,.133],.012,.011,4);
      }
    }
    if(ferme){
      for(const z of [-.023,.061])rang(glass,(a,b)=>[a*.107,b*.134,z-.009*b]);
      prev=null;
    }
    for(const [z,x,y] of [[.028,.105,.133],[.049,.113,.141],[.085,.11,.136],
      [.121,.093,.113],[.145,.066,.081],[.158,.032,.047]]){
      rang(z===.049?lining:teinte,(a,b)=>[a*x,y*b-.009,z+b*(.16-z)*.184]);
    }
    g.face(teinte,...prev);
  }else if(signature==='bun'){
    g.oval(cloth,0,-.089,.084,.055,.048,.045,7);
    g.oval(hair,0,-.118,.103,.06,.061,.061,8);
  }else if(signature==='hat'||signature==='cap'){
    const chapeau=signature==='hat';
    const bord=chapeau?.175:.092,profondeur=chapeau?.186:.094;
    const centre=chapeau?0:.098;
    const hauteur=(a,b)=>.065+(chapeau?.011:-.018)*a*a-.012*b;
    for(const z of [-.006,.006])rang(lining,(a,b)=>
      [bord*a,centre+profondeur*b,hauteur(a,b)+z]);
    g.face(lining,...prev);
    prev=null;
    const niveaux=chapeau?[[.061,.112,.128],[.087,.111,.127],[.097,.11,.125],
      [.148,.098,.116],[.158,.085,.104]]:[[.05,.098,.123],[.074,.101,.123],
      [.103,.092,.11],[.132,.069,.08],[.146,.036,.044]];
    for(const [z,x,y] of niveaux)rang(chapeau&&z===.097?lining:cloth,
      (a,b)=>[a*x,y*b-.005,z-.005*b]);
    g.face(cloth,...prev);
  }
  return g;
}

export function visage(g,person,signature,head,rock,lean,shoulder,look){
  g.rod(neck,[rock,lean+.008,shoulder+.038],head.point(0,-.013,.003),.071,.054,10);
  const key=[person,signature,look?.p.cut,look?.p.beard,look?.p.glasses,look?.phones,g.detail].join('/');
  let modele=portraits.get(key);
  if(!modele){
    if(portraits.size>=128)portraits.delete(portraits.keys().next().value);
    portraits.set(key,modele=portrait(person,signature,look,g.detail));
  }
  const {vertices:v,faces:f,bandes}=modele;
  const depart=g.vertices.length/3,base=g.faces.length;
  // Mesurer le portrait dans sa pose du moment, coiffure et visière comprises.
  let left=Infinity,right=-Infinity,top=-Infinity;
  for(let i=0;i<v.length;i+=3){
    const [x,y,z]=head.point(v[i],v[i+1],v[i+2]);
    left=Math.min(left,x);right=Math.max(right,x);top=Math.max(top,z);
    g.point(x,y,z);
  }
  for(let i=0;i<f.length;i+=4)g.faces.push(depart+f[i],depart+f[i+1],depart+f[i+2],f[i+3]);
  if(g.bandes)for(let i=0;i<bandes.length;i+=2)g.bandes.push(base+bandes[i],bandes[i+1]);
  if(modele.surfaces)g.surfaces=modele.surfaces.map(([a,b])=>[base+a,base+b]);
  return {left,right,top};
}
