// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 把已抓取的税局会话写进号池（一次性执行脚本，明文只在内存）。
// 用法：node put-session.mjs
import { readFileSync } from 'node:fs'
import { createCipheriv, randomBytes } from 'node:crypto'
import postgres from 'file:///D:/IHUI-AI/apps/api/node_modules/postgres/src/index.js'

const ROOT = 'D:\\IHUI-AI'
const session = JSON.parse(readFileSync(`${ROOT}\\.secrets\\etax-session.json`, 'utf8'))
const envText = readFileSync(`${ROOT}\\apps\\api\\.env`, 'utf8')
const keyLine = envText.split(/\r?\n/).find((l) => l.startsWith('CREDENTIALS_ENCRYPTION_KEY='))
if (!keyLine) throw new Error('缺少 CREDENTIALS_ENCRYPTION_KEY')
let key = keyLine.slice('CREDENTIALS_ENCRYPTION_KEY='.length).trim()
if ((key.startsWith('"') && key.endsWith('"')) || (key.startsWith("'") && key.endsWith("'"))) {
  key = key.slice(1, -1)
}
const keyBuf = Buffer.from(key, 'utf8').subarray(0, 32)
if (keyBuf.length < 32) throw new Error('密钥不足 32 字节')

function encryptJSON(data) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', keyBuf, iv)
  const ct = Buffer.concat([cipher.update(Buffer.from(JSON.stringify(data), 'utf8')), cipher.final()])
  return {
    iv: iv.toString('base64'),
    ciphertext: ct.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
  }
}

const creds = {
  loginName: '18643389808',
  password: 'Lcc0524..',
  nsrsbh: '91220100MAE51LM0XE',
  djxh: '10212201000002112115',
  companyName: '吉林省爱智汇人工智能科技有限公司',
  loginPerson: '李春川',
  identityType: '法定代表人',
  bureauName: '国家税务总局长春新区税务局',
  token: session.localStorage?.xwcj_tpass_token ?? '',
  cookies: (session.cookies ?? []).map((c) => ({
    name: c.name,
    value: c.value,
    domain: c.domain,
    path: c.path,
    httpOnly: c.httpOnly,
    secure: c.secure,
  })),
  note: '2026-12-15 真实登录抓取',
}

const enc = JSON.stringify(encryptJSON(creds))
const sql = postgres('postgresql://ihui:fa6ZJRVkG1_vdTDCAGX0fUMZ8y0cDAbi@localhost:8810/ihui_dev', {
  onnotice: () => {},
})
try {
  await sql`
    INSERT INTO tax_session_vault (account_key, platform, display_name, credentials_enc, session_state, last_ok_at, next_probe_at, updated_at)
    VALUES ('admin', 'tax_jilin', '吉林省爱智汇人工智能科技有限公司', ${enc}, 'healthy', now(), now() + interval '15 minutes', now())
    ON CONFLICT (account_key) DO UPDATE SET
      credentials_enc = EXCLUDED.credentials_enc,
      display_name = EXCLUDED.display_name,
      session_state = 'healthy',
      last_ok_at = now(),
      next_probe_at = now() + interval '15 minutes',
      consecutive_failures = 0,
      last_error = NULL,
      updated_at = now()
  `
  const rows = await sql`SELECT account_key, session_state, length(credentials_enc) AS enc_len, updated_at FROM tax_session_vault`
  console.log(JSON.stringify(rows, null, 2))
} finally {
  await sql.end()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
