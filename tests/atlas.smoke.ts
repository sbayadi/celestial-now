import { expect, test, type Page } from '@playwright/test'

const city = 'Sydney'
const star = 'Fomalhaut'
const customDate = '2026-12-08'
const customTime = '09:00'

function cityPicker(page: Page) {
  return page.getByRole('combobox', { name: 'Location', exact: true })
}

function objectHeading(page: Page, name: string) {
  return page.getByRole('complementary', { name: 'Object details' })
    .getByRole('heading', { name, exact: true })
}

function observation(page: Page) {
  return page.locator('.observation-time')
}

async function openFomalhautPath(page: Page) {
  await page.goto('#/atlas')
  await expect(page.getByRole('heading', { name: 'Sky Atlas' })).toBeVisible()
  await cityPicker(page).selectOption({ label: city })
  await expect(cityPicker(page).locator('option:checked')).toHaveText(city)
  const customMode = page.getByRole('radiogroup', { name: 'Time', exact: true })
    .getByRole('radio', { name: 'Custom', exact: true })
  await customMode.click()
  await expect(customMode).toBeChecked()
  await page.getByLabel('Date', { exact: true }).fill(customDate)
  await page.getByLabel('Time', { exact: true }).and(page.locator('input[type="time"]')).fill(customTime)
  await expect(observation(page).locator('time')).toHaveText('08 Dec 2026, 09:00:00 +11:00')
  await page.getByRole('region', { name: 'What to watch tonight' })
    .getByRole('button', { name: /^Fomalhaut\b/ }).click()
  await expect(objectHeading(page, star)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Hide path', exact: true })).toBeVisible()
}

test('Atlas opens the Fomalhaut card and draws its path', async ({ page }) => {
  await openFomalhautPath(page)

  const details = page.getByRole('complementary', { name: 'Object details' })
  await expect(details.getByText('Star', { exact: true })).toBeVisible()
  await expect(details.getByRole('slider', { name: 'Observation time' })).toBeVisible()
  const trajectory = page.locator('.observation-path > path')
  await expect(trajectory).toBeVisible()
  await expect(trajectory).toHaveAttribute('d', /^M .+ L /)
})

test('Share sky restores the active path observation after opening and reloading', async ({ page, context, browser }) => {
  await openFomalhautPath(page)
  const origin = new URL(page.url()).origin
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin })

  // The custom inputs show the starting time while the status shows the active path time.
  const location = observation(page)
  const observedTime = location.locator('time')
  await expect(location).toContainText(city)
  await expect(observedTime).toBeVisible()
  await expect(observedTime).not.toContainText('09:00:00')
  const copiedCity = (await cityPicker(page).locator('option:checked').innerText()).trim()
  const copiedTime = (await observedTime.innerText()).trim()
  const copiedObject = (await objectHeading(page, star).innerText()).trim()

  await page.getByRole('button', { name: 'Share sky', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Sky link copied.' })).toBeVisible()
  const copiedLink = await page.evaluate(() => navigator.clipboard.readText())
  expect(new URL(copiedLink).origin).toBe(origin)

  const recipient = await browser.newContext()
  try {
    const sharedPage = await recipient.newPage()
    await sharedPage.goto(copiedLink)
    const expectRestoredSky = async () => {
      await expect(cityPicker(sharedPage).locator('option:checked')).toHaveText(copiedCity)
      await expect(sharedPage.getByRole('radio', { name: 'Custom', exact: true })).toBeChecked()
      await expect(observation(sharedPage).locator('time')).toBeVisible()
      await expect(observation(sharedPage).locator('time')).toHaveText(copiedTime)
      await expect(objectHeading(sharedPage, copiedObject)).toBeVisible()
    }

    await expectRestoredSky()
    await sharedPage.reload()
    await expectRestoredSky()
  } finally {
    await recipient.close()
  }
})
