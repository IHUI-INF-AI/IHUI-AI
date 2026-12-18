// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 读取号池里的税局会话并做一次真实探活（不打印任何凭据）。
import { readFileSync } from 'node:fs'
import { createDecipheriv } from 'node:crypto'
import https from 'node:https'
import postgres from 'file:///D:/IHUI-AI/apps/api/node_modules/postgres/src/index.js'

const ROOT = 'D:\\IHUI-AI'
const envText = readFileSync(`${ROOT}\\apps\\api\\.env`, 'utf8')
const keyLine = envText.split(/\r?\n/).find((l) => l.startsWith('CREDENTIALS_ENCRYPTION_KEY='))
let key = keyLine.slice('CREDENTIALS_ENCRYPTION_KEY='.length).trim()
if ((key.startsWith('"') && key.endsWith('"')) || (key.startsWith("'") && key.endsWith("'"))) key = key.slice(1, -1)
const keyBuf = Buffer.from(key, 'utf8').subarray(0, 32)

function decryptJSON(p) {
  const d = createDecipheriv('aes-256-gcm', keyBuf, Buffer.from(p.iv, 'base64'))
  d.setAuthTag(Buffer.from(p.tag, 'base64'))
  const pt = Buffer.concat([d.update(Buffer.from(p.ciphertext, 'base64')), d.final()])
  return JSON.parse(pt.toString('utf8'))
}

const sql = postgres('postgresql://ihui:fa6ZJRVkG1_vdTDCAGX0fUMZ8y0cDAbi@localhost:8810/ihui_dev', { onnotice: () => {} })
const [row] = await sql`SELECT credentials_enc FROM tax_session_vault WHERE account_key = 'admin'`
if (!row) {
  console.log('no session')
  await sql.end()
  process.exit(1)
}
const creds = decryptJSON(JSON.parse(row.credentials_enc))
await sql.end()

console.log('loginName=' + creds.loginName + ' nsrsbh=' + creds.nsrsbh + ' cookies=' + creds.cookies.length + ' tokenLen=' + (creds.token || '').length)

const cookieHeader = creds.cookies.map((c) => `${c.name}=${c.value}`).join('; ')

function probe(url) {
  return new Promise((resolve) => {
    const req = https.get(
      url,
      {
        rejectUnauthorized: false,
        timeout: 20000,
        secureOptions: 0x4,
        headers: {
          Cookie: cookieHeader,
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0 Safari/537.36',
        },
      },
      (res) => {
        let body = ''
        res.on('data', (c) => (body += c))
        res.on('end', () => resolve({ status: res.statusCode, len: body.length, body }))
      },
    )
    req.on('error', (e) => resolve({ status: 0, error: e.message, body: '' }))
    req.on('timeout', () => {
      req.destroy()
      resolve({ status: 0, error: 'timeout', body: '' })
    })
  })
}

const r = await probe('https://etax.jilin.chinatax.gov.cn:8443/loginb/')
const hit = ['xwcj_tpass_token', '我要办税', creds.nsrsbh, creds.companyName].filter((k) => r.body.includes(k))
console.log(JSON.stringify({ status: r.status, bytes: r.len, hits: hit, error: r.error || null }))
console.log(hit.length > 0 ? 'probe=HEALTHY' : 'probe=REAUTH_REQUIRED')
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
