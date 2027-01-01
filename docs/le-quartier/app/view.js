import {dot,minus,clamp} from './math.js'
const RESET=16/9
export class View {
  constructor(camera,width=1280,height=720) {
    this.camera=camera
    this.width=width;this.height=height
    this.limits=camera.panBounds
    this.revision=0
    this.reset()
  }
  reset(){
    this.zoom=1
    this.ratio()
    const point=this.camera.bakery
    this.cx=point[0]+(.5-point[0])*this.w
    this.cy=point[1]+(.5-point[1])*this.h
    this.isReset=true
    this.constrain()
  }
  resize(width,height) {
    this.width=Math.max(1,width);this.height=Math.max(1,height)
    if(this.isReset)this.reset()
    else {this.ratio();this.constrain()}
  }
  ratio(){
    const a=this.width/this.height/RESET
    this.w=Math.min(1,a)/this.zoom;this.h=Math.min(1,1/a)/this.zoom
  }
  constrain(){
    const [x0,y0,x1,y1]=this.limits
    this.cx=clamp(this.cx,x0+this.w*.5,x1-this.w*.5)
    this.cy=clamp(this.cy,y0+this.h*.5,y1-this.h*.5)
    this.left=this.cx-this.w*.5;this.top=this.cy-this.h*.5
    this.uv=[(this.left-x0)/(x1-x0),(this.top-y0)/(y1-y0),this.w/(x1-x0),this.h/(y1-y0)]
    this.revision++
  }
  pan(dx,dy){
    this.cx+=this.w*dx/this.width;this.cy+=this.h*dy/this.height
    this.isReset=false
    this.constrain()
  }
  scale(z,px=this.width*.5,py=this.height*.5) {
    const x=px/this.width-.5, y=py/this.height-.5
    const a=this.cx+x*this.w,b=this.cy+y*this.h
    this.zoom=clamp(z,this.camera.zoom[0],this.camera.zoom[1])
    this.ratio()
    this.cx=a-this.w*x;this.cy=b-this.h*y
    this.isReset=false
    this.constrain()
  }
  centre(u,v,z=this.zoom){
    this.zoom=clamp(z,1,3)
    this.ratio();this.cx=u;this.cy=v;this.isReset=false
    this.constrain()
  }
  anchor(x,y){return [this.left+this.w*x/this.width,this.top+this.h*y/this.height]}
  project(point){
    const c=this.camera
    const a=minus(point,c.eye)
    return [.5+dot(c.right,a)/c.width,.5-dot(c.up,a)/c.height,-dot(c.back,a)]
  }
  screen(point){
    const [u,v,z]=this.project(point)
    return [(u-this.left)*this.width/this.w,(v-this.top)*this.height/this.h,z]
  }
  get pxPerMetre(){return this.width/this.w/this.camera.width}
}
