import { DateTime } from 'luxon'
import { describe, expect, it } from 'vitest'
import { cities, resolveObservationTime } from '../src/observation'
import { calculateObservationPath } from '../src/observationPath'
import { readSharedSky } from '../src/shareSky'
import { clipDirections, horizontalDirection } from '../src/skySegments'

describe('Custom', () => {
  const newYork = cities.find(({ id }) => id === 'new-york')!

  it('converts the selected city’s local time to UTC on the next day', () => {
    const { candidates, error } = resolveObservationTime('2026-07-15', '22:30', newYork.timeZone)

    expect(error).toBe('')
    expect(candidates.map((candidate) => candidate.toUTC().toISO())).toEqual([
      '2026-07-16T02:30:00.000Z',
    ])
  })

  it('rejects a local time skipped when clocks move forward', () => {
    const { candidates, error } = resolveObservationTime('2026-03-08', '02:30', newYork.timeZone)

    expect(candidates).toEqual([])
    expect(error).toContain('clocks changed')
  })
})

describe('Show path', () => {
  const moscow = cities.find(({ id }) => id === 'moscow')!
  const evening = DateTime.fromISO('2026-12-09T22:00', { zone: moscow.timeZone })

  it('finds Sirius rising and clips the crossing at the horizon', () => {
    const path = calculateObservationPath(moscow, { type: 'star', id: 32263 }, evening)

    expect(path.start.toISO()).toBe('2026-12-09T18:00:00.000+03:00')
    expect(path.end.toISO()).toBe('2026-12-10T06:00:00.000+03:00')
    expect(path.visible).toBe(true)

    const crossingIndex = path.samples.findIndex((point, index) =>
      index > 0 && path.samples[index - 1].altitude < 0 && point.altitude > 0)
    expect(crossingIndex).toBeGreaterThan(0)

    const below = horizontalDirection(path.samples[crossingIndex - 1])
    const above = horizontalDirection(path.samples[crossingIndex])
    const clipped = clipDirections([below, above], ({ up }) => [up])

    expect(clipped).not.toBeNull()
    expect(Math.abs(clipped![0].up)).toBeLessThan(1e-10)
    expect(clipped![1].up).toBeGreaterThan(0)
  })

  it('marks Canopus as below the horizon throughout the evening', () => {
    const path = calculateObservationPath(moscow, { type: 'star', id: 30365 }, evening)

    expect(path.visible).toBe(false)
    expect(Math.max(...path.samples.map(({ altitude }) => altitude))).toBeLessThan(0)
  })
})

describe('Share sky', () => {
  const query = '?city=new-york&at=2026-07-16T02%3A30%3A45.123Z'

  it('restores the city, exact instant, and selected object', () => {
    const shared = readSharedSky(query + '&object=body%3AMoon')

    expect(shared?.city.id).toBe('new-york')
    expect(shared?.instant.toISO()).toBe('2026-07-15T22:30:45.123-04:00')
    expect(shared?.instant.toUTC().toISO()).toBe('2026-07-16T02:30:45.123Z')
    expect(shared?.selection).toEqual({ type: 'body', id: 'Moon' })
  })

  it('returns no shared state for an unknown object so the atlas uses its regular settings', () => {
    expect(readSharedSky(query + '&object=body%3ANotInCatalog')).toBeNull()
  })
})
