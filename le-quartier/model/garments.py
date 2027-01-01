"""Fitted street clothing. Profiles and tailoring dimensions in metres."""
from atelier import *
from portrait import hand,toned

def stitch(pts,width,m,loop=False):
    if loop:pts=list(pts)+[pts[0]]
    seam(pts,width,m,n=5)
def shoe(side,d,kind='sneakers'):
    heel=kind in ('lowheels','loafers','boots')
    trainer=kind in ('sneakers','runner','canvas')
    matte=kind in ('boots','oxford','loafers')
    body=d['shoes']
    edge='sole · heel' if not trainer else 'sole · pale'
    y=.096*side
    # The heel is slightly narrower than the ball of the foot. The medial
    # edge has an instep hollow. Local +X is the toe and +Y is the left foot.
    contour=[(-.076,0),(-.072,-.021),(-.06,-.035),(-.034,-.04),(.001,-.04),
        (.032,-.039),(.061,-.041),(.099,-.051),(.126,-.056),(.157,-.054),
        (.189,-.044),(.209,-.029),(.218,-.008),(.216,.012),(.205,.033),
        (.185,.047),(.16,.055),(.12,.054),(.086,.048),(.043,.047),
        (-.009,.045),(-.049,.039),(-.066,.03),(-.074,.016)]
    if side<0:contour=[(x,-b) for x,b in reversed(contour)]
    scale=.916 if kind=='lowheels' else .941 if heel else .969
    def shape(amplitude,shift,w,z0,toe,arch):
        ring=[]
        for x,b in contour:
            h=ramp(.169,.219,x)*toe+.004*ramp(-.046,-.074,x)
            if heel:h+=arch*(1.-ramp(.024,.121,x))
            ring.append((scale*(x*amplitude+shift),y+b*scale*w,z0+h))
        return ring
    arch=.02 if kind=='lowheels' else .009 if heel else 0
    z=.025 if not heel else .015
    rings0=[shape(.977,.001,.922,.0017,.017,arch),
        shape(1.,0,1,.0055,.0157,arch),shape(1.002,-.0006,1.016,z-.003,.014,arch),
        shape(.993,.0005,.987,z,.014,arch)]
    loft(rings0,edge)
    stitch(rings0[1],.0018,'sole · dirt',True)
    if trainer:
        band=shape(1.,-.0005,1.013,z-.008,.014,arch)
        stitch(band,.0016,'pale · lacet',True)
        # A rubbed strip along the raised edge of the rubber, strongest at
        # heel and forefoot. Tiny chips stop below the foxing tape.
        for j,(a,b) in enumerate(zip(rings0[1],rings0[1][1:]+rings0[1][:1])):
            mid=.5*(a[0]+b[0])
            scuff=max(ramp(.012,-.041,mid),ramp(.102,.181,mid))
            if scuff<.09:continue
            u,v=rings0[2][j],rings0[2][(j+1)%len(rings0[2])]
            def outer(p,t,f):
                A=tuple(k+f*(l-k) for k,l in zip(p,t))
                return (A[0]+.008*(A[0]-.06),y+1.018*(A[1]-y),A[2])
            def height(i):return .047+scuff*(.202+.074*sin(i*8.01+side*2.7)+.101*cos(i*4.49))
            h0=height(j);h1=height((j+1)%len(rings0[1]))
            quad(outer(a,u,.04),outer(b,v,.04),outer(b,v,h1),outer(a,u,h0),'gomme · usure')
            if sin(j*3.227+side)>-.084:
                for k in range(2):
                    t=.37+k*.39
                    p=outer(a,u,h0+k*.113);q=outer(b,v,h1+k*.132)
                    m=tuple(g+t*(h-g) for g,h in zip(p,q))
                    n=tuple(g+(t+.174)*(h-g) for g,h in zip(p,q))
                    stitch([m,n],.00084,'gomme · poussière')
    if heel:
        oval((-.028,y,(arch+z)*.5),(.069,.067,arch+z-.002),'sole · heel',.381,14,6)
    crown=[shape(.99,0,.982,z,.014,arch),shape(.982,.0005,.961,z+.013,.0093,arch),
      shape(.922,.003,.932,z+.029,-.004,arch*.783)]
    for fac in (0.,.49,.806,1.):
        sec=[]
        for x,b in contour:
            fwd=ramp(.037,.184,x)
            X=x-(.014+.129*fac)*ramp(-.022,.215,x)+.018*fac*ramp(-.019,-.075,x)
            archZ=.026 if heel else 0.
            pheight=.065+.053*(1.-fwd)+.021*ramp(.043,-.043,x)
            Z=(z+.037+(1.-fwd)*.015+archZ*.18)*(1.-fac)+pheight*fac
            if heel:Z-=fac*(.036 if kind=='lowheels' else .018)
            sec.append((X*scale,y+b*scale*(.917-.138*fac),Z))
        crown.append(sec)
    # Full upper, heel counter and topline.
    loft(crown,body,False)
    loft([crown[-1],shape(.272,-.021,.693,.091 if not heel else .065,-.001,0)],body,True)
    stitch(crown[-1],.003,'sole · pale' if trainer else body if heel else d['edge'],True)
    if kind=='lowheels':
        # The dark facing rolls into the throat rather than piping the edge
        # of a light stocking. It conceals the liner when the foot flexes.
        ring=shape(.272,-.021,.693,.065,-.001,0)
        stitch(ring,.0028,'sole · heel',True)
        stitch(crown[-2],.00177,body,True)
    if trainer or kind=='oxford':
        tongue='pale · lacet' if kind in ('sneakers','canvas') else body
        for k in range(5):
            x=.043+.0147*k;zz=.124-.0106*k
            if kind=='oxford':zz-=.0061
            r=.0174+.0016*k
            tube([(x-.004,y-r,zz-.004),(x,y,zz+.0034),(x+.002,y+r,zz-.006)],.0024,tongue,5)
            if k<4:tube([(x+.002,y+r,zz-.006),(x+.008,y,zz+.001),(x+.013,y-r,zz-.011)],.00169,tongue,5)
        for s in (-1,1):
            seam([(.036,y+s*.016,.124),(.071,y+s*.021,.108),(.124,y+s*.031,.062)],.0023,tongue)
            round_trail([(-.057,y+s*.025,.103),(-.01,y+s*.042,.072),(.055,y+s*.043,.054),(.112,y+s*.052,.053)],.0021,edge,5,2)
            if kind=='runner':
                oval((.044,y+s*.041,.061),(.084,.007,.026),d['accent'],.72,10,5)
    elif kind=='lowheels':
        oval((.101,y,.069),(.024,.079,.014),body,.4,14,5)
        box((.103,y,.078),(.014,.028,.007),'cuivre jaune')
def bootleg(d,y,side):
    # Flexible boot upper follows the lower leg rather than the rotating toe.
    rows=rings([(.057,.004,y,.047,.042),(.077,.002,y,.057,.048),
        (.107,-.004,y,.057,.048),(.118,-.003,y,.054,.047),
        (.139,-.006,y,.059,.051),(.155,-.008,y,.054,.049),
        (.182,-.011,y,.056,.052),(.21,-.013,y,.06,.053),
        (.222,-.014,y,.062,.054),(.224,-.014,y,.059,.053)],d['shoes'],20,.955)
    stitch(rows[-1],.002,d['shoes'],True)
    stitch([r[5*side] for r in rows[2:-1]],.00145,'sole · heel')
    seam([(-.07,y,.192),(-.079,y,.236),(-.074,y,.247),(-.069,y,.207)],.0052,d['shoes'],6)
    box((-.009,y+side*.053,.203),(.009,.005,.021),'cuivre jaune')
def refine(profile,base,limit,pitch):
    """Densify a section profile without changing its cut."""
    result=[profile[0]]
    for a,b in zip(profile,profile[1:]):
        n=max(1,int(math.ceil((b[0]-a[0])/pitch))) if a[0]<limit and b[0]>base else 1
        for j in range(1,n):result.append(tuple(x+(y-x)*j/n for x,y in zip(a,b)))
        result.append(b)
    return result
def legs(o,d,ward):
    skinny=ward['cut'] in ('blouse','trench','mac','dress')
    feminine=ward['female']
    wool=ward['cut'] in ('trench','mac','robe')
    tailored=ward['cut'] in ('veste','blazer')
    shorts=ward.get('shorts',False)
    boot=ward['shoe']=='boots'
    for s in (-1,1):
        suffix=sign(s)
        y=.096*s
        def weight(p,suffix=suffix):
            x,v,z=p
            if tailored and z>.601:
                # Ease into the turned waistband in two stages. The first
                # folds follow the inside leg, then the back of the jacket.
                if z<.757:
                    return ('Thigh'+suffix,'Tail'+suffix,(z-.601)/.156)
                t=min(1.,(z-.757)/.051)
                return ('Tail.R','Tail.L',t*ramp(-.134,.134,v)+(1-t)*float(suffix=='.L'))
            if z>=.897:return ('Thigh'+suffix,'Hips',ramp(.897,1.014,z))
            return ('Shin'+suffix,'Thigh'+suffix,ramp(.459,.602,z+.015*math.tanh(x*18)))
        with o.group('Foot'+suffix):
            shoe(s,d,ward['shoe'])
        with o.group('Shin'+suffix):
            m='sole · pale' if ward['shoe'] in ('sneakers','canvas') else 'sole · dirt'
            if wool:m=d['bas']
            if boot:
                bootleg(d,y,s)
            elif shorts:
                upper=rings([(.052,-.007,y,.044,.032),(.088,-.003,y,.046,.04),(.131,-.009,y,.046,.038),
                    (.181,-.012,y,.047,.04),(.188,-.013,y,.05,.043),(.219,-.014,y,.051,.044),(.224,-.014,y,.049,.043)],m,20,.96)
                for k in (4,5):stitch(upper[k],.0016,'pale · lacet',True)
            elif not wool:
                rings([(.052,-.007,y,.044,.032),(.088,-.003,y,.043,.039),(.131,-.009,y,.042,.034),(.188,-.011,y,.041,.035),(.224,-.014,y,.046,.039)],m,16,.91)
        if wool or shorts:
            m=d['bas'] if wool else d['teint']
            def stockings(p,t=suffix,fn=weight):
                if p[2]<.152:return ('Foot'+t,'Shin'+t,ramp(.054,.151,p[2]))
                return fn(p)
            with o.group(stockings if wool and not boot else weight):
                taper=[(.048,-.002,y,.035,.03),(.086,-.005,y,.035,.029)] if wool and not boot else []
                rings(taper+[(.117,-.007,y,.036,.03),(.194,-.013,y,.038,.033),(.246,-.016,y,.045,.04),
                    (.314,-.019,y,.057,.046),(.366,-.018,y,.065,.053),(.405,-.016,y,.065,.052),
                    (.469,-.006,y,.052,.044),(.51,.004,y,.052,.046),(.558,.007,y,.057,.054),
                    (.635,0,y,.072,.062),(.741,-.004,y,.082,.068),(.814,-.006,y,.086,.073)],m,18,.925)
        if wool:continue
        with o.group(weight):
            profile=[
                (.121,.0,.064,.053),(.14,.004,.065,.055),(.163,-.004,.063,.052),
                (.187,-.007,.056,.055),(.195,-.009,.065,.053),(.223,-.014,.06,.052),
                (.327,-.014,.072,.058),(.396,-.009,.074,.061),
                (.459,-.002,.066,.059),(.478,.001,.073,.064),
                (.493,.005,.071,.061),(.522,.007,.07,.061),
                (.55,.011,.073,.065),(.577,.008,.068,.064),(.599,.009,.071,.066),
                (.646,.011,.079,.072),(.713,.006,.09,.078),(.791,-.003,.104,.085),
                (.858,-.002,.115,.089),(.916,-.005,.114,.089),(.98,-.002,.109,.083),(1.024,-.006,.095,.08)]
            if tailored:
                profile=refine(profile[:-4]+[(.829,-.002,.111,.084)],.598,.81,.016)
            if boot:
                profile=[(.168,-.011,.043,.038),(.209,-.013,.044,.038),
                         (.233,-.014,.046,.039),(.246,-.014,.061,.052),
                         (.274,-.015,.057,.051)]+[row for row in profile if row[0]>.305]
            if shorts:
                profile=[(.569,.008,.096,.086),(.592,.008,.096,.089)]+[row for row in profile if row[0]>.696]
            pedalling=ward['key'] in ('thomas','marie')
            if pedalling:
                # Close-spaced bias folds radiate from the hollow of the knee.
                profile=refine(profile,.431,.657,.0075)
            size=.877 if skinny else .952 if feminine else 1.01
            def crease(p,i,a,z,row):
                x,v,h=p
                fold=.0038*sin(5.1*a+z*28.5+1.79*s)+.0017*cos(a*3+z*18.31)
                fold+=.0046*math.cos(3*a+21*z)*ramp(.716,.798,z)
                if pedalling:
                    vfold=ramp(.94,-.53,cos(a))
                    pos=z-.542+.042*s*sin(a)+.013*sin(2*a+.524)
                    fold+=vfold*ramp(.123,.041,abs(z-.534))*(.0047*sin(pos*143)+.0029*cos(pos*238+.768*s))
                    fold+=.0031*sin((z-.504-.029*cos(a))*135+s*1.214)*ramp(.13,.01,abs(z-.616))
                amount=.016*ramp(.074,.006,abs(z-.534))+.012*ramp(.27,.161,z)+.011*ramp(.783,.893,z)
                x+=fold*cos(a);v+=fold*sin(a)
                if tailored:
                    taper=ramp(.709,.812,z)
                    liner=ramp(.699,.821,z)
                    x=x*(1-.128*taper)*(1-.264*liner)-.013*ramp(.691,.769,z)
                    v=v*(1-.094*taper)*(1-.132*liner)
                    amount*=1-ramp(.775,.827,z)
                return (x,v,h+amount*sin(2*a+z*21+1.74*s))
            sections=rings([(z,x,y*min(1.,1-.231*ramp(.826,.938,z)),rx*size,ry*size) for z,x,rx,ry in profile],d['bas'],20,.892,crease)
            seam([a[5 if s>0 else 15] for a in sections],.0014,d['ourlet'])
            seam(sections[0],.0016,d['ourlet'],6,True)
            if ward['shoe'] in ('sneakers','canvas'):
                seam(sections[1],.0025,d['ourlet'],6,True)
            if not shorts and not skinny:
                seam([a[0] for a in sections[1:-4]],.00096,d['ourlet'])
                seam([a[10] for a in sections[3:-5]],.00116,d['ourlet'])
    with o.group('Hips'):
        if not wool and not tailored:
            # A padded cycle seat compresses the crotch gusset. Cut the
            # inseam higher on the two riding outfits so it clears the nose.
            cycling=ward['key'] in ('thomas','marie')
            low=.9 if cycling else .853
            rings([(low,-.008,0,.064,.109),(low+(.017 if cycling else .037),-.014,0,.102,.164),
                (.942,-.012,0,.118,.165),(.99,-.007,0,.106,.151),(1.076,0,0,.093,.132)],d['bas'],24,.85)
            for s in (-1,1):
                seam([(-.124,s*.047,.987),(-.114,s*.123,.973),(-.087,s*.149,.934)],.002,d['ourlet'])
def textile(o,d,ward,profile,n,power,creases):
    # Cut the marinière at the yarn changes, preserving shared vertices and
    # normals. The stripes follow the wrinkles without an image texture.
    stripe=ward.get('stripe')
    if ward['cut']=='trench' and profile[0][0]<.50:
        # Split the centre-back seam below the thigh. One return laps over
        # the other. The vent opens at the bottom, leaving room for the calf.
        # The cap on an ordinary loft would cut through both shins.
        rows=[]
        for row in profile:
            z,x,y,a,b,*shape=row
            ring=arc_profile(x,y,z,a,b,shape[0] if shape else power,n)
            rows.append([creases(q,i,2*pi*i/n,z,row) for i,q in enumerate(ring)])
        verts=[p for ring in rows for p in ring]
        middle=n//2
        alternate={}
        outer=[];inner=[]
        for j,row in enumerate(rows):
            x,y,z=row[middle]
            if z>=.762:break
            lap=ramp(.762,.64,z)
            opening=ramp(.655,.409,z)
            side=lap*(-.008+.024*opening)
            over=(x-.0053*lap,y+side,z)
            under=(x+.0053*lap,y-side,z+.0017*lap)
            outer.append(over);inner.append(under)
            row[middle]=over
            verts[j*n+middle]=over
            alternate[j*n+middle]=len(verts)
            verts.append(under)
        faces=[]
        for face in ringfaces(n,len(rows),False)[0]:
            if face[0]%n==middle:face=tuple(alternate.get(i,i) for i in face)
            faces.append(face)
        faces.append(tuple(range((len(rows)-1)*n,len(rows)*n)))
        mesh(verts,faces,d['coat'],[True]*(len(faces)-1)+[False])
        for seamline,dir in ((outer,1),(inner,-1)):
            q=[(x+.0053,y+dir*.014,z+.001) for x,y,z in seamline]
            panel(list(zip(seamline,q)),d['edge'])
            seam(seamline,.00171,d['hem'])
            seam(q,.0011,d['hem'])
        seam([inner[0]]+rows[0][middle+1:]+rows[0][:middle+1],.0023,d['hem'])
        return rows
    if not stripe:
        # Keep the opening around the legs free, including while sitting.
        formal=ward['cut'] in ('veste','blazer') and profile[0][0]<.821
        return rings(profile,d['coat'],n,power,creases,open_ends=formal)
    pitch=.038 if stripe==1 else .05125
    width=pitch*(.34 if stripe==1 else .201)
    lower=1.006 if stripe==1 else .932
    rows=[]
    for a,b in zip(profile,profile[1:]):
        rows.append(a)
        for k in range(18):
            for z in (lower+k*pitch,lower+k*pitch+width):
                if z>1.413 or z<=a[0]+.0001 or z>=b[0]-.0001:continue
                t=(z-a[0])/(b[0]-a[0])
                rows.append(tuple(u+t*(v-u) for u,v in zip(a,b)))
    rows.append(profile[-1])
    start=len(o.idx)
    result=rings(rows,d['coat'],n,power,creases)
    m=d['accent']
    if m not in o.mapping:o.mapping[m]=len(o.mapping)
    for k,(a,b) in enumerate(zip(rows,rows[1:])):
        z=(a[0]+b[0])*.5
        if lower<z<1.413 and (z-lower)%pitch<width:
            o.idx[start+k*n:start+(k+1)*n]=[o.mapping[m]]*n
    return result

def sleeve(o,d,s,ward):
    female=ward['female'];cut=ward['cut']
    skinny=cut in ('blouse','knit','robe','sweater')
    long=cut in ('trench','mac')
    rolled=ward.get('rolled')
    shoulder=ward['shoulder']
    y=shoulder*s
    suffix=sign(s)
    def weight(p):
        x,v,z=p
        if z>1.426:return ('Upper'+suffix,'Chest',ramp(1.425,1.572,z)*ramp(.071,-.065,(v-y)*s))
        return ('Lower'+suffix,'Upper'+suffix,ramp(1.083,1.238,z-.009*sin(18*x)))
    profile=[(.882,-.001,.047,.046),(.914,-.003,.049,.048),(.922,.0,.047,.047),
      (.934,.0,.055,.053),(.948,.002,.058,.054),(.979,.002,.053,.051),
      (1.037,.001,.062,.059),(1.095,0,.069,.061),(1.112,-.001,.065,.062),
      (1.135,-.004,.069,.067),(1.152,-.007,.066,.064),(1.166,-.009,.069,.065),
      (1.2,-.01,.066,.063),(1.264,-.008,.072,.067),(1.333,-.005,.076,.071),
      (1.398,-.003,.079,.073),(1.449,-.001,.078,.073),(1.468,-.003,.073,.068),
      (1.483,-.004,.066,.059),(1.496,-.009,.052,.044),(1.506,-.009,.035,.027),(1.514,-.009,.021,.017)]
    if rolled:
        profile=[(1.061,.0,.064,.062),(1.111,-.002,.07,.066)]+[v for v in profile if v[0]>1.115]
    if cut=='parka':profile=[(z,x,r*(1.042+.098*cos(z*61)),w*(1.042+.079*cos(z*61))) for z,x,r,w in profile]
    riding=ward['key'] in ('thomas','marie')
    if riding:
        profile=refine(profile,1.046,1.25,.0065)
        profile=refine(profile,1.314,1.472,.0109)
    size=.853 if skinny else .879 if female else .958
    def crease(p,i,a,z,row):
        x,v,h=p
        wr=.003*math.sin(4*a+51*z+s)+.0027*math.sin(3*a+19.81*z)
        if riding:
            # Compression on the inside, tensile folds under the deltoid.
            pos=z-1.155-.032*sin(a)*s+.018*cos(a)
            wr+=ramp(.107,.019,abs(z-1.154))*ramp(-.59,.66,cos(a))*(.0049*sin(168*pos)+.0021*sin(262*pos+.697))
            wr+=ramp(.116,.013,abs(z-1.381))*ramp(-.382,.711,s*sin(a))*.00342*sin(109*(z+.037*cos(a)+.019*sin(2*a)))
            v-=s*.0133*ramp(1.38,1.51,z)
            h+=.016*ramp(1.425,1.505,z)*ramp(.73,-.431,s*sin(a))
        f=.014*ramp(.153,.018,abs(z-1.159))+.0092*ramp(.092,.014,abs(z-.94))
        return (x+wr*cos(a),v+wr*sin(a),h+f*sin(2*a+z*13+1.84*s))
    with o.group(weight):
        sections=textile(o,d,ward,[(z,x,y+(.008*ramp(1.377,1.09,z)-.042*ramp(1.413,1.541,z))*s,rx*size,ry*size) for z,x,rx,ry in profile],20,.933,crease)
        seam([ring[6 if s==1 else 14] for ring in sections[1:-4]],.00121,d['hem'])
        seam(sections[0],.0023,d['hem'],5,True)
        if cut=='parka':
            for j in (3,7,9,13,16):seam(sections[j],.0023,d['hem'],6,True)
        if rolled or long:
            b=1.069 if rolled else .891
            r=.065 if rolled else .053
            cuff=d['edge'] if rolled else d['coat']
            line=rings([(b,0,y+.008*s,r,.944*r),(b+.018,.003,y+.008*s,1.03*r,r),
                (b+.054,.003,y+.008*s,1.02*r,1.04*r),(b+.061,.001,y+.008*s,.98*r,r)],cuff,18,.942)
            seam(line[1],.0014,d['hem'],5,True)
            ell((.035,y+s*(r-.006),b+.028),(.008,.003,.008),'bronze usé' if long else 'toile · écru',8,5)
        if not rolled:
            cyl((-.001,y+s*.008,.881),.043,.031,d['hem'],14,.045)
            if cut=='trench':seam(sections[2],.0026,d['edge'],5,True)
    # The CC0 hand includes 78 mm of wrist above the joint. Tie those
    # vertices to the forearm inside the cuff when leaning on the bars.
    def wrist(p,t=suffix):
        return ('Hand'+t,'Lower'+t,ramp(.871,.916,p[2]))
    from grasp import flexible,paint
    from portrait import anatomy
    weights=paint(ward,s,anatomy['handV']) if flexible(ward) else wrist
    with o.group(weights):
        rubber=0
        if ward.get('both'):
            from mobility import BARS
            vehicle='scooter' if ward['shoe']=='boots' else 'cycle'
            rubber=BARS[vehicle][2]/ward['scale']
        hand((0,y+.005*s,.89),s,d,curl=ward['curl'] if s<0 or ward.get('both') else .093,
             scale=.831 if female else .897,bar=rubber,palm=.931 if female else 1.,rolled=rolled)

def panelled(sections,m,facings=None):
    """Sewn double thickness fronts including a dark return at the free edge."""
    panel(sections,m)
    if facings:
        seam([q[1] for q in sections],.0018,facings)

# Horizontal stays for the moving trench. Each band can gather, turn and
# lift separately. At the top the cloth is sewn into the common waistband.
TRENCH=(.419,.533,.66,.749,.862,.969)
def trench_weight(p):
    z=p[2]
    for i,(a,b) in enumerate(zip(TRENCH,TRENCH[1:])):
        if z<b:
            v='Ring'+str(i+1) if i+2<len(TRENCH) else 'Hips'
            return ('Ring'+str(i),v,min(1.,max(0.,(z-a)/(b-a))))
    return ('Hips','Chest',ramp(1.047,1.344,z))
def garment_weight(p):
    x,y,z=p
    if z<.935:
        # Split outerwear at the side panels to carry the coat with the legs.
        # Drape over both thighs. A wider transition at the hem avoids a
        # rigid split as one knee passes the other during a step.
        width=.134+.064*ramp(.832,.408,z)
        return ('Tail.R','Tail.L',ramp(-width,width,y))
    if z<=1.077:
        # At the back seam transfer to the common pelvis before the two
        # side panels rotate away from each other. Ease into the flanks.
        common=max(ramp(.932,1.006,z),.89*ramp(.139,.028,abs(y)))
        return ('Tail'+sign(y),'Hips',common)
    return ('Hips','Chest',ramp(1.047,1.344,z))
def shirt_weight(p):
    return ('Hips','Chest',ramp(1.049,1.354,p[2]))
def torso(o,d,ward):
    cut=ward['cut'];f=ward['female']
    trench=cut in ('trench','mac')
    long=trench or cut in ('blazer','veste','robe')
    elegant=trench or cut in ('blazer','veste')
    fit=cut in ('blouse','knit','robe','sweater','polo')
    sports=cut in ('bomber','parka','anoraque','denim','jersey')
    winter=cut in ('mac','parka')
    short=not long
    pleatN=34
    weight=trench_weight if cut=='trench' else garment_weight if long else shirt_weight
    coat=d['coat'];edge=d['edge'];hem=d['hem']
    # Underlap at base of the neck. The head includes the upper neck.
    with o.group(lambda p:('Chest','Head',ramp(1.498,1.604,p[2]))):
        r=.967 if f else 1.
        rings([(1.418,-.014,0,.097,.097),(1.478,-.011,0,.083,.086),(1.505,-.003,0,.069*r,.064*r),
            (1.533,.001,0,.06*r,.057*r),(1.586,.0,0,.063*r,.056*r)],d['teint'],20,.928)
    for s in (-1,1):
        sleeve(o,d,s,ward)
    with o.group(weight):
        lower=[(.912,-.008,.147,.179),(.93,-.006,.148,.181),(.962,-.003,.153,.178),(.986,-.006,.15,.174),
           (1.004,-.006,.154,.18),(1.018,-.003,.149,.174),(1.044,-.003,.153,.173)]
        if fit:lower=[(.977,-.009,.143,.171),(.989,-.005,.148,.174),(1.028,-.005,.147,.172),(1.041,-.004,.151,.174)]
        if cut=='blazer' or cut=='veste':lower=[(.813,-.015,.143,.204),(.837,-.014,.146,.203),(.961,-.009,.146,.193),(1.018,-.005,.14,.181)]
        if trench or cut=='robe':
            bottom=.415 if cut=='trench' else .603 if cut=='mac' else .504
            lower=[(bottom,-.008,.188,.237),(bottom+.009,-.007,.191,.236),(bottom+.082,-.007,.18,.224)]
            if bottom<.54:lower+= [(bottom+.127,-.007,.184,.223),(.66,-.011,.168,.221)]
            lower += [(.749,-.015,.168,.218),(.84,-.016,.156,.208),(.91,-.017,.154,.202),
               (.981,-.015,.144,.194),(1.023,-.01,.136,.183),(1.054,-.008,.13,.175)]
        profile=lower+[(1.086,-.005,.143,.166),(1.148,-.003,.137,.159),(1.172,-.001,.14,.164),
            (1.235,.001,.137,.166),(1.294,.004,.146,.174),(1.339,.008,.153,.181),
            (1.373,.0,.149,.19),(1.426,-.008,.137,.201),(1.461,-.017,.123,.208),
            (1.482,-.02,.113,.202),(1.498,-.019,.103,.184),(1.516,-.017,.087,.151),
            (1.533,-.01,.08,.105),(1.541,-.006,.069,.075),(1.546,-.004,.065,.067)]
        if fit:
            profile=[(z,x,a*(.945+.055*ramp(1.288,1.478,z)),b*.981) for z,x,a,b in profile]
        if fit:
            # Leave ease over the waistband of high-waisted trousers.
            profile=[(z,x,a+.008*ramp(1.172,.994,z),b+.008*ramp(1.172,.994,z)) for z,x,a,b in profile]
        if f:
            # Front easing, narrower waist and sloping shoulders.
            def tailor(z,x,a,b):
                taper=math.exp(-((z-1.153)/.114)**2)
                br=math.exp(-((z-1.344)/.067)**2)
                sh=ramp(1.247,1.445,z)
                return (z,x+.017*br,a-.019*taper-.007*sh+.007*br,b-.019*taper-.014*sh)
            profile=[tailor(*row) for row in profile]
        if cut=='parka':profile=[(z,x,a*(1.042+.044*sin(z*53)),b*(1.049+.04*sin(z*53))) for z,x,a,b in profile]
        def creases(p,i,a,z,row):
            x,y,h=p
            wave=.0038*math.sin(5.1*a+z*13.4)+.003*math.sin(9*a-2.7*z)
            belt=ramp(.15,.024,abs(z-1.123))
            sleeve=ramp(.091,.018,abs(z-1.344))
            wave+=.0042*belt*sin(10*a+z*2.7)+.0041*sleeve*cos(2*a+18.74*z)
            if long:
                wave+=.0097*ramp(.918,.405,z)*sin(9*a+.54*sin(6.31*z))
                wave+=.0052*ramp(.947,.65,z)*sin(12*a+2.01*sin(4*z))
            h+=.0081*belt*sin(2*a+12*z)+.011*ramp(.951,.487,z)*sin(3*a+z*2.6)
            if f:
                x-=.012*math.exp(-((z-1.366)/.086)**2)*ramp(.051,.0,abs(y))*ramp(.08,.162,x)
            x+=wave*cos(a)
            if cut in ('blazer','veste'):
                x*=1+.074*ramp(1.122,.824,z)
                y*=1+.054*ramp(1.132,.824,z)
            if cut=='trench':
                # The back vent has a small amount of extra fabric.
                x-=.020*ramp(.723,.47,h)*ramp(.012,-.123,x)
            return (x,y+wave*sin(a),h)
        sections=textile(o,d,ward,[(z,x,0,r,w,.894 if z>1.486 else .809) for z,x,r,w in profile],
            pleatN,.836,creases)
        if cut!='trench':seam(sections[0],.0023,hem,5,True)
        for t in (9,25):
            seam([row[t] for row in sections[:-4]],.00164,hem)
        back=[row[17] for row in sections if cut!='trench' or row[17][2]>.73]
        seam(back,.00161,hem)
        if short:
            seam(sections[1],.0017,edge,5,True)
        if cut=='parka':
            for sec in sections[2:-4:2]:
                seam(sec,.0026,hem,6,True)
        if cut=='robe':
            for i in range(0,pleatN,2):
                seam([row[i] for row in sections[:9]],.00143,edge)
        def point(z,y,margin=.006,side=1.):
            # Piecewise-linear alignment with the actual pattern rings.
            def pnt(row):
                Z,X,R,W=row
                x=X+side*R*max(.0001,1.-(abs(y)/W)**2.432)**.406
                return x+margin*side
            a,b=profile[0],profile[1]
            for a,b in zip(profile,profile[1:]):
                if b[0]>=z:break
            t=max(.0,min(1.,(z-a[0])/(b[0]-a[0])))
            return (pnt(a)*(1.-t)+pnt(b)*t,y,z)
        if elegant or sports or cut in ('blouse','polo'):
            # Folded shirt/camisole in the gap between the lapels.
            chest=1.222 if elegant else 1.275 if cut=='bomber' else 1.339
            under=d['accent']
            lining=[]
            for j in range(11):
                z=chest+(1.533-chest)*j/10
                w=.004+.064*(j/10)**.81
                lining.append((point(z,-w,.011),point(z,w,.011)))
            panel(lining,under)
            for s in (-1,1):
                line=[v[0 if s<0 else 1] for v in lining]
                seam(line,.0039,hem)
                if elegant:
                    lapels=[]
                    for z,inner,outer in [(1.479,.053,.101),(1.438,.047,.122),(1.377,.036,.101),
                        (1.314,.022,.066),(1.249,.007,.026),(1.194,-.011,-.005)]:
                        lapels.append((point(z,inner*s,.018),point(z,outer*s,.012)))
                    panelled(lapels,edge,hem)
                    revere=[(point(z,s*inside,.023),point(z,s*outside,.019))
                        for z,inside,outside in [(1.539,.039,.065),(1.511,.057,.091),(1.489,.054,.108),(1.467,.047,.111),(1.431,.04,.055)]]
                    panelled(revere,coat,edge)
                    seam([row[0] for row in revere],.003,hem,6)
                elif cut in ('blouse','polo','denim'):
                    collar=[(point(z,s*inner,.021),point(z,s*outer,.018))
                        for z,inner,outer in [(1.541,.041,.067),(1.498,.039,.083),(1.438,.057,.066)]]
                    panelled(collar,edge,hem)
            if sports:
                # Fine metal zip pull, tape and two zip pockets.
                rows=[point(z,0,.009) for z in [a[0] for a in profile if a[0]<chest]+[chest]]
                seam(rows,.0057,hem,7)
                seam([tuple(Vector(p)+Vector((.004,0,0))) for p in rows],.00151,'arête de fer')
                x,y,z=point(chest,0,.015)
                box((x,y,z-.012),(.007,.009,.031),'maillechort')
                for s in (-1,1):
                    q=[point(1.011+j*.031,s*(.092+.011*j),.008) for j in range(5)]
                    seam(q,.0066,hem,7)
                    seam(q,.0023,edge)
                if cut=='denim':
                    for s in (-1,1):
                        pocket=[(point(z,s*a,.019),point(z,s*b,.016)) for z,a,b in [(1.259,.088,.09),(1.279,.044,.126),(1.376,.043,.125)]]
                        panelled(pocket,coat,edge)
                        seam(pocket[2],.004,edge)
            else:
                q=.043 if trench else .0
                pts=[point(z,-q,.008) for z in [row[0] for row in profile if row[0]<1.288]]
                if trench:
                    # Follow the actual scalloped edge at the foot of the
                    # placket. The cut varies by up to 11 mm around a ring.
                    for k,ring in enumerate(sections[:5]):
                        hits=[]
                        for a,b in zip(ring,ring[1:]+ring[:1]):
                            if (a[1]<=-q<b[1]) or (b[1]<=-q<a[1]):
                                u=(-q-a[1])/(b[1]-a[1])
                                hits.append([x+(y-x)*u for x,y in zip(a,b)])
                        if hits:
                            x,y,z=max(hits,key=lambda p:p[0])
                            pts[k]=(x+.00171,y,z+(.00314 if k==0 else .0))
                seam(pts,.00266,hem,5)
                for side in ([-1,1] if trench else [1]):
                    for z in ([.777,.889,1.002,1.226,1.337] if trench else [1.046,1.147,1.239,1.321] if not elegant else [.99,1.096,1.204]):
                        if z<profile[0][0]:continue
                        r=.012 if elegant else .0061
                        pos=point(z,side*(.053 if trench else .0),.0141)
                        ell(pos,(.004,r,r),'bronze usé' if trench else 'toile · écru' if not elegant else hem,10,5)
                        if trench:ell((pos[0]+.0035,pos[1],pos[2]),(.002,r*.57,r*.57),'sole · heel',8,4)
        if fit:
            seam(sections[-1],.0058,hem,6,True)
        else:
            collar=rings([(1.498,-.021,0,.091,.103),(1.52,-.018,0,.093,.092),
               (1.546,-.014,0,.083,.086),(1.554,-.011,0,.077,.081)],edge if trench else hem,26,.909)
            seam(collar[-1],.0037,hem if trench else edge,6,True)
            if trench:fichu(d,point)
        if trench or cut=='robe':
            # Functional belt around the waist and stitched belt loops.
            z=1.121;w=.142 if f else .169;r=.13 if f else .148
            belt=rings([(z-.029,-.004,0,r,w+.011),(z-.024,-.004,0,r+.001,w+.011),
               (z+.023,-.004,0,r+.001,w+.011),(z+.026,-.004,0,r,w+.011)],edge if trench else d['accent'],32,.787)
            for q in (belt[0],belt[-1]):seam(q,.00191,hem,5,True)
            if trench:
                for s in (-1,1):
                    box((r,s*.041,z),(.009,.008,.056),'bronze usé')
                    box((r,0,z+s*.026),(.009,.089,.007),'bronze usé')
                for idx in (4,9,13,19,23,28):
                    x,y,_=belt[1][idx]
                    oval((x*1.019,y*1.019,z),(.014,.02,.073),coat,.372,8,4)
                round_trail([(-r-.008,-.064,z),(-r-.024,-.049,z+.007),(-r-.014,-.017,z-.021),(-r-.032,.003,z-.012),
                       (-r-.029,.056,z-.008),(-r-.012,.079,z)],.016,coat,8)
                for s in (-1,1):
                    row=[((x,y-.016,t),(x,y+.016,t)) for x,y,t in [(-r-.024,0,z),(-r-.037,s*.034,z-.082),
                         (-r-.058,s*.049,z-.173),(-r-.059,s*.081,z-.301)]]
                    panelled(row,edge,hem)
                # Rear storm cape follows the back. A centre vent extends up
                # from the bottom hem, offset to show the overlapping fold.
                yoke=[]
                for z,w in [(1.278,.009),(1.302,.096),(1.327,.149),(1.366,.152),(1.448,.159),(1.49,.128),(1.521,.072)]:
                    yoke.append([point(z,w*u/6,.016,-1) for u in range(-6,7)])
                for row,succ in zip(yoke,yoke[1:]):
                    panel(list(zip(row,succ)),edge)
                for s in (0,-1):seam([row[s] for row in yoke],.00234,hem)
                ell(point(1.313,0,.019,-1),(.005,.011,.011),'bronze usé',10,5)
                # The actual centre-back vent is cut into the cloth by textile().
                for s in (-1,1):
                    p=[point(1.009+i*.024,s*(.121-i*.004),.014) for i in range(5)]
                    seam(p,.0093,edge)
                    seam(p,.0021,hem)
                    # Epaulette with small horn button.
                    with local((-.012,.141*s,1.509),0,-s*.31,0):
                        oval((0,0,0),(.061,.108,.014),edge,.43,12,4)
                        ell((0,-s*.025,.009),(.008,.008,.003),'bronze usé',8,4)
        if ward.get('buttons'):
            seam([point(z,.011,.003) for z,_,_,_ in profile if z>1.02 and z<1.51],.0032,hem,6)
            for i in range(6):
                x,y,z=point(1.061+.071*i,-.002,.007)
                ell((x,y,z),(.004,.01,.01),'maillechort' if i%2 else 'bronze usé',10,5)
            for s in (-1,1):
                seam([point(1.092,s*t,.005) for t in (.056,.082,.101,.121)],.0047,edge,5)
        if winter or ward.get('scarf'):
            for j in range(3):
                with local((.0,0,1.508+j*.023),.0,.084*(-1)**j,.038):
                    oval((0,0,0),(.219,.239,.062),d['accent'],.876,24,7,.074)
            with local((.155,.066,1.381),.11,-.144,-.253):
                oval((0,0,0),(.032,.086,.298),d['accent'],.431,12,6,.092)
        if cut=='parka' or ward.get('hood'):
            oval((-.122,0,1.449),(.116,.317,.194),d['hem'],.76,23,9,.081)
            oval((-.146,0,1.487),(.112,.301,.127),d['coat'],.769,23,7,.085)
        if ward.get('apron'):apron(d,ward,point)


def fichu(d,point):
    """Bias-cut silk tucked beneath the lapels with a turned, knotted end."""
    m=d['accent']
    d.add('ourlet de soie','c3775a',19,.548)
    d.add('lisière de soie','6f2e26',19,.578)
    gold=d['ourlet de soie']
    dark=d['lisière de soie']
    def strip(rows,paint,edge,pattern=False):
        pts=[p for row in rows for p in row]
        nx=len(rows[0]);ny=len(rows)
        mesh(pts,[(i*nx+j,(i+1)*nx+j,(i+1)*nx+j+1,i*nx+j+1)
                  for i in range(ny-1) for j in range(nx-1)],paint,True)
        for k in (0,-1):
            seam([r[k] for r in rows],.00095,edge,4)
        if pattern:
            seam([r[-2] for r in rows],.00065,gold,4)
            seam([r[2] for r in rows],.00041,gold,4)
    for s in (-1,1):
        folds=[]
        for i in range(30):
            u=i/29
            a=(pi+.018)*(1-u)**1.21+.047*u
            x=-.011+.096*cos(a)+.014*u**3
            y=.0925*s*sin(a)+.012*u**3
            z=1.549-.049*u**4+.0071*s*u-.0031*cos(3*a)
            row=[]
            for j in range(10):
                v=j/9
                ridge=.0037*sin(13.71*v+2.1*u+1.6*s)+.0023*cos(19.51*v-.3*u)
                radius=.0058*sin(v*pi)+ridge+.00357*u-.0043*v*v
                qy=y+s*radius*sin(a)
                qz=z+(v-.5)*(.051+.004*sin(u*pi))
                qz-=.009*ramp(.864,.966,u)*min(1.,v*1.41)
                qz-=.0028*sin(u*pi*5.58+.79*s)
                qx=x+radius*cos(a)
                # The upper fold rolls out over the notched lapel. A tucked
                # lower edge and a continuous rim hide the lining as it turns.
                if a<1.53:
                    edge=point(qz,qy,.036)[0]+ridge
                    gap=ramp(1.53,.825,a)*ramp(1.558,1.492,qz)
                    qx+=gap*max(0.,edge-qx)
                tuck=ramp(.896,1.,u)
                row.append((qx-.023*tuck,qy-.009*s*tuck,qz-.011*tuck))
            # Roll the silk over the collar at the nape, showing a fine turn
            # of the edge in views from the balcony.
            qx,qy,qz=row[-1]
            r=.019*(1.-ramp(.68,.982,u))+.003
            row.extend([(qx-r*t*cos(a),qy-r*t*s*sin(a),qz+v*r) for t,v in ((.196,.073),(.601,.046),(1.,-.224),(1.2,-.844))])
            folds.append(row)
        strip(folds,m,dark,s>0)
        seam([r[8] for r in folds],.00062,gold,5)
    inner=rings([(1.491,-.002,0,.088,.084),(1.518,-.004,0,.088,.082),
            (1.526,.004,0,.083,.086),(1.532,-.004,0,.082,.084),
            (1.548,-.009,0,.082,.08),(1.556,-.006,0,.079,.075)],m,29,.976,open_ends=True)
    seam(inner[-1],.0018,dark,5,True)
    # A diagonal fold over the placket, gathering towards the knot.
    for index,(dy,base) in enumerate(((.018,1.346),(-.012,1.291))):
        rows=[]
        for i in range(19):
            u=i/18
            z=base+(1.51-base)*u
            w=(.012+.022*sin(pi*u)+.007*u)*(.81 if index==0 else .961)
            y=dy*(1-u)+.015*u+(.012 if index==0 else -.019)*sin(pi*u)
            row=[]
            for j in range(11):
                v=j/10
                q=y+w*(v*2-1)
                front=point(z,q,.015+.004*index)
                r=(.0068*sin(10.73*v+1.975*u)+.0023*cos(17.3*v+u))*.744
                x=front[0]+u*r+.0042*sin(pi*u)
                row.append((x,q,z+.0032*sin(7.*v)*u))
            rows.append(row)
        strip(rows,m,dark,index==1)
    # Soft folded knot, with the turn of the cloth visible at the seam.
    with local((.108,.013,1.498),-.105,-.121,-.243):
        ring=rings([(-.023,-.001,0,.013,.024),(-.018,0,.001,.017,.024),
          (-.011,.001,.003,.022,.023),(.008,-.002,0,.018,.019),
          (.016,-.001,-.002,.021,.022),(.021,0,-.003,.016,.018)],m,17,.806)
        seam(ring[3],.00084,dark,5,True)
        seam(ring[4],.00071,gold,5,True)

def apron(d,ward,point):
    m=d['hem'] if ward['apron']=='salle' else d['accent']
    # Crossed straps, brass eyes and two stacked pockets.
    for s in (-1,1):
        ps=[point(1.366,.089*s,.029),point(1.397,.088*s,.024),point(1.426,.095*s,.026),point(1.464,.097*s,.026),(.058,.112*s,1.518),
            (-.051,.109*s,1.541),(-.137,.088*s,1.431),(-.155,-.061*s,1.213),
            (-.076,-.155*s,1.119)]
        ribbon(catmull(ps,3),.032,(0,1,0),m)
        seam(ps,.004,m)
        ell(point(1.381,.089*s,.032),(.004,.006,.006),'bronze usé',8,5)
    apron=[]
    for z,x,w in [(.697,.138,.187),(.724,.143,.186),(.853,.153,.186),(.937,.165,.183),(1.016,.158,.171),
        (1.116,.153,.161),(1.147,.154,.157),(1.176,.161,.114),(1.237,.165,.112),(1.29,.17,.109),(1.32,.179,.104),(1.351,.176,.102),(1.391,.158,.102)]:
        row=[]
        for i in range(-7,8):
            t=i/7
            a=x*(1.-(.501-.273*ramp(1.11,1.208,z))*t*t)+.0041*sin(t*9.1+z*2.7)
            a=max(a,point(z,t*w,.021+.005*ramp(1.233,1.339,z))[0]) if z>.934 else a
            row.append((a,t*w,z+.011*sin(3*t+z*15.)*(1-ramp(.7,1.,z))))
        apron.append(row)
    for a,b in zip(apron,apron[1:]):panel(list(zip(a,b)),m)
    for row in (apron[0],apron[-1]):seam(row,.0023,'tailor · fil')
    for s in (-1,1):
        seam([q[s*5+7] for q in apron[2:6]],.0018,'thread · ochre')
    seam(apron[5][2:13],.0023,'tailor · fil')
    seam([q[7] for q in apron[2:6]],.0018,'thread · ochre')
    rings([(1.097,0,0,.151,.183),(1.133,0,0,.151,.179)],m,24,.81,open_ends=True)

def backpack(d,ward):
    m=d['sac'];dark=d['sangle'];bright=d['grosgrain']
    x=-.205
    # Bellows with curved compression webbing and bound outer seam.
    panel0=[(1.092,x+.003,0,.054,.096),(1.105,x+.002,0,.073,.131),(1.128,x-.004,0,.087,.148),
        (1.213,x-.007,0,.089,.147),(1.333,x-.003,0,.088,.143),(1.433,x+.006,0,.078,.139),
        (1.487,x+.014,0,.065,.123),(1.521,x+.017,0,.046,.09),(1.527,x+.017,0,.022,.046)]
    bag=rings(panel0,m,24,.6)
    for j in (1,2):seam(bag[j],.0043,dark,6,True)
    oval((x-.093,0,1.238),(.077,.256,.216),m,.453,23,10,.041)
    upper=[(-.331,-.096,1.309),(-.328,-.051,1.314),(-.328,.056,1.314),(-.33,.102,1.308)]
    seam(upper,.006,dark)
    seam([(v-.005,y,z-.002) for v,y,z in upper],.00171,'arête de fer')
    oval((-.335,.033,1.288),(.009,.009,.038),'leather · chestnut',.57,9,5)
    oval((-.341,.0,1.219),(.008,.053,.031),'leather · chestnut',.48,10,5)
    seam([(-.341,-.019,1.219),(-.341,.021,1.219)],.0013,'thread · ochre')
    for s in (-1,1):
        i=9 if s>0 else 15
        seam([row[i] for row in bag],.0037,bright)
        p=[(-.157,.092*s,1.462),(-.114,.119*s,1.512),(-.041,.124*s,1.539),
            (.031,.126*s,1.528),(.091,.119*s,1.457),(.125,.124*s,1.369),
            (.113,.137*s,1.303),(.084,.159*s,1.254),(.046,.167*s,1.218),
            (-.093,.165*s,1.175),(-.183,.128*s,1.154)]
        pts=catmull(p,3)
        ribbon(pts,.043,(0,s,0),dark)
        for t in (-1,1):seam([(v,y+t*.019,z) for v,y,z in pts],.0047,bright,6)
        seam(pts,.0091,dark,8)
        with local((.132,.125*s,1.369),-.31*s,0,.073):
            oval((0,0,0),(.016,.047,.044),'lacquer · black',.44,12,5)
            box((.008,0,0),(.006,.036,.027),bright)
        oval((x-.003,s*.144,1.2),(.117,.032,.13),dark,.56,13,6)
        for z in (1.166,1.296):
            seam([(-.14,s*.122,z),(-.181,s*.151,z+.001),(-.241,s*.153,z),(-.274,s*.125,z)],.0072,dark)
        if s>0:
            with local((x-.003,s*.149,1.25),0,.085,.043):
                cyl((0,0,0),.035,.172,'arête de fer',14)
                cyl((0,0,.088),.027,.023,'maillechort',12)
                cyl((0,0,.105),.024,.019,'lacquer · black',12)
    round_trail([(-.192,-.044,1.511),(-.184,-.038,1.559),(-.181,.037,1.559),(-.187,.049,1.516)],.0092,dark,7)
def handbag(d):
    # The origin sits in the middle of the two leather handles, in the palm.
    m=d['sac'];dark=d['sangle'];bright=d['grosgrain']
    base=[(-.428,0,0,.158,.068),(-.423,0,0,.168,.077),(-.413,0,0,.177,.083),
        (-.387,0,0,.181,.085),(-.245,.001,0,.179,.069),(-.204,.003,0,.167,.062),
        (-.186,.0,0,.17,.057),(-.173,.0,0,.164,.054)]
    bag=rings(base,m,32,.419)
    seam(bag[1],.0041,dark,6,True)
    seam(bag[-1],.0031,dark,6,True)
    seam(bag[-3],.0024,bright,6,True)
    oval((0,0,-.17),(.301,.073,.008),dark,.561,19,6)
    seam([(-.154,0,-.165),(.15,0,-.165)],.0026,'bronze usé')
    oval((.148,0,-.17),(.022,.018,.014),'cuivre jaune',.459,10,5)
    for s in (-1,1):
        seam([(s*.137,-.074,-.414),(s*.14,-.083,-.393),(s*.136,-.064,-.244),
              (s*.131,-.057,-.188)],.0035,dark)
        seam([(s*.14,.074,-.414),(s*.14,.083,-.393),(s*.136,.064,-.244),
              (s*.131,.057,-.188)],.0032,dark)
        oval((.0,s*.081,-.305),(.196,.018,.128),m,.404,13,6)
        seam([(-.093,s*.089,-.264),(-.037,s*.093,-.263),(.094,s*.088,-.269)],.0022,bright)
        for t in (-1,1):
            box((.086*t,s*.062,-.213),(.027,.014,.078),dark)
            ell((.086*t,s*.071,-.237),(.006,.003,.006),'cuivre jaune',8,5)
            torus((.086*t,.058*s,-.165),.013,.00365,'bronze usé',13,5,'y')
            ell((.148*t,s*.062,-.427),(.008,.008,.006),'bronze usé',8,5)
        handle=catmull([(-.086,.058*s,-.162),(-.084,.033*s,-.089),(-.063,.014*s,-.02),
            (-.034,.009*s,-.001),(.038,.009*s,-.001),(.065,.017*s,-.018),(.081,.038*s,-.089),
            (.086,.058*s,-.164)],3)
        seam(handle,.0093,dark,8)
        seam([(x,y+s*.008,z) for x,y,z in handle],.0028,bright)
        oval((0,s*.077,-.215),(.049,.009,.035),'bronze usé',.371,11,6)
        box((0,s*.083,-.216),(.019,.007,.012),'cuivre jaune')

