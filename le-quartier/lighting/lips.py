"""Fit a tilted cup rim to the skin of each modeled head.

In the rest pose, the rim touches a line across the lips a little above
the centre of the chin. Sample both surfaces in the direction of approach.
Store the centre of the handle in head coordinates at first contact.
"""
import numpy as np
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh

def support(v,f,other,g,sign):
    scene=rtcore_scene.EmbreeScene()
    obj=TriangleMesh(scene,np.ascontiguousarray(other[g],'f'))
    tri=v[f]
    mid=(tri+tri[:,[1,2,0]])*.5
    org=np.ascontiguousarray(np.concatenate([tri.reshape(-1,3),mid.reshape(-1,3),tri.mean(1)]),'f')
    ray=np.zeros_like(org)
    ray[:,0]=sign
    org+=ray*.26
    notice=scene.run(org,-ray,dists=np.full(len(org),.46,'f'),output=1)
    return float(.26-notice['tfar'][notice['primID']>=0].min())

def calibrate(db,raw,faces):
    def get(row):
        lo=row['first']
        local=raw[lo:lo+row['vertices']]
        tri=(faces[row['start']:row['start']+row['count']]-lo).reshape(-1,3)
        return local[:,:6].copy().view('<i2').astype('f')/4096,tri,local
    mug=next((x for x in db['meshes'] if x['key']=='cup'),None)
    if not mug:return
    q,t,_=get(mug)
    c=np.cos(.726);s=np.sin(.726)
    q=q@np.array([[c,0,s],[0,1,0],[-s,0,c]])
    q[:,1]-=.052
    for ob in db['meshes']:
        r=ob.get('rig',{})
        if not r.get('cut') or 'Head' not in r['joints'] or r.get('child'):continue
        pos,tri,local=get(ob)
        mask=(local[:,9]==17)&(local[:,14]==r['joints'].index('Head'))&(pos[:,0]>.044)&(pos[:,2]<1.672)
        f=tri[mask[tri].all(1)]
        h=1.773+(.2265-.436273)*.911*(.962 if r.get('female') else 1.)+.0055
        cup=q+[0.,0.,h]
        depth=max(support(cup,t,pos,f,1),support(pos,f,cup,t,-1))+.0012
        assert .133<depth<.211,(ob['key'],depth)
        r['cupContact']=[round(depth,6),.052,round(h,6)]

