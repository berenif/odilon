// A rain volume with world-scale terminal velocities, short photographic
// streaks, pavement splashes and a small aerosol halo around the light sources.
import {HEAD,SURFACE} from './shading.js'
import {Program,quadBuffer,quadList} from './gpu.js'
import {clamp} from './math.js'
const VERTEX=HEAD+SURFACE+`
uniform highp usampler2D shelterTex;
float exposure(vec3 p){
  // Ceiling and leaf heights come from vertical Embree rays across the same
  // world as the camera. Transparent roof panes and the café awning shelter
  // the ground. Passing under a deciduous crown softens the rain in summer.
  vec2 h=vec2(textureLod(shelterTex,(p.xy+46.)/89.,0.).rg)*.001-1.;
  float cover=step(p.z+.23,h.x);
  float tree=step(p.z+.15,h.y);
  return (1.-cover)*(1.-.774*tree*uLeaves.x);
}
uniform int uLayer;
uniform vec3 uLight[16];
uniform float uScale;
out vec3 vTc;
out vec2 vUV;
out float energy;
void main(){
  int i=gl_VertexID>>2;
  vec2 texel=vec2(float(i%157),float(i/157));
  float seed=hash21(texel+3.1);
  float q=hash21(texel+45.);
  vec2 uv=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1))*2.-1.;
  vUV=uv;
  vec3 p;
  if(uLayer==0){
    // World positions are periodic over an area larger than any possible pan.
    vec3 speed=vec3(.39*uAir.w,.166*uAir.w,-6.83-2.7*seed);
    vec3 range=vec3(89.,89.,21.);
    vec3 start=vec3(hash21(texel+.87),hash21(texel+12.43),hash21(texel+38.44))*range;
    p=mod(start+speed*uTime,range)-vec3(46.,46.,.022);
    float gain=exposure(p);
    p+=speed*(.0124+.005*q)*uv.y;
    p+=uBasis[0]*(.0072+.33/uScale)*uv.x;
    energy=(.042+.097*q*q)*gain;
  }else if(uLayer==1){
    // Short, discontinuous rings. The material and grade are tested per fragment.
    float age=fract(uTime*(.27+.25*seed)+q);
    float unit=floor(uTime*(.27+.25*seed)+q);
    vec2 xy=vec2(hash21(texel+.87+unit),hash21(texel+12.43+unit))*vec2(63.,43.)-vec2(29.,21.);
    float radius=(.028+.081*age/.123)*(.74+.62*seed);
    p=vec3(xy+uv*radius,0.);
    if(p.y< -6.1&&p.y> -14.4||p.y>= -6.1&&p.x> -10.95&&p.x< -5.55)p.z=-.125;
    p.z+=.011;
    energy=max(0.,1.-age/.123)*(.142+.171*q)*uAir.x*exposure(vec3(xy,p.z));
  }else{
    vec3 source=uLight[i];
    float spread=1.078+.9*uAir.z+.137*min(3.,uAir.y);
    p=source+uBasis[0]*uv.x*spread+uBasis[1]*uv.y*spread;
    energy=uStreet*(.148+.091*uAir.z);
  }
  vTc=uvDepth(p);
  vec2 projected=(vTc.xy-uRect.xy)/uRect.zw;
  gl_Position=vec4(projected*vec2(2.,-2.)+vec2(-1,1),(vTc.z-1.)*2./239.-1.,1.);
  if(energy<=.001)gl_Position=vec4(3.,3.,1.,1.);
}`
const FRAGMENT=HEAD+SURFACE+`
in vec3 vTc;
in vec2 vUV;
in float energy;
uniform int uLayer;
out vec4 result;
void main(){
  float r=dot(vUV,vUV);
  if(r>1.)discard;
  vec4 hit=readSurface(vTc.xy);
  float z=metres(hit.rg);
  if(uLayer==2){
    if(z<vTc.z-.695)discard;
    float a=energy*(exp(-r*9.24)+.36*exp(-r*3.13));
    result=vec4(1.,.616,.262,a);
    return;
  }
  if(vTc.z>z+.016)discard;
  float drop;
  if(uLayer==1){
    int m=code(hit.b);
    if((m!=2&&m!=3&&m!=8)||abs(vTc.z-z)>.158)discard;
    drop=.233+.767*exp(-sq((sqrt(r)-.76)*6.8));
  }else{
    vec4 pane=texture(glassTex,vTc.xy);
    if(dot(pane.rg,vec2(1))>.0&&vTc.z>metres(pane.rg))discard;
    drop=(1.-vUV.x*vUV.x)*(1.-vUV.y*vUV.y*.741);
  }
  result=vec4(mix(vec3(.544,.641,.746),vec3(.886,.904,.929),uDay),energy*drop);
}`
export class WeatherPass{
  constructor(gl,field){
    this.gl=gl;this.field=field
    this.vao=gl.createVertexArray()
    gl.bindVertexArray(this.vao)
    this.indices=quadBuffer(gl,16384)
    gl.bindVertexArray(null)
    this.fx=new Program(gl,'Rain volume',VERTEX,FRAGMENT)
    this.street=new Float32Array(field.scene.street.lamps.flatMap(([x,y],i)=>[x,y,3.862*(i<4?1.16:1.277)]))
  }
  draw(view,state,motion,muted=false){
    const gl=this.gl,field=this.field,r=state.weather
    const rain=!muted&&r.rain>.033
    if(!rain&&state.lamp<.007)return
    gl.bindVertexArray(this.vao);gl.enable(gl.BLEND);gl.enable(gl.DEPTH_TEST)
    gl.depthMask(false);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
    const p=this.fx.use().uniforms(field.uniforms).uniforms(state.u)
      .uniforms(motion).maps(field.optics).map('shelterTex',field.textures.shelterTex)
      .set('uScale',view.pxPerMetre*gl.drawingBufferWidth/view.width)
      .set('uLight',this.street)
    if(rain){
      const amount=(field.quality.rainScale??1)*Math.pow(clamp(r.rain/5,0,1.7),.614)
      p.set('uLayer',0)
      quadList(gl,Math.round(10496*amount))
      p.set('uLayer',1)
      quadList(gl,Math.round(5852*amount))
    }
    if(state.lamp>.007){
      gl.blendFunc(gl.SRC_ALPHA,gl.ONE)
      p.set('uLayer',2)
      quadList(gl,this.street.length/3)
    }
    gl.bindVertexArray(null)
    gl.depthMask(true);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND)
  }
  dispose(){this.fx.dispose();this.gl.deleteBuffer(this.indices);this.gl.deleteVertexArray(this.vao)}
}
