"""Decode and evaluate the same packed weighted vertices read by WebGL."""
import gzip, json
from pathlib import Path
import numpy as np
ROOT=Path(__file__).absolute().parents[1]
WEB_ASSETS=ROOT.parent/'docs/le-quartier/assets'
class Packed:
    def __init__(self,name='actors',base=WEB_ASSETS):
        self.index=json.loads((base/(name+'.json')).read_text())
        self.packet=gzip.decompress((base/(name+'.gz')).read_bytes()) if 'compression' in self.index else (
            (base/(name+'.vertices')).read_bytes()+(base/(name+'.indices')).read_bytes())
        self.raw=np.frombuffer(self.packet,np.uint8,count=self.index['vertexCount']*20).reshape(-1,20)
        self.indexes=np.frombuffer(self.packet,'<u4',offset=self.raw.size)
        self.cache={}
    def get(self,key):
        if key not in self.cache:
            item=next(m for m in self.index['meshes'] if m['key']==key)
            self.cache[key]=Mesh(self,item)
            if item.get('lowOf'):
                self.cache[key].bones=self.get(item['lowOf']).bones
        return self.cache[key]
class Mesh:
    def __init__(self,src,d):
        self.item=d
        i=d['first']; a=src.raw[i:i+d['vertices']]
        self.raw=a
        self.v=a[:,:6].copy().view('<i2').astype('f')/src.index['unitsPerMetre']
        self.f=(src.indexes[d['start']:d['start']+d['count']]-i).reshape(-1,3)
        self.bones=d.get('rig',{}).get('joints',['Root'])
        self.j=a[:,14:16]
        self.w=a[:,16].astype('f')[:,None]/255.
        self.p=np.column_stack((self.v,np.ones(len(self.v),'f')))
    def mask(self,*bones):
        match=[self.bones.index(k) for k in bones]
        for k in bones:
            if k.startswith('Hand.'):
                match.extend(i for i,name in enumerate(self.bones)
                    if name.startswith(('Fold','Thumb','Carpal')) and name.endswith(k[-2:]))
            if k.startswith('Lower.') and 'Radius'+k[-2:] in self.bones:
                match.append(self.bones.index('Radius'+k[-2:]))
        return np.isin(self.j[:,0],match)
    def posed(self,matrix,mask=slice(None)):
        mat=np.asarray(matrix,dtype='f').reshape(-1,3,4)
        w=self.w[mask]
        j=self.j[mask]
        p=self.p[mask]
        def xform(i):
            return np.einsum('ijk,ik->ij',mat[j[:,i]],p)
        return xform(0)*(1.-w)+xform(1)*w

