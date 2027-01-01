// Optional review bookmarks. Each entry supplies a UTC instant, camera crop
// within the permitted film, and real elapsed seconds. The production trip
// planner generates everything that happens after a seek, including extras.
// No actors or poses are added here.
export const takes={
  reference:[17,'10:42:00',60,null],
  crossing:[17,'10:41:57',22,[.639,.705,1.96]],
  queue:[17,'10:41:59',14,[.454,.568,2.93]],
  turns:[16,'06:31:45',21,[.368,.802,1.73],'rain'],
  rain:[16,'06:34:14',24,[.492,.735,1.482],'rain'],
  shower:[16,'08:25:30',18,null,'rain'],
  parking:[15,'08:39:14',23,[.085,.414,2.34]],
  merge:[15,'08:41:17',34,[.173,.612,1.51]],
  loading:[17,'07:03:45',34,[.168,.505,2.47]],
  parcel:[17,'07:04:36',25,[.664,.417,2.84]],
  dawn:[17,'03:18:21',25,[.405,.558,2.48]],
  family:[21,'10:08:48',23,[.484,.693,1.85]],
  pram:[21,'15:29:26',17,[.553,.726,2.28]],
  spaniel:[21,'15:32:24',16,[.615,.73,2.41]],
  scooter:[21,'15:33:42',10,[.626,.715,1.68]],
  opening:[17,'04:17:55',19,[.423,.379,3]],
  shutters:[20,'07:11:50',18,[.453,.269,3]],
  watering:[17,'16:37:37',34,[.602,.054,3]],
  table:[20,'17:38:44',28,[.626,.039,3]],
  dinner:[21,'18:17:53',41,[.624,.038,3]],
  reading:[17,'04:44:41',24,[.449,.412,3]],
  closing:[17,'20:07:34',17,[.434,.41,3]],
  relief:[17,'11:08:37',30,[.452,.557,3]],
  exchange:[17,'12:09:25',29,[.673,.389,3]],
  cafe:[17,'10:34:55',21,[.153,.81,3]],
  coffee:[20,'05:35:45',35,[.154,.813,2.81]],
  clear:[17,'19:47:21',23,[.142,.838,2.86]],
  flowers:[17,'07:22:23',31,[.681,.402,2.856]],
  mist:[17,'08:23:59',26,[.68,.394,3]],
  fruit:[17,'05:52:24',34,[.785,.335,2.75]],
  market:[17,'18:01:56',37,[.79,.325,2.75]],
  florist:[17,'17:31:51',34,[.682,.405,2.685]],
  baking:[17,'02:50:12',32,[.429,.543,2.87]],
  bakery:[17,'18:18:49',35,[.45,.565,2.62]],
  evening:[20,'20:34:19',52,null],
  quiet:[21,'01:24:07',32,null,'fog']
}
export function bookmark(key){
  if(!Object.hasOwn(takes,key))return null
  const [day,at,duration,focus,mode='clear']=takes[key]
  const utc='2026-06-'+day+'T'+at+'Z'
  return {key,utc,ms:Date.parse(utc),duration,focus,mode}
}

