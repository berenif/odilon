// Repère de la fenêtre. x et z désignent un même point physique du rebord
// quelle que soit la taille de l'écran. y descend dans l'image seulement.
export const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n));
export const mix=(a,b,t)=>a+(b-a)*t;
export const ease=t=>t*t*(3-2*t);
export const smooth=(a,b,t)=>ease(clamp((t-a)/(b-a)));
export const place=(x,z)=>({x:clamp(x,-1,1),z:clamp(z,-1,1)});
// Une feuille sèche abrite le creux d'une fissure dans la pierre.
export const hideout=Object.freeze(place(.395,-.06));
export const blend=(a,b,t)=>({x:mix(a.x,b.x,t),z:mix(a.z,b.z,t)});
// Conserver la clé des anciennes sauvegardes. « fer » correspond désormais
// à la lèvre extérieure du même appui en pierre.
export const rail=at=>at.site==='fer';
export const objects=['noisette','brindille','plume','feuille','cerneau'];
export const sizes={
  noisette:[24,24],brindille:[69,29],plume:[83,29],feuille:[69,23],cerneau:[16,12]
};
export const ankleAt=(turn,side)=>{
  const c=Math.cos(turn);
  return (3-side*11*c)*c-side*27*Math.sin(turn);
};

// Très légère plongée du regard depuis la fenêtre. Un pied plus
// proche est plus bas dans l'image, sauf si les deux pattes longent le bord.
export const ankleDepth=(turn,side)=>-.196*((3-side*11*Math.cos(turn))*Math.sin(turn)+side*27*Math.cos(turn));

// Déport du bassin au-dessus du tarse porteur. Le cou compense ce même
// déport dans la projection du regard. L'appui étroit limite le roulis.
export const hipShift=(weight,stride,edge)=>(5.9+stride*(2.75-1.45*edge))*weight;

// Une vue de rue n'a ni montants ni surface de contact. Au balcon, la
// rue et la pierre se partagent exactement la même ligne de séparation.
export function streetFrame(w,h){
  return {w,h,sy:h/941,left:0,right:w,seam:h,apron:h};
}

function clipBand(c,{w,left=0,right=w},top,bottom){
  c.beginPath();c.rect(left,top,right-left,bottom-top);c.clip();
}
export const clipOpening=(c,f)=>clipBand(c,f,0,f.h);
export const clipStreet=(c,f)=>clipBand(c,f,0,f.seam);
export const clipStone=(c,f)=>clipBand(c,f,f.seam,f.apron);

export function frameOf(w,h){
  const ratio=w/h,portrait=1-smooth(.61,1.31,ratio);
  // Même focale sur les deux axes. On coupe le champ latéral sur les
  // petits écrans et le haut du ciel au-delà du format de la fenêtre.
  const unit=Math.max(h/941,w/1672);
  const x0=Math.min(0,w-1672*unit)*mix(.5,.526,portrait),y0=Math.min(0,h-941*unit)*.73;
  const px=u=>x0+u*unit,py=v=>y0+v*unit;
  const left=Math.max(px(196),w*.037),right=Math.min(px(1599),w*.981);
  const seam=h*.961,apron=h,mid=h*.981,depth=h*.0077;
  const barY=()=>seam+.003*h;
  // La découpe de l'appui reste à la même hauteur en portrait.
  const sx=unit*1672/1536,sy=h/941,X=u=>x0+sx*u;
  const Y=v=>v<735?mix(y0,seam,v/735):mix(seam,h,(v-735)/220);
  const center=(left+right)*.5-.016*w;
  const span=(right-left)*.449,scaleAtCenter=Math.min(h/1190,w/675);
  const scale=z=>1+z*.035;
  const floor=p=>({x:center+span*p.x*(1+p.z*.019),y:mid+p.z*depth});
  const ground=p=>{
    const z=clamp((p.y-mid)/depth,-1,1);
    return place((p.x-center)/(span*(1+z*.019)),z);
  };
  const at=p=>{
    const pos=floor(p);
    if(!rail(p))return {...pos,s:scaleAtCenter*scale(p.z)};
    return {x:pos.x,y:barY(pos.x)+3.6*sy,s:scaleAtCenter*.91};
  };
  // La sécurité est mesurée depuis les montants, pas depuis l'écran.
  const safe=(p,face)=>{
    const {x,s}=at(p),pad=s*219,tail=s*(rail(p)?226:282);
    const low=left+(face===1?tail:pad),high=right-(face===1?pad:tail);
    const pos=clamp(x,low,Math.max(low,high));
    return {...p,x:clamp((pos-center)/(span*(1+p.z*.019)),-.92,.92)};
  };
  const prop=(id,p)=>{
    const a=floor(p),[u,v]=sizes[id];
    const k=scaleAtCenter*scale(p.z);
    return {...a,w:u*k,h:v*k,cx:a.x,cy:a.y-v*k*.49,s:k};
  };
  return {w,h,sx,sy,x0,y0,X,Y,px,py,unit,left,right,mid,depth,span,barY,seam,apron,
    scaleAtCenter,scale,portrait,floor,ground,at,safe,prop};
}
