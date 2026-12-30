import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

// Un photogramme vient toujours d'une nouvelle pose du moteur à l'instant
// indiqué, sans interpolation vidéo, son ni modification du point de vue.
export function film(target){
  const encoder=spawn('ffmpeg',['-hide_banner','-loglevel','warning','-y','-f','image2pipe',
    '-framerate','25','-c:v','png','-i','-','-an','-c:v','libx264','-threads','2','-crf','15',
    '-pix_fmt','yuv420p','-preset','medium','-movflags','+faststart',fileURLToPath(target)],
    {stdio:['pipe','ignore','inherit']});
  const complete=once(encoder,'exit');
  return {
    async frame(image){
      const bytes=Buffer.isBuffer(image)?image:Buffer.from(image,'base64');
      if(!encoder.stdin.write(bytes))await once(encoder.stdin,'drain');
    },
    async end(){
      encoder.stdin.end();
      assert.equal((await complete)[0],0);
    }
  };
}
