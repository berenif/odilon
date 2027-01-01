// Playwright only. Replay a pose through the production triangle shader,
// changing which of the already packed draw calls reach the depth buffer.
// Per-instance IDs use uProbe, the same switch used by the lighting study.
async function measureVisibility({ms,mode,focus,owner,kind,full}){
  const capture=await quartier.capture({ms,mode,focus,reduced:false,full})
  const m=quartier.session.render.meshes,gl=m.gl
  const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
  const original=m.batches,items=[],other=[],vehicles=[],doors=[]
  for(const record of original){
    for(const [i,p] of record.queue.entries()){
      const batch={...record,queue:[p],offset:record.offset+i}
      if(p.owner===owner&&p.role!=='prop'){
        batch.dynamic='probe'
        items.push(batch)
      }else{
        other.push(batch)
        if(record.dynamic==='vehicle')vehicles.push(batch)
        if(record.dynamic==='door')doors.push(batch)
      }
    }
  }
  if(!items.length)throw Error('Missing target '+owner+' at '+new Date(ms).toISOString())
  const bias=m.field.compact?.047:.025
  const normal=m.inspect
  m.inspect=true
  function probe(drawList,mode){
    m.batches=items.concat(drawList)
    gl.depthMask(true)
    gl.clearColor(0,0,0,1)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS)
    gl.disable(gl.BLEND)
    const p=m.programs(m.mesh).set('uBias',mode==='isolated'?200:bias)
    // bareTex only stores replacements for rays which struck leaves.
    if(mode==='bare')p.set('uBreeze',0).set('uLeaves',[0,0,0])
    m.render(p.set('uPass',0),0)
    if(drawList.length){
      gl.enable(gl.BLEND);gl.blendFunc(gl.ZERO,gl.SRC_COLOR)
      gl.depthMask(false)
      m.render(p.set('uPass',1),1)
      gl.depthMask(true)
    }
    const a=new Uint8Array(w*h*4)
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,a)
    gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND)
    if(gl.getError()!==gl.NO_ERROR)throw Error('ID attachment readback')
    return a
  }
  let masks
  try{
    const all=probe([],'isolated')
    const fixed=probe([],'stone')
    const prev=kind==='tree'?probe([],'bare'):fixed
    const layer=kind==='vehicle'?probe(vehicles,'stone'):kind==='door'?probe(doors,'stone'):fixed
    const seen=probe(other,'stone')
    const xy=[w,h,0,0]
    const counts={alone:0,bare:0,fixed:0,layer:0,visible:0,glass:0}
    const canvas=document.createElement('canvas')
    canvas.width=w;canvas.height=h
    const ctx=canvas.getContext('2d')
    const out=ctx.createImageData(w,h)
    // An ID is magenta before static glazing, cyan through it, and
    // blue behind a dynamic pane. The blue channel is the visibility bit.
    for(let i=0;i<w*h;i++){
      const n=i*4
      if(all[n+2]<128)continue
      const x=i%w,y=h-1-Math.floor(i/w),k=4*(y*w+x)
      xy[0]=Math.min(xy[0],x);xy[1]=Math.min(xy[1],y)
      xy[2]=Math.max(xy[2],x);xy[3]=Math.max(xy[3],y)
      counts.alone++
      const bare=prev[n+2]>127,solid=fixed[n+2]>127,current=layer[n+2]>127
      const visible=seen[n+2]>127,pane=visible&&seen[n]<128
      counts.bare+=bare;counts.fixed+=solid;counts.layer+=current
      counts.visible+=visible;counts.glass+=pane
      const c=pane?[36,151,194]:visible?[252,233,165]:
        solid&&!current?[187,83,42]:bare&&!solid?[101,151,81]:[135,115,130]
      out.data.set([...c,255],k)
    }
    if(!counts.alone)throw Error('Off-screen sample')
    ctx.putImageData(out,0,0)
    masks={counts,xy,png:canvas.toDataURL('image/png').split(',')[1],keys:items.map(x=>x.key)}
  } finally{
    m.batches=original
    m.inspect=normal
  }
  return {capture,masks}
}

