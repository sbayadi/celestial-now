import { DateTime } from 'luxon'
import { cities } from './observation'
import { catalogSelection, type SkySelection } from './sky'

export function readSharedSky(search: string) {
  const params = new URLSearchParams(search)
  const city = cities.find(({ id }) => id === params.get('city'))
  const utc = params.get('at')
  const object = params.get('object')
  if (!city || !utc || !object || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(utc)) return null

  const instant = DateTime.fromISO(utc, { zone: city.timeZone })
  const selection = catalogSelection(object)
  return instant.isValid && instant.toUTC().toISO() === utc && selection
    ? { city, instant, selection }
    : null
}

export function sharedSkyUrl(cityId: string, instant: DateTime, selection: SkySelection) {
  const params = new URLSearchParams({
    city: cityId,
    at: instant.toJSDate().toISOString(),
    object: `${selection.type}:${selection.id}`,
  })
  const url = new URL(window.location.href)
  if (import.meta.env.BASE_URL === '/') {
    url.search = params.toString()
    url.hash = ''
  } else {
    url.search = ''
    url.hash = `/atlas?${params}`
  }
  return url.href
}
