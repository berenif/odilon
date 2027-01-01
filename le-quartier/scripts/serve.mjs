import {createServer} from 'node:http'
import {stat,realpath} from 'node:fs/promises'
import {createReadStream} from 'node:fs'
import {resolve,extname,sep} from 'node:path'
const root=await realpath(process.argv[2]||'dist/site')
const port=Number(process.env.PORT||3000)
const bind=process.env.HOST||'0.0.0.0'
const mime={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8',
  '.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.wasm':'application/wasm','.json':'application/json','.gz':'application/gzip'}
const restricted=root===await realpath('.')
const server=createServer(async(req,res)=>{
  try{
    if(!['GET','HEAD'].includes(req.method))throw Error()
    let path=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname)
    if(path==='/favicon.ico'){res.writeHead(204);res.end();return}
    if(path.endsWith('/'))path+='index.html'
    if(path.includes('/.')||restricted&&!/^\/(app\/|assets\/|index\.html$)/.test(path))throw Error()
    const target=await realpath(resolve(root,'.'+path))
    if(!target.startsWith(root+sep)&&!(process.env.LAB==='1'&&bind==='127.0.0.1'&&target.startsWith(process.cwd()+sep)))throw Error()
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
server.listen(port,bind,()=>console.log('Le Quartier',bind,port,root))
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>process.exit()))
