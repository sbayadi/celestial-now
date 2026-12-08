import * as RadioGroup from '@radix-ui/react-radio-group'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router'
import { cities, currentObservationLocation, observationTime, resolveObservationTime, type ObservationLocation } from './observation'
import { readSharedSky } from './shareSky'
import { HoroscopeCard } from './HoroscopeCard'
import { Profile } from './Profile'
import { isZodiacSign, type ZodiacSign } from './data/horoscopes'
import { useStoredPreference } from './useStoredPreference'
import { demoSessionKey, profileData, profileStorageKey, readDemoProfile, type DemoProfileId } from './demoProfiles'

const AtlasObservation = lazy(() => import('./AtlasObservation'))

const projections = ['Circular', 'Panoramic'] as const
const timeModes = ['Now', 'Tonight', 'Custom'] as const
const currentLocationOption = 'current-location'
const locationErrors: Record<number, string> = {
  1: 'Location access was denied or blocked. Allow access in your browser settings or choose a city.',
  2: 'Your location could not be determined. Try again or choose a city.',
  3: 'Finding your location timed out. Try again or choose a city.',
}

type LocationSelection = {
  cityId: string
  currentLocation: { location: ObservationLocation; acquiredAt: Date } | null
  pending: boolean
  message: string
  onCityChange: (id: string) => void
  onLocate: () => void
}

function LocationSelector({ cityId, currentLocation, pending, onCityChange, onLocate, showExplore }: LocationSelection & {
  showExplore?: boolean
}) {
  return (
    <div className={showExplore ? 'location-controls hero-actions' : 'location-controls'}>
      <label className="control city-control">
        <span className="control-label">Location</span>
        <select className="control-select" value={currentLocation ? currentLocationOption : cityId}
          onChange={(event) => onCityChange(event.target.value)}>
          <option value="" disabled={Boolean(currentLocation)}>Choose a city</option>
          {currentLocation && <option value={currentLocationOption} disabled>Current location</option>}
          {cities.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      {showExplore && (
        <Link className="primary-link" to="/atlas">Explore the Sky <span aria-hidden="true">→</span></Link>
      )}
      <button className="location-button" type="button" aria-disabled={pending} onClick={onLocate}>
        Use my location
      </button>
    </div>
  )
}

const navigation = [
  { to: '/', label: 'Home' },
  { to: '/atlas', label: 'Sky Atlas' },
  { to: '/profile', label: 'Profile' },
]

function SegmentedControl({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: readonly string[]
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="control">
      <span className="control-label">{label}</span>
      <RadioGroup.Root
        className="segments"
        aria-label={label}
        orientation="horizontal"
        value={value}
        onValueChange={onChange}
      >
        {options.map((option) => (
          <RadioGroup.Item className="segment" key={option} value={option}>
            <RadioGroup.Indicator className="segment-indicator" />
            {option}
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
    </div>
  )
}

const heroStars = [
  [94, 42], [153, 274], [285, 58], [316, 299], [359, 132], [414, 234],
  [453, 46], [483, 98], [510, 146], [539, 78], [568, 265], [591, 173],
  [618, 114], [640, 218], [680, 30], [714, 247], [752, 295], [787, 130],
  [831, 61], [852, 263], [889, 132], [913, 51], [946, 200], [979, 283],
  [1012, 56], [1035, 162], [1061, 92], [1104, 242], [1146, 68], [1172, 184],
  [660, 52], [733, 60], [797, 28], [965, 38], [1125, 283], [1160, 304],
]

function Home({ locationSelection, sign, onSignChange }: {
  locationSelection: LocationSelection
  sign: ZodiacSign | ''
  onSignChange: (sign: ZodiacSign | '') => void
}) {
  return (
    <section className="hero" aria-labelledby="home-title">
      <svg className="hero-sky" viewBox="0 0 1200 330" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <path d="M618 114 660 52 680 30 733 60 797 28 M797 28 831 61 913 51 965 38 1012 56 1061 92 1146 68 M979 283 1104 242 1125 283 1160 304" />
        {heroStars.map(([x, y], index) => (
          <circle key={x} cx={x} cy={y} r={index % 4 === 0 ? 1.55 : .85} />
        ))}
      </svg>
      <div className="hero-copy">
        <h1 id="home-title">CELESTIAL<br />NOW.</h1>
        <p className="tagline">Between sky &amp; self.</p>
        <p className="intro">Explore the night sky above your city.</p>
        <LocationSelector {...locationSelection} showExplore />
        <p className="location-feedback" role="status">{locationSelection.message}</p>
      </div>
      <HoroscopeCard sign={sign} onSignChange={onSignChange} />
    </section>
  )
}

function SkyAtlas({ locationSelection, projection, onProjectionChange, time: preferredTime, onTimeChange }: {
  locationSelection: LocationSelection
  projection: (typeof projections)[number]
  onProjectionChange: (value: string) => void
  time: (typeof timeModes)[number]
  onTimeChange: (value: string) => void
}) {
  const [now, setNow] = useState(() => new Date())
  const { search } = useLocation()
  const [shared, setShared] = useState(() => readSharedSky(search))
  const { currentLocation, cityId } = shared
    ? { currentLocation: null, cityId: shared.city.id }
    : locationSelection
  const time = shared ? 'Custom' : preferredTime
  const location = currentLocation?.location ?? cities.find(({ id }) => id === cityId)
  const observationNow = currentLocation && currentLocation.acquiredAt > now ? currentLocation.acquiredAt : now
  const localNow = location ? observationTime(observationNow, location.timeZone, 'Now') : null
  const [custom, setCustom] = useState<{ date: string; time: string } | null>(null)
  const [chosenOffset, setChosenOffset] = useState('')
  const civil = (shared && {
    date: shared.instant.toISODate() ?? '',
    time: shared.instant.toFormat('HH:mm'),
  }) ?? custom ?? {
    date: localNow?.toISODate() ?? '',
    time: localNow?.toFormat('HH:mm') ?? '',
  }
  const customTime = time === 'Custom' && location
    ? resolveObservationTime(civil.date, civil.time, location.timeZone) : null
  const candidates = customTime?.candidates ?? []
  const offsetKey = `${location?.timeZone}/${civil.date}/${civil.time}/`
  const instant = shared?.instant ?? (customTime
    ? candidates.length === 1 ? candidates[0]
      : candidates.find((candidate) => offsetKey + candidate.offset === chosenOffset)
    : location ? observationTime(observationNow, location.timeZone, time) : null)

  function dismissShared() {
    if (!shared) return
    setCustom(civil)
    setChosenOffset(offsetKey + shared.instant.offset)
    locationSelection.onCityChange(shared.city.id)
    onTimeChange('Custom')
    setShared(null)
  }

  return (
    <section aria-labelledby="atlas-title">
      <div className="atlas-header">
        <h1 id="atlas-title">Sky Atlas</h1>
        <div className="atlas-controls">
          <LocationSelector {...locationSelection} cityId={cityId} currentLocation={currentLocation}
            onLocate={() => { dismissShared(); locationSelection.onLocate() }} onCityChange={(id) => {
            dismissShared()
            if (time === 'Custom' && !custom && localNow) setCustom(civil)
            locationSelection.onCityChange(id)
            setNow(new Date())
          }} />
          <SegmentedControl label="View" options={projections} value={projection} onChange={onProjectionChange} />
          <SegmentedControl label="Time" options={timeModes} value={time} onChange={(mode) => {
            dismissShared()
            if (mode === 'Custom' && !custom && localNow) setCustom(civil)
            onTimeChange(mode)
            setNow(new Date())
          }} />
        </div>
      </div>
      <p className="location-feedback" role="status">{locationSelection.message}</p>
      {customTime && (
        <div className="custom-observation">
          <div className="atlas-controls">
            <label className="control">
              <span className="control-label">Date</span>
              <input className="control-select" type="date" value={civil.date}
                onInput={(event) => { dismissShared(); setCustom({ ...civil, date: event.currentTarget.value }) }} />
            </label>
            <label className="control">
              <span className="control-label">Time</span>
              <input className="control-select" type="time" value={civil.time}
                onInput={(event) => { dismissShared(); setCustom({ ...civil, time: event.currentTarget.value }) }} />
            </label>
            {candidates.length > 1 && (
              <label className="control">
                <span className="control-label">UTC offset</span>
                <select className="control-select" value={instant ? offsetKey + instant.offset : ''}
                  onChange={(event) => { dismissShared(); setChosenOffset(event.target.value) }}>
                  <option value="" disabled>Choose an offset</option>
                  {candidates.map((candidate) => (
                    <option key={candidate.offset} value={offsetKey + candidate.offset}>
                      UTC{candidate.toFormat('ZZ')}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <p className="location-feedback">Local time · {location?.timeZone}</p>
          {customTime.error && <p className="location-feedback" role="alert">{customTime.error}</p>}
          {candidates.length > 1 && !instant && (
            <p className="location-feedback" role="status">This local time occurs twice. Choose a UTC offset.</p>
          )}
        </div>
      )}
      {location && instant && (
        <Suspense fallback={<p role="status">Calculating sky positions…</p>}>
          <AtlasObservation key={`${location.latitude}/${location.longitude}/${location.timeZone}/${time}/${instant.toMillis()}`}
            location={location} baseTime={instant} projection={projection}
            cityId={currentLocation ? '' : cityId} initialSelection={shared?.selection}
            onShowPanorama={() => onProjectionChange('Panoramic')} />
        </Suspense>
      )}
      {!location && <p className="atlas-message">Use your location or choose a city to calculate sky positions.</p>}
    </section>
  )
}

export function App() {
  const [profileId, setProfileId] = useState(readDemoProfile)
  const [resetCount, setResetCount] = useState(0)

  function updateDemoSession(nextProfile: DemoProfileId | null) {
    setProfileId(nextProfile)
    try {
      if (nextProfile) window.sessionStorage.setItem(demoSessionKey, nextProfile)
      else window.sessionStorage.removeItem(demoSessionKey)
    } catch {
      // Keep the session in memory when browser storage is unavailable.
    }
  }

  return <ProfileSession key={`${profileId ?? 'signed-out'}:${resetCount}`} profileId={profileId}
    onSessionChange={updateDemoSession} onDataCleared={() => setResetCount((count) => count + 1)} />
}

function ProfileSession({ profileId, onSessionChange, onDataCleared }: {
  profileId: DemoProfileId | null
  onSessionChange: (profileId: DemoProfileId | null) => void
  onDataCleared: () => void
}) {
  const keyFor = (field: Parameters<typeof profileStorageKey>[1]) =>
    profileId ? profileStorageKey(profileId, field) : null
  const [cityId, setCityId] = useStoredPreference(keyFor(profileData.city), (value) =>
    cities.find(({ id }) => id === value)?.id ?? '')
  const [sign, setSign] = useStoredPreference(keyFor(profileData.sign), (value) =>
    value && isZodiacSign(value) ? value : '')
  const [projection, setProjection] = useStoredPreference(keyFor(profileData.projection), (value) =>
    projections.find((option) => option === value) ?? 'Circular')
  const [time, setTime] = useStoredPreference(keyFor(profileData.time), (value) =>
    timeModes.find((option) => option === value) ?? 'Now')
  const [currentLocation, setCurrentLocation] = useState<LocationSelection['currentLocation']>(null)
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')
  const activeRequest = useRef<symbol | null>(null)

  useEffect(() => () => { activeRequest.current = null }, [])

  function selectCity(id: string) {
    activeRequest.current = null
    setPending(false)
    setMessage('')
    setCurrentLocation(null)
    setCityId(id)
  }

  function locate() {
    if (activeRequest.current) return
    const geolocation = navigator.geolocation
    const unavailable = 'Geolocation is unavailable here. Choose a city to continue.'
    if (!window.isSecureContext || !geolocation) {
      setMessage(unavailable)
      return
    }

    const request = Symbol()
    activeRequest.current = request
    setPending(true)
    setMessage('Finding your location…')

    function finish(): boolean {
      if (activeRequest.current !== request) return false
      activeRequest.current = null
      setPending(false)
      return true
    }

    try {
      geolocation.getCurrentPosition(
        ({ coords }) => {
          if (!finish()) return
          setCurrentLocation({ location: currentObservationLocation(coords), acquiredAt: new Date() })
          setMessage('Current location selected.')
        },
        ({ code }) => {
          if (finish()) setMessage(locationErrors[code] ?? unavailable)
        },
        { timeout: 10000 },
      )
    } catch {
      if (finish()) setMessage(unavailable)
    }
  }

  const locationSelection = { cityId, currentLocation, pending, message, onCityChange: selectCity, onLocate: locate }
  const { pathname, search } = useLocation()
  const home = <Home locationSelection={locationSelection} sign={sign} onSignChange={setSign} />
  const mainRef = useRef<HTMLElement>(null)
  const previousPath = useRef(pathname)

  useEffect(() => {
    const page = navigation.find(({ to }) => to === pathname)
    document.title = page && page.to !== '/' ? `${page.label} | CELESTIAL NOW` : 'CELESTIAL NOW'
    if (previousPath.current !== pathname) {
      previousPath.current = pathname
      mainRef.current?.focus()
    }
  }, [pathname])

  return (
    <>
      <header className="site-header">
        <div className="shell header-inner">
          <Link className="wordmark" to="/">CELESTIAL NOW</Link>
          <nav aria-label="Main navigation">
            {navigation.map(({ to, label }) => (
              <NavLink key={to} to={to} end>{label}</NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main className="shell main" ref={mainRef} tabIndex={-1}>
        <Routes>
          <Route path="/" element={home} />
          <Route path="/atlas" element={
            <SkyAtlas key={search} locationSelection={locationSelection} projection={projection} onProjectionChange={setProjection}
              time={time} onTimeChange={setTime} />
          } />
          <Route path="/profile" element={
            <Profile profileId={profileId} onSessionChange={onSessionChange} onDataCleared={onDataCleared} sign={sign}
              location={currentLocation?.location.name ?? cities.find(({ id }) => id === cityId)?.name}
              projection={projection} time={time} />
          } />
          <Route path="*" element={home} />
        </Routes>
      </main>
    </>
  )
}
