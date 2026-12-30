// Bulletins de test inventés. Horodatage UTC et unités du service demandé.
const current_units={time:'unixtime',interval:'seconds',temperature_2m:'°C',relative_humidity_2m:'%',
  precipitation:'mm',snowfall:'cm',weather_code:'wmo code',cloud_cover:'%',cloud_cover_low:'%',
  visibility:'m',wind_speed_10m:'m/s',wind_direction_10m:'°',wind_gusts_10m:'m/s',
  direct_normal_irradiance_instant:'W/m²',diffuse_radiation_instant:'W/m²'};

export function bulletinAt(time,values={}){
  return {latitude:48.879,longitude:2.335,current_units:{...current_units},
    current:{interval:900,time:Math.floor(time/1000),temperature_2m:18,relative_humidity_2m:67,
      precipitation:0,snowfall:0,weather_code:1,cloud_cover:18,cloud_cover_low:9,
      visibility:32000,wind_speed_10m:5,wind_direction_10m:284,wind_gusts_10m:9,
      direct_normal_irradiance_instant:726,diffuse_radiation_instant:118,...values}};
}

export const shower={precipitation:1.75,weather_code:63,relative_humidity_2m:97,cloud_cover:99,
  cloud_cover_low:93,visibility:2550,wind_speed_10m:8,wind_gusts_10m:15,
  direct_normal_irradiance_instant:0,diffuse_radiation_instant:91};
export const fog={weather_code:45,cloud_cover:100,cloud_cover_low:100,visibility:570,wind_speed_10m:1.5,
  relative_humidity_2m:100,direct_normal_irradiance_instant:0,diffuse_radiation_instant:80};

export function archiveFixture(sat=false){
  const dni='direct_normal_irradiance_instant',dhi='diffuse_radiation_instant';
  const hourly_units={time:'unixtime',[dni]:'W/m²',[dhi]:'W/m²'};
  if(!sat)Object.assign(hourly_units,{cloud_cover:'%',cloud_cover_low:'%'});
  const hourly=Object.fromEntries(Object.keys(hourly_units).map(k=>[k,[]]));
  for(let day=2;day<=5;day++){
    const cloudy=day%2===1;
    for(let i=0;i<180;i+=sat?10:60){
      hourly.time.push(Date.UTC(2026,3,day,10,i)/1000);
      hourly[dni].push((cloudy?12:762)+(i%60?230:sat?8:0));
      hourly[dhi].push((cloudy?185:115)-(sat?6:0));
      if(!sat){
        hourly.cloud_cover.push(cloudy?90:15);
        hourly.cloud_cover_low.push(cloudy?83:1);
      }
    }
  }
  return {latitude:48.871,longitude:2.337,utc_offset_seconds:0,hourly_units,hourly};
}
