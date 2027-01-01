// Schedules use wall time in the city, even when the browser is elsewhere.
// In modern Paris and New York the offset changes on a whole UTC hour.
export function cityOffset(timeZone) {
  const hour = 3600000
  const formatter = new Intl.DateTimeFormat('fr-FR-u-ca-gregory-nu-latn', {
    timeZone, hourCycle:'h23', year:'numeric', month:'2-digit',
    day:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit'
  })
  const offsets = new Map()
  return ms => {
    const key = Math.floor(ms / hour)
    if (!offsets.has(key)) {
      const sample = key * hour
      const a = Object.fromEntries(formatter.formatToParts(sample).map(p => [p.type, +p.value]))
      if (offsets.size >= 2048) offsets.clear()
      offsets.set(key, Date.UTC(a.year,a.month-1,a.day,a.hour,a.minute,a.second) - sample)
    }
    return offsets.get(key)
  }
}
