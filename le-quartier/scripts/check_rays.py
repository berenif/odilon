"""Blender background audit. Verify a sightline through glass into each separate home."""
import sys,os,math,json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'model'))
import bpy,mathutils
from plan import *
dg=bpy.context.evaluated_depsgraph_get()
sc=bpy.context.scene
def ray(q):
    ok,p,n,i,o,l=sc.ray_cast(dg,mathutils.Vector(q),mathutils.Vector(-B),distance=241)
    return (np.array(p),o,i) if ok else (None,None,None)
def good(q,id):
    p,o,k=ray(q+B*115)
    if not o or o.get('homeID')!=id or not o.get('paneID'):return
    hit,obj,j=ray(p-B*.001)
    if obj is None or obj.get('homeID')!=id:return
    dis=np.linalg.norm(hit-p)
    if dis<.16:return
    proj=project(p)
    if proj[1]<-62 or 'rideau' in obj.name:return
    return dict(pane=o.get('paneID'),pixel=proj.tolist(),window=p.tolist(),interior=hit.tolist(),object=obj.name,distance=float(dis),room=obj.get('roomID',''))
def audit():
    out=[];errors=[]
    targets=json.loads((ROOT/'model/lookthrough.json').read_text())
    for home in rooms():
        ident=home['id'];q=home['sight']
        # The nominated interior points are targets, not cached results.
        # Always cast into the current evaluated model and verify both IDs.
        sample=targets.get(ident)
        best=good(np.asarray(sample),ident) if sample else None
        if best and best['object'].startswith(ident) and best['pixel'][1]>=3 and os.environ.get('SEARCH')!='1':
            out.append(dict(id=ident,**best))
            print('PASS',ident,best['object'],round(best['distance'],3),flush=True)
            continue
        best=None;bs=1e9
        for ob in bpy.data.objects:
            if ob.get('homeID')!=ident or not ob.get('paneID'):continue
            pp=np.array([list(ob.matrix_world@v.co) for v in ob.data.vertices])
            # A single window object can contain several slightly canted
            # leaves. Sample each glazing quad in its own local basis.
            for face in ob.data.polygons:
                if len(face.vertices)!=4:continue
                origin,east,_,north=pp[list(face.vertices)]
                v=east-origin;u=north-origin
                for a in np.linspace(.09,.91,14):
                    for b in np.linspace(.14,.84,13):
                        sample=origin+a*v+b*u
                        k=good(sample,ident)
                        if not k or k['pixel'][1]<3 or not k['object'].startswith(ident):continue
                        delta=np.linalg.norm(project(sample)-project(q))
                        score=delta+max(0,39-k['pixel'][1])*.69-k['distance']*3.1-(76 if k['room'] else 0)+3*abs(.5-a)
                        if score<bs:bs=score;best=k
        if best:
            out.append(dict(id=ident,**best))
            print('SIGHT',ident,best['pane'],np.round(best['pixel'],2),best['object'],round(best['distance'],3),flush=True)
        else:
            errors.append(ident);print('UNVERIFIED',ident)
    target=Path(os.environ.get('CHECK_OUT',ROOT/'review/02-architecture/rays.json'))
    target.parent.mkdir(exist_ok=True,parents=True)
    target.write_text(json.dumps({'method':'Blender scene.ray_cast on evaluated scene. First hit is own glazing. Second is own geometry, excluding curtains.','sightlines':out,'missing':errors},indent=2,ensure_ascii=False))
    assert len(out)==16 and len(set(k['id'] for k in out))==16,errors
audit()
