"""Shared mesh tools for wardrobe, accessories and vehicles.
Object space is metres. The figure faces +X and has its left side at +Y.
"""
from geom import *
from random import Random
import json
import geom

_PATH='07 · Habitants/Atelier'
def ramp(a,b,t):
    v=max(0.,min(1.,(t-a)/(b-a)))
    return v*v*(3.-2.*v)
def arc_profile(x,y,z,rx,ry,power=1,n=24,offset=0):
    def f(t):return (-1 if t<0 else 1)*abs(t)**power
    return [(x+rx*f(cos(a+offset)),y+ry*f(sin(a+offset)),z) for a in (2*pi*i/n for i in range(n))]
def rings(data,m,n=24,power=.76,pleat=None,open_ends=False):
    sections=[]
    for row in data:
        z,x,y,a,b,*shape=row
        samples=arc_profile(x,y,z,a,b,shape[0] if shape else power,n)
        if pleat is not None:samples=[pleat(q,i,2*pi*i/n,z,row) for i,q in enumerate(samples)]
        sections.append(samples)
    loft(sections,m,not open_ends)
    return sections
def oval(p,size,m,power=.5,n=24,k=12,detail=0.):
    x,y,z=p;sx,sy,sz=size
    profile=[]
    for j in range(k+1):
        a=pi*(j/k-.5)
        h=sin(a)
        r=max(.037,cos(a)**power)
        row=[]
        for i,(u,v) in enumerate(circle(n)):
            g=r*(1+detail*sin(i*1.6+a*2.7)*sin(2.4*a)**2)
            row.append((x+sx*.5*g*math.copysign(abs(u)**power,u),y+sy*.5*g*math.copysign(abs(v)**power,v),z+sz*.5*math.copysign(abs(h)**power,h)))
        profile.append(row)
    loft(profile,m)
def seam(pts,r,m,n=5,loop=False):
    a=list(pts)
    if loop:a.append(a[0])
    tube(a,r,m,n,not loop)
def panel(pairs,m):
    points=[p for pair in pairs for p in pair]
    mesh(points,[(i,i+2,i+3,i+1) for i in range(0,len(points)-2,2)],m,True)
def catmull(points,n=3):
    p=[Vector(x) for x in points];q=[]
    for i in range(len(p)-1):
        a=p[max(0,i-1)];b=p[i];c=p[i+1];d=p[min(len(p)-1,i+2)]
        for j in range(n):
            t=j/n
            q.append(tuple(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t)))
    return q+[points[-1]]
def round_trail(pts,width,m,n=6,smooth=3):
    seam(catmull(pts,smooth),width,m,n)
def ribbon(pts,width,normal,m):
    left=Vector(normal)*.5*width
    panel([(tuple(Vector(p)+left),tuple(Vector(p)-left)) for p in pts],m)
def asset_paint(tag,hex,mat=19,r=.67,metal=0.,swatch=0,cloth=False,glow=None):
    if tag in MAT:return tag
    m=material(tag,hex,r,metal,glow,mat)
    m['swatch']=swatch
    nt=m.node_tree;link=nt.links.new
    p=nt.nodes.get('Principled BSDF')
    def coordinate(name,x,y):
        a=nt.nodes.new('ShaderNodeAttribute')
        a.attribute_name=name;a.label=name
        a.location=(x,y)
        return a.outputs['Vector']
    def band(source,a,b,c,d,xy):
        n=nt.nodes.new('ShaderNodeMapRange')
        n.location=xy
        for slot,value in enumerate((a,b,c,d),1):n.inputs[slot].default_value=value
        link(source,n.inputs['Value'])
        return n.outputs[0]
    def pigment(base,tone,amount,xy):
        n=nt.nodes.new('ShaderNodeMixRGB')
        n.blend_type='MULTIPLY'
        n.inputs[0].default_value=amount
        if base is None:n.inputs[1].default_value=(*linear(hex),1.)
        else:link(base,n.inputs[1])
        link(tone,n.inputs[2])
        n.location=xy
        link(n.outputs[0],p.inputs['Base Color'])
    if mat==17:
        tint=nt.nodes.new('ShaderNodeVertexColor');tint.layer_name='Épiderme';tint.location=(-414,327)
        # Use the bind coordinates, so a mark on a cheek or elbow stays put
        # through all 1441 poses. Small tonal and oil variations are separate
        # from the painted colour and from the submillimetre relief.
        coord=coordinate('Coupe à plat',-1189,-159)
        oil=nt.nodes.new('ShaderNodeTexNoise');oil.location=(-951,218)
        oil.inputs['Scale'].default_value=84.
        oil.inputs['Detail'].default_value=4.4
        oil.inputs['Roughness'].default_value=.733
        link(coord,oil.inputs['Vector'])
        link(band(oil.outputs['Fac'],.261,.706,.383,.592,(-477,29)),p.inputs['Roughness'])
        tint.location=(-517,550)
        pigment(tint.outputs['Color'],band(oil.outputs['Fac'],.27,.692,.835,1.091,(-710,329)),.744,(-260,440))
        p.inputs['Subsurface Weight'].default_value=.219
        p.inputs['Subsurface Scale'].default_value=.00337
        p.inputs['Specular IOR Level'].default_value=.391
        pore=nt.nodes.new('ShaderNodeTexNoise');pore.location=(-701,-271)
        pore.inputs['Scale'].default_value=1131.
        pore.inputs['Detail'].default_value=2.3
        link(coord,pore.inputs['Vector'])
        bump=nt.nodes.new('ShaderNodeBump');bump.location=(-274,-291)
        bump.inputs['Distance'].default_value=.000144
        bump.inputs['Strength'].default_value=.378
        link(pore.outputs['Fac'],bump.inputs['Height'])
        link(bump.outputs['Normal'],p.inputs['Normal'])
    if mat==18:
        p.inputs['Sheen Weight'].default_value=.116
        if ' · mèche ' in tag:
            # Follow the width of the brushed locks. The unwrapped fibre
            # coordinates vary slowly along a lock and rapidly across it.
            fibre=coordinate('Rubans',-1117,257)
            line=nt.nodes.new('ShaderNodeTexNoise');line.location=(-851,288)
            line.inputs['Scale'].default_value=3.39
            line.inputs['Detail'].default_value=2.1
            line.inputs['Roughness'].default_value=.66
            link(fibre,line.inputs['Vector'])
            pigment(None,band(line.outputs['Fac'],.206,.713,.445,1.381,(-603,415)),.832,(-316,388))
            link(band(line.outputs['Fac'],.282,.7,.563,.352,(-568,105)),p.inputs['Roughness'])
            bend=nt.nodes.new('ShaderNodeBump');bend.location=(-328,-201)
            bend.inputs['Distance'].default_value=.000135
            bend.inputs['Strength'].default_value=.467
            link(line.outputs['Fac'],bend.inputs['Height'])
            link(bend.outputs['Normal'],p.inputs['Normal'])
    if mat==20:
        p.inputs['Coat Weight'].default_value=.728
        p.inputs['Coat Roughness'].default_value=.151
    if cloth:
        p.inputs['Sheen Weight'].default_value=.121
        geo=coordinate('Coupe à plat',-1061,84)
        noise=nt.nodes.new('ShaderNodeTexNoise');noise.location=(-706,100)
        noise.inputs['Scale'].default_value=46.
        noise.inputs['Detail'].default_value=2.7
        noise.inputs['Roughness'].default_value=.712
        link(geo,noise.inputs['Vector'])
        mix=nt.nodes.new('ShaderNodeMixRGB');mix.location=(-306,301)
        mix.blend_type='MULTIPLY'
        mix.inputs[0].default_value=.287
        mix.inputs[1].default_value=(*linear(hex),1.)
        link(noise.outputs['Fac'],mix.inputs[2])
        link(mix.outputs[0],p.inputs['Base Color'])
        b=nt.nodes.new('ShaderNodeBump');b.location=(-253,-128)
        b.inputs['Distance'].default_value=.00069
        b.inputs['Strength'].default_value=.34
        link(noise.outputs['Fac'],b.inputs['Height'])
        fine=nt.nodes.new('ShaderNodeTexNoise');fine.location=(-719,-336)
        fine.inputs['Scale'].default_value=618.
        fine.inputs['Detail'].default_value=1.783
        fine.inputs['Roughness'].default_value=.49
        link(geo,fine.inputs['Vector'])
        weave=nt.nodes.new('ShaderNodeBump');weave.location=(-82,-487)
        weave.inputs['Distance'].default_value=.000278
        weave.inputs['Strength'].default_value=.362
        link(b.outputs[0],weave.inputs['Normal'])
        link(fine.outputs[0],weave.inputs['Height'])
        link(weave.outputs[0],p.inputs['Normal'])
    return tag

def common_paints():
    if 'optique · organique' not in MAT:
        from finish import glazing
        glazing('optique · organique',.073,'f1f3eb',.047)
    for name,color,rough,k in [
      ('tailor · fil','bbb5a9',.83,0),('silk · black','1d1b1b',.59,0),('thread · ochre','cc965b',.66,0),
      ('leather · chestnut','78341a',.512,0),('leather · shade','432219',.6,0),('lacquer · black','121416',.26,.08),
      ('gomme · usure','b3a896',.789,0),('gomme · poussière','928876',.814,0),
      ('sole · pale','d6cebe',.764,0),('sole · heel','30211c',.718,0),('sole · dirt','2a2723',.79,0),
      ('pale · lacet','eee6d4',.817,0),('toile · écru','e7dece',.738,0),
      ('maillechort','bfbeb1',.261,.84),('cuivre jaune','cb9d54',.286,.82),('bronze usé','896033',.34,.78),
      ('arête de fer','585759',.336,.717),('steel · old','32353a',.319,.68),('îlot · caoutchouc','1a1919',.716,0),
      ('glove · leather','452d22',.413,0),('pupil · charcoal','141518',.38,0),('sclera','dbcdc0',.41,0),
      ('iris · walnut','39291d',.394,0),('iris · slate','434748',.36,0),('highlight','f5ede3',.174,0)]:
        asset_paint(name,color,19 if k==0 else 21,rough,k)
def sign(s):return '.L' if s>0 else '.R'
class Atelier(Batch):
    """Retain the soft borders of each garment panel as editable vertex groups.
    Blender's rest geometry is also the source of the browser vertex buffer.
    """
    def __init__(self,key,name='Study',path=_PATH,category='actor',**attributes):
        super().__init__(path,name,0,1,dynamic=category,asset=True,assetKey=key,**attributes)
        self.selection='Root'
        self.zones=[]
        self.portraits=[]
        self.hair_ribbons=[]
        self.key=key
    @contextmanager
    def group(self,selection):
        save=self.selection
        self.selection=selection
        yield
        self.selection=save
    def add(self,vs,fs,m,smooth=False):
        first=len(self.v)
        super().add(vs,fs,m,smooth)
        if self.zones and self.zones[-1][2]==self.selection:
            self.zones[-1][1]=len(self.v)
        else:self.zones.append([first,len(self.v),self.selection])
    def finish(self):
        points=self.v.copy()
        o=super().finish()
        if not o:return
        # Rest coordinates avoid animated object-space texture sliding.
        me=o.data
        uv=me.attributes.new('Coupe à plat','FLOAT_VECTOR','POINT')
        uv.data.foreach_set('vector',np.asarray(points,np.float32).ravel())
        if self.hair_ribbons:
            coord=np.zeros((len(points),3),np.float32)
            for i,coords in self.hair_ribbons:coord[i:i+len(coords)]=coords
            fibres=me.attributes.new('Rubans','FLOAT_VECTOR','POINT')
            fibres.data.foreach_set('vector',coord.ravel())
        if self.portraits:
            # One continuous cheek surface. The colour attribute is sampled
            # on the vertex domain in both Blender and the browser.
            me=o.data
            color=me.color_attributes.new(name='Épiderme',type='BYTE_COLOR',domain='POINT')
            values=np.ones((len(points),4),np.float32)
            for k,idx in self.mapping.items():
                if mat(k).pass_index==17 and mat(k).get('swatch')==1:
                    values[:,:3]=mat(k).diffuse_color[:3];break
            for index,col in self.portraits:
                values[index:index+len(col),:3]=col
            color.data.foreach_set('color',values.ravel())
        weight={}
        for start,end,fn in self.zones:
            if isinstance(fn,str):
                weight.setdefault((fn,64),[]).extend(range(start,end))
                continue
            for i in range(start,end):
                chosen=fn(points[i]) if callable(fn) else fn[i-start]
                if isinstance(chosen,str):
                    weight.setdefault((chosen,64),[]).append(i);continue
                a,b,t=chosen
                t=min(64,max(0,round(t*64)))
                if t<64:weight.setdefault((a,64-t),[]).append(i)
                if t>0:weight.setdefault((b,t),[]).append(i)
        for (k,v),ind in sorted(weight.items()):
            g=o.vertex_groups.get(k)
            if not g:g=o.vertex_groups.new(name=k)
            g.add(ind,v/64,'REPLACE')
        return o

class Dye:
    def __init__(self,key):
        self.key=key
        self.names={}
        self.colors={}
    def add(self,name,hex,idx=19,r=.734,metal=0.,swatch=0,cloth=None,glow=None):
        tag=self.key+' · '+name
        self.names[name]=asset_paint(tag,hex,idx,r,metal,swatch,idx==19 if cloth is None else cloth,glow)
        if swatch:self.colors[swatch]=hex
        return tag
    def __getitem__(self,key):
        return self.names[key]
