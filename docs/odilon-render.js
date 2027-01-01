import {
  WebGLRenderer,Scene,OrthographicCamera,ShaderMaterial,DoubleSide,Matrix3,
  DataTexture,LinearFilter,LinearMipmapLinearFilter
} from './vendor/three.module.min.js';
import {createCrow,crowExtent,spreadExtent} from './odilon-model.js';
import {createPigeon} from './odilon-pigeon.js';
import {featherAtlas,atlasWidth,atlasHeight} from './odilon-feathers.js';
import {clamp} from './odilon-stage.js';

// Le regard de la caméra orthographique vient de +Z. Un rayon rasant
// peut éclairer le dos sans éclairer le ventre. Le biset garde sa matière.
export function featherLight(ray,clouds,visitor=false){
  if(visitor)return [0,0,0,-1];
  const [x,y,z]=ray,length=Math.max(1e-5,Math.hypot(x,y,z+1));
  return [x/length,y/length,(z+1)/length,clamp(clouds??0)];
}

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
    uniforms:{direct:{value:1},sky:{value:1},amber:{value:0},wet:{value:0},night:{value:0},water:{value:0},
      ray:{value:[-.69,.67,.26]},sun:{value:[0,0,0,-1]},bounce:{value:0},mist:{value:0},atlas:{value:skin}},
    vertexShader:`
    attribute vec3 dye;
    attribute float finish;
    attribute vec2 sheenMap;
    varying vec3 pigment;
    varying vec3 highlight;
    varying vec2 coord;
    uniform float direct,sky,amber,wet,night,mist,bounce,water;
    uniform vec3 ray;
    uniform vec4 sun;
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
        float glint=sheenMap.x;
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
        // À la pluie, moins de réflexion diffuse entre les mèches.
        // Le filet d'eau sur la pointe et le rachis capte le ciel.
        float ridge=fract(finish)*4.;
        tint*=1.+ridge*.055-water*(.27-.06*ridge);
        if(sun.w>=0.){
          // La lumière diffuse s'étale sur le manteau. Le dessous absorbe
          // une partie du retour chaud de la pierre et des façades.
          float upper=clamp(.24+1.12*n.y,0.,1.);
          float shade=1.-upper;
          tint*=vec3(.97,.995,1.)-vec3(.23,.18,.115)*shade;
          shine*=vec3(.95,.96,.98)-vec3(.18,.19,.26)*shade;
          float dome=upper*upper*(sky*(.022+.052*sun.w+.055*water)+.103*direct)*(.51+.49*fill);
          shine+=vec3(.81,.9,1.)*dome;
          float spec=max(0.,dot(n,sun.xyz));
          spec*=spec;spec*=spec;spec*=spec;spec*=spec;
          float rim=key*(.06+.19*fresnel)*upper;
          float flash=(.34+.09*ridge)*spec*key+rim;
          shine+=vec3(1.,.945,.84)*direct*flash;
          shine+=vec3(1.,.63,.32)*amber*(flash*.54+.113*upper*upper);
          // La couronne et les épaules reflètent encore le ciel sous la
          // pluie. Le duvet en dessous absorbe davantage de lumière.
          shine*=1.-water*(.38-.49*upper);
          if(glint>0.){
            float streak=max(0.,dot(n,vec3(.18,.27,.946)));
            streak*=streak;streak*=streak;streak*=streak;
            float shaft=streak*streak*(.27+.89*water)*(.82*sky+.53*direct);
            float drop=water*(sky*(.18+.41*upper+1.6*reflection*reflection+1.2*sheen*sheen)+2.2*spec*direct);
            shine+=vec3(.31,.345,.37)*glint*(finish>.5?shaft:drop);
          }
        }
        float film=(.13+.48*ridge)*water*sky*(reflection+.69*sheen*sheen+.31*fill*fill);
        shine+=vec3(.12,.146,.164)*film;
        // Part du ciel visible entre le cou et les plumes du jabot.
        shine*=sheenMap.y;
        tint*=.79+.21*min(1.,sheenMap.y);
      }else if(finish<3.5){
        tint*=vec3(.255,.24,.23)+vec3(.323,.346,.379)*sky+vec3(.25,.23,.21)*key*direct
          +vec3(.21,.24,.31)*sky*fill+vec3(.32,.212,.118)*key*amber;
        shine+=vec3(.25,.27,.29)*(reflection*.52+fresnel*.06+back*.18)*sky;
        shine+=vec3(.13,.135,.14)*warm*direct+vec3(.14,.112,.085)*warm*amber;
        shine+=vec3(.033,.045,.061)*night*(key*key+.56*reflection);
        tint+=tint*vec3(.18,.22,.28)*night*key;
        if(finish>2.5)shine=.89*shine+vec3(.034,.036,.04)*max(0.,n.y)*sky;
        else {tint*=.69;shine*=1.-1.65*(finish-2.);}
        // Réflexion large sur la face lisse des écailles, étroite sur
        // le dos de l'ongle. Les coussinets gardent leur grain mat.
        if(finish>3.){
          float pane=max(0.,dot(n,vec3(.27,.44,.856)));
          pane*=pane;pane*=pane;
          float edge=max(0.,dot(n,vec3(-.12,.813,.569)));
          edge*=edge;edge*=edge;
          float gloss=finish>3.3?1.38*pane*pane*pane+1.23*edge*edge:
            (finish>3.2?.57*pane+.61*edge:.18*pane+.32*edge);
          shine+=vec3(.128,.148,.175)*gloss*sky*(1.+.42*wet);
          if(finish>3.3)tint*=.73;
        }
      }else if(finish==4.){
        float top=clamp((n.y-.13)*5.,0.,1.);
        shine=(vec3(.083,.103,.124)*top+vec3(.135,.15,.17)*reflection)*sky;
        if(sun.w>=0.){
          float pane=clamp((n.y-.045)*9.,0.,1.)*max(0.,dot(n,vec3(-.22,.44,.87)));
          shine=(vec3(.18,.236,.297)*pane*pane+vec3(.044,.059,.074)*reflection)*sky;
        }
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
  let lit;
  function project(mesh,s,direct,sky,amber,wet,night,mist,ray,wall,water,sun,cull){
    const {position,normal:ns,dye,finish,sheenMap,uv}=mesh.geometry.attributes;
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
    }
    // Une plume couverte par une autre ne demande ni couleur ni reflet.
    // Les triangles partagent leurs sommets pendant cette pose uniquement.
    if(cull){
      if(!lit||lit.length<n)lit=new Uint8Array(n);
      else lit.fill(0,0,n);
      return illuminate;
    }
    for(let i=0;i<n;i++)illuminate(i);
    function illuminate(i){
      const j=i*3,k=i*stride;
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
        const ref=(f>.5?1.17:1)*(1+wet*.27),q=key*direct,warmKey=key*amber;
        const blue=night*(.66*fill*fill+.34*back),bounce=night*max(0,-.84*u-.23*v+.47*w);
        const facing=(back+.57*foot)*wall;
        R*=.27+.40*sky+.32*q+.18*foot*sky+.15*fill*sky+.32*warmKey+.17*blue+.125*bounce+.153*facing;
        G*=.26+.447*sky+.33*q+.115*foot*sky+.193*fill*sky+.21*warmKey+.28*blue+.108*bounce+.132*facing;
        B*=.27+.475*sky+.32*q+.063*foot*sky+.26*fill*sky+.12*warmKey+.40*blue+.088*bounce+.107*facing;
        const ridge=(f-(f|0))*4;
        const absorption=(1-wet*.088)*(1+ridge*.055-water*(.27-.06*ridge));
        R*=.78*absorption;G*=.733*absorption;B*=.69*absorption;
        const orange=warm*.33+edge*key*.21;
        const cold=(back*(.38+.14*edge)+shine*.36)*sky*ref;
        const stone=ref*edge*foot*sky;
        const reflected=ref*(blue+.32*night*shine),room=bounce*bounce;
        r=(.123*direct+.14*amber)*orange+.081*cold+.029*stone+.029*reflected+.021*room;
        g=(.125*direct+.099*amber)*orange+.096*cold+.026*stone+.047*reflected+.015*room;
        h=(.129*direct+.063*amber)*orange+.117*cold+.023*stone+.069*reflected+.010*room;
        const streak=max(0,-.26*u+.78*v+.565*w),cube=streak*streak*streak,sheen=cube*cube;
        const oil=sky*sheen*sheen*(1+wet*(sheen-1))*ref*(f>.5?1:.57);
        const light=key*key*edge*sky;
        r+=.052*edge*back*wall;g+=.047*edge*back*wall;h+=.034*edge*back*wall;
        r+=.058*oil+.037*light;g+=.079*oil+.044*light;h+=.102*oil+.058*light;
        if(sun[3]>=0){
          const upper=clamp(.24+1.12*v),shade=1-upper;
          R*=.97-.23*shade;G*=.995-.18*shade;B*=1-.115*shade;
          const dome=upper*upper*(sky*(.022+.052*sun[3]+.055*water)+.103*direct)*(.51+.49*fill);
          let spec=max(0,u*sun[0]+v*sun[1]+w*sun[2]);
          spec*=spec;spec*=spec;spec*=spec;spec*=spec;
          const flash=(.34+.09*ridge)*spec*key+key*(.06+.19*edge)*upper;
          const golden=amber*(flash*.54+.113*upper*upper);
          r=r*(.95-.18*shade)+.81*dome+flash*direct+golden;
          g=g*(.96-.19*shade)+.9*dome+flash*.945*direct+.63*golden;
          h=h*(.98-.26*shade)+dome+flash*.84*direct+.32*golden;
          const damp=1-water*(.38-.49*upper);
          r*=damp;g*=damp;h*=damp;
          const level=sheenMap.array[i*2];
          if(level>0){
            let line=max(0,.18*u+.27*v+.946*w);
            line*=line;line*=line;line*=line;
            const shaft=line*line*(.27+.89*water)*(.82*sky+.53*direct);
            const drop=water*(sky*(.18+.41*upper+1.6*shine*shine+1.2*sheen*sheen)+2.2*spec*direct);
            const spark=level*(f>.5?shaft:drop);
            r+=.31*spark;g+=.345*spark;h+=.37*spark;
          }
        }
        const film=(.13+.48*ridge)*water*sky*(shine+.69*sheen*sheen+.31*fill*fill);
        const exposure=sheenMap.array[i*2+1],diffuse=.79+.21*Math.min(1,exposure);
        R*=diffuse;G*=diffuse;B*=diffuse;
        r=(r+.12*film)*exposure;g=(g+.146*film)*exposure;h=(h+.164*film)*exposure;
      }else if(f<3.5){
        const q=key*direct,env=sky*fill,a=key*amber;
        R*=.255+.323*sky+.25*q+.21*env+.32*a;
        G*=.24+.346*sky+.23*q+.24*env+.212*a;
        B*=.23+.379*sky+.21*q+.31*env+.118*a;
        const spec=(shine*.52+edge*.06+back*.18)*sky,k=f>2.5?.89:1-1.65*(f-2);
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
        if(f>3){
          let pane=max(0,.27*u+.44*v+.856*w);
          pane*=pane;pane*=pane;
          let crest=max(0,-.12*u+.813*v+.569*w);
          crest*=crest;crest*=crest;
          const gloss=(f>3.3?1.38*pane*pane*pane+1.23*crest*crest:
            (f>3.2?.57*pane+.61*crest:.18*pane+.32*crest))*sky*(1+.42*wet);
          r+=.128*gloss;g+=.148*gloss;h+=.175*gloss;
          if(f>3.3){R*=.73;G*=.73;B*=.73}
        }
      }else if(f===4){
        const top=clamp((v-.13)*5),lit=.41+.59*sky,glow=warm*warm*amber;
        r=(.083*top+.135*shine)*sky+.23*glow;
        g=(.103*top+.15*shine)*sky+.18*glow;
        h=(.124*top+.17*shine)*sky+.13*glow;
        if(sun[3]>=0){
          const pane=clamp((v-.045)*9)*max(0,-.22*u+.44*v+.87*w);
          r=(.18*pane*pane+.044*shine)*sky+.23*glow;
          g=(.236*pane*pane+.059*shine)*sky+.18*glow;
          h=(.297*pane*pane+.074*shine)*sky+.13*glow;
        }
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
  function triangle(a,b,c,illuminate){
    const V=vertices,px=img.data;
    const ax=V[a],ay=V[a+1],dx=V[b]-ax,dy=V[b+1]-ay,ex=V[c]-ax,ey=V[c+1]-ay;
    const det=dx*ey-dy*ex;
    if(Math.abs(det)<.001)return;
    const x0=max(0,Math.ceil(ax+Math.min(0,dx,ex))),x1=Math.min(width-1,Math.floor(ax+Math.max(0,dx,ex)));
    const y0=max(0,Math.ceil(ay+Math.min(0,dy,ey))),y1=Math.min(height-1,Math.floor(ay+Math.max(0,dy,ey)));
    if(x1<x0||y1<y0)return;
    const inv=1/det,dj=ey*inv,dk=-dy*inv;
    let ready=!illuminate;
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
        if(!ready){
          const ia=a/stride,ib=b/stride,ic=c/stride;
          if(!lit[ia]){illuminate(ia);lit[ia]=1}
          if(!lit[ib]){illuminate(ib);lit[ib]=1}
          if(!lit[ic]){illuminate(ic);lit[ic]=1}
          ready=true;
        }
        const u=V[a+9]*i+V[b+9]*j+V[c+9]*k,v=V[a+10]*i+V[b+10]*j+V[c+10]*k;
        const b0=4*((u|0)+tw*(v|0)),b1=b0+tw*4;
        const sx=u-(u|0),sy=v-(v|0);
        const p00=(1-sy)*(1-sx),p10=(1-sy)*sx,p01=sy*(1-sx),p11=sy*sx;
        let R=255,G=255,B=255;
        if(V[a+9]>=0){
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
  return (s,direct,sky,amber,wet,night,mist,ray,wall,water,sun,cull)=>{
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
      const illuminate=project(mesh,s,direct,sky,amber,wet,night,mist,ray,wall,water,sun,cull);
      const I=mesh.geometry.index.array;
      for(let i=0;i<I.length;i+=3)triangle(I[i]*stride,I[i+1]*stride,I[i+2]*stride,illuminate);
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
  let cull=false;
  function select(economise,useCPU=false,performanceMode=false){
    cull=performanceMode;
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
      const size=visitor?(wide?wingExtent:crowExtent):bird.extent;
      const flight=size===spreadExtent;
      if(size.w!==extent.w){
        Object.assign(extent,size);
        camera.left=-size.w/2;camera.right=size.w/2;
        camera.top=size.top;camera.bottom=size.top-size.h;
        camera.updateProjectionMatrix();
      }
      const {sky,sunlit,night}=light;
      // Le biset conserve son éclairage. Une corneille à l'abri peut
      // avoir les plumes sèches au-dessus d'une pierre luisante.
      const water=visitor?0:clamp(light.featherWet??0);
      const wet=visitor||light.featherWet==null?light.wet??light.rain:water;
      const amber=(light.warm*(1-wet*.51))*(1-night*(.79+.18*clamp(x)));
      const direct=sunlit*(.97-.55*light.soleil);
      const ray=light.keyDirection??[-.69,.67,.26],wall=light.bounce??0;
      const sun=featherLight(ray,light.clouds,visitor);
      if(!webgl||lost||local){
        draw??=software({root:scene},extent,sheet);
        const scale=clamp(ratio*1.04,flight?(local?.195:.34):.83,flight?.68:1.18);
        return draw(wide?scale/1.5:scale,direct,sky,amber,wet,night,mist,ray,wall,water,sun,cull);
      }
      const scale=flight?clamp(ratio,.36,compact?.72:1.55):compact?
        (economy?clamp(ratio*1.04,.92,1.26):clamp(ratio*.96,.82,1.3)):
        clamp(ratio*1.22,1,2.54);
      // Les deux oiseaux réutilisent le même tampon sans redimensionnement.
      const pixels=visitor?crowExtent:extent;
      const w=Math.round(pixels.w*scale),h=Math.round(pixels.h*scale);
      if(target.width!==w||target.height!==h)webgl.setSize(w,h,false);
      paint.uniforms.direct.value=direct;
      paint.uniforms.ray.value=ray;
      paint.uniforms.sun.value=sun;
      paint.uniforms.bounce.value=wall;
      paint.uniforms.sky.value=sky;
      paint.uniforms.amber.value=amber;
      paint.uniforms.wet.value=wet;
      paint.uniforms.water.value=water;
      paint.uniforms.night.value=night;
      paint.uniforms.mist.value=mist;
      webgl.render(scene,camera);
      return target;
    }
  };
}
