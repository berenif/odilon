import {asset} from '../scripts/assets.mjs'
import {test} from 'node:test'
import strict from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {cameraRows} from '../../docs/le-quartier/app/coverage.js'
import {cameraUniforms} from '../../docs/le-quartier/app/light-field.js'
import {View} from '../../docs/le-quartier/app/view.js'
import {point,affine} from '../../docs/le-quartier/app/pose.js'
import scene from '../../docs/le-quartier/assets/scene.json' with {type:'json'}
const module=new WebAssembly.Module(readFileSync(asset('coverage.wasm')))
const machine=new WebAssembly.Instance(module).exports
const near=(x,y)=>strict.ok(Math.abs(x-y)<1e-5, [x,y].join(' / '))
test('Sparse software passes use the locked Blender film at every crop',()=>{
  const sizes=[[390,844],[1280,720],[2031,810]]
  for(const [w,h] of sizes){
    const view=new View(scene.camera,w,h)
    for(const z of [1,2,3]){
      view.centre(.704,.625,z)
      const rows=cameraRows(view.camera,cameraUniforms(scene),view.uv,[w,h],[1,1,1],0,0)
      for(const p of [[0,0,0],[.65,-.65,12.5],[-5.7,-9.6,-.125]]){
        const expected=view.screen(p)
        point(rows,p).forEach((x,i)=>near(x,expected[i]))
      }
    }
  }
})
test('Coverage projects skinned triangles, resolves antialias coverage and keeps the front depth',()=>{
  const a=machine
  strict.equal(WebAssembly.Module.imports(module).length,0)
  const v=a.heap(),idx=v+60,scratch=idx+12,output=scratch+3*a.projectedSize()
  a.memory.grow(2)
  const memory=a.memory.buffer
  const p=new Float32Array(memory,a.poses(),3*768)
  const c=new Float32Array(memory,a.camera(),17)
  const mesh=new DataView(memory,v)
  new Uint32Array(memory,idx,3).set([0,1,2])
  c.set([10,0,0,.1, 0,10,0,.1, 0,0,1,100, 0,0,1,0,0])
  for(let i=0;i<3;i++){
    const n=i*20
    mesh.setInt16(n,i===1?4096:0,true)
    mesh.setInt16(n+2,i===2?4096:0,true)
    mesh.setInt8(n+8,127)
    mesh.setUint8(n+9,17)
    mesh.setUint8(n+10,250)
    mesh.setUint8(n+13,8)
    mesh.setUint8(n+15,1);mesh.setUint8(n+16,85)
    mesh.setUint8(n+17,221);mesh.setUint8(n+18,200)
    p.set(affine([0,0,-6*i]),i*768)
    p.set(affine([0,0,3-6*i]),i*768+12)
    p.set([0,1,0,1],i*768+179*4)
  }
  for(const taps of [1,4]){
    a.begin(scratch,output,1,16,16,0,taps)
    for(const row of [0,2,1])strict.ok(a.instance(v,idx,0,3,0,3,row))
    strict.equal(a.finish(),1)
    const result=new Uint32Array(memory,output,1024)
    const depth=new Float32Array(memory,output,1024)
    const j=4*(16+1)
    near(depth[j],89)
    strict.equal(result[j+3]>>>23,2)
    strict.equal(result[j+3]&255,221)
    strict.equal(result[j+2],(17<<24)+65280)
    strict.equal(result[j+1]>>>24,255)
    strict.equal(result[1020],0)
    if(taps===4)strict.ok(Array.from(result).some((n,i)=>i%4===1&&n>>>24>0&&n>>>24<255))
    a.begin(scratch,output,1,16,16,0,taps)
    strict.equal(a.finish(),0)
    // Each glass type must re-project from the skinned mesh using a fresh
    // transform. A stale vertex buffer would retain the previous z=89.
    for(const material of [5,24]){
      for(let i=0;i<3;i++)mesh.setUint8(i*20+9,material)
      a.begin(scratch,output,1,16,16,1,taps)
      for(const row of [0,1])strict.ok(a.instance(v,idx,0,3,0,3,row))
      strict.equal(a.finish(),1)
      near(depth[j],95)
      strict.equal(result[j+2]>>>24,material)
      strict.equal(result[j+3]>>>23,1)
    }
    for(let i=0;i<3;i++)mesh.setUint8(i*20+9,17)
  }
})
test('Every transparent triangle belongs exclusively to a pane or a vehicle window',t=>{
  for(const name of ['actors','elements']){
    let book,buffer
    try{
      book=JSON.parse(readFileSync(asset(name+'.json')))
      buffer=gunzipSync(readFileSync(asset(name+'.gz')))
    }catch(error){
      if(error.code==='ENOENT')return t.skip('Needs packed '+name)
      throw error
    }
    const offset=book.vertexCount*book.vertexStride
    let panes=0
    for(const mesh of book.meshes){
      for(let i=0;i<mesh.count;i++){
        const v=buffer.readUInt32LE(offset+4*(i+mesh.start))
        if(v<mesh.first||v>=mesh.first+mesh.vertices)strict.fail(mesh.key+' out-of-range vertex '+v)
        const material=buffer[v*book.vertexStride+9]
        const pane=material===5||material===24
        if(pane!==(i>=mesh.opaque))strict.fail(mesh.key+' vertex '+v+' in wrong pass')
        if(pane)panes++
      }
    }
    strict.ok(panes>0)
  }
})
