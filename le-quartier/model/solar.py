"""NOAA fractional-year approximation. UTC instants, azimuth east from north."""
from math import *
from datetime import datetime,timezone
from plan import LOCATION
MATCH="2026-06-17T10:42:00Z"
def direction(instant=MATCH,lat=LOCATION['latitude'],lon=LOCATION['longitude'],bearing=LOCATION['xBearing']):
    if isinstance(instant,str):instant=datetime.fromisoformat(instant.replace("Z","+00:00"))
    d=instant.astimezone(timezone.utc)
    h=d.hour+d.minute/60+d.second/3600+d.microsecond/36e8
    g=2*pi/365*(d.timetuple().tm_yday-1+(h-12)/24)
    eq=229.18*(.000075+.001868*cos(g)-.032077*sin(g)-.014615*cos(2*g)-.040849*sin(2*g))
    dec=.006918-.399912*cos(g)+.070257*sin(g)-.006758*cos(2*g)+.000907*sin(2*g)-.002697*cos(3*g)+.00148*sin(3*g)
    ha=radians((60*h+eq+4*lon)/4-180)
    return solar(dec,ha,lat,bearing)
def solar(dec,ha,lat=LOCATION['latitude'],bearing=LOCATION['xBearing']):
    l=radians(lat)
    el=asin(sin(l)*sin(dec)+cos(l)*cos(dec)*cos(ha))
    az=(degrees(atan2(sin(ha),cos(ha)*sin(l)-tan(dec)*cos(l)))+180)%360
    delta=radians(az-bearing)
    vec=(cos(el)*cos(delta),-cos(el)*sin(delta),sin(el))
    return dict(direction=vec,altitude=degrees(el),azimuth=az,declination=degrees(dec),hourAngle=degrees(ha))
if __name__=='__main__':print(direction())

