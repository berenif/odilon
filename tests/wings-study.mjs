import {motionStudy} from './motion-study.mjs';
await motionStudy({
  folder:'wings',height:520,title:'Wings and tail',caption:'crow in flight',
  focus:'50% 50%',zoom:1.55,stills:['flight16','land56'],
  names:['launch','flight','land','fold'],
  labels:['Takeoff','Flight','Landing','Wing fold'],
  notes:[
    'Pause near 0.30 s. The wrists rise first. The long feathers separate above the back while the tail still points straight behind Odilon.',
    'From 0.35 to 0.50 s the wrists come up, the outer feathers draw together and the tips curl back up. Watch the narrow tail as he glides.',
    'At 0.93 s the tail spreads low and the wrists are high. Watch the front of the wings as Odilon touches down at 1.04 s.',
    'The same landing from the side. Step through 1.25 to 1.48 s to see the tips dip below the tail, sweep above it and settle on the back.'
  ],
  sources:[
    ['https://www.youtube.com/watch?v=oM_ihE-jg4c&amp;t=20s','Roof takeoff · sigma1920HD'],
    ['https://www.youtube.com/watch?v=dg0m7hp44oU&amp;t=86s','Flight · Thomas Humbert'],
    ['https://birdsinslowmotion.com/footage/clips/bm-c-0018','Frontal wingbeat'],
    ['https://birdsinslowmotion.com/footage/clips/bm-c-0024','Landing and folding'],
    ['https://www.featherbase.info/en/specimen/275','Carrion crow feather measurements']
  ]
});
