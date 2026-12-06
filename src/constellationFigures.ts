import type { calculateSky } from './sky'
import { horizontalDirection, type DirectionSegment } from './skySegments'

type Sky = ReturnType<typeof calculateSky>

export function constellationSegments({ stars, constellations }: Sky) {
  const byHip = new Map(stars.map((star) => [star.hip, star]))
  return constellations.map((constellation) => {
    const segments: DirectionSegment[] = []
    for (const path of constellation.paths) {
      for (let index = 1; index < path.length; index++) {
        const from = byHip.get(path[index - 1])
        const to = byHip.get(path[index])
        if (from && to) segments.push([horizontalDirection(from), horizontalDirection(to)])
      }
    }
    return { ...constellation, segments }
  })
}
