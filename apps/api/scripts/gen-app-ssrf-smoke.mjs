// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 外网请求 SSRF 防线冒烟：字面量内网、IPv6、DNS 解析到内网、非法协议都必须 400。
// 用法：node scripts/gen-app-ssrf-smoke.mjs
import fs from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// 仓库根一律由脚本自身位置推导，禁止写死盘符（AGENTS.md §17 ⑤）。
const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')

const API = process.env.GEN_APP_API ?? 'http://127.0.0.1:8900'
const APP = process.env.GEN_APP_APP_ID ?? '1b1ed8e7-ffec-455b-965d-6cda7ad7db43'
const TENANT = process.env.GEN_APP_TENANT ?? '17568535-5479-4a7e-9402-5fb0659a6a94'
const PASSWORD = process.env.E2E_ADMIN_PASSWORD
if (!PASSWORD) throw new Error('E2E_ADMIN_PASSWORD is required')

const login = await fetch(`${API}/api/auth/login/username`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ username: 'admin', password: PASSWORD }),
})
if (!login.ok) throw new Error(`login failed: ${login.status}`)
const token = (await login.json()).data?.accessToken
if (!token) throw new Error('no access token')
await new Promise((resolve) => setTimeout(resolve, 1500))

const headers = { 'content-type': 'application/json', authorization: `Bearer ${token}`, 'X-Tenant-Id': TENANT }
const cases = [
  { name: 'IPv4 loopback', url: 'http://127.0.0.1:8900/health', expect: 400 },
  { name: 'IPv6 loopback', url: 'http://[::1]:8900/health', expect: 400 },
  { name: 'IPv4-mapped IPv6', url: 'http://[::ffff:127.0.0.1]:8900/health', expect: 400 },
  { name: 'private 10/8', url: 'http://10.0.0.1/', expect: 400 },
  { name: 'private 172.16/12', url: 'http://172.16.0.1/', expect: 400 },
  { name: 'private 192.168/16', url: 'http://192.168.1.1/', expect: 400 },
  { name: 'link-local metadata', url: 'http://169.254.169.254/latest/meta-data/', expect: 400 },
  { name: 'localhost name', url: 'http://localhost:8900/health', expect: 400 },
  { name: 'DNS rebinding name', url: 'http://127.0.0.1.nip.io:8900/health', expect: 400 },
  { name: 'non-http protocol', url: 'file:///etc/passwd', expect: 400 },
  { name: 'public control', url: 'http://example.com/', expect: 200 },
]

const results = []
let controlId = null
for (const item of cases) {
  const response = await fetch(`${API}/api/gen-apps/${APP}/external-requests`, {
    method: 'POST', headers, body: JSON.stringify({ blockId: 'ssrf-smoke', url: item.url, method: 'GET' }),
  })
  const body = await response.json().catch(() => null)
  if (item.expect === 200 && response.status === 200) controlId = body?.data?.id ?? null
  results.push({ name: item.name, url: item.url, expected: item.expect, status: response.status, ok: response.status === item.expect, message: body?.error?.message ?? body?.message ?? null })
  if (response.status !== item.expect) throw new Error(`${item.name} expected ${item.expect}, got ${response.status}`)
}
if (controlId) {
  const reject = await fetch(`${API}/api/gen-apps/${APP}/external-requests/${controlId}/reject`, { method: 'POST', headers })
  results.push({ name: 'cleanup control request', status: reject.status, ok: reject.ok })
}
const report = { api: API, app: APP, ok: results.every((item) => item.ok), results }
fs.writeFileSync(resolve(REPO_ROOT, '.gen-app-ssrf-smoke-20261129.json'), JSON.stringify(report, null, 2))
console.log(JSON.stringify(report, null, 2))
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
