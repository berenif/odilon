// Enregistrer les images produites par la vraie caméra sur l'horloge de la
// simulation, même quand SwiftShader met plus d'un temps de pose à les dessiner.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {writeFile} from 'node:fs/promises';

export async function film(path,meta,draw,raw=false){
  const {fps,frames,width,height}=meta;
  const input=raw?['-f','rawvideo','-pix_fmt','rgb24','-s',width+'x'+height]:['-f','image2pipe','-vcodec','png'];
  const movie=spawn(process.env.FFMPEG||'ffmpeg',['-hide_banner','-loglevel','error','-y','-threads','2',
    ...input,'-framerate',String(fps),'-i','pipe:0','-an','-c:v','libx264','-threads','3',
    '-preset','veryfast','-crf','13','-pix_fmt','yuv420p','-movflags','+faststart',path+'.mp4'],
    {windowsHide:true,stdio:['pipe','ignore','inherit']});
  const closed=once(movie,'close');
  const begin=performance.now();
  try{
    for(let i=0;i<frames;i++){
      const data=await draw(i,meta.start+Math.round(i*1000/fps));
      if(!movie.stdin.write(data))await once(movie.stdin,'drain');
      if(!raw&&(!(i%(fps*4))||i===frames-1))console.log(meta.key,i,'/',frames,Math.round(performance.now()-begin)/1000);
    }
  }finally{
    movie.stdin.end();
    assert.equal((await closed)[0],0);
  }
  await writeFile(path+'.json',JSON.stringify(meta,null,2)+'\n');
}
