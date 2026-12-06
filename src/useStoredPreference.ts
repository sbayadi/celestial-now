import { useState } from 'react'

export function useStoredPreference<T extends string>(
  key: string | null,
  normalize: (value: string | null) => T,
): [T, (value: string) => void] {
  const [value, setValue] = useState(() => {
    try {
      return normalize(key === null ? null : window.localStorage.getItem(key))
    } catch {
      return normalize(null)
    }
  })

  function update(nextValue: string) {
    const validated = normalize(nextValue)
    setValue(validated)
    if (key === null) return
    try {
      if (validated === '') window.localStorage.removeItem(key)
      else window.localStorage.setItem(key, validated)
    } catch {
      // Keep the current choice in memory when storage is unavailable.
    }
  }

  return [value, update]
}
