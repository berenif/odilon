"""Additional service paths. Refer to the shelf, door and bay coordinates in
the authoring model. Ground clearances are measured from evaluated triangles.
"""
from plan import *
import numpy as np

def extend(paths,route,foot_height,profile,bayX):
    def item(key):return next(r for r in paths if r['id']==key)
    def pt(key):return item(key)['points'][-1]
    def segment(key,start,end,pts,kind='service',**kw):
        return route(key,kind,start,end,pts,twoWay=True,**kw)
    def outdoor(key,start,end,pts,kind='service',**kw):
        return segment(key,start,end,profile(pts,foot_height),kind,**kw)
    # Loading route and the walking branch from the left-hand driving seat
    # are part of the same sidewalk as the through route.
    for bay in bays():
        k=bay['id']
        spot=pt(k+'Reverse')
        via=k+'Link'
        van=k=='delivery'
        y=spot[1]+1.472 if van else spot[1]-1.475
        path=item('sideByShops')
        x=path['points'][0][0]
        if van:py=y+.036
        else:py=y-.178
        j=next(i for i,v in enumerate(path['points']) if v[1]<py)
        path['points'].insert(j,[x,round(py,6),round(foot_height(x,py),6)])
        path['via']={str(int(n)+(int(n)>=j)):v for n,v in path.get('via',{}).items()}
        path['via'][str(j)]=via
        path['s'].insert(j,round(path['points'][0][1]-py,6))
        mouth=[bayX+(.225 if van else .626),y,ROAD+(.014 if van else .204)]
        reach=[bayX+1.079,y,ROAD+.014]
        deck=[EAST+.208,y,foot_height(EAST+.208,y)]
        segment(k+'Foot',k+'Ramp',via,[mouth,reach,deck,[x,py,foot_height(x,py)]],'access',bay=k)
        if van:
            # From the driver's seat pass the left sill, then walk behind the
            # van using the curb side of the tree at (-4.30, 12.12).
            y0=spot[1]-2.178
            sill=[bayX+.614,y0,ROAD+.298]
            step=[bayX+1.079,y0+.106,ROAD+.019]
            path=[sill,step]
            for a,b in [(EAST+.237,y0+.273),(-5.238,y0+.493),
                        (-5.213,12.37),(-5.107,y-.436),(-5.213,y-.083)]:
                path.append([a,b,foot_height(a,b)])
            segment('deliveryBoard','vanCab','deliveryRamp',path+[deck,reach,mouth],'access',bay=k)
    def inside(name,counter,back,exit,level):
        first=pt('inside'+name.title())
        start=name+'Counter'
        stand=name+'Till'
        rear=name+'Back'
        def p2(x,y):return [x,y,level]
        segment('staff'+name.title(),start,stand,[first,*[p2(*v) for v in counter]],shop=name)
        segment('work'+name.title(),stand,rear,[p2(*counter[-1]),*[p2(*v) for v in back]],shop=name)
        end=pt('enter'+name.title())
        segment('shift'+name.title(),name+'Door',rear,[end,*[p2(*v) for v in exit],p2(*back[-1])],shop=name,door=name)
    # Counter-side staff can reach every entrance along a physical aisle.
    # A guest finishes at the original inside route, on the public side.
    inside('bakery',[(1.150,.776),(1.764,.162),(1.939,-.052),(2.305,.059),(2.977,.062),(3.44,.326),(3.55,1.049),
        (3.085,1.883),(2.426,2.353)],[(3.477,2.681),(4.122,3.019),(4.211,4.104)],
        [(.47,.463),(1.150,.776),(1.764,.162),(1.957,-.06),(2.286,.046),(2.977,.062),(3.44,.326),(3.644,.936),(4.177,1.818)],.056)
    inside('florist',[(12.286,.706),(12.817,1.086)],
        [(13.601,1.086),(14.684,1.168),(14.987,1.437),(15.066,2.052)],
        [(11.784,-.477),(11.941,.252),(12.621,.738),(14.791,.717),(15.216,1.368)],.043)
    inside('market',[(20.982,1.169),(20.062,1.164)],
        [(18.249,1.197),(17.929,1.996),(17.917,2.612),(18.403,2.871),(19.396,3.029)],
        [(21.21,-.371),(21.457,.626),(21.572,1.548),(21.563,2.639),(21.044,3.019)],.051)
    inside('cafe',[(-14.284,5.75),(-14.683,6.389)],
        [(-14.184,7.452),(-14.196,8.225)],
        [(-14.051,4.118),(-13.921,5.521),(-13.918,7.575)],.056)
    # Customers arrive at the bakery queue from the east, preserving the
    # clear through path along the outside edge of the staircase.
    a=pt('timber');b=item('queue')['points'][0]
    outdoor('joinQueue','houseLink','queueBack',[a[:2],(6.294,a[1]),(5.879,-3.272),
        (5.215,-2.62),(4.443,-2.216),b[:2]],'access',shop='bakery')
    begin=pt('zebraAvenue')
    near=item('zebraAvenue')['points'][0]
    bench=BENCHES[0]
    outdoor('toBench','footS','benchSeat',[near[:2],(1.776,-17.35),(1.628,-18.191),
        (bench[0]-.213,bench[1]+.567)],'seating',seat=[bench[0]-.213,bench[1]+.014,.503],yaw=pi*.5)
    # Approach the terrace chairs from the open side of the table, away
    # from the through route and the centre of the adjacent tree grate.
    link=pt('cafeBend')
    for tbl in cafe_tables():
        k=str(tbl['table']);x,y,_=tbl['p']
        serve=(x,y-.822)
        path=[link[:2],(-14.796,-1.526),(x,-.662),serve]
        outdoor('wait'+k,'cafeLink','table'+k,path,'service',shop='cafe')
        for seat,spec in enumerate(tbl['seats']):
            u,v,_=spec['p']
            dest=(u+.081 if seat==0 else u-.081,v-.733)
            path=[link[:2],(-14.797,-1.514),(u-.351 if (k,seat)==('0',0) else u,-.495), *(((-14.937,.397),) if (k,seat)==('0',0) else ()),dest]
            if (k,seat)==('2',0):
                path=[link[:2],(-14.797,-1.514),(-17.554,-.718),(-18.162,.491),(-18.128,1.348)]
            outdoor('sit'+k+str(seat),'cafeLink','chair'+k+str(seat),path,'seating',
                   seat=[u,v,spec['h']],yaw=spec['yaw'],table=int(k),chair=seat,shop='cafe')
    # The display paths place each stand outside the customer aisle. Wheels
    # on the large produce stands allow a quarter-turn through the doorway.
    for shop,positions in [('florist',FLOWER_TRAYS),('market',FRUIT_CARTS)]:
        threshold=pt('enter'+shop.title())
        for j,pos in enumerate(positions):
            x,y,z=pos
            direction=1 if shop=='florist' else -1
            q=[threshold,[threshold[0],-2.034,.012],[threshold[0]+direction*.409,-2.61,.012],
                     [threshold[0]+direction*.783,-2.737,.012],[x,-2.721,.012]]
            if shop=='market':q[-1][1]=y-.776
            segment('tend'+shop.title()+str(j),shop+'Door',shop+'Stock'+str(j),q,
                    door=shop,shop=shop,slot=j,facing=pi*.5)


    for shop,positions in [('florist',FLOWER_TRAYS),('market',FRUIT_CARTS)]:
        title=shop.title()
        threshold=pt('enter'+title)
        x=threshold[0];b=threshold[1]
        m=shop=='market'
        reach=1.232 if m else .928
        depth=.031 if m else .149
        dx=1 if m else -1
        rollers=dict(halfBase=.796 if m else .461,radius=.032 if m else .0295,
            handle=[.918 if m else -.529,0.,.964],apron=[-CH-.464,-CH-.129],sillEnd=-CH+(.046 if m else .2845),
            inside=.044 if m else .027)
        z=.051 if m else .043
        storage=[x,depth+reach,z]
        segment('handling'+title,shop+'Till',shop+'Port',[pt('staff'+title),storage],shop=shop)
        segment('roll'+title,shop+'Port',shop+'Door',
                [storage,[x,.077,z],[x,b+.3,z],threshold],shop=shop,door=shop)
        for j,(px,py,pz) in enumerate(positions):
            poses=[[x,b-reach,dx*pi*.5],[x,-3.058,dx*pi*.5]]
            # Rotate at the wider pavement before nearing the permanent stand.
            for k in range(1,13):
                t=k/12
                yaw=dx*(1.-t)*pi*.5
                poses.append([x-dx*(.986 if m else .565)*t,-3.058+.133*t*t,yaw])
            poses.extend([[px+.143*dx,-2.576,0.],[px,py,0.]])
            staff=[threshold]
            for i,(cx,cy,yaw) in enumerate(poses[1:]):
                xx=cx+reach*dx*cos(yaw)
                yy=cy+reach*dx*sin(yaw)
                staff.append([xx,yy,foot_height(xx,yy)])
            tag=title+str(j)
            segment('push'+tag,shop+'Door',shop+'Cart'+str(j),staff,shop=shop,slot=j,
                    handling=True,cart=poses,door=shop,grip=reach,rollers=rollers,cartKind='cart' if m else 'buckets')
            return_path=[staff[-1][:2],(staff[-1][0],-2.836),(x,-2.881),(x,-2.154)]
            segment('release'+tag,shop+'Cart'+str(j),shop+'Door',profile(return_path,foot_height)+[threshold],shop=shop,slot=j,door=shop)

