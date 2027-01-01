"""Close-range inspection of packed meshes against door panels and the roof.

This test follows the closed and moving shell, not the seats, which deform in
real life. Intersect edges of the skinned figure with the authored panels. An
intersection of cloth and hard trim is reported by time, body part and panel.
"""
import argparse, sys
from collections import defaultdict, Counter
from packed import *
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh

def components(car):
    # The upper painted, glazed and metallic surfaces. Do not select the
    # fabric of head rests, shoulder straps, controls, or compressed seats.
    f=car.f
    xyz=car.v[f].mean(axis=1)
    x,y,z=xyz.T
    i=f[:,0]
    paint=car.raw[i,13]
    group=car.raw[i,14]
    metal=np.isin(paint,[8,9])
    glass=car.raw[i,9]==24
    root=group==car.bones.index('Root')
    high=1.42 if car.item['key']=='van' else 1.03
    side=car.item['rig']['width']*.5
    selectors={
       'roof':(0,root&((metal&(z>high))|glass)),
       'wing':(0,root&metal&(y>side-.183)&(z<=high)),
       'door':(car.bones.index('DriverDoor'),group==car.bones.index('DriverDoor'))}
    for name,(index,mask) in selectors.items():
        scene=rtcore_scene.EmbreeScene()
        tri=np.ascontiguousarray(car.v[f[mask]])
        mesh=TriangleMesh(scene,tri)
        yield name,index,scene,mesh,tri

def run(opt):
    db=Packed(base=ROOT/opt.assets)
    data=json.loads(Path(opt.input).read_text())
    output=[]
    for key in ['compact','estate','van']:
        if opt.asset and opt.asset!=key:continue
        car=db.get(key)
        poses=[p for p in data if p['key']==key and p['dt']<1.949 and p['dt']>-1.401][::opt.step]
        human=db.get(poses[0]['body']['key'])
        # Weld identical edges. Keep an index into the posed vertices.
        a=human.f
        pairs=np.concatenate((a[:,[0,1]],a[:,[1,2]],a[:,[0,2]]),0)
        pairs=np.unique(np.sort(pairs,axis=1),axis=0)
        e=human.v[pairs[:,0]]-human.v[pairs[:,1]]
        u,v=pairs[(e**2).sum(1)>opt.minimum**2].T
        colors=human.j[u,0]
        parts=list(components(car))
        hits=defaultdict(list)
        counts=Counter()
        low=car.v[car.mask('Root'),2].min()
        for row in poses:
            carMat=np.float32(row['auto']['pose']).reshape(-1,3,4)
            man=human.posed(row['body']['pose'])
            for name,j,scene,mesh,tri in parts:
                # The authored car parts have rigid transforms.
                M=carMat[j]
                q=(man-M[:,3])@M[:,:3]
                start=q[u]
                d=q[v]-start
                # Embree t lies in [0,1] along the unnormalized edge.
                event=scene.run(np.ascontiguousarray(start),np.ascontiguousarray(d),
                     dists=np.full(len(start),.99999,'f'),output=1)
                ok=(event['primID']>=0)&(event['tfar']>.00001)
                if not ok.any():continue
                region=start[ok]+d[ok]*event['tfar'][ok,None]
                tag=colors[ok]
                for g in np.unique(tag):
                    n=human.bones[g]
                    p=region[tag==g]
                    desc=(name,n,'board' if row['returning'] else 'exit')
                    counts[desc]+=len(p)
                    hits[desc].append([row['dt'],len(p),np.round(p.mean(axis=0),4).tolist()])
        problems=[]
        for (face,g,s),e in sorted(hits.items()):
            worst=max(e,key=lambda r:r[1])
            problems.append(dict(panel=face,body=g,transfer=s,frames=len(e),first=e[0][0],last=e[-1][0],worst=worst))
        print(key,len(poses),'poses',len(u),'test edges. rigid shell low',round(float(low),4),flush=True)
        for k,r in counts.most_common(24):
            e=hits[k]
            print('  ',k,len(e),'frames','%.3f→%.3f'%(e[0][0],e[-1][0]),'at',max(e,key=lambda r:r[1]),flush=True)
        output.append(dict(asset=key,frames=len(poses),edges=len(u),rootZ=float(low),problems=problems))
    Path(opt.out).write_text(json.dumps(output,indent=2)+'\n')
    assert all(not row['problems'] and row['rootZ']>=0 for row in output),'Check shell or door intersection'
if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('input')
    args.add_argument('--out',default='work/shell-report.json')
    args.add_argument('--asset')
    args.add_argument('--assets',type=Path,default=WEB_ASSETS)
    args.add_argument('--step',type=int,default=1)
    args.add_argument('--minimum',type=float,default=.004)
    run(args.parse_args())

