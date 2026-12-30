import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {rename} from 'node:fs/promises';
import assert from 'node:assert/strict';

// Un photogramme vient toujours d'une nouvelle pose du moteur à l'instant
// indiqué, sans interpolation vidéo, son ni modification du point de vue.
export function film(target,count){
  // Une interruption en cours de tirage laisse la dernière prise complète
  // accessible. Le fichier provisoire reste dans le même répertoire.
  const file=fileURLToPath(target),pending=file+'.'+process.pid+'.part.mp4';
  let written=0;
  const encoder=spawn('ffmpeg',['-hide_banner','-loglevel','warning','-y','-f','image2pipe',
    '-framerate','25','-c:v','png','-i','-','-an','-c:v','libx264','-threads','2','-crf','15',
    '-pix_fmt','yuv420p','-preset','medium','-movflags','+faststart',pending],
    {stdio:['pipe','ignore','inherit']});
  const complete=once(encoder,'exit');
  return {
    async frame(image){
      const bytes=Buffer.isBuffer(image)?image:Buffer.from(image,'base64');
      if(!encoder.stdin.write(bytes))await once(encoder.stdin,'drain');
      written++;
    },
    async end(){
      encoder.stdin.end();
      assert.equal((await complete)[0],0);
      if(written===count)await rename(pending,file);
    }
  };
}
