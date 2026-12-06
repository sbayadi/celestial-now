import { useState } from 'react'
import type { calculateSky } from './sky'

export function SkyDiagnostics({ sky }: { sky: ReturnType<typeof calculateSky> }) {
  const [open, setOpen] = useState(false)
  return (
    <details className="diagnostics" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Sky diagnostics</summary>
      {open && <>
      <p>{sky.stars.length} catalog stars · {sky.constellations.length} constellation figures</p>
      <div className="diagnostics-scroll" role="region" aria-label="Calculated positions" tabIndex={0}>
        <table>
          <thead>
            <tr><th scope="col">Object</th><th scope="col">Azimuth</th><th scope="col">Altitude</th><th scope="col">Above horizon</th></tr>
          </thead>
          <tbody>
            {[...sky.bodies, ...sky.stars].map((object) => (
              <tr key={object.id}>
                <th scope="row">{object.name}</th>
                <td>{object.azimuth.toFixed(2)}°</td>
                <td>{object.altitude.toFixed(2)}°</td>
                <td>{object.aboveHorizon ? 'Yes' : 'No'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      </>}
    </details>
  )
}
