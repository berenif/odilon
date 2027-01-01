import {createServer} from 'node:http'
import {stat,realpath} from 'node:fs/promises'
import {createReadStream} from 'node:fs'
import {resolve,extname,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
const root=await realpath(process.argv[2]||'dist/site')
const port=Number(process.env.PORT||3000)
const bind=process.env.HOST||'127.0.0.1'
const mime={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8',
  '.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.woff2':'font/woff2','.mp3':'audio/mpeg',
  '.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.wasm':'application/wasm','.json':'application/json','.gz':'application/gzip'}
const restricted=root===await realpath('.')
const allowed=[root]
if(process.env.LAB==='1'&&bind==='127.0.0.1'){
  allowed.push(await realpath('.'))
  for(const dir of ['le-quartier','shared'])
    allowed.push(await realpath(fileURLToPath(new URL('../../docs/'+dir,import.meta.url))))
}
const server=createServer(async(req,res)=>{
  try{
    if(!['GET','HEAD'].includes(req.method))throw Error()
    let path=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname)
    if(path==='/favicon.ico'){res.writeHead(204);res.end();return}
    if(path.endsWith('/'))path+='index.html'
    if(path.includes('/.')||restricted&&!/^\/(app\/|assets\/|index\.html$)/.test(path))throw Error()
    const target=await realpath(resolve(root,'.'+path))
    if(!allowed.some(dir=>target.startsWith(dir+sep)))throw Error()
    const s=await stat(target)
    if(!s.isFile())throw Error()
    res.writeHead(200,{'Content-Type':mime[extname(target)]||'application/octet-stream',
      'Content-Length':s.size, 'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff',
      'Cross-Origin-Resource-Policy':'same-origin'})
    if(req.method==='HEAD')res.end()
    else createReadStream(target).pipe(res)
  }catch{res.writeHead(404);res.end('Absent')}
})
server.on('error',err=>{console.error(err.message);process.exitCode=1})
const start=process.argv.includes('--quartier')?'/le-quartier/':'/'
server.listen(port,bind,()=>console.log('http://localhost:'+server.address().port+start,root))
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>process.exit()))
