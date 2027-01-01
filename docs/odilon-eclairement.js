// Éclairage de la ville à objectif fixe. Les directions et les normales
// sont exprimées dans les axes de prise.json, les portées en mètres.
import {clamp,mix,smooth} from './odilon-stage.js';
import {rooftop} from './odilon-soleil.js';
import {axes} from './odilon-optique.js';
import {shadowMap} from './odilon-eclaircies.js';
import {colours} from './odilon-voute.js';
import {circuits} from './odilon-horaires.js';

const camera=axes();
const rad=Math.PI/180;
const arc=d=>Math.acos(-Math.tan(rooftop.lat*rad)*Math.tan(d*rad))/rad;
export const transmission=(distance,visibility)=>Math.exp(Math.log(.05)*distance/visibility);
export const declination=k=>(k-6)*3.91;
export function courses(d){
  const pos=clamp(6+d/3.91,0,12),lo=Math.min(11,Math.floor(pos));
  return {lo,hi:lo+1,part:pos-lo};
}

// Conserver la distance signée à l'entrée et à la sortie du soleil.
// L'unité est le degré d'angle horaire, quelle que soit la longueur du jour.
function boundary(light,i){
  const span=arc(declination(i)),step=span*2/255;
  const edge=new Float32Array(256);
  const h=light.angle*mix(1,span/arc(light.declination),1-smooth(0,8,light.altitude));
  for(let k=0;k<256;k++)edge[k]=h-(k*step-span);
  return edge;
}

export function sunVector({azimuth,altitude}){
  const a=rad*(azimuth-rooftop.street),b=rad*altitude;
  return [Math.sin(a)*Math.cos(b),Math.cos(a)*Math.cos(b),Math.sin(b)];
}

export function exposure(light){
  const {altitude:h,clouds,shade,visibility,rain,snow,wet,zinc,road,dhi,
    sunlit,night,blue,soleil}=light;
  const sun=sunVector(light);
  const {lo,hi,part}=courses(light.declination);
  const penumbra=.55+.86*clouds+3.33*shade+2.6*rain;
  const common=light.cloudsAbove?.base??shade;
  const veil=clamp(.17+clouds*.59+.64*rain+.33*common);
  const sunset=(1-smooth(1,28,h))*(1-.74*clouds);
  const direct=1.53*sunlit**.79*smooth(-.3,1.17,h);
  const ambient=mix(.76,1.22,smooth(-1,23,h))*(1-.07*clouds-.28*rain-.16*common+.22*clamp(dhi/200));
  const strength=mix(.128+.027*clouds,ambient,smooth(-8.1,7.6,h)**1.18);
  const sky=[strength*(1.025-.35*blue-.35*night+.045*soleil),
    strength*(1.009-.076*blue-.084*night),strength*(1.02+.72*blue+.56*night-.023*soleil)];
  const beam=[direct*(1.07+.15*sunset),direct*(.92-.32*sunset),direct*(.802-.56*sunset)];
  // Le rayon de l'appui peut être à l'ombre alors que la butte est au soleil.
  // Retrouver le faisceau incident avant d'appliquer chaque occultation locale.
  const incident=1-.91*shade;
  const cloud=light.cloudsAbove?{...shadowMap(light.cloudsAbove,sun),common,
    beam:beam.map(v=>v/incident**.79),sunlit:sunlit/incident}:null;
  return {camera,sky,beam,sun,cloud,horizon:colours(light).horizon,low:boundary(light,lo),high:boundary(light,hi),part,penumbra,
    lo,hi,visibility,veil,night,...circuits(light),sunset,wet,zinc,road,snow,shade,rain,
    stream:Math.sin(light.angle*.43+4.3*common),time:light.h};
}

// Petit noyau pur, exécuté dans un Worker ou par bandes en cas de repli.
// Chaque tableau d'entrée est un recadrage 1:1, sans filtrage des indices.
// Le ciel mobile sous la ville fournit la lumière diffusée par la brume.
export function cityKernel(){
  const {abs,exp,min,max,sqrt}=Math;
  const limit=x=>min(1,max(0,x));
  const sq=x=>x*x;
  const curve=new Uint8ClampedArray(32768),linear=new Float32Array(256),emit=new Float32Array(256);
  const contrast=new Float32Array(256),spark=new Float32Array(256);
  const path=new Float64Array(256),sunlight=new Float32Array(256);
  for(let i=0;i<256;i++){
    linear[i]=sq(i/255);
    emit[i]=(exp(i*6/255)-1)*.01;
    path[i]=sq(i/5.45);
    sunlight[i]=(1-.91*i/255)**.79;
  }
  for(let i=0;i<curve.length;i++){
    const x=i/4096;
    curve[i]=Math.round(255*min(1,1.13*sqrt(x/(x+.585))-.075+.076*exp(-135*x)));
  }
  const tone=x=>curve[min(32767,max(0,x*4096+.5))|0];
  const distance=(a,b,j,lut)=>{
    if(!a[j+1])return -40;
    const one=min(lut[a[j]],-lut[a[j+1]]);
    const two=b[j]?min(lut[a[j+2]],-lut[b[j]]):-40;
    const three=b[j+2]?min(lut[b[j+1]],-lut[b[j+2]]):-40;
    return max(one,two,three);
  };
  function lightThrough(a,b,c,d,j,p,delta=p.penumbra){
    const t=distance(a,b,j,p.low),u=distance(c,d,j,p.high);
    // Interpolation des bords proches. Limiter la portée de l'interpolation
    // quand un petit intervalle s'ouvre ou disparaît entre deux saisons.
    const m=delta*1.25+3.04;
    const v=max(-m,min(m,t))*(1-p.part)+max(-m,min(m,u))*p.part;
    const x=limit(.5+.5*v/delta);
    return x*x*(3-2*x);
  }
  // Sur le site rouvert sans réseau dans une saison absente du cache,
  // interpoler l'éclairement obtenu, jamais les octets qui codent les heures.
  function annual(crop,p,...layers){
    const {w,x0,width,height}=crop;
    if(layers.every(m=>m.length===w*height*4))return null;
    const cols=width/8,rows=height/8,size=cols*rows;
    function reduce(layer){
      if(layer.length===size*4)return layer;
      const out=new Uint8ClampedArray(size*4);
      for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
        const k=4*((y*8+4)*w+min(w-1,max(0,x*8+4-x0)));
        const j=(x+cols*y)*4;
        out[j]=layer[k];out[j+1]=layer[k+1];out[j+2]=layer[k+2];
      }
      return out;
    }
    const [a,b,c,d]=layers.map(reduce);
    const grid=new Float32Array(size);
    for(let i=0;i<size;i++)grid[i]=lightThrough(a,b,c,d,i*4,p);
    return (x,y)=>{
      const u=max(0,min(cols-1,(x+x0-3.5)/8)),v=max(0,min(rows-1,(y-3.5)/8));
      const i=min(cols-2,u|0),j=min(rows-2,v|0),k=i+j*cols;
      const upper=grid[k]+(u-i)*(grid[k+1]-grid[k]);
      const lower=grid[k+cols]+(u-i)*(grid[k+cols+1]-grid[k+cols]);
      return upper+(v-j)*(lower-upper);
    };
  }
  function prepare(p){
    for(let i=0;i<256;i++){
      contrast[i]=exp(-2.995732274*path[i]/p.visibility);
      spark[i]=exp(-2.09*path[i]/p.visibility);
    }
  }
  // Portée le long du rayon Cycles, et non profondeur sur l'axe optique.
  // Coordonner les deux recadrages par l'abscisse du capteur entier.
  function shadow(cloud,a,b){
    const {cols,data}=cloud;
    const i=a|0,j=b|0,n=i+j*cols;
    const lo=data[n]+(a-i)*(data[n+1]-data[n]);
    const hi=data[n+cols]+(a-i)*(data[n+cols+1]-data[n+cols]);
    return lo+(b-j)*(hi-lo);
  }
  function render(maps,p,crop,out,start,end,street){
    const {w,x0,height,width}=crop;
    const {ciel:base,mur:pig=base,versants:tilt,relief:geo,veille:lamp,logement:room,eau,circuits:groups}=maps;
    const near=maps['soleil-'+p.lo+'-0'],other=maps['soleil-'+p.lo+'-1'];
    const high=maps['soleil-'+p.hi+'-0'],second=maps['soleil-'+p.hi+'-1'];
    const {night,rooms,lamps,sky,sun}=p;
    const cloud=crop.fullRoad?null:p.cloud,beam=cloud?cloud.beam:p.beam;
    const [sx,sy,sz]=sun;
    const daytime=beam[0]>.0001&&near&&high&&other&&second;
    const soft=daytime&&annual(crop,p,near,other,high,second);
    const dark=lamps>.00001&&lamp,interior=rooms>.00001&&room;
    const wetX=crop.fullRoad?0:width*.44|0,wetW=crop.fullRoad?width:(width*.58|0)-wetX,
      wetY=crop.fullRoad?0:height-(height*.37|0);
    const {forward,right,down,focus}=p.camera;
    const scale=p.camera.orthographic?0:1/(height*focus);
    // Projeter les axes une seule fois. La grille déborde d'une maille
    // les portées et les angles extrêmes du capteur.
    const rx=cloud?right[0]-right[2]*cloud.dx:0,ry=cloud?right[1]-right[2]*cloud.dy:0;
    const edge=cloud?p.penumbra-3.33*p.shade:p.penumbra;
    for(let y=start;y<end;y++){
      const block=street&&y>=crop.street.y&&y<crop.street.y+crop.street.h?crop.street:null;
      const v=(y+.5-.5*height)*scale;
      const vx=forward[0]+down[0]*v,vy=forward[1]+down[1]*v,vz=forward[2]+down[2]*v;
      const ax=cloud?vx-vz*cloud.dx:0,ay=cloud?vy-vz*cloud.dy:0;
      for(let x=0,j=4*w*y;x<w;x++,j+=4){
        const z=geo[j],cover=geo[j+2];
        if(!cover||z===0)continue;
        const id=geo[j+1]%100;
        const glass=(id>=24&&id<=29)||id===40;
        const metal=(id>=12&&id<=14)||id===15||id===17||id===18;
        const paving=id===31||id===32;
        const lit=glass||id===30;
        const u=(x+x0+.5-.5*width)*scale;
        let transmissionSun=1,coverSky=0,penumbra=edge;
        if(cloud){
          const k=path[z]/(cloud.step*sqrt(1+u*u+v*v));
          const shade=shadow(cloud,cloud.mid+(ax+u*rx)*k,(ay+u*ry)*k);
          transmissionSun=sunlight[(255*shade+.5)|0];
          coverSky=shade-cloud.common;
          penumbra+=3.33*shade;
        }
        // Normale comprimée sur un octaèdre (U,Z,-V).
        let nx=(tilt[j]-128)/96,nz=(tilt[j+1]-128)/96;
        const ny=abs(nx)+abs(nz)-1;
        if(ny>0){
          const u=nx;
          nx=(nx<0?-1:1)*(1-abs(nz));
          nz=(nz<0?-1:1)*(1-abs(u));
        }
        const inv=1/sqrt(nx*nx+ny*ny+nz*nz);
        const facing=max(0,(nx*sx+ny*sy+nz*sz)*inv);
        const horizontal=max(0,nz*inv);
        const catchment=tilt[j+2]/255;
        const water=catchment*(metal?p.zinc:paving?p.road:p.wet);
        const glisten=glass||metal||id===19||water>.015;
        // Une surface mate à contre-jour n'utilise aucun intervalle de soleil.
        // Conserver ceux du sol pour les ombres des passants et des véhicules.
        const sunOn=!daytime||(!facing&&!glisten&&!block)?0:
          soft?soft(x,y):lightThrough(near,other,high,second,j,p,penumbra);
        // Petite fenêtre de profondeur pour les objets mobiles. Séparer la
        // pierre des trottoirs de celle des murs par la normale de Cycles.
        if(block&&x+x0>=block.x&&x+x0<block.x+block.w){
          const i=4*((y-block.y)*block.w+x+x0-block.x);
          street[i]=z;
          street[i+1]=id===1&&horizontal>.84?101:id;
          street[i+2]=255*sunOn*transmissionSun;
          street[i+3]=eau?eau[4*((y-wetY)*wetW+x+x0-wetX)+2]:128;
        }
        const soaked=1-water*(metal?.31:glass?.076:paving?.48:.244);
        let spec=0;
        if(glisten&&sunOn>0){
          const norm=1/sqrt(1+u*u+v*v);
          const ax=sx-(vx+u*right[0])*norm,ay=sy-(vy+u*right[1])*norm,az=sz-(vz+u*right[2])*norm;
          const half=max(0,(ax*nx+ay*ny+az*nz)*inv/sqrt(ax*ax+ay*ay+az*az+.000001));
          // Une tôle laminée accroche un éclat plus étroit que le cuivre
          // oxydé. Le film d'eau resserre le reflet sur les pans exposés.
          const zinc=id>=12&&id<=14,copper=id===17||id===18;
          const spread=glass?580:zinc?(id===12?56:id===13?73:91)+38*water:
            copper?32+30*water:id===15?39+24*water:24+80*water;
          const intensity=glass?1.26:zinc?.28+water*.67:copper?.16+water*.46:
            id===15?.09+water*.36:id===19?.088:.057*water;
          spec=half>.723?intensity*exp((half-1)*spread)*sunOn:0;
        }
        // À l'ombre, la lumière diffuse plus bleue du ciel prend le dessus.
        // Les reflets directs et la lumière renvoyée par la pierre baissent
        // au même endroit. Les lampes et la brume sont composées ensuite.
        const redSun=beam[0]*transmissionSun;
        const bounce=1+(glass?.06:.14)*redSun*(.4+.6*horizontal);
        const env=soaked*bounce*(glass?1+.24*p.veil+.047*p.stream:1);
        const dir=soaked*sunOn*facing*(glass?.36:metal?1.27:1);
        const frost=p.snow*catchment*horizontal*.16;
        const reflection=spec+frost;
        const sheen=water*(metal?.092:glass?.059:paving?.054:.012)*(.49+.51*horizontal)+
          (glass?.028*night+.013*p.veil+.021*p.sunset:0);
        let r=sky[0]*(1-.25*coverSky)*(linear[base[j]]*env+sheen*.72+frost)+redSun*(linear[pig[j]]*dir+reflection);
        let g=sky[1]*(1-.17*coverSky)*(linear[base[j+1]]*env+sheen*.89+frost)+beam[1]*transmissionSun*(linear[pig[j+1]]*dir+reflection);
        let b=sky[2]*(1-.06*coverSky)*(linear[base[j+2]]*env+sheen+frost)+beam[2]*transmissionSun*(linear[pig[j+2]]*dir+reflection);
        // Toits proches, jusqu'au pan coupé (portée codée en racine
        // carrée, 74 ≈ 184 m). Le relief exclut meneaux et garde-corps.
        // Relire le décor de Cycles en lumière diffuse, sans allumer les
        // ampoules. La réflexion du ciel reste devant le mobilier.
        const proche=!crop.fullRoad&&glass&&z<=74&&!!room;
        let transmission=1;
        if(proche){
          // Bord gauche de la lucarne à coquille, projeté depuis le
          // châssis de Haussmann. Le lin retombe en plis derrière le verre.
          const u=x+x0-2068-(y-788)*.016;
          if(id===28&&y>=788&&y<862&&u>=0&&u<17){
            const pli=.5+.5*Math.cos(u*1.48);
            const lin=limit(15-u+2*Math.cos((y-788)*.067))*(.48+.38*pli);
            transmission-=lin;
            r+=sky[0]*lin*.114;
            g+=sky[1]*lin*.079;
            b+=sky[2]*lin*.049;
          }
          const clair=(1-night)*(1-.57*p.veil)*(1-.37*water);
          const detail=limit((room[j]+room[j+1]+room[j+2]-54)/315);
          const diffus=transmission*clair*detail*(.093+.051*sunOn*transmissionSun*facing);
          r+=sky[0]*diffus;
          g+=sky[1]*diffus*.89;
          b+=sky[2]*diffus*.76;
        }
        // Le feuillage et la pelouse de Central Park gardent leurs ombres
        // et leurs reflets quand leurs pigments changent avec la saison.
        if(crop.fullRoad&&(id===41||id===42)){
          const autumn=p.autumn*(1-p.winter)*(id===42?1:.32);
          r+=g*(.95*autumn+.18*p.winter);
          b+=g*.22*p.winter;
          g*=1-.42*autumn-.43*p.winter;
        }
        let display=contrast[z];
        if(dark||interior){
          let lr=0,lg=0,lb=0;
          if(dark){
            lr=emit[lamp[j]];lg=emit[lamp[j+1]];lb=emit[lamp[j+2]];
            if(paving&&eau&&water>.01&&y>=wetY&&x+x0>=wetX&&x+x0<wetX+wetW){
              // Le film d'eau disparaît en premier sur les bosses de l'asphalte.
              const i=4*((y-wetY)*wetW+x+x0-wetX);
              const film=water*(1.68-.68*water);
              const patches=limit((film+.9*eau[i+2]/255-.938)*3.4);
              const wash=film*patches;
              const highlight=(emit[eau[i]]+eau[i+1]/255*.977)*wash;
              lr=lr*(1-wash)+highlight;
              lg=lg*(1-wash)+highlight*.53;
              lb=lb*(1-wash)+highlight*.219;
            }
            const gain=groups&&p.city?p.city[groups[j+2]]:1;
            const energy=lamps*gain*(id===11?1.69:id===30?.118+.142*limit(-ny*inv):1);
            lr*=energy;lg*=energy;lb*=energy;
          }
          if(interior){
            const circuit=groups?groups[j]+(groups[j+1]<<8):0;
            const voile=proche&&circuit?.66+.44*((circuit*7)%11)/10:1;
            const level=rooms*transmission*voile*(groups&&p.homes?p.homes[circuit]:1);
            lr+=level*emit[room[j]];lg+=level*emit[room[j+1]];lb+=level*emit[room[j+2]];
          }
          if(lit)display+=(spark[z]-display)*limit(lr*8);
          r+=lr;g+=lg;b+=lb;
        }
        out[j]=tone(r);out[j+1]=tone(g);out[j+2]=tone(b);
        out[j+3]=cover*display;
      }
    }
  }
  return {prepare,render,lightThrough,tone};
}
