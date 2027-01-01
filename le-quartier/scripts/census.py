"""Visible foot traffic, measured at the camera from the fixed depth map."""
from pathlib import Path
import json
from matplotlib import use
use('Agg')
from matplotlib import pyplot as plt
from matplotlib.ticker import FixedLocator
from matplotlib.lines import Line2D
import numpy as np
root=Path(__file__).absolute().parents[1]
folder=root/'review'/'07-release'/'physics'
q=json.loads((folder/'occupancy.json').read_text())
ink='#243938'; rain='#296665';sun='#94392f';base='#f6f2e9'
fig=plt.figure(figsize=(14,7.85),facecolor=base)
fig.text(.054,.905,'On foot at the corner',family='serif',color=ink,fontsize=29)
fig.text(.95,.914,'LE QUARTIER    /    PARIS IXᵉ     •    04',ha='right',color=ink,fontsize=11)
fig.add_artist(Line2D([.054,.95],[.874,.874],lw=.8,color=ink))
fig.text(.054,.821,'People in the opening view, by hour in Paris',color=ink,fontsize=15)
fig.text(.95,.821,'Mean and middle 80% of observations',color=ink,fontsize=12,ha='right')
ax=fig.add_axes([.083,.277,.862,.46],facecolor=base)
for side,s in ax.spines.items():
    s.set_color(ink);s.set_linewidth(.72);s.set_visible(side=='bottom')
ax.tick_params(colors=ink,labelsize=11,pad=8,axis='both',length=0)
ax.set_xticks(np.arange(0,25,3),['%02d.00'%k for k in range(0,25,3)])
ax.set_xlim(0,24)
peak=max(d['group']['p90'] for k in ['clear','rain'] for d in q[k]['hourly'])
limit=4*np.ceil(peak/4)
ax.set_ylim(0,limit+.25)
ax.set_yticks(np.arange(0,limit+.1,4))
ax.grid(axis='y',color=ink,linewidth=.7,alpha=.24)
ax.set_axisbelow(True)
for k,label,color in [('clear','17 June   /   Clear',sun),('rain','16 June   /   Rain',rain)]:
    rows=[d['group'] for d in q[k]['hourly']]
    x=np.arange(len(rows))+.5
    y=[d['mean'] for d in rows]
    ax.fill_between(x,[d['p10'] for d in rows],[d['p90'] for d in rows],facecolor=color,alpha=.125,linewidth=0)
    ax.plot(x,y,lw=2.2,marker='o',ms=4.8,markeredgecolor=base,mew=.7,color=color,label=label)
ax.legend(frameon=False,loc='upper left',labelcolor=ink,fontsize=12)
clear=q['clear'];wet=q['rain']
fig.text(.054,.163,'Between 08.00 and 19.00 the median was %d in clear weather and %d in rain. The daylight comparison has %d.'%(clear['main']['group']['median'],wet['main']['group']['median'],clear['reference']['people']),fontsize=13.3,color=ink)
fig.text(.054,.106,'Every %d seconds across two full days in June 2026. A person counts if two of six sample points are visible against the fixed scene.'%clear['step'],fontsize=10.4,color=ink)
fig.text(.054,.074,'Includes seated guests on the pavement. The estimate excludes occlusion by other moving people and vehicles. Days have different schedules.',fontsize=10.4,color=ink)
fig.savefig(folder/'occupancy.png',dpi=180)

