// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 生成式应用本机安全冒烟：签名 URL 过期/篡改、跨租户、未登录、上传白名单、EICAR
// 用法：node scripts/gen-app-security-smoke.mjs [baseUrl] [appId] [tenantId] [otherTenantId]
// 只读为主；会上传一个被拒绝的 .exe 与 EICAR，不会落库
const base = (process.argv[2] ?? 'http://127.0.0.1:8900').replace(/\/+$/, '')
const appId = process.argv[3] ?? '1b1ed8e7-ffec-455b-965d-6cda7ad7db43'
const tenantId = process.argv[4] ?? 'aizhihui'
const otherTenantId = process.argv[5] ?? 'cfe95955-7402-4d12-97ed-4ca9531f1da6'
const assetId = process.argv[6] ?? 'cb6b9fb2-b6eb-4e8b-8cc8-444f823c5c64'

const EICAR = 'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*'
const results = []
const record = (name, ok, detail) => results.push({ name, ok, detail })

async function login() {
  const res = await fetch(`${base}/api/auth/login/username`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'Lcc0524..' }),
  })
  const json = await res.json().catch(() => null)
  const token = json?.data?.accessToken
  if (!res.ok || !token) throw new Error(`login failed ${res.status}`)
  return token
}

let token = await login()

async function authed(path, init = {}) {
  const headers = new Headers(init.headers ?? {})
  headers.set('authorization', `Bearer ${token}`)
  headers.set('x-tenant-id', tenantId)
  let res = await fetch(`${base}${path}`, { ...init, headers })
  if (res.status === 401) {
    token = await login()
    headers.set('authorization', `Bearer ${token}`)
    res = await fetch(`${base}${path}`, { ...init, headers })
  }
  return res
}

async function json(res) {
  const text = await res.text()
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

// 1. 登录态可读应用；跨租户不可读
{
  const res = await authed(`/api/gen-apps/${appId}`)
  record('owner_read_app', res.status === 200, `status=${res.status}`)
}
{
  const res = await fetch(`${base}/api/gen-apps/${appId}`, {
    headers: { authorization: `Bearer ${token}`, 'x-tenant-id': otherTenantId },
  })
  record('cross_tenant_app_read', [403, 404].includes(res.status), `status=${res.status}`)
}

// 2. 未登录不能读编辑态
{
  const res = await fetch(`${base}/api/gen-apps/${appId}`, { headers: { 'x-tenant-id': tenantId } })
  record('anonymous_edit_read', res.status === 401, `status=${res.status}`)
}

// 3. 跨租户不能读公开页
{
  const res = await fetch(`${base}/api/public/gen-apps/zdb8ms`, {
    headers: { authorization: `Bearer ${token}`, 'x-tenant-id': otherTenantId },
  })
  record('cross_tenant_public_read', [403, 404].includes(res.status), `status=${res.status}`)
}

// 4. 资产 URL：有效、过期、篡改、未登录
{
  const res = await authed(`/api/gen-apps/${appId}/assets/${assetId}/url`)
  const body = await json(res)
  const url = body?.data?.url
  record('asset_sign_issue', res.status === 200 && typeof url === 'string', `status=${res.status} url=${url ? 'yes' : 'no'}`)
  if (url) {
    const full = url.startsWith('http') ? url : `${base}${url}`
    const okRes = await fetch(full)
    record('asset_sign_valid_download', okRes.status === 200, `status=${okRes.status}`)

    const u = new URL(full)
    const exp = Number(u.searchParams.get('exp'))
    const sig = u.searchParams.get('sig') ?? ''
    u.searchParams.set('exp', '1')
    const expired = await fetch(u.toString())
    record('asset_sign_expired', expired.status === 403, `status=${expired.status}`)

    u.searchParams.set('exp', String(exp))
    u.searchParams.set('sig', sig.slice(0, -1) + (sig.endsWith('A') ? 'B' : 'A'))
    const tampered = await fetch(u.toString())
    record('asset_sign_tampered', tampered.status === 403, `status=${tampered.status}`)

    const anon = await fetch(full)
    record('asset_sign_public_by_design', anon.status === 200, `status=${anon.status}`)
  } else {
    record('asset_sign_valid_download', false, 'no signed url')
    record('asset_sign_expired', false, 'no signed url')
    record('asset_sign_tampered', false, 'no signed url')
    record('asset_sign_public_by_design', false, 'no signed url')
  }
}

// 5. 上传白名单：.exe 拒绝
{
  const form = new FormData()
  form.append('file', new Blob(['MZ fake'], { type: 'application/octet-stream' }), 'evil.exe')
  const res = await authed(`/api/gen-apps/${appId}/assets`, { method: 'POST', body: form })
  const body = await json(res)
  record('upload_exe_rejected', res.status === 400 && /扩展名/.test(body?.message ?? ''), `status=${res.status} msg=${body?.message}`)
}

// 6. EICAR 拒绝
{
  const form = new FormData()
  form.append('file', new Blob([EICAR], { type: 'text/plain' }), 'eicar.txt')
  const res = await authed(`/api/gen-apps/${appId}/assets`, { method: 'POST', body: form })
  const body = await json(res)
  record('upload_eicar_rejected', res.status === 400 && /Eicar/i.test(body?.message ?? ''), `status=${res.status} msg=${body?.message}`)
}

const ok = results.every((r) => r.ok)
console.log(JSON.stringify({ ok, base, appId, tenantId, otherTenantId, results }, null, 2))
process.exit(ok ? 0 : 1)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
