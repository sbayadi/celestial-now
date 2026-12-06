import { lazy, Suspense, useState } from 'react'
import { demoProfiles, profileData, profileStorageKey, type DemoProfileId } from './demoProfiles'

const NatalChart = lazy(() => import('./NatalChart').then(({ NatalChart }) => ({ default: NatalChart })))

export function Profile({ profileId, onSessionChange, onDataCleared, sign, location, projection, time }: {
  profileId: DemoProfileId | null
  onSessionChange: (profileId: DemoProfileId | null) => void
  onDataCleared: () => void
  sign: string
  location: string | undefined
  projection: string
  time: string
}) {
  const [error, setError] = useState('')
  const activeProfile = demoProfiles.find(({ id }) => id === profileId)

  function clearProfile() {
    if (!activeProfile || !window.confirm(`Clear all saved settings and birth data for ${activeProfile.name}?`)) return
    try {
      for (const field of Object.values(profileData)) {
        window.localStorage.removeItem(profileStorageKey(activeProfile.id, field))
      }
      onDataCleared()
    } catch {
      setError('Could not clear the saved profile data. Please try again.')
    }
  }

  return (
    <section className="profile-layout" aria-labelledby="profile-title">
      <h1 id="profile-title">Profile</h1>
      <section className="profile-panel profile-account" aria-labelledby="profile-panel-title">
        <h2 id="profile-panel-title">{activeProfile ? `Signed in as ${activeProfile.name}` : 'Sign in'}</h2>
        <p className="profile-description">
          Demo profiles keep separate settings and charts in this browser. Anyone with access to this browser profile
          can read its local storage. Use fictional birth details for the demo.
        </p>
        {activeProfile && (
          <dl className="profile-preferences">
            <div><dt>Zodiac sign</dt><dd>{sign || 'No sign selected'}</dd></div>
            <div><dt>Location</dt><dd>{location ?? 'No city selected'}</dd></div>
            <div><dt>Map view</dt><dd>{projection}</dd></div>
            <div><dt>Observation time</dt><dd>{time}</dd></div>
          </dl>
        )}
        <div className="natal-actions">
          {demoProfiles.filter(({ id }) => id !== profileId).map(({ id, name }) => (
            <button key={id} className="location-button" type="button" onClick={() => onSessionChange(id)}>
              {activeProfile ? `Switch to ${name}` : `Sign in as ${name}`}
            </button>
          ))}
          {activeProfile && (
            <>
              <button className="location-button" type="button" onClick={() => onSessionChange(null)}>Log Out</button>
              <button className="location-button" type="button" onClick={clearProfile}>Clear saved profile data</button>
            </>
          )}
        </div>
        {error && <p role="alert">{error}</p>}
      </section>
      {activeProfile && (
        <Suspense fallback={<p role="status">Loading natal chart…</p>}>
          <NatalChart storageKey={profileStorageKey(activeProfile.id, profileData.natal)} />
        </Suspense>
      )}
    </section>
  )
}
