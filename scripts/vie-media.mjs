import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createServer} from 'node:http';
import {pipeline} from 'node:stream/promises';
import {createReadStream,createWriteStream,existsSync} from 'node:fs';
import {mkdtemp,readFile,rmdir,unlink,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {basename,extname,join,resolve} from 'node:path';
import {library,parseTime} from '../atelier/vie/library.js';

const root=fileURLToPath(new URL('../',import.meta.url));
const env=join(root,'dist/vie-venv',process.platform==='win32'?'Scripts/python.exe':'bin/python');
const python=process.env.ODILON_PYTHON||(existsSync(env)?env:process.platform==='win32'?'python':'python3');
const execute=promisify(execFile);
const work=join(tmpdir(),'odilon-vie');
const fail=message=>{throw new Error(message)};
const clean=async path=>unlink(path).catch(e=>{if(e.code!=='ENOENT')throw e});
async function temporary(){
  await mkdir(work,{recursive:true});
  return mkdtemp(join(work,'take-'));
}
function numeric(n,low,high,key){
  if(!Number.isFinite(n)||n<low||n>high)fail('Invalid '+key+'.');
  return String(n);
}
export function argumentsFor(input,options,output){
  const {at,start=0,duration=60,windows=1,metersPerPixel,roi,line,split='calibration',source}=options;
  parseTime(at);
  if(!Number.isInteger(windows)||!Number.isInteger(duration)||!['calibration','holdout'].includes(split))
    fail('Use whole seconds, a whole number of windows and a valid split.');
  const geometry=a=>{
    if(!Array.isArray(a)||a.length!==4)fail('Mark one sidewalk and a counting line.');
    return a.map(n=>numeric(n,0,1,'coordinates')).join(',');
  };
  if(!source||typeof source!=='string'||source.length>256||/[\u0000-\u001f]/.test(source))fail('Invalid video name.');
  return [join(root,'scripts/footage/analyze.py'),resolve(input),'--at',at,
    '--roi',geometry(roi),'--line',geometry(line),'--split',split,'--source='+basename(source),
    '--start',numeric(start,0,86400,'offset'),'--duration',numeric(duration,1,180,'duration'),
    '--windows',numeric(windows,1,600,'window count'),'--output',output,
    '--cache-dir',join(work,'detections'),
    ...(metersPerPixel==null?[]:['--meters-per-pixel',numeric(metersPerPixel,.000001,10,'scale')]),
    ...(options.synthetic===true?['--synthetic']:[]),
    ...(process.env.ODILON_ONNX?['--onnx',resolve(process.env.ODILON_ONNX)]:[])];
}
export async function analyze(input,options,signal){
  const folder=await temporary(),out=join(folder,'measurements.json');
  try{
    const args=argumentsFor(input,options,out);
    await execute(python,args,{cwd:root,windowsHide:true,signal,maxBuffer:2**21,
      env:{...process.env,PYTHONUTF8:'1'}});
    return library(JSON.parse(await readFile(out,'utf8'))).observations;
  }catch(e){
    if(e.code==='ENOENT'||e.stderr?.includes('ModuleNotFoundError'))
      fail('Install the local video environment first. See scripts/footage/README.md.');
    if(e.stderr)fail(e.stderr.trim().split('\n').at(-1).slice(0,500));
    throw e;
  }finally{await clean(out);await rmdir(folder)}
}

// Single local task, no remote URLs, model paths, server-side source paths or shell.
export function studio(html){
  let busy=false;
  const server=createServer(async(req,res)=>{
    const host='127.0.0.1:'+server.address().port;
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('X-Frame-Options','DENY');
    function json(code,data){
      res.writeHead(code,{'Content-Type':'application/json;charset=utf-8'});
      res.end(JSON.stringify(data));
    }
    if(req.headers.host!==host)return json(403,{error:'Localhost only.'});
    if(req.method==='GET'&&req.url==='/'){
      res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'});
      return createReadStream(html).pipe(res);
    }
    if(req.url==='/favicon.ico'){res.writeHead(204);return res.end()}
    if(req.method!=='POST'||req.url!=='/analyze')return json(404,{error:'No such page.'});
    if(req.headers.origin!=='http://'+host||!req.headers['x-odilon-clip'])
      return json(403,{error:'Select a recording in the local studio.'});
    const size=Number(req.headers['content-length']);
    if(!Number.isInteger(size)||size<=0||size>512*1024*1024)
      return json(413,{error:'Use the batch command for recordings over 512 MiB.'});
    if(busy)return json(409,{error:'Another clip is still being processed.'});
    busy=true;
    const controller=new AbortController();
    res.on('close',()=>{if(!res.writableEnded)controller.abort()});
    let folder,input;
    try{
      const options=JSON.parse(decodeURIComponent(req.headers['x-odilon-clip']));
      const ext=extname(options.source).toLowerCase();
      if(!['.avi','.mov','.mp4','.webm','.mkv','.m4v'].includes(ext))fail('Choose a local video.');
      argumentsFor('check',options,'check');
      folder=await temporary();input=join(folder,'clip'+ext);
      await pipeline(req,createWriteStream(input,{flags:'wx'}));
      const rows=await analyze(input,options,controller.signal);
      json(200,rows);
    }catch(error){if(!res.destroyed)json(400,{error:error.message})}
    finally{
      try{if(input)await clean(input);if(folder)await rmdir(folder)}
      catch(error){console.error('Could not remove temporary video',error.message)}
      busy=false;
    }
  });
  return server;
}
