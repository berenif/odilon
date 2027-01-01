// Local metres along and to the left of the direction of travel. These
// offsets drive both the skins and the independent collision audit.
export const formation={
  stroller:[[-.671,0,.241,'adult'],[.091,0,.292,'stroller']],
  dog:[[-.122,.273,.242,'adult'],[.218,-.285,.123,'dog']],
  child:[[0,.32,.241,'adult'],[.024,-.319,.177,'child']]
}
export function localOffset(q,d,l,h=0){
  const c=Math.cos(q.yaw),s=Math.sin(q.yaw)
  return [q.x+c*d-s*l,q.y+s*d+c*l,q.z+h]
}

