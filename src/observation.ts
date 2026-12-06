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
