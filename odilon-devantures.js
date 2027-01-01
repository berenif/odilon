// Devantures vues en enfilade. Conserver les emplacements du relevé et
// le tampon de profondeur du quartier, y compris derrière les passants.
import {lieux,travees,fournil} from './odilon-adresses.js';
import {oriel,aLaFenetre,pierre,zinc,terre,feuillage,fleur,fond,abatJour,rideau,pli,
  habit,peau,cheveux,arrosoir,eau,page,cuisine,visiteur,decorOriel,fermeture,
  bois,tissu,livre,plante,centrePot} from './odilon-oriels.js';
import {clamp,mix} from './odilon-stage.js';
import {tirage} from './odilon-hasard.js';
import {Volume,baguette} from './odilon-volumes.js';
import {materials} from './odilon-vehicules.js';
import {section} from './odilon-voie.js';
import {shadeFor} from './odilon-phares.js';
import {transmission} from './odilon-eclairement.js';
import {rgba} from './odilon-relief.js';
import {mobilier,pigments,affiche,carmin,brique} from './odilon-mobilier.js';

const {coat,cloth,glass,steel,rubber,plate,boots,bag}=materials;
const interieur=30,ampoule=31,kraft=37,epi=38,ocre=39,peinture=50,usure=51,mouille=52;
const ardoise=53,craie=54,bac=55,eclaboussure=70;
const toiles=[0xd09d57,0xa66052,0x697f89,0x8c9148,0x706093];
const reprise={pain:0x326674,table:0xa74c3e,galerie:0x354065,
  porche:0x4c5369,bureau:0x7f4733,cour:0x416654};
const cache=new Map();

// Le cadre accroché en drapeau reste lisible là où le coude de la rue
// masque le fond de la vitrine. Le motif change avec la dernière livraison.
function tableau(g,x,y,h,motif,refait){
  g.box(refait?coat:bag,x,y,h,refait?1.102:.958,.093,refait?1.204:1.076);
  if(refait)g.box(epi,x,y-.048,h,.946,.019,1.042);
  g.box(plate,x,y-.057,h,.887,.031,.991);
  g.box(peinture,x,y-.083,h,.736,.026,.833);
  if(motif===0||motif===3){
    g.oval(motif?coat:epi,x-.089,y-.096,h+.06,.243,.023,.255,7);
    g.box(motif?plate:coat,x,y-.124,h-.118,.735,.022,.097);
  }else if(motif===1||motif===4){
    const side=motif===1?1:-1;
    g.panel(motif===1?plate:rubber,[x-.35,y-.105,h-.386],[x+.35,y-.105,h-.386],
      [x+.213*side,y-.105,h+.374]);
  }else{
    for(const s of [-1,1])g.box(s>0?epi:coat,x+.134*s,y-.106,h+.08*s,.164,.02,.531);
  }
}

function comptoir(g,nom,stock,art,plateau){
  // Le passage devant les portes reste libre. Une caisse ouverte, visible
  // en bout de comptoir, se vide rang par rang au cours du service.
  const y=fournil.centre;
  if(nom==='galerie'){
    g.box(bag,-.298,y,1.53,.168,.745,1.206);
    g.box(peinture,-.403,y,1.53,.051,.662,1.046);
    if(art%2)g.box(plate,-.442,y,1.599,.041,.33,.31);
    return;
  }
  g.box(coat,-.412,y,.535,.607,.708,.987);
  g.box(bag,-.433,y,1.045,.727,.803,.116);
  for(let n=0;n<stock;n++){
    const neuf=plateau&&n>=plateau.avant;
    if(neuf&&!plateau.course)continue;
    const glisse=neuf?1.126*(1-plateau.course/48):0;
    const x=-.687+.211*(n%3)+glisse,v=y-.18+.313*Math.floor(n/3);
    if(nom==='pain'){
      g.box(bag,x,v,1.116,.212,.271,.029);
      const tip=[x-.228-.031*(n%2),v+.047,1.758+.11*(n%3)];
      baguette(g,[x,v,1.102],tip,.056,ocre,craie);
    }else{
      g.box(kraft,x,v,1.221,.196,.275,.232);
      g.oval(n%2?fleur:feuillage,x,v,1.342,.094,.123,.082,4);
    }
  }
  g.box(kraft,-.442,y,1.146,.687,.706,.149);
  if(nom==='pain'){
    for(let i=0;i<5;i++)g.box(terre,-.723+.139*i,y-.357,1.15,.011,.008,.14);
    for(const z of [1.093,1.213])g.box(bag,-.442,y-.356,z,.69,.018,.016);
    g.box(ardoise,-.438,y-.373,1.152,.206,.014,.086);
    g.box(craie,-.438,y-.383,1.152,.124,.009,.012);
  }
}

function carte(g,stock,ouvert){
  const y=-1.85,x=-1.928;
  g.box(steel,-1.23,y,3.892,2.52,.053,.074);
  g.box(coat,x,y,3.282,1.012,.108,1.183);
  g.box(ardoise,x,y-.061,3.282,.907,.051,1.097);
  g.oval(epi,x,y-.091,3.63,.196,.025,.089,6);
  g.rod(epi,[x, y-.091,3.622],[x,y-.091,3.744],.043,.05,4);
  if(ouvert){
    // Les plats épuisés s'effacent un par un de l'ardoise.
    for(let i=0;i<stock;i++)g.box(craie,x-.047*(i%3),y-.098,3.419-.112*i,.673-.091*(i%3),.015,.043);
  }else g.rod(craie,[x-.281,y-.098,2.917],[x+.281,y-.098,3.375],.026,.026,4);
}

function chantier(g,works,nom){
  // En attendant la reprise, papier sur les vitrages. L'échafaudage
  // enjambe le seuil. Au second œuvre il ne reste que l'apprêt et le bois.
  const stage=works==='scaffold';
  for(const s of [-1,1]){
    g.box(works==='refit'?pierre:kraft,-.343,s*.853,1.49,.068,1.68,2.636);
    g.rod(bag,[-.386,s*.05,.29],[-.386,s*1.656,2.567],.041,.041,4);
  }
  if(stage){
    const bord=nom==='galerie'||nom==='table'?-2.178:-1.099;
    const milieu=(bord-.314)*.5,w=-bord-.314;
    for(const s of [-1,1]){
      for(const x of [-.314,bord])g.box(steel,x,s*2.061,3.456,.061,.061,6.904);
      for(const z of [.151,2.907,5.808]){
        g.rod(steel,[-.314,s*2.061,z],[bord,s*2.061,z+1.052],.035,.035,3);
        g.rod(steel,[bord,s*2.061,z],[-.314,s*2.061,z+1.052],.035,.035,3);
      }
    }
    for(const z of [2.91,5.82]){
      g.box(bag,milieu,0,z,w+.285,4.339,.116);
      g.box(steel,bord,0,z+.896,.055,4.177,.06);
    }
    g.box(plate,milieu,-2.131,2.912,w+.321,.066,.328);
    for(const x of [bord+.129,bord+.53])g.box(coat,x,-2.185,2.912,.207,.061,.325);
  }else if(works==='refit'){
    for(const x of [-.23,-.83])g.rod(bag,[x,-1.283,.072],[-.484,-1.283,2.149],.054,.054,4);
    g.box(bag,-.499,-1.283,1.151,.407,.447,.072);
    g.box(steel,-.493,-1.263,1.369,.23,.23,.34);
    g.box(steel,-1.176,-1.89,3.994,2.369,.063,.071);
    g.box(pierre,-1.923,-1.89,3.567,.907,.084,.813);
    g.box(interieur,-1.923,-1.957,3.167,.924,.17,.138);
  }else g.box(plate,-.413,-1.23,1.62,.054,.691,.438);
}

function paquets(g,n,nom){
  // Les caisses vides attendent l'enlèvement sur le bord du trottoir
  // de la galerie et du restaurant. Les paquets de la cour restent au seuil.
  const {u,v}=lieux[nom],bord=nom==='galerie'||nom==='table';
  const rue=section(v-1.349);
  for(let k=0;k<n;k++){
    const x=bord?rue.east-u+.233:-.467-.076*(k%2),y=-1.349;
    const z=.206+k*.321+(bord?rue.z-section(v).z:0);
    const w=bord?.416:.557-.081*k;
    g.box(kraft,x,y,z,w,.471,.32);
    if(bord){
      for(const s of [-1,1])g.box(epi,x,y,z+.118*s,w+.02,.497,.046);
      g.box(bag,x,y-.241,z+.052,.158,.014,.053);
    }else{
      g.box(bag,x+.051,y,z,.063,.475,.325);
      g.box(plate,x-.069,y-.241,z+.053,.132,.013,.087);
    }
  }
}
export function devanture(f){
  const {nom,guirlande}=f;
  const works=f.works,refait=!!f.reopened||works==='new';
  const ferme=works==='vacant'||works==='scaffold'||works==='refit';
  const ouverture=ferme?0:Math.round(f.porte*10),deploiement=ferme?0:Math.round(f.store*16);
  const stock=Math.round(clamp(f.stock??1)*6),art=f.art??f.expo;
  const n=Math.round(clamp(f.parcels??0,0,3)),age=clamp(f.yearAge??0,0,7);
  const vente=!ferme&&f.vendu,accrochage=!ferme&&f.changement;
  const complet=!!f.complet,cuisson=!!f.fournee,service=!!f.service;
  const cle=[nom,ouverture,deploiement,guirlande,works,refait,stock,art,n,age,f.plateau?.avant,f.plateau?.course,
    vente,accrochage,complet,cuisson,service].join('.');
  if(cache.has(cle))return cache.get(cle);
  const g=new Volume(),d=deploiement/16;
  const etal=nom==='table'||nom==='pain'||nom==='galerie';
  // Deux vantaux coulissants, un filet de lumière là où la porte s'ouvre.
  if(nom==='pain'){
    // Sous le linteau, prolonger le sol jusqu'au fond. La marche
    // entière reste entre les jambages et devant la paroi éclairée.
    const fond=fournil.fond,demi=(fond-.115)*.5;
    g.box(interieur,fond,0,1.416,.048,1.89,2.856);
    g.box(boots,demi,0,-.021,fond+.115,1.875,.038);
    g.box(coat,demi,0,2.788,fond+.115,1.886,.086);
    for(const s of [-1,1]){
      g.box(coat,demi,s*.932,1.401,fond+.115,.062,2.832);
      g.box(interieur,-.06,s*1.347,1.43,.07,.852,2.77);
    }
  }else g.box(interieur,-.06,0,1.43,.07,3.55,2.77);
  for(const s of [-1,1]){
    g.box(coat,-.17,s*1.78,1.48,.21,.128,2.94);
    g.box(glass,-.13,s*(.42+.08*ouverture),1.31,.074,.83,2.49);
    g.box(steel,-.18,s*(.05+.08*ouverture),1.31,.06,.052,2.49);
    g.box(steel,-.19,s*.91,1.42,.09,.075,2.71);
    g.box(coat,-.22,s*1.34,.26,.18,.84,.42);
    if(etal)g.box(bag,-.25,s*1.32,.81,.24,.84,.09);
  }
  g.box(coat,-.19,0,2.93,.32,3.82,.31);
  // L'enseigne est perpendiculaire à la façade. Les petits motifs
  // géométriques distinguent le four, le cadre et la table du restaurant.
  if(ferme)chantier(g,works,nom);
  else if(etal){
    if((ouverture||deploiement)&&!accrochage)comptoir(g,nom,stock,art,f.plateau);
    if(nom==='galerie'){
      g.box(steel,-1.188,-1.89,3.994,2.388,.062,.083);
      g.rod(steel,[-.21,-1.89,4.476],[-1.794,-1.89,3.99],.036,.036,4);
      if(accrochage){
        g.box(bag,-1.923,-1.89,3.418,.908,.063,.983);
        for(const y of [-.752,-.923])g.box(kraft,-.442,y,1.016,.138,.872,1.855);
        g.box(plate,-1.923,-1.963,3.418,.735,.061,.814);
        for(const i of [-1,1])g.box(brique,-1.923,-2.015,3.418+i*.088,.481,.062,.088);
      }else{
        tableau(g,-1.923,-1.89,3.396,art,refait);
        if(vente){
          g.box(plate,-1.645,-2.039,3.09,.301,.087,.309);
          g.oval(carmin,-1.645,-2.106,3.09,.115,.049,.119,8);
        }
      }
    }else if(nom==='table')carte(g,stock,ouverture||deploiement);
    else{
      // Relever l'enseigne au-dessus des visages vus depuis le balcon.
      g.box(rubber,-.716,-1.89,4.209,1.432,.06,.064);
      g.rod(rubber,[-.159,-1.89,4.51],[-.918,-1.89,4.21],.021);
      for(const x of [-1.25,-.84])g.rod(steel,[x,-1.89,4.207],[x,-1.89,4.044],.019);
      g.box(bag,-1.045,-1.89,3.772,.716,.137,.601);
      g.box(epi,-1.045,-1.96,3.772,.673,.013,.559);
      g.box(coat,-1.045,-1.975,3.772,.646,.026,.533);
      for(const x of [-1.154,-.936])baguette(g,[x-.074,-2.004,3.571],[x+.074,-2.004,3.965],.052,epi,craie);
    }
    const four=nom==='pain';
    const haut=four?3.415:3.18,w=.27+(four?1.234:1.47)*d;
    const z=four?haut-(.169+.008*age)*d:3.12-(.55+.027*age)*d;
    for(let i=0;i<11;i++){
      const y=-1.87+i*.34,mat=i%2&&(refait||nom==='pain')?plate:coat;
      g.panel(mat,[-.1,y,haut],[-w,y,z],[-w,y+.34,z],[-.1,y+.34,haut]);
      g.box(mat,-w,y+.17,z-.078,.048,.34,refait?.224:.16);
      if(four){
        g.rod(bag,[-w,y,z],[-.1,y,haut],.011,.008);
        g.rod(epi,[-w-.025,y,z-.142],[-w-.025,y+.34,z-.142],.009);
      }
      if(refait)g.panel(mat,[-w,y,z-.19],[-w,y+.34,z-.19],[-w,y+.17,z-(four?.227:.304)]);
      if(!refait&&i%2===0&&age>i/2)
        g.panel(usure,[-w-.026,y+.051,z-.119],[-w-.026,y+.31,z-.113],[-w-.026,y+.219,z-.038]);
    }
    if(!deploiement&&!ouverture)
      for(let j=0;j<9;j++)g.box(boots,-.345,0,.24+j*.277,.05,3.45,.249);
    if((deploiement||ouverture)&&complet){
      // Une petite ardoise sous l'enseigne se retourne en fin de service.
      const x=four?-1.045:nom==='table'?-1.932:-1.234,z=four?3.389:nom==='table'?2.537:2.853;
      g.box(carmin,x,-1.922,z,four?.556:.803,.066,four?.163:.328);
      g.box(plate,x,-1.969,z,four?.331:.494,.041,four?.055:.096);
    }else if(nom==='pain'&&cuisson){
      g.box(ampoule,-1.045,-1.975,3.412,.518,.067,.119);
    }else if(nom==='table'&&service){
      for(const s of [-1,1])g.oval(ampoule,-.473,s*1.584,1.694,.055,.076,.139,4);
    }
  }else if(nom==='porche'){
    g.rod(steel,[-.1,-.35,3.28],[-.82,-.35,3.15],.045);
    g.oval(interieur,-.81,-.35,3.02,.16,.16,.19);
  }else{
    g.box(coat,-.52,0,2.93,1.04,3.85,.127);
    for(const s of [-1,1])g.box(steel,-.92,s*1.74,2.87,.08,.08,.24);
  }
  if(!ferme&&n)paquets(g,n,nom);
  if(guirlande&&!ferme)for(let k=-4;k<=4;k++){
    const x=etal?-.32-(nom==='pain'?1.234:1.47)*d:-.43;
    const z=nom==='pain'?3.173-(.169+.008*age)*d:2.85-(etal?.55*d:0);
    g.oval(ampoule,x,k*.43,z+.009*k*k,.057,.063,.071,4);
  }
  const mesh=g.finish();
  if(cache.size>=72)cache.delete(cache.keys().next().value);
  cache.set(cle,mesh);
  return mesh;
}

// L'auréole humide se rétracte autour de la descente. Les feuilles
// restent exactement aux mêmes endroits en séchant et au retour de la pluie.
const restes=new Map();
const bordPot=-.75,impact=bordPot-.13;
const depot={pain:2.55,porche:2.61,cour:-2.49,bureau:2.462,galerie:2.38,table:3.027};
export function seuil(f){
  const {v,u}=lieux[f.nom],wet=Math.round(clamp(f.wet??0)*12);
  const n=Math.round(clamp(f.leaves??0)*21),bins=clamp(f.bins??0,0,2);
  const splash=Math.round(12*clamp(f.splash??0));
  if(!(wet||n||bins||splash))return null;
  const pot=splash&&centrePot(f.nom,f.rooms?.find(r=>r.flaque===f.splash));
  const key=[f.nom,wet,n,bins,splash,pot].join('.');
  if(restes.has(key))return restes.get(key);
  const s=section(v),g=new Volume(),largeur=u-s.east;
  const sol=(x,y,h)=>[x,y,section(v+y).z-s.z+h];
  // Bacs alignés sur la bordure, entre deux potelets. La première ligne
  // de marche est à 71 cm du bord et doit rester praticable.
  for(let k=0;k<bins;k++){
    const y=depot[f.nom]+.76*k;
    const {east,z}=section(v+y),x=east-u+.213+.035*k,h=z-s.z;
    g.box(bac,x,y,h+.537,.387,.58,.856);
    g.box(k?epi:feuillage,x,y,h+.993,.433,.615,.108);
    for(const d of [-1,1])g.rod(rubber,[x+d*.135,y-.199,h+.091],[x+d*.19,y-.199,h+.091],.09,.09,6);
  }
  if(splash){
    const y=travees[f.nom].decalage+impact,r=splash/12;
    g.oval(eclaboussure,...sol(pot,y,.025),.264*r,.337*r,.016,7);
  }
  if(wet){
    const r=wet/12;
    for(let i=0;i<3;i++){
      const x=i===2?-largeur+.28:-.394-i*.477,y=-1.98+.421*i;
      const point=k=>{
        const a=k*Math.PI/5,L=r*(.71+.36*tirage(v,i*12+k));
        return sol(x+.44*L*Math.cos(a),y+.952*L*Math.sin(a),.018);
      };
      for(let j=0;j<10;j++)g.panel(mouille,sol(x,y,.018),point(j),point((j+1)%10));
    }
  }
  for(let i=0;i<n;i++){
    const x=-largeur+.138+tirage(v,76+i)*.37,y=-2.45+5*tirage(v,31+i);
    const a=tirage(v,121+i)*Math.PI,c=.079*Math.cos(a),s=.079*Math.sin(a);
    const mat=i%3?ocre:kraft;
    g.panel(mat,sol(x+c,y+s,.041),sol(x-s*.69,y+c*.69,.086),sol(x-c,y-s,.034),sol(x+s*.69,y-c*.69,.056));
  }
  const mesh=g.finish();
  if(restes.size>=48)restes.delete(restes.keys().next().value);
  restes.set(key,mesh);
  return mesh;
}

function patine(rgb,age,wet){
  const channel=(shift,target)=>Math.round(mix(rgb>>shift&255,target,age)*(1-.19*wet));
  return channel(16,190)<<16|channel(8,164)<<8|channel(0,141);
}

export function vitrines(buffer,faces,map,p,weather,time){
  for(const f of faces){
    const {v,u,color}=lieux[f.nom];
    const wet=clamp(f.wet??0),art=toiles[f.art??f.expo],refait=f.reopened||f.works==='new';
    const age=.39*clamp((f.yearAge??0)/8);
    const actor={v,u,z:section(v).z+.14,angle:0,parked:true,id:v,person:v,
      coat:patine(refait?reprise[f.nom]:color,age,wet),accent:f.nom==='galerie'?art:0xe5bd73};
    const material=shadeFor(actor,map,p,weather,time);
    const [r,g,b]=p.horizon,d=transmission(v+12,weather.visibility);
    const paint=(rgb,l,alpha)=>rgba(r+((rgb>>16)*l-r)*d+.5,g+((rgb>>8&255)*l-g)*d+.5,b+((rgb&255)*l-b)*d+.5,alpha);
    // L'éclairement des réverbères dépasse l'unité au crépuscule.
    // Limiter la couleur avant l'empaquetage des canaux sur huit bits.
    const nuit=Math.min(1,p.lamps/2.08);
    const vitre=paint(0xf4b564,.13+(.34+.38*nuit)*f.lampe);
    const diode=paint(0xffc362,.35+.65*nuit);
    const jour=Math.sqrt(p.sky[1]),sun=material.sun;
    const colours=[];
    colours[pierre]=0xc4b59b;colours[zinc]=0x56606a;colours[terre]=0xb9613e;
    colours[feuillage]=f.season==='winter'?0x485642:0x537745;
    colours[fleur]=f.season==='summer'?0xf15247:0xe2a348;
    colours[kraft]=0xbd8956;colours[epi]=0xf1ad4b;colours[ocre]=0xd88936;
    colours[peinture]=art;colours[usure]=0xd2b99a;colours[mouille]=colours[eclaboussure]=0x636877;
    colours[ardoise]=0x202c2e;colours[craie]=0xe4ddc3;colours[bac]=0x234f3d;
    for(let i=0;i<pigments.length;i++)colours[brique+i]=pigments[i];
    function shade(m,x,y,z){
      if(m===interieur)return vitre;
      if(m===ampoule)return diode;
      if(m<pierre)return material.shade(m,x,y,z);
      const key=Math.max(0,p.sun[0]*x+p.sun[1]*y+p.sun[2]*z);
      const ambient=(.533+.214*Math.max(0,z))*jour+.026*nuit+.351*sun*key;
      // L'eau laisse voir le grain et l'éclairage du trottoir. La pluie
      // et les gouttes de l'arrosoir sèchent indépendamment.
      const alpha=m===mouille?Math.round(76*wet):m===eclaboussure?Math.round(76*clamp(f.splash)):255;
      return paint(colours[m],Math.min(1,ambient)*(1-.216*wet),alpha);
    }
    buffer.draw(devanture(f),actor,1,shade);
    const traces=seuil(f);
    if(traces)buffer.draw(traces,actor,1,shade);
    if(f.traces)for(const e of f.traces){
      const {mesh,pose}=mobilier(e,time);
      colours[affiche]=[0x328796,0x964a34,0xcc8637,0x8e3542][e.teinte];
      buffer.draw(mesh,pose,1,shade);
    }
    if(!f.rooms)continue;
    const {decalage,sol,pas}=travees[f.nom];
    for(let i=0;i<Math.min(2,f.rooms.length);i++){
      const room=f.rooms[i],lit=clamp(room.lit??0);
      const pose={v:v+decalage,u,z:actor.z+sol+pas*i,angle:0};
      const {mur,textile:lin,store,position}=decorOriel(f.nom,i);
      const textile=room.tenant?0x3c8888:lin;
      const lampe=room.lampe??lit,second=room.second??lit;
      const reflet=jour*(.055+.083*p.veil+.07*wet)*(1-.5*((room.aile??0)+(room.battant??0)));
      const jourPiece=jour*(.32-.19*store)+.13*sun*Math.max(0,-p.sun[1]);
      const gauche=room.tenant||position>.5;
      const glow=paint(mur,clamp(jourPiece+.59*(gauche?second:lampe)));
      const lamp=paint(0xffcb71,clamp(.26*jour+lampe*.86));
      const arriere=paint(mur,clamp(jourPiece*.78+.56*(gauche?lampe:second)));
      const meuble=jourPiece+.42*lampe+.12*second;
      function chambre(m,x,y,z){
        if(m===fond)return glow;
        if(m===cuisine)return arriere;
        if(m===visiteur)return paint(0x356365,.38*jour+.24*lit);
        if(m===abatJour)return lamp;
        if(m===bois||m===tissu||m===livre||m===plante){
          const rgb=m===bois?0x754533:m===tissu?textile:m===livre?0xedd4a1:0x426644;
          return paint(rgb,clamp(meuble*(.8+.2*z)+reflet));
        }
        if(m===rideau||m===pli)return paint(textile,(.41*jour+.27*lit)*(m===pli?.66:1));
        if(m>=habit&&m<=page){
          const rgb=m===habit?room.coat??0x6c4a34:m===peau?room.traits?.skin??0xcf9369:m===cheveux?room.traits?.hair??0x33262b:
            m===arrosoir?0x39897e:m===eau?0xb7e6ea:0xe5d6b1;
          return paint(rgb,clamp(.28*jour+reflet+.19*lit+.118*Math.max(0,z)));
        }
        return shade(m,x,y,z);
      }
      buffer.draw(oriel(f,i),pose,1,chambre);
      if(room.person&&!room.vacant&&fermeture(room)<1)
        buffer.draw(aLaFenetre(f,i),pose,1,chambre);
      if(room.gouttes){
        // Déborder par le bord avant, au-delà de la jardinière du dessous.
        const gouttes=new Volume(),x=centrePot(f.nom,room);
        const hauteur=pose.z+.543-(section(pose.v+impact).z+.14);
        for(let j=0;j<5;j++){
          const chute=(time*Math.sqrt(4.905/hauteur)+.2*j)%1;
          gouttes.oval(eau,x,mix(bordPot,impact,chute),.543-hauteur*chute*chute,.019,.018,.065,3);
        }
        buffer.draw(gouttes.finish(),pose,1,chambre);
      }
    }
  }
}
