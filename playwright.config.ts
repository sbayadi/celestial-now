import { defineConfig } from '@playwright/test'

const publicSite = 'https://sbayadi.github.io/celestial-now/'

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.smoke.ts',
  workers: 1,
  use: {
    baseURL: process.env.SMOKE_BASE_URL || publicSite,
    browserName: 'chromium',
    channel: process.env.SMOKE_BROWSER_CHANNEL === 'chrome' ? 'chrome' : undefined,
  },
})
