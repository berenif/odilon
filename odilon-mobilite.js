import {traveller} from './odilon-passants.js';
import {automobile} from './odilon-vehicules.js';
import {Volume} from './odilon-volumes.js';
import {hash} from './odilon-vent.js';

function autobus(){
  const g=new Volume();
  g.box(0,0,0,1.66,2.38,9,2.63);
  g.box(1,0,0,2.1,2.4,9.03,1.27);
  g.box(10,0,0,1.04,2.41,9.05,.35);
  g.box(2,0,4.54,2.72,2.25,.04,.32);
  g.box(8,0,4.57,2.73,1.48,.02,.1);
  g.box(0,0,-1.7,3.06,1.8,3.6,.24);
  for(const s of [-1,1]){
    for(let i=-4;i<=4;i++)g.box(2,s*1.21,i,2.07,.04,.07,1.33);
    for(const y of [-2.9,2.9]){
      g.rod(2,[s*1.01,y,.47],[s*1.26,y,.47],.47,.47,18);
      g.rod(3,[s*1.26,y,.47],[s*1.27,y,.47],.26,.26,16);
    }
    g.box(6,s*.86,4.55,.72,.44,.07,.17);
  }
  return g.finish();
}
const bus=autobus();
function seated(mesh){
  // Plier les hanches, puis les genoux au bord du banc.
  const vertices=mesh.vertices.slice();
  for(let i=0;i<vertices.length;i+=3){
    const z=vertices[i+2];
    vertices[i+1]+=Math.max(0,Math.min(.43,.92-z));
    vertices[i+2]-=Math.max(0,Math.min(.43,z-.49));
  }
  return {...mesh,vertices};
}

// Les poses des articulations sont partagées. La projection de chaque sommet
// est recalculée par le même tampon de profondeur que rue Laffitte.
export function silhouettes(){
  const poses=new Map();
  return (a,w)=>{
    const {id,kind,vehicle,stopped}=a;
    if(vehicle){
      a.type=kind==='bus'?'van':kind;
      a.brake=stopped?1:0;
      if(kind==='taxi')a.paint=0xffb000;
      if(kind==='bus'){a.paint=0xe4e8eb;a.coat=0x245697}
      return kind==='bus'?bus:automobile(kind);
    }
    const pose=stopped?0:Math.floor(a.gait*24);
    a.type=kind==='bike'?'bike':'walk';
    a.person=id;
    a.outfit=w.temperature<9?'winter':w.temperature>23?'summer':undefined;
    if(kind==='bike')return traveller({...a,speed:3},pose);
    const cover=w.rain>.06&&hash(id+92)<.74&&kind==='walk';
    const person=2+id%6;
    const key=[kind,person,pose,cover,stopped,a.outfit].join('/');
    if(!poses.has(key)){
      const mesh=traveller({type:'walk',person,kind,state:kind==='chat'?'chat':stopped?'wait':'walk',
        time:pose/24*3,expression:.6+.4*Math.sin(pose*Math.PI/12),outfit:a.outfit,
        height:1.76,width:.42,speed:stopped?0:1.39,gait:pose/24,stride:1.39,
        arm:.22,lean:.058,umbrella:cover?1:0,angle:0,dogX:1,dogY:8,u:0,v:0});
      if(poses.size>=360)poses.delete(poses.keys().next().value);
      poses.set(key,kind==='sit'?seated(mesh):mesh);
    }
    return poses.get(key);
  };
}

// Pour une silhouette de quelques dizaines de pixels, fusionner les sommets
// voisins dans le repère du corps avant la projection, jamais dans l’image.
const reduced=new WeakMap();
export function distant(mesh){
  if(reduced.has(mesh))return reduced.get(mesh);
  const g=new Volume(),points=new Map(),index=[];
  const {vertices:v,faces:f}=mesh;
  for(let i=0;i<v.length;i+=3){
    const x=v[i],y=v[i+1],z=v[i+2];
    const id=Math.round(x*11)+128*Math.round(y*11)+16384*Math.round(z*11);
    if(!points.has(id))points.set(id,g.point(x,y,z));
    index.push(points.get(id));
  }
  for(let i=0;i<f.length;i+=4){
    const a=index[f[i]],b=index[f[i+1]],c=index[f[i+2]];
    if(a!==b&&b!==c&&a!==c)g.face(f[i+3],a,b,c);
  }
  const result=g.finish();
  reduced.set(mesh,result);
  return result;
}
