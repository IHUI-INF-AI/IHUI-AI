#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * mobile-download-leg.mjs — 移动端(Android/iOS)对外下载腿的唯一事实源(2026-11-03 立,P1 发布线收尾)
 *
 * 为什么需要它:固定下载地址曾分散在 publish/register/check/build.ps1/deploy.sh/.env.example
 * 六处各写一份,任何一处改漏都会让"页面写的地址"与"真实产物"分叉。本模块只做一件事:
 * 把地址、证书基准、最小体积收进 scripts/data/mobile-download-leg.json,其余消费者 import 或
 * 读取该文件,不准再写第二份字面量。
 *
 * 证书口径(2026-11-03 取证后改三值分离,机主拍板):
 *   - 官网/自建腿 = `siteApkCertSha256`(hex `62b0ff0e...`,展示 `62:B0:FF:0E…`),
 *     只有持 ~/.android/ihui-release.keystore 的机器能产出,这是**官网安装身份**。
 *   - Play 腿分两层,与官网腿**互不校验**:`playUploadKeyCertSha256` 是上传 AAB 的
 *     上传密钥证书(EAS 10-19 那枚只有 `62:0C:C9:58…` 8 位前缀,完整 hex 未登记 ⇒ null);
 *     `playAppSigningCertSha256` 是 Play 最终交付 APK 的应用签名证书(当前无记录 ⇒ null),
 *     只有它决定 `zh.ai.sq` 能否跨渠道覆盖升级。
 *   - 三个值都未实测时显式 `null` + `playCertSource='unmeasured'`,不得拿前缀冒充完整 hex,
 *     也不得把任一腿的值拿去校验另一腿。
 *   - 私钥绝不进 GitHub Secrets/仓库文件 ⇒ CI 永久只产 `ihui-ai-dev-<run>.apk/.aab`,
 *     GitHub Release 不得作为对外下载腿。
 *   - EAS AAB 携带的是上传密钥身份、不是官网安装身份;对齐前禁止其 AAB 对外分发。
 *
 * 取值优先级(--url 由调用方处理):IHUI_MOBILE_DOWNLOAD_URL > NEXT_PUBLIC_DOWNLOAD_APK_URL >
 * JSON 的 downloadUrl。覆盖只用于部署机/联调,不得写回 JSON。
 *
 * 用法(给 shell / PowerShell 取同源值,避免再抄一遍 URL):
 *   node scripts/lib/mobile-download-leg.mjs --url     # 打印当前生效 URL
 *   node scripts/lib/mobile-download-leg.mjs --json    # 打印整份配置(含生效 URL)
 */
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
export const MOBILE_DOWNLOAD_LEG_CONFIG_PATH = join(HERE, '..', 'data', 'mobile-download-leg.json')

const CONFIG = JSON.parse(readFileSync(MOBILE_DOWNLOAD_LEG_CONFIG_PATH, 'utf8'))

export const DOWNLOAD_URL_ENV_KEYS = ['IHUI_MOBILE_DOWNLOAD_URL', 'NEXT_PUBLIC_DOWNLOAD_APK_URL']
export const DEFAULT_MOBILE_DOWNLOAD_URL = String(CONFIG.downloadUrl || '').trim()
export const SITE_LEG_PUBLIC_BASE = String(CONFIG.siteLegPublicBase || '').trim()
export const SITE_LEG_URL_PREFIX = String(CONFIG.siteLegUrlPrefix || '').trim()
/**
 * 旧地址兼容前缀(2026-11-24 统一 /downloads 时保留)。只给 cdn-server/运行时探测器做
 * “旧链接还能用”的判据;发布侧与新页面一律用 SITE_LEG_URL_PREFIX。
 */
export const LEGACY_SITE_LEG_URL_PREFIX = String(CONFIG.legacySiteLegUrlPrefix || '').trim()
/**
 * 物理落点直接从 URL 前缀派生:URL `/downloads/mobile` ⇒
 * `deploy/server-root/downloads/mobile`。不另写一个 RelDir 字面量,避免新老两处漂移。
 */
export const SITE_LEG_REL_DIR = join(
  'deploy',
  'server-root',
  ...SITE_LEG_URL_PREFIX.split('/').filter(Boolean),
)
export const LATEST_KEY = String(CONFIG.latestKey || '').trim()
export const MIN_APK_BYTES = Number(CONFIG.minApkBytes) || 50 * 1024 * 1024
export const SITE_APK_CERT_SHA256 = normalizeCertDigest(CONFIG.siteApkCertSha256)
export const SITE_APK_CERT_SHA256_DISPLAY = String(CONFIG.siteApkCertSha256Display || '62:B0:FF:0E…').trim()
export const PLAY_UPLOAD_KEY_CERT_SHA256 = normalizeCertDigest(CONFIG.playUploadKeyCertSha256)
export const PLAY_UPLOAD_KEY_CERT_SHA256_DISPLAY = String(CONFIG.playUploadKeyCertSha256Display || '').trim()
export const PLAY_APP_SIGNING_CERT_SHA256 = normalizeCertDigest(CONFIG.playAppSigningCertSha256)
export const PLAY_APP_SIGNING_CERT_SHA256_DISPLAY = String(CONFIG.playAppSigningCertSha256Display || '').trim()
export const PLAY_CERT_MEASURED_AT = String(CONFIG.playCertMeasuredAt || '').trim() || null
export const PLAY_CERT_SOURCE = String(CONFIG.playCertSource || 'unmeasured').trim()
export const CN_LEG_OWNER = String(CONFIG.cnLegOwner || '').trim()
export const CN_LEG_REPO = String(CONFIG.cnLegRepo || '').trim()
export const CN_LEG_TAG = String(CONFIG.cnLegTag || '').trim()
export const CN_LEG_URL = String(CONFIG.cnLegUrl || '').trim()
/**
 * 官方 Gitee 国内直链的路径前缀(owner/repo/releases/download/)。
 * 登记进 app_versions.download_url 的 Gitee 地址必须落在这一前缀下,避免把任意 Gitee 链接放进库里。
 */
export const CN_LEG_RELEASE_PATH_PREFIX = CN_LEG_OWNER && CN_LEG_REPO
  ? `/${CN_LEG_OWNER}/${CN_LEG_REPO}/releases/download/`
  : ''

/** 是否是官方稳定下载主机:自有域名 aizhs.top,或官方 Gitee release 路径。 */
export function isOfficialDownloadUrl(url) {
  const host = String(url?.hostname || '').toLowerCase()
  const path = String(url?.pathname || '').toLowerCase()
  if (host.endsWith('aizhs.top')) return true
  if (host === 'gitee.com' && CN_LEG_RELEASE_PATH_PREFIX) {
    return path.startsWith(CN_LEG_RELEASE_PATH_PREFIX.toLowerCase())
  }
  return false
}

if (!SITE_APK_CERT_SHA256) {
  throw new Error(`下载腿单源缺 siteApkCertSha256:${MOBILE_DOWNLOAD_LEG_CONFIG_PATH}`)
}

/**
 * 三值证书基准表:每条腿只准取自己那一格,禁止跨腿互校(2026-11-03 取证结论)。
 * 未实测的腿 `sha256` 为空串 ⇒ 判定 skipped,绝不判绿。
 */
export const LEG_CERT_BASELINES = Object.freeze({
  siteApk: Object.freeze({
    label: '官网/自建安装证书',
    sha256: SITE_APK_CERT_SHA256,
    display: SITE_APK_CERT_SHA256_DISPLAY,
  }),
  playUploadKey: Object.freeze({
    label: 'Play 上传密钥证书',
    sha256: PLAY_UPLOAD_KEY_CERT_SHA256,
    display: PLAY_UPLOAD_KEY_CERT_SHA256_DISPLAY,
  }),
  playAppSigning: Object.freeze({
    label: 'Play 应用签名证书',
    sha256: PLAY_APP_SIGNING_CERT_SHA256,
    display: PLAY_APP_SIGNING_CERT_SHA256_DISPLAY,
  }),
})

if (!DEFAULT_MOBILE_DOWNLOAD_URL) {
  throw new Error(`下载腿单源缺 downloadUrl:${MOBILE_DOWNLOAD_LEG_CONFIG_PATH}`)
}

/** 证书指纹归一:大小写/冒号/空格都不影响比较。 */
export function normalizeCertDigest(value) {
  return String(value ?? '')
    .replace(/[: ]/g, '')
    .toLowerCase()
}

/**
 * 解析生效的下载 URL。
 * @param {Record<string, string|undefined>} [env]
 * @returns {{url:string, source:string}}
 */
export function resolveMobileDownloadUrl(env = process.env) {
  for (const key of DOWNLOAD_URL_ENV_KEYS) {
    const value = String(env?.[key] ?? '').trim()
    if (value) return { url: value, source: key }
  }
  return { url: DEFAULT_MOBILE_DOWNLOAD_URL, source: MOBILE_DOWNLOAD_LEG_CONFIG_PATH }
}

/**
 * URL 是否落在本机/局域网/无外网可达面(file:、localhost、私网段、.local)。
 * 这类地址不产生"公网下载腿",门判 skipped(exit 2),不得当绿。
 */
export function isLocalDownloadHost(hostname) {
  const h = String(hostname || '')
    .toLowerCase()
    .replace(/^\[|\]$/g, '')
  if (!h) return true
  if (['localhost', '0.0.0.0', '::', '::1'].includes(h)) return true
  if (h.endsWith('.local') || h.endsWith('.localhost')) return true
  if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h)) return true
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) return true
  if (/^169\.254\./.test(h)) return true
  if (/^f[cd][0-9a-f]{2}:/i.test(h)) return true // IPv6 ULA
  if (/^fe[89ab][0-9a-f]:/i.test(h)) return true // IPv6 link-local
  return false
}

/**
 * 探针判据(纯函数,self-test 直接钉):
 *   - 200/206 才算可达(HEAD 跟随 302 后的最终状态)
 *   - Content-Length 必须给出且 >= minBytes;缺失落 undetermined(exit 2),不许猜
 * @param {{status?:number|null, contentLength?:number|null}} probe
 * @param {{minBytes?:number}} [opts]
 * @returns {{state:'ok'|'fail'|'undetermined', reason:string}}
 */
export function judgeDownloadProbe(probe, opts = {}) {
  const minBytes = Number(opts.minBytes ?? MIN_APK_BYTES)
  const status = Number(probe?.status)
  const size = probe?.contentLength === null || probe?.contentLength === undefined
    ? null
    : Number(probe.contentLength)
  if (!Number.isFinite(status) || status <= 0) {
    return { state: 'undetermined', reason: '没有拿到 HTTP 状态(网络不可达或探针未执行)' }
  }
  if (status !== 200 && status !== 206) {
    return { state: 'fail', reason: `HTTP ${status}(期望 200/206)` }
  }
  if (!Number.isFinite(size) || size <= 0) {
    return { state: 'undetermined', reason: '响应缺 Content-Length(无法判断体积,拒绝记绿)' }
  }
  if (size < minBytes) {
    return { state: 'fail', reason: `体积 ${size}B < 下限 ${minBytes}B` }
  }
  return { state: 'ok', reason: `HTTP ${status},${size}B >= ${minBytes}B` }
}

/**
 * 证书判据(纯函数):actual 必须等于**调用方显式给出的**基准;不等即 fail,并点名基准。
 * 基准不给默认值 —— 默认值会让"统一 cert 基准"的旧口径悄悄回流,三值时必须由本腿取自己的值。
 * @param {{actual?:string|null, expected:string, display?:string}} args
 * @returns {{state:'ok'|'fail', reason:string, actual:string, expected:string}}
 */
export function judgeCertDigest({ actual, expected, display } = {}) {
  const wanted = normalizeCertDigest(expected)
  const label = String(display || '').trim() || wanted
  const got = normalizeCertDigest(actual)
  if (!wanted) throw new Error('judgeCertDigest 必须显式传入本腿基准(expected),禁止空基准判绿')
  if (!got) {
    return {
      state: 'fail',
      reason: `读不出 APK 证书 SHA-256(基准 ${label})`,
      actual: '',
      expected: wanted,
    }
  }
  if (got !== wanted) {
    return {
      state: 'fail',
      reason: `证书 SHA-256 不符:实际 ${got},基准 ${label}(${wanted})`,
      actual: got,
      expected: wanted,
    }
  }
  return { state: 'ok', reason: `证书 SHA-256 = ${label}`, actual: got, expected: wanted }
}

/**
 * 按腿取证判据:只能取 LEG_CERT_BASELINES[leg] 这一格,三值互不校验。
 * 本腿未实测(sha256 空) ⇒ skipped 并点名"待 Play Console 量取",绝不判绿。
 * @param {'siteApk'|'playUploadKey'|'playAppSigning'} leg
 * @param {{actual?:string|null, baseline?:{label:string, sha256:string, display:string}}} [args]
 *   baseline 仅供自检夹具模拟"已测"形态;生产调用一律省略。
 * @returns {{state:'ok'|'fail'|'skipped', reason:string, actual:string, expected:string}}
 */
export function judgeLegCertDigest(leg, { actual, baseline = LEG_CERT_BASELINES[leg] } = {}) {
  if (!baseline) throw new Error(`未知证书腿:${leg}(只能是 ${Object.keys(LEG_CERT_BASELINES).join('/')})`)
  if (!normalizeCertDigest(baseline.sha256)) {
    return {
      state: 'skipped',
      reason: `${baseline.label}未登记实测 SHA-256(playCertSource=${PLAY_CERT_SOURCE})⇒ 待 Play Console 量取(发布 → 设置 → 应用签名),或下载 Play 签名 APK 跑 apksigner --print-certs`,
      actual: normalizeCertDigest(actual),
      expected: '',
    }
  }
  return judgeCertDigest({ actual, expected: baseline.sha256, display: baseline.display })
}

/**
 * 三态收口:任一 fail ⇒ 1;否则任一 skipped/undetermined ⇒ 2;全 ok ⇒ 0。
 * skipped 绝不折算成绿。
 * @param {{state:string}[]} checks
 */
export function summarizeExit(checks) {
  const list = Array.isArray(checks) ? checks : []
  if (list.some((c) => c?.state === 'fail')) return 1
  if (list.some((c) => c?.state !== 'ok')) return 2
  return 0
}

function main(argv) {
  if (argv.includes('--json')) {
    const resolved = resolveMobileDownloadUrl()
    process.stdout.write(`${JSON.stringify({ ...CONFIG, effectiveUrl: resolved.url, effectiveUrlSource: resolved.source }, null, 2)}\n`)
    return 0
  }
  // 缺省与 --url 都打印生效地址,便于 shell/PowerShell 单行取值。
  process.stdout.write(`${resolveMobileDownloadUrl().url}\n`)
  return 0
}

const isDirectRun = Boolean(process.argv[1]) && pathToFileURL(resolve(process.argv[1])).href === import.meta.url

if (isDirectRun) {
  process.exitCode = main(process.argv.slice(2))
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
