import { DateTime } from 'luxon'
import { eveningWindow, type ObservationLocation } from './observation'
import { eveningCandidates, objectPositionAt, type TrackableObject } from './sky'

export function calculateObservationPath(location: ObservationLocation, object: TrackableObject, baseTime: DateTime) {
  const { start, end } = eveningWindow(baseTime)
  const positionAt = objectPositionAt(location, object)
  function sample(millis: number) {
    return { millis, ...positionAt(millis) }
  }

  const samples = []
  for (let millis = start.toMillis(); millis < end.toMillis(); millis += 5 * 60_000) {
    samples.push(sample(millis))
  }
  samples.push(sample(end.toMillis()))

  // Refine altitude maxima so a brief rise between samples is still plotted.
  const peaks = []
  for (let index = 0; index < samples.length - 1; index++) {
    if (index > 0 && index < samples.length - 2 &&
      (samples[index].altitude < samples[index - 1].altitude ||
        samples[index].altitude < samples[index + 1].altitude)) continue
    let left = samples[Math.max(0, index - 1)].millis
    let right = samples[index + 1].millis
    while (right - left > 1000) {
      const third = (right - left) / 3
      if (positionAt(left + third).altitude < positionAt(right - third).altitude) left += third
      else right -= third
    }
    peaks.push(sample(Math.round((left + right) / 2)))
  }

  const marks = []
  for (let time = start; time <= end; time = time.plus({ hours: 1 })) {
    marks.push({ time, ...positionAt(time.toMillis()) })
  }

  return {
    start, end, positionAt, marks,
    samples: [...samples, ...peaks].sort((a, b) => a.millis - b.millis),
    visible: [...samples, ...peaks].some(({ altitude }) => altitude > 0),
  }
}

export function tonightTargets(location: ObservationLocation, baseTime: DateTime) {
  return eveningCandidates().map(({ object, name }) => {
    const path = calculateObservationPath(location, object, baseTime)
    const peak = path.samples.reduce((highest, point) => point.altitude > highest.altitude ? point : highest)
    return { object, name, path, peak }
  }).filter(({ peak }) => peak.altitude >= 15)
    .sort((a, b) => b.peak.altitude - a.peak.altitude || a.name.localeCompare(b.name, 'en'))
    .slice(0, 5)
}

export function pathTimeLabel(time: DateTime) {
  const label = time.setLocale('en').toFormat('dd LLL HH:mm')
  return time.getPossibleOffsets().length > 1 ? `${label} UTC${time.toFormat('ZZ')}` : label
}
