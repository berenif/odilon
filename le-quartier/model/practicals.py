"""Wire the light sources of the assembled Blender timeline.
The web renderer sees their effects in the precomputed lighting layers.
Each room, TV, shop, street fixture and neighbour has a local circuit.
"""
import bpy
import numpy as np
from math import floor
from zlib import crc32
from functools import lru_cache

SHOPS=('bakery','florist','market','cafe')
COLLECTIONS=('01 · Au coin du fournil','03 · Aux lilas','04 · Primeurs','05 · Café des Ormes')

def populate(frames):
    # Same deterministic apartment schedule as voisin() in app/shading.js.
    # The colour of a lit room continues to come from the physical fixture.
    hour=np.asarray([r['air']['hour'] for r in frames])
    day=np.asarray([r['air']['day'] for r in frames])
    late=np.where(hour<3.,hour+24,hour)
    local=np.asarray([r['air']['no'] for r in frames],dtype=np.float32)
    def H(x,y):
        x,y=np.asarray(x,dtype='f'),np.asarray(y,dtype='f')
        a,b,c=[np.mod(z*value,1.) for z,value in [(x,np.float32(.1031)),(y,np.float32(.1030)),(x,np.float32(.0973))]]
        s=a*(b+np.float32(33.33))+b*(c+np.float32(33.33))+c*(a+np.float32(33.33))
        return np.mod(((a+s)+(b+s))*(c+s),1.)
    def ease(a,b,x):
        p=np.clip((x-a)/(b-a),0.,1.)
        return p*p*(3.-2.*p)
    @lru_cache(maxsize=252)
    def schedule(k):
        seed=local+k
        wake=5.5+3.32*H(k,seed)
        bed=21.1+4.153*H(seed,.69*k)
        leave=8.+2.13*H(7.11,k)
        back=16.78+4.02*H(k,23.2)
        am=ease(wake,wake+.05,hour)*(1.-ease(leave,leave+.15,hour))
        pm=ease(back,back+.071,late)*(1.-ease(bed,bed+.059,late))
        return (am+pm)*(.23<=H(seed*.67,3.717*k))*(.4+.56*H(k,.13))*(.94-.77*day)
    return schedule

def bake(sc,frames,add):
    shop={}
    for i,name in enumerate(COLLECTIONS):
        group=bpy.data.collections.get(name)
        if group is not None:
            for ob in group.all_objects:shop[ob.name]=SHOPS[i]
    visitors=populate(frames)
    def home(o,screen=False):
        code=o['homeID']
        idx=(int(code[1])-1)*4+ord(code[2])-65
        return idx*4+(2 if screen else int(o.get('roomID','').endswith('b')))
    @lru_cache(maxsize=None)
    def levels(kind,k):
        if kind=='local':return np.array([r['rooms'][k] for r in frames])
        if kind=='commerce':return np.asarray([r['shops'][SHOPS.index(k)] for r in frames])
        if kind=='rue':return np.asarray([r['lamp'] for r in frames])
        if kind=='voisin':return visitors(k)
        return np.ones(len(frames))
    def select(o,tele=False):
        if o.get('homeID'):return 'local',home(o,tele)
        if o.get('lightRegion','').startswith('ancien-'):
            return 'voisin',1+crc32(o['lightRegion'].encode())%251
        if o.lightgroup=='Rue' or 'lampID' in o:return 'rue',0
        key=o.get('shop',shop.get(o.name))
        if key in SHOPS:return 'commerce',key
        return 'autre',0
    def wire(owner,path,label,signal):
        if np.ptp(signal)>1.e-6:
            add(owner,label,path,0,[(q['frame'],float(v)) for q,v in zip(frames,signal)])
    report=dict(lights={},sources=[],tv=[],shops={k:[] for k in SHOPS})
    copies={}
    for ob in list(sc.objects):
        if ob.type=='LIGHT':
            if ob.lightgroup in ('Soleil','Ciel'):continue
            zone=select(ob)
            if zone[0]=='commerce':report['shops'][zone[1]].append(ob.name)
            nominal=ob.data.energy
            ob.data['designPowerW']=nominal
            ob.data['circuit']=zone[0];ob.data['channel']=str(zone[1])
            signal=levels(*zone)*nominal
            ob.data.energy=float(signal[0])
            wire(ob.data,'energy','Puissance',signal)
            report['lights'][zone[0]]=report['lights'].get(zone[0],0)+1
        elif ob.type in ('MESH','FONT','CURVE'):
            if ob.get('asset') or ob.get('dynamic') in ('actor','vehicle'):continue
            for s in ob.material_slots:
                m=s.material
                if not m or not m.use_nodes:continue
                tv=m.name=='tv' and ' · tv ' in ob.name and 'homeID' in ob
                if not tv and m.pass_index!=9 and m.name!='lettres':continue
                zone=select(ob,tv)
                if zone[0]=='autre':continue
                k=(m.name,zone)
                if k not in copies:
                    copy=m.copy()
                    copy.name=m.name+' · '+zone[0]+' '+str(zone[1])
                    tree=copy.node_tree
                    bs=tree.nodes.get('Principled BSDF')
                    if not bs:continue
                    power=bs.inputs['Emission Strength']
                    if tv:
                        bs.inputs['Emission Color'].default_value=(.196,.421,.767,1.)
                        power.default_value=.629
                        report['tv'].append(ob['homeID'])
                    nominal=power.default_value
                    signal=levels(*zone)*nominal
                    copy['designEmission']=nominal
                    copy['circuit']=zone[0];copy['channel']=str(zone[1])
                    power.default_value=float(signal[0])
                    wire(tree,power.path_from_id('default_value'),'Intensité',signal)
                    report['sources'].append(copy.name)
                    copies[k]=copy
                s.material=copies[k]
    return report

