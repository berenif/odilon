// Standalone distribution of this project's named, relative ES imports.
// No network resolver. Each source module has its own scope and one
// instance. Reject cycles and fail the build on a missing named export.
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {dirname,relative,resolve,sep,posix} from 'node:path'
import {fileURLToPath} from 'node:url'

const docs=fileURLToPath(new URL('../../docs/',import.meta.url))
const root=resolve(docs,'le-quartier/app')
const shared=resolve(docs,'shared')
const pattern=/^import\s*\{([^}]+)\}\s*from\s*['"](\.{1,2}\/[\w./-]+\.js)['"];?\s*$/gm
// The standalone site has app/ and shared/ side by side. Keep all output
// paths within the distribution even when a source imports ../../shared/.
function sitePath(path){
  if(path.endsWith('.js')){
    for(const dir of [root,shared])if(path.startsWith(dir+sep))
      return relative(dirname(dir),path).split(sep).join('/')
  }
  throw Error('Source outside app/ or shared/ '+path)
}
export async function collect(entry){
  const files=new Map(),seen=new Set()
  async function load(path){
    if(seen.has(path))throw Error('Cyclic import of '+path)
    if(files.has(path))return files.get(path)
    const rel=sitePath(path)
    seen.add(path)
    const source=await readFile(path,'utf8')
    const body=[],site=[]
    let cursor=0
    for(const found of source.matchAll(new RegExp(pattern))){
      const next=await load(resolve(dirname(path),found[2]))
      const ref=posix.relative(posix.dirname(rel),next.rel)
      site.push(source.slice(cursor,found.index),found[0].replace(found[2],ref.startsWith('.')?ref:'./'+ref))
      const names=found[1].split(',').map(p=>p.trim()).filter(Boolean)
      for(const field of names){
        if(!/^\w+$/.test(field))throw Error('Only named imports are supported in '+path)
        const declared=new RegExp('^export (?:async )?(?:(?:function|class) '+field+'\\b|(?:const|let) [^\\n]*?\\b'+field+'\\s*=)','m')
        if(!declared.test(next.source))throw Error('Missing '+field+' in '+next.rel)
        next.required.add(field)
      }
      body.push(source.slice(cursor,found.index),'const {'+names.join(',')+'}='+next.tag+';\n')
      cursor=found.index+found[0].length
    }
    body.push(source.slice(cursor))
    site.push(source.slice(cursor))
    const record={path,rel,tag:'Q'+files.size,source,site:site.join(''),
      body:body.join('').replace(/^export /gm,''),required:new Set()}
    if(/^(?:import|export)\s/m.test(record.body))throw Error('Unknown import syntax in '+path)
    files.set(path,record)
    seen.delete(path)
    return record
  }
  await load(resolve(root,entry))
  return [...files.values()]
}
export function embed(files){
  // The host uses a module entry point. The worker closure can also execute
  // as a classic Blob from an opaque local file origin.
  return files.map(({tag,body,rel,required})=>'\n// '+rel+'\nconst '+tag+'=(()=>{\n'+body+
    '\nreturn {'+[...required].join(',')+'}\n})();\n').join('').replace(/<\/script/gi,'<\\/script')
}
export async function siteModules(groups,out){
  const done=new Set()
  for(const g of groups)for(const m of g){
    if(done.has(m.rel))continue
    done.add(m.rel)
    const path=resolve(out,m.rel)
    await mkdir(dirname(path),{recursive:true})
    await writeFile(path,m.site)
  }
}

