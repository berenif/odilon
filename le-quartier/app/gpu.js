// WebGL 2 helpers. All calibrated textures are uploaded with byte-preserving
// colour conversion. UV (0,0) indexes the upper-left pixel of the source.
export const SCREEN=`#version 300 es
precision highp float;
out vec2 uv;
void main(){
  vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(p*2.-1.,0.,1.);uv=p;
}`
export function context(canvas,aa=true) {
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:aa,depth:true,
    stencil:false,premultipliedAlpha:false,preserveDrawingBuffer:false,powerPreference:'high-performance'})
  if(!gl)throw new Error('WebGL 2 unavailable')
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,1)
  gl.disable(gl.CULL_FACE)
  return gl
}
export function gpuName(gl){
  const info=gl.getExtension('WEBGL_debug_renderer_info')
  return info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
}
function shader(gl,type,src,label) {
  const s=gl.createShader(type)
  gl.shaderSource(s,src)
  gl.compileShader(s)
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){
    const info=gl.getShaderInfoLog(s)
    gl.deleteShader(s)
    throw new Error(label+' '+info)
  }
  return s
}
export class Program {
  constructor(gl,label,vs,fs){
    this.gl=gl
    const handle=gl.createProgram()
    for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      const s=shader(gl,type,src,label)
      gl.attachShader(handle,s);gl.deleteShader(s)
    }
    gl.linkProgram(handle)
    if(!gl.getProgramParameter(handle,gl.LINK_STATUS))throw new Error(label+' '+gl.getProgramInfoLog(handle))
    this.handle=handle;this.table=new Map()
    for(let i=0;i<gl.getProgramParameter(handle,gl.ACTIVE_UNIFORMS);i++){
      const u=gl.getActiveUniform(handle,i)
      this.table.set(u.name.replace(/\[0\]$/,''),{loc:gl.getUniformLocation(handle,u.name),type:u.type,count:u.size})
    }
  }
  use(){this.gl.useProgram(this.handle);this.bound=0;return this}
  set(key,value){
    const u=this.table.get(key)
    if(!u)return this
    const gl=this.gl,loc=u.loc
    switch(u.type){
      case gl.FLOAT: u.count>1?gl.uniform1fv(loc,value):gl.uniform1f(loc,value);break
      case gl.FLOAT_VEC2:gl.uniform2fv(loc,value);break
      case gl.FLOAT_VEC3:gl.uniform3fv(loc,value);break
      case gl.FLOAT_VEC4:gl.uniform4fv(loc,value);break
      case gl.INT_VEC2:gl.uniform2iv(loc,value);break
      case gl.INT_VEC3:gl.uniform3iv(loc,value);break
      case gl.INT_VEC4:gl.uniform4iv(loc,value);break
      case gl.FLOAT_MAT3:gl.uniformMatrix3fv(loc,false,value);break
      case gl.FLOAT_MAT4:gl.uniformMatrix4fv(loc,false,value);break
      default:u.count>1?gl.uniform1iv(loc,value):gl.uniform1i(loc,value)
    }
    return this
  }
  uniforms(data){for(const k in data)this.set(k,data[k]);return this}
  map(name,texture){
    if(!this.table.has(name))return this
    if(!texture)throw new Error('Texture missing '+name)
    const gl=this.gl
    gl.activeTexture(gl.TEXTURE0+this.bound)
    gl.bindTexture(texture.target,texture.id)
    return this.set(name,this.bound++)
  }
  maps(data){for(const k in data)this.map(k,data[k]);return this}
  quad(){
    this.gl.bindVertexArray(null)
    this.gl.drawArrays(this.gl.TRIANGLES,0,3)
  }
  dispose(){this.gl.deleteProgram(this.handle)}
}
export function texture(gl,w,h,{format=gl.RGBA8,channels=gl.RGBA,type=gl.UNSIGNED_BYTE,
  smooth=true,levels=1,layers=0,data=null,image=null}={}){
  const id=gl.createTexture(),target=layers?gl.TEXTURE_2D_ARRAY:gl.TEXTURE_2D
  if(!id)throw new Error('Cannot create texture')
  gl.bindTexture(target,id)
  if(layers)gl.texStorage3D(target,levels,format,w,h,layers)
  else gl.texStorage2D(target,levels,format,w,h)
  gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
  gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,smooth?gl.LINEAR:gl.NEAREST)
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,levels===1?(smooth?gl.LINEAR:gl.NEAREST):gl.LINEAR_MIPMAP_LINEAR)
  if(image)gl.texSubImage2D(target,0,0,0,channels,type,image)
  else if(data)gl.texSubImage2D(target,0,0,0,w,h,channels,type,data)
  if(levels>1&&(data||image))gl.generateMipmap(target)
  gl.bindTexture(target,null)
  return {id,target,w,h,levels,channels,type,layers,free:()=>gl.deleteTexture(id)}
}
export function updateLayer(gl,t,layer,bytes,count=1){
  gl.bindTexture(t.target,t.id)
  gl.texSubImage3D(t.target,0,0,0,layer,t.w,t.h,count,t.channels,t.type,bytes)
  gl.bindTexture(t.target,null)
}
export function mips(gl,t){
  gl.bindTexture(t.target,t.id)
  gl.generateMipmap(t.target)
  gl.bindTexture(t.target,null)
}
export function framebuffer(gl,width,height,attachments){
  const id=gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER,id)
  const buffers=attachments.map((t,i)=>{
    const dest=gl.COLOR_ATTACHMENT0+i
    gl.framebufferTexture2D(gl.FRAMEBUFFER,dest,t.target,t.id,0)
    return dest
  })
  gl.drawBuffers(buffers)
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw new Error('Incomplete lighting framebuffer')
  gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  return {id,width,height,bind(){
    gl.bindFramebuffer(gl.FRAMEBUFFER,id);gl.viewport(0,0,width,height)
    gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND)
  },free(){
    gl.deleteFramebuffer(id)
    for(const t of attachments)t.free()
  }}
}
export function assertGPU(gl,label='WebGL'){
  const errors=[]
  for(let i=0;i<8;i++){
    const e=gl.getError()
    if(e===gl.NO_ERROR)break
    errors.push('0x'+e.toString(16))
  }
  if(errors.length)throw new Error(label+' '+errors.join(' '))
}

// Draw many independent quads with a single indexed triangle list. Drivers
// that expand tiny instances into separate draws particularly benefit from
// this for several thousand rain streaks or sparse coverage blocks.
export function quadBuffer(gl,count){
  const indices=new Uint32Array(count*6)
  for(let i=0,v=0;i<indices.length;i+=6,v+=4){
    indices[i]=v;indices[i+1]=indices[i+3]=v+1
    indices[i+2]=indices[i+4]=v+2;indices[i+5]=v+3
  }
  const b=gl.createBuffer()
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,b)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
  return b
}
export function quadList(gl,count){
  gl.drawElements(gl.TRIANGLES,6*count,gl.UNSIGNED_INT,0)
}
let software
export function isSoftware(name){
  return /swiftshader|llvmpipe|softpipe|software/i.test(name)
}
export function useMSAA(){
  // On CPU adapters the geometry stage already resolves 4 coverage samples.
  if(software!==undefined)return !software
  const p=document.createElement('canvas')
  p.width=p.height=2
  const gl=p.getContext('webgl2',{antialias:false,powerPreference:'high-performance'})
  if(!gl)return false
  software=isSoftware(gpuName(gl))
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  return !software
}
