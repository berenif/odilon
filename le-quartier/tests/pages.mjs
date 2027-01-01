// Verify an Odilon Pages checkout. Pass the Odilon root if this project is
// used independently, and optionally pass the build's files.json.
import {resolve,dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {existsSync,readFileSync as file} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const home=resolve(dirname(fileURLToPath(import.meta.url)),'../..')
const root=resolve(process.argv[2]||home)
const read=path=>file(join(root,path),'utf8')
const url='https://berenif.github.io/odilon/'
const target=url+'le-quartier/'
const site='docs/le-quartier/'
assert.ok(read('README.md').includes(']('+target+')'))
for(const path of ['index.html','new-york/index.html']){
  const html=read('docs/'+path)
  const base=new URL(html.match(/<base href="([^"]+)"/)?.[1]||'',url+path)
  const links=[...html.matchAll(/<a id="(ville|quartier)" href="([^"]+)">([^<]+)<\/a>/g)]
  assert.equal(links.length,2)
  assert.equal(new URL(links.find(x=>x[1]==='quartier')[2],base).href,target)
  assert.equal(new URL(links.find(x=>x[1]==='ville')[2],base).href,url+(path==='index.html'?'new-york/':''))
  const offline=html.replace(/<a id="(?:ville|quartier)".*?<\/a>/g,'')
  assert(!offline.includes('href="le-quartier/"'))
  console.log(path,'→',target)
}
assert(read('scripts/offline.mjs').includes('(?:ville|quartier)'))
const page=read(site+'index.html')
assert.ok(page.includes('href="../"')&&page.includes('href="../new-york/"'))
assert(page.includes('<script type="module" src="app/main.js">'))
for(const ref of page.matchAll(/(?:src|href)="([^"]+)"/g)){
  if(/^(#|https:|data:)/.test(ref[1]))continue
  assert.ok(existsSync(join(root,site,ref[1])),ref[1])
}
const seen=new Set()
function verifyModule(path){
  if(seen.has(path))return
  seen.add(path)
  const source=file(path,'utf8')
  for(const match of source.matchAll(/(?:from\s*|import\s*\()['"](\.{1,2}\/[^'"]+\.js)['"]/g))
    verifyModule(resolve(dirname(path),match[1]))
}
for(const name of ['main.js','planner.js'])verifyModule(join(root,site,'app',name))
const tiles=JSON.parse(read(site+'assets/bakes/tiles.json'))
console.log(seen.size,'modules,',tiles.pages.length,'of 40 close-up pages')
if(process.argv[3]){
  const index=JSON.parse(file(process.argv[3]))
  for(const [key,record] of Object.entries(index.assets)){
    const bytes=file(join(root,site,'assets',key))
    assert.equal(bytes.length,record.bytes,key)
    assert.equal(createHash('sha256').update(bytes).digest('hex'),record.sha256,key)
  }
  console.log('Verified',Object.keys(index.assets).length,'published assets')
}

