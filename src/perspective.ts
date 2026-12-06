import { clipDirections, horizontalDirection, type Direction, type DirectionSegment,
  type HorizontalPosition } from './skySegments'

const radians = Math.PI / 180

export const skyViewport = { width: 960, height: 560 }
export const initialCamera = { azimuth: 0, altitude: 20, fieldOfView: 90 }
export type Camera = typeof initialCamera

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

export function turnCamera(camera: Camera, azimuth: number, altitude: number): Camera {
  return {
    ...camera,
    azimuth: ((camera.azimuth + azimuth) % 360 + 360) % 360,
    altitude: clamp(camera.altitude + altitude, -15, 88),
  }
}

export function zoomCamera(camera: Camera, factor: number): Camera {
  return { ...camera, fieldOfView: clamp(camera.fieldOfView * factor, 25, 105) }
}

export function perspective(camera: Camera) {
  const { width, height } = skyViewport
  const focalLength = width / (2 * Math.tan(camera.fieldOfView * radians / 2))
  const tilt = camera.altitude * radians
  const sinTilt = Math.sin(tilt)
  const cosTilt = Math.cos(tilt)
  const sinBearing = Math.sin(camera.azimuth * radians)
  const cosBearing = Math.cos(camera.azimuth * radians)

  function cameraSpace({ north, east, up }: Direction) {
    const forward = north * cosBearing + east * sinBearing
    return {
      x: focalLength * (east * cosBearing - north * sinBearing),
      y: focalLength * (forward * sinTilt - up * cosTilt),
      depth: forward * cosTilt + up * sinTilt,
    }
  }

  function screenPoint({ x, y, depth }: ReturnType<typeof cameraSpace>) {
    return { x: width / 2 + x / depth, y: height / 2 + y / depth }
  }

  return {
    horizonY: height / 2 + focalLength * Math.tan(tilt),
    project(position: HorizontalPosition) {
      const point = cameraSpace(horizontalDirection(position))
      if (point.depth <= 0) return null
      const { x, y } = screenPoint(point)
      return x >= 0 && x <= width && y >= 0 && y <= height ? { x, y } : null
    },
    projectSegment(segment: DirectionSegment) {
      // Clip against the geometric horizon and camera frustum before dividing by depth.
      const clipped = clipDirections(segment, (direction) => {
        const { x, y, depth } = cameraSpace(direction)
        const halfWidth = width * depth / 2
        const halfHeight = height * depth / 2
        return [direction.up, depth - 1e-6, halfWidth + x, halfWidth - x, halfHeight + y, halfHeight - y]
      })
      return clipped?.map((direction) => {
        const point = screenPoint(cameraSpace(direction))
        return { x: clamp(point.x, 0, width), y: clamp(point.y, 0, height) }
      }) ?? null
    },
  }
}
