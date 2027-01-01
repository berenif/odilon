// Both distributions consume the same bytes. file:// uses embedded data blocks.
// There is no network fallback for missing embedded resources.
const find=name=>document.getElementById('q:'+name)
export class Library {
  constructor(prefix='assets/', embedded=!!document.getElementById('q:scene.json')){
    this.prefix=prefix;this.embedded=embedded;this.local=location.protocol==='file:'||embedded
    this.bytes=0;this.loads=0
  }
  async bytesOf(name){
    let out
    if(this.local){
      const slot=find(name)
      if(!slot)throw new Error('Missing local asset '+name)
      const b=slot.textContent
      if(Uint8Array.fromBase64)out=Uint8Array.fromBase64(b)
      else{
        const str=atob(b)
        const arr=new Uint8Array(str.length)
        for(let i=0;i<str.length;i++)arr[i]=str.charCodeAt(i)
        out=arr
      }
    }else{
      const response=await fetch(this.prefix+name)
      if(!response.ok)throw new Error('Asset '+name+' HTTP '+response.status)
      out=new Uint8Array(await response.arrayBuffer())
    }
    this.bytes+=out.byteLength;this.loads++
    return out
  }
  async json(key){
    return JSON.parse(new TextDecoder().decode(await this.bytesOf(key)))
  }
  async binary(key,expected=0){
    let b=await this.bytesOf(key)
    // Static hosts sometimes identify .gz by Content-Encoding. The browser has
    // already decompressed those responses when the gzip header is absent.
    if(b[0]===31&&b[1]===139){
      const stream=new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))
      b=new Uint8Array(await new Response(stream).arrayBuffer())
    }
    if(expected&&b.byteLength!==expected)throw new Error('Incorrect length for '+key)
    return b
  }
  async picture(key){
    const type=key.endsWith('.webp')?'image/webp':key.endsWith('.png')?'image/png':'image/jpeg'
    const file=new Blob([await this.bytesOf(key)],{type})
    return createImageBitmap(file,{colorSpaceConversion:'none',premultiplyAlpha:'none'})
  }
  async geometry(key){
    const info=await this.json(key+'.json')
    const data=await this.binary(info.path,info.size)
    const n=info.vertexCount*info.vertexStride
    return {info,vertices:data.subarray(0,n),indices:new Uint32Array(data.buffer,data.byteOffset+n,info.indexCount)}
  }
}
export async function inBatches(items,n,fn){
  const list=Array.from(items)
  const results=new Array(list.length)
  let i=0
  async function run(){
    while(i<list.length){
      const j=i++
      results[j]=await fn(list[j],j)
    }
  }
  await Promise.all(Array.from({length:Math.min(n,list.length)},run))
  return results
}
