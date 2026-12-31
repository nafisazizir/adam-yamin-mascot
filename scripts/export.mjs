// Transparent PNGs of every shape: npm run export -- [size] [colour] [out folder]
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const [size = '1024', color = '33363B', out = 'exports'] = process.argv.slice(2)
const shapes = ['octagon', 'wide-hexagon', 'trapezoid', 'cassette', 'folder', 'full-header']
const server = await createServer({ server: { port: 0 }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
try {
  await mkdir(out, { recursive: true })
  const page = await browser.newPage({ viewport: { width: +size, height: +size } })
  page.on('pageerror', (e) => { console.error(e.message); process.exitCode = 1 })
  for (const shape of shapes) {
    await page.goto(`${server.resolvedUrls.local[0]}?still=${shape}&color=${color.replace('#', '')}`)
    await page.waitForFunction((n) => document.querySelector('canvas')?.width === n, +size)
    await page.waitForTimeout(250)
    await page.screenshot({ path: `${out}/${shape}.png`, omitBackground: true })
    console.log(`${out}/${shape}.png`)
  }
} finally {
  await browser.close()
  await server.close()
}
