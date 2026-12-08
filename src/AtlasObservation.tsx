import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import type { DateTime } from 'luxon'
import { sharedSkyUrl } from './shareSky'
import type { ObservationLocation } from './observation'
import { calculateObservationPath, pathTimeLabel, tonightTargets } from './observationPath'
import { calculateSky, type SkySelection } from './sky'
import { SkyDiagnostics } from './SkyDiagnostics'
import { initialCamera, perspective, skyViewport, turnCamera, zoomCamera, type Camera } from './perspective'
import { constellationSegments } from './constellationFigures'
import { clipDirections, horizontalDirection, horizontalPosition, interpolateDirection, type DirectionSegment } from './skySegments'

const center = 270
const horizonRadius = 234
const degreesToRadians = Math.PI / 180
const directions = [
  { label: 'N', x: center, y: 20 },
  { label: 'E', x: 522, y: center },
  { label: 'S', x: center, y: 520 },
  { label: 'W', x: 18, y: center },
]

type Star = ReturnType<typeof calculateSky>['stars'][number]
type SolarSystemBody = ReturnType<typeof calculateSky>['bodies'][number]
type PositionedObject = Star | SolarSystemBody
type Point = { x: number; y: number }
type Label = Point & { width: number }

function circularPoint(angle: number, radius: number) {
  return { x: center + radius * Math.sin(angle), y: center - radius * Math.cos(angle) }
}

function projectCircular(star: Pick<Star, 'azimuth' | 'altitude'>) {
  const angle = star.azimuth * degreesToRadians
  const radius = horizonRadius * (90 - star.altitude) / 90
  return circularPoint(angle, radius)
}

const azimuthTicks = Array.from({ length: 72 }, (_, index) => {
  const degrees = index * 5
  const angle = degrees * degreesToRadians
  const major = degrees % 30 === 0
  return {
    degrees,
    major,
    start: circularPoint(angle, horizonRadius),
    end: circularPoint(angle, horizonRadius + (major ? 8 : 4)),
    label: circularPoint(angle, horizonRadius + 21),
  }
})

function projectCircularSegment(segment: DirectionSegment) {
  const clipped = clipDirections(segment, ({ up }) => [up])
  if (!clipped) return null

  // Sample the arc in the circular projection, where it need not be straight.
  return Array.from({ length: 13 }, (_, index) => projectCircular(
    horizontalPosition(interpolateDirection(...clipped, index / 12)),
  ))
}

function segmentLength(points: Point[]) {
  const first = points[0]
  const last = points[points.length - 1]
  return Math.hypot(last.x - first.x, last.y - first.y)
}

function labelPosition(name: string, { x, y }: Point, obstacles: (Point & { margin: number })[],
  bounds: { width: number; height: number }, reserved: Label[], withinSky: (point: Point) => boolean) {
  const width = name.length * 7
  const offsets = [0, -22, 22, -36, 36]
  const candidates = offsets.flatMap((offset) => [
    { x: x + 17, y: y + offset }, { x: x - width - 17, y: y + offset },
  ])

  const position = candidates.find((candidate) => {
    const left = candidate.x
    const right = left + width
    const top = candidate.y - 8
    const bottom = candidate.y + 8
    return left >= 8 && right <= bounds.width - 8 && top >= 8 && bottom <= bounds.height - 8 &&
      withinSky({ x: left, y: bottom }) && withinSky({ x: right, y: bottom }) &&
      withinSky({ x: left, y: top }) && withinSky({ x: right, y: top }) &&
      !obstacles.some(({ x, y, margin }) =>
        x >= left - margin && x <= right + margin && y >= top - margin && y <= bottom + margin) &&
      !reserved.some((label) =>
        Math.abs(label.y - candidate.y) < 20 && left < label.x + label.width + 6 && right > label.x - 6)
  })
  return position && { ...position, width }
}

export default function AtlasObservation({ location, baseTime, projection, onShowPanorama, cityId, initialSelection }: {
  location: ObservationLocation
  baseTime: DateTime
  projection: string
  onShowPanorama: () => void
  cityId: string
  initialSelection?: SkySelection
}) {
  const [selection, setSelection] = useState<SkySelection | null>(initialSelection ?? null)
  const [shareMessage, setShareMessage] = useState('')
  const [copyableUrl, setCopyableUrl] = useState('')
  const tonight = useMemo(() => tonightTargets(location, baseTime), [location, baseTime])
  const [path, setPath] = useState<ReturnType<typeof calculateObservationPath> | null>(null)
  const [pathMillis, setPathMillis] = useState(0)

  function selectObject(next: SkySelection) {
    setShareMessage('')
    setCopyableUrl('')
    if (next.type !== selection?.type || next.id !== selection.id) setPath(null)
    setSelection(next)
  }
  const [camera, setCamera] = useState<Camera | null>(null)
  const chartRef = useRef<SVGSVGElement>(null)
  const drag = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null)
  const suppressClick = useRef(false)
  const panoramic = projection === 'Panoramic'
  const activePath = panoramic ? path : null
  useLayoutEffect(() => {
    if (!panoramic) setPath(null)
  }, [panoramic])
  const observationMillis = activePath ? pathMillis : baseTime.toMillis()
  const result = useMemo(() => {
    try {
      const time = baseTime.plus({ milliseconds: observationMillis - baseTime.toMillis() })
      const sky = calculateSky(location, time.toJSDate())
      const visible = sky.stars.filter((star) => star.aboveHorizon)
      const selectable = visible
        .filter((star) => !/^(HIP|HYG) /.test(star.name))
        .sort((a, b) => a.magnitude - b.magnitude)
        .slice(0, 8)
      const firstTarget = selectable.find(({ altitude }) => altitude >= 5 && altitude <= 40)
      const startingCamera = firstTarget
        ? { ...initialCamera, azimuth: Math.round(firstTarget.azimuth / 45) * 45 % 360 }
        : initialCamera
      return { time, sky, visible, selectable, startingCamera, figures: constellationSegments(sky) }
    } catch {
      return null
    }
  }, [location, baseTime, observationMillis])

  const startingCamera = result?.startingCamera ?? initialCamera
  const view = camera ?? startingCamera
  const canPan = panoramic && Boolean(result)
  useEffect(() => {
    const chart = chartRef.current
    if (!canPan || !chart) return

    function onWheel(event: WheelEvent) {
      if (event.ctrlKey || event.metaKey || event.deltaY === 0) return
      event.preventDefault()
      setCamera((current) => zoomCamera(current ?? startingCamera, event.deltaY < 0 ? 0.9 : 1 / 0.9))
    }

    chart.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      chart.removeEventListener('wheel', onWheel)
      drag.current = null
      suppressClick.current = false
    }
  }, [canPan, startingCamera])

  if (!result) return <p role="alert">Sky positions could not be calculated. Try another city or time mode.</p>

  function moveLook(azimuth: number, altitude: number) {
    setCamera((current) => turnCamera(current ?? startingCamera, azimuth, altitude))
  }

  function movePointer(event: PointerEvent<SVGSVGElement>) {
    const gesture = drag.current
    if (gesture?.id !== event.pointerId) return
    const dx = event.clientX - gesture.x
    const dy = event.clientY - gesture.y
    if (!gesture.moved && Math.hypot(dx, dy) < 4) return

    if (!gesture.moved) {
      event.currentTarget.setPointerCapture(event.pointerId)
      gesture.moved = true
      suppressClick.current = true
    }
    gesture.x = event.clientX
    gesture.y = event.clientY

    const degreesPerPixel = view.fieldOfView / event.currentTarget.clientWidth
    moveLook(-dx * degreesPerPixel, dy * degreesPerPixel)
  }

  const { time, sky, visible, selectable, figures } = result
  const selectedStar = selection?.type === 'star' ? sky.stars.find((star) => star.id === selection.id) : undefined
  const selectedBody = selection?.type === 'body' ? sky.bodies.find((body) => body.id === selection.id) : undefined
  const selectedFigure = selection?.type === 'constellation'
    ? figures.find((figure) => figure.id === selection.id) : undefined
  const selectedPosition = selectedStar ?? selectedBody
  const selected = selectedPosition ?? selectedFigure
  const cameraView = panoramic ? perspective(view) : null
  const project = cameraView?.project ?? projectCircular
  const bounds = panoramic ? skyViewport : { width: 540, height: 540 }

  function aimAt(position: Pick<Star, 'azimuth' | 'altitude'>) {
    setCamera({ ...view, azimuth: position.azimuth, altitude: Math.min(88, Math.max(5, position.altitude)) })
  }

  function showPath() {
    if (!selection || selection.type === 'constellation') return
    openPath(calculateObservationPath(location, selection, baseTime))
  }

  function openPath(next: ReturnType<typeof calculateObservationPath>, preferredMillis?: number) {
    const millis = preferredMillis ?? baseTime.toMillis()
    const initialMillis = millis >= next.start.toMillis() && millis <= next.end.toMillis()
      ? next.start.toMillis() + Math.floor((millis - next.start.toMillis()) / 60_000) * 60_000
      : next.start.toMillis()
    const initial = next.positionAt(initialMillis)
    const target = initial.altitude > 0 ? initial : next.samples.find(({ altitude }) => altitude > 0)
    if (target) aimAt(target)
    setPathMillis(initialMillis)
    setPath(next)
    onShowPanorama()
  }

  async function shareSky() {
    setCopyableUrl('')
    if (!cityId) {
      setShareMessage('Choose a city from the location list to share this sky.')
      return
    }
    if (!selection) {
      setShareMessage('Select an object to share this sky.')
      return
    }
    const url = sharedSkyUrl(cityId, time, selection)
    try {
      await navigator.clipboard.writeText(url)
      setShareMessage('Sky link copied.')
    } catch {
      setShareMessage('Copy the sky link from the field below.')
      setCopyableUrl(url)
    }
  }

  function scrubPath(millis: number) {
    setShareMessage('')
    setCopyableUrl('')
    if (!activePath) return
    const position = activePath.positionAt(millis)
    const point = cameraView?.project(position)
    if (position.altitude > 0 && (!point || point.x < 18 || point.x > bounds.width - 18)) aimAt(position)
    setPathMillis(millis)
  }

  const pathLines = activePath && cameraView ? activePath.samples.slice(1).flatMap((point, index) => {
    const line = cameraView.projectSegment([
      horizontalDirection(activePath.samples[index]), horizontalDirection(point),
    ])
    return line ? [`M ${line[0].x},${line[0].y} L ${line[1].x},${line[1].y}`] : []
  }).join(' ') : ''
  const chartDirections = cameraView ? directions.flatMap(({ label }, index) => {
    const point = project({ azimuth: index * 90, altitude: 0 })
    if (!point || point.x < 12 || point.x > bounds.width - 12 ||
      point.y < 12 || point.y > bounds.height - 12) return []
    const offset = point.y < bounds.height - 26 ? 15 : -15
    return [{ label, x: point.x, y: point.y + offset }]
  }) : directions
  function plot<T extends PositionedObject>(objects: T[]) {
    return objects.flatMap((object) => {
      const point = project(object)
      return point ? [{ object, point }] : []
    })
  }
  const plottedStars = plot(visible)
  const starTargets = selectedStar?.aboveHorizon && !selectable.includes(selectedStar)
    ? [...selectable, selectedStar] : selectable
  const visibleBodies = sky.bodies.filter((body) => body.aboveHorizon)
  const plottedTargets = plot<PositionedObject>([...starTargets, ...visibleBodies])
  const horizonY = cameraView?.horizonY ?? 0
  const groundY = Math.max(0, horizonY)
  const withinSky = cameraView
    ? (point: Point) => point.y <= horizonY
    : (point: Point) => Math.hypot(point.x - center, point.y - center) <= horizonRadius
  const obstacles = [
    ...chartDirections.map((point) => ({ ...point, margin: 10 })),
    ...plottedTargets.map(({ point }) => ({ ...point, margin: 13 })),
    ...plottedStars.filter(({ object }) => object.magnitude <= 3.5).map(({ point }) => ({ ...point, margin: 5 })),
  ]
  const reservedLabels: Label[] = []
  const bodyLabelTargets = plottedTargets.filter(({ object }) => !('magnitude' in object) && object !== selectedBody)
  if (!panoramic) {
    // Reserve space for the Moon before planets and constellation names.
    bodyLabelTargets.sort((a, b) =>
      Number('type' in b.object && b.object.type === 'Natural satellite') -
      Number('type' in a.object && a.object.type === 'Natural satellite'))
  }
  const objectLabels = [plottedTargets.find(({ object }) => object === selectedPosition),
    ...bodyLabelTargets]
    .flatMap((target) => {
      if (!target) return []
      const { object, point } = target
      const label = labelPosition(object.name, point, obstacles, bounds, reservedLabels, withinSky)
      if (!label) return []
      reservedLabels.push(label)
      return [{ object, label }]
    })
  const projectSegment = cameraView?.projectSegment ?? projectCircularSegment
  const plottedFigures = [...figures]
    .sort((a, b) => Number(b.id === selectedFigure?.id) - Number(a.id === selectedFigure?.id))
    .flatMap((figure) => {
      const lines = figure.segments.map(projectSegment)
        .filter((line): line is Point[] => line !== null && segmentLength(line) >= 0.01)
        .sort((a, b) => segmentLength(b) - segmentLength(a))
      if (!lines.length) return []

      let label: Label | undefined
      for (const line of lines) {
        const [first, second] = line
        const point = line.length > 2 ? line[Math.floor(line.length / 2)] :
          { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 }
        label = labelPosition(figure.name, point, obstacles, bounds, reservedLabels, withinSky)
        if (label) {
          reservedLabels.push(label)
          break
        }
      }
      const path = lines.map((line) => 'M ' + line.map(({ x, y }) =>
        `${x.toFixed(3)},${y.toFixed(3)}`).join(' L ')).join(' ')
      return [{ figure, path, label }]
    })

  const emptyView = !plottedStars.length && !plottedTargets.length && !plottedFigures.length
  const aboveHorizon = visible.length > 0 || visibleBodies.length > 0 ||
    figures.some(({ segments }) => segments.some(([from, to]) => from.up >= 0 || to.up >= 0))

  return (
    <>
      <p className="observation-time" role="status">
        {location.name} · <time dateTime={time.toJSDate().toISOString()}>
          {time.setLocale('en').toFormat('dd LLL yyyy, HH:mm:ss ZZ')}
        </time> · {location.timeZone}
        {location.timeZoneNote && <> · {location.timeZoneNote}</>}
      </p>
      <div className="atlas-evening">
        <section aria-labelledby="tonight-title">
          <h2 id="tonight-title">What to watch tonight</h2>
          {tonight.length ? (
            <ul className="tonight-targets">
              {tonight.map(({ object, name, path, peak }) => (
                <li key={object.type + ':' + object.id}>
                  <button className="location-button" type="button" onClick={() => {
                    selectObject(object)
                    openPath(path, peak.millis)
                  }}>
                    {name} <span>· {Math.round(peak.altitude)}° peak</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : <p>No targets reach 15° above the horizon during this evening.</p>}
        </section>
        <div>
          <button className="location-button" type="button" onClick={shareSky}>Share sky</button>
          <p className="location-feedback" role="status">{shareMessage}</p>
          {copyableUrl && <input className="control-select" aria-label="Sky link"
            readOnly value={copyableUrl} onFocus={(event) => event.currentTarget.select()} />}
        </div>
      </div>
      <div className="atlas-map">
        <div className="sky-view">
          <svg ref={chartRef} className={panoramic ? 'sky-chart sky-chart-panoramic' : 'sky-chart'}
            viewBox={`0 0 ${bounds.width} ${bounds.height}`}
            role="group" aria-label={`${projection} star map`}
            aria-describedby={[panoramic && 'sky-view-controls', emptyView && 'sky-empty-view']
              .filter(Boolean).join(' ') || undefined}
            tabIndex={panoramic ? 0 : undefined}
            onPointerDown={panoramic ? (event) => {
              if (!event.isPrimary || event.button !== 0) return
              suppressClick.current = false
              drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false }
            } : undefined}
            onPointerMove={panoramic ? movePointer : undefined}
            onPointerUp={() => { drag.current = null }}
            onPointerCancel={() => { drag.current = null }}
            onLostPointerCapture={() => { drag.current = null }}
            onPointerLeave={() => { if (!drag.current?.moved) drag.current = null }}
            onClickCapture={(event) => {
              if (panoramic && event.detail > 0 && suppressClick.current) {
                suppressClick.current = false
                event.stopPropagation()
              }
            }}
            onKeyDown={panoramic ? (event) => {
              if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
              const step = view.fieldOfView / 10
              switch (event.key) {
                case 'ArrowLeft': moveLook(-step, 0); break
                case 'ArrowRight': moveLook(step, 0); break
                case 'ArrowUp': moveLook(0, step); break
                case 'ArrowDown': moveLook(0, -step); break
                case '+':
                case '=': setCamera((current) => zoomCamera(current ?? startingCamera, 0.9)); break
                case '-': setCamera((current) => zoomCamera(current ?? startingCamera, 1 / 0.9)); break
                default: return
              }
              event.preventDefault()
              // A moving target can leave the viewport. Keep keyboard navigation on the map.
              event.currentTarget.focus({ preventScroll: true })
            } : undefined}>
            {panoramic ? (
              <g aria-hidden="true">
                <defs>
                  <linearGradient id="panoramic-sky" x2="0" y2="1">
                    <stop className="sky-zenith-stop" offset="0" />
                    <stop className="sky-horizon-stop" offset="1" />
                  </linearGradient>
                </defs>
                {groundY > 0 && <rect width={bounds.width} height={groundY} fill="url(#panoramic-sky)" />}
                {groundY < bounds.height && (
                  <rect className="sky-ground" x={0} y={groundY}
                    width={bounds.width} height={bounds.height - groundY} />
                )}
                {horizonY >= 0 && horizonY <= bounds.height && (
                  <line className="sky-horizon" x1={0} x2={bounds.width} y1={horizonY} y2={horizonY} />
                )}
              </g>
            ) : (
              <g aria-hidden="true">
                <circle className="sky-horizon" cx={center} cy={center} r={horizonRadius} />
                {[1 / 3, 2 / 3].map((scale) => (
                  <circle key={scale} className="sky-grid" cx={center} cy={center} r={horizonRadius * scale} />
                ))}
                <path className="sky-grid" d="M 262 270 h 16 M 270 262 v 16" />
                <g className="sky-azimuth">
                  {azimuthTicks.map(({ degrees, major, start, end, label }) => (
                    <g key={degrees}>
                      <line className={major ? 'sky-azimuth-major' : undefined}
                        x1={start.x} y1={start.y} x2={end.x} y2={end.y} />
                      {major && degrees % 90 !== 0 && <text x={label.x} y={label.y}>{degrees}&deg;</text>}
                    </g>
                  ))}
                </g>
              </g>
            )}
            {chartDirections.map(({ label, x, y }) => (
              <text key={label} className="sky-direction" x={x} y={y} aria-hidden="true">{label}</text>
            ))}
            {activePath && cameraView && (
              <g className="observation-path" aria-hidden="true">
                <path d={pathLines} />
                {activePath.marks.map((mark) => {
                  const point = mark.altitude > 0 ? cameraView.project(mark) : null
                  return point && (
                    <g key={mark.time.toMillis()}>
                      <circle cx={point.x} cy={point.y} r="3" />
                      <text x={point.x + (point.x > bounds.width - 110 ? -7 : 7)}
                        y={point.y < 22 ? point.y + 16 : point.y - 7}
                        textAnchor={point.x > bounds.width - 110 ? 'end' : 'start'}>
                        {pathTimeLabel(mark.time)}
                      </text>
                    </g>
                  )
                })}
              </g>
            )}
            {plottedFigures.map(({ figure, path, label }) => {
              const select = () => selectObject({ type: 'constellation', id: figure.id })
              return (
                <g key={figure.id} className="sky-constellation" role="button" tabIndex={0}
                  aria-label={`${figure.name} constellation`} aria-pressed={selectedFigure?.id === figure.id}
                  onClick={select}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      select()
                    }
                  }}>
                  <path className="sky-constellation-hit" d={path} />
                  <path className="sky-constellation-line" d={path} />
                  {label && (
                    <text className="sky-object-label sky-constellation-label" x={label.x} y={label.y}
                      textLength={label.width} lengthAdjust="spacingAndGlyphs" aria-hidden="true">
                      {figure.name}
                    </text>
                  )}
                </g>
              )
            })}
            <g aria-hidden="true" className="sky-stars">
              {plottedStars.map(({ object: star, point: { x, y } }) => {
                // Compress the relative flux scale so faint catalog stars remain legible.
                const relativeFlux = 10 ** (-0.4 * (star.magnitude + 1.5))
                const brightness = Math.min(1, relativeFlux ** 0.4)
                const radius = 0.55 + brightness * 2.7
                return <circle key={star.id} cx={x} cy={y} r={radius} opacity={0.22 + brightness * 0.78} />
              })}
            </g>
            {plottedTargets.map(({ object, point: { x, y } }) => {
              const star = 'magnitude' in object
              const moon = !star && object.type === 'Natural satellite'
              const select = () => selectObject(star ? { type: 'star', id: object.id } :
                { type: 'body', id: object.id })
              return (
                <g key={object.id} className={star ? 'sky-target' : 'sky-target sky-body'} role="button" tabIndex={0}
                  aria-label={object.name} aria-pressed={object === selectedPosition}
                  onClick={select}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      select()
                    }
                  }}>
                  <circle className="sky-target-ring" cx={x} cy={y} r="11" />
                  {star && object === selectedPosition && (
                    <circle className="sky-selected-star" cx={x} cy={y} r="3.5" aria-hidden="true" />
                  )}
                  {!star && (
                    <g className="sky-body-symbol" transform={`translate(${x} ${y})`} aria-hidden="true">
                      {moon ? (
                        <>
                          <circle className="sky-moon-disc" r="6.5" />
                          <circle className="sky-moon-crater" cx="-1.7" cy="-1.3" r="1.7" />
                          <circle className="sky-moon-crater" cx="2.4" cy="2.1" r="1.1" />
                        </>
                      ) : (
                        <>
                          <path d="M 0 -6 L 6 0 L 0 6 L -6 0 Z" />
                          <circle className="sky-planet-core" r="1.5" />
                        </>
                      )}
                    </g>
                  )}
                </g>
              )
            })}
            {objectLabels.map(({ object, label }) => (
              <text key={object.id} className="sky-object-label" x={label.x} y={label.y}
                textLength={label.width} lengthAdjust="spacingAndGlyphs" aria-hidden="true">
                {object.name}
              </text>
            ))}
          </svg>
          {panoramic && (
            <p id="sky-view-controls" className="sky-view-controls">
              Drag or use arrow keys to look around. Scroll or press + / − to zoom.
            </p>
          )}
          {emptyView && (
            <p id="sky-empty-view" className="sky-view-controls">
              {aboveHorizon && panoramic
                ? 'No catalog objects in this view. Turn the camera or zoom out.'
                : 'No catalog objects above the geometric horizon. Try another city or time mode.'}
            </p>
          )}
        </div>
        <aside className="star-details" aria-label="Object details" aria-live="polite">
          {selected ? (
            <>
              <h2>{selected.name}</h2>
              {selectedPosition ? (
                <>
                  <p className="object-type">{selectedBody?.type ?? 'Star'}</p>
                  <p>{selectedStar
                    ? `A bright catalog star with an apparent magnitude of ${selectedStar.magnitude.toFixed(2)}.`
                    : selectedBody?.description}</p>
                  <dl>
                    <div><dt>Azimuth</dt><dd>{selectedPosition.azimuth.toFixed(2)}°</dd></div>
                    <div><dt>Altitude</dt><dd>{selectedPosition.altitude.toFixed(2)}°</dd></div>
                  </dl>
                  <p>{selectedPosition.altitude > 0 ? 'Above the geometric horizon' :
                    selectedPosition.altitude < 0 ? 'Below the geometric horizon' : 'On the geometric horizon'}</p>
                  <button className="location-button" type="button" aria-expanded={Boolean(activePath)}
                    onClick={activePath ? () => setPath(null) : showPath}>
                    {activePath ? 'Hide path' : 'Show path'}
                  </button>
                  {activePath && (
                    <div className="path-controls">
                      <label className="control">
                        <span className="control-label">Observation time</span>
                        <input type="range" min={activePath.start.toMillis()} max={activePath.end.toMillis()}
                          step={60_000} value={pathMillis} aria-valuetext={pathTimeLabel(time)}
                          onChange={(event) => scrubPath(event.target.valueAsNumber)} />
                      </label>
                      <p>{pathTimeLabel(activePath.start)} – {pathTimeLabel(activePath.end)}</p>
                      {!activePath.visible && <p>Below the geometric horizon throughout the selected evening.</p>}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <p className="object-type">Constellation</p>
                  <p>{selectedFigure?.description}</p>
                </>
              )}
            </>
          ) : <p>Select a highlighted star, constellation, planet or the Moon to see its details.</p>}
        </aside>
      </div>
      <SkyDiagnostics sky={sky} />
    </>
  )
}
