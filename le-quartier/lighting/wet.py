"""Mirror the orthographic direction off each rain receiver into the actual mesh.
At runtime the hit can be reprojected vertically into the current lit atlas.
"""
from atlas import *
def wet():
    dep=load('depth');code=load('semantic');norm=load('normal')
    h,w=dep.shape
    tri,tag,_=source()
    reflector=Model(tri,tag,tag[:,0]!=5)
    result=array('mirror','f4',(h,w));result[:]=0.
    hits=rays=0
    v=-np.float32(B);v[2]=-v[2]
    for a,b in slices(h,96):
        mask=(norm[a:b,:,2]>.955)&np.isin(code[a:b,:,0],[2,3,8])
        if not mask.any():continue
        pos=orthographic(w,h,a,b)[mask.ravel()]-np.float32(B)*dep[a:b][mask][:,None]
        gl=pos[:,2]<.052
        pos=pos[gl]
        rays+=len(pos)
        pos[:,2]+=.0098
        forward=np.empty_like(pos);forward[:]=v
        report=reflector.scene.run(pos,forward,output=1)
        dist=report['tfar']
        valid=(report['primID']>=0)&(dist>0)&(dist<36)
        values=np.zeros(len(gl),np.float32)
        values[gl]=np.where(valid,dist,36.)
        hits+=np.count_nonzero(valid)
        result[a:b][mask]=values
    print('Wet ground',rays,'rays',hits,'in-range hits')
    sample=pick(result,1600,900)
    im=Image.fromarray(np.uint8(255*np.sqrt(np.clip(sample/36.,0,1))))
    im.save(ROOT/'review/03-light/masks/mirror.png')
    (CACHE/'mirror.json').write_text(json.dumps({'samples':int(rays),'hits':int(hits),'direction':v.tolist(),'maxDistance':36,'uvYperMetre':float(np.dot(U,v)/(EXPAND*HEIGHT))},indent=2))
if __name__=='__main__':
    wet()
    for w,tag in [(3200,''),(1600,'-s')]:pack_maps(w,tag)
