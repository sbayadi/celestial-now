import { Body, Ecliptic, GeoVector, MakeTime } from 'astronomy-engine'
import { DateTime } from 'luxon'
import { cities } from './observation'

export const firstBirthDate = '1900-01-01'
export const emptyBirth = { date: '', time: '', cityId: '' }
export type BirthData = typeof emptyBirth

export const zodiac = [
  'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
  'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces',
] as const

export const natalBodies = [
  Body.Sun, Body.Moon, Body.Mercury, Body.Venus, Body.Mars, Body.Jupiter,
  Body.Saturn, Body.Uranus, Body.Neptune, Body.Pluto,
] as const

export type NatalBody = (typeof natalBodies)[number]
export type NatalPosition = { body: NatalBody; longitude: number }
export type NatalResult = { birth: BirthData; utc: string; positions: NatalPosition[] }

export function resolveBirthTime(birth: BirthData, now = DateTime.now()): DateTime<true>[] {
  const city = cities.find(({ id }) => id === birth.cityId)
  if (!city) throw new Error('Choose your birth city.')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birth.date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(birth.time)) {
    throw new Error('Enter a valid birth date and time.')
  }
  const civilTime = `${birth.date}T${birth.time}`
  const local = DateTime.fromISO(civilTime, { zone: city.timeZone })
  if (!local.isValid) throw new Error('Enter a valid calendar date and time.')
  if (birth.date < firstBirthDate) throw new Error('Choose a birth date in 1900 or later.')
  if (local.toFormat("yyyy-MM-dd'T'HH:mm") !== civilTime) {
    throw new Error('This local time did not occur because the city’s clocks changed. Check your recorded birth time.')
  }
  const candidates = local.getPossibleOffsets().sort((a, b) => a.toMillis() - b.toMillis())
  if (!candidates.some((candidate) => candidate <= now)) throw new Error('Birth time must be in the past.')
  return candidates
}

export function calculateNatal(birth: BirthData, instant: DateTime<true>): NatalResult {
  // GeoVector corrects for light travel time and aberration. Ecliptic uses the true equinox of date.
  const time = MakeTime(instant.toJSDate())
  const positions = natalBodies.map((body) => ({
    body,
    longitude: Ecliptic(GeoVector(body, time, true)).elon,
  }))
  if (!positions.every(({ longitude }) => isLongitude(longitude))) {
    throw new Error('The calculation returned an invalid position. Try a different date.')
  }
  return { birth, utc: instant.toUTC().toISO(), positions }
}

function isLongitude(value: unknown): value is number {
  return typeof value === 'number' && value >= 0 && value < 360
}

export function readSavedNatal(storageKey: string): NatalResult | null {
  try {
    const saved = localStorage.getItem(storageKey)
    if (!saved) return null
    const { birth, utc, positions } = JSON.parse(saved) as NatalResult
    if (!resolveBirthTime(birth).some((instant) => instant.toUTC().toISO() === utc)) return null
    if (!Array.isArray(positions) || positions.length !== natalBodies.length ||
        !natalBodies.every((body, index) => positions[index]?.body === body && isLongitude(positions[index].longitude))) {
      return null
    }
    return { birth, utc, positions }
  } catch {
    return null
  }
}
