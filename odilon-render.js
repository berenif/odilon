import {
  WebGLRenderer,Scene,OrthographicCamera,ShaderMaterial,DoubleSide,Matrix3,
  DataTexture,LinearFilter,LinearMipmapLinearFilter
} from './vendor/three.module.min.js';
import {createCrow,crowExtent,spreadExtent} from './odilon-model.js';
import {featherAtlas,atlasWidth,atlasHeight} from './odilon-feathers.js';
import {clamp} from './odilon-stage.js';

// Soleil et fenêtre à gauche, coupole du ciel, lumière diffuse de la
// pierre. Les reflets glissent sur la kératine, les rémiges et la cornée.
// L’atlas et le tampon final sont tous deux exprimés en sRGB.
function coat(sheet){
  const skin=new DataTexture(sheet.data,atlasWidth,atlasHeight);
  skin.generateMipmaps=true;
  skin.magFilter=LinearFilter;
  skin.minFilter=LinearMipmapLinearFilter;
  skin.needsUpdate=true;
  return new ShaderMaterial({
    side:DoubleSide,
    uniforms:{direct:{value:1},sky:{value:1},amber:{value:0},wet:{value:0},atlas:{value:skin}},
    vertexShader:`
    attribute vec3 dye;
    attribute float finish;
    varying vec3 pigment;
    varying vec3 highlight;
    varying vec2 coord;
    uniform float direct,sky,amber,wet;
    void main(){
      vec3 n=normalize(normalMatrix*normal);
      float key=max(0.,dot(n,vec3(-.69,.67,.26)));
      float fill=max(0.,dot(n,vec3(.39,.62,.68)));
      float back=max(0.,dot(n,vec3(.26,.83,-.47)));
      float grazing=1.-min(1.,abs(n.z));
      float fresnel=grazing*grazing*grazing;
      float warm=pow(max(0.,dot(n,vec3(-.65,.64,.41))),9.);
      float reflection=pow(max(0.,dot(n,vec3(.32,.68,.66))),12.);
      float floorLight=max(0.,.29*n.x-.85*n.y+.28*n.z);
      float occlusion=.61+.39*smoothstep(-1.,46.,(modelMatrix*vec4(position,1.)).y);
      vec3 tint=dye;
      vec3 shine=vec3(0.);
      if(finish<1.5){
        float ref=(finish>.5?1.18:1.)*(1.+wet*.51);
        vec3 ambient=vec3(.27,.26,.27)+vec3(.40,.447,.475)*sky;
        ambient+=vec3(.32,.33,.32)*key*direct+vec3(.18,.115,.063)*floorLight*sky;
        ambient+=vec3(.15,.193,.26)*fill*sky+vec3(.32,.21,.12)*key*amber;
        float orange=warm*.46+fresnel*key*1.25;
        shine+=vec3(.177,.19,.207)*orange*direct+vec3(.318,.172,.076)*orange*amber;
        shine+=vec3(.10,.162,.22)*(back*(.37+.79*fresnel)+reflection*.39)*sky*ref;
        shine+=vec3(.058,.052,.045)*ref*fresnel*floorLight*sky;
        tint*=ambient;
      }else if(finish<3.5){
        tint*=vec3(.255,.24,.23)+vec3(.323,.346,.379)*sky+vec3(.25,.23,.21)*key*direct
          +vec3(.21,.24,.31)*sky*fill+vec3(.32,.212,.118)*key*amber;
        shine+=vec3(.29,.315,.35)*(reflection*.61+fresnel*.12+back*.27)*sky;
        shine+=vec3(.17,.18,.19)*warm*direct+vec3(.25,.137,.064)*warm*amber;
        if(finish>2.5)shine*=.52;
      }else if(finish==4.){
        float top=clamp((n.y-.19)*14.,0.,1.);
        shine=(vec3(.18,.24,.32)*top+vec3(.52,.63,.79)*reflection)*sky;
        shine+=vec3(.29,.195,.11)*warm*amber+vec3(.22,.14,.078)*floorLight*fresnel*sky;
        tint*=vec3(.75,.77,.81)*(.41+.59*sky);
      }else if(finish==6.){
        tint*=vec3(.39,.41,.42)+vec3(.65,.62,.58)*sky+vec3(.21,.096,.033)*amber;
      }
      tint*=occlusion;
      shine*=occlusion;
      pigment=tint;
      highlight=shine;
      coord=uv;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`
    uniform sampler2D atlas;
    varying vec3 pigment;
    varying vec3 highlight;
    varying vec2 coord;
    void main(){
      vec3 texel=coord.x<0.?vec3(1.):texture2D(atlas,coord,-.59).rgb;
      gl_FragColor=vec4(texel*pigment+highlight,1.);
    }`
  });
}

function software(art,extent,sheet){
  const c=document.createElement('canvas'),ctx=c.getContext('2d');
  const normal=new Matrix3();
  let img,zbuf,width,height,vertices;
  const max=(a,b)=>a>b?a:b;
  // Une réduction de la matière au plus près de la définition cible
  // évite le scintillement des barbes sous le pas de l'oiseau.
  const source=document.createElement('canvas');
  source.width=atlasWidth;source.height=atlasHeight;
  source.getContext('2d').putImageData(sheet,0,0);
  const small=document.createElement('canvas');
  small.width=atlasWidth/2;small.height=atlasHeight/2;
  const mini=small.getContext('2d',{willReadFrequently:true});
  mini.drawImage(source,0,0,small.width,small.height);
  const tw=small.width,th=small.height;
  const tex=mini.getImageData(0,0,tw,th).data;
  const stride=11;
  function project(mesh,s,direct,sky,amber,wet){
    const {position,normal:ns,dye,finish,uv}=mesh.geometry.attributes;
    const n=position.count,M=mesh.matrixWorld.elements,N=normal.getNormalMatrix(mesh.matrixWorld).elements;
    if(!vertices||vertices.length<n*stride)vertices=new Float32Array(n*stride);
    const V=vertices;
    for(let i=0;i<n;i++){
      const j=i*3,k=i*stride;
      const x=position.array[j],y=position.array[j+1],z=position.array[j+2];
      V[k]=width/2+(M[0]*x+M[4]*y+M[8]*z+M[12])*s-.5;
      V[k+1]=(extent.top-M[1]*x-M[5]*y-M[9]*z-M[13])*s-.5;
      V[k+2]=M[2]*x+M[6]*y+M[10]*z+M[14];
      const a=ns.array[j],b=ns.array[j+1],d=ns.array[j+2];
      let u=N[0]*a+N[3]*b+N[6]*d,v=N[1]*a+N[4]*b+N[7]*d,w=N[2]*a+N[5]*b+N[8]*d;
      const l=1/(Math.sqrt(u*u+v*v+w*w)||1);
      u*=l;v*=l;w*=l;
      const key=max(0,-.69*u+.67*v+.26*w);
      const fill=max(0,.39*u+.62*v+.68*w);
      const back=max(0,.26*u+.83*v-.47*w);
      const gr=1-Math.min(1,Math.abs(w)),edge=gr*gr*gr;
      const spot=max(0,-.65*u+.64*v+.41*w),sq=spot*spot,quad=sq*sq;
      const warm=quad*quad*spot;
      const glint=max(0,.32*u+.68*v+.66*w),pow4=glint*glint*glint*glint;
      const shine=pow4*pow4*pow4;
      const foot=max(0,.29*u-.85*v+.28*w);
      const f=finish.array[i];
      let R=dye.array[j],G=dye.array[j+1],B=dye.array[j+2],h=0,g=0,r=0;
      const v0=clamp((extent.top+1-(V[k+1]+.5)/s)/47);
      const ao=.61+.39*v0*v0*(3-2*v0);
      if(f<1.5){
        const ref=(f===1?1.18:1)*(1+wet*.51),q=key*direct,warmKey=key*amber;
        R*=.27+.40*sky+.32*q+.18*foot*sky+.15*fill*sky+.32*warmKey;
        G*=.26+.447*sky+.33*q+.115*foot*sky+.193*fill*sky+.21*warmKey;
        B*=.27+.475*sky+.32*q+.063*foot*sky+.26*fill*sky+.12*warmKey;
        const orange=warm*.46+edge*key*1.25;
        const cold=(back*(.37+.79*edge)+shine*.39)*sky*ref;
        const stone=ref*edge*foot*sky;
        r=(.177*direct+.318*amber)*orange+.10*cold+.058*stone;
        g=(.19*direct+.172*amber)*orange+.162*cold+.052*stone;
        h=(.207*direct+.076*amber)*orange+.22*cold+.045*stone;
      }else if(f<3.5){
        const q=key*direct,env=sky*fill,a=key*amber;
        R*=.255+.323*sky+.25*q+.21*env+.32*a;
        G*=.24+.346*sky+.23*q+.24*env+.212*a;
        B*=.23+.379*sky+.21*q+.31*env+.118*a;
        const spec=(shine*.61+edge*.12+back*.27)*sky,k=f>2.5?.52:1;
        r=(.29*spec+warm*(.17*direct+.25*amber))*k;
        g=(.315*spec+warm*(.18*direct+.137*amber))*k;
        h=(.35*spec+warm*(.19*direct+.064*amber))*k;
      }else if(f===4){
        const top=clamp((v-.19)*14),lit=.41+.59*sky;
        r=(.18*top+.52*shine+.22*foot*edge)*sky+.29*warm*amber;
        g=(.24*top+.63*shine+.14*foot*edge)*sky+.195*warm*amber;
        h=(.32*top+.79*shine+.078*foot*edge)*sky+.11*warm*amber;
        R*=.75*lit;G*=.77*lit;B*=.81*lit;
      }else if(f===6){
        R*=.39+.65*sky+.21*amber;
        G*=.41+.62*sky+.096*amber;
        B*=.42+.58*sky+.033*amber;
      }
      R*=ao;G*=ao;B*=ao;r*=ao;g*=ao;h*=ao;
      V[k+3]=R;V[k+4]=G;V[k+5]=B;
      V[k+6]=r*255;V[k+7]=g*255;V[k+8]=h*255;
      V[k+9]=uv.array[i*2]<0?-1:clamp(uv.array[i*2]*tw-.5,0,tw-1.01);
      V[k+10]=clamp(uv.array[i*2+1]*th-.5,0,th-1.01);
    }
  }
  function triangle(a,b,c){
    const V=vertices,px=img.data;
    const ax=V[a],ay=V[a+1],dx=V[b]-ax,dy=V[b+1]-ay,ex=V[c]-ax,ey=V[c+1]-ay;
    const det=dx*ey-dy*ex;
    if(Math.abs(det)<.001)return;
    const x0=max(0,Math.ceil(ax+Math.min(0,dx,ex))),x1=Math.min(width-1,Math.floor(ax+Math.max(0,dx,ex)));
    const y0=max(0,Math.ceil(ay+Math.min(0,dy,ey))),y1=Math.min(height-1,Math.floor(ay+Math.max(0,dy,ey)));
    if(x1<x0||y1<y0)return;
    const inv=1/det,dj=ey*inv,dk=-dy*inv,texture=V[a+9]>=0;
    for(let y=y0;y<=y1;y++){
      let j=((x0-ax)*ey-(y-ay)*ex)*inv,k=(dx*(y-ay)-dy*(x0-ax))*inv;
      let idx=y*width+x0;
      for(let x=x0;x<=x1;x++,idx++,j+=dj,k+=dk){
        if(j<0||k<0||j+k>1)continue;
        const i=1-j-k,z=V[a+2]*i+V[b+2]*j+V[c+2]*k;
        if(z<=zbuf[idx])continue;
        zbuf[idx]=z;
        const u=V[a+9]*i+V[b+9]*j+V[c+9]*k,v=V[a+10]*i+V[b+10]*j+V[c+10]*k;
        const b0=4*((u|0)+tw*(v|0)),b1=b0+tw*4;
        const sx=u-(u|0),sy=v-(v|0);
        const p00=(1-sy)*(1-sx),p10=(1-sy)*sx,p01=sy*(1-sx),p11=sy*sx;
        for(let d=0;d<3;d++){
          const pigment=i*V[a+3+d]+j*V[b+3+d]+k*V[c+3+d];
          const shine=i*V[a+6+d]+j*V[b+6+d]+k*V[c+6+d];
          let sample=255;
          if(texture)sample=tex[b0+d]*p00+tex[b0+d+4]*p10+tex[b1+d]*p01+tex[b1+d+4]*p11;
          px[4*idx+d]=pigment*sample+shine;
        }
        px[4*idx+3]=255;
      }
    }
  }
  const layers=[];
  return (s,direct,sky,amber,wet)=>{
    const w=Math.ceil(s*extent.w),h=Math.ceil(s*extent.h);
    if(w!==width||h!==height){
      c.width=width=w;c.height=height=h;
      img=ctx.createImageData(w,h);
      zbuf=new Float32Array(w*h);
    }
    zbuf.fill(-Infinity);
    img.data.fill(0);
    // Commencer par les surfaces les plus proches pour éviter de
    // filtrer et d'éclairer les barbes déjà occultées par une aile.
    layers.length=0;
    art.root.traverseVisible(mesh=>{
      if(mesh.geometry)layers.push(mesh);
    });
    layers.sort((a,b)=>b.matrixWorld.elements[14]-a.matrixWorld.elements[14]);
    for(const mesh of layers){
      project(mesh,s,direct,sky,amber,wet);
      const I=mesh.geometry.index.array;
      for(let i=0;i<I.length;i+=3)triangle(I[i]*stride,I[i+1]*stride,I[i+2]*stride);
    }
    ctx.putImageData(img,0,0);
    return c;
  };
}

export function crowRenderer(onChange,art){
  const sheet=featherAtlas(art),paint=coat(sheet);
  const target=document.createElement('canvas');
  const scene=new Scene(),extent={...crowExtent};
  const camera=new OrthographicCamera(-extent.w/2,extent.w/2,extent.top,extent.top-extent.h,.1,1400);
  camera.position.z=700;
  let webgl,lost=false,draw,economy=false;
  try{
    const options={alpha:true,antialias:true,powerPreference:'low-power'};
    // Le lissage multi-échantillon ralentit surtout la copie de la 3D
    // vers le décor quand le rendu est logiciel. Dans ce cas, garder
    // une image légèrement suréchantillonnée et lisser à la réduction.
    let gl=target.getContext('webgl2',{...options,failIfMajorPerformanceCaveat:true});
    if(!gl){
      options.antialias=false;
      gl=target.getContext('webgl2',options);
      economy=!!gl;
    }
    if(gl){
      webgl=new WebGLRenderer({canvas:target,context:gl,...options});
      target.addEventListener('webglcontextlost',event=>{
        event.preventDefault();
        lost=true;
        onChange();
      });
      target.addEventListener('webglcontextrestored',()=>{
        lost=false;
        onChange();
      });
    }
  }catch{webgl=null}
  let compact=!webgl;
  const bird=createCrow(paint,{compact});
  scene.add(bird.root);
  // Même squelette et mêmes cibles sur les appareils lents. Lorsque la
  // composition n'arrive pas à suivre, remplacer uniquement les surfaces.
  function simplify(){
    if(compact)return;
    const lite=createCrow(paint,{compact:true});
    const meshes=[];
    lite.root.traverse(m=>{if(m.isMesh)meshes.push(m.geometry)});
    let index=0;
    bird.root.traverse(m=>{
      if(!m.isMesh)return;
      m.geometry.dispose();
      m.geometry=meshes[index++];
    });
    compact=true;
  }
  return {bird,target,extent,simplify,get compact(){return compact},get renderer(){return webgl&&!lost?'WebGL2':'Canvas 2D'},
    render(ratio,light,x){
      const size=bird.spread?spreadExtent:crowExtent;
      if(size.w!==extent.w){
        Object.assign(extent,size);
        camera.left=-size.w/2;camera.right=size.w/2;
        camera.top=size.top;camera.bottom=size.top-size.h;
        camera.updateProjectionMatrix();
      }
      const {sky,sunlit,night,rain:wet}=light;
      const amber=(light.warm*(1-wet*.51))*(1-night*clamp(x)*.56);
      const direct=sunlit*(.97-.55*light.soleil);
      if(!webgl||lost){
        simplify();
        draw??=software(bird,extent,sheet);
        return draw(clamp(ratio*1.04,bird.spread?.62:.83,bird.spread?.68:1.18),direct,sky,amber,wet);
      }
      const scale=bird.spread?clamp(ratio,.64,compact?.72:1.55):compact?
        (economy?clamp(ratio*1.04,.92,1.26):clamp(ratio*.96,.82,1.3)):
        clamp(ratio*1.22,1,2.54);
      const w=Math.round(extent.w*scale),h=Math.round(extent.h*scale);
      if(target.width!==w||target.height!==h)webgl.setSize(w,h,false);
      paint.uniforms.direct.value=direct;
      paint.uniforms.sky.value=sky;
      paint.uniforms.amber.value=amber;
      paint.uniforms.wet.value=wet;
      webgl.render(scene,camera);
      return target;
    }
  };
}
