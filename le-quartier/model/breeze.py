"""Make the sampled breeze editable in the Blender timeline.

A single shared node group bends a tree's real branch and leaf geometry.
It uses the same gusts as the daytime WebGL compositor. The fixed camera
determines which wind components produce horizontal and vertical parallax.
Curtains have four editable shape keys. Their rods stay fixed.
"""
import bpy
import math
import numpy as np
from mathutils import Vector
from plan import R,U,B,WIDTH,HEIGHT,AIM

class Graph:
    def __init__(self,name):
        self.tree=bpy.data.node_groups.new(name,'GeometryNodeTree')
        self.tree.is_modifier=True
        self.group_in=self.node('NodeGroupInput',0,0,'Entrées')
        self.socket('Geometry','NodeSocketGeometry')
        self.tree.interface.new_socket(name='Geometry',in_out='OUTPUT',socket_type='NodeSocketGeometry')
    def socket(self,name,kind,default=None,description=None):
        port=self.tree.interface.new_socket(name=name,in_out='INPUT',socket_type=kind)
        if default is not None:port.default_value=default
        if description:port.description=description
        return port
    def node(self,key,col,row,label=None):
        n=self.tree.nodes.new(key)
        n.location=(col*230,-row*228)
        if label:n.label=label
        return n
    def value(self,label,row,series,add):
        n=self.node('ShaderNodeValue',0,row,label)
        n.name=label
        out=n.outputs[0]
        out.default_value=series[0][1]
        if series[0][1]!=series[-1][1] or any(v!=series[0][1] for _,v in series):
            add(self.tree,label,out.path_from_id('default_value'),0,series)
        return out
    def bind(self,x,target):
        if isinstance(x,bpy.types.NodeSocket):self.tree.links.new(x,target)
        else:target.default_value=x.tolist() if isinstance(x,np.ndarray) else x
    def scalar(self,col,row,op,a,b=None,c=None,label=None):
        n=self.node('ShaderNodeMath',col,row,label)
        n.operation=op
        for i,k in enumerate((a,b,c)):
            if k is not None:self.bind(k,n.inputs[i])
        return n.outputs[0]
    def vector(self,col,row,op,a,b,label=None):
        n=self.node('ShaderNodeVectorMath',col,row,label)
        n.operation=op
        self.bind(a,n.inputs[0])
        if b is not None:self.bind(b,n.inputs['Scale'] if op=='SCALE' else n.inputs[1])
        return n.outputs[1 if op in ('DOT_PRODUCT','DISTANCE') else 0]
    def finish(self,col,offset):
        n=self.node('GeometryNodeSetPosition',col,0,'Déplacement dans la scène')
        self.bind(self.group_in.outputs['Geometry'],n.inputs['Geometry'])
        self.bind(offset,n.inputs['Offset'])
        out=self.node('NodeGroupOutput',col+1,0,'Sortie')
        self.bind(n.outputs['Geometry'],out.inputs['Geometry'])
    def apply(self,o,label):
        mod=o.modifiers.new(label,'NODES')
        mod.node_group=self.tree
        return mod

def canopies(scene,frames,add):
    G=Graph('Tilleuls · branche et feuillage')
    origin=G.socket('Origine','NodeSocketVector',(0,0,0),'World-space trunk root in metres')
    height=G.socket('Hauteur','NodeSocketFloat',7.,'Crown height in metres')
    G.tree.description='Shared gust field over the whole street. Wood and leaves move together.'
    time=G.value('Heure · s',6,[(q['frame'],q['air']['t']) for q in frames],add)
    gust=G.value('Vent moyen',9,[(q['frame'],q['air']['gust']) for q in frames],add)
    f,v=G.scalar,G.vector
    p=G.node('GeometryNodeInputPosition',0,2,'Sommet réel').outputs[0]
    world=v(1,1,'ADD',p,G.group_in.outputs[origin.name])
    centre=v(2,1,'SUBTRACT',world,AIM,'Repère de la fenêtre')
    # The expanded film covers 125 percent of the calibrated reset view.
    X=f(4,1,'MULTIPLY_ADD',v(3,1,'DOT_PRODUCT',centre,R),57/(1.25*WIDTH),28.5,'Phase horizontale')
    Y=f(4,3,'MULTIPLY_ADD',v(3,3,'DOT_PRODUCT',centre,U),-49/(1.25*HEIGHT),24.5,'Phase verticale')
    z=v(1,-2,'DOT_PRODUCT',p,(0,0,1))
    ratio=f(2,-2,'DIVIDE',z,G.group_in.outputs[height.name])
    w=f(3,-2,'MULTIPLY_ADD',ratio,1.281,-.116,'Pied immobile')
    w=f(4,-2,'MINIMUM',1,f(4,-3,'MAXIMUM',0.,w))
    flex=f(5,-2,'MULTIPLY',w,w,label='Souplesse')
    def wave(row,phase,factor,hz,amplitude,cosine=False):
        a=f(5,row,'MULTIPLY',phase,factor)
        theta=f(6,row,'MULTIPLY_ADD',time,hz,a)
        ripple=f(7,row,'COSINE' if cosine else 'SINE',theta)
        return f(8,row,'MULTIPLY',ripple,amplitude)
    b0=wave(0,X,.193,.704,.25)
    b1=wave(1,Y,1,1.135,.21)
    beat=f(10,0,'ADD',.74,f(9,0,'ADD',b0,b1),label='Rafale')
    factor=f(11,0,'MULTIPLY',f(10,-1,'MULTIPLY',flex,gust),beat)
    sx=f(10,3,'ADD',wave(2,Y,1,1.22,.66),f(9,3,'ADD',wave(3,X,.7,2.14,.29),wave(4,Y,4.4,-3.2,.21)))
    sy=f(10,6,'ADD',wave(5,X,1,1.63,.21),f(9,6,'ADD',wave(6,Y,1,1.741,.31,True),wave(7,X,3.6,3.46,.17)))
    px=WIDTH*1.25/1600
    # A small component along the view ray maintains the volume of the
    # crown as the tips move through the plane of focus.
    dx=v(11,3,'SCALE',px*(-R+.24*B),sx)
    dy=v(11,6,'SCALE',px*(U+.19*B),sy)
    offset=v(13,1,'SCALE',v(12,4,'ADD',dx,dy),factor)
    G.finish(14,offset)
    lookup={o['treeID']:o['heightMetres'] for o in scene.objects if o.get('crown')}
    n=0
    for ob in scene.objects:
        if 'treeID' not in ob or ob['treeID'] not in lookup:continue
        mod=G.apply(ob,'Brise · couronne' if ob.get('crown') else 'Brise · charpente')
        mod[origin.identifier]=tuple(ob.matrix_world.translation)
        mod[height.identifier]=float(lookup[ob['treeID']])
        n+=1
    return n

def linen(scene,frames,add):
    n=0
    for ob in scene.objects:
        if ob.get('dynamic')!='wind':continue
        ob.shape_key_add(name='Repos',from_mix=False)
        pts=np.empty((len(ob.data.vertices),3),'f')
        ob.data.vertices.foreach_get('co',pts.ravel())
        mat=np.array(ob.matrix_world)
        world=pts+mat[:3,3]
        weight=np.clip(1.-pts[:,2]*(4096./10060.),0.,1.)**2
        push=(.015*weight[:,None])*np.array([0.,1.,0.])
        drift=world@np.array([2.31,1.744,.71])
        hem=world[:,2]*6.92
        for key,displace,harmonic,hz in [
            ('Longueur · I',np.sin(drift),math.cos,2.5),('Longueur · II',np.cos(drift),math.sin,2.5),
            ('Ourlet · I',.28*np.cos(hem),math.cos,.67),('Ourlet · II',-.28*np.sin(hem),math.sin,.67)]:
            k=ob.shape_key_add(name=key,from_mix=False)
            k.slider_min=-4.;k.slider_max=4.
            target=np.asarray(pts+push*displace[:,None],dtype='f')
            k.data.foreach_set('co',target.ravel())
            series=[(r['frame'],r['air']['gust']*harmonic(hz*r['air']['t'])) for r in frames]
            k.value=series[0][1]
            add(ob.data.shape_keys,'Brise',k.path_from_id('value'),0,series)
        n+=1
    return n

