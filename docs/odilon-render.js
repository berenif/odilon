import {
  WebGLRenderer,Scene,OrthographicCamera,ShaderMaterial,DoubleSide,Matrix3,
  DataTexture,LinearFilter,LinearMipmapLinearFilter
} from './vendor/three.module.min.js';
import {createCrow,crowExtent,spreadExtent} from './odilon-model.js';
import {createPigeon} from './odilon-pigeon.js';
import {featherAtlas,atlasWidth,atlasHeight} from './odilon-feathers.js';
import {clamp} from './odilon-stage.js';

// Soleil dans les axes de la fenêtre, coupole du ciel, lumière diffuse de la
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
    uniforms:{direct:{value:1},sky:{value:1},amber:{value:0},wet:{value:0},night:{value:0},
      ray:{value:[-.69,.67,.26]},bounce:{value:0},mist:{value:0},atlas:{value:skin}},
    vertexShader:`
    attribute vec3 dye;
    attribute float finish;
    varying vec3 pigment;
    varying vec3 highlight;
    varying vec2 coord;
    uniform float direct,sky,amber,wet,night,mist,bounce;
    uniform vec3 ray;
    void main(){
      vec3 n=normalize(normalMatrix*normal);
      float key=max(0.,dot(n,ray));
      float fill=max(0.,dot(n,vec3(.39,.62,.68)));
      float back=max(0.,dot(n,vec3(.26,.83,-.47)));
      float grazing=1.-min(1.,abs(n.z));
      float fresnel=grazing*grazing*grazing;
      float warm=pow(max(0.,dot(n,normalize(ray+vec3(0.,.04,.18)))),9.);
      float reflection=pow(max(0.,dot(n,vec3(.32,.68,.66))),12.);
      float floorLight=max(0.,.29*n.x-.85*n.y+.28*n.z);
      float occlusion=.61+.39*smoothstep(-1.,46.,(modelMatrix*vec4(position,1.)).y);
      vec3 tint=dye;
      vec3 shine=vec3(0.);
      if(finish<1.5){
        float ref=(finish>.5?1.17:1.)*(1.+wet*.27);
        vec3 ambient=vec3(.27,.26,.27)+vec3(.40,.447,.475)*sky;
        ambient+=vec3(.32,.33,.32)*key*direct+vec3(.18,.115,.063)*floorLight*sky;
        ambient+=vec3(.15,.193,.26)*fill*sky+vec3(.32,.21,.12)*key*amber;
        ambient+=vec3(.153,.132,.107)*(back+.57*floorLight)*bounce;
        shine+=vec3(.052,.047,.034)*fresnel*back*bounce;
        float orange=warm*.33+fresnel*key*.21;
        shine+=vec3(.123,.125,.129)*orange*direct+vec3(.14,.099,.063)*orange*amber;
        shine+=vec3(.081,.096,.117)*(back*(.38+.14*fresnel)+reflection*.36)*sky*ref;
        shine+=vec3(.029,.026,.023)*ref*fresnel*floorLight*sky;
        // Réflexion allongée du ciel sur les pennes. Le reflet froid se
        // resserre sur les barbes humides, le duvet reste presque mat.
        float streak=max(0.,dot(n,vec3(-.26,.78,.565)));
        float sheen=streak*streak*streak;
        sheen*=sheen;
        float oil=sky*sheen*sheen*mix(1.,sheen,wet)*ref*(finish>.5?1.:.57);
        shine+=vec3(.058,.079,.102)*oil;
        shine+=vec3(.037,.044,.058)*key*key*fresnel*sky;
        // Le ciel éclaire les barbes tournées vers le haut et la droite.
        // Le retour plus chaud de la pièce atteint le flanc côté fenêtre.
        float blue=night*(.66*fill*fill+.34*back);
        float room=night*max(0.,dot(n,vec3(-.84,-.23,.47)));
        ambient+=vec3(.17,.28,.40)*blue+vec3(.125,.108,.088)*room;
        shine+=vec3(.029,.047,.069)*ref*(blue+.32*night*reflection);
        shine+=vec3(.021,.015,.010)*room*room;
        tint*=ambient*vec3(.78,.733,.69)*(1.-wet*.088);
      }else if(finish<3.5){
        tint*=vec3(.255,.24,.23)+vec3(.323,.346,.379)*sky+vec3(.25,.23,.21)*key*direct
          +vec3(.21,.24,.31)*sky*fill+vec3(.32,.212,.118)*key*amber;
        shine+=vec3(.25,.27,.29)*(reflection*.52+fresnel*.06+back*.18)*sky;
        shine+=vec3(.13,.135,.14)*warm*direct+vec3(.14,.112,.085)*warm*amber;
        shine+=vec3(.033,.045,.061)*night*(key*key+.56*reflection);
        tint+=tint*vec3(.18,.22,.28)*night*key;
        if(finish>2.5)shine=.89*shine+vec3(.034,.036,.04)*max(0.,n.y)*sky;
        else tint*=.69;
      }else if(finish==4.){
        float top=clamp((n.y-.13)*5.,0.,1.);
        shine=(vec3(.083,.103,.124)*top+vec3(.135,.15,.17)*reflection)*sky;
        shine+=vec3(.23,.18,.13)*warm*warm*amber;
        tint*=vec3(.61,.63,.65)*(.41+.59*sky);
      }else if(finish==6.){
        tint*=vec3(.79,.80,.81)*sky*sky+vec3(.09,.071,.058)*amber;
      }
      tint*=occlusion;
      shine*=occlusion;
      pigment=tint*(1.-mist);
      highlight=mix(shine,vec3(.69,.75,.81)*sky,mist);
      coord=uv;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`
    uniform sampler2D atlas;
    varying vec3 pigment;
    varying vec3 highlight;
    varying vec2 coord;
    void main(){
      vec3 texel=coord.x<0.?vec3(1.):texture2D(atlas,coord,-.12).rgb;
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
  function project(mesh,s,direct,sky,amber,wet,night,mist,ray,wall){
    const {position,normal:ns,dye,finish,uv}=mesh.geometry.attributes;
    const n=position.count,M=mesh.matrixWorld.elements,N=normal.getNormalMatrix(mesh.matrixWorld).elements;
    if(!vertices||vertices.length<n*stride)vertices=new Float32Array(n*stride);
    const V=vertices;
    const [rx,ry,rz]=ray;
    const gloss=1/Math.hypot(rx,ry+.04,rz+.18);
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
      const key=max(0,rx*u+ry*v+rz*w);
      const fill=max(0,.39*u+.62*v+.68*w);
      const back=max(0,.26*u+.83*v-.47*w);
      const gr=1-Math.min(1,Math.abs(w)),edge=gr*gr*gr;
      const spot=max(0,(rx*u+(ry+.04)*v+(rz+.18)*w)*gloss),sq=spot*spot,quad=sq*sq;
      const warm=quad*quad*spot;
      const glint=max(0,.32*u+.68*v+.66*w),pow4=glint*glint*glint*glint;
      const shine=pow4*pow4*pow4;
      const foot=max(0,.29*u-.85*v+.28*w);
      const f=finish.array[i];
      let R=dye.array[j],G=dye.array[j+1],B=dye.array[j+2],h=0,g=0,r=0;
      const v0=clamp((extent.top+1-(V[k+1]+.5)/s)/47);
      const ao=.61+.39*v0*v0*(3-2*v0);
      if(f<1.5){
        const ref=(f===1?1.17:1)*(1+wet*.27),q=key*direct,warmKey=key*amber;
        const blue=night*(.66*fill*fill+.34*back),bounce=night*max(0,-.84*u-.23*v+.47*w);
        const facing=(back+.57*foot)*wall;
        R*=.27+.40*sky+.32*q+.18*foot*sky+.15*fill*sky+.32*warmKey+.17*blue+.125*bounce+.153*facing;
        G*=.26+.447*sky+.33*q+.115*foot*sky+.193*fill*sky+.21*warmKey+.28*blue+.108*bounce+.132*facing;
        B*=.27+.475*sky+.32*q+.063*foot*sky+.26*fill*sky+.12*warmKey+.40*blue+.088*bounce+.107*facing;
        const absorption=1-wet*.088;
        R*=.78*absorption;G*=.733*absorption;B*=.69*absorption;
        const orange=warm*.33+edge*key*.21;
        const cold=(back*(.38+.14*edge)+shine*.36)*sky*ref;
        const stone=ref*edge*foot*sky;
        const reflected=ref*(blue+.32*night*shine),room=bounce*bounce;
        r=(.123*direct+.14*amber)*orange+.081*cold+.029*stone+.029*reflected+.021*room;
        g=(.125*direct+.099*amber)*orange+.096*cold+.026*stone+.047*reflected+.015*room;
        h=(.129*direct+.063*amber)*orange+.117*cold+.023*stone+.069*reflected+.010*room;
        const streak=max(0,-.26*u+.78*v+.565*w),cube=streak*streak*streak,sheen=cube*cube;
        const oil=sky*sheen*sheen*(1+wet*(sheen-1))*ref*(f===1?1:.57);
        const light=key*key*edge*sky;
        r+=.052*edge*back*wall;g+=.047*edge*back*wall;h+=.034*edge*back*wall;
        r+=.058*oil+.037*light;g+=.079*oil+.044*light;h+=.102*oil+.058*light;
      }else if(f<3.5){
        const q=key*direct,env=sky*fill,a=key*amber;
        R*=.255+.323*sky+.25*q+.21*env+.32*a;
        G*=.24+.346*sky+.23*q+.24*env+.212*a;
        B*=.23+.379*sky+.21*q+.31*env+.118*a;
        const spec=(shine*.52+edge*.06+back*.18)*sky,k=f>2.5?.89:1;
        const moon=night*(key*key+.56*shine),light=night*key;
        R*=1+.18*light;G*=1+.22*light;B*=1+.28*light;
        if(f<2.5){R*=.69;G*=.69;B*=.69}
        r=(.25*spec+warm*(.13*direct+.14*amber)+.033*moon)*k;
        g=(.27*spec+warm*(.135*direct+.112*amber)+.045*moon)*k;
        h=(.29*spec+warm*(.14*direct+.085*amber)+.061*moon)*k;
        if(f>2.5){
          const rim=max(0,v)*sky;
          r+=.034*rim;g+=.036*rim;h+=.04*rim;
        }
      }else if(f===4){
        const top=clamp((v-.13)*5),lit=.41+.59*sky,glow=warm*warm*amber;
        r=(.083*top+.135*shine)*sky+.23*glow;
        g=(.103*top+.15*shine)*sky+.18*glow;
        h=(.124*top+.17*shine)*sky+.13*glow;
        R*=.61*lit;G*=.63*lit;B*=.65*lit;
      }else if(f===6){
        R*=.79*sky*sky+.09*amber;
        G*=.80*sky*sky+.071*amber;
        B*=.81*sky*sky+.058*amber;
      }
      const shade=ao*(1-mist);
      R*=shade;G*=shade;B*=shade;
      r=r*shade+.69*sky*mist;g=g*shade+.75*sky*mist;h=h*shade+.81*sky*mist;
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
        // Une coordonnée barycentrique qui s'éloigne du triangle
        // permet d'arrêter la ligne ici, même sur une rémige oblique.
        if(j<0){if(dj<=0)break;continue}
        if(k<0){if(dk<=0)break;continue}
        if(j+k>1){if(dj+dk>0)break;continue}
        const i=1-j-k,z=V[a+2]*i+V[b+2]*j+V[c+2]*k;
        if(z<=zbuf[idx])continue;
        zbuf[idx]=z;
        const u=V[a+9]*i+V[b+9]*j+V[c+9]*k,v=V[a+10]*i+V[b+10]*j+V[c+10]*k;
        const b0=4*((u|0)+tw*(v|0)),b1=b0+tw*4;
        const sx=u-(u|0),sy=v-(v|0);
        const p00=(1-sy)*(1-sx),p10=(1-sy)*sx,p01=sy*(1-sx),p11=sy*sx;
        let R=255,G=255,B=255;
        if(texture){
          R=tex[b0]*p00+tex[b0+4]*p10+tex[b1]*p01+tex[b1+4]*p11;
          G=tex[b0+1]*p00+tex[b0+5]*p10+tex[b1+1]*p01+tex[b1+5]*p11;
          B=tex[b0+2]*p00+tex[b0+6]*p10+tex[b1+2]*p01+tex[b1+6]*p11;
        }
        px[4*idx]=(i*V[a+3]+j*V[b+3]+k*V[c+3])*R+(i*V[a+6]+j*V[b+6]+k*V[c+6]);
        px[4*idx+1]=(i*V[a+4]+j*V[b+4]+k*V[c+4])*G+(i*V[a+7]+j*V[b+7]+k*V[c+7]);
        px[4*idx+2]=(i*V[a+5]+j*V[b+5]+k*V[c+5])*B+(i*V[a+8]+j*V[b+8]+k*V[c+8]);
        px[4*idx+3]=255;
      }
    }
  }
  const layers=[];
  return (s,direct,sky,amber,wet,night,mist,ray,wall)=>{
    const w=Math.ceil(s*extent.w),h=Math.ceil(s*extent.h);
    if(w!==width||h!==height){
      c.width=width=w;c.height=height=h;
      img=ctx.createImageData(w,h);
      if(!zbuf||zbuf.length<w*h)zbuf=new Float32Array(w*h);
    }
    zbuf.fill(-Infinity,0,w*h);
    img.data.fill(0);
    // Commencer par les surfaces les plus proches pour éviter de
    // filtrer et d'éclairer les barbes déjà occultées par une aile.
    layers.length=0;
    art.root.traverseVisible(mesh=>{
      if(mesh.geometry)layers.push(mesh);
    });
    layers.sort((a,b)=>b.matrixWorld.elements[14]-a.matrixWorld.elements[14]);
    for(const mesh of layers){
      project(mesh,s,direct,sky,amber,wet,night,mist,ray,wall);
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
  let webgl,lost=false,draw,economy=false,pigeon,disposed=false;
  const wingExtent={w:948,h:642,top:414};
  function interrupted(event){
    event.preventDefault();
    lost=true;
    onChange();
  }
  function returned(){
    lost=false;
    onChange();
  }
  // Un contexte refusé à l'ouverture ne reçoit jamais contextrestored.
  // Retenter sur la même surface au retour dans l'onglet ou au réglage.
  function connect(){
    if(webgl||disposed)return;
    const options={alpha:true,antialias:true,powerPreference:'low-power'};
    // Le lissage multi-échantillon ralentit surtout la copie de la 3D
    // vers le décor quand le rendu est logiciel. Dans ce cas, garder
    // une image légèrement suréchantillonnée et lisser à la réduction.
    try{
      let gl=target.getContext('webgl2',{...options,failIfMajorPerformanceCaveat:true});
      if(!gl){
        options.antialias=false;
        gl=target.getContext('webgl2',options);
      }
      if(!gl)return;
      economy=!options.antialias;
      webgl=new WebGLRenderer({canvas:target,context:gl,...options});
      target.addEventListener('webglcontextlost',interrupted);
      target.addEventListener('webglcontextrestored',returned);
    }catch{webgl=null}
  }
  connect();
  // Conserver avec chaque maillage ses rémiges déformables et ses attaches.
  // Les deux partagent l'atlas. Seul l'oiseau actif entre dans la scène.
  let compact,bird,detailed,lite,local=false;
  function prepare(){
    return lite??=createCrow(paint,{compact:true});
  }
  function select(economise,useCPU=false){
    local=useCPU;
    const simple=!webgl||lost||economise;
    if(simple===compact)return;
    if(bird)scene.remove(bird.root);
    compact=simple;
    bird=compact?prepare():(detailed??=createCrow(paint));
    scene.add(bird.root);
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    target.removeEventListener('webglcontextlost',interrupted);
    target.removeEventListener('webglcontextrestored',returned);
    for(const rig of [pigeon,lite,detailed])rig?.root.traverse(o=>o.geometry?.dispose());
    paint.uniforms.atlas.value.dispose();
    paint.dispose();
    webgl?.dispose();
    if(webgl&&!lost)webgl.forceContextLoss();
  }
  select(false);
  return {target,extent,select,prepare,connect,dispose,get bird(){return bird},
    get compact(){return compact},get fallback(){return !webgl||lost},
    get renderer(){return webgl&&!lost&&!local?'WebGL2':'Canvas 2D'},
    get pigeon(){
      if(!pigeon){
        pigeon=createPigeon(paint);
        scene.add(pigeon.root);
      }
      return pigeon;
    },
    render(ratio,light,x,mist=0,visitor=null){
      bird.root.visible=!visitor;
      if(pigeon)pigeon.root.visible=!!visitor;
      const wide=visitor&&visitor.opening>.61;
      const size=wide?wingExtent:bird.spread?spreadExtent:crowExtent;
      if(size.w!==extent.w){
        Object.assign(extent,size);
        camera.left=-size.w/2;camera.right=size.w/2;
        camera.top=size.top;camera.bottom=size.top-size.h;
        camera.updateProjectionMatrix();
      }
      const {sky,sunlit,night}=light;
      const wet=light.wet??light.rain;
      const amber=(light.warm*(1-wet*.51))*(1-night*(.79+.18*clamp(x)));
      const direct=sunlit*(.97-.55*light.soleil);
      const ray=light.keyDirection??[-.69,.67,.26],wall=light.bounce??0;
      if(!webgl||lost||local){
        draw??=software({root:scene},extent,sheet);
        const scale=clamp(ratio*1.04,bird.spread?(local?.195:.34):.83,bird.spread?.68:1.18);
        return draw(wide?scale/1.5:scale,direct,sky,amber,wet,night,mist,ray,wall);
      }
      const scale=bird.spread?clamp(ratio,.36,compact?.72:1.55):compact?
        (economy?clamp(ratio*1.04,.92,1.26):clamp(ratio*.96,.82,1.3)):
        clamp(ratio*1.22,1,2.54);
      // Les deux oiseaux réutilisent le même tampon sans redimensionnement.
      const pixels=visitor?crowExtent:extent;
      const w=Math.round(pixels.w*scale),h=Math.round(pixels.h*scale);
      if(target.width!==w||target.height!==h)webgl.setSize(w,h,false);
      paint.uniforms.direct.value=direct;
      paint.uniforms.ray.value=ray;
      paint.uniforms.bounce.value=wall;
      paint.uniforms.sky.value=sky;
      paint.uniforms.amber.value=amber;
      paint.uniforms.wet.value=wet;
      paint.uniforms.night.value=night;
      paint.uniforms.mist.value=mist;
      webgl.render(scene,camera);
      return target;
    }
  };
}
