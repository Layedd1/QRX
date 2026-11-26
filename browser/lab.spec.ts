import { test, expect, type Page } from '@playwright/test'
import { resolve, sep } from 'node:path'

async function load(page: Page) {
  // Exercise the exact production artifact at the kind of subpath GitHub Pages uses.
  const root = resolve('dist')
  await page.route('https://qrx.test/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    const base = '/QRX/'
    if (!path.startsWith(base)) return route.fulfill({ status: 404 })
    const file = resolve(root, path.slice(base.length) || 'index.html')
    if (!file.startsWith(root + sep)) return route.fulfill({ status: 404 })
    try {
      await route.fulfill({ path: file })
    } catch {
      await route.fulfill({ status: 404 })
    }
  })
  await page.goto('https://qrx.test/QRX/')
  await expect(page.getByRole('heading', { name: 'How can information survive destruction?' })).toBeVisible()
}
test('generates, damages, undoes, redoes and resets a real QR code', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await load(page)
  await page.getByLabel('Message', { exact: true }).fill('Hi!')
  await page.getByRole('button', { name: 'Generate' }).click()
  await expect(page.locator('.readout')).toContainText('"Hi!"')
  await page.getByLabel('Manual tool').selectOption('Flip')
  const grid = page.getByRole('application')
  await grid.focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Space')
  const changed = page.locator('.metrics').first().locator('dd').first()
  await expect(changed).toHaveText('1')
  await expect(page.locator('.result')).toContainText('Verified match')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(changed).toHaveText('0')
  await page.getByRole('button', { name: 'Redo' }).click()
  await expect(changed).toHaveText('1')
  await page.getByRole('button', { name: 'Reset' }).click()
  await expect(changed).toHaveText('0')
  const bounds = (await grid.boundingBox())!
  await page.mouse.move(bounds.x + bounds.width * 0.46, bounds.y + bounds.height * 0.58)
  await page.mouse.down()
  await page.mouse.move(bounds.x + bounds.width * 0.56, bounds.y + bounds.height * 0.58, { steps: 3 })
  await page.mouse.up()
  await expect(changed).toHaveText('4')
  expect(errors).toEqual([])
})
test('inspects anatomy, advances the trace and exports real trial data', async ({ page }) => {
  await load(page)
  await page.locator('#anatomy svg').focus()
  await page.keyboard.press('ArrowLeft')
  await expect(page.locator('#anatomy .inspection')).toContainText('Column 10')
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Calculate extra parity' })).toBeVisible()
  await page.getByLabel('Trials per point').fill('2')
  await page.getByRole('button', { name: 'Run experiment' }).click()
  await expect(page.getByText('48 / 48 trials complete')).toBeVisible()
  await expect(page.locator('#experiments').getByRole('table')).toBeVisible()
  const exported = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export CSV' }).click()
  expect((await exported).suggestedFilename()).toBe('qrx-trials.csv')
  await page.getByRole('button', { name: 'Start challenge' }).click()
  await expect(page.getByText('Best verified attempt: 0')).toBeVisible()
})
test('mobile layout fits and a tap changes the grid', async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true
  })
  await load(page)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
  await page.getByLabel('Manual tool').selectOption('Flip')
  await page.getByRole('application').tap()
  await expect(page.locator('.metrics').first().locator('dd').first()).toHaveText('1')
  await page.close()
})
test('cancels a large run and preserves the completed trials', async ({ page }) => {
  await load(page)
  await page.getByLabel('Trials per point').fill('200')
  await page.getByRole('button', { name: 'Run experiment' }).click()
  await expect(page.getByRole('status').filter({ hasText: /[1-9]\d* \/ 4800 trials running/ })).toBeVisible()
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'completed before cancellation' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Export CSV' })).toBeEnabled()
})

test('scores only codewords, decodes during pointer-down, and preserves oversized text', async ({ page }) => {
  await load(page)
  await page.getByRole('button', { name: 'Start challenge' }).click()
  await page.getByLabel('Manual tool').selectOption('Flip')
  const grid = page.getByRole('application')
  await grid.scrollIntoViewIfNeeded()
  const rect = (await grid.boundingBox())!
  await page.mouse.move(rect.x + (4.5 * rect.width) / 29, rect.y + (4.5 * rect.height) / 29)
  await page.mouse.down()
  await expect(page.locator('.metrics dd').first()).toHaveText('1')
  await expect(page.locator('.budget')).toContainText('1 structural changes')
  await page.mouse.up()
  await expect(page.locator('#challenge')).toContainText('Best verified attempt: 0 changed codewords')
  await page.getByRole('button', { name: 'Try to destroy it.' }).click()
  await expect(page.locator('#challenge')).toContainText('Best verified attempt: 4 changed codewords')
  await page.locator('#message').fill('123456789')
  await page.getByRole('button', { name: 'Generate', exact: true }).click()
  await page.locator('.controls select').first().selectOption('H')
  await expect(page.getByRole('alert')).toContainText('holds 7')
  await expect(page.locator('#message')).toHaveValue('123456789')
  await expect(page.locator('.readout')).toContainText('123456789')
})
test('plays a trace, inspects repaired bytes and follows the judge scenes', async ({ page }) => {
  await load(page)
  await page.getByRole('button', { name: 'Try to destroy it.' }).click()
  await page.getByRole('button', { name: 'Show me how' }).click()
  await page.locator('#film').getByRole('button', { name: 'Pause', exact: true }).click()
  for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Next stage' }).click()
  await expect(page.locator('#film .trace-values')).toContainText('XOR')
  await page.getByRole('button', { name: 'Next stage' }).click()
  await expect(page.locator('#film .trace-values')).toContainText('Verified match')
  await page.locator('.word-strip button').nth(2).click()
  await expect(page.locator('.word-strip button').nth(2)).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.word-strip button').nth(2)).toContainText('Repaired')
  await page.getByRole('button', { name: '90-second demo' }).click()
  await page.getByRole('button', { name: 'Pause demo' }).click()
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Skip scene' }).click()
  await expect(page.locator('#tour table')).toContainText('Decode failed')
  await page.getByRole('button', { name: 'Skip scene' }).click()
  await expect(page.locator('#tour')).toContainText('Verified match')
  await page.getByRole('button', { name: 'Exit demo' }).click()
})
test('runs offline HTML, exports all three matrices and reopens a worker trial', async ({
  page,
  context
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await context.setOffline(true)
  await page.route('https://qrx.test/standalone', (route) =>
    route.fulfill({ path: resolve('dist/QRX.html'), contentType: 'text/html' })
  )
  await page.goto('https://qrx.test/standalone')
  await page.getByRole('button', { name: 'Try to destroy it.' }).click()
  await page.getByText('Scan or download a QR code', { exact: true }).click()
  for (const name of ['Original', 'Damaged', 'Reconstructed']) {
    await page.getByLabel('Scan view').selectOption({ label: name })
    for (const format of ['SVG', 'PNG']) {
      const download = page.waitForEvent('download')
      await page.getByRole('button', { name: 'Download ' + format }).click()
      const d = await download
      const file = (await import('node:fs/promises')).readFile
      const bytes = await file((await d.path())!)
      if (format === 'PNG') {
        expect(bytes.readUInt32BE(16)).toBe(580)
        expect(bytes.readUInt32BE(20)).toBe(580)
      } else expect(bytes.toString()).toContain('viewBox="0 0 29 29"')
      const sampled = await page.evaluate(
        async ({ encoded, mime }) => {
          const img = new Image()
          img.src = 'data:' + mime + ';base64,' + encoded
          await img.decode()
          const canvas = document.createElement('canvas')
          canvas.width = canvas.height = 580
          const ctx = canvas.getContext('2d')!
          ctx.drawImage(img, 0, 0, 580, 580)
          const pixels = ctx.getImageData(0, 0, 580, 580).data
          return Array.from(
            { length: 29 * 29 },
            (_, i) => pixels[4 * ((Math.floor(i / 29) * 20 + 10) * 580 + (i % 29) * 20 + 10)] === 0
          )
        },
        { encoded: bytes.toString('base64'), mime: format === 'PNG' ? 'image/png' : 'image/svg+xml' }
      )
      const expected = await page
        .getByLabel('Scan-ready black and white QR')
        .locator('g rect')
        .evaluateAll((nodes) => {
          const matrix = Array<boolean>(29 * 29).fill(false)
          nodes.forEach((n) => {
            matrix[Number(n.getAttribute('y')) * 29 + Number(n.getAttribute('x'))] = true
          })
          return matrix
        })
      expect(sampled).toEqual(expected)
    }
  }
  await page.getByLabel('Experiment message').fill('Hi')
  await page.getByLabel('Damage scope').selectOption('Payload only')
  await page.getByLabel('Trials per point').fill('1')
  await page.getByRole('button', { name: 'Run experiment' }).click()
  await expect(page.locator('#experiments [role=status]')).toContainText('24 / 24 trials complete')
  await page.getByLabel('Inspect trial number').fill('2')
  await page.getByRole('button', { name: 'Open trial in lab' }).click()
  await expect(page.locator('#message')).toHaveValue('Hi')
  await expect(page.locator('.metrics dd').first()).toHaveText('12')
  expect(errors).toEqual([])
})
test('restarts after cancellation and exports only the new reproducible configuration', async ({ page }) => {
  await load(page)
  await page.getByLabel('Starting seed').fill('-1')
  await expect(page.getByRole('button', { name: 'Run experiment' })).toBeDisabled()
  await page.getByLabel('Starting seed').fill('11')
  await page.getByLabel('Trials per point').fill('200')
  await page.getByRole('button', { name: 'Run experiment' }).click()
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  await page.getByLabel('Experiment message').fill('New')
  await page.getByLabel('Trials per point').fill('1')
  await page.getByLabel('Sample pseudorandom seeds').check()
  await page.getByRole('button', { name: 'Run experiment' }).click()
  await expect(page.locator('#experiments [role=status]')).toContainText('24 / 24')
  const promised = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export CSV' }).click()
  const path = await (await promised).path()
  const csv = await (await import('node:fs/promises')).readFile(path!, 'utf8')
  expect(csv.split('\r\n')).toHaveLength(25)
  expect(csv.split('\r\n')[1]).toContain('"11","true","60","1","All","4e6577"')
})
test('links a module to its byte and keeps rapid history operations consistent', async ({ page }) => {
  await load(page)
  await page.locator('.word-strip button').nth(2).click()
  const xray = page.locator('#anatomy svg')
  await expect(xray.locator('rect[fill="#1949a0"],rect[fill="#a4c8ff"]')).toHaveCount(8)
  await xray.scrollIntoViewIfNeeded()
  const rect = (await xray.boundingBox())!
  await page.mouse.click(rect.x + (24.5 * rect.width) / 29, rect.y + (24.5 * rect.height) / 29)
  await expect(page.locator('.word-strip button').nth(0)).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Try to destroy it.' }).click()
  for (const label of ['Undo', 'Redo', 'Reset', 'Undo', 'Redo']) {
    await page.getByRole('button', { name: label, exact: true }).click()
  }
  await expect(page.locator('.metrics dd').first()).toHaveText('0')
  await page.getByLabel('Damage seed').fill('4294967296')
  await expect(page.getByRole('button', { name: 'Random', exact: true })).toBeDisabled()
  await page.getByLabel('Damage seed').fill('42')
  await page.getByLabel('Damage modules').fill('441')
  await page.getByRole('button', { name: 'Random', exact: true }).click()
  await expect(page.locator('.result')).toContainText('Decode failed')
  await expect(page.locator('#film')).toContainText(/stopped|unreadable|locator|exceeds/i)
})

test('explores all encoding stages, source excerpts and three learning levels', async ({ page }) => {
  await load(page)
  await page.getByLabel('Explanation level').selectOption('Programmer')
  await page.locator('#encode').getByRole('button', { name: 'Edit lab message' }).click()
  await expect(page.locator('#message')).toBeFocused()
  await page.locator('#message').fill('A')
  await page.getByRole('button', { name: 'Generate', exact: true }).click()
  const enc = page.locator('#encode')
  await enc.getByRole('button', { name: 'Next encoding step' }).click()
  await expect(enc.locator('.trace-values')).toHaveText('41')
  await enc.getByRole('button', { name: 'Next encoding step' }).click()
  await expect(enc.locator('.trace-values')).toHaveText('01000001')
  for (let i = 2; i < 9; i++) await enc.getByRole('button', { name: 'Next encoding step' }).click()
  await expect(enc.getByRole('button', { name: 'Next encoding step' })).toBeDisabled()
  await enc.getByRole('button', { name: 'Previous encoding step' }).click()
  await expect(enc.locator('.trace-values')).toHaveText(/^[01]{15}$/)
  await page.getByLabel('Explanation level').selectOption('Mathematician')
  await expect(enc).toContainText('generator has degree 10')
  await page.getByRole('button', { name: 'Try to destroy it.' }).click()
  await page.locator('#code summary').click()
  const select = page.locator('#code select')
  for (let i = 0; i < 8; i++) {
    await select.selectOption(String(i))
    await expect(page.locator('#code pre')).toContainText(/return|for|correctedByte/)
    await expect(page.locator('#code .trace-values')).not.toHaveText('')
  }
  await expect(page.locator('#code .trace-values')).toContainText('XOR')
})
test('predicts before decoding, compares erasure side information and transfers actual damage', async ({
  page
}) => {
  await load(page)
  const section = page.locator('#predict')
  const run = section.getByRole('button', { name: 'Test prediction' })
  await expect(run).toBeDisabled()
  await section.getByLabel('Yes', { exact: true }).check()
  await run.click()
  await expect(section.locator('tbody tr').nth(0)).toContainText('Decode failed')
  await expect(section.locator('tbody tr').nth(1)).toContainText('Verified match')
  await section.getByRole('button', { name: 'Inspect in lab without hints' }).click()
  await expect(page.locator('.result')).toContainText('Decode failed')
  await section.getByLabel('Damage preset').selectOption('Corner damage')
  await expect(section.locator('table')).toHaveCount(0)
  await section.getByLabel('Not sure').check()
  await run.click()
  await expect(section.locator('.budget')).toContainText('0 corrupted bytes')
})
