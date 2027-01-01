# 05   Behind the windows

[Wednesday](2026-06-17.json) · [Saturday](2026-06-20.json) · [Sunday](2026-06-21.json) · [Review bookmarks](replays.json) · [Editable calendar](../../assets/calendar.json)

These three day records contain the full sequence of activities and movements of each household and each shop, including time away. The entries use UTC instants. The local calendar, opening hours and day boundaries use Europe/Paris. In June, add two hours to the recorded UTC times. The schedule uses its own weekday and weekend times, with stable daily variations for the same seed.

| Day in Paris | Homes away all day | Homes going out and coming back | Open businesses |
| --- | --- | ---: | ---: |
| Wednesday 17 June | L1A, L1C, L3D, L4A | 12 | 4 |
| Saturday 20 June | L2C, L4A | 14 | 4 |
| Sunday 21 June | L1C, L3B | 14 | 4 |

An empty apartment can remain dark for the entire day. In occupied homes, the two room circuits are separate. At the window, the household member uses the stop nearest a reachable pane. The kitchen counter, seat and bed each have a separate path from the interior circulation network. The person leaving a flat continues through the stair and entrance routes. The field of view includes only portions of these paths. See the [sightline key](../02-architecture/home-sightlines.jpg) to locate a home.

## At home

* [Weekday curtain](../../dist/Le-Quartier.html?review&take=opening), [Saturday shutter](../../dist/Le-Quartier.html?review&take=shutters), [reading](../../dist/Le-Quartier.html?review&take=reading) and [last light](../../dist/Le-Quartier.html?review&take=closing)
* [Watering](../../dist/Le-Quartier.html?review&take=watering), [setting the roof table](../../dist/Le-Quartier.html?review&take=table) and [Sunday supper](../../dist/Le-Quartier.html?review&take=dinner)
* [Saturday evening](../../dist/Le-Quartier.html?review&take=evening) and [the quiet street before dawn](../../dist/Le-Quartier.html?review&take=quiet)

## Shops

The weekly schedule starts on Monday. Public hours are independent of staff preparation and clean-up. The florist is closed on Mondays. Sunday service ends at 14.00 in the bakery, 14.30 at the florist and 13.30 in the market. The café continues to 20.30. Stock and delivery times can be changed in the calendar.

| Business | Where to watch |
| --- | --- |
| Bakery | [Preparation](../../dist/Le-Quartier.html?review&take=baking) · [service](../../dist/Le-Quartier.html?review&take=queue) · [lock-up](../../dist/Le-Quartier.html?review&take=bakery) |
| Florist | [Set out the flowers](../../dist/Le-Quartier.html?review&take=flowers) · [water the stock](../../dist/Le-Quartier.html?review&take=mist) · [return indoors](../../dist/Le-Quartier.html?review&take=florist) |
| Greengrocer | [Arrange the crates](../../dist/Le-Quartier.html?review&take=fruit) · [bring in the carts](../../dist/Le-Quartier.html?review&take=market) |
| Café | [Set the terrace](../../dist/Le-Quartier.html?review&take=coffee) · [serve lunch](../../dist/Le-Quartier.html?review&take=cafe) · [clear the tables](../../dist/Le-Quartier.html?review&take=clear) |

The [baker’s replacement](../../dist/Le-Quartier.html?review&take=relief) arrives around 13.09 on Wednesday. The [florist changes shifts](../../dist/Le-Quartier.html?review&take=exchange) around 14.10. On long days, a second employee enters by the public door and crosses the shop before the first one can leave. Deliveries and trips out to the flower carts reserve the service position. No new order can start if the attendant will be away before collection.

The [counter tests](orders.json) track a single purchase as it changes hands. In the bakery a paper bag slides over the glass case. At the florist and market two people exchange the stems or a basket. At the café the cup comes back to the server. [Embree measurements](sales-clearance.json) check the corresponding mesh edges and the paths of moving vertices against static fixtures in clear weather and rain. These tests do not certify every finger or resolve the deformation of a soft bag.

The links set only time, weather and crop. No extra residents, shoppers or traffic are inserted when the links are opened. Regenerate the day records and rehearsal checks after changing a calendar or route.

```bash
node scripts/life.mjs
node scripts/replay.mjs
bash scripts/check_cast.sh
```
