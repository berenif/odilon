"""Inspectable, render-excluded route curves and projected conflicts."""
import bpy
import json
from geom import collection
from lanes import routes,zones
from plan import bays,ROAD
def curve(group,key,pts,color,cyclic=False):
    data=bpy.data.curves.new(key,'CURVE')
    data.dimensions='3D';data.resolution_u=1
    data.bevel_depth=.018;data.bevel_resolution=1
    spline=data.splines.new('POLY')
    spline.points.add(len(pts)-1)
    for pt,value in zip(spline.points,pts):
        pt.co=(*value,1)
    spline.use_cyclic_u=cyclic
    o=bpy.data.objects.new(key,data)
    o.color=(*color,1)
    (collection(group) if isinstance(group,str) else group).objects.link(o)
    o.hide_render=True
    return o
def place():
    folder='09 · Circulations (hors rendu)'
    group=collection(folder)
    group.hide_render=True
    group.hide_viewport=True
    group['source']='model/plan.py + model/lanes.py'
    import reflections
    reflections.place()
    for k in routes():
        colour={'lane':(.07,.25,.68),'cycle':(.19,.62,.33),'walk':(.9,.73,.01),'bay':(.9,.21,.03),'turn':(.1,.23,.7),'crossing':(.5,.8,.14)}.get(k['kind'],(.67,.26,.54))
        o=curve(folder+'/'+k['kind'],'Trajet · '+k['id'],k['points'],colour)
        for tag in ('id','start','end','length','reverse','twoWay','home','door','kind'):
            if tag in k:o[tag]=k[tag]
    for k in zones():
        x,y,a,b=k['rectangle']
        o=curve(folder+'/Priorités',k['id'],[(x,y,ROAD+.012),(a,y,ROAD+.012),(a,b,ROAD+.012),(x,b,ROAD+.012)],(.95,.12,.02),True)
        o['yieldTo']=k['yieldTo']
    for k in bays():
        x,y,z=k['center'];a=k['width']*.5;b=k['length']*.5
        o=curve(folder+'/Stationnement',k['id'],[(x+dx*a,y+dy*b,z+.009) for dx,dy in [(-1,-1),(1,-1),(1,1),(-1,1)]],(.81,.57,.03),True)
        o['usage']=k['usage']

def reconcile(book):
    """Update route guides when reusing identical rendered street geometry."""
    group=bpy.data.collections['09 · Circulations (hors rendu)']
    old={o['id']:o for o in group.all_objects if o.get('id')}
    assert old.keys()<=book.keys(),old.keys()-book.keys()
    # Re-bake only the hidden splines. Their endpoints can change when a
    # boarding stop or a fixture clearance is corrected. Reject manifest
    # drift before touching even one Blender curve.
    authored={r['id']:r for r in routes()}
    assert authored.keys()==book.keys(),authored.keys()^book.keys()
    for key,r in book.items():
        raw=authored[key]
        for tag in ('start','end','kind','points'):
            assert json.loads(json.dumps(raw[tag]))==r[tag],(key,tag)
    for key,r in book.items():
        o=old.get(key)
        if not o:
            parent=next(g for g in group.children if any(v.get('kind')==r['kind'] for v in g.objects))
            o=curve(parent,'Trajet · '+key,r['points'],(.67,.26,.54))
        assert o.hide_render and o.get('kind',r['kind'])==r['kind'],key
        if len(o.data.splines[0].points)!=len(r['points']):
            o.data.splines.clear()
            spline=o.data.splines.new('POLY')
            spline.points.add(len(r['points'])-1)
        for pt,p in zip(o.data.splines[0].points,r['points']):
            pt.co=(*p,1)
        for k in ('id','start','end','length','reverse','twoWay','home','door','kind'):
            if k in r:o[k]=r[k]
    import reflections
    reflections.place()
    return len(book)

