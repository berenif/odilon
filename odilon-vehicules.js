import {Volume} from './odilon-volumes.js';
import {lengths} from './odilon-trafic.js';

// Les feux font partie des carrosseries. Les mêmes cotes servent aux reflets.
export const materials={paint:0,glass:1,rubber:2,steel:3,tail:4,plate:5,headlamp:6,
  brake:7,sign:8,indicator:9,coat:10,boots:11,hair:12,face:13,cloth:14,lining:15,bag:16,
  indicatorLeft:17,fur:18,screen:19,collar:20,neck:21,
  brow:22,lips:23,fold:24,trim:25,socket:26,beard:27,iris:28,lid:29,lock:30,reverse:31};
const {paint,glass,rubber,steel,tail,plate,headlamp,brake,sign,indicator,indicatorLeft}=materials;

export function bodywork(type){
  const half=lengths[type]*.5,van=type==='van',estate=type==='estate',taxi=type==='taxi';
  const compact=type==='compact',saloon=taxi||type==='saloon';
  const w=van?.984:estate?.91:saloon?.894:compact?.804:.85;
  const roof=van?2.19:estate?1.62:saloon?1.412:compact?1.558:1.518;
  const waist=van?1.03:compact?.792:saloon?.95:.868;
  return {half,w,roof,waist,van,estate,taxi,saloon,compact};
}

// Les deux fourgons se reconnaissent de dos puis de profil au virage.
// Le cadre clair suit la pente du flanc. Les bandes du primeur se
// prolongent d'un battant à l'autre, sans couvrir les poignées.
function enseigne(g,motif,w,a){
  for(const s of [-1,1]){
    const panneau=(u,z,largeur,hauteur)=>{
      const coin=(v,h)=>[s*(w-.034-.057*(h-1.013)),v,h];
      g.panel(plate,coin(u,z),coin(u+largeur,z),coin(u+largeur,z+hauteur),coin(u,z+hauteur));
    };
    if(motif==='frame'){
      panneau(-1.65,1.17,1.62,.126);
      panneau(-1.65,1.81,1.62,.126);
      panneau(-1.65,1.296,.126,.514);
      panneau(-.156,1.296,.126,.514);
      for(const z of [1.24,1.76])g.box(plate,s*.367,a+.006,z,.656,.009,.118);
      g.box(plate,s*.635,a+.006,1.5,.12,.009,.402);
    }else{
      for(const z of [1.22,1.53]){
        panneau(-2.21,z,3.04,.159);
        g.box(plate,s*.416,a+.006,z+.08,.73,.009,.159);
      }
    }
  }
}

function car(type,live,motif){
  const g=new Volume();
  const {w,half:l,waist:z,roof:h,van,estate,taxi,saloon,compact}=bodywork(type);
  const a=-l,b=l,back=a+(saloon?.66:van?.105:compact?.09:.185);
  const top=back+(van?.028:estate?.237:saloon?.64:compact?.158:.388),front=b-(van?1.22:compact?1.24:1.634);
  // Bas de caisse, pare-chocs, galbe du hayon, verrière en retrait et pavillon.
  g.hull(rubber,[[.109,w*.82,a+.23,b-.21],[.322,w-.041,a+.03,b-.041]]);
  g.hull(paint,[[.26,w-.054,a+.019,b-.04,.119],[.471,w,a,b,.145],
    [z-.174,w-.011,a+.016,b-.052,.164],[z,w-.051,back,b-.69,.159]]);
  if(van){
    g.hull(paint,[[z-.21,w-.025,a+.016,b-1.42],[h-.085,w-.106,a+.115,b-1.41]]);
  }
  g.hull(glass,[[z-.017,w-.043,back,b-.673,.112],
    [h-.084,w-.16,top,front,.148]]);
  g.hull(compact?rubber:paint,[[h-.092,w-.151,top-.058,front+.008,.108],
    [h-.023,w-.236,top+.036,front-.036],[h,w-.37,top+.162,front-.134]]);
  const r=van?.354:.284;
  for(const s of [-1,1]){
    for(const y of [a+(van?.984:.711),b-.734]){
      const axle=d=>[s*d,y,r];
      g.rod(rubber,axle(w-.176),axle(w+.004),r,r,12);
      g.rod(steel,axle(w+.005),axle(w+.012),r*.59,r*.59,10);
      g.rod(rubber,axle(w+.013),axle(w+.016),r*.34,r*.34,6);
    }
    // Montants, baguette de vitres, rétroviseurs et custodes.
    const sill=s*(w-.036),post=s*(w-.15);
    g.rod(paint,[s*(w-.135),back,z-.024],[s*(w-.234),top-.024,h-.058],van?.083:.063);
    g.rod(paint,[sill,b-.762,z],[post,front-.064,h-.025],.042);
    if(!van)g.rod(rubber,[sill,-.234,z],[post,-.191,h-.051],.047);
    g.rod(steel,[sill,back+.063,z],[sill,b-.758,z],.016);
    g.oval(paint,s*(w+.049),b-.971,z+.044,.103,.071,.061);
    if(estate)g.rod(steel,[s*.564,top+.031,h+.015],[s*.564,front-.18,h+.015],.027);
    const width=van?.146:compact?.122:saloon?.466:.312;
    const height=van?.66:compact?.374:saloon?.088:.117;
    g.box(rubber,s*(w-.215),a+.019,.681,width+.04,.063,height+.051);
    g.box(tail,s*(w-.215),a-.023,.692,width,.027,height);
    if(live){
      // Les deux lentilles ambre sont extérieures à la plage de freinage.
      // X négatif est la gauche du conducteur, même après un quart de tour.
      const lamp=s<0?indicatorLeft:indicator;
      g.box(lamp,s*(w-.115),a-.041,van?.981:.796,.137,.049,.091);
      g.box(lamp,s*(w-.086),b+.004,.653,.103,.059,.113);
    }else g.box(s>0?indicator:tail,s*(w-.161),a-.032,van?.981:.766,.135,.036,.053);
    g.box(headlamp,s*(w-.247),b-.038,.625,.334,.084,.144);
    g.rod(rubber,[s*(w-.112),a+.019,.337],[s*(w-.112),a+.019,.463],.044);
    if(van){
      g.box(steel,s*.434,a+.112,1.4,.797,.059,.98);
      g.box(paint,s*.434,a+.078,1.428,.768,.042,.882);
      g.box(rubber,s*.11,a+.009,1.03,.15,.142,.054);
    }
  }
  if(van){
    g.box(rubber,0,a+.07,1.236,.029,.116,1.69);
    if(motif)enseigne(g,motif,w,a);
  }
  else{
    g.box(rubber,0,a+.046,z-.047,.744,.032,.048);
    if(!saloon)g.rod(rubber,[-.42,back-.032,z+.04],[.18,back+.052,z+.149],.019);
    else g.box(steel,0,a+.085,z-.16,1.53,.036,.034);
  }
  g.box(rubber,0,a-.001,.486,.59,.041,.19);
  g.box(plate,0,a-.028,.486,.489,.037,.107);
  g.box(steel,0,a-.027,.694,.082,.046,.069);
  g.box(rubber,0,b-.019,.426,1.12,.061,.137);
  g.box(plate,0,b+.015,.414,.451,.025,.11);
  g.box(brake,0,top-.078,h-.116,.388,.058,.041);
  if(taxi){
    g.box(rubber,0,0,h+.025,.472,.226,.069);
    g.box(sign,0,0,h+.118,.41,.186,.134);
  }
  return g.finish();
}

const bodies=new Map();
export function automobile(type,live=false,cargo){
  const motif=live&&type==='van'&&(cargo==='frame'||cargo==='crate')?cargo:'';
  const key=live?type+'/rue/'+motif:type;
  if(!bodies.has(key))bodies.set(key,car(type,live,motif));
  return bodies.get(key);
}
