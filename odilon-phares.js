import {clamp,smooth} from './odilon-stage.js';
import {hash} from './odilon-vent.js';
import {cityKernel,transmission} from './odilon-eclairement.js';
import {lamps,project} from './odilon-voie.js';
import {indexOf,rgba} from './odilon-relief.js';
import {materials} from './odilon-vehicules.js';
import {tirage} from './odilon-hasard.js';

const {tone}=cityKernel();
const {paint,glass,rubber,steel,tail,plate,headlamp,brake,sign,indicator,coat,boots,hair,face,
  cloth,lining,bag,indicatorLeft,fur,screen,collar,neck,brow,lips,fold,trim,socket,beard,
  iris,lid,lock,reverse}=materials;
const linear=q=>[q>>16,q>>8&255,q&255].map(c=>(c/255)**2);
const cars=[0xd4d3c9,0x29303c,0x404550,0xb0b3b0,0x365877,0x273b42,0x98312a,0x252731,
  0xaea694,0xdbdad4,0x898c92,0x76483f,0x39464d,0x344163].map(linear);
const lacquer=cars.concat([0x795b63,0x4c6455,0xa07a40,0x65818e,0x716757,0xd5d9dc].map(linear));
const jackets=[0x3f4a61,0xaf8465,0x2a3641,0x703237,0x566367,0x273542,0x322c34,0xb69343,
  0x405648,0x614843,0x7d8174,0x373245].map(linear);
const summer=[0x789399,0xc3b3a1,0xc08d79,0xc5c8c0,0x536e82,0x688175,0xa65a50].map(linear);
const winter=[0x343b49,0x554340,0x363538,0x7c614d,0x4f5655,0x283240,0x602e34].map(linear);
const fabrics=[0x903336,0x334563,0xb8883f,0x284943,0x343448,0x2e333c,0x605261,0x343a4b].map(linear);
const skins=[0x885940,0xc79974,0xc49782,0xdbb596,0x684231,0xae7c62].map(linear);
const hairstyles=[0x382824,0x252329,0x5e493d,0x938776,0x745541].map(linear);
const trousers=[0x272730,0x414c61,0x343338,0x544e49,0x36434c,0x28272a].map(linear);
const furs=[0xb17b4c,0x43332a,0x937861,0x433f37].map(linear);
const kraft=linear(0xae8054),crust=linear(0xe4b163),leaves=linear(0x50724e);
const blooms=[0xe18466,0xecc055,0xd95168,0xefe3ca].map(linear);
const pick=(palette,id)=>palette[Math.floor(hash(id)*palette.length)];
const ink=[];
ink[glass]=linear(0x263645);
ink[rubber]=linear(0x171820);
ink[steel]=linear(0x999ca2);
ink[tail]=linear(0x8c1f1b);
ink[plate]=linear(0xe4e1d2);
ink[headlamp]=linear(0xb1b5b7);
ink[brake]=linear(0x651b1c);
ink[sign]=linear(0xe0dbb4);
ink[indicator]=ink[indicatorLeft]=linear(0xb3381a);
ink[screen]=linear(0x7394a1);
ink[boots]=linear(0x2b3140);
ink[hair]=linear(0x3b2a25);
ink[bag]=linear(0x413632);

export function lightsOn(l){
  return Math.max(1-smooth(-2.8,5.1,l.altitude),.68*l.rain,.66*l.snow,
    .82*(1-smooth(500,3400,l.visibility)));
}

function sunshine(map,a){
  const pos=project(a.u,a.v,a.z);
  let numerator=0,weight=0;
  for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){
    const k=4*indexOf(pos.x+i*3,pos.y+j);
    if(k<0||k>=map.length||Math.abs((map[k]/5.45)**2-pos.depth)>12)continue;
    numerator+=map[k+2];
    weight+=255;
  }
  return weight?numerator/weight:0;
}

// Modulation locale par les foyers. Le reflet se déplace sur la carrosserie
// quand la voiture sort de la zone éclairée, même quand le ciel est immobile.
function lanterns(a,power){
  const lights=[];
  if(power<.0001)return lights;
  for(const l of lamps){
    const u=l.u-a.u,v=l.v-a.v,w=l.z-a.z-.94,d=u*u+v*v+w*w;
    if(d>22*22)continue;
    const r=1/Math.sqrt(d),x=u*r,y=v*r,z=w*r;
    const energy=power*Math.min(1,56/d)*(1-smooth(112,484,d));
    const k=1/Math.sqrt(2-2*y+.144*z+.0052);
    lights.push({x,y,z,energy,hx:x*k,hy:(y-1)*k,hz:(z+.072)*k});
  }
  return lights;
}

export function pigments(a){
  const {id,type,person}=a;
  const colour=cars[a.colour]??(type==='taxi'?cars[1]:type==='van'?cars[0]:pick(cars,id+19));
  const colours=ink.slice();
  colours[paint]=colour;
  colours[coat]=pick(jackets,id+222);colours[face]=pick(skins,id+47);
  colours[cloth]=colours[lining]=pick(fabrics,id-81);
  if(person!=null){
    // L'accent de couleur et la coupe suivent la personne. La saison
    // change le manteau sans changer la peau, les cheveux ou le foulard.
    const trait=(list,n)=>list[Math.floor(tirage(person,n)*list.length)];
    colours[hair]=trait(hairstyles,142);colours[face]=trait(skins,143);
    colours[boots]=trait(trousers,145);
    const palette=a.outfit==='winter'?winter:a.outfit==='summer'?summer:jackets;
    colours[coat]=a.coat!=null?linear(a.coat):a.outfit?trait(palette,146):colours[coat];
    colours[cloth]=colours[lining]=a.accent==null?trait(fabrics,147):linear(a.accent);
    // Les bouquets et le pain ne sont jamais portés par le promeneur
    // du chien. Réutiliser ces pigments mats sans ajouter de circuit lumineux.
    const cargo=a.cargo??(a.kind==='groceries'&&!a.courier?'shopping':null);
    colours[fur]=trait(furs,144);
    if(cargo&&a.kind!=='dog'){
      const flowers=cargo==='flowers';
      colours[fur]=flowers?pick(blooms,id+18):crust;
      colours[bag]=flowers?leaves:kraft;
    }
  }else if(a.signal!=null&&a.colour==null&&type!=='taxi'){
    colours[paint]=type==='van'&&tirage(id,161)<.66?cars[0]:pick(lacquer,id+19);
  }
  if(type==='walk'||type==='bike'||type==='kick'||type==='scooter'){
    colours[collar]=colours[coat].map(v=>.52*v);
    colours[neck]=colours[face].map(v=>.52*v);
    colours[brow]=colours[face].map((v,i)=>.36*v+.15*colours[hair][i]);
    colours[iris]=colours[face].map((v,i)=>.108*v+.16*colours[hair][i]);
    colours[lid]=colours[face].map(v=>.64*v+.016);
    colours[socket]=colours[face].map(v=>.69*v);
    colours[lock]=colours[hair].map(v=>1.085*v+.002);
    colours[reverse]=colours[cloth].map(v=>.61*v);
    colours[beard]=colours[face].map((v,i)=>.39*v+.34*colours[hair][i]);
    colours[lips]=colours[face].map((v,i)=>v*(i===0?.63:.36));
    colours[fold]=colours[coat].map(v=>.76*v);
    colours[trim]=colours[coat].map(v=>Math.min(1,1.12*v+.008));
  }
  return colours;
}

// Le replay de l'atelier a un unique virage à droite. En direct, la
// simulation a déjà choisi le côté et l'instant de chaque impulsion.
export const blinking=(a,t)=>!a.parked&&(a.signal==null?
  a.v>534&&a.angle>=0&&a.angle<1.43&&(t*1.52)%1<.48:a.signal!==0&&a.blink);

export function shadeFor(a,map,p,l,t){
  const {angle,parked}=a;
  const lights=lanterns(a,p.lamps);
  const c=Math.cos(angle),s=Math.sin(angle);
  const colours=pigments(a);
  const light=lightsOn(l),sun=sunshine(map,a),distance=a.v+12;
  const display=transmission(distance,l.visibility),spark=Math.exp(-2.09*distance/l.visibility);
  const alpha=(a.alpha??1)*display,opacity=Math.round((a.alpha??1)*255);
  const [airR,airG,airB]=p.horizon;
  const stop=parked?0:a.brake??0;
  const tailPower=parked?0:.1+.78*light+2.55*stop;
  const turn=blinking(a,t)?a.signal??1:0;
  const [sx,sy,sz]=p.sun,[r,g,b]=p.sky;
  const shine=.63+.43*l.road;
  // Depuis le trottoir, le ciel éclaire davantage le côté de la chaussée.
  // Conserver le modelé des manches et des joues à l'ombre des immeubles.
  const ciel=a.type==='walk'?.087*(a.side??-1):0;
  const shade=(mat,x,y,z)=>{
    let u=x*c+y*s,v=y*c-x*s;
    // Les surfaces sont à double face. Orienter la normale vers l'objectif.
    if(v+.02*u-.073*z>0){u=-u;v=-v;z=-z}
    const [red,green,blue]=colours[mat];
    const gloss=mat===paint||mat===glass||mat===steel;
    const overhead=Math.max(0,z),up=.205+.29*overhead;
    const ambient=(up+ciel*u)*(mat===lining?.72:1);
    const key=sun*Math.max(0,sx*u+sy*v+sz*z);
    let local=.012*p.lamps,warm=0,cold=0;
    for(const l of lights){
      local+=l.energy*(.009+.094*Math.max(0,u*l.x+v*l.y+z*l.z));
      if(gloss){
        const spec=Math.max(0,u*l.hx+v*l.hy+z*l.hz);
        warm+=l.energy*(.22*spec**24+.024*spec**5)*shine;
      }
    }
    if(gloss){
      const reflect=z*(-v+.072*z)*2-.072;
      const lobe=clamp(.15+reflect*.86);
      cold=(mat===glass?.31:mat===steel?.36:.102)*lobe*shine;
    }
    let R=(r*ambient+p.beam[0]*key+local)*red+r*cold*.74+warm;
    let G=(g*ambient+p.beam[1]*key+local*.59)*green+g*cold*.89+warm*.59;
    let B=(b*ambient+p.beam[2]*key+local*.27)*blue+b*cold+warm*.28;
    let glow=0;
    if(mat===tail||mat===brake){
      glow=mat===brake?stop*1.63:tailPower;
      R+=glow;G+=glow*.022;B+=glow*.009;
    }else if(mat===headlamp&&!parked){
      glow=.12+light*2.7;
      R+=glow;G+=glow*.94;B+=glow*.78;
    }else if(mat===indicator&&turn===1||mat===indicatorLeft&&turn===-1){
      glow=2.1;R+=glow;G+=.57;B+=.035;
    }else if(mat===screen){
      R+=.14;G+=.23;B+=.26;
    }else if(mat===sign&&!parked){
      glow=.16+light*.61;R+=glow*.67;G+=glow;B+=glow*.69;
    }else if(mat===plate&&!parked){
      R+=light*.098;G+=light*.089;B+=light*.082;
    }
    // La brume entre le balcon et la rue reprend le fond de ciel. Un
    // véhicule opaque doit encore cacher une bande blanche par temps de pluie.
    const d=glow?spark:display;
    return rgba(airR+(tone(R)-airR)*d+.5,airG+(tone(G)-airG)*d+.5,
      airB+(tone(B)-airB)*d+.5,opacity);
  };
  return {shade,sun,alpha,tailPower,turn};
}
