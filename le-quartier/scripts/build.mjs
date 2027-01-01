// Two distributions, one asset inventory. Run with Node.js >= 22.12.
// No Blender, network, transpiler, module CDN or npm install is involved.
import {resolve,dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {readFile,mkdir,open,writeFile,rename,stat} from 'node:fs/promises'
import {gunzipSync} from 'node:zlib'
import {strict as check} from 'node:assert'
import {collect,embed,siteModules} from './modules.mjs'

const root=resolve(fileURLToPath(new URL('../',import.meta.url)))
const base=resolve(root,process.env.OUTPUT||'dist')
const page=resolve(root,'../docs/le-quartier')
const assets=resolve(root,process.env.PROCESSED||join(page,'assets'))
const source=key=>join(assets,key)
const site=join(base,'site')
const document=join(base,'Le-Quartier.html')
// The standalone site and file do not have sibling Paris/New York pages.
const template=(await readFile(join(page,'index.html'),'utf8')).replace(/<nav id="views"[\s\S]*?<\/nav>/,'')
const style=await readFile(join(page,'app/quiet.css'),'utf8')
const main=await collect('main.js'),worker=await collect('planner.js')
const registry=new Set()
function add(key){
  check(/^[A-Za-z0-9._/-]+$/.test(key)&&!key.startsWith('/')&&!key.includes('..'),key)
  registry.add(key)
}
async function json(key){
  add(key)
  return JSON.parse(await readFile(source(key),'utf8'))
}
const sha=b=>createHash('sha256').update(b).digest('hex')
const district=await json('scene.json')
check.equal(district.units.blenderUnitMetres,1)
check.equal(district.residence.homes.length,16)
check.equal((await json('calendar.json')).zone,'Europe/Paris')
for(const key of ['elements','actors']){
  const book=await json(key+'.json')
  add(book.path)
  const data=gunzipSync(await readFile(source(book.path)))
  check.equal(sha(data),book.sha256,key+' geometry')
  check.equal(data.length,book.size)
  check.equal(book.vertexStride*book.vertexCount+book.indexBytes*book.indexCount,book.size)
  check.equal(book.meshes.length,new Set(book.meshes.map(m=>m.key)).size)
}
add('coverage.wasm')
const coverage=new WebAssembly.Module(await readFile(source('coverage.wasm')))
check.equal(WebAssembly.Module.imports(coverage).length,0)
const lighting=await json('bakes/lights.json')
for(const record of Object.values(lighting.groups))for(const name of record.files)add('bakes/'+name)
for(const name of district.lighting.reflectionProbes.files)for(const suffix of ['','-s'])add('bakes/'+name+suffix+'.webp')
const sun=await json('bakes/sun.json')
for(const suffix of ['','-s']){
  for(const name of ['vectors','surface','bare','glass'])add('bakes/'+name+suffix+'.gz')
  for(let i=0;i<sun.declinations.length;i++)add('bakes/sun-'+String(i).padStart(2,'0')+suffix+'.gz')
}
add('bakes/shelter.gz')
check.equal(gunzipSync(await readFile(source('bakes/shelter.gz'))).byteLength,1536*1536*4)
const tiles=await json('bakes/tiles.json')
const lab=process.env.STUDY==='1'||process.argv.includes('--study')
if(lab)console.log('Study build with',tiles.pages.length,'of 40 close-up pages')
check.deepEqual([tiles.columns,tiles.rows],[8,5],'Incorrect close-up grid')
if(!lab){
  check(tiles.complete,'Render all native tiles with lighting/tiles.py first')
  check.deepEqual(tiles.pages.map(p=>p.index).sort((a,b)=>a-b),Array.from({length:40},(_,i)=>i),
    'Missing or repeated close-up index')
}
const verified=new Map()
for(const tile of tiles.pages){
  if(!lab){
    const stem='detail/tile'+String(tile.index).padStart(2,'0')
    check.equal(tile.file,stem+'.webp')
    check.equal(tile.preview?.file,stem+'-s.webp')
  }
  for(const entry of [tile,tile.preview]){
    if(!entry)continue
    const name='bakes/'+entry.file
    add(name)
    verified.set(name,entry.sha256)
  }
}
for(const name of ['noon','evening','night'])add('arrival/'+name+'.webp')

await mkdir(site,{recursive:true})
await siteModules([main,worker],site)
await writeFile(join(site,'index.html'),template)
await writeFile(join(site,'app/quiet.css'),style)
const header=template.replace('<link rel="stylesheet" href="app/quiet.css">','<style>\n'+style+'\n</style>')
const [a,b]=header.split('<!-- EMBED -->')
check(a&&b&&b.includes('<script type="module" src="app/main.js"></script>'))
const out=await open(document+'.part','w')
const content={}
try{
  const early=[]
  for(const name of ['noon','evening','night']){
    const key='arrival/'+name+'.webp'
    const raw=await readFile(source(key))
    early.push('<script type="application/octet-stream" id="q:'+key+'">'+raw.toString('base64')+'</script>')
  }
  await out.writeFile(a.replace('<!-- PREVIEWS -->',()=>early.join('\n')))
  await out.writeFile('<script type="text/plain" id="q:worker">"use strict";\n'+embed(worker)+'</script>\n')
  for(const key of [...registry].sort()){
    const raw=await readFile(source(key))
    check(raw.length>0,key)
    const digest=sha(raw)
    if(verified.has(key))check.equal(digest,verified.get(key),key)
    if(key.endsWith('.webp'))check.equal(raw.toString('ascii',8,12),'WEBP',key)
    if(key.endsWith('.gz'))check(raw[0]===31&&raw[1]===139,key)
    content[key]={bytes:raw.length,sha256:digest}
    const path=join(site,'assets',key)
    await mkdir(dirname(path),{recursive:true})
    await writeFile(path,raw)
    if(!key.startsWith('arrival/'))await out.writeFile('<script type="application/octet-stream" id="q:'+key+'">'+raw.toString('base64')+'</script>\n')
  }
  await out.writeFile(b.replace('<script type="module" src="app/main.js"></script>',()=>'<script type="module">'+embed(main)+'</script>'))
}finally{await out.close()}
await rename(document+'.part',document)
const mb=count=>(count/1e6).toFixed(2)+' MB'
const standalone=(await stat(document)).size
const size=Object.values(content).reduce((n,v)=>n+v.bytes,0)
const files={schema:district.version,release:!lab,assets:content,bytes:size,standaloneBytes:standalone}
await writeFile(join(base,'files.json'),JSON.stringify(files,null,2))
console.log(registry.size,'assets,',mb(size),site,'\n',mb(standalone),document)

