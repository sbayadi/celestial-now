const radians = Math.PI / 180

export type HorizontalPosition = { azimuth: number; altitude: number }
export type Direction = { north: number; east: number; up: number }
export type DirectionSegment = [Direction, Direction]

export function horizontalDirection({ azimuth, altitude }: HorizontalPosition): Direction {
  const bearing = azimuth * radians
  const elevation = altitude * radians
  return {
    north: Math.cos(elevation) * Math.cos(bearing),
    east: Math.cos(elevation) * Math.sin(bearing),
    up: Math.sin(elevation),
  }
}

export function horizontalPosition({ north, east, up }: Direction): HorizontalPosition {
  return {
    azimuth: Math.atan2(east, north) / radians,
    altitude: Math.atan2(up, Math.hypot(north, east)) / radians,
  }
}

export function interpolateDirection(from: Direction, to: Direction, fraction: number): Direction {
  return {
    north: from.north + (to.north - from.north) * fraction,
    east: from.east + (to.east - from.east) * fraction,
    up: from.up + (to.up - from.up) * fraction,
  }
}

// The chord and the shorter great-circle arc have the same directions from the observer.
export function clipDirections([from, to]: DirectionSegment,
  planeValues: (direction: Direction) => number[]): DirectionSegment | null {
  let start = 0
  let end = 1
  const first = planeValues(from)
  const last = planeValues(to)
  for (let index = 0; index < first.length; index++) {
    const a = first[index]
    const b = last[index]
    if (a < 0 && b < 0) return null
    if (a < 0) start = Math.max(start, a / (a - b))
    if (b < 0) end = Math.min(end, a / (a - b))
  }
  if (start >= end) return null
  return [interpolateDirection(from, to, start), interpolateDirection(from, to, end)]
}
