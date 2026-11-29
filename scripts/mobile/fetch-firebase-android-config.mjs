// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 从 Firebase Management API 拉取 Android 客户端配置，生成 google-services.json。
// 凭据来源：仓库根 .env 的 FCM_SERVICE_ACCOUNT_KEY（base64 或原始 JSON）。
// 仅用于本机构建；输出路径默认 apps/mobile-rn/android/app/google-services.json（该文件在 .gitignore）。
import { createSign } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const proxy = process.env.HTTPS_PROXY || process.env.HTTP_PROXY

/**
 * 本机 Windows 的 Node fetch 不读系统代理，且默认 DNS 会先取到不可达 IPv6。
 * 这里统一走 curl（与部署脚本同一条本机通道）；HTTPS_PROXY 存在时透传。
 */
function curlJson({ method = 'GET', url, headers = {}, body }) {
  const args = ['-sS', '--max-time', '30', '-X', method, url]
  if (proxy) args.push('--proxy', proxy)
  for (const [k, v] of Object.entries(headers)) args.push('-H', `${k}: ${v}`)
  if (body !== undefined) args.push('--data-binary', body)
  const text = execFileSync('curl.exe', args, { encoding: 'utf8' })
  let json
  try {
    json = JSON.parse(text)
  } catch {
    throw new Error(`响应不是 JSON（${url}）: ${text.slice(0, 300)}`)
  }
  return json
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const envText = readFileSync(resolve(root, '.env'), 'utf8')
const findEnv = (name) => {
  const line = envText.split(/\r?\n/).find((l) => l.startsWith(`${name}=`))
  if (!line) return undefined
  let value = line.slice(name.length + 1).trim()
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
    value = value.slice(1, -1)
  }
  return value
}

const projectId = findEnv('FCM_PROJECT_ID')
const rawKey = findEnv('FCM_SERVICE_ACCOUNT_KEY')
const packageName = process.argv[2] || 'zh.ai.sq'
if (!projectId || !rawKey) throw new Error('缺少 FCM_PROJECT_ID 或 FCM_SERVICE_ACCOUNT_KEY')

let sa
try {
  sa = JSON.parse(rawKey)
} catch {
  sa = JSON.parse(Buffer.from(rawKey, 'base64').toString('utf8'))
}

function b64url(value) {
  return Buffer.from(typeof value === 'string' ? value : JSON.stringify(value))
    .toString('base64url')
    .replace(/=/g, '')
}

const now = Math.floor(Date.now() / 1000)
const header = b64url({ alg: 'RS256', typ: 'JWT' })
const claim = b64url({
  iss: sa.client_email,
  scope: 'https://www.googleapis.com/auth/cloud-platform',
  aud: sa.token_uri,
  iat: now,
  exp: now + 3600,
})
const signer = createSign('RSA-SHA256')
signer.update(`${header}.${claim}`)
signer.end()
const jwt = `${header}.${claim}.${signer.sign(sa.private_key, 'base64url')}`

const tokenResp = curlJson({
  method: 'POST',
  url: sa.token_uri,
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${jwt}`,
})
const accessToken = tokenResp.access_token
if (!accessToken) throw new Error(`OAuth 未返回 access_token: ${JSON.stringify(tokenResp).slice(0, 300)}`)

const headers = { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' }
const api = async (url) => curlJson({ url, headers })

const project = await api(`https://firebase.googleapis.com/v1beta1/projects/${projectId}`)
let app
async function loadApps() {
  const appsResp = await api(`https://firebase.googleapis.com/v1beta1/projects/${projectId}/androidApps`)
  app = (appsResp.apps || []).find((a) => a.packageName === packageName)
  return appsResp
}
let appsResp = await loadApps()
if (!app && process.env.FIREBASE_CREATE_ANDROID_APP === '1') {
  await curlJson({
    method: 'POST',
    url: `https://firebase.googleapis.com/v1beta1/projects/${projectId}/androidApps`,
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ packageName, displayName: 'AI丨智汇社' }),
  })
  // Management API 是最终一致的，创建后短轮询到可见为止，避免"刚建完读不到"。
  for (let i = 0; i < 10 && !app; i += 1) {
    await new Promise((r) => setTimeout(r, 1500))
    appsResp = await loadApps()
  }
}
if (!app) {
  const names = (appsResp.apps || []).map((a) => a.packageName).filter(Boolean)
  throw new Error(
    `Firebase 项目 ${projectId} 中没有包名 ${packageName} 的 Android 应用；` +
      `现有应用: ${names.length ? names.join(', ') : '(无)'}。` +
      '加 FIREBASE_CREATE_ANDROID_APP=1 可自动创建',
  )
}

const config = await api(
  `https://firebase.googleapis.com/v1beta1/projects/${projectId}/androidApps/${app.appId}`,
)
let configFileContents
try {
  const configFile = await api(
    `https://firebase.googleapis.com/v1beta1/projects/${projectId}/androidApps/${app.appId}/config`,
  )
  configFileContents = configFile.configFileContents
} catch (err) {
  // 该端点不是所有项目/权限都开放；下面仍可用 apiKeyId 走 Cloud API Keys 取 key。
  if (process.env.DEBUG_FIREBASE_CONFIG) console.warn(String(err))
}
if (configFileContents) {
  const decoded = Buffer.from(configFileContents, 'base64').toString('utf8')
  const outPath = process.argv[3]
    ? resolve(process.argv[3])
    : resolve(root, 'apps/mobile-rn/android/app/google-services.json')
  writeFileSync(outPath, decoded, 'utf8')
  console.log(JSON.stringify({ ok: true, projectId, packageName, appId: app.appId, outPath, source: 'configFileContents' }))
  process.exit(0)
}
const apiKey = config.apiKey || app.apiKey
if (!apiKey) {
  throw new Error(
    `Firebase 未返回 Android API key（config keys: ${Object.keys(config).join(',')}；` +
      `app keys: ${Object.keys(app).join(',')}）`,
  )
}

const out = {
  project_info: {
    project_number: project.projectNumber,
    project_id: projectId,
    storage_bucket: project.resources?.storageBucket || `${projectId}.appspot.com`,
  },
  client: [
    {
      client_info: {
        mobilesdk_app_id: app.appId,
        android_client_info: { package_name: packageName },
      },
      oauth_client: [],
      api_key: [{ current_key: apiKey }],
      services: {
        appinvite_service: { other_platform_oauth_client: [] },
      },
    },
  ],
  configuration_version: '1',
}

const outPath = process.argv[3]
  ? resolve(process.argv[3])
  : resolve(root, 'apps/mobile-rn/android/app/google-services.json')
writeFileSync(outPath, `${JSON.stringify(out, null, 2)}\n`, 'utf8')
console.log(JSON.stringify({ ok: true, projectId, packageName, appId: app.appId, outPath }))
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
