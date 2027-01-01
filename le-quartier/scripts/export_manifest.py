"""Portable scene contract for the Blender authoring scene and the browser."""
import json,sys,hashlib,copy,os
from pathlib import Path
from collections import defaultdict,deque
from plan import *
from lanes import routes,zones,FLEET,QUEUE,foot_height,WALK_Z
from solar import MATCH,direction
import reflections
DEST=ROOT/'assets'
def connect(paths):
    nodes={}
    def add(name,p,key,f):
        record=nodes.setdefault(name,dict(p=p,edges=[]))
        assert np.allclose(p,record['p'],atol=.00001),f'Gap at {name}: {p} vs {record["p"]}'
        record['edges'].append([key,f])
    for route in paths:
        pts=route['points']
        assert len(pts)>=2 and route['length']>0
        assert np.all(np.diff(route['s'])>0)
        assert np.isclose(np.sum(np.linalg.norm(np.diff(pts,axis=0),axis=1)),route['length'])
        add(route['start'],pts[0],route['id'],0)
        for k,id in route.get('via',{}).items():add(id,pts[int(k)],route['id'],int(k))
        add(route['end'],pts[-1],route['id'],len(pts)-1)
    for route in paths:
        nxt=nodes[route['end']]['edges']
        route['links']=[k for k,i in nxt if k!=route['id'] and (not i or byid(paths,k).get('twoWay'))]
    return nodes
def byid(paths,name):return next(p for p in paths if p['id']==name)
def connected(paths,nodes):
    bykey={p['id']:p for p in paths}
    def trace(seed):
        seen={seed};q=deque([seed])
        while q:
            name=q.popleft()
            for k,v in nodes[name]['edges']:
                p=bykey[k]
                if v and not p.get('twoWay'):continue
                for target in [p['end'],*p.get('via',{}).values()]+([p['start']] if p.get('twoWay') else []):
                    if target in seen:continue
                    seen.add(target);q.append(target)
        return seen
    auto=trace('rueIn')
    assert all(k in auto for k in ['westOut','eastOut','deliveryStop','parkingStop','turn'])
    assert 'eastOut' in trace('westIn') and 'westOut' in trace('eastIn')
    assert 'westCycleOut' in trace('eastCycleIn') and 'eastCycleOut' in trace('westCycleIn')
    walk=trace('westF')
    assert all(k in walk for k in ['eastF','westS','eastS','northC','northF','footE','footW','footN','footS']+[k+'Counter' for k in ['bakery','florist','market','cafe','home']])
    for h in rooms():
        id=h['id'];group=trace(id+'Entry')
        assert id+'Entry' in walk and 'homeCounter' in group
        assert id+'a' in group and id+'b' in group and id+'Window' in group
        if id=='L4D':assert 'L4DTerrace' in group
    return {'vehicleNetwork':len(auto),'walkingNetwork':len(walk),'householdNetworks':16}
def doors():
    from connections import apartment_doors
    results=copy.deepcopy(DOORS)
    for k,obj in results.items():
        obj['id']=k
        obj['threshold']=bydoor(k,0,0,.033)
        obj['street']=bydoor(k,0,-.725)
        obj['inside']=bydoor(k,0,1.368,.042)
        obj['mode']='fixed' if k=='atelier' else 'swing'
        obj['leaves']=2 if k in ['bakery','home'] else 1
        obj['outward']=[sin(obj['yaw']),-cos(obj['yaw']),0]
        obj['hinges']=[bydoor(k,-s*obj['width']*.5,.125,obj.get('pivotZ',.022)) for s in ([1,-1] if obj['leaves']==2 else [1])]
    results['terrace']=dict(id='terrace',p=[10.6906,.41,TERRACE+.166],yaw=0,width=1.091,leaf=2.184,mode='sliding',home='L4D',leaves=1)
    for k,obj in apartment_doors():
        results[k]=dict(id=k,threshold=[*obj['p'][:2],obj['p'][2]+.04],**obj)
    return results
def projection_test(homes,paths,nodes):
    vp=PROJECTION@VIEW
    def from_matrix(p):
        c=vp@np.array([*p,1.])
        return np.array([640,360])+c[:2]*np.asarray([640,-360])/c[3]
    samples=[v['p'] for v in nodes.values()]+[r['sight'] for r in homes]
    error=max(math.dist(project(a),from_matrix(a)) for a in samples)
    assert error<1e-6
    assert np.allclose(from_matrix((0,0,0)),(576,439),atol=.00001)
    assert abs(from_matrix((.65,-.65,TERRACE))[1]-151)<1.
    def hidden(gate):
        x,y=from_matrix(nodes[gate]['p'])
        return x< -160-70 or x>1440+70 or y< -90-90 or y>810+140
    gates=['eastIn','westIn','eastCycleIn','westCycleIn','rueIn','westF','eastF','westS','eastS','northC','northF']
    assert all(hidden(k) for k in gates),[(k,from_matrix(nodes[k]['p'])) for k in gates if not hidden(k)]
    return dict(points=len(samples),maxPixelError=error,offscreenGates=gates)
def manifest():
    calendar=json.loads((DEST/'calendar.json').read_text())
    homes=list(rooms())
    assert len(homes)==len(calendar['homes'])==16
    assert calendar['zone']==LOCATION['timezone']
    for k,a in calendar['shops'].items():
        assert k==DOORS[k]['shop'] and len(a['week'])==7
    path=ROOT/'review/02-architecture/rays.json'
    sight={k['id']:k for k in json.loads(path.read_text())['sightlines']}
    furniture=json.loads((ROOT/'model/furniture-plan.json').read_text())
    positions=json.loads((ROOT/'model/window-routes.json').read_text())
    targets=ROOT/'model/home-stops.json'
    stops=json.loads(targets.read_text()) if targets.exists() else {}
    for i,home in enumerate(homes):
        key=home['id']
        home['schedule']='homes/'+key
        home['sightline']=sight[key]
        assert math.dist(project(sight[key]['window']),sight[key]['pixel'])<.001
        assert sight[key]['object'].startswith(key)
        for j,r in enumerate(home['rooms']):r['region']=1+2*i+j
        home['fitout']=furniture[key]
        home['windowStop']={**positions[key],'route':'window'+key}
        assert positions[key]['clearance']>=positions[key]['radius']
        home['stops']={}
        for name,spot in stops.get(key,{}).items():
            assert spot['clearance']>=spot['radius']
            info={k:v for k,v in spot.items() if k!='points'}
            branch=key+'_'+name
            home['stops'][name]={**info,'node':branch,'route':'reach'+branch,'at':spot['points'][-1]}
    p=routes()
    nodes=connect(p)
    check=connected(p,nodes)
    check.update(projection_test(homes,p,nodes))
    # Link the fixed reference camera, optical depth and radiance passes.
    for k in ('avenue','rue'):
        t=byid(p,'zebra'+k.title())
        cross=next(x for x in crossing_defs() if x['id']==k)
        for curb in (cross['start'],cross['end']):
            assert min(math.dist(curb,q[:2]) for q in t['points'])<.001
    groups=dict(homes={k['id']:[r['region'] for r in k['rooms']] for k in homes},shops={k:41+i for i,k in enumerate(['bakery','florist','market','cafe'])},lamps=[90+i for i in range(len(LAMPS))],trees=[150+i for i in range(len(TREES))],parcels=[50+k[-1] for k in buildings()])
    materials=['other','masonry','asphalt','paving','roof','glazing','leaf','joinery','marking','emitter','fabric','merchandise','soil','interior','display','blind pane','bark']
    light=dict(referenceUTC=MATCH,reference=direction(),groups=['Ciel','Soleil','Boutiques','Foyers','Chambres','Rue'],regions=groups,materials=materials,
        reflectionProbes=reflections.configuration(),solarFile='bakes/sun.json',master='Le-Quartier-lighting.exr',colourInfo='bakes/lights.json',
        surface={'size':[3200,1800],'preview':[1600,900],'sample':'nearest','depth':'64 + (R + 256*G) / 512 m','layers':{
            'surface':'depth(lo,hi), material, region','glass':'pane depth(lo,hi), pane region, 4-ray coverage',
            'bare':'winter depth(lo,hi), material, region through leaves','vectors':'octahedral world normal (r,g), solar visibility, ground mirror distance, local occlusion or old-window index'}})
    geometric=ROOT/os.environ.get('GEOMETRY','work/geometry')
    triangles=np.memmap(geometric/'triangles.f32',np.float32,'r').reshape(-1,3,3)
    windows=[]
    for k in json.loads((geometric/'geometry.json').read_text())['objects']:
        if not k['pane']:continue
        samples=triangles[k['first']:k['first']+k['count']]
        corners=np.unique(samples.reshape(-1,3),axis=0).astype(float).round(6)
        windows.append(dict(id=k['pane'],home=k['home'],region=k['region'],corners=corners.tolist(),
             centroid=np.mean(corners,axis=0).round(6).tolist(),resetPolygon=[project(x).round(3).tolist() for x in corners]))
    assert set(r['home'] for r in windows)==set(sight)
    sc=dict(schema='fr.le-quartier.scene',version='1.2.0',units={'length':'m','time':'s','yaw':'radians CCW from +X','blenderUnitMetres':1},extent=[-60,-60,60,60],axes=['+X along avenue to upper right','+Y along side street to upper left','+Z up'],trueNorth=NORTH,location=LOCATION,camera=camera(),calibration=check,lighting=light,
       street=dict(drive='right',roadZ=ROAD,ramp={**RAMP,'sole':WALK_Z},curbs=curbs(),islands=walks(),crossings=crossing_defs(),avenue=[NEAR,FAR],side=[WEST,EAST],markings=list(stripes()),trees=TREES,lamps=LAMPS,benches=BENCHES,bollards=BOLLARDS,racks=RACKS,yieldSign=YIELD_SIGN,warningStrips=WARNING,covers=INSPECTIONS,grate=dict(size=1.36,z=.0345),parking=bays(),conflicts=zones()),
       residence=dict(footprint=MAIN,pavilion=PAV,ground=SHOP,storey=STOREY,deck=TERRACE,homes=homes,windows=windows),
       doors=doors(),businesses={k:dict(schedule='shops/'+k,door=k,lightRegion=v) for k,v in groups['shops'].items()},
       furnishings=dict(tables=list(cafe_tables()),flores=FLOWER_TRAYS,carts=FRUIT_CARTS,queue=QUEUE),
       fleet=FLEET,routes={entry['id']:entry for entry in p},nodes=nodes,
       assets=dict(schedules='calendar.json',geometry='elements.json',actors='actors.json',tiles='bakes/tiles.json'))
    file=DEST/'scene.json'
    file.write_text(json.dumps(sc,indent=2,ensure_ascii=False,allow_nan=False))
    print('Exported',file,len(p),'routes,',len(nodes),'nodes,',len(windows),'sight apertures')
    print(check)
    return sc
if __name__=='__main__':manifest()
