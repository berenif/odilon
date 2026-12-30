import {motionStudy} from './motion-study.mjs';
await motionStudy({
  folder:'portrait',height:400,title:'Portrait in motion',caption:'crow portrait',
  focus:'49% 27%',zoom:2.07,stills:['side','call'],
  names:['gaze','call','rest','front'],
  labels:['Blink &amp; glance','Call','Resting','Head turn in the rain'],
  notes:[
    'Pause near 0.42 s and step forward. The translucent third eyelid crosses from the beak side while the iris stays round.',
    'Follow the mouth corner as the lower bill opens. The bristles follow the curved surface at the base of the upper bill.',
    'Watch the lower eyelid rise over the eye as Odilon settles. The reflection disappears behind the lid.',
    'The wet cheek feathers fan out behind the eye. Watch the highlight move over the upper bill as Odilon turns.'
  ],
  sources:[
    ['https://www.youtube.com/watch?v=s3Z-0ocla5c&amp;t=256s','Portrait and blink · Thomas Humbert'],
    ['https://www.youtube.com/watch?v=0nyEYfTGYfE&amp;t=57s','Beak in use · hmr-video'],
    ['https://www.youtube.com/watch?v=yKNiyVJKwfg&amp;t=35s','Profile · Canal Natura'],
    ['https://commons.wikimedia.org/wiki/File:Carrion_crow_(Corvus_corone)_head.jpg','Still photograph · Alexis Lours']
  ]
});
