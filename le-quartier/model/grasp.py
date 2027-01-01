"""Fingers bent around a narrow carry handle.

The neutral model already has a little flexion in each digit. The four
fingers share four additional phalangeal bands. Their centreline changes
from the individual resting arc into a loose hook. The opposed thumb has
a separate joint. A 3x4 transform at each band lets the armature and the
browser use the very same two weights, even on the lightweight mesh.
"""
from math import sin,cos

def flexible(ward):
    return not (ward.get('both') or ward.get('child') or ward.get('bag')=='handbag')

def scale(ward):
    return (.831,.931) if ward.get('female') else (.897,1.)

def names(side):
    t='.L' if side>0 else '.R'
    return ['Hand'+t]+['Fold%d%s'%(k,t) for k in range(1,5)]+['Thumb'+t]

def ease(x):
    x=min(1.,max(0.,x))
    return x*x*(3-2*x)

# Arc lengths along the uncurled fingers from the metacarpal heads.
BANDS=(.0,.0265,.0525,.0765,.101)
def paint(ward,s,source):
    size,g=scale(ward)
    keys=names(s)
    out=[]
    for x,y,z in source:
        x,y,z=map(float,(x,y,z))
        t=-z-.096
        if ward.get('rolled') and z>-.028:
            # Follow the bend at the wrist and the full pronation of the
            # hand along both bones of the forearm, under a turned cuff.
            tag=keys[0][-2:]
            carpal='Carpal'+tag
            if z<0.:out.append((keys[0],carpal,ease((z+.028)/.028)))
            else:out.append((carpal,'Radius'+tag,ease(z/.024)))
        elif z>-.023:
            out.append((keys[0],'Lower'+keys[0][-2:],ease((.89+z*size-.871)/.045)))
        elif x>.0603:
            thumb=ease((x-.0603)/.0041)*ease((-z-.037)/.054)
            out.append((keys[0],keys[-1],thumb))
        elif t<=0:
            out.append(keys[0])
        else:
            i=next((k for k in range(1,4) if BANDS[k]>t),4)
            out.append((keys[i-1],keys[i],(t-BANDS[i-1])/(BANDS[i]-BANDS[i-1])))
    return out

def flexion(ward,s,wrist):
    size,g=scale(ward)
    keys=names(s)
    curvature=6.9+27.1*(ward['curl'] if s<0 else .093)
    radius=.0308
    def absolute(x,y,z):
        return [wrist[0]+x*size,wrist[1]-s*y*size,wrist[2]+z*size]
    for i,t in enumerate(BANDS[1:],1):
        a=t*curvature
        b=t/radius
        old=.003+.0094*ease(t/.106)
        start=absolute(.006,old+(1-cos(a))/curvature,-.096-sin(a)/curvature)
        # Very slightly gather the outer phalanges below the handle.
        end=absolute(.006,.0322*g/size-radius*cos(b),-.0868*g/size-radius*sin(b))
        yield keys[i],start,end,[.0,.0,-s*(b-a)]
    start=absolute(.078,.025,-.091)
    end=absolute(.054,.047,-.073)
    yield keys[5],start,end,[s*.494,1.176,.0]

