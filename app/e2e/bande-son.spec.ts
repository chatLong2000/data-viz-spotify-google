import { expect, test, type Page } from '@playwright/test'
import { ARTISTS, DATASET_FILES, JOURNEY_NAME, MATCH_RATE } from './dataset.ts'

/** Sert le jeu inventé à la place de data/ et renvoie les erreurs de la page. */
async function open(page: Page): Promise<string[]> {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.route('**/data/*.json', (route) => {
    const name = new URL(route.request().url()).pathname.split('/').pop() ?? ''
    const body = DATASET_FILES[name]
    return body === undefined ? route.fulfill({ status: 404 }) : route.fulfill({ json: body })
  })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Bande-son' })).toBeVisible()
  await expect(page.locator('.kpis')).toContainText('écoutées')
  return errors
}

const playsKpi = (page: Page) => page.locator('.kpis dd').nth(1)
const period = (page: Page) => page.locator('.period')

test('loads the map and every coordinated view without errors', async ({ page }) => {
  const errors = await open(page)

  await expect(page.locator('.maplibregl-canvas')).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('.map-fallback')).toHaveCount(0)
  await expect(page.getByRole('slider', { name: /Horloge d'écoute/ })).toBeVisible()
  await expect(page.getByRole('group', { name: /contexte de déplacement/ })).toBeVisible()
  await expect(page.getByRole('group', { name: /Frise/ })).toBeVisible()
  await expect(period(page)).toHaveText('janv. 2022 – mars 2022')
  expect(errors).toEqual([])
})

test('the colour lens swaps the legend', async ({ page }) => {
  await open(page)
  const legend = page.getByLabel('Légende des couleurs')

  await page.getByRole('button', { name: 'Nuit ↔ jour' }).click()
  await expect(legend).toContainText('minuit')
  await page.getByRole('button', { name: 'Artistes' }).click()
  await expect(legend).toContainText('autres artistes')
})

test('the theme switch turns the whole view light and is remembered', async ({ page }) => {
  const errors = await open(page)
  const html = page.locator('html')
  const toggle = page.getByRole('switch', { name: 'Thème clair' })

  await expect(html).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('.maplibregl-canvas')).toBeVisible({ timeout: 20_000 })
  await toggle.click()
  await expect(html).toHaveAttribute('data-theme', 'light')
  await expect(toggle).toHaveAttribute('aria-checked', 'true')
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(238, 240, 245)')

  await page.reload()
  await expect(html).toHaveAttribute('data-theme', 'light')
  await page.getByRole('switch', { name: 'Thème clair' }).click()
  await expect(html).toHaveAttribute('data-theme', 'dark')
  expect(errors).toEqual([])
})

test('a journey filters the period and "Tout afficher" restores it', async ({ page }) => {
  await open(page)
  const fullPeriod = await period(page).textContent()

  await page.getByRole('button', { name: JOURNEY_NAME }).click()
  await expect(period(page)).toContainText('(5 j)')
  await expect(page.getByLabel('Filtres actifs')).toContainText('période')

  await page.getByRole('button', { name: 'Tout afficher' }).click()
  await expect(period(page)).toHaveText(fullPeriod ?? '')
  await expect(page.getByLabel('Filtres actifs')).toHaveCount(0)
})

test('a click on the timeline replays one day', async ({ page }) => {
  await open(page)
  const box = await page.getByRole('group', { name: /Frise/ }).boundingBox()
  if (!box) throw new Error('frise introuvable')

  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect(period(page)).toContainText('replay du')
  await page.getByRole('button', { name: 'Tout afficher' }).click()
  await expect(period(page)).toHaveText('janv. 2022 – mars 2022')
})

test('a context row cross-filters and its chip clears it', async ({ page }) => {
  await open(page)
  const plays = await playsKpi(page).textContent()

  const train = page.getByRole('button', { name: /^Train :/ })
  await train.click()
  await expect(train).toHaveAttribute('aria-pressed', 'true')
  await expect(playsKpi(page)).not.toHaveText(plays ?? '')

  await page.getByRole('button', { name: 'Retirer le filtre Train' }).click()
  await expect(playsKpi(page)).toHaveText(plays ?? '')
})

test('picking an artist fills the free colour slot', async ({ page }) => {
  await open(page)
  const legend = page.getByLabel('Légende des couleurs')
  const picked = page.locator('.artists button[aria-pressed="true"]')
  await expect(picked).toHaveCount(3)
  await expect(legend).toContainText(ARTISTS[0])

  await picked.first().click()
  await expect(legend).not.toContainText(ARTISTS[0])
  await expect(picked).toHaveCount(2)

  await page.locator('.artists button[aria-pressed="false"]').last().click()
  await expect(picked).toHaveCount(3)
})

test('the clock moves with the arrow keys', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Pause' }).click()
  const slider = page.getByRole('slider', { name: /Horloge d'écoute/ })
  const before = Number(await slider.getAttribute('aria-valuenow'))

  await slider.focus()
  await page.keyboard.press('ArrowRight')
  await expect(slider).toHaveAttribute('aria-valuenow', String((before + 900) % 86_400))
})

test('the space bar toggles playback', async ({ page }) => {
  await open(page)
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible()

  await page.keyboard.press('Space')
  await expect(page.getByRole('button', { name: 'Lecture' })).toBeVisible()
})

test('the Méthode panel opens and closes with Escape', async ({ page }) => {
  await open(page)
  const dialog = page.getByRole('dialog', { name: 'Méthode' })

  await page.getByRole('button', { name: 'Méthode' }).click()
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText(`${Math.round(MATCH_RATE * 100)} % des écoutes`)

  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
})

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })

  test('playback starts paused', async ({ page }) => {
    await open(page)
    await expect(page.getByRole('button', { name: 'Lecture' })).toBeVisible()
  })
})

test('the mobile layout has no horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await open(page)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(0)
})
