import { useEffect, useState, type FormEvent } from 'react'
import { cities } from './observation'
import { NatalWheel } from './NatalWheel'
import {
  calculateNatal, emptyBirth, firstBirthDate, natalBodies, readSavedNatal,
  resolveBirthTime, zodiac, type BirthData, type NatalBody,
} from './natal'

type BirthTimes = ReturnType<typeof resolveBirthTime>

function displayDegrees(value: number) {
  return `${(Math.floor(value * 1000) / 1000).toFixed(3)}°`
}

export function NatalChart({ storageKey }: { storageKey: string }) {
  const [saved, setSaved] = useState(() => readSavedNatal(storageKey))
  const [birth, setBirth] = useState(saved?.birth ?? emptyBirth)
  const [result, setResult] = useState(saved)
  const [selected, setSelected] = useState<NatalBody>(natalBodies[0])
  const [choices, setChoices] = useState<BirthTimes>([])
  const [choice, setChoice] = useState('')
  const [pending, setPending] = useState<BirthTimes[number] | null>(null)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  useEffect(() => {
    if (!pending) return
    const timer = window.setTimeout(() => {
      try {
        setResult(calculateNatal(birth, pending))
        setStatus('Natal chart calculated.')
      } catch {
        setError('The chart could not be calculated. Check your birth details and try again.')
        setStatus('')
      } finally {
        setPending(null)
      }
    }, 50)
    return () => window.clearTimeout(timer)
  }, [birth, pending])

  function changeBirth(field: keyof BirthData, value: string) {
    setBirth({ ...birth, [field]: value })
    setResult(null)
    setChoices([])
    setChoice('')
    setError('')
    setStatus('')
  }

  function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setStatus('')
    try {
      const times = resolveBirthTime(birth)
      const instant = times.length === 1 ? times[0] : times.find((time) => String(time.toMillis()) === choice)
      if (!instant) {
        setChoices(times)
        setStatus('Choose which occurrence of the recorded local time to use.')
        return
      }
      if (instant.toMillis() > Date.now()) throw new Error('Choose a birth time in the past.')
      setResult(null)
      setSelected(natalBodies[0])
      setPending(instant)
      setStatus('Calculating natal chart…')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Check your birth details and try again.')
    }
  }

  function save() {
    if (!result) return
    setError('')
    setStatus('')
    try {
      localStorage.setItem(storageKey, JSON.stringify(result))
      setSaved(result)
      setStatus('Birth details and chart saved in this browser.')
    } catch {
      setError('Browser storage is unavailable. The chart could not be saved.')
    }
  }

  function clear() {
    setError('')
    setStatus('')
    try {
      localStorage.removeItem(storageKey)
      setSaved(null)
      setBirth(emptyBirth)
      setResult(null)
      setChoices([])
      setChoice('')
      setStatus('Birth details and chart cleared.')
    } catch {
      setError('Browser storage is unavailable. The saved chart could not be cleared.')
    }
  }

  const position = result?.positions.find(({ body }) => body === selected)
  const city = cities.find(({ id }) => id === birth.cityId)

  return (
    <>
      <section className="profile-panel natal-panel" aria-labelledby="natal-title">
        <h2 id="natal-title">My Natal Chart</h2>
        <p className="profile-description">Birth details are saved only on this device, when you choose to save.</p>
        <form className="natal-form" onSubmit={generate} noValidate autoComplete="off">
          <div className="natal-fields">
            <label className="control">
              <span className="control-label">Birth date</span>
              <input className="control-select" type="date" required min={firstBirthDate} value={birth.date}
                disabled={!!pending} onChange={(event) => changeBirth('date', event.target.value)} />
            </label>
            <label className="control">
              <span className="control-label">Birth time</span>
              <input className="control-select" type="time" required value={birth.time}
                disabled={!!pending} onChange={(event) => changeBirth('time', event.target.value)} />
            </label>
            <label className="control">
              <span className="control-label">Birth city</span>
              <select className="control-select" required value={birth.cityId} disabled={!!pending}
                onChange={(event) => changeBirth('cityId', event.target.value)}>
                <option value="">Choose a city</option>
                {cities.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label>
          </div>
          {city && <p className="natal-note">Local time zone · {city.timeZone}</p>}
          {!!choices.length && (
            <label className="control natal-offset">
              <span className="control-label">This local time occurred twice. Choose an occurrence.</span>
              <select className="control-select" value={choice} disabled={!!pending}
                onChange={(event) => {
                  setChoice(event.target.value)
                  setResult(null)
                  setStatus('')
                }}>
                <option value="">Choose a UTC offset</option>
                {choices.map((instant, index) => (
                  <option key={instant.toMillis()} value={instant.toMillis()}>
                    {index === 0 ? 'First' : 'Second'} · UTC{instant.toFormat('ZZ')} · {instant.toUTC().toFormat('HH:mm')} UTC
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="natal-actions">
            <button className="primary-link" disabled={!!pending} type="submit">Generate Natal Chart</button>
            <button className="location-button" disabled={!result || result === saved || !!pending} type="button" onClick={save}
              aria-describedby="natal-save-privacy">
              Save on this device
            </button>
            <button className="location-button" disabled={!!pending || (!saved && !result && birth === emptyBirth)}
              type="button" onClick={clear}>Clear birth data and chart</button>
          </div>
          <p id="natal-save-privacy" className="profile-description">
            Saved birth details stay in this browser after you log out. To remove them, use Clear saved profile data.
          </p>
        </form>
        <p className="natal-note" role="status">{status}</p>
        {error && <p className="natal-error" role="alert">{error}</p>}
        {saved && <p className="natal-note">This demo profile has one saved chart. Saving another replaces it.</p>}
        <p className="natal-note natal-method">
          Tropical zodiac · 12 sectors of 30°. Astronomy Engine calculates geocentric ecliptic longitudes for the Sun,
          Moon, Mercury, Venus, Mars, Jupiter, Saturn, Uranus, Neptune and Pluto. Astrological interpretation is symbolic
          and separate from the astronomical calculations.
        </p>
      </section>
      <section className="profile-panel natal-preview" aria-labelledby="natal-preview-title">
        <h2 id="natal-preview-title">Natal Chart</h2>
        <p className="natal-note">Tropical Zodiac · 12 Signs</p>
        {result && position ? (
          <div className="natal-result">
            <NatalWheel positions={result.positions} selected={selected} onSelect={setSelected} />
            <div className="natal-details">
              <p className="natal-note">Birth instant · {result.utc.replace('T', ' ').slice(0, 16)} UTC</p>
              <p className="natal-note">Dots mark exact longitudes. Leader lines connect each dot to its label.</p>
              <label className="control">
                <span className="control-label">Celestial body</span>
                <select className="control-select" value={selected}
                  onChange={(event) => {
                    const body = natalBodies.find((item) => item === event.target.value)
                    if (body) setSelected(body)
                  }}>
                  {natalBodies.map((body) => <option key={body}>{body}</option>)}
                </select>
              </label>
              <div className="natal-position" aria-live="polite">
                <h3>{position.body}</h3>
                <dl>
                  <div><dt>Zodiac sign</dt><dd>{zodiac[Math.floor(position.longitude / 30)]}</dd></div>
                  <div><dt>Ecliptic longitude</dt><dd>{displayDegrees(position.longitude)}</dd></div>
                  <div><dt>Position within sign</dt><dd>{displayDegrees(position.longitude % 30)}</dd></div>
                </dl>
              </div>
            </div>
          </div>
        ) : (
          <p className="profile-description">Enter your birth details to generate your chart.</p>
        )}
      </section>
    </>
  )
}
