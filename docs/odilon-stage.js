// Repère du balcon. x et z désignent un même point physique du rebord
// quelle que soit la taille de l'écran. y descend dans l'image seulement.
export const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n));
export const mix=(a,b,t)=>a+(b-a)*t;
export const ease=t=>t*t*(3-2*t);
export const smooth=(a,b,t)=>ease(clamp((t-a)/(b-a)));
export const place=(x,z)=>({x:clamp(x,-1,1),z:clamp(z,-1,1)});
// Une feuille sèche abrite le creux d'une fissure dans la pierre.
export const hideout=Object.freeze(place(-.603,.018));
export const blend=(a,b,t)=>({x:mix(a.x,b.x,t),z:mix(a.z,b.z,t)});
export const rail=at=>at.site==='fer';
export const objects=['noisette','brindille','plume','feuille','cerneau'];
export const sizes={
  noisette:[19,20],brindille:[69,25],plume:[83,29],feuille:[69,23],cerneau:[16,12]
};
export const ankleAt=(turn,side)=>{
  const c=Math.cos(turn);
  return (3-side*11*c)*c-side*27*Math.sin(turn);
};

// Très légère plongée du regard depuis la fenêtre. Un pied plus
// proche est plus bas dans l'image, sauf sur le fer horizontal.
export const ankleDepth=(turn,side)=>-.196*((3-side*11*Math.cos(turn))*Math.sin(turn)+side*27*Math.cos(turn));

export function frameOf(w,h){
  const ratio=w/h,portrait=1-smooth(.61,1.31,ratio);
  // Ajustement commun aux cinq expositions du même négatif. Les lignes
  // 497 et 735 sont la main courante et le bord éloigné de la pierre.
  const sy=Math.max(h/1024,Math.min(w/1536,h/867));
  const sx=Math.max(w/1536,sy*.86);
  const x0=(w-1536*sx)*mix(.5,.457,portrait),y0=(h-1024*sy)*.61;
  const X=u=>x0+u*sx,Y=v=>y0+v*sy;
  const seam=Y(735),mid=Y(844),apron=Y(955),depth=sy*78;
  const barY=x=>Y(495.7+Math.sin((x-x0)/sx*.004-1)*1.3+(x-x0)/sx*.0017);
  const span=w*.393,scaleAtCenter=Math.min(h/553,w/589);
  const scale=z=>1+z*.088;
  const floor=p=>({x:w*.5+span*p.x*(1+p.z*.047),y:mid+p.z*depth});
  const ground=p=>{
    const z=clamp((p.y-mid)/depth,-1,1);
    return place((p.x-.5*w)/(span*(1+z*.047)),z);
  };
  const at=p=>{
    const pos=floor(p);
    if(!rail(p))return {...pos,s:scaleAtCenter*scale(p.z)};
    const radius=25*sy;
    return {x:pos.x,y:barY(pos.x)+radius*.15,
      s:Math.min(scaleAtCenter*mix(.68,.82,portrait),(barY(pos.x)-h*.025)/319)};
  };
  // La pointe du bec a priorité sur la queue à l'approche du bord.
  const safe=(p,face)=>{
    const {x,s}=at(p),pad=Math.min(w*.402,s*219),tail=Math.min(w*.52,s*281);
    const px=clamp(x,face===1?tail:pad,w-(face===1?pad:tail));
    return {...p,x:clamp((px-.5*w)/(span*(1+p.z*.047)),-.92,.92)};
  };
  const prop=(id,p)=>{
    const a=floor(p),[u,v]=sizes[id],s=scaleAtCenter*scale(p.z);
    const k=clamp(s,Math.min(.7,scaleAtCenter*1.12),3);
    return {...a,w:u*k,h:v*k,cx:a.x,cy:a.y-v*k*.49,s:k};
  };
  return {w,h,sx,sy,x0,y0,X,Y,mid,depth,span,barY,seam,apron,scaleAtCenter,scale,portrait,
    floor,ground,at,safe,prop};
}
