import {mkdir} from 'node:fs/promises'
import {chromium} from 'playwright-core'

const url = process.env.SILLY_URL || 'http://127.0.0.1:4173/'
const out = process.env.ARTIFACT_DIR || '/opt/cursor/artifacts'
const chrome = process.env.CHROME || '/usr/local/bin/google-chrome'

await mkdir(out, {recursive: true})

const browser = await chromium.launch({
  executablePath: chrome,
  headless: true,
  args: [
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--disable-features=WebRtcHideLocalIpsWithMdns',
    '--autoplay-policy=no-user-gesture-required',
  ],
})

const contextA = await browser.newContext({viewport: {width: 1280, height: 1020}, bypassCSP: true})
const contextB = await browser.newContext({viewport: {width: 1280, height: 1020}, bypassCSP: true})
const pageA = await contextA.newPage()
const pageB = await contextB.newPage()

function watch(name, page) {
  page.on('console', msg => console.log(name, msg.type(), msg.text()))
  page.on('pageerror', error => console.log(name, 'pageerror', error))
  page.on('dialog', async dialog => {
    await dialog.dismiss()
    throw new Error(`${name} unexpected dialog: ${dialog.message()}`)
  })
}
watch('A', pageA)
watch('B', pageB)

async function dump(label) {
  for (const [name, page] of [['A', pageA], ['B', pageB]]) {
    const info = await page.evaluate(() => window.__sillychat).catch(error => String(error))
    console.log(label, name, JSON.stringify(info))
  }
}

try {
  await pageA.goto(url, {waitUntil: 'load'})
  await pageB.goto(url, {waitUntil: 'load'})
  await pageA.waitForFunction(() => window.__sillychat?.ready, null, {timeout: 20000})
  await pageB.waitForFunction(() => window.__sillychat?.ready, null, {timeout: 20000})

  await pageA.fill('#nick', 'Left Bone')
  await pageA.locator('#nick').blur()
  await pageB.fill('#nick', 'Right Bone')
  await pageB.locator('#nick').blur()

  await pageA.waitForFunction(() => (document.querySelector('#users')?.textContent || '').includes('Right Bone'), null, {timeout: 35000})
  await pageB.waitForFunction(() => (document.querySelector('#users')?.textContent || '').includes('Left Bone'), null, {timeout: 35000})

  await pageA.fill('#message', 'hello from the left crypt :skull:')
  await pageA.press('#message', 'Enter')
  await pageB.getByText('hello from the left crypt').waitFor({timeout: 10000})
  await pageB.locator('.msg .body').filter({hasText: '💀'}).first().waitFor()

  await pageB.fill('#message', 'i hear you **loud** and *clear*')
  await pageB.click('#send')
  await pageA.locator('.msg strong', {hasText: 'loud'}).waitFor({timeout: 10000})
  await pageA.locator('.msg em', {hasText: 'clear'}).waitFor()

  await pageA.fill('#message', '<img src=x onerror=alert(1)>')
  await pageA.click('#send')
  await pageB.waitForFunction(() => {
    return [...document.querySelectorAll('.msg .body')].some(node => node.textContent.includes('<img src=x onerror=alert(1)>'))
  })
  if (await pageB.locator('#log img').count()) throw new Error('message HTML was rendered')
  if (await pageB.locator('a[href^="javascript:"]').count()) throw new Error('javascript link rendered')

  await pageB.fill('#message', 'see [bones](https://example.com/crypt)')
  await pageB.click('#send')
  await pageA.locator('a[href="https://example.com/crypt"]').waitFor({timeout: 10000})

  await pageA.fill('#message', '/roll d6')
  await pageA.click('#send')
  await pageB.locator('.msg[data-kind="roll"]').waitFor({timeout: 10000})

  await pageA.fill('#message', '/spooky')
  await pageA.click('#send')
  await pageB.locator('.msg[data-kind="spooky"]').waitFor({timeout: 10000})

  const before = await pageB.evaluate(() => document.documentElement.dataset.shook || '0')
  await pageA.click('#rattle')
  await pageB.waitForFunction(start => Number(document.documentElement.dataset.shook || '0') > Number(start), before)

  await pageA.screenshot({path: `${out}/screenshot_client_left.png`})
  await pageB.screenshot({path: `${out}/screenshot_client_right.png`})

  await pageA.reload({waitUntil: 'load'})
  await pageA.getByText('earlier on this browser only').waitFor({timeout: 10000})
  await pageA.getByText('hello from the left crypt').waitFor()

  await pageA.fill('#room-input', 'Bone Yard!')
  await pageA.click('#enter-room')
  await pageA.waitForFunction(() => location.hash === '#bone-yard' && window.__sillychat.room === 'bone-yard')

  const mobile = await browser.newContext({
    viewport: {width: 390, height: 844},
    isMobile: true,
    hasTouch: true,
    bypassCSP: true,
  })
  const phone = await mobile.newPage()
  watch('M', phone)
  await phone.goto(`${url}#pocket`, {waitUntil: 'load'})
  await phone.waitForFunction(() => window.__sillychat?.ready && window.__sillychat.room === 'pocket')
  await phone.fill('#message', 'pocket bones **hello**')
  await phone.click('#send')
  await phone.locator('strong', {hasText: 'hello'}).waitFor()
  await phone.screenshot({path: `${out}/screenshot_mobile.png`})
  await phone.click('#roster-toggle')
  await phone.locator('#roster.open').waitFor()
  await phone.screenshot({path: `${out}/screenshot_mobile_roster.png`})

  console.log('two clients exchanged messages')
} catch (error) {
  await dump('fail')
  await pageA.screenshot({path: '/tmp/silly-fail-a.png'}).catch(() => {})
  await pageB.screenshot({path: '/tmp/silly-fail-b.png'}).catch(() => {})
  throw error
} finally {
  await browser.close()
}
