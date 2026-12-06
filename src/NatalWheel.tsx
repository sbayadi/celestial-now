import { zodiac, type NatalBody, type NatalPosition } from './natal'

const zodiacGlyphs = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓']
const bodyLabels: Record<NatalBody, string> = {
  Sun: 'Su', Moon: 'Mo', Mercury: 'Me', Venus: 'Ve', Mars: 'Ma',
  Jupiter: 'Ju', Saturn: 'Sa', Uranus: 'Ur', Neptune: 'Ne', Pluto: 'Pl',
}
const center = 210

function point(longitude: number, radius: number) {
  const angle = longitude * Math.PI / 180
  return { x: center - radius * Math.cos(angle), y: center + radius * Math.sin(angle) }
}

function markerLayout(positions: NatalPosition[]) {
  const sorted = [...positions].sort((a, b) => a.longitude - b.longitude)
  let start = 0
  let largestGap = 0
  sorted.forEach(({ longitude }, index) => {
    const next = (index + 1) % sorted.length
    const gap = (sorted[next].longitude - longitude + 360) % 360
    if (gap > largestGap) {
      largestGap = gap
      start = next
    }
  })

  // Rotate the ordering at the widest gap and spread only the labels.
  const ordered = [...sorted.slice(start), ...sorted.slice(0, start)]
  const origin = ordered[0].longitude
  const minSpacing = 17
  const offsets = ordered.map(({ longitude }) => (longitude - origin + 360) % 360)
  const angles: number[] = []
  offsets.forEach((offset, index) => {
    const limit = 360 - minSpacing * (ordered.length - index)
    angles.push(Math.min(limit, Math.max(offset, (angles[index - 1] ?? -minSpacing) + minSpacing)))
  })
  const shift = offsets.reduce((sum, offset, index) => sum + offset - angles[index], 0) / ordered.length
  return ordered.map((position, index) => ({
    ...position,
    labelAngle: origin + angles[index] + shift,
    anchorAngle: origin + offsets[index],
  }))
}

function RadialLine({ angle, from, to }: { angle: number; from: number; to: number }) {
  const inner = point(angle, from)
  const outer = point(angle, to)
  return <line x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y} />
}

export function NatalWheel({ positions, selected, onSelect }: {
  positions: NatalPosition[]
  selected: NatalBody
  onSelect: (body: NatalBody) => void
}) {
  const markers = markerLayout(positions)
  return (
    <svg className="natal-wheel" viewBox="0 0 420 420" role="group" aria-labelledby="natal-wheel-title">
      <title id="natal-wheel-title">Tropical zodiac wheel. The small dots mark exact longitudes.</title>
      <g className="natal-grid" aria-hidden="true">
        {[199, 164, 150, 98, 56, 12].map((radius) => (
          <circle key={radius} cx={center} cy={center} r={radius} />
        ))}
        {Array.from({ length: 72 }, (_, index) => (
          <RadialLine key={index} angle={index * 5}
            from={index % 6 === 0 ? 135 : index % 2 === 0 ? 154 : 158}
            to={index % 6 === 0 ? 199 : 164} />
        ))}
        {zodiac.map((sign, index) => {
          const label = point(index * 30 + 15, 182)
          return <text key={sign} x={label.x} y={label.y}>{zodiacGlyphs[index]}&#xfe0e;</text>
        })}
      </g>
      {markers.map(({ body, anchorAngle, labelAngle }) => {
        const anchor = point(anchorAngle, 150)
        const bend = point(anchorAngle, 139)
        const label = point(labelAngle, 114)
        const select = () => onSelect(body)
        return (
          <g key={body} className="natal-marker" role="button" tabIndex={0} aria-label={body}
            aria-pressed={selected === body} onClick={select} onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                select()
              }
            }}>
            <path d={`M ${anchor.x} ${anchor.y} L ${bend.x} ${bend.y} L ${label.x} ${label.y}`} />
            <circle className="natal-anchor" cx={anchor.x} cy={anchor.y} r="2.5" />
            <circle className="natal-body-label" cx={label.x} cy={label.y} r="14" />
            <text x={label.x} y={label.y}>{bodyLabels[body]}</text>
          </g>
        )
      })}
    </svg>
  )
}
