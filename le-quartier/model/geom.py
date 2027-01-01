"""Lightweight mesh builder for Blender. Batch by editable architectural element.
In a façade frame, local x runs right and the street lies at negative y.
"""
import bpy, math, random, struct, os
import numpy as np
from mathutils import Matrix, Vector, Euler
from contextlib import contextmanager
from math import sin,cos,pi,sqrt,atan2,hypot
from plan import *
SC=bpy.context.scene
MAT={}
COL={}
FRAME=Matrix.Identity(4)
ACTIVE=None
CLAY=False
def linear(h):
    if not isinstance(h,str):return tuple(h)
    h=h.lstrip('#')
    def c(v):
        v=v/255.
        return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
    return tuple(c(int(h[i:i+2],16)) for i in [0,2,4])
def material(name,color,rough=.72,metal=0.,emission=None,idx=1):
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*linear(color),1.)
    m.roughness=rough
    m.metallic=metal
    m.pass_index=idx
    m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=m.diffuse_color
    p.inputs['Metallic'].default_value=metal
    p.inputs['Roughness'].default_value=rough
    if emission:
        c,power=emission
        p.inputs['Emission Color'].default_value=(*linear(c),1)
        p.inputs['Emission Strength'].default_value=power
    MAT[name]=m
    return m
def mat(key):
    if isinstance(key,bpy.types.Material):return key
    if key in MAT:return MAT[key]
    if key.startswith('#'):return material(key,key)
    raise KeyError(key)
def collection(path):
    if path in COL:return COL[path]
    parent,_,label=path.rpartition('/')
    col=bpy.data.collections.new(label)
    (collection(parent) if parent else SC.collection).children.link(col)
    COL[path]=col
    return col
def matrix(p=(0,0,0),yaw=0,pitch=0,roll=0):
    return Matrix.Translation(Vector(p)) @ Euler((pitch,roll,yaw),'XYZ').to_matrix().to_4x4()
@contextmanager
def local(p=(0,0,0),yaw=0,pitch=0,roll=0,absolute=False,transform=None):
    global FRAME
    old=FRAME
    m=transform if transform is not None else matrix(p,yaw,pitch,roll)
    FRAME=m if absolute else old@m
    try:yield
    finally:FRAME=old
def world(p):return tuple(FRAME@Vector(p))
def faceframe(a,b,z=0):
    return local((a[0],a[1],z),atan2(b[1]-a[1],b[0]-a[0]))
def add_bevel(o,width,segments=2,limit=.55):
    mod=o.modifiers.new('Arêtes adoucies','BEVEL')
    mod.width=width;mod.segments=segments;mod.limit_method='ANGLE';mod.angle_limit=limit
    mod.harden_normals=True
    mod.use_clamp_overlap=True
    return mod
class Batch:
    def __init__(self,path,name,bevel=0,segments=2,**attributes):
        self.path=path;self.name=name;self.bevel=bevel;self.segments=segments;self.attr=attributes
        self.v=[];self.f=[];self.idx=[];self.mapping={};self.sm=[];self.obj=None
    def add(self,vs,fs,m,smooth=False):
        if m not in self.mapping:self.mapping[m]=len(self.mapping)
        i=self.mapping[m];n=len(self.v)
        # use position in the batch local axes, preserving an editable local pivot
        if FRAME is self.frame:self.v.extend(vs)
        else:
            tr=self.inv@FRAME
            self.v.extend(tuple(tr@Vector(v)) for v in vs)
        self.f.extend(tuple(k+n for k in f) for f in fs)
        self.idx.extend([i]*len(fs))
        self.sm.extend([smooth]*len(fs) if isinstance(smooth,bool) else smooth)
    def finish(self):
        if not self.v:return
        me=bpy.data.meshes.new(self.name)
        me.from_pydata(self.v,[],self.f)
        for k in self.mapping:me.materials.append(mat(k))
        me.polygons.foreach_set('material_index',np.array(self.idx,np.int32))
        if any(self.sm):me.polygons.foreach_set('use_smooth',np.array(self.sm,np.bool_))
        me.update()
        ob=bpy.data.objects.new(self.name,me)
        collection(self.path).objects.link(ob)
        ob.matrix_world=self.frame
        for k,v in self.attr.items():ob[k]=v
        if self.bevel:add_bevel(ob,self.bevel,self.segments)
        self.obj=ob
        self.v.clear();self.f.clear();self.idx.clear();self.sm.clear()
        return ob
    def __enter__(self):
        global ACTIVE
        self.old=ACTIVE;ACTIVE=self
        self.frame=FRAME;self.inv=FRAME.inverted()
        return self
    def __exit__(self,exception,*rest):
        global ACTIVE
        ACTIVE=self.old
        if not exception:self.finish()
def mesh(v,f,m,smooth=False):
    ACTIVE.add(v,f,m,smooth)
def quad(a,b,c,d,m):
    mesh((a,b,c,d),[(0,1,2,3)],m)
CUBE=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
def box(p,size,m,yaw=0):
    x,y,z=p;w,d,h=size;w*=.5;d*=.5;h*=.5
    if min(w,d,h)<=1e-7:return
    if yaw:
        a,b=cos(yaw)*w,sin(yaw)*w;c,e=-sin(yaw)*d,cos(yaw)*d
        xy=[(x-a-c,y-b-e),(x+a-c,y+b-e),(x+a+c,y+b+e),(x-a+c,y-b+e)]
    else:xy=[(x-w,y-d),(x+w,y-d),(x+w,y+d),(x-w,y+d)]
    mesh([(xx,yy,zz) for zz in (z-h,z+h) for xx,yy in xy],CUBE,m)
def slab(x0,x1,y0,y1,z0,z1,m):
    box(((x1+x0)*.5,(y1+y0)*.5,(z1+z0)*.5),(x1-x0,y1-y0,z1-z0),m)
def polygon(points,z0,z1,m,top=None):
    pts=list(points)
    n=len(pts)
    if sum(pts[i][0]*pts[(i+1)%n][1]-pts[i][1]*pts[(i+1)%n][0] for i in range(n))<0:
        pts.reverse()
        if top is not None:top=list(reversed(top))
    v=[(x,y,z0) for x,y in pts]+[(x,y,z1) for x,y in (top if top is not None else pts)]
    faces=[tuple(reversed(range(n))),tuple(range(n,n*2))]
    faces.extend((i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n))
    mesh(v,faces,m)
CIRC={}
def circle(n):
    if n not in CIRC:CIRC[n]=[(cos(2*pi*i/n),sin(2*pi*i/n)) for i in range(n)]
    return CIRC[n]
F={}
def ringfaces(n,count,caps=True,smooth=True):
    key=n,count,caps,smooth
    if key in F:return F[key]
    f=[(j*n+i,j*n+(i+1)%n,j*n+(i+1)%n+n,j*n+i+n) for j in range(count-1) for i in range(n)]
    s=[smooth]*len(f)
    if caps:
        f+=[tuple(reversed(range(n))),tuple(range((count-1)*n,count*n))]
        s+=[False,False]
    F[key]=(f,s)
    return f,s
def loft(rings,m,caps=True,smooth=True):
    if len(rings)<2:return
    fs,sm=ringfaces(len(rings[0]),len(rings),caps,smooth)
    mesh([p for ring in rings for p in ring],fs,m,sm)
def lathe(p,profile,m,n=12,smooth=True,caps=True):
    x,y,z=p
    loft([[(x+a*r,y+b*r,z+h) for a,b in circle(n)] for h,r in profile],m,caps,smooth)
def cyl(p,r,h,m,n=12,r2=None,smooth=True):
    x,y,z=p
    lathe((x,y,z),[(-h*.5,r),(h*.5,r if r2 is None else r2)],m,n,smooth)
def rod(a,b,r,m,n=8,r2=None,smooth=True):
    if r2 is None:r2=r
    if abs(a[0]-b[0])+abs(a[1]-b[1])<.000001:
        if b[2]<a[2]:a,b=b,a;r,r2=r2,r
        if b[2]-a[2]<1e-6:return
        cyl((a[0],a[1],(a[2]+b[2])*.5),r,b[2]-a[2],m,n,r2,smooth)
        return
    d=(Vector(b)-Vector(a)).normalized()
    u=Vector((-d.y,d.x,0)).normalized()
    v=d.cross(u)
    ring=[(u*x+v*y) for x,y in circle(n)]
    loft([[tuple(Vector(p)+t*rad) for t in ring] for p,rad in ((a,r),(b,r2))],m,True,smooth)
def tube(points,r,m,n=7,caps=True,smooth=True):
    pts=list(map(Vector,points))
    rings=[]
    radii=r if isinstance(r,(list,tuple,np.ndarray)) else [r]*len(pts)
    u=None
    for i,p in enumerate(pts):
        d=(pts[min(len(pts)-1,i+1)]-pts[max(i-1,0)]).normalized()
        if not u or abs(u.dot(d))>.98:u=d.orthogonal().normalized()
        v=d.cross(u).normalized()
        u=v.cross(d).normalized()
        rings.append([tuple(p+(u*a+v*b)*radii[i]) for a,b in circle(n)])
    loft(rings,m,caps,smooth)
def torus(p,major,minor,m,n=20,k=6,axis='z'):
    x,y,z=p
    pts=[{'z':(x+major*a,y+major*b,z),'y':(x+major*a,y,z+major*b),'x':(x,y+major*a,z+major*b)}[axis] for a,b in circle(n)]
    tube(pts+[pts[0]],minor,m,k,False)
def ell(p,r,m,n=10,k=6,smooth=True):
    x,y,z=p
    rx,ry,rz=r if isinstance(r,(list,tuple,np.ndarray)) else (r,r,r)
    rings=[]
    for j in range(k+1):
        a=pi*(j/k-.5)
        c=max(.002,cos(a))
        rings.append([(x+rx*c*ca,y+ry*c*sa,z+rz*sin(a)) for ca,sa in circle(n)])
    loft(rings,m,False,smooth)
def sun_vec(direction,strength,angle=.05,color=(1.,.823,.64),name='Soleil'):
    data=bpy.data.lights.new(name,'SUN')
    data.energy=strength;data.color=color;data.angle=angle
    sun=bpy.data.objects.new(name,data)
    collection('00 · Optique et lumière').objects.link(sun)
    sun.location=(12,-15,27)
    sun.rotation_euler=Vector(direction).to_track_quat('Z','Y').to_euler()
    return sun
def light(name,p,color,power,r=.2,shape="POINT",target=None,group=None,size_y=None,collection_name='00 · Optique et lumière'):
    data=bpy.data.lights.new(name,shape)
    data.energy=power;data.color=linear(color)
    if shape=='POINT':data.shadow_soft_size=r
    if shape=='AREA':
        data.shape='DISK' if size_y is None else 'RECTANGLE';data.size=r
        if size_y is not None:data.size_y=size_y
    ob=bpy.data.objects.new(name,data)
    collection(collection_name).objects.link(ob)
    ob.location=world(p)
    if target is not None:ob.rotation_euler=(Vector(world(target))-ob.location).to_track_quat('-Z','Y').to_euler()
    if group:ob.lightgroup=group
    return ob
def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    global SC
    SC=bpy.context.scene
    SC.name='Le Quartier • Paris IX'
    SC.unit_settings.system='METRIC'
    SC.unit_settings.scale_length=1
    cam=bpy.data.cameras.new('45° · 35.26° · 45.255 m')
    cam.type='ORTHO';cam.ortho_scale=WIDTH;cam.clip_start=1;cam.clip_end=240
    ob=bpy.data.objects.new('Fenêtre · perspective axonométrique',cam)
    collection('00 · Optique et lumière').objects.link(ob)
    ob.matrix_world=Matrix(WORLD.tolist())
    ob.lock_location=(True,True,True);ob.lock_rotation=(True,True,True)
    SC.camera=ob
    SC.world=bpy.data.worlds.new('Ciel de Paris')
    SC.world.use_nodes=True
    bg=SC.world.node_tree.nodes.get('Background')
    bg.inputs[0].default_value=(.77,.84,1,1);bg.inputs[1].default_value=.60
    SC.render.engine="CYCLES"
    SC.render.resolution_x=3840;SC.render.resolution_y=2160;SC.render.resolution_percentage=100
    SC.render.threads_mode='FIXED';SC.render.threads=int(os.environ.get('THREADS',4))
    SC.render.film_transparent=False
    SC.render.image_settings.file_format='PNG'
    SC.render.image_settings.color_mode='RGB'
    SC.view_settings.view_transform='AgX'
    SC.view_settings.look='AgX - Medium High Contrast'
    c=SC.cycles
    c.samples=24;c.max_bounces=4;c.transmission_bounces=2;c.glossy_bounces=2;c.diffuse_bounces=2;c.transparent_max_bounces=10
    c.use_denoising=False;c.use_adaptive_sampling=True;c.adaptive_threshold=.035
    c.seed=23827
    c.sample_clamp_indirect=7
    SC.render.use_persistent_data=False
    SC.render.use_file_extension=True
    bpy.context.preferences.filepaths.save_version=0
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                s=area.spaces.active
                s.region_3d.view_perspective='CAMERA';s.region_3d.view_camera_zoom=20
                s.clip_end=450;s.overlay.show_overlays=False
                s.shading.color_type='MATERIAL';s.shading.show_cavity=True;s.shading.cavity_type='WORLD'
    return SC
def save(path):
    path=Path(path);path.parent.mkdir(exist_ok=True,parents=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(path),compress=True)
