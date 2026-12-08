import {
  Body, Equator, Horizon, HorizonFromVector, MakeTime, Observer,
  RotateVector, Rotation_EQJ_HOR, Vector,
} from 'astronomy-engine'
import type { ObservationLocation } from './observation'
import stars from './data/hyg-stars.json' with { type: 'json' }
import constellations from './data/constellations.json' with { type: 'json' }

const radians = Math.PI / 180
const solarSystemBodies = [
  { id: Body.Moon, type: 'Natural satellite', description: 'The Moon is Earth’s only natural satellite.' },
  { id: Body.Mercury, type: 'Planet', description: 'Mercury is the smallest planet and the closest to the Sun.' },
  { id: Body.Venus, type: 'Planet', description: 'Venus has a thick atmosphere dominated by carbon dioxide.' },
  { id: Body.Mars, type: 'Planet', description: 'Iron minerals in the surface dust give Mars its reddish color.' },
  { id: Body.Jupiter, type: 'Planet', description: 'Jupiter is the largest planet in the solar system.' },
  { id: Body.Saturn, type: 'Planet', description: 'Saturn’s prominent rings are made mostly of ice particles.' },
  { id: Body.Uranus, type: 'Planet', description: 'Uranus is an ice giant that rotates nearly on its side.' },
  { id: Body.Neptune, type: 'Planet', description: 'Neptune is the farthest planet from the Sun.' },
] as const

const catalog = stars.map((star) => {
  const ra = star.raHours * 15 * radians
  const dec = star.decDegrees * radians
  return {
    ...star,
    direction: [
      Math.cos(dec) * Math.cos(ra),
      Math.cos(dec) * Math.sin(ra),
      Math.sin(dec),
    ] as const,
  }
})

function position(azimuth: number, altitude: number) {
  return { azimuth, altitude, aboveHorizon: altitude >= 0 }
}

type Location = Pick<ObservationLocation, 'latitude' | 'longitude'>
export type TrackableObject = { type: 'star'; id: number }
  | { type: 'body'; id: (typeof solarSystemBodies)[number]['id'] }

export type SkySelection = TrackableObject | { type: 'constellation'; id: string }

export function catalogSelection(key: string): SkySelection | null {
  const star = catalog.find(({ id }) => key === 'star:' + id)
  if (star) return { type: 'star', id: star.id }
  const body = solarSystemBodies.find(({ id }) => key === 'body:' + id)
  if (body) return { type: 'body', id: body.id }
  const constellation = constellations.find(({ id }) => key === 'constellation:' + id)
  return constellation ? { type: 'constellation', id: constellation.id } : null
}

export function eveningCandidates(): { object: TrackableObject; name: string }[] {
  return [
    ...solarSystemBodies.map(({ id }) => ({ object: { type: 'body' as const, id }, name: id })),
    ...catalog.filter(({ magnitude, name }) => magnitude <= 2.5 && !/^(HIP|HYG) /.test(name))
      .map(({ id, name }) => ({ object: { type: 'star' as const, id }, name })),
  ]
}

function starPosition(star: (typeof catalog)[number], time: ReturnType<typeof MakeTime>,
  rotation: ReturnType<typeof Rotation_EQJ_HOR>) {
  const { direction, ...details } = star
  // An empty refraction mode gives geometric altitude in Astronomy Engine.
  const horizontal = HorizonFromVector(RotateVector(rotation, new Vector(...direction, time)), '')
  return { ...details, ...position(horizontal.lon, horizontal.lat) }
}

function bodyPosition(body: (typeof solarSystemBodies)[number], time: ReturnType<typeof MakeTime>,
  observer: Observer) {
  const equatorial = Equator(body.id, time, observer, true, true)
  // Omit refraction to get the topocentric center relative to the geometric horizon.
  const horizontal = Horizon(time, observer, equatorial.ra, equatorial.dec)
  return { ...body, name: body.id, ...position(horizontal.azimuth, horizontal.altitude),
    aboveHorizon: horizontal.altitude > 0 }
}

export function objectPositionAt(location: Location, object: TrackableObject) {
  const observer = new Observer(location.latitude, location.longitude, 0)
  if (object.type === 'star') {
    const star = catalog.find(({ id }) => id === object.id)
    if (!star) throw new Error('Unknown catalog star.')
    return (millis: number) => {
      const time = MakeTime(new Date(millis))
      return starPosition(star, time, Rotation_EQJ_HOR(time, observer))
    }
  }
  const body = solarSystemBodies.find(({ id }) => id === object.id)
  if (!body) throw new Error('Unknown solar system body.')
  return (millis: number) => bodyPosition(body, MakeTime(new Date(millis)), observer)
}

export function calculateSky(location: Location, instant: Date) {
  const observer = new Observer(location.latitude, location.longitude, 0)
  const time = MakeTime(instant)
  const rotation = Rotation_EQJ_HOR(time, observer)
  const starPositions = catalog.map((star) => starPosition(star, time, rotation))
  const bodies = solarSystemBodies.map((body) => bodyPosition(body, time, observer))
  return { stars: starPositions, bodies, constellations }
}
