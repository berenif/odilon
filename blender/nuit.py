"""Calage angulaire des deux prises réelles sur le plan image de la caméra."""
import bpy

def nocturne(here, node, mul, link, u,v,day):
    photos={}
    def tex(filename,title,scale,cx,cy,w,h,lvl,matte=False):
        root=here if matte else here.parent/'references'
        if filename not in photos:
            im=bpy.data.images.load(str(root/filename))
            im.name=title
            if matte: im.colorspace_settings.name='Non-Color'
            im.pack();im.filepath='//'+filename
            photos[filename]=im
        im=photos[filename]
        # Projection centrale avec même grossissement sur les deux axes.
        sx=1620/(w*scale);sy=2160/(h*scale)
        ux=mul('ADD',-454,lvl,mul('MULTIPLY',-645,lvl,u,sx),cx/w+(188-938)/(w*scale))
        vy=mul('ADD',-454,lvl-70,mul('MULTIPLY',-645,lvl-70,v,sy),1-cy/h-(2160-93-190)/(h*scale))
        p=node('CombineXYZ',-255,lvl)
        link(ux,p.inputs[0]);link(vy,p.inputs[1])
        imtex=node('TexImage',-60,lvl,title);imtex.image=im
        imtex.extension='MIRROR';imtex.interpolation='Linear'
        link(p.outputs[0],imtex.inputs[0])
        return imtex.outputs[0]
    def vec(op,a,b,x,y,title=''):
        n=node('VectorMath',x,y,title);n.operation=op
        link(a,n.inputs[0])
        if isinstance(b,tuple):n.inputs[1].default_value=b
        else:link(b,n.inputs[1])
        return n
    def mix(a,b,x,y,title,t=None):
        n=node('MixRGB',x,y,title)
        if t:link(t,n.inputs[0])
        for i,k in enumerate([a,b],1):
            if isinstance(k,tuple):n.inputs[i].default_value=k
            else:link(k,n.inputs[i])
        return n
    roofs=tex('butte.jpg','Quartier · Pierre Blaché',.925,961,132,1920,1080,-154)
    stone=tex('laffitte-nuit.jpg','Basilique · Luc Viatour',.878,905,1362,1920,2606,-927)
    mask=tex('axes.png','Limites des deux perspectives',1,938,190,1672,941,-535,True)
    ch=node('SeparateRGB',261,-601);link(mask,ch.inputs[0])
    # Reprendre le ciel de la photo au-dessus des arbres, à gauche du clocher.
    sky=tex('butte.jpg','Ciel · Pierre Blaché',1.64,546,116,1920,1080,-1358)
    # Le château d’eau et la rue du Chevalier-de-la-Barre sont à des
    # profondeurs différentes. Conserver les proportions de chaque cliché.
    west=tex('butte.jpg','Réservoir de Montmartre',.925,851,128,1920,1080,-1792)
    def fall(co,lo,hi,x,y):
        m=node('MapRange',x,y)
        m.interpolation_type='SMOOTHSTEP'
        link(co,m.inputs[0]);m.inputs[1].default_value=lo;m.inputs[2].default_value=hi
        return m.outputs[0]
    wm=mul('MULTIPLY',497,-1457,fall(u,(364-188)/1620,(324-188)/1620,267,-1504),fall(v,1-710/2160,1-660/2160,267,-1238))
    whole=mix(roofs,west,716,-1211,'Réservoir',wm)
    field=mix(whole.outputs[0],sky,475,-214,'Ciel derrière le campanile',ch.outputs[0])
    city=vec('MULTIPLY',field.outputs[0],(.91,.70,.41),694,-64,'Quartier')
    fl=node('SeparateRGB',675,-358)
    link(field.outputs[0],fl.inputs[0])
    strength=node('MapRange',882,-365,'Température des projecteurs')
    strength.inputs[1].default_value=.021;strength.inputs[2].default_value=.16
    link(fl.outputs[0],strength.inputs[0])
    factor=mul('MULTIPLY',1107,-330,strength.outputs[0],ch.outputs[2])
    lum=node('RGBToBW',851,-617)
    link(city.outputs[0],lum.inputs[0])
    gold=vec('MULTIPLY',lum.outputs[0],(1.09,.75,.48),1069,-599,'Pierre blonde')
    balance=mix(city.outputs[0],gold.outputs[0],1303,-296,'Accord des deux éclairages',factor)
    church=vec('MULTIPLY',stone,(1.55,1.14,.91),266,-903,'Éclairage du parvis')
    select=vec('SCALE',church.outputs[0],(1,1,1),521,-787)
    link(ch.outputs[1],select.inputs['Scale'])
    full=vec('ADD',balance.outputs[0],select.outputs[0],1535,-387,'Vue de nuit')
    # Gradation haute de la diffusion du ciel. Faible retour des rues
    # au-dessus des toits, sans taches lumineuses dessinées.
    up=fall(v,1-70/2160,1-695/2160,1263,-920)
    veil=node('VectorMath',1518,-816,'Brume sur les toits');veil.operation='SCALE'
    link(up,veil.inputs['Scale'])
    outer=vec('ADD',full.outputs[0],veil.outputs[0],1749,-557,'Diffusion du quartier')
    fog=vec('ADD',outer.outputs[0],(.006,.006,.008),1756,-286,'Voile atmosphérique')
    finish=mix(day,fog.outputs[0],1954,120,'Transition jour / nuit')
    def grade(name):
        blue=name=='aurore'
        city.inputs[1].default_value=(1.03,1.08,.87) if blue else (.93,.88,.498)
        church.inputs[1].default_value=(1.75,1.47,1.08) if blue else (1.66,1.31,.86)
        veil.inputs[0].default_value=(.031,.025,.02) if blue else (.011,.008,.007)
        fog.inputs[1].default_value=(.063,.075,.113) if blue else (.008,.007,.012)
        finish.inputs[0].default_value=1 if name in ['aurore','nuit'] else 0
    return finish,grade
