import { DateTime } from 'luxon'

export const cities = [
  { id: 'moscow', name: 'Moscow', latitude: 55.75204, longitude: 37.61781, timeZone: 'Europe/Moscow' },
  { id: 'london', name: 'London', latitude: 51.50853, longitude: -0.12574, timeZone: 'Europe/London' },
  { id: 'new-york', name: 'New York', latitude: 40.71427, longitude: -74.00597, timeZone: 'America/New_York' },
  { id: 'sydney', name: 'Sydney', latitude: -33.86785, longitude: 151.20732, timeZone: 'Australia/Sydney' },
] as const

export type City = (typeof cities)[number]

export type ObservationLocation = {
  name: string
  latitude: number
  longitude: number
  timeZone: string
  timeZoneNote?: string
}

export function currentObservationLocation({ latitude, longitude }: GeolocationCoordinates): ObservationLocation {
  const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const hasBrowserZone = Boolean(browserZone && DateTime.now().setZone(browserZone).isValid)

  return {
    name: 'Current location',
    latitude,
    longitude,
    timeZone: hasBrowserZone ? browserZone : 'UTC',
    timeZoneNote: hasBrowserZone
      ? 'Browser time zone, unverified for your coordinates.'
      : 'Browser time zone unavailable. Tonight uses 22:00 UTC.',
  }
}

export function observationTime(now: Date, timeZone: string, mode: string) {
  const localNow = DateTime.fromJSDate(now, { zone: timeZone })
  if (mode !== 'Tonight') return localNow

  const evening = localNow.set({ hour: 22, minute: 0, second: 0, millisecond: 0 })
  return evening < localNow ? evening.plus({ days: 1 }) : evening
}

export function resolveObservationTime(date: string, time: string, zone: string) {
  const civil = `${date}T${time}`
  const local = DateTime.fromISO(civil, { zone })
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(civil) || !local.isValid) {
    return { candidates: [], error: 'Enter a valid date and time.' }
  }
  if (local.toFormat("yyyy-MM-dd'T'HH:mm") !== civil) {
    return { candidates: [], error: 'This local time did not occur because the city’s clocks changed.' }
  }
  return { candidates: local.getPossibleOffsets().sort((a, b) => a.toMillis() - b.toMillis()), error: '' }
}

export function eveningWindow(time: DateTime) {
  const date = time.hour < 6 ? time.minus({ days: 1 }) : time
  const start = date.set({ hour: 18, minute: 0, second: 0, millisecond: 0 })
  const end = start.plus({ days: 1 }).set({ hour: 6 })
  return { start, end }
}
