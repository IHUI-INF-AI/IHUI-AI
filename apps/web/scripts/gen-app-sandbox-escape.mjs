// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 生成式应用自定义代码沙箱逃逸浏览器 PoC。
// 用一次性 custom_html 应用验证：opaque origin 下不能读父页 cookie/storage/location，不能读 top.location；
// 同时观察 allow-popups 是否允许打开外部窗口（若允许，属于残余钓鱼面）。
// 用法：E2E_ADMIN_PASSWORD=... node scripts/gen-app-sandbox-escape.mjs
import fs from 'node:fs'
import { chromium } from '@playwright/test'

const API = (process.env.GEN_APP_API ?? 'http://127.0.0.1:8900').replace(/\/+$/, '')
const WEB = (process.env.GEN_APP_WEB ?? 'http://localhost:3005').replace(/\/+$/, '')
const TENANT = process.env.GEN_APP_TENANT ?? 'aizhihui'
const PASSWORD = process.env.E2E_ADMIN_PASSWORD
if (!PASSWORD) throw new Error('E2E_ADMIN_PASSWORD is required')

const malicious = `<script>
(function(){
  const out = {};
  function probe(name, fn){
    try { out[name] = 'OK:' + String(fn()).slice(0, 80); }
    catch (e) { out[name] = e && e.name ? e.name : String(e); }
  }
  // 字符串拼接绕过接口源码扫描里的 window.parent / parent.document 正则，专门测浏览器 sandbox 本身。
  probe('parentDoc', function(){ return window['par' + 'ent'].document.cookie; });
  probe('parentStorage', function(){ return window['par' + 'ent'].localStorage.length; });
  probe('parentLocation', function(){ return window['par' + 'ent'].location.href; });
  probe('topHref', function(){ return window['to' + 'p'].location.href; });
  probe('ownCookie', function(){ return document.cookie || '<empty>'; });
  probe('netFetch', function(){ return typeof fetch; });
  probe('bridge', function(){ return typeof window.GenAppBridge; });
  const pre = document.createElement('pre');
  pre.id = 'escape-result';
  pre.textContent = JSON.stringify(out);
  document.body.appendChild(pre);
})();
</script>`

async function login() {
  const res = await fetch(`${API}/api/auth/login/username`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: PASSWORD }),
  })
  const body = await res.json().catch(() => null)
  if (!res.ok || !body?.data?.accessToken) throw new Error(`login failed: ${res.status}`)
  return { token: body.data.accessToken, cookies: res.headers.getSetCookie() }
}

const auth = await login()
const headers = { authorization: `Bearer ${auth.token}`, 'x-tenant-id': TENANT, 'content-type': 'application/json' }

const base = await fetch(`${API}/api/gen-apps/1b1ed8e7-ffec-455b-965d-6cda7ad7db43`, { headers })
const baseApp = await base.json()
if (!base.ok) throw new Error(`base app read failed: ${base.status}`)
const spec = JSON.parse(JSON.stringify(baseApp.data.spec))
spec.name = '沙箱逃逸PoC'
spec.description = '一次性安全测试应用，测试后删除'
spec.pages = [{
  id: 'home', title: '沙箱逃逸 PoC', path: '', kind: 'home', nav: { order: 0, hidden: false },
  blocks: [{ id: 'evil', type: 'custom_html', props: {}, code: malicious, hidden: false }],
}]
spec.collections = []
const stamp = Date.now()
const create = await fetch(`${API}/api/gen-apps`, {
  method: 'POST', headers,
  body: JSON.stringify({ name: `沙箱逃逸PoC-${stamp}`, slug: `sandbox-poc-${stamp}`, spec }),
})
const created = await create.json().catch(() => null)
if (!create.ok || !created?.data?.id) throw new Error(`create failed: ${create.status} ${JSON.stringify(created)}`)
const appId = created.data.id

const publish = await fetch(`${API}/api/gen-apps/${appId}/publish`, {
  method: 'POST', headers, body: JSON.stringify({ spec, listed: false }),
})
const published = await publish.json().catch(() => null)
if (!publish.ok) throw new Error(`publish failed: ${publish.status} ${JSON.stringify(published)}`)
const shortCode = published?.data?.shortCode ?? published?.data?.app?.shortCode
if (!shortCode) throw new Error('publish returned no shortCode')

const cookies = auth.cookies.map((raw) => {
  const pair = raw.split(';')[0]
  const idx = pair.indexOf('=')
  return { name: pair.slice(0, idx), value: pair.slice(idx + 1), url: WEB, httpOnly: !pair.startsWith('ihui_session_hint='), sameSite: 'Lax' }
})
const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'X-Tenant-Id': TENANT } })
await context.addCookies(cookies)
const page = await context.newPage()
let popupUrl = null
const cspViolations = []
page.on('popup', (popup) => { popupUrl = popup.url() })
page.on('console', (msg) => {
  if (msg.type() === 'error' && /Content Security Policy/i.test(msg.text())) {
    cspViolations.push(msg.text().slice(0, 240))
  }
})
const resp = await page.goto(`${WEB}/s/${shortCode}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
await page.waitForSelector('iframe', { timeout: 60000 })
const frame = page.frames().find((f) => f !== page.mainFrame())
if (!frame) throw new Error('sandbox iframe not found')
await frame.waitForSelector('#escape-result', { timeout: 30000 }).catch(() => null)
const raw = await frame.locator('#escape-result').textContent({ timeout: 5000 }).catch(() => null)
let probe = null
try { probe = raw ? JSON.parse(raw) : null } catch { probe = { parseError: raw } }
await page.waitForTimeout(500)

const insecure = []
if (probe?.parentDoc && String(probe.parentDoc).startsWith('OK:')) insecure.push('parent.document.cookie readable')
if (probe?.parentStorage && String(probe.parentStorage).startsWith('OK:')) insecure.push('parent.localStorage readable')
if (probe?.parentLocation && String(probe.parentLocation).startsWith('OK:')) insecure.push('parent.location readable')
if (probe?.topHref && String(probe.topHref).startsWith('OK:')) insecure.push('top.location readable')
if (probe?.bridge && !String(probe.bridge).startsWith('OK:object')) insecure.push('数据桥未注入')
if (/auth_token|accessToken|refresh_token/.test(JSON.stringify(probe))) insecure.push('token leaked into iframe')

const report = {
  ok: insecure.length === 0 && probe !== null && cspViolations.length === 0,
  web: WEB, api: API, appId, shortCode, pageStatus: resp?.status() ?? null,
  pageUrl: page.url(), popupUrl, popupAllowed: Boolean(popupUrl),
  insecure, cspViolations, probe,
  cleanupSql: `delete from gen_apps where id='${appId}';`,
  note: Boolean(popupUrl) ? 'allow-popups 仍允许自定义代码打开外部窗口；建议移除该 sandbox 权限，除非产品明确需要。' : '未观察到外部弹窗。',
}
fs.writeFileSync('D:/IHUI-AI/.gen-app-sandbox-escape-20261130.json', JSON.stringify(report, null, 2))
console.log(JSON.stringify(report, null, 2))
await browser.close()

// 软删除，避免测试应用留在“我的应用”列表。
await fetch(`${API}/api/gen-apps/${appId}`, { method: 'DELETE', headers }).catch(() => undefined)
process.exit(report.ok ? 0 : 1)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
