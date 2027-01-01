"""Read Cycles multilayer EXR, denoise with both auxiliary images, output preview."""
import os,sys,math
from pathlib import Path
import numpy as np
from PIL import Image,ImageFilter
import OpenEXR,pyoidn
def read(filename):
    file=OpenEXR.File(str(filename))
    # Blender may store each pass in a separate EXR part.
    return {k.removeprefix('Paris.'):v.pixels for part in file.parts for k,v in part.channels.items()}
def guides(p):
    def get(label):
        if label in p:return np.ascontiguousarray(p[label][:,:,:3],np.float32)
        return np.ascontiguousarray(np.stack([p[label+'.'+k] for k in 'XYZ'],axis=-1),np.float32)
    return dict(albedo=get('Denoising Albedo'),normal=get('Denoising Normal'))
def clean(c,g,force=False):
    c=np.ascontiguousarray(c[:,:,:3],np.float32)
    if not force and np.amax(c)<.00001:return c
    return pyoidn.denoise(c,**g,hdr=True,quality='high')
def develop(v,exposure=1,contrast=1,sat=1):
    x=np.maximum(np.float32(0.),v*exposure)
    # Shoulder above the diffuse white. Preserve shadow chroma.
    x=x*(2.20*x+.125)/(x*(2.06*x+.95)+.175)
    x=np.where(x<.0031308,12.92*x,1.055*np.power(x,1/2.4)-.055)
    avg=x[:,:,0:1]*.2126+x[:,:,1:2]*.7152+x[:,:,2:3]*.0722
    x=avg+(x-avg)*sat
    x=(x-.43)*contrast+.43
    return np.uint8(np.clip(x*255+.5,0,255))
def preview(src,dst):
    p=read(src)
    print('Passes',list(p))
    g=guides(p)
    c=clean(p['Combined'],g)
    print('Linear percentiles',np.percentile(c,[1,5,50,80,95,99,99.9]))
    im=Image.fromarray(develop(c,float(os.environ.get('EV',.86)),float(os.environ.get('CONTRAST',1.045)),float(os.environ.get('SAT',.94))))
    im=im.filter(ImageFilter.UnsharpMask(radius=1.2,percent=38,threshold=2))
    im.save(dst)
if __name__=='__main__':preview(*sys.argv[1:3])

