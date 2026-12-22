import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const origin = process.argv.includes('--local') ? 'http://localhost:8082' : 'https://renewcue.serverpod.space'
const browser = await chromium.launch()
try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, isMobile: width < 600 })
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    page.setDefaultTimeout(12000)
    const response = await page.goto(origin, { waitUntil: 'domcontentloaded', timeout: 60000 })
    assert.equal(response.status(), 200)
    assert.equal(page.url(), origin + '/')
    const button = name => page.getByRole('button', { name, exact: true })
    const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
    await page.locator('.rc-home').waitFor()
    const palette = await page.locator('.rc-dashboard').evaluate(element => {
      const style = getComputedStyle(element)
      return [style.backgroundColor, style.getPropertyValue('--dashboard-panel').trim(),
        style.getPropertyValue('--color-primary').trim()]
    })
    assert.deepEqual(palette, ['rgb(240, 240, 238)', '#e0e0dd', '#292929'])
    assert.ok(await fits())
    for (const n of [7, 90, 365, 30]) {
      const period = button(n + 'd')
      await period.click()
      assert.equal(await period.getAttribute('aria-pressed'), 'true')
    }
    if (width === 1440) {
      const files = await page.locator('script[src^="/assets/"],link[href^="/assets/"]').evaluateAll(
        nodes => nodes.map(n => n.getAttribute('src') || n.getAttribute('href')))
      assert.ok(files.some(p => p.endsWith('.js')) && files.some(p => p.endsWith('.css')))
      for (const path of ['/', '/gmail-callback.html', ...files]) {
        const asset = await page.request.get(origin + path)
        const bytes = await readFile(new URL('./renewcue_server/web' + (path === '/' ? '/index.html' : path), import.meta.url))
        assert.ok((await asset.body()).equals(bytes), 'Gateway build mismatch at ' + path)
      }
      for (const path of ['/.env.local', '/config/production.yaml', '/bin/main.dart']) {
        assert.equal((await page.request.get(origin + path)).status(), 404)
      }
    }
    for (const name of ['Upcoming', 'Subscriptions', 'Settings']) {
      const item = page.getByRole('button', { name: new RegExp('^' + name + '(?: \\d+ to review)?$') })
      await item.click()
      await page.locator('[aria-current="page"]:visible').filter({ hasText: name }).first().waitFor()
      await page.locator('main').waitFor()
      assert.ok(await fits(), name + ' overflow')
    }
    await button('Sign in to connect Gmail').waitFor()
    await button('Sign in to connect WhatsApp').click()
    await page.locator('input[type=email]').first().waitFor()
    assert.deepEqual(errors, [])
    console.log('PASS', origin, width, 'guest demo, forecasts, navigation, sign-in boundary')
    await page.close()
  }
} finally {
  await browser.close()
}
