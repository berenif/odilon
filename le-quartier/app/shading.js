// The light-field textures are indexed top-to-bottom, including the pan margin.
export const HEAD=`#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DArray;
precision highp usampler2DArray;
`
export const SURFACE=`
uniform sampler2D surfaceTex;
uniform sampler2D glassTex;
uniform sampler2D bareTex;
uniform sampler2D vectorTex;
uniform sampler2D visibilityTex;
uniform vec3 uEye;
uniform mat3 uBasis;
uniform vec2 uFilm;
uniform vec4 uRect;
uniform vec4 uAir;
uniform vec3 uLeaves;
uniform float uTime;
uniform float uBreeze;
uniform vec3 uSky,uKey,uDir,uRef,uHaze;
uniform float uStreet,uExposure,uHour,uDay,uNight,uNo;
uniform vec4 uShop;
uniform vec4 uRooms[16];
float sat(float v){return clamp(v,0.,1.);}
float sq(float v){return v*v;}
float hash21(vec2 p){
  vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise21(vec2 x){
  vec2 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),
     mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y);
}
vec3 unpackN(vec2 n){
  vec2 s=n*2.-1.;
  vec3 normal=vec3(s,1.-abs(s.x)-abs(s.y));
  normal.xy-=mix(vec2(-1),vec2(1),step(0.,normal.xy))*max(-normal.z,0.);
  return normalize(normal);
}
int code(float c){return int(c*255.+.5);}
float metres(vec2 b){return 64.+dot(floor(b*255.+.5),vec2(1./512.,.5));}
vec3 pointAt(vec2 tc,float t){
  return uEye+uBasis*vec3((tc-.5)*vec2(uFilm.x,-uFilm.y),-t);
}
vec3 uvDepth(vec3 p){
  vec3 delta=(p-uEye)*uBasis;
  return vec3(.5+delta.xy/vec2(uFilm.x,-uFilm.y),-delta.z);
}
vec3 srgb(vec3 x){
  return mix(x*12.92,1.055*pow(max(x,vec3(0)),vec3(1./2.4))-.055,step(vec3(.0031308),x));
}
vec3 positive(vec3 x){
  x=max(x*uExposure,vec3(0.));
  x=x*(2.20*x+.125)/(x*(2.06*x+.95)+.175);
  x=srgb(x);
  x=mix(vec3(dot(vec3(.2126,.7152,.0722),x)),x,.94);
  return clamp((x-.43)*1.045+.43,0.,1.);
}
vec3 mist(vec3 rgb,float z){
  float t=max(0.,z-66.);
  float scattering=1.-exp(-t*(.000042+.00073*uAir.z+.01225*sq(uAir.z)+min(.0016,uAir.y*.00013)));
  return mix(rgb,uHaze,scattering);
}
float occlusion(vec2 tc){return texture(visibilityTex,tc).r;}
vec2 breezy(vec2 tc){
  float t=uTime;
  vec2 phase=tc*vec2(57.,49.);
  float beat=.74+.25*sin(phase.x*.193+t*.704)+.21*sin(t*1.135+phase.y);
  vec2 offset=vec2(.66*sin(t*1.22+phase.y)+.29*sin(phase.x*.7+2.14*t)+.21*sin(phase.y*4.4-t*3.2),
    .21*sin(1.63*t+phase.x)+.31*cos(1.741*t+phase.y)+.17*sin(phase.x*3.6+3.46*t));
  return tc+uBreeze*beat*offset*vec2(1./1600.,1./900.);
}
float leafKept(vec2 tc){
  if(uLeaves.x>=.997)return 1.;
  if(uLeaves.x<=.002)return 0.;
  float threshold=hash21(floor(tc*vec2(1480.,826.)));
  return smoothstep(threshold*.98,threshold*.98+.02,uLeaves.x);
}
vec4 readSurface(vec2 tc){
  vec4 origin=texture(surfaceTex,tc);
  if(uBreeze>0.){
    vec2 tw=breezy(tc);vec4 wind=texture(surfaceTex,tw);
    if(wind.a>.586&&leafKept(tw)>.45)return wind;
  }
  if(origin.a>.586&&(uBreeze>0.||leafKept(tc)<.45))return texture(bareTex,tc);
  return origin;
}
float shopLight(int region,vec3 p){
  if(region>=41&&region<=44)return uShop[region-41];
  if(p.x< -10.)return uShop.w;
  if(p.y>5.&&p.x<0.)return uShop.x;
  return mix(mix(uShop.x,uShop.y,smoothstep(5.,11.,p.x)),uShop.z,smoothstep(14.1,17.4,p.x));
}
`
export const SUN_FRAG=HEAD+`
in vec2 uv;
uniform usampler2DArray rays;
uniform int hour;
uniform vec2 blendWeight;
out vec4 outColor;
float blocked(ivec2 p,int slot,int i){
  uvec4 bytes=texelFetch(rays,ivec3(p,slot*4+(i>>5)),0);
  uint lane=bytes[(i>>3)&3];
  return float((lane>>uint(i&7))&1u);
}
float interp(ivec2 p,int slot){
  return mix(blocked(p,slot,hour),blocked(p,slot,hour+1),blendWeight.x);
}
void main(){
  ivec2 pixel=ivec2(gl_FragCoord.xy);
  float s=mix(interp(pixel,0),interp(pixel,1),blendWeight.y);
  outColor=vec4(s,0.,0.,1.);
}`
export const LIGHT_FRAG=HEAD+SURFACE+`
uniform sampler2D skyTex,sunTex,shopTex,roomTex,roomBTex,streetTex;
uniform sampler2D albedoTex,reflectionTex,winterTex,winterNightTex;
uniform float uSunMatch;
uniform vec4 uStrips[4];
// Contact darkening in the joint around each of the 1,804 actual cast
// studs. Same 41 x 11 stagger and 25 mm diameter as the model pattern.
float warningJoint(vec2 p){
  for(int i=0;i<4;i++){
    vec4 r=uStrips[i];
    vec2 d=p-r.xy;
    vec2 q=vec2(dot(d,r.zw),dot(d,vec2(-r.w,r.z)));
    if(abs(q.x)>=1.56||q.y<.504||q.y>.903)continue;
    float row=clamp(floor(.5+(q.y-.527)/.034),0.,10.);
    float x0=-1.525+.0375*mod(row,2.);
    float col=clamp(floor(.5+(q.x-x0)/.075),0.,40.);
    float distance=length(q-vec2(x0+.075*col,.527+.034*row));
    float foot=uFilm.x/float(textureSize(surfaceTex,0).x);
    float detail=1.-smoothstep(.012,.036,foot);
    float crown=1.-smoothstep(.006,.013,distance);
    float ring=smoothstep(.008,.015,distance)*(1.-smoothstep(.015,.023,distance));
    float joint=abs(fract((q.x+1.56)/.52+.5)-.5);
    float jointLine=1.-smoothstep(.002,.021,joint);
    return .769+detail*(.19*crown-.233*ring-.174*jointLine);
  }
  return 1.;
}
uniform float uGloss;
uniform float uWinter;
in vec2 uv;
layout(location=0) out vec4 stone;
layout(location=1) out vec4 leaves;
vec3 linearLight(sampler2D tex,vec2 p,float knee){
  vec3 q=texture(tex,p).rgb;q*=q;
  return knee*q/max(1.-q,vec3(.0078));
}
float voisin(float k){
  float h=uHour;
  float seed=k+uNo;
  float wake=5.5+3.32*hash21(vec2(k,seed));
  float toBed=21.1+4.153*hash21(vec2(seed,k*.69));
  float late=h<3.?h+24.:h;
  float leave=8.+2.13*hash21(vec2(7.11,k));
  float evening=16.78+4.02*hash21(vec2(k,23.2));
  float lit=(smoothstep(wake,wake+.05,h)*(1.-smoothstep(leave,leave+.15,h))+
    smoothstep(evening,evening+.071,late)*(1.-smoothstep(toBed,toBed+.059,late)));
  return lit*step(.23,hash21(vec2(seed*.67,3.717*k)))*(.4+.56*hash21(vec2(k,.13)));
}
vec3 leafTint(vec3 v){
  float gold=uLeaves.y;
  vec3 amber=vec3(v.r*1.44+v.g*.286,v.g*.729,v.b*.72);
  return mix(v*vec3(1.-.071*uLeaves.z,1.+.117*uLeaves.z,1.033),amber,gold*.89);
}
void main(){
  vec4 surf=texture(surfaceTex,uv);
  vec4 aux=texture(vectorTex,uv);
  vec4 pane=texture(glassTex,uv);
  int mat=code(surf.b), r=code(surf.a), gr=code(pane.b);
  bool hasGlass=dot(pane.rg,vec2(1))>0.;
  float z=metres(surf.rg);
  vec3 p=pointAt(uv,z);
  int region=hasGlass&&gr!=0?gr:r;
  bool canopy=r>=150;
  vec3 normal=unpackN(aux.rg);
  vec3 base=linearLight(skyTex,uv,.66);
  vec3 sun=linearLight(sunTex,uv,.78);
  vec3 spec=linearLight(reflectionTex,uv,.18);
  vec3 pigment=linearLight(albedoTex,uv,.70);
  vec3 boutique=linearLight(shopTex,uv,.43);
  vec3 a=linearLight(roomTex,uv,.35);
  vec3 b=linearLight(roomBTex,uv,.35);
  vec3 lamp=linearLight(streetTex,uv,.16);
  float visible=occlusion(uv);
  float cosine=max(0.,dot(normal,uDir));
  vec3 bounced=min(sun,base*.248+spec*.066);
  vec3 lit=visible*cosine*pigment*vec3(1.48,1.176,.1+ .932);
  vec3 gloss=spec*visible*(.13+.21*max(dot(normal,uRef),0.));
  vec3 sunNow=mix(bounced+lit+gloss,sun,uSunMatch)*uKey;
  // A diffuse term survives leaf translucency when normals point away.
  if(mat==6) sunNow+=uKey*(1.-uSunMatch)*min(sun*.47,base*.59);
  vec3 tint=vec3(0.);
  if(region>0&&region<=32){
    vec4 room=uRooms[(region-1)/2];
    tint=a*room.x+b*room.y;
    // The television illuminates its surround, with a much stronger source term
    // on surfaces authored as screens.
    tint+=room.z*vec3(.19,.42,.71)*(base*.43+min(b+a,vec3(.68))*.22+
       (mat==14?.341:.002));
  }else if(region>=50&&region<80){
    tint=(a+b)*voisin(float(code(aux.a)))*(.94-.77*uDay);
  }else{
    // Low bounce in the common hall and the splayed exterior reveals.
    tint=(a+b)*(.025+.138*uStreet);
    if(region==0&&mat==6&&p.z>12.){
      // A terrace leaf can share a filtered texel with a very bright
      // emitter behind it. The common stair never powers the pavilion.
      // Locate the nearest recessed pane on this edge before mixing
      // soft transmission with the radiance reflected by the canopy.
      ivec2 size=textureSize(glassTex,0);
      ivec2 here=ivec2(uv*vec2(size));
      vec3 spill=vec3(0.);
      for(int i=1;i<=3;i++){
        for(int j=0;j<4;j++){
          ivec2 v=ivec2(j==0?i:j==1?-i:0,j==2?i:j==3?-i:0);
          int id=code(texelFetch(glassTex,clamp(here+v,ivec2(0),size-1),0).b);
          if(id>=25&&id<=32){
            vec2 circuit=uRooms[(id-1)/2].xy;
            spill=max(spill,a*circuit.x+b*circuit.y);
          }
        }
      }
      tint=min(tint,vec3(.008,.006,.003))+.19*min(spill,vec3(1.));
    }
  }
  // Shop photons can land in a mixed silhouette sample. The foreground
  // canopy belongs to the pavement, not to the lighting circuit behind it.
  vec3 shopPoint=p;
  int unitID=region;
  int support=mat;
  if(canopy){
    vec4 beneath=texture(bareTex,uv);
    unitID=code(beneath.a);
    support=code(beneath.b);
    shopPoint=pointAt(uv,metres(beneath.rg));
  }
  if(support==16&&shopPoint.y< -1.38&&shopPoint.y> -10.2&&shopPoint.x>0.){
    // For opaque bark, continue the view ray to the nearer of the paving
    // and the line of shop fronts. Both horizontal axes project at 45°.
    float back=min(max(0.,shopPoint.z),-1.38-shopPoint.y);
    shopPoint+=back*vec3(1.,1.,-1.);
    if(shopPoint.x>=9.37&&shopPoint.x<16.49)unitID=42;
  }
  float storefront=shopLight(unitID,shopPoint);
  vec3 indoor=boutique*storefront+tint+lamp*uStreet;
  vec3 c=base*uSky+sunNow+indoor;
  // Cycles light groups already contain the glossy part. Only add the delta.
  float reflected=max(max(uSky.r,uKey.g),uStreet*.39);
  c+=(uGloss-1.)*min(c,spec*reflected);
  if(mat==6)c=leafTint(c);
  if(mat==3&&p.z<.054&&p.z>-.153)c*=warningJoint(p.xy);
  // A transverse woven binding separates the ribbed entrance mat from
  // the case front in the orthographic view. Both sit behind the glass.
  if(p.z<.076&&p.z>.008&&p.x>-.14&&p.x<2.1&&p.y>-.14&&p.y<2.1){
    vec2 aisle=.7071068*vec2(p.x-p.y,p.x+p.y);
    vec2 edge=abs(aisle-vec2(-.026,1.382));
    if(edge.x<.858&&edge.y<.476){
      float margin=min(.661-edge.x,.304-edge.y);
      float tile=mod(floor(aisle.x/.22)+floor((aisle.y-.907)/.22),2.);
      vec3 flax=c*vec3(.69,.85,.98);
      float braid=smoothstep(.017,.039,margin)*(1.-smoothstep(.052,.073,margin));
      flax*=.68+.56*smoothstep(.06,.117,margin)+1.62*braid;
      vec3 stone=c*mix(vec3(.82,.77,.71),vec3(2.07,2.25,2.36),tile);
      c=mix(stone,flax,smoothstep(-.012,.013,margin));
    }
  }
  if(mat==9&&r>=90&&r<130)c+=vec3(.564,.444,.228)*(1.-uStreet)*uDay;
  if((mat==2||mat==3||mat==8)&&p.z<.055){
    float absorb=mat==2?.39:(mat==8?.19:.25);
    c*=1.-uAir.x*absorb;
  }
  vec3 rgb=mist(positive(c),z);
  // A trace of cool sky and amber street light in upper panes. Use the
  // actual glossy pass so dark rooms stay dark and mullions stay unlit.
  if(hasGlass&&uNight>0.){
    float height=pointAt(uv,metres(pane.rg)).z;
    float select=smoothstep(3.84,4.35,height)*uNight*(1.-smoothstep(.048,.29,rgb.g));
    vec3 bounced=min(vec3(1.),sqrt(max(spec,vec3(0.)))*2.71);
    rgb+=select*(vec3(.015,.018,.024)+bounced*vec3(.017,.018,.02));
  }
  leaves=vec4(0.);
  if(canopy){
    float keep=leafKept(uv);
    leaves=vec4(rgb*keep,keep);
  }
  if(uWinter>0.&&(canopy||uLeaves.x<.997)){
    // Remove the green antialias fringe as the canopy thins. Alpha on
    // an empty bare record is a colour guard only. Keep actual branch
    // depths and street occlusion exactly as traced.
    vec4 bare=texture(bareTex,uv);
    float guard=canopy?1.:bare.a*(1.-uLeaves.x);
    if(guard>.001){
      float coveredZ=canopy?metres(bare.rg):z;
      int behindMat=canopy?code(bare.b):mat;
      vec3 behind=linearLight(winterTex,uv,.66)*(uSky+uKey*visible*.593);
      vec3 lamps=linearLight(winterNightTex,uv,.27)*(uStreet*.46+.08);
      if(behindMat==2)behind*=vec3(.864,.903,.983);
      if(behindMat==2||behindMat==3||behindMat==8){
        float soak=behindMat==2?.39:(behindMat==8?.19:.25);
        behind*=1.-uAir.x*soak;
      }
      vec3 cold=mist(positive(behind+lamps),coveredZ);
      if(!canopy&&hasGlass)guard*=.57;
      rgb=mix(rgb,cold,guard);
    }
  }
  float wetDistance=(mat==2||mat==3||mat==8)&&p.z<.055?aux.a:0.;
  stone=vec4(rgb,wetDistance);
}`
const FILM=HEAD+SURFACE+`
uniform sampler2D stoneTex,branchTex;
uniform sampler2DArray closeTex;
uniform int page[40];
uniform float uDetail,uSharp;
uniform vec4 uTile;
uniform vec2 uResolution;
in vec2 uv;
out vec4 image;
vec3 micro(vec3 c,vec2 tc){
  if(uDetail<=.001)return c;
  vec2 scaled=clamp(tc,vec2(0),vec2(.999999))*vec2(8,5);
  ivec2 cell=ivec2(scaled);
  int slot=page[cell.x+8*cell.y];
  if(slot<0)return c;
  vec2 inside=fract(scaled)*uTile.xy+uTile.zw;
  float detail=texture(closeTex,vec3(inside,float(slot))).r;
  float gain=(detail-.502)*2.1;
  if(uLeaves.x<.997){
    // Native tiles contain the summer leaf veins, never emboss them
    // onto uncovered stone, pavement or cars in winter.
    vec4 bare=texture(bareTex,tc);
    float masked=(bare.r+bare.g)>.0?1.:bare.a;
    gain*=1.-masked*(1.-uLeaves.x);
  }
  return c*exp2(gain*uDetail);
}
vec3 distant(vec2 u,float bias){
  vec3 ground=textureLod(stoneTex,u,bias).rgb;
  vec4 canopy=textureLod(branchTex,u,bias);
  return ground*(1.-canopy.a)+canopy.rgb;
}
vec2 filmPoint(){
  return uRect.xy+vec2(uv.x,1.-uv.y)*uRect.zw;
}
vec3 substrate(vec2 tc){
  vec4 base=texture(stoneTex,tc,-.26);
  vec3 c=base.rgb;
  if(uAir.x>.009&&base.a>.0001){
    float wet=uAir.x;
    float dist=36.*sq(base.a);
    // Approximate the paving plane. Keep ruts and wheel spray anchored
    // in the two traffic lanes, even while the viewer pans or zooms.
    vec3 ray=pointAt(tc,0.);
    vec2 ground=(ray-uBasis[2]*((ray.z+.096)/uBasis[2].z)).xy;
    bool side=ground.y>-6.1&&ground.x>-10.95&&ground.x<-5.55;
    bool avenue=ground.y<-6.1&&ground.y>-14.4;
    float across=side?ground.x:ground.y;
    float along=side?ground.y:ground.x;
    float lane=side?-9.16:(across<-10.25?-12.3:-8.2);
    float track=abs(abs(across-lane)-.769);
    float curb=side?min(abs(across+10.95),abs(across+5.55)):
           min(abs(across+14.4),abs(across+6.1));
    float nearTurn=1.-smoothstep(-6.1,-3.3,ground.y);
    float gutter=(1.-smoothstep(.085,.496,curb))*
      (side?1.-nearTurn:smoothstep(.88,4.52,abs(ground.x+8.25)));
    float rut=1.-smoothstep(.056,.311,track+.078*noise21(vec2(along*.5,across*4.)));
    vec2 patchCoord=tc*vec2(34.,42.);
    float n=.66*noise21(patchCoord)+.34*noise21(patchCoord*3.13);
    float granular=noise21(tc*vec2(1096.,686.))-.5;
    float fleck=hash21(floor(tc*vec2(5400.,3060.)))-.5;
    float shift=dist*.029628;
    vec2 q=tc-vec2(0.,shift);
    q+=vec2(granular*.0026+fleck*.0023,(n-.5)*.0074+granular*.0093+fleck*.0126);
    vec2 spread=vec2(0.,.003+.00026*dist);
    vec3 bounced=distant(clamp(q,0.,1.),2.14)*.55+
      (distant(clamp(q-spread,0.,1.),2.47)+distant(clamp(q+spread,0.,1.),2.47))*.225;
    vec3 cloud=uHaze*vec3(.715,.758,.81);
    float onFilm=smoothstep(-.02,.105,q.y)*(1.-smoothstep(26.,35.5,dist));
    vec3 reflected=mix(cloud,bounced,onFilm);
    float dip=noise21(vec2(along*.455,across*3.1));
    float depression=(avenue||side)?gutter*.7+rut*.62+.29*dip:.08*dip;
    float pooled=smoothstep(.59,.929,n*.64+depression+.24*granular);
    float stain=.043+.056*smoothstep(.275,.776,n)+.024*granular+.023*fleck+.124*pooled;
    c*=1.-wet*min(.1,depression*.12);
    float bright=smoothstep(.5,.91,c.g);
    c=mix(c,reflected,stain*wet*(1.-bright*.347));
    vec3 sheen=max(vec3(0),bounced-.378)*(1.-.6*uDay);
    c+=wet*sheen*vec3(.217,.193,.172)*onFilm*(.39+.72*pooled);
  }
  if(uSharp>0.){
    vec2 d=1./vec2(textureSize(stoneTex,0));
    vec3 around=texture(stoneTex,tc+d).rgb+texture(stoneTex,tc-d).rgb+
       texture(stoneTex,tc+d*vec2(1,-1)).rgb+texture(stoneTex,tc+d*vec2(-1,1)).rgb;
    vec3 edge=base.rgb-.25*around;
    c+=clamp(edge,vec3(-.073),vec3(.073))*uSharp;
  }
  return c;
}
void compose(vec2 tc,vec3 base){
  vec2 wind=uBreeze>0.?breezy(tc):tc;
  vec4 crown=texture(branchTex,wind,-.27);
  vec3 c=base*(1.-crown.a)+crown.rgb;
  c=micro(c,mix(tc,wind,step(.49,crown.a)));
  image=vec4(c,1.);
}`
export const DISPLAY_FRAG=FILM+`
void main(){
  vec2 tc=filmPoint();
  compose(tc,substrate(tc));
}`
// Wet-ground projection and stone sharpening are independent of tree sway,
// wardrobe animation and rain. Only the current crop is held for reuse.
export const STILL_FRAG=FILM+`
void main(){ image=vec4(substrate(filmPoint()),1.); }`
export const WIND_FRAG=FILM+`
uniform sampler2D stillTex;
void main(){
  compose(filmPoint(),texelFetch(stillTex,ivec2(gl_FragCoord.xy),0).rgb);
}`
