// This narrow phase does not import the admission solver. It rebuilds
// physical proxies directly on the evaluated poses at each clock tick.
import {formation} from '../../docs/le-quartier/app/formation.js'
import {displayAt} from '../../docs/le-quartier/app/trades.js'
const abs=Math.abs,min=Math.min,max=Math.max,cos=Math.cos,sin=Math.sin
function intersects(a,b,dx,dy){
  if(!a.box&&!b.box)return dx*dx+dy*dy<(a.r+b.r)**2
  if(!a.box)return intersects(b,a,-dx,-dy)
  const x=abs(dx*a.c+dy*a.s),y=abs(dy*a.c-dx*a.s)
  if(!b.box)return max(0,x-a.l)**2+max(0,y-a.w)**2<b.r*b.r
  const p=abs(a.c*b.c+a.s*b.s),q=abs(a.c*b.s-a.s*b.c)
  return x<a.l+b.l*p+b.w*q&&y<a.w+b.w*p+b.l*q&&
    abs(dx*b.c+dy*b.s)<b.l+a.l*p+a.w*q&&abs(dy*b.c-dx*b.s)<b.w+a.w*p+a.l*q
}
function embarked(a,b){
  const t=a.row.trip,u=b.row.trip
  if(t.appointment!==u.id||!['park','unload'].includes(a.row.phase.action))return false
  return b.row.edge.r.kind==='access'&&(b.row.local<2.1||u.duration-b.row.local<2.1)
}
export class Audit {
  constructor(mark){
    this.mark=mark;this.bodies=[];this.pool=[]
    this.count=0;this.pairs=0;this.boarding=0;this.minimumGap=Infinity;this.closingMargin=Infinity
    this.riders=0;this.animals=0;this.children=0;this.strollers=0;this.shopCarts=0
  }
  add(row,name,x,y,r,l=0,w=0,c=1,s=0){
    const i=this.bodies.length
    const a=this.pool[i]||{}
    this.pool[i]=a
    a.row=row;a.name=name;a.x=x;a.y=y;a.r=r;a.l=l;a.w=w;a.c=c;a.s=s
    a.box=l>0
    const rx=l?abs(c)*l+abs(s)*w:r
    a.bottom=y-(l?abs(s)*l+abs(c)*w:r)
    a.top=2*y-a.bottom
    a.left=x-rx;a.right=x+rx
    const q=this.bodies
    let j=i
    while(j>0&&q[j-1].left>a.left){q[j]=q[j-1];j--}
    q[j]=a
  }
  step(rows,t){
    this.bodies.length=0
    for(let i=0;i<rows.length;i++){
      const p=rows[i],u=p.trip
      if(u.type==='foot'){
        const f=formation[u.extra]
        if(f){
          const c=cos(p.yaw),s=sin(p.yaw)
          for(const [a,b,r,name] of f){
            const x=p.x+c*a-s*b,y=p.y+c*b+s*a
            if(name==='stroller'){
              this.strollers++
              this.add(p,name,x+.273*c,y+.273*s,r,.452,.297,c,s)
            }else if(name==='dog'){
              this.animals++
              this.add(p,name,x+.049*c,y+.049*s,r,.367,.135,c,s)
            }else{
              if(name==='child')this.children++
              this.add(p,name,x,y,r)
            }
          }
        }else this.add(p,'body',p.x,p.y,u.radius)
        if((p.phase.action==='push'||p.phase.action==='pull')&&p.phase.data?.prop==='display'){
          const q=displayAt(u,t,p.phase.data.slot)
          if(q?.p){
            const market=u.shop==='market'
            this.shopCarts++
            this.add(p,'stand',q.p[0],q.p[1],0,market?.932:.5,market?.45:.3,cos(q.yaw),sin(q.yaw))
          }
        }
        continue
      }
      const f=u.fleet,c=cos(p.yaw),s=sin(p.yaw),shift=(f.front-f.back)/2
      if(u.type==='cycle'||u.type==='scooter')this.riders++
      this.add(p,u.asset,p.x+c*shift,p.y+s*shift,0,(f.front+f.back)/2,f.width/2,c,s)
    }
    const a=this.bodies
    this.count+=a.length
    for(let i=0;i<a.length;i++){
      const p=a[i]
      for(let j=i+1;j<a.length;j++){
        const q=a[j]
        if(p.right<=q.left)break
        if(q.bottom>=p.top||p.bottom>=q.top||p.row===q.row||abs(q.row.z-p.row.z)>1.95)continue
        this.pairs++
        if(intersects(p,q,q.x-p.x,q.y-p.y)){
          if(embarked(p,q)||embarked(q,p)){this.boarding++;continue}
          this.mark('collision',t,p.row.trip,q.row.trip,{shapeA:p.name,shapeB:q.name,
            a:[p.x,p.y,p.row.phase.action],b:[q.x,q.y,q.row.phase.action]})
        }
      }
      if(p.row.trip.type==='foot')continue
      // Independent, more conservative in time than using only entry and
      // exit positions. Check distances behind a real same-lane leader.
      const speed=p.row.speed
      if(p.row.reverse||p.row.trip.bay&&['pullOver','park','unload','shift','pullOut'].includes(p.row.phase.action))continue
      for(let j=0;j<a.length;j++){
        const b=a[j]
        if(b===p||b.row.trip.type==='foot'||p.c*b.c+p.s*b.s<.998)continue
        const dx=b.x-p.x,dy=b.y-p.y
        if(abs(p.c*dy-p.s*dx)>1.65)continue
        const ahead=p.c*dx+p.s*dy
        if(ahead<=0)continue
        const gap=ahead-p.l-b.l
        this.minimumGap=min(this.minimumGap,gap)
        const safe=1.39+1.01*speed+.128*max(0,speed-b.row.speed)**2
        this.closingMargin=min(this.closingMargin,gap-safe)
        if(gap<safe)this.mark('following',t,p.row.trip,b.row.trip,{gap,safe,speed,lead:b.row.speed})
      }
    }
  }
  summary(){
    const {bodies,pool,mark,...s}=this
    return s
  }
}

