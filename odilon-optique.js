// Même incidence que la caméra mesurée dans blender/cadrage/prise.json.
export const optics=Object.freeze({
  height:4416,focalPixels:22626.646859,bearing:14.85743165,pitch:.44984013,
  roll:.92470897,street:13.55
});

export function axes(){
  const {sin,cos,PI}=Math,rad=PI/180;
  const a=(optics.bearing-optics.street)*rad,b=optics.pitch*rad,c=optics.roll*rad;
  const forward=[sin(a)*cos(b),cos(a)*cos(b),sin(b)];
  const right=[cos(a),-sin(a),0],up=[-sin(a)*sin(b),-cos(a)*sin(b),cos(b)];
  return {forward,right:right.map((r,i)=>cos(c)*r-sin(c)*up[i]),
    down:right.map((r,i)=>-sin(c)*r-cos(c)*up[i]),focus:optics.focalPixels/optics.height};
}

// Une seule échelle du haut du ciel jusqu'à l'appui. Le déplacement latéral
// du recadrage dépend de l'ouverture, jamais de la corneille.
export function cadrage({left,right,seam},centered=false){
  const width=right-left;
  const shift=centered?0:Math.min(.106*seam,.24*width,Math.max(0,1.2*seam-width/2));
  const x=(left+right)*.5+shift;
  const photoWidth=.75*seam;
  const point=([u,v])=>[x+(u-1656)*seam/4416,v*seam/4416];
  return {x,height:seam,shift,photoWidth,photoLeft:x-photoWidth/2,point};
}
