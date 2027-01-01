"""Check the continuous pedestrian routes and the swept area of vehicle bodies.
Import evaluated Blender triangles and use world dimensions, independent of pixels.
"""
import json,sys,math,itertools
from pathlib import Path
from lanes import *
from atlas import source
import shapely as s
from shapely.ops import nearest_points
def turn_shapes(path,v):
    # Rear-axle reference. Include projection of front and rear overhangs.
    spline=np.asarray(path['points'])[:,:2]
    segment=np.diff(spline,axis=0)
    lengths=np.linalg.norm(segment,axis=1)
    headings=np.unwrap(np.arctan2(segment[:,1],segment[:,0]))
    if path.get('reverse'):headings+=math.pi
    a=np.concatenate([[headings[0]],(headings[1:]+headings[:-1])/2,[headings[-1]]])
    # Additional samples on straights ensure no hidden gaps in the sweep.
    sample=np.unique(np.r_[np.arange(0,np.sum(lengths),.09),np.cumsum(lengths)])
    u=np.r_[0,np.cumsum(lengths)]
    x=np.interp(sample,u,spline[:,0])
    y=np.interp(sample,u,spline[:,1])
    theta=np.interp(sample,u,a)
    along=np.column_stack([np.cos(theta),np.sin(theta)])
    perp=np.column_stack([-np.sin(theta),np.cos(theta)])
    p=np.column_stack([x,y])
    w=v['width']*.5
    poly=np.stack([p+f*along+d*perp for f,d in [(v['front'],w),(-v['back'],w),(-v['back'],-w),(v['front'],-w)]],axis=1)
    curvature=np.diff(headings)/((lengths[1:]+lengths[:-1])/2)
    k=float(np.max(np.abs(curvature))) if len(curvature) else 0
    return s.polygons(poly),math.degrees(math.atan(k*v['wheelbase']))
def vehicles(paths):
    results=[]
    road=s.difference(s.box(-60,-60,60,60),s.union_all([s.Polygon(k) for k in walks()]))
    boundary=road.boundary
    for p in paths:
        if p['kind'] not in ['turn','lane','bay','cycle']:continue
        model='cycle' if p['kind']=='cycle' else 'estate' if p['id'].startswith('parking') else 'van'
        v=FLEET[model]
        bodies,maxSteer=turn_shapes(p,v)
        dist=s.distance(bodies,boundary)
        where=int(np.argmin(dist))
        gap=dist[where]
        off=s.area(s.difference(bodies[dist<.00001],road))
        outside=np.sum(off) if len(off) else 0
        near=nearest_points(bodies[where],boundary)
        data=dict(route=p['id'],vehicle=model,maximumSteering=round(maxSteer,3),samples=len(bodies),kerbGap=round(float(gap),4),closestCorner=list(near[0].coords[0]),outside=bool(outside>.00001))
        print(data,flush=True)
        results.append(data)
    return results
def obstacles():
    tri,tag,meta=source()
    # Ground slab, markings, flat metalwork and warning domes are traversable.
    # Projection of any face between 55 mm and 2.15 m is conservative at lintels.
    lo=np.min(tri[:,:,2],axis=1)
    hi=np.max(tri[:,:,2],axis=1)
    mask=(lo<2.15)&(hi>.055)
    pts=np.float64(tri[mask,:,:2])
    ids=tag[mask,2]
    names=[k['name'] for k in meta['objects']]
    return pts,ids,names
def props():
    free=[]
    for i,(x,y,z) in enumerate(TREES):
        free.append(('Grille '+str(i),s.box(x-.68,y-.68,x+.68,y+.68)))
    for i,(x,y,z) in enumerate(FLOWER_TRAYS):
        free.append(('Fleurs '+str(i),s.box(x-.61,y-.567,x+.61,y+.31)))
    for i,(x,y,z) in enumerate(FRUIT_CARTS):
        free.append(('Cagette '+str(i),s.box(x-.949,y-.515,x+.949,y+.493)))
    for i,(x,y) in enumerate(QUEUE):free.append(('File '+str(i),s.Point(x,y).buffer(.29)))
    for table in cafe_tables():
        for j,c in enumerate(table['seats']):free.append(('Convive '+str(table['table'])+str(j),s.Point(*c['p'][:2]).buffer(.303)))
    return free
def polyline(p):
    return s.LineString([q[:2] for q in p['points']])
def accessible(paths):
    triangles,ids,names=obstacles()
    lo=triangles.min(axis=1);hi=triangles.max(axis=1)
    side=s.union_all([s.Polygon(k) for k in walks()])
    block=props()
    results=[]
    for p in paths:
        if p['kind'] not in ['walk','crossing','threshold','inside','queue']:continue
        line=polyline(p)
        bounds=np.array(line.bounds)
        mask=(lo[:,0]<bounds[2]+2.1)&(hi[:,0]>bounds[0]-2.1)&(lo[:,1]<bounds[3]+2.1)&(hi[:,1]>bounds[1]-2.1)
        polys=s.polygons(triangles[mask])
        dist=s.distance(polys,line)
        j=np.argmin(dist)
        a=polys[j]
        obj=names[ids[mask][j]]
        near=nearest_points(line,a)
        minimum=dist[j];minpoint=near[0];other=near[1]
        options=[]
        if p['kind']=='walk':options.append(('Bordure',side.boundary))
        options.extend([q for q in block if (p['kind'] not in ('threshold','queue') or not q[0].startswith('File'))])
        for item,shape in options:
            gap=shape.distance(line)
            if gap<minimum:
                minimum=gap;obj=item
                minpoint,other=nearest_points(line,shape)
        through=p['kind'] in ('walk','crossing')
        data=dict(route=p['id'],object=obj,halfWidth=round(float(minimum),4),width=round(float(minimum)*2,4),point=list(minpoint.coords[0]),obstacle=list(other.coords[0]),through=through)
        print(data,flush=True)
        results.append(data)
    return results
def warning_fields():
    # A centreline alone does not establish that the full tactile field is
    # clear. Include all posts, queues and grates. Use actual triangle extents.
    triangles,ids,names=obstacles()
    lo=triangles.min(axis=1);hi=triangles.max(axis=1)
    results=[]
    for index,((x,y),a) in enumerate(WARNING):
        poly=s.Polygon([(x+u*cos(a)-v*sin(a),y+u*sin(a)+v*cos(a)) for u,v in
            [(-1.56,.504),(1.56,.504),(1.56,.903),(-1.56,.903)]])
        left,bottom,right,top=poly.bounds
        m=(lo[:,0]<right+2)&(hi[:,0]>left-2)&(lo[:,1]<top+2)&(hi[:,1]>bottom-2)
        dist=s.distance(s.polygons(triangles[m]),poly)
        best=np.argmin(dist)
        d,name=min([(dist[best],names[ids[m][best]])]+[(p.distance(poly),k) for k,p in props()])
        row=dict(strip=index+1,bounds=list(poly.bounds),nearest=name,gap=round(float(d),4))
        results.append(row)
        print(row,flush=True)
    return results
def run():
    paths=routes()
    cars=vehicles(paths)
    walk=accessible(paths)
    warning=warning_fields()
    report=dict(warningStrips=warning,method='Distances to evaluated geometry, the kerb, occupied seats, grates, queue & full shelves. Body outlines swept at most 0.09 m apart. Steering is the equivalent bicycle angle.',walk=walk,vehicles=cars)
    dest=ROOT/'review/02-architecture/clearance.json'
    dest.write_text(json.dumps(report,indent=2,ensure_ascii=False))
    assert min(k['gap'] for k in warning)>.0
    assert all(not c['outside'] and c['maximumSteering']<41 for c in cars)
    assert min(k['halfWidth'] for k in walk if k['through'])>=.7
    assert min(k['halfWidth'] for k in walk if not k['through'])>=.23
if __name__=='__main__':run()
