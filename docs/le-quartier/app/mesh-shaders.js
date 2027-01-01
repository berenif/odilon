// Every dynamic surface comes from a named Blender mesh. Each instance has one
// row of 192 RGBA texels. A joint is a 3×4 bind-to-world matrix, in metres.
import {HEAD,SURFACE} from './shading.js'
const CAMERA=`
vec4 crop(vec3 d){
  vec2 c=(d.xy-uRect.xy)/uRect.zw;
  return vec4(c*vec2(2.,-2.)+vec2(-1,1),(d.z-1.)*(2./239.)-1.,1.);
}`
const RIG=`
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 pigment;  // RGB and wardrobe swatch
layout(location=3) in vec3 joints;
layout(location=4) in vec3 finish;   // AO, roughness, metallic
layout(location=5) in float kind;
uniform sampler2D poses;
uniform int uFirst;
int row;
vec4 record(int k){return texelFetch(poses,ivec2(k,row),0);}
mat3x4 joint(int i){
  int k=i*3;
  return mat3x4(record(k),record(k+1),record(k+2));
}
mat3x4 skin(){
  row=gl_InstanceID+uFirst;
  mat3x4 p=joint(int(joints.x));
  if(joints.z>0.){
    float w=joints.z/255.;
    p=p*(1.-w)+joint(int(joints.y))*w;
  }
  return p;
}
vec3 world(mat3x4 m){
  vec3 p=vec4(position/4096.,1.)*m;
  // A sliding hem stays fixed at the curtain rail.
  float amount=record(170).z;
  if(amount>.0001){
    float w=(1.-sat(position.z/10060.));
    vec3 fold=position/4096.+vec3(m[0].w,m[1].w,m[2].w);
    float a=sin(dot(fold.xy,vec2(2.31,1.744))+2.5*uTime+.71*fold.z);
    p+=vec3(m[0].y,m[1].y,m[2].y)*w*w*amount*(a+.28*cos(.67*uTime+fold.z*6.92))*uBreeze;
  }
  return p;
}`
export const MESH_VERTEX=HEAD+SURFACE+CAMERA+RIG+`
centroid out vec3 vTc;
centroid out vec3 vWorld;
centroid out vec3 vNormal;
centroid out vec3 vColor;
centroid out vec3 vFinish;
flat out vec4 details;
flat out vec4 fixture;
flat out vec4 source;
flat out vec4 vehicle;
flat out vec4 hinge;
flat out float vKind;
uniform int uPass;
void main(){
  mat3x4 m=skin();
  vec3 p=world(m);
  vec4 tint=record(171+int(pigment.a+.5));
  vColor=mix(pigment.rgb/255.,tint.rgb,tint.w);
  vKind=kind;
  vFinish=finish;
  details=record(168);
  fixture=record(169);
  source=record(170);
  vehicle=record(186);
  hinge=record(187);
  vWorld=p;
  // The sleeve, coat and slats may stretch independently in three axes.
  // Use the cofactor rows, proportional to the inverse transpose. Omit
  // the division by determinant because the result is normalized below.
  vec3 x=m[0].xyz,y=m[1].xyz,z=m[2].xyz;
  vec3 bc=cross(y,z);
  vec3 n=vec3(dot(bc,normal),dot(cross(z,x),normal),dot(cross(x,y),normal));
  if(dot(x,bc)<0.)n=-n;
  vNormal=n*inversesqrt(max(dot(n,n),1.e-20));
  if(uPass==2)p.z=2.*details.x-p.z;
  vTc=uvDepth(p);
  gl_Position=crop(vTc);
}`
const MESH_INPUT=`
centroid in vec3 vTc;
centroid in vec3 vWorld;
centroid in vec3 vNormal;
centroid in vec3 vColor;
centroid in vec3 vFinish;
flat in vec4 details; // ground, fraction indoors, interior light, outside shade
flat in vec4 fixture; // nearest lamp xyz, intensity
flat in vec4 source;  // sun visibility at ground, warmth, wind, soft contact
flat in vec4 vehicle; // head, brake, left, right
flat in vec4 hinge; // origin and axis of each moving leaf
flat in float vKind;
`
const PAINT=`
uniform sampler2D stoneTex;
uniform sampler2DArray cityTex;
uniform vec4 uStation;
uniform vec3 uProbeCurve;
uniform int uPass;
uniform float uBias;
uniform float uProbe;
out vec4 outColor;
// Compare separately before filtering. Blending metre values across an
// occluding railing would invent a surface partway between it and a car.
// Four tap coverage also keeps the lamp edge continuous while zoomed in.
float clearOfStone(vec2 tc,float t,float centreDepth){
  if(uProbe>0.)return step(t-uBias,centreDepth);
  vec2 sz=vec2(textureSize(surfaceTex,0));
  vec2 pix=tc*sz-.5;
  vec2 w=fract(pix);
  vec2 cell=(floor(pix)+.5)/sz;
  vec2 d=1./sz;
  vec4 a=texture(surfaceTex,cell);
  vec4 b=texture(surfaceTex,cell+vec2(d.x,0.));
  vec4 c=texture(surfaceTex,cell+vec2(0.,d.y));
  vec4 e=texture(surfaceTex,cell+d);
  if(max(max(a.a,b.a),max(c.a,e.a))>.586||abs(metres(texture(surfaceTex,tc).rg)-centreDepth)>.23){
    a=readSurface(cell); b=readSurface(cell+vec2(d.x,0.));
    c=readSurface(cell+vec2(0.,d.y)); e=readSurface(cell+d);
  }
  vec4 z=vec4(metres(a.rg),metres(b.rg),metres(c.rg),metres(e.rg));
  if(max(max(abs(z.x-z.y),abs(z.x-z.z)),abs(z.x-z.w))<.171)
    return step(t-uBias,centreDepth);
  vec4 open=step(t-uBias,z);
  return mix(mix(open.x,open.y,w.x),mix(open.z,open.w,w.x),w.y);
}
vec3 probeSample(vec3 lookup,float level,float knee){
  vec3 v=textureLod(cityTex,lookup,level).rgb;
  vec3 q=v*v;
  return knee*q/max(1.-q,vec3(.0078));
}
// Local parallax correction. Intersect the reflected ray with the street
// wall or pavement, then view this point from both nearest capture stations.
// Smoothly release the correction above cornice level, where sky is at infinity.
vec3 stationLight(vec3 d,float k,float level){
  vec2 uv=vec2(.5+atan(d.x,d.y)*.159154943,.5-asin(clamp(d.z,-1.,1.))*.318309886);
  vec3 sky=probeSample(vec3(uv,k),level,uProbeCurve.x);
  vec3 sun=probeSample(vec3(uv,k+8.),level,uProbeCurve.y);
  vec3 lamp=probeSample(vec3(uv,k+16.),level,uProbeCurve.z);
  float away=1.-max(0.,dot(uDir,uRef));
  return sky*uSky+sun*uKey*(1.-.44*away)+lamp*(.14+.86*uStreet);
}
vec3 blockLight(vec3 pos,vec3 d,float level,bool side){
  vec2 grid=(pos.xy-uStation.xy)/uStation.w;
  float x=clamp(side?grid.y:grid.x+1.,0.,side?2.99995:3.99995);
  float k=floor(x);
  vec3 delta=(side?vec3(0.,1.,0.):vec3(1.,0.,0.))*uStation.w;
  vec3 origin=uStation.xyz+delta*(side?k:k-1.);
  float width=side?((d.x>0.?-1.38:-15.3)-pos.x):((d.y>0.?-1.38:-36.78)-pos.y);
  float t=clamp(abs(width)/max(.001,abs(side?d.x:d.y)),.95,49.);
  if(d.z<-.001)t=min(t,(pos.z+.125)/-d.z);
  vec3 hit=pos+d*max(t,.16);
  float influence=1.-smoothstep(12.,18.,hit.z);
  vec3 a=normalize(mix(d,normalize(hit-origin),influence));
  vec3 b=normalize(mix(d,normalize(hit-origin-delta),influence));
  float first=side?(k<.5?1.:4.+k):k;
  float second=side?k+5.:k+1.;
  vec3 c0=stationLight(a,first,level);
  vec3 c1=stationLight(b,second,level);
  return mix(c0,c1,smoothstep(.03,.97,fract(x)));
}
vec3 enamel(vec3 p,vec3 n,float blur){
  vec3 ray=reflect(-uBasis[2],n);
  float level=clamp(blur*5.73+(textureSize(cityTex,0).x>400?.238:0.),.04,5.1);
  float side=smoothstep(-6.34,-2.36,p.y);
  vec3 reflected;
  if(side<.001)reflected=blockLight(p,ray,level,false);
  else if(side>.999)reflected=blockLight(p,ray,level,true);
  else reflected=mix(blockLight(p,ray,level,false),blockLight(p,ray,level,true),side);
  reflected*=mix(vec3(1.),vec3(.839,.934,1.05),.75*smoothstep(.21,.76,ray.z));
  reflected=mix(reflected,uHaze*max(.051,uSky.g),uAir.z*.338);
  return min(vec3(4.5),reflected);
}
vec3 reflectQuarter(vec3 n,vec2 tc,float gloss){
  // The opposite quarter is sampled in projection. Scale the response toward
  // sky at grazing edges and warm pavement for downward-facing reflections.
  vec3 ray=reflect(-uBasis[2],n);
  vec2 d=(ray*uBasis).xy;
  vec2 other=tc+d*vec2(.159,-.208)+vec2(0.,-.097);
  vec3 reflected=textureLod(stoneTex,clamp(other,.0,1.),.71+2.03*gloss).rgb;
  vec3 pavement=vec3(.314,.258,.212)*max(.036,uSky.g);
  vec3 city=reflected*reflected;
  return mix(mix(pavement,city,smoothstep(-.81,-.15,ray.z)),uSky*vec3(.68,.763,.865),smoothstep(.032,.59,ray.z)*.84);
}
`
const SURFACE_LIGHT=`
  vec2 tc=vTc.xy;
  vec4 hit=readSurface(tc);
  float z=metres(hit.rg);
  bool mirror=uPass==2;
  float dz=vTc.z-z;
  float visible=1.;
  if(mirror){
    float plane=vTc.z-(vWorld.z-details.x)/uBasis[2].z;
    int receiver=code(hit.b);
    if((receiver!=2&&receiver!=3&&receiver!=8)||abs(plane-z)>.214)discard;
  }else{
    visible=clearOfStone(tc,vTc.z,z);
    if(visible<.006)discard;
  }
  vec4 glass=texture(glassTex,tc);
  bool pane=glass.r+glass.g>.0001&&vTc.z>metres(glass.rg)+.013;
  vec3 p=vWorld;
  int mat=int(vKind+.5);
  // Evaluate subpixel triangles inside the primitive. Extrapolation at the
  // pixel centre can invert a normal or even a material edge on thin spokes.
  float coherence=sqrt(max(1.e-7,dot(vNormal,vNormal)));
  vec3 n=vNormal/coherence;
  float variance=clamp(1.63*(1.-coherence),0.,1.);
  vec3 eye=uBasis[2];
  if(dot(n,eye)<0.)n=-n;
  float ndv=sat(dot(n,eye));
  float fres=pow(max(1.-ndv,0.),5.);
  float ao=clamp(vFinish.x,.07,1.),rough=clamp(vFinish.y,.061,1.),metal=sat(vFinish.z);
  // Suppress unstable subpixel glints as opposing normals pass through
  // a pixel. Cloth seams keep some diffuse light at grazing angles.
  rough=sqrt(rough*rough+(1.-rough*rough)*.29*variance);
  float textile=mat==19?1.:0.;
  float fibres=mat==18?1.:0.;
  // Integrate the specular lobe over the footprint of a lock of hair or a
  // wheel rim. Thin spokes should break up the road reflection without
  // reading as a ring of temporary white points.
  float footprint=max(variance,1.-coverage);
  float polishedArea=mix(1.,.254,footprint);
  if(mat==21)rough=max(rough,.273+.179*footprint);
  if(mat==18)rough=max(rough,.558);
  ao+=textile*(1.-ao)*(.157+.241*variance);
  float gloss=(1.-rough);
  vec3 base=pow(clamp(vColor,vec3(.0),vec3(1.)),vec3(2.19));
  bool door=dot(hinge.zw,hinge.zw)>.5;
  vec2 mill=vec2(dot(p.xy-hinge.xy,hinge.zw),p.z);
  if(door&&mat==7&&metal<.126){
    // Grain and the satin highlight travel with the wood as the leaf opens.
    vec2 g=mill;
    g.x+=.0053*noise21(mill*vec2(4.,2.15));
    float low=noise21(g*vec2(39.,1.21));
    float high=noise21(g*vec2(137.,4.67));
    base*=.648+.474*low+.232*high;
    base*=1.-.274*(1.-smoothstep(.0,.147,p.z-details.x));
    gloss+=.166*(high-.5);
  }
  float room=details.y;
  float circuit=details.z;
  float sunshine=source.x;
  vec3 ground=p-uDir*(max(0.,p.z-details.x)/max(.26,uDir.z));
  vec3 t=uvDepth(ground);
  vec4 foot=texture(surfaceTex,t.xy);
  if(abs(t.z-metres(foot.rg))<.215){
    sunshine=occlusion(t.xy);
  }else if(sunshine<-.01){
    // A street actor in front of trees can use a neighbouring unoccluded
    // floor sample when the caster ray falls behind the canopy.
    sunshine=occlusion(tc);
  }
  sunshine=sat(sunshine)*(1.-details.w)*(1.-room);
  float ndl=dot(n,uDir);
  float grazing=smoothstep(-.12,.15,ndl);
  float mottled=mat==6?.28:((mat==17||mat==18)?.16:.039);
  float keyPart=max(0.,(ndl+mottled)/(1.+mottled));
  keyPart=mix(keyPart,.407,.373*textile*variance+.312*fibres);
  vec3 direct=uKey*vec3(1.425,1.18,1.046)*sunshine;
  vec3 lightDir=normalize(uDir+eye);
  float sheen=pow(max(dot(n,lightDir),0.),mix(3.,265.,gloss*gloss));
  float elev=n.z*.5+.5;
  float contact=mix(1.,.51+.49*smoothstep(-.018,.419,p.z-details.x),source.w);
  float rim=pow(max(0.,1.-ndv),3.);
  vec3 sky=mix(vec3(.166,.131,.118),vec3(.508,.561,.63),elev);
  sky*=uSky*mix(1.,.189,room)*mix(1.,.65,details.w);
  vec3 broad=sky+max(uKey.r,uKey.g)*vec3(.096,.071,.047)*(1.-room);
  vec3 amber=mix(vec3(.806,.691,.518),vec3(1.,.483,.192),source.y);
  vec3 lambert=amber*circuit*(.15+.39*room)*(.6+.4*elev);
  vec3 delta=fixture.xyz-p;
  float d2=max(dot(delta,delta),.12);
  float angle=dot(n,delta*inversesqrt(d2));
  lambert+=fixture.w*vec3(1.,.588,.298)*(max(.0,angle)*2.97+.457)/(1.+d2);
  vec3 ambient=(broad+lambert)*ao*contact;
  if(mat==17)ambient+=vec3(.066,.029,.019)*max(.04,uSky.r);
  vec3 tint=mix(vec3(.04),base,metal);
  vec3 spec=direct*mix(tint,vec3(1),fres)*(sheen*(.413+gloss*4.3))*grazing;
  spec*=polishedArea*(1.-.556*fibres);
  vec3 rgb=(ambient+direct*keyPart*mix(.662,1.,ao))*base*(1.-.68*metal)+spec;
  float alpha=1.;
  bool clear=mat==5||mat==24;
  if(clear||metal>.1||mat==20||rough<.326){
    bool polished=uStation.w>.1&&(mat==20||mat==24||((mat==21||mat==22)&&metal>.31&&rough<.41));
    vec3 bounced=polished?enamel(p,n,rough*.78):reflectQuarter(n,tc,rough);
    if(clear){
      if(mat==5&&door){
        // A ray in a vertical door points down onto the paving. Walk
        // it to that plane and re-project with the same ortho transform.
        // On opening, the normal rotates round the physical hinge.
        vec3 ray=reflect(-eye,n);
        float h=max(.013,p.z-details.x);
        vec3 q=p+ray*(h/max(.28,-ray.z));
        vec3 occ=uvDepth(q);
        vec3 returned=textureLod(stoneTex,clamp(occ.xy,.001,.999),.31+.413*h).rgb;
        float contactZ=metres(texture(surfaceTex,occ.xy).rg);
        float front=1.-smoothstep(.081,.365,abs(occ.z-contactZ));
        vec3 tile=pow(returned,vec3(2.15));
        vec3 rad=mix(bounced,tile,.19+.81*front);
        float wear=noise21(mill*vec2(92.,4.91));
        float haze=.038+.087*wear+.054*(1.-smoothstep(.0,.33,h));
        alpha=clamp(.115+.548*fres+.202*sheen*sunshine+haze*.349,.107,.758);
        rgb=rad*(.693+wear*.217)*vec3(.922,.982,1.034)+base*sky*haze+spec;
        if(source.y>.75){
          // The boulangerie's two leaves face down the sunlit forecourt.
          // Preserve the paving joints in this reflection. Shade from the
          // valance and the opening rotates across each pane with its hinge.
          vec3 sharp=textureLod(stoneTex,clamp(occ.xy,.001,.999),.18+.119*h).rgb;
          float fall=smoothstep(.03,1.61,h)*(1.-smoothstep(1.86,2.77,h));
          float edge=dot(q.xy,normalize(vec2(.781,-.622)))+.287*h;
          float broadLight=.5+.5*sin(edge*3.47+noise21(q.xy*2.7)*.64);
          float lit=front*fall*mix(.24,1.,broadLight);
          vec3 paving=mix(rad,pow(sharp,vec3(2.15)),.86*front);
          rgb=paving*(.759+.154*wear)*vec3(.512,.764,1.097)+base*sky*haze+spec;
          alpha=clamp(alpha+.049+.156*lit,.138,.76);
        }
      }else if(mat==24&&polished){
        // Tinted laminated glass preserves a view of the cabin. The grazing
        // response comes from the actual buildings on either side of the road.
        float smoked=1.-smoothstep(.021,.071,base.g);
        float coat=.17+.715*fres+.19*rim;
        alpha=min(.948,.413+.19*smoked+.438*fres+.235*sheen*sunshine);
        rgb=(base*broad*.62+bounced*(coat+.047)*vec3(.846,.945,1.012)+spec)/alpha;
      }else{
        float window=mat==24?.324:.132;
        rgb=mix(base*broad,bounced,.71)*(.513+.293*gloss)+spec;
        alpha=min(.851,window+.612*fres+.222*sheen*sunshine);
      }
    }else{
      vec3 factor=mix(tint,vec3(1),fres)*(.169+gloss*.798);
      if(mat==20){
        if(polished){
          float clearcoat=(.061+.685*fres+.092*rim)*(1.+uAir.x*.24);
          rgb*=1.-.319*fres;
          factor=factor*.76+vec3(clearcoat);
        }else factor+=vec3(.085+.12*rim)*(.87+uAir.x*.28);
      }
      rgb+=bounced*factor*ao*(mat==20?mix(.585,1.,polishedArea):polishedArea);
    }
  }else if(mat==10||mat==19||mat==18){
    rgb+=broad*(.052*rim)*ao*polishedArea;
    rgb*=.981+.038*hash21(floor(tc*vec2(13702.,7905.)));
  }
  if(door&&metal>.41){
    vec3 shine=reflect(-eye,n);
    float line=.39+.538*max(0.,dot(shine,normalize(vec3(-.72,.24,.63))));
    float edgeLight=pow(max(0.,dot(shine,normalize(vec3(-.37,-.82,.47)))),21.);
    rgb+=base*metal*polishedArea*(line*.33+edgeLight*1.186)*(.28*circuit+.72*uSky.r);
  }
  if(door&&source.y>.75&&metal>.41&&base.r>.497){
    // A broad glint from the light stone opposite on the two brass pulls.
    vec3 shine=reflect(-eye,n);
    float glint=pow(max(0.,dot(shine,normalize(vec3(-.861,-.499,.082)))),4.);
    rgb+=base*vec3(.93,.801,.548)*(.063+glint*.646)*(.74*uSky.r+.361*circuit);
  }
  if(mat==22)rgb+=vehicle.x*vec3(1.54,1.22,.813);
  if(mat==23)rgb+=(.22*vehicle.x+vehicle.y)*vec3(1.38,.068,.018);
  if(mat==26||mat==27)rgb+=(mat==26?vehicle.z:vehicle.w)*vec3(1.47,.468,.036);
  vec3 c=mist(positive(rgb),vTc.z);
  if(pane&&!mirror){
    vec3 ambientGlass=textureLod(stoneTex,tc,.79).rgb;
    c=mix(c*vec3(.91,.957,.961),ambientGlass,room*.126+.056);
  }
  if(!mirror&&dz>-.001&&dz<uBias)alpha*=1.-.62*smoothstep(-.001,uBias,dz);
  if(mirror){
    float height=max(0.,p.z-details.x);
    float h=hash21(floor(tc*vec2(5240.,2870.)));
    alpha*=uAir.x*(.343+.226*h)*(.31+.69*exp(-height*.91));
    c*=vec3(.838,.866,.91);
  }
  if(uProbe>0.){
    // Diagnostic ID render uses the same visibility and depth tests as beauty.
    c=uProbe>2.5?vec3(0.,0.,1.):uProbe>1.5?vec3(0.):(pane?vec3(.0,1.,1.):vec3(1.,.0,1.));
    alpha=1.;
  }
  outColor=vec4(c,alpha*coverage*visible);
}`
export const MESH_FRAG=HEAD+SURFACE+MESH_INPUT+PAINT+`
void main(){
  const float coverage=1.;
`+SURFACE_LIGHT

// Sparse screen blocks on software WebGL. Use the same BRDF, depth,
// wetness and glass response as the ordinary triangle path above.
export const BLOCK_VERTEX=HEAD+`
layout(location=0) in vec2 tileXY;
uniform vec2 uSize;
flat out ivec2 origin;
flat out int page;
void main(){
  vec2 a=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1));
  vec2 at=(tileXY+a)*16./uSize;
  gl_Position=vec4(at*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
  origin=ivec2(tileXY)*16;
  page=(gl_VertexID>>2)*256;
}`
const SAMPLES=`
uniform highp usampler2D samplesTex;
uniform vec2 uSize;
flat in ivec2 origin;
flat in int page;
vec3 triplet(uint q){return vec3(q&255u,(q>>8u)&255u,(q>>16u)&255u);}
uvec4 sampleGrid(){
  ivec2 at=ivec2(gl_FragCoord.x,uSize.y-gl_FragCoord.y)-origin;
  int i=page+at.y*16+at.x;
  return texelFetch(samplesTex,ivec2(i&1023,i>>10),0);
}
vec2 centre(){
  return uRect.xy+uRect.zw*vec2(gl_FragCoord.x,uSize.y-gl_FragCoord.y)/uSize;
}`
export const BLOCK_FRAG=HEAD+SURFACE+SAMPLES+PAINT+`
uniform sampler2D poses;
void main(){
  uvec4 data=sampleGrid();
  if(data.x==0u)discard;
  float tMetres=uintBitsToFloat(data.x);
  vec3 vTc=vec3(centre(),tMetres);
  gl_FragDepth=(tMetres-1.)/239.;
  vec3 vNormal=(triplet(data.y)-128.)/127.;
  vec3 vColor=triplet(data.z)/255.;
  float vKind=float(data.z>>24u);
  vec3 vFinish=vec3(float(data.w&255u)/255.,float((data.w>>8u)&255u)/255.,float((data.w>>16u)&127u)/127.);
  int row=int(data.w>>23u);
  vec4 details=texelFetch(poses,ivec2(168,row),0);
  vec4 fixture=texelFetch(poses,ivec2(169,row),0);
  vec4 source=texelFetch(poses,ivec2(170,row),0);
  vec4 vehicle=texelFetch(poses,ivec2(186,row),0);
  vec4 hinge=texelFetch(poses,ivec2(187,row),0);
  vec3 vWorld=pointAt(vTc.xy,tMetres);
  if(uPass==2)vWorld.z=2.*details.x-vWorld.z;
  float coverage=float(data.y>>24u)/255.;
`+SURFACE_LIGHT

export const BLOCK_SHADOW=HEAD+SURFACE+SAMPLES+`
out vec4 mask;
void main(){
  uvec4 data=sampleGrid();
  if(data.x==0u)discard;
  vec2 tc=centre();
  vec4 hit=readSurface(tc);
  if(abs(uintBitsToFloat(data.x)-metres(hit.rg))>.213)discard;
  float opacity=float(data.y)/65535.;
  mask=vec4(opacity*occlusion(tc)*min(1.,uKey.g*1.1),0.,0.,0.);
}`

export const CAST_VERTEX=HEAD+SURFACE+CAMERA+RIG+`
out vec3 vTc;
out float above;
flat out float opacity;
void main(){
  mat3x4 m=skin();
  vec3 p=world(m);
  vec4 d=record(168);
  above=max(0.,p.z-d.x);
  float run=above/max(.22,uDir.z);
  vec3 q=vec3(p.xy-uDir.xy*run,d.x+.002);
  opacity=(1.-d.y)*(1.-d.w);
  vTc=uvDepth(q);
  gl_Position=crop(vTc);
}`
export const CAST_FRAG=HEAD+SURFACE+`
in vec3 vTc;
in float above;
flat in float opacity;
out vec4 mask;
void main(){
  vec4 hit=readSurface(vTc.xy);
  if(abs(vTc.z-metres(hit.rg))>.213)discard;
  float shade=occlusion(vTc.xy);
  float a=opacity*shade*(.368-.061*min(above,2.))*min(1.,uKey.g*1.1);
  mask=vec4(a,0.,0.,0.);
}`
export const CONTACT_VERTEX=HEAD+SURFACE+CAMERA+`
layout(location=0) in vec4 xyzr;
layout(location=1) in vec4 ellipse; // X radius, Y radius, strength, headlight
layout(location=2) in vec2 rear; // rear lights and indicators
out vec2 uv;
out vec3 vTc;
flat out vec4 density;
void main(){
  vec2 a=vec2(float((gl_VertexID&1)),float((gl_VertexID>>1)&1))*2.-1.;
  vec2 off=a*ellipse.xy;
  float c=cos(xyzr.w),s=sin(xyzr.w);
  vec3 p=xyzr.xyz+vec3(c*off.x-s*off.y,s*off.x+c*off.y,0.);
  vTc=uvDepth(p);
  density=vec4(ellipse.zw,rear);
  uv=a;
  gl_Position=crop(vTc);
}`
export const CONTACT_FRAG=HEAD+SURFACE+`
in vec2 uv;
in vec3 vTc;
flat in vec4 density;
out vec4 mask;
void main(){
  float d=dot(uv,uv);
  if(d>=1.)discard;
  vec4 hit=readSurface(vTc.xy);
  if(abs(vTc.z-metres(hit.rg))>.179)discard;
  float fill=1.-smoothstep(.006,1.,d);
  mask=density*fill;
}`
export const SHADOW_FRAG=HEAD+`
uniform sampler2D maskTex;
uniform float softness;
in vec2 uv;
out vec4 color;
void main(){
  vec2 d=softness/vec2(textureSize(maskTex,0));
  vec4 light=.376*texture(maskTex,uv);
  light+=.156*(texture(maskTex,uv+d)+texture(maskTex,uv-d)+
     texture(maskTex,uv+vec2(d.x,-d.y))+texture(maskTex,uv+vec2(-d.x,d.y)));
  vec3 rear=light.b*vec3(1.,.068,.018)+light.a*vec3(1.,.49,.045);
  color=vec4(light.g*vec3(.986,.869,.647)+rear,light.r+light.g*.33);
}`
