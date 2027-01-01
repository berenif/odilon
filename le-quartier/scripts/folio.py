"""An offline field guide. Build links from the exact observed takes.
Never link this guide, a reference image or a test image into the street.
"""
from pathlib import Path
from html import escape
import json
from datetime import datetime
from zoneinfo import ZoneInfo
from html.parser import HTMLParser
import argparse

ROOT=Path(__file__).absolute().parents[1]
OUT=ROOT/'review'
PARIS=ZoneInfo('Europe/Paris')
OPEN='../dist/Le-Quartier.html?review&take='
nav=[];parts=[]
def heading(num,anchor,short,name,desc):
    nav.append(f'<a href="#{anchor}">{num} &nbsp;{escape(short)}</a>')
    parts.append(f'<section id="{anchor}"><div class="heading"><div><span class="label">{num} &nbsp; / &nbsp; {escape(short)}</span><h2>{escape(name)}</h2></div><p class="text">{desc}</p></div>')
def links(items):
    return '<div class="links">'+''.join(f'<a href="{escape(path)}">{escape(label)}</a>' for label,path in items)+'</div>'
def end(items):
    parts.append(links(items)+'</section>')
def photo(path,alt,source=None):
    e=escape(alt)
    return f'<figure><a class="pic" href="{path}"><img loading="lazy" src="{source or path}" alt="{e}"></a><figcaption>{e}</figcaption></figure>'
def pair(a,b,style=''):
    parts.append(f'<div class="pair {style}">{a}{b}</div>')
def prose(s):parts.append(f'<p class="statement">{s}</p>')
def slide(light,full,one,two):
    a=escape(one);b=escape(two)
    parts.append(f'<figure><div class="plate slide"><img loading="lazy" src="{full}" alt="{b}"><img loading="lazy" src="{light}" class="over" alt="{a}"><input type="range" min="0" max="100" step=".1" value="50" aria-label="Move the comparison line"></div><figcaption class="caption"><a href="{full}">{b}</a><span>Drag to compare</span><a href="{light}">{a}</a></figcaption></figure>')
def photos(label,images):
    buttons=[]
    for i,(name,source,t) in enumerate(images):
        buttons.append(f'<button type="button" aria-pressed="{"false" if i else "true"}" data-file="{source}" data-caption="{escape(t)}">{escape(name)}</button>')
    first,file,text=images[0]
    parts.append(f'<figure class="photos"><div class="btns" role="group" aria-label="{label}">{"".join(buttons)}</div><a class="pic" href="{file}"><img loading="lazy" alt="{escape(text)}" src="{file}"></a><figcaption class="caption"><strong aria-live="polite">{escape(text)}</strong><a href="{file}">Full image ↗</a></figcaption></figure>')
def plots(label,base,entries):
    photos(label,[(a,base+'/'+b+'.png',c) for a,b,c in entries])
def records(phase):
    return json.loads((OUT/phase/'replays.json').read_text())['takes']
def clips(phase):
    data=records(phase)
    rows=[]
    for take,d in data.items():
        local=datetime.fromtimestamp(d['ms']/1000,PARIS)
        stamp=local.strftime('%a %d %b<br>%H.%M.%S')
        row=f'<tr><td>{stamp}</td><td>{escape(d["title"])}</td><td>'
        for suffix,tag in [('jpg','Frames'),('mp4','Movie')]:
            path=phase+'/frames/'+take+'.'+suffix
            if (OUT/path).is_file():row+=f'<a href="{path}">{tag}</a>'
        row+=f'<a href="{escape(OPEN+take)}">Replay ↗</a></td></tr>'
        rows.append(row)
    parts.append(f'<details><summary>All {len(data)} replays in this chapter</summary><table><thead><tr><th>June 2026</th><th>What to watch</th><th>Open</th></tr></thead><tbody>{"".join(rows)}</tbody></table></details>')
def movie(path,caption):
    if (OUT/(path+'.mp4')).is_file():
        return f'<figure><video preload="metadata" playsinline controls style="display:block;width:100%;height:auto" src="{path}.mp4"></video><figcaption>{caption}</figcaption></figure>'
    return photo(path+'.jpg',caption)
def layout():
    heading('01','plan','Plan','A corner cut on the bias','The bakery doors sit on a diagonal between two streets. The avenue carries two lanes. The narrower one-way street arrives at a T. The two massing studies use the same camera.')
    slide('01-model/recessed.png','01-model/flush.png','Recessed fourth floor, selected','Flush fourth floor')
    prose('The recess leaves space for a planted terrace across the corner. The bakery threshold projects to (576, 439) and the edge of the roof terrace to (602, 150.3) on the 1280 × 720 comparison grid. Both streets follow the exact 45° plan. The supplied view has shallower, unequal slopes, so some of the long edges and crossings diverge. The dimensions are estimates.')
    pair(photo('01-model/dimensioned-plan.png','The 120 m square, street widths, thresholds and camera.'),photo('01-model/overlay.png','Hand-traced landmarks from the supplied image over the recessed study.'))
    end([('Compare with a local copy of the reference','01-model/compare.html'),('Measured differences','01-model/landmarks.json'),('First review','01-model/README.md')])

    heading('02','stone','Architecture','Above the boulangerie','Three rows of limestone apartments lead up to the fourth-floor pavilion. The terrace edge screens the planting beds. Behind the glass, each of the 16 homes has its own furniture plan.')
    plots('Architectural details','02-architecture',[
        ('Daylight','warm-daylight','Architectural study in warm light, before the final populations and lighting passes.'),
        ('Bakery','bakery-3x','The timber corner, folded valance, display shelving and bread.'),
        ('Windows','windows-3x','Setbacks, reveal depth, curtains, plants and rail shadows.'),
        ('Roof','roof-3x','Glazed fourth storey, planted edge, garden seating and ventilation.'),
        ('Crossings','crossings-3x','The two ramps and their bands of raised warning studs.')])
    pair(photo('02-architecture/home-sightlines.jpg','One sightline per apartment, marked on the projected scene.'),photo('02-architecture/home-details.jpg','The same 16 openings, enlarged.'))
    end([('Apartment sight tests','02-architecture/rays.json'),('Compare the framing','02-architecture/compare.html'),('Architecture review','02-architecture/independent.md'),('Interior paths','02-architecture/circulation-review.md')])

    heading('03','day','Light','Six changes of light','In June, the first light arrives before six. After ten at night, the shops have closed and the last of the sky is still visible in the glass. These tests hold the buildings and camera still.')
    plots('Lighting studies','03-light',[
        ('05.46','sunrise','Before opening. The bakery is preparing for the morning.'),
        ('12.42','midday','June comparison daylight.'),
        ('21.56','sunset','The evening shadows have crossed the street.'),
        ('22.36','blue-hour','Blue hour, with individual lights in the homes.'),
        ('00.00','midnight','Streetlights and occasional lit rooms.'),
        ('Rain','rain','The same midday view with rain and reduced direct sun.')])
    prose('The fixed architecture is ray-traced in Blender. Separate light groups, solar visibility samples and the measured depth of the street let the browser relight this view without rendering the buildings at every frame.')
    end([('All six plates','03-light/hours.jpg'),('Depth probes','03-light/probes/contacts.jpg'),('Street reflections','03-light/reflections.jpg'),('Compare the framing','03-light/compare.html'),('Lighting review','03-light/independent-study.md')])


    heading('04','journeys','Street','Who gives way?','The cars keep right. People crossing at the zebras take priority. Follow the point where a shoe stays still on the ground, or watch the front wheels change angle as a van backs into the bay.')
    pair(movie('04-street/frames/crossing','The cyclist approaches, stops and puts a foot down.'),movie('04-street/frames/shower','A wet Tuesday. Watch the two drivers at the crossing.'))
    pair(photo('04-street/studio/ride-v8.png','Thomas, his backpack and the bicycle in the Blender studio.'),photo('04-street/studio/yvette-v9.png','Yvette walking, with a belted coat and leather handbag.'))
    prose('The cast uses individual models with articulated joints. The bicycle has moving cranks, pedal platforms, steering and separate wheels. A fixed world-space contact holds the toe on the ground when the rider stops. Five sections shape the trench coat around the moving legs.')
    clips('04-street')
    end([('Shop and doorway paths','02-architecture/services.png'),('Turning clearance','02-architecture/junction.png'),('Tests of the coat in motion','04-street/drape.json'),('Independent cast review','04-street/people-independent.md')])

    heading('05','life','Routines','Behind the glass','The first staff arrive long before the queue. Watch the counters, the flats above them and the dinner table on the roof. The replays use weekday and weekend schedules.')
    plots('Routines','07-release/04-life',[
        ('Early baking','baking','Getting the bakery ready before service.'),
        ('Raising the curtain','opening','A weekday morning in the residence.'),
        ('Reading','reading','An early reader in one of the apartments.'),
        ('Fresh flowers','flowers','Rolling the flower display out through the door.'),
        ('Taking over','relief','The bakery changes shifts.'),
        ('Dinner','dinner','At the roof terrace on Sunday evening.'),
        ('Closing','closing','A shop at the end of the working day.'),
        ('Late','quiet','A quiet street before dawn.')])
    pair(movie('05-life/frames/coffee','At the café. The cup and its handle move between hands.'),movie('05-life/frames/watering','On the terrace. The resident tends the potted plants.'))
    clips('05-life')
    end([('Weekday record','05-life/2026-06-17.json'),('Saturday','05-life/2026-06-20.json'),('Sunday','05-life/2026-06-21.json'),('Shop schedules','05-life/README.md'),('Transaction checks','05-life/orders.json')])

    heading('06','views','Integration','The same minute','Blender evaluates the keyed poses and traces light through the entire model. WebGL lights the moving meshes over separately lit building layers. Drag across the frame to compare them.')
    slide('07-release/01-framing/corner.png','06-browser/integrated.png','WebGL 2','Blender Cycles')
    prose('Both views use the same projection, weather, local time, routes and movement. Notice the differences at glass edges and in the softness of the shadows. The offline window keeps the published lighting and motion in a single document.')
    pair(photo('06-browser/rain/crossing.png','A second Blender take, with wind, rain, shelter and wet paving.'),photo('07-release/03-access/shower.png','The same wet junction, from the browser.'))
    end([('Editable Blender scene','../build/Le-Quartier.blend'),('Linear lighting master','../build/Le-Quartier-lighting.exr'),('Manifest','../../docs/le-quartier/assets/scene.json'),('Browser and Blender notes','06-browser/README.md'),('Build instructions','../docs/build.md')])

    heading('07','review','Review','Back to the window','The final inspection follows the bakery across the day, then across the seasons. The summer leaves filter sunlight. In winter the apartments beyond the trees come into view.')
    plots('Weather and seasons','07-release/05-conditions',[
        ('Daylight','daylight','Comparison daylight, June.'),
        ('Rain','rain','Light reflected on wet pavement.'),
        ('Sunrise','dawn','First light in June.'),
        ('Sunset','sunset','Late evening in June.'),
        ('Blue hour','blue','The street lamps take over.'),
        ('Midnight','midnight','The first minutes of Wednesday in Paris.'),
        ('Cloud','cloud','A July morning under cloud.'),
        ('Autumn','autumn','Blowing leaves in October.'),
        ('Fog','mist','An overcast morning in November.'),
        ('Winter','winter','Bare branches in December.'),
        ('Spring','morning','Spring, just after the change of clocks.')])
    rounds=[('Framing, massing and rooflines','01-framing'),('Façades, rooms, shops and street details at 3×','02-craft'),
        ('Pedestrian routes, priority, parking and loading','03-access'),('Occupancy and movement through the day','04-life'),('Conditions, seasons and screens','05-conditions')]
    parts.append('<ol class="steps">'+''.join(f'<li>{escape(name)}<a href="07-release/{key}/overview.jpg">View plates ↗</a></li>' for name,key in rounds)+'</ol>')
    parts.append(photo('07-release/physics/occupancy.png','Screen-space counts on two days, clear and wet.'))
    end([('Full review notes','07-release/README.md'),('Seven-day test','07-release/physics/week.json'),('Spring time change','07-release/physics/spring.json'),('Autumn time change','07-release/physics/autumn.json'),('Test instructions','../docs/test.md')])

class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.local=set()
    def handle_starttag(self,tag,attrs):
        for k,v in attrs:
            if k not in ('href','src','data-file') or not v or v.startswith(('#','https:')):continue
            self.local.add(v.split('?')[0])
def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--study',action='store_true',help='allow unfinished plates during development')
    args=parser.parse_args()
    layout()
    page=(ROOT/'scripts/folio.html').read_text().replace('@@NAV@@',''.join(nav)).replace('@@BODY@@','\n'.join(parts))
    inspection=Links()
    inspection.feed(page)
    missing=sorted(p for p in inspection.local if not (OUT/p).is_file())
    print(len(nav),'chapters',len(inspection.local),'local assets',len(missing),'missing')
    if missing and not args.study:raise SystemExit('\n'.join(missing))
    dest=OUT/'index.html' if not args.study else ROOT/'work/guide.html'
    dest.write_text(page)
if __name__=='__main__':main()
