"""Original neighbourhood portraits, garments and props in the Blender library."""
from atelier import *
from garments import *
from portrait import makeup, face, toned
from habits import headwear, crossbody

COSTUMES={}
def look(key,title,cut,shoe,skin,hair,style,coat,bas,shirt,leather,**details):
    row=dict(key=key,title=title,cut=cut,shoe=shoe,skin=skin,hair=hair,style=style,coat=coat,bas=bas,shirt=shirt,shoe_color=leather)
    row.update(details)
    row.setdefault('female',False)
    row.setdefault('shoulder',.179 if row['female'] else .194)
    row.setdefault('curl',.179)
    row.setdefault('variant',len(COSTUMES)+2)
    row.setdefault('scale',.936 if row['female'] else .99)
    COSTUMES[key]=row

look('thomas','Thomas · cycliste','bomber','sneakers','bf865f','46291d','café',
    '243550','b29674','a1a1a1','ebe6dc',facial='full',curl=.814,both=True,bag='backpack',bag_color='525638',scale=1.)
look('yvette','Yvette · au marché','trench','lowheels','d39d7f','c8b6a8','argent',
    'bf9e7a','a17b60','97372c','35241f',female=True,glasses=True,older=True,curl=.795,bag='handbag',bag_color='bb5c24',scale=.917)

look('paul','Paul · architecte','blazer','oxford','d09a72','634431','poivre',
    '373b42','565354','e6e1d6','46352b',glasses=True,facial='stubble',scale=1.018)
look('ines','Inès · voisine','blouse','loafers','af7955','302021','chignon',
    'dbccad','483f3f','c4b5a2','733e2c',female=True,rolled=True,bag='satchel',bag_color='954c26',scale=.948)
look('emile','Émile · lecteur','veste','loafers','cb9879','988775','poivre',
    '765b46','4e4841','bfaf96','3b2b24',older=True,facial='full',glasses=True,scale=.938)
look('lou','Lou · étudiante','denim','canvas','e0b496','a3693e','queue',
    '52687a','565254','e4d7b4','efe3d5',female=True,bag='backpack',bag_color='955736',scale=.962)
look('karim','Karim · photographe','anoraque','runner','b48059','271c15','casquette',
    '57634f','383a3f','b19465','38312f',hood=True,facial='stubble',bag='backpack',bag_color='2f3035',scale=.978)
look('judith','Judith · libraire','knit','boots','855338','271a16','boucles',
    '904e34','293441','c9b991','382b26',female=True,glasses=True,bag='satchel',bag_color='63513d',scale=.918)
look('lea','Léa · promenade','sweater','sneakers','cf9071','694131','carré',
    '52635d','cdc1aa','ac8e61','eae2d4',female=True,scale=.935)
look('nino','Nino · après l’école','bomber','runner','c78b62','40291f','mèche',
    'b76b37','36435a','c9bfb1','d3c4ad',child=True,hood=True,bag='backpack',bag_color='344c65',scale=.714)
look('mariam','Mariam · promenade','robe','loafers','714332','201715','tresse',
    '86794e','724a39','523b31','663b2b',female=True,rolled=True,scale=.967)
look('alban','Alban · étudiant','polo','canvas','714634','211710','brosse',
    'c7b9a5','53605c','a29988','dad5c7',rolled=True,shorts=True,scale=1.049)
look('lise','Lise · au parc','mac','boots','d7a984','a47c51','brume',
    '675445','866749','913c39','443934',female=True,older=True,scale=.924)
look('oscar','Oscar · hiver','parka','boots','c18863','4f3424','café',
    '434846','29394c','6f382f','463429',beanie=True,scarf=True,facial='full',scale=1.005)
look('marie','Marie · vélo','denim','canvas','cf916e','502e21','chignon',
    '626f7b','3e3734','cbbc9a','dfdccc',female=True,curl=.823,both=True,bag='backpack',bag_color='7c492e',scale=.986)
look('marcel','Marcel · scooter','bomber','boots','bc7b5c','352019','casque',
    '49352a','363b49','5a5756','33241f',curl=.803,both=True,scale=1.)
look('baker','Antoine · boulanger','polo','loafers','be835f','473125','chef',
    'e4d9c8','444347','bba789','413937',rolled=True,facial='stubble',apron='pétrin',scale=.987)
look('florist','Samira · fleuriste','blouse','boots','aa7052','392316','chignon',
    'd6b095','42473c','606951','523328',female=True,rolled=True,apron='plantes',scale=.931)
look('grocer','Manuel · primeurs','polo','sneakers','b77e56','44291e','brosse',
    '6c5945','30383c','717055','534539',rolled=True,apron='produits',glasses=True,scale=.961)
look('server','Anna · serveuse','blouse','loafers','ca9170','724737','queue',
    'e6d9c9','3b3531','3a2f28','2f2520',female=True,rolled=True,apron='service',scale=.929)
look('driver','Souleymane · livraison','jersey','runner','885136','22180f','casquette',
    '354459','504f4c','d5a467','5a4537',rolled=True,facial='stubble',scale=1.042)

# A separate fitted base for each occupant of the sixteen flats, a second
# schoolchild and a few outerwear options for the cooler months.
look('gabriel','Gabriel · compositeur','knit','loafers','c89272','39251e','café',
    'c7b7a0','524e42','2e3b4e','623824',stripe=1,facial='stubble',scale=1.023,girth=1.043)
look('rachel','Rachel · relieuse','sweater','loafers','895539','251e19','boucles',
    '533540','5b6470','d9c4a0','482b20',female=True,buttons=True,glasses=True,scale=.99)
look('jun','Jun · urbaniste','polo','sneakers','cf936b','201814','mèche',
    '6d7164','364859','e4ded1','bab1a7',rolled=True,glasses=True,scale=.953,girth=.917)
look('lucie','Lucie · traductrice','blouse','canvas','d0a589','5b3e31','velours',
    'ae7354','454143','baa490','d1cab8',female=True,rolled=True,scale=.981,girth=.945)
look('david','David · ingénieur','knit','oxford','8c4d2e','241a17','brosse',
    '5c675e','936d4f','ccc0a7','463125',facial='full',buttons=True,scale=1.061,girth=1.167)
look('blanche','Blanche · couturière','knit','lowheels','dfb18a','a09284','brume',
    '6e3a32','39383d','c2a277','362221',female=True,buttons=True,older=True,scale=.892,girth=1.12)
look('adrien','Adrien · ébéniste','polo','boots','c49069','794527','café',
    '4f6173','565552','b7c8c0','483327',rolled=True,facial='ginger',scale=.995,girth=1.076)
look('rose','Rose · professeure','robe','loafers','bd8257','42241a','queue',
    '546771','a67757','50342c','5a3f34',female=True,glasses=True,scale=.932,girth=1.037)
look('nora','Nora · créatrice textile','sweater','canvas','b8734c','201815','chignon',
    '213342','876f55','d7c4a4','ded2be',female=True,stripe=2,scale=.955,girth=.96)
look('leon','Léon · luthier','veste','loafers','d19974','b5a895','poivre',
    '57554f','423932','e2c99e','774835',older=True,glasses=True,scale=.903,girth=1.07)
look('claire','Claire · architecte','polo','canvas','dca580','b68b53','tresse',
    'f2eadc','465a64','665847','cebfaa',female=True,rolled=True,scale=.974,girth=.922)
look('iris','Iris · au square','denim','sneakers','a76c47','38201c','queue',
    '665777','6d7291','e9d8bd','be8676',female=True,child=True,scale=.686,bag='backpack',bag_color='9b6954')
look('solange','Solange · hiver','parka','boots','7a4836','2c211b','carré',
    '694943','62605c','a58a58','483627',female=True,scarf=True,scale=.971)
look('jules','Jules · hiver','veste','oxford','ca976d','493422','café',
    '373337','515361','773c39','44372e',facial='stubble',scarf=True,glasses=True,scale=1.039)

# Afternoon teams arrive on foot and take over the same work stations.
look('louise','Louise · au fournil','blouse','loafers','c48561','593421','tresse',
    'ddd3c1','3e3940','9c7357','43352c',female=True,rolled=True,apron='pétrin',scale=.948)
look('malik','Malik · artisan fleuriste','polo','boots','935a39','251c16','brosse',
    '84939a','393632','485c44','493928',rolled=True,apron='plantes',facial='stubble',scale=.973)
look('alice','Alice · marchande de fruits','blouse','canvas','d1a17f','795341','carré',
    'ad805f','294044','555f4a','9c856f',female=True,glasses=True,rolled=True,apron='produits',scale=.944)
look('luc','Luc · garçon de café','polo','oxford','bf8567','443329','poivre',
    'e7e1d3','39363a','3a2f28','272020',rolled=True,facial='stubble',apron='service',scale=1.006)

def dyes(ward):
    d=Dye(ward['title'])
    makeup(d,ward['skin'],ward['hair'],ward.get('older',False))
    d.add('coat',ward['coat'],swatch=8)
    d.add('hem',toned(ward['coat'],.715),swatch=9)
    d.add('edge',toned(ward['coat'],1.092),swatch=10)
    d.add('bas',ward['bas'],swatch=11)
    d.add('ourlet',toned(ward['bas'],.783),swatch=12)
    d.add('accent',ward['shirt'],swatch=13)
    d.add('shoes',ward['shoe_color'],r=.379 if ward['shoe'] not in ('canvas','sneakers') else .61,swatch=14,cloth=False)
    m=ward.get('bag_color','794321')
    d.add('sac',m,r=.591 if ward.get('bag')=='backpack' else .406,cloth=ward.get('bag')=='backpack')
    d.add('sangle',toned(m,.627),r=.531,cloth=False)
    d.add('grosgrain',toned(m,1.21),r=.472,cloth=False)
    return d

def character(key,path='07 · Habitants/Atelier'):
    ward=COSTUMES[key]
    d=dyes(ward)
    with Atelier(key,ward['title'],path) as o:
        with o.group('Head'):
            face(d,ward['style'],ward['female'],ward['variant'],ward.get('facial','none'),ward.get('glasses',False))
            headwear(d,ward)
        legs(o,d,ward)
        torso(o,d,ward)
        with o.group('Chest'):
            if ward.get('bag')=='backpack':backpack(d,ward)
        if ward.get('bag')=='satchel':
            with o.group(shirt_weight):crossbody(d,ward)
        if ward.get('bag')=='handbag':
            with o.group('Bag.R'),local((.006,-ward['shoulder']+.022,.792)):
                handbag(d)
    if 'girth' in ward:
        # Keep the skeleton, hands and feet fixed while varying torso depth.
        data=o.obj.data
        coords=np.empty((len(data.vertices),3),np.float32)
        data.vertices.foreach_get('co',coords.ravel())
        z=coords[:,2]
        factor=np.interp(z,[.58,.953,1.169,1.334,1.517],[0,.41,1.,.823,0])
        # At rest a hand hangs beside the widest part of the hips. Never
        # expand a grip, a wrist or a bare forearm with the waistband.
        fixed={g.index for g in o.obj.vertex_groups if g.name.startswith(
            ('Radius.','Carpal.','Lower.','Hand.','Thumb.','Fold'))}
        mask=np.fromiter((any(g.group in fixed for g in v.groups) for v in data.vertices),
                         bool,count=len(data.vertices))
        factor[mask]=0.
        coords[:,0]*=1+(ward['girth']-1)*factor
        data.vertices.foreach_set('co',coords.ravel())
        data.update()
    if ward.get('child'):
        # Shorter legs, a higher head-to-height ratio and smaller shoulders.
        # The identical change to joint centres is applied when exporting.
        data=o.obj.data
        coords=np.empty((len(data.vertices),3),np.float32)
        data.vertices.foreach_get('co',coords.ravel())
        data.vertices.foreach_set('co',child_shape(coords).ravel())
        data.update()
    return o.obj,ward

def child_shape(points):
    v=np.asarray(points,dtype=np.float32).reshape(-1,3).copy()
    z=v[:,2].copy()
    v[:,2]=np.where(z<.988,z*.938,np.where(z<1.516,z-.06126,1.45474+(z-1.516)*1.215))
    v[:,0]*=np.interp(z,[1.483,1.556],[.971,1.19])
    v[:,1]*=np.interp(z,[1.483,1.556],[.965,1.19])
    return v

def display(key,p,yaw,scale=1.):
    # Neutral wardrobe fitting only, with a little room under each arm.
    from mathutils import Matrix
    with local(p,yaw):
        ob,ward=character(key)
        size=ward['scale']*scale
        ob.scale=(size,)*3
        me=ob.data
        names=[q.name for q in ob.vertex_groups]
        coords=np.empty((len(me.vertices),3),np.float32)
        me.vertices.foreach_get('co',coords.ravel())
        for s in (-1,1):
            limb=['Upper'+sign(s),'Lower'+sign(s),'Hand'+sign(s),'Bag'+sign(s)]
            v=np.asarray([sum(g.weight for g in vert.groups if names[g.group] in limb) for vert in me.vertices])
            coords[:,1]+=s*v*np.maximum(0,(1.47-np.maximum(.786,coords[:,2])))*(.251 if ward.get('bag')=='handbag' and s<0 else .118)
            coords[:,0]+=v*np.maximum(0,1.16-np.maximum(.812,coords[:,2]))*.133
        me.vertices.foreach_set('co',coords.ravel())
        me.update()
    return ob

def stage(scene):
    if scene=='neighbours':
        for i,k in enumerate(list(COSTUMES)[21:]):
            display(k,((i%7-3)*.794,(i//7-.5)*3.652,0),-1.026 if i%2==0 else -2.104)
        return (0,0,.898),(.0,-1.,.749),6.137
    if scene=='cast':
        keys=list(COSTUMES.keys())[:21]
        for i,k in enumerate(keys):
            display(k,((i%7-3)*.794,(i//7-1)*3.652,0),-1.06 if i%2==0 else -2.141)
        return (0,0,.898),(.0,-1.,.749),6.137
    if scene=='fitting':
        for i,k in enumerate(['thomas','yvette','thomas','yvette']):
            display(k,((i-1.5)*.828,0,0),[-1.061,-1.993,2.447,.996][i])
        return (0,0,.924),(.0,-1.,.181),3.49
    if scene=='shoes':
        for i,k in enumerate(['florist','alban','oscar','lise']):
            display(k,((i-1.5)*.564,0,0),[-.832,-1.933,2.447,-2.636][i])
        return (0,0,.231),(.0,-1.,.232),2.271
    if scene=='handbag':
        display('yvette',(0,0,0),.784)
        return (.11,0,1.012),(.0,-1.,.34),1.142
    if scene=='paris':
        display('thomas',(-.443,0,0),-1.016)
        display('yvette',(.443,0,0),.786)
        return (0,0,1.014),(.0,-1.,.707),2.22
    if scene=='dog':
        from company import dog
        with local((0,0,0),-.739):dog('08 · Mobilité')
        return (.013,0,.291),(0.,-1.,.336),1.284
    if scene=='mobility':
        from company import dog,stroller
        from mobility import scooter
        path='08 · Mobilité'
        with local((-.743,.286,0),-.331):scooter(path)
        with local((-1.326,-.631,0),-.33):stroller(path)
        with local((.958,-.691,0),-2.292):dog(path)
        return (-.109,0,.594),(.0,-1.,.52),4.153
    if scene=='cycle':
        from mobility import cycle_stage
        return cycle_stage()
    from vehicles import vehicle_stage
    return vehicle_stage(scene)

