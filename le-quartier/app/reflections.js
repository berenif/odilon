// Eight all-direction Cycles renders at car-window height. Each group is
// separately filtered in a 2D array, so neither the vertical poles nor
// adjacent camera stations bleed through the rough specular response.
import {texture,mips,assertGPU} from './gpu.js'

export async function streetProbes(gl,library,book,compact,diagnostic=false){
  if(!book||diagnostic){
    return {image:texture(gl,1,1,{layers:1}),origin:[0,0,0,0],curve:[0,0,0],bytes:4}
  }
  const w=book.widths[compact?1:0],h=w/2,layers=book.centres.length
  const stack=texture(gl,w,h,{layers:layers*book.files.length,levels:1+Math.floor(Math.log2(w))})
  const t=stack.target
  gl.bindTexture(t,stack.id)
  gl.texParameteri(t,gl.TEXTURE_WRAP_S,gl.REPEAT)
  gl.bindTexture(t,null)
  for(const [index,name] of book.files.entries()){
    const layer=await library.picture('bakes/'+name+(compact?'-s':'')+'.webp')
    try{
      if(layer.width!==w||layer.height!==h*layers)throw Error('Reflection strip dimensions '+name)
      gl.bindTexture(t,stack.id)
      gl.pixelStorei(gl.UNPACK_IMAGE_HEIGHT,h)
      gl.texSubImage3D(t,0,0,0,index*layers,w,h,layers,gl.RGBA,gl.UNSIGNED_BYTE,layer)
      assertGPU(gl,'Street panorama')
    }finally{
      gl.pixelStorei(gl.UNPACK_IMAGE_HEIGHT,0)
      gl.bindTexture(t,null)
      layer.close()
    }
  }
  mips(gl,stack)
  return {image:stack,origin:[...book.centres[1],book.interval],curve:book.curves,
    bytes:Math.ceil(w*h*layers*book.files.length*4*4/3)}
}
