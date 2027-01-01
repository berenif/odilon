"""Verify the sampled swept public paths against the evaluated street geometry."""
import sys,json
from pathlib import Path
import numpy as np
from plan import ROOT,cafe_tables,FRUIT_CARTS,FLOWER_TRAYS
sys.path.insert(0,str(ROOT/'scripts'))
from shop_paths import floor,L,T,S
work=ROOT/'work'
cache=work/'shop-clearances.npy'
dist=np.load(cache) if cache.exists() else floor()
labels=json.loads((work/'approaches.json').read_text())
data=np.fromfile(work/'approaches.f32','<f').reshape(-1,7)
i=0
for record in labels:
    n=record['samples']
    ids,x,y,r,who,c,s=data[i:i+n].T
    i+=n
    assert np.all(ids==record['id'])
    u=np.int32(np.rint((x-L)*S));v=np.int32(np.rint((T-y)*S))
    solid=dist[v,u]
    gap=solid-r
    other=np.full(r.shape,5.)
    for carts,a,b in [(FLOWER_TRAYS,.5,.3),(FRUIT_CARTS,.932,.45)]:
        for xx,yy,z in carts:
            other=np.minimum(other,np.hypot(np.maximum(0,np.abs(x-xx)-a),np.maximum(0,np.abs(y-yy)-b)))
    for table in cafe_tables():
        xx,yy=table['p'][:2]
        other=np.minimum(other,np.hypot(x-xx,y-yy)-table['radius'])
    def describe(arr):
        j=np.argmin(arr)
        return [round(float(q),4) for q in [arr[j],x[j],y[j],r[j],who[j]]]
    record['solid']=describe(gap)
    record['stock']=describe(other-r)
assert len(data)==i
result={'paths':len(labels),'samples':len(data),
   'method':'2.7 cm or finer centre steps with orientation of the production route. Circles for walking bodies and a chain of four circles for a stroller. Solid obstacles between z=0.134 and z=1.852 m at 2 cm raster resolution. Table and cart envelopes checked separately. Seated companions, opening doors, carry props and animated limbs excluded.',
   'fields':['clearanceAfterBodyRadius','x','y','radius','part (0 person, 1 stroller, 2 child, 3 dog)'],
   'perPath':labels}
for key in ['solid','stock']:
    blocked=[r for r in labels if r[key][0]<-.015]
    result[key+'Shortfall']=len(blocked)
    print(key,len(blocked))
    for row in sorted(labels,key=lambda q:q[key][0])[:6]:print(row['label'],row[key])
dest=ROOT/'review/04-street/approaches.json'
dest.parent.mkdir(exist_ok=True,parents=True)
dest.write_text(json.dumps(result,indent=2))
if max(result[k+'Shortfall'] for k in ['solid','stock']):sys.exit(1)

