export const demoProfiles = [
  { id: 'demo-a', name: 'Demo A' },
  { id: 'demo-b', name: 'Demo B' },
] as const

export type DemoProfileId = (typeof demoProfiles)[number]['id']

export const demoSessionKey = 'celestial-now.demo-session'
export const profileData = {
  city: 'city',
  sign: 'sign',
  projection: 'projection',
  time: 'time',
  natal: 'natal-chart.v1',
} as const
type ProfileField = (typeof profileData)[keyof typeof profileData]

export function profileStorageKey(profileId: DemoProfileId, field: ProfileField) {
  return `celestial-now.${profileId}.${field}`
}

export function readDemoProfile(): DemoProfileId | null {
  try {
    const id = window.sessionStorage.getItem(demoSessionKey)
    return demoProfiles.find((profile) => profile.id === id)?.id ?? null
  } catch {
    return null
  }
}
