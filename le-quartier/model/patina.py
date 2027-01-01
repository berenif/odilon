"""Meter-scale shading variations and local repairs. Used with the finish library."""
from geom import *
from random import Random
def mottling(key,settings):
    mat=MAT[key];nt=mat.node_tree
    p=nt.nodes.get('Principled BSDF');base=p.inputs['Base Color']
    geo=next((x for x in nt.nodes if x.bl_idname=='ShaderNodeNewGeometry'),None)
    if not geo:geo=nt.nodes.new('ShaderNodeNewGeometry')
    link=nt.links.new
    def node(t,j,k):
        n=nt.nodes.new('ShaderNode'+t);n.location=(-1150+j*222,-532-k*231);return n
    col=base.links[0].from_socket
    for i,(scale,low,hi,stretch) in enumerate(settings):
        if stretch:
            ma=node('VectorMath',0,i);ma.operation='MULTIPLY'
            ma.inputs[1].default_value=stretch;link(geo.outputs['Position'],ma.inputs[0]);input=ma.outputs[0]
        else:input=geo.outputs['Position']
        n=node('TexNoise',1,i);n.inputs['Scale'].default_value=scale;n.inputs['Detail'].default_value=3.1;n.inputs['Roughness'].default_value=.716
        link(input,n.inputs[0])
        ramp=node('MapRange',2.2,i)
        ramp.inputs[1].default_value=.293;ramp.inputs[2].default_value=.707
        ramp.inputs[3].default_value=low;ramp.inputs[4].default_value=hi
        link(n.outputs[0],ramp.inputs[0])
        mix=node('VectorMath',3.3,i);mix.operation='SCALE'
        link(col,mix.inputs[0]);link(ramp.outputs[0],mix.inputs['Scale'])
        col=mix.outputs[0]
    link(col,base)
def dust(key):
    # Dust and wear spread in a fan away from the chamfered threshold.
    # Work in world metres so the material continues over the real joints.
    mat=MAT[key];nt=mat.node_tree;link=nt.links.new
    p=nt.nodes.get('Principled BSDF');base=p.inputs['Base Color']
    geo=next(x for x in nt.nodes if x.bl_idname=='ShaderNodeNewGeometry')
    pos=geo.outputs['Position']
    def node(t,u,v):
        a=nt.nodes.new('ShaderNode'+t);a.location=(-1350+u*194,-1372+v*176);return a
    def connect(n,s,x):
        if isinstance(x,(tuple,float,int)):n.inputs[s].default_value=x
        else:link(x,n.inputs[s])
    def flat(x,y,f,u,v):
        a=node('VectorMath',u,v);a.operation='DOT_PRODUCT'
        link(pos,a.inputs[0]);a.inputs[1].default_value=(f*x,f*y,0)
        return a.outputs['Value']
    def op(name,a,b,u,v):
        n=node('Math',u,v);n.operation=name
        connect(n,0,a);connect(n,1,b);return n.outputs[0]
    x=flat(1,-1,.7071,0,1)
    y=flat(-1,-1,.7071,0,-1)
    w=op('ADD',op('MULTIPLY',y,.23,1,-1),.978,2,-1)
    u=op('DIVIDE',x,op('MAXIMUM',w,.45,3,-1),4,1)
    v=op('MULTIPLY',op('SUBTRACT',y,.31,1,-3),.302,2,-3)
    q=op('ADD',op('MULTIPLY',u,u,5,1),op('MULTIPLY',v,v,5,-1),6,1)
    noise=node('TexNoise',3,-4);noise.inputs['Scale'].default_value=1.752
    noise.inputs['Detail'].default_value=4.37
    link(pos,noise.inputs[0])
    q=op('ADD',q,op('MULTIPLY',noise.outputs[0],.786,5,-3),7,1)
    m=node('MapRange',8,1);link(q,m.inputs[0]);m.interpolation_type='SMOOTHERSTEP'
    m.inputs[1].default_value=.091;m.inputs[2].default_value=1.99
    m.inputs[3].default_value=.647;m.inputs[4].default_value=.94
    mix=node('VectorMath',9,1);mix.operation='SCALE'
    link(base.links[0].from_socket,mix.inputs[0]);link(m.outputs[0],mix.inputs['Scale']);link(mix.outputs[0],base)
def weathered():
    mottling('macadam',[(.34,.698,1.235,(.59,1.28,1)),(2.41,.671,1.241,None),(26.3,.416,1.411,None)])
    mottling('patch',[(8.3,.793,1.331,None)])
    mottling('zebra',[(16.35,.67,1.074,None),(2.31,.831,.997,None)])
    mottling('curb',[(4.83,.714,1.063,None)])
    mottling('gutter',[(.892,.503,.896,None),(12.48,.614,1.181,None)])
    for i in range(12):
        mottling('paver'+str(i),[(.344,.684,1.169,None),(5.04,.78,1.148,None),(26.53,.81,1.09,None)])
        dust('paver'+str(i))
    for i in range(10):
        mottling('lutece'+str(i),[(1.34,.883,1.066,(1,1,.41)),(5.5,.922,1.021,None)])
    for i in range(6):
        mottling('zinc'+str(i),[(1.25,.84,1.072,(1,1,.4))])
def marks():
    rng=Random(1391)
    with Batch('01 · Voirie/Chaussées','Granulats, feuilles et gravillons'):
        for k in range(2916):
            if k%4:
                x=rng.uniform(-22,29)
                y=rng.choice([FAR-.313,NEAR+.312,(NEAR+FAR)/2])+rng.gauss(0,.271)
            else:
                x=rng.choice([EAST-.363,WEST+.312])+rng.gauss(0,.233)
                y=rng.uniform(1.686,22)
            r=rng.uniform(.002,.021)
            if (WEST<x<EAST or y<FAR) and NEAR<y:
                c=rng.choice(['gun','plinth','eve','zinc2','grit','flint','iron','slate','grit'])
                ell((x,y,ROAD+.004),(r,r*rng.uniform(.424,.794),r*.397),c,4,2,False)
        for k in range(77):
            x=rng.uniform(-18,24);y=rng.choice([NEAR+.337,FAR-.394])+rng.gauss(0,.23)
            bladepts=[(x+rng.random()*.054,y,ROAD+.011),(x+.057,y+.028,ROAD+.01),(x+.042,y+.076,ROAD+.017),(x-.013,y+.033,ROAD+.011)]
            quad(*bladepts,rng.choice(['#ad9343','#7c6523','#8b7531','#7d6745']))
    with Batch('01 · Voirie/Trottoirs','Regards, pavés de reprise et caniveaux'):
        for cover in INSPECTIONS:
            with local((*cover['p'],.0),cover['yaw']):
                box((0,0,.001),(*cover['size'],.008),'iron')
                box((0,0,.006),(.415,.568,.008),'putty')
                for k in np.arange(-.173,.192,.03):
                    box((k,.015,.013),(.011,.379,.007),'stain')
                for z in (-.243,.244):
                    box((0,z,.015),(.064,.021,.009),'iron')
        for side in (-1,1):
            for x in [-1.019,.997]:
                for t in range(24):
                    with local((0,0,.0),-pi/4):
                        # Dust only on the edge of the inset plinth
                        box((x+rng.uniform(-.041,.133),-.037*side-.145,.024),(rng.uniform(.004,.012),rng.uniform(.005,.063),.005),'grit')
def build():
    weathered()
    marks()
