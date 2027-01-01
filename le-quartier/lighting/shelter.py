"""Pair of metric shelter maps from evaluated Blender geometry.

Storage order follows X increasing across a row and Y increasing upwards.
Channel zero is the highest surface except foliage. Channel one is the
highest leaf. A value of zero means no intersection.
"""
from atlas import Model,source,gzip_save
import numpy as np
from pathlib import Path
import hashlib,json
ROOT=Path(__file__).absolute().parents[1]
def main():
    data=ROOT/'assets/bakes'
    data.mkdir(parents=True,exist_ok=True)
    t,k,meta=source()
    width=1536
    centres=(np.arange(width,dtype='f')+.5)*(89/width)-46.
    h=np.zeros((width,width,2),'<u2')
    for ch,mask in enumerate((k[:,0]!=6,k[:,0]==6)):
        tree=Model(t,k,mask)
        for j in range(0,width,96):
            xx,yy=np.meshgrid(centres,centres[j:j+96])
            p=np.stack((xx,yy,np.full_like(xx,46.)),axis=-1).reshape(-1,3)
            d=np.zeros_like(p)
            d[:,2]=-1.
            res=tree.scene.run(p,d,output=1)
            v=np.where(res['primID']>=0,46.-res['tfar']+1.,0.)
            h[j:j+96,:,ch]=np.rint(v*1000.).clip(0,65535).astype('u2').reshape(xx.shape)
        del tree
    path=data/'shelter.gz'
    gzip_save(path,h)
    def ceiling(p):
        a,b=((np.array(p)+46.)*width/89).astype(int)
        return [None if not x else round(x/1000.-1.,3) for x in h[b,a]]
    samples={name:dict(p=p,z=ceiling(p)) for name,p in (
        ('bakery',[1.1,1.1]),('threshold',[-.172,-.172]),('beyond valance',[-.32,-.32]),('crossing',[1.85,-10.25]),
        ('pavement',[1.05,-4.57]),('flower shop',[12.72,1.024]),('cafe',[-16.4,6.17]))}
    print(samples)
    assert samples['bakery']['z'][0]>11
    assert abs(samples['crossing']['z'][0]+.125)<.013
    assert 3.92<samples['threshold']['z'][0]<4.1
    assert samples['beyond valance']['z'][0]<.061
    info=dict(width=width,metresPerCell=89/width,origin=[-46,-46],range=[89,89],
       passes=['stone, wood, glass, canvas and paving','vegetation'],rays=2*width**2,
       encoding='RG16UI in mm above z = -1 m, 0 for no sample',samples=samples,
       sha256=hashlib.sha256(path.read_bytes()).hexdigest(),bytes=path.stat().st_size)
    (ROOT/'review/03-light/shelter.json').write_text(json.dumps(info,indent=2,ensure_ascii=False)+'\n')
if __name__=='__main__':main()

