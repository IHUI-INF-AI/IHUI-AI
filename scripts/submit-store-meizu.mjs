#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * submit-store-meizu.mjs — 魅族应用商店开放 API 客户端(2026-12-24 接入)
 *
 * 官方文档:https://open.flyme.cn/docs?id=333(域名 developer.meizu.com)
 * 链路:GET /open/api/v1/token → 签名请求 → 按包名查应用 → 上传 APK/图标/截图 →
 *       GET /open/api/v1/app/publish 发布新版本 → 回读应用列表状态。
 * 签名:参与字段 traceId/clientId/timestamp/uri,按 "key=value" 升序拼 & 后追加 ":clientSecret",
 *       SHA-256 小写 hex;每次请求都重算 traceId/timestamp/sign。
 *
 * 凭据优先级:env MEIZU_CLIENT_ID + MEIZU_CLIENT_SECRET > 密钥库 meizu-openapi-credentials.json
 * (字段 clientId/clientSecret;可选 submitConfig 供首次发布补分类/软著/省份等字段)。
 * 默认 dry-run 零出网;`--execute` 才调用。输出不回显 secret。
 *
 * 用法:
 *   node scripts/submit-store-meizu.mjs --self-test
 *   node scripts/submit-store-meizu.mjs                     # dry-run
 *   node scripts/submit-store-meizu.mjs --phase status --execute
 *   node scripts/submit-store-meizu.mjs --phase all --file <apk> --execute
 * 退出码:0 达成 / 1 缺件 / 2 未判定
 */
import { existsSync, readFileSync, statSync } from 'node:fs'
import { createHash, randomUUID } from 'node:crypto'
import { basename, join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { STATUS, STORE_VENDORS, storeCredential, fp } from './lib/rn-release-credentials.mjs'
import { loadBundle, resolveArtifact, gateStates, foldExit, runSelfTest } from './lib/store-uploader-core.mjs'
import { resolveSecretsRoot } from './lib/key-dir.mjs'

const VENDOR = STORE_VENDORS.find((v) => v.id === 'meizu')
const PACKAGE_NAME = 'zh.ai.sq'
const DOC = 'https://open.flyme.cn/docs?id=333'
const BASE = 'https://developer.meizu.com'
const ROOT = join(import.meta.dirname, '..')
const DEFAULT_ICON = join(ROOT, 'apps', 'mobile-rn', 'store-assets', 'play', 'icon-512.png')
const DEFAULT_SHOTS = ['shot-1.png', 'shot-3.png', 'shot-4.png'].map((f) => join(ROOT, 'apps', 'mobile-rn', 'store-assets', 'play', 'screenshots', f))

export const ENDPOINTS = Object.freeze({
  token: { method: 'GET', path: '/open/api/v1/token', verified: true },
  cats: { method: 'GET', path: '/open/api/v1/app/cats', verified: true },
  catTags: { method: 'GET', path: '/open/api/v1/app/cat_tags', verified: true },
  imageUpload: { method: 'POST', path: '/open/api/v1/app/image/upload', verified: true },
  apkUpload: { method: 'POST', path: '/open/api/v1/app/apk/upload', verified: true },
  publish: { method: 'POST', path: '/open/api/v1/app/publish', verified: true },
  failUpdate: { method: 'POST', path: '/open/api/v1/app/failapp/update', verified: true },
  saleUpdate: { method: 'POST', path: '/open/api/v1/app/saleapp/update', verified: true },
  list: { method: 'GET', path: '/open/api/v1/app/list', verified: true },
  versions: { method: 'GET', path: '/open/api/v1/app/versions', verified: true },
  detail: { method: 'GET', path: '/open/api/v1/app/detail', verified: true },
})

export const STATUS_TEXT = Object.freeze({ 20: '待审核', 30: '审核不通过', 50: '上架', 70: '下架', 100: '审核中' })
export const statusText = (s) => STATUS_TEXT[Number(s)] ?? `未知状态(${s})`

function parseCredentialJson(text) {
  try {
    const j = JSON.parse(String(text ?? ''))
    if (!j || typeof j !== 'object' || Array.isArray(j)) return null
    const clientId = j.clientId ?? j.client_id ?? j.accessKey ?? j.access_key ?? null
    const clientSecret = j.clientSecret ?? j.client_secret ?? j.accessSecret ?? j.access_secret ?? null
    return { clientId, clientSecret, submitConfig: j.submitConfig ?? null, fields: Object.keys(j) }
  } catch {
    return null
  }
}

export function resolveCredentials({ env = process.env, read = readFileSync, root = resolveSecretsRoot() } = {}) {
  if (env.MEIZU_CLIENT_ID && env.MEIZU_CLIENT_SECRET) {
    return {
      status: STATUS.FOUND,
      detail: `env 齐备(clientId=${String(env.MEIZU_CLIENT_ID).slice(0, 4)}*** secret sha8=${fp(env.MEIZU_CLIENT_SECRET)})`,
      value: { clientId: String(env.MEIZU_CLIENT_ID), clientSecret: String(env.MEIZU_CLIENT_SECRET), submitConfig: null },
    }
  }
  const cred = storeCredential(VENDOR, { root })
  if (cred.status !== STATUS.FOUND) return { status: cred.status, detail: `密钥目录:${cred.detail}`, value: null }
  let p
  try {
    p = parseCredentialJson(read(cred.value[0].path, 'utf8'))
  } catch (e) {
    return { status: STATUS.UNJUDGED, detail: `凭据件读不到(${e?.code ?? e?.name})⇒ 不判"无凭据"`, value: null }
  }
  if (!p) return { status: STATUS.MISSING, detail: '凭据件不是合法 JSON(需 clientId/clientSecret)', value: null }
  const miss = [['clientId', 'clientId'], ['clientSecret', 'clientSecret']].filter(([k]) => !p[k]).map(([, l]) => l)
  if (miss.length) return { status: STATUS.MISSING, detail: `凭据件缺 ${miss.join(' + ')}(字段=${p.fields.join('/')})`, value: null }
  return {
    status: STATUS.FOUND,
    detail: `clientId=${String(p.clientId).slice(0, 4)}*** secret sha8=${fp(p.clientSecret)}`,
    value: { clientId: String(p.clientId), clientSecret: String(p.clientSecret), submitConfig: p.submitConfig },
  }
}

/** 官方签名:字段 ASCII 升序 "k=v" 拼 &,追加 ":clientSecret",SHA-256 小写 hex。 */
export function signMeizu({ traceId, clientId, timestamp, uri, clientSecret } = {}) {
  const parts = [`traceId=${traceId}`, `clientId=${clientId}`, `timestamp=${timestamp}`, `uri=${uri}`].sort()
  return createHash('sha256').update(`${parts.join('&')}:${clientSecret}`, 'utf8').digest('hex')
}

export function commonHeaders(uri, auth, { traceId = randomUUID(), timestamp = String(Date.now()) } = {}) {
  return {
    traceId,
    clientId: auth.clientId,
    timestamp,
    sign: signMeizu({ traceId, clientId: auth.clientId, timestamp, uri, clientSecret: auth.clientSecret }),
    accessToken: auth.accessToken,
  }
}

export function classifyMeizu(httpStatus, rawBody) {
  let j = null
  try {
    j = JSON.parse(String(rawBody ?? ''))
  } catch {
    return { status: STATUS.UNJUDGED, verdict: 'non-json-response', detail: `http=${httpStatus} 非 JSON ⇒ 形态未证,不据此下结论`, data: null, code: null }
  }
  if (httpStatus >= 500) return { status: STATUS.UNJUDGED, verdict: 'server-error', detail: `http=${httpStatus}`, data: j, code: null }
  const code = Number(j?.code)
  const msg = String(j?.msg ?? j?.message ?? '').slice(0, 160)
  if (code === 200) return { status: STATUS.FOUND, verdict: 'code-200', detail: `http=${httpStatus} code=200`, data: j?.value ?? null, code }
  if (httpStatus === 401 || httpStatus === 403) return { status: STATUS.MISSING, verdict: `auth-${code || httpStatus}`, detail: `http=${httpStatus} code=${code} msg="${msg}"`, data: j, code }
  if (!Number.isFinite(code)) return { status: STATUS.UNJUDGED, verdict: 'no-code-field', detail: `http=${httpStatus} 回体无 code ⇒ 形态未证`, data: j, code: null }
  return { status: STATUS.MISSING, verdict: `code-${code}`, detail: `http=${httpStatus} code=${code} msg="${msg}"`, data: j, code }
}

async function callJson({ fetchImpl = fetch, url, method = 'GET', headers = {}, body = null, timeoutMs = 30000 } = {}) {
  try {
    const r = await fetchImpl(url, { method, headers, ...(body !== null ? { body } : {}), signal: AbortSignal.timeout(timeoutMs) })
    const text = await r.text()
    return classifyMeizu(r.status, text)
  } catch (e) {
    return { status: STATUS.UNJUDGED, verdict: 'fetch-error', detail: `developer.meizu.com 不可达(${e?.cause?.code ?? e?.name})⇒ 未判定`, data: null, code: null }
  }
}

export async function getToken({ fetchImpl = fetch, creds, timeoutMs = 20000 } = {}) {
  const url = `${BASE}${ENDPOINTS.token.path}`
  const c = await callJson({ fetchImpl, url, method: 'GET', headers: { clientId: creds.clientId, clientSecret: creds.clientSecret }, timeoutMs })
  if (c.status !== STATUS.FOUND) return { ...c, token: null }
  const token = c.data?.accessToken ? String(c.data.accessToken) : null
  if (!token) return { status: STATUS.UNJUDGED, verdict: 'token-missing', detail: 'code=200 但 value.accessToken 为空 ⇒ 未判定', token: null }
  return { status: STATUS.FOUND, verdict: 'token-ok', detail: `accessToken len=${token.length} expires=${c.data?.exprireTime ?? '?'}`, token }
}

async function signedGet({ fetchImpl = fetch, auth, uri, query = {}, timeoutMs = 20000 } = {}) {
  const url = new URL(`${BASE}${uri}`)
  for (const [k, v] of Object.entries(query)) if (v !== null && v !== undefined) url.searchParams.set(k, String(v))
  return callJson({ fetchImpl, url: url.toString(), method: 'GET', headers: commonHeaders(uri, auth), timeoutMs })
}

async function signedUpload({ fetchImpl = fetch, auth, uri, bytes, filename, contentType, timeoutMs = 600000 } = {}) {
  const form = new FormData()
  form.append('file', new Blob([bytes], { type: contentType }), filename)
  try {
    const r = await fetchImpl(`${BASE}${uri}`, { method: 'POST', headers: commonHeaders(uri, auth), body: form, signal: AbortSignal.timeout(timeoutMs) })
    return classifyMeizu(r.status, await r.text())
  } catch (e) {
    return { status: STATUS.UNJUDGED, verdict: 'fetch-error', detail: `上传不可达(${e?.cause?.code ?? e?.name})⇒ 未判定`, data: null, code: null }
  }
}

export async function findAppByPackage({ fetchImpl = fetch, auth, packageName = PACKAGE_NAME, timeoutMs = 20000 } = {}) {
  let start = 0
  const limit = 10
  for (let page = 0; page < 50; page++) {
    const c = await signedGet({ fetchImpl, auth, uri: ENDPOINTS.list.path, query: { start, limit }, timeoutMs })
    if (c.status !== STATUS.FOUND) return { ...c, app: null }
    const list = Array.isArray(c.data?.data) ? c.data.data : []
    const app = list.find((a) => String(a?.pkgName) === packageName) ?? null
    if (app) return { status: STATUS.FOUND, verdict: 'app-found', detail: `appId=${app.id} verId=${app.verId} version=${app.versionName ?? '?'} status=${app.status}(${statusText(app.status)})`, app }
    const total = Number(c.data?.total ?? 0)
    start += limit
    if (!list.length || start >= total) break
  }
  return { status: STATUS.MISSING, verdict: 'app-not-found', detail: `魅族开发者账号下未找到包名 ${packageName} ⇒ 需先在魅族开放平台创建应用或核对账号`, app: null }
}

async function getDetail({ fetchImpl = fetch, auth, verId, timeoutMs = 20000 } = {}) {
  const c = await signedGet({ fetchImpl, auth, uri: ENDPOINTS.detail.path, query: { verId }, timeoutMs })
  if (c.status !== STATUS.FOUND) return { ...c, detail: null }
  return { status: STATUS.FOUND, verdict: 'detail-ok', detail: 'detail ok', value: c.data ?? {} }
}

export function buildPublishPayload({ detail = {}, config = {}, listing = {}, packageUrl, icon, screenShots, verDesc } = {}) {
  const certRaw = detail.certificates ?? config.certificates ?? null
  const certificates = Array.isArray(certRaw)
    ? certRaw.filter(Boolean).map(String)
    : certRaw
      ? String(certRaw).split(',').map((s) => s.trim()).filter(Boolean)
      : []
  const pick = (a, b, c) => (a !== null && a !== undefined && a !== '' ? a : b !== null && b !== undefined && b !== '' ? b : c ?? null)
  const payload = {
    appName: pick(detail.name, config.appName, listing.appName ?? listing.title),
    appDesc: pick(detail.appDescription, config.appDesc, listing.full),
    verDesc: pick(verDesc, config.verDesc, null),
    catid: pick(detail.category1Id, config.catid, 1),
    cat2id: pick(detail.category2Id, config.cat2id, null),
    tagId: pick(detail.tagId, config.tagId, null),
    authorName: pick(detail.authorName, config.authorName, null),
    packageUrl: packageUrl ?? null,
    icon: icon ?? null,
    screenShots: Array.isArray(screenShots) ? screenShots.filter(Boolean) : [],
    certificates,
    privacyPolicyUrl: pick(config.privacyPolicyUrl, detail.privacyPolicyUrl, listing.privacyPolicyUrl),
    keyword: pick(detail.keyword, config.keyword, null),
    recommendDesc: pick(detail.recommendDesc, config.recommendDesc, listing.brief ?? null),
    softwareAuthorNum: pick(detail.softwareAuthorNum, config.softwareAuthorNum, null),
    devContact: pick(detail.devContact, config.devContact, listing.contact?.email ?? null),
    ageBracket: pick(detail.ageBracket, config.ageBracket, null),
    qualifcation: pick(detail.qualifcation, config.qualifcation, null),
    dwmc: pick(detail.dwmc, config.dwmc, null),
    zjlx: pick(detail.zjlx, config.zjlx, null),
    zjhm: pick(detail.zjhm, config.zjhm, null),
    yyzzjlx: pick(detail.yyzzjlx, config.yyzzjlx, null),
    yyzmc: pick(detail.yyzmc, config.yyzmc, null),
    yyzzjhm: pick(detail.yyzzjhm, config.yyzzjhm, null),
    yyzlxrlxfs: pick(detail.yyzlxrlxfs, config.yyzlxrlxfs, null),
    yylb: pick(detail.yylb, config.yylb, null),
    zbzShengId: pick(detail.zbzShengId, config.zbzShengId, null),
  }
  const required = ['appName', 'appDesc', 'verDesc', 'cat2id', 'tagId', 'authorName', 'packageUrl', 'icon', 'screenShots', 'certificates', 'keyword', 'softwareAuthorNum', 'zbzShengId']
  const missing = required.filter((k) => payload[k] === null || payload[k] === undefined || payload[k] === '' || (Array.isArray(payload[k]) && !payload[k].length))
  return { payload, missing }
}

function fileOf(p) {
  try {
    if (!existsSync(p)) return null
    const st = statSync(p)
    if (!st.size) return null
    return { path: p.replace(/\\/g, '/'), bytes: readFileSync(p), size: st.size, name: basename(p) }
  } catch {
    return null
  }
}

function imageType(name) {
  return /\.jpe?g$/i.test(name) ? 'image/jpeg' : 'image/png'
}

async function uploadOneImage({ fetchImpl, auth, file }) {
  const c = await signedUpload({ fetchImpl, auth, uri: ENDPOINTS.imageUpload.path, bytes: file.bytes, filename: file.name, contentType: imageType(file.name) })
  if (c.status !== STATUS.FOUND) return { ...c, dest: null }
  const dest = String(c.data?.destFileName ?? '')
  if (!dest) return { status: STATUS.UNJUDGED, verdict: 'no-dest-file', detail: '图片上传 code=200 但无 destFileName', dest: null }
  return { status: STATUS.FOUND, verdict: 'image-uploaded', detail: `图片已传 ${file.name} → ${dest}`, dest }
}

/** 发布新版本:复用 detail 字段,覆盖包/图标/截图/版本说明;缺核心字段则先拦下不瞎发。 */
export async function publishVersion({ fetchImpl = fetch, auth, detail, config, listing, packageUrl, icon, screenShots, verDesc, timeoutMs = 30000 } = {}) {
  const { payload, missing } = buildPublishPayload({ detail, config, listing, packageUrl, icon, screenShots, verDesc })
  if (missing.length) return { status: STATUS.MISSING, verdict: 'publish-field-missing', detail: `发布字段缺:${missing.join(', ')}(可把缺的字段放进 meizu-openapi-credentials.json 的 submitConfig)`, verId: null, payload }
  const uri = ENDPOINTS.publish.path
  const headers = { ...commonHeaders(uri, auth), 'Content-Type': 'application/json' }
  const c = await callJson({ fetchImpl, url: `${BASE}${uri}`, method: 'POST', headers, body: JSON.stringify(payload), timeoutMs })
  if (c.status !== STATUS.FOUND) return { ...c, verId: null, payload }
  const verId = c.data?.verId ?? null
  return { status: STATUS.FOUND, verdict: 'publish-accepted', detail: `publish code=200 verId=${verId ?? '?'} ⇒ 已进入魅族审核流程,不等于已上架`, verId, payload }
}

function versionDefaults({ env = process.env, versionName = null, versionCode = null, notes = null } = {}) {
  let name = versionName || env.STORE_VERSION_NAME || null
  let code = versionCode || env.STORE_VERSION_CODE || null
  if (!name || !code) {
    try {
      const meta = JSON.parse(readFileSync(join(ROOT, 'apps', 'mobile-rn', 'android', 'app', 'build', 'outputs', 'apk', 'release', 'output-metadata.json'), 'utf8'))
      const el = Array.isArray(meta?.elements) ? meta.elements[0] : null
      name = name || (el?.versionName ? String(el.versionName) : null)
      code = code || (el?.versionCode !== undefined && el?.versionCode !== null ? String(el.versionCode) : null)
    } catch { /* 没出过包就靠 env */ }
  }
  if (!name) {
    try { name = JSON.parse(readFileSync(join(ROOT, 'apps', 'mobile-rn', 'app.json'), 'utf8'))?.expo?.version ?? null } catch { /* ignore */ }
  }
  return { versionName: name, versionCode: code, notes: notes || env.STORE_UPDATE_DESC || (name ? `AI丨智汇社 ${name} 更新` : '版本更新') }
}

export async function runPhase({ phase = 'all', fetchImpl = fetch, creds, packageName = PACKAGE_NAME, filePath = null, iconPath = DEFAULT_ICON, env = process.env, versionName = null, versionCode = null, notes = null } = {}) {
  const name = versionDefaults({ env, versionName, versionCode, notes })
  if (!creds) return { status: STATUS.MISSING, verdict: 'no-credentials', detail: '魅族开放 API 凭据未到位 ⇒ 零调用' }
  if (phase === 'status') {
    const t = await getToken({ fetchImpl, creds })
    if (t.status !== STATUS.FOUND) return { phase, status: t.status, verdict: t.verdict, detail: t.detail }
    const auth = { ...creds, accessToken: t.token }
    const app = await findAppByPackage({ fetchImpl, auth, packageName })
    return { phase, status: app.status, verdict: app.verdict, detail: app.detail, app: app.app ?? null }
  }
  const art = resolveArtifact({ file: filePath, preferKind: 'apk' })
  if (art.status !== STATUS.FOUND) return { phase, status: art.status, detail: `APK 产物:${art.detail}` }
  const icon = fileOf(iconPath)
  if (!icon) return { phase, status: STATUS.MISSING, detail: `图标缺:${iconPath}` }
  const bundle = loadBundle({ vendor: 'meizu' })
  const listing = bundle.status === STATUS.FOUND ? bundle.files.listing : {}
  const t = await getToken({ fetchImpl, creds })
  if (t.status !== STATUS.FOUND) return { phase, status: t.status, verdict: t.verdict, detail: t.detail }
  const auth = { ...creds, accessToken: t.token }
  const found = await findAppByPackage({ fetchImpl, auth, packageName })
  if (found.status === STATUS.UNJUDGED) return { phase, status: STATUS.UNJUDGED, verdict: found.verdict, detail: found.detail }
  if (found.status === STATUS.FOUND && name.versionName && String(found.app?.versionName) === String(name.versionName)) {
    return { phase, status: STATUS.FOUND, verdict: 'already-latest', detail: `魅族已有版本 ${name.versionName}(${statusText(found.app?.status)})⇒ 幂等跳过重复发布`, app: found.app }
  }
  const apkBytes = readFileSync(art.value.path)
  const upApk = await signedUpload({ fetchImpl, auth, uri: ENDPOINTS.apkUpload.path, bytes: apkBytes, filename: basename(art.value.path), contentType: 'application/octet-stream' })
  if (upApk.status !== STATUS.FOUND) return { phase, status: upApk.status, verdict: upApk.verdict, detail: `APK 上传:${upApk.detail}` }
  const packageUrl = String(upApk.data?.destFileName ?? '')
  if (!packageUrl) return { phase, status: STATUS.UNJUDGED, verdict: 'no-package-url', detail: 'APK 上传 code=200 但无 destFileName' }
  const upIcon = await uploadOneImage({ fetchImpl, auth, file: icon })
  if (upIcon.status !== STATUS.FOUND) return { phase, status: upIcon.status, verdict: upIcon.verdict, detail: `图标上传:${upIcon.detail}` }

  let detail = {}
  if (found.status === STATUS.FOUND) {
    const d = await getDetail({ fetchImpl, auth, verId: found.app.verId })
    if (d.status === STATUS.FOUND) detail = d.value
  }
  let screens = Array.isArray(detail.screenShots) ? detail.screenShots.filter(Boolean) : []
  if (!screens.length) {
    const local = DEFAULT_SHOTS.map(fileOf).filter(Boolean)
    if (!local.length) return { phase, status: STATUS.MISSING, detail: '线上详情无截图且本地 store-assets/play/screenshots 无可用截图' }
    screens = []
    for (const f of local) {
      const u = await uploadOneImage({ fetchImpl, auth, file: f })
      if (u.status !== STATUS.FOUND) return { phase, status: u.status, verdict: u.verdict, detail: `截图上传:${u.detail}` }
      screens.push(u.dest)
    }
  }
  const pub = await publishVersion({ fetchImpl, auth, detail, config: creds.submitConfig, listing, packageUrl, icon: upIcon.dest, screenShots: screens, verDesc: name.notes })
  if (pub.status !== STATUS.FOUND) return { phase, status: pub.status, verdict: pub.verdict, detail: pub.detail }
  const verify = await findAppByPackage({ fetchImpl, auth, packageName })
  const readback = verify.status === STATUS.FOUND ? verify.detail : `回读未判定(${verify.detail})`
  return { phase, status: STATUS.FOUND, verdict: pub.verdict, detail: `APK ${art.value.bytes}B 已上传 → ${pub.detail};回读:${readback}`, app: verify.app ?? null, verId: pub.verId }
}

function usage() {
  return [
    '用法: node scripts/submit-store-meizu.mjs [--phase all|status] [--file <apk>] [--icon <png>] [--execute] [--json]',
    '凭据: env MEIZU_CLIENT_ID/MEIZU_CLIENT_SECRET 或密钥库 meizu-openapi-credentials.json',
    '退出码:0 达成 / 1 缺件 / 2 未判定',
  ].join('\n')
}

function parseArgs(argv) {
  const o = { phase: 'all', file: null, icon: DEFAULT_ICON, execute: false, json: false, selfTest: false, help: false, notes: null, versionName: null, versionCode: null }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    const val = () => {
      const v = argv[++i]
      if (v === undefined || v.startsWith('--')) throw new Error(`${a} 缺参数`)
      return v
    }
    if (a === '--self-test') o.selfTest = true
    else if (a === '--help' || a === '-h') o.help = true
    else if (a === '--execute') o.execute = true
    else if (a === '--json') o.json = true
    else if (a === '--phase') o.phase = val()
    else if (a === '--file') o.file = val()
    else if (a === '--icon') o.icon = val()
    else if (a === '--notes') o.notes = val()
    else if (a === '--version-name') o.versionName = val()
    else if (a === '--version-code') o.versionCode = val()
    else throw new Error(`未知开关 ${a}`)
  }
  if (!['all', 'status'].includes(o.phase)) throw new Error('--phase 只接受 all|status')
  return o
}

async function main(argv = process.argv.slice(2), { env = process.env, fetchImpl = fetch } = {}) {
  let o
  try {
    o = parseArgs(argv)
  } catch (e) {
    console.log(`❔ 未判定:${e.message}\n${usage()}`)
    return 2
  }
  if (o.help) { console.log(usage()); return 0 }
  const credsR = resolveCredentials({ env })
  const art = resolveArtifact({ file: o.file, preferKind: 'apk' })
  const name = versionDefaults({ env, versionName: o.versionName, versionCode: o.versionCode, notes: o.notes })
  if (!o.execute) {
    console.log(`魅族应用商店提交器 — 默认 dry-run(零出网)`)
    console.log(`  [${credsR.status}] 凭据:${credsR.detail}`)
    console.log(`  [${art.status}] 产物:${art.detail}`)
    console.log(`  [计划] v${name.versionName ?? '?'} (vc${name.versionCode ?? '?'}) → ${BASE}${ENDPOINTS.token.path} → ${ENDPOINTS.list.path} → ${ENDPOINTS.apkUpload.path} → ${ENDPOINTS.imageUpload.path} → ${ENDPOINTS.detail.path} → ${ENDPOINTS.publish.path}`)
    const states = [credsR.status, o.phase === 'status' ? STATUS.FOUND : art.status]
    return foldExit(states)
  }
  if (credsR.status !== STATUS.FOUND) {
    console.log(`[${credsR.status}] ${credsR.detail}`)
    return foldExit([credsR.status])
  }
  const r = await runPhase({ phase: o.phase, fetchImpl, creds: credsR.value, filePath: o.file, env, versionName: o.versionName, versionCode: o.versionCode, notes: o.notes })
  if (o.json) console.log(JSON.stringify(r, null, 2))
  console.log(`[${r.status}] ${r.verdict ?? ''} ${r.detail}`)
  return foldExit([r.status])
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

if (isDirectRun) {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) {
    const ok = await runSelfTest([
      { name: 'M1 签名算法:ASCII 升序拼接 + :secret + SHA-256 hex', fn: () => signMeizu({ traceId: 't1', clientId: 'c1', timestamp: '1750003200000', uri: '/open/api/v1/app/publish', clientSecret: 'sec' }) === createHash('sha256').update('clientId=c1&timestamp=1750003200000&traceId=t1&uri=/open/api/v1/app/publish:sec').digest('hex') },
      { name: 'M2 公共头含 traceId/clientId/timestamp/sign/accessToken', fn: () => { const h = commonHeaders('/open/api/v1/app/list', { clientId: 'c', clientSecret: 's', accessToken: 'AT' }, { traceId: 'T', timestamp: '123' }); return h.accessToken === 'AT' && h.traceId === 'T' && h.clientId === 'c' && h.timestamp === '123' && /^[a-f0-9]{64}$/.test(h.sign) } },
      { name: 'M3 classifyMeizu:code=200 取 value;113033 判缺件;非 JSON 判未判定', fn: () => { const a = classifyMeizu(200, '{"code":200,"value":{"x":1}}'); const b = classifyMeizu(200, '{"code":113033,"msg":"签名错误"}'); const c = classifyMeizu(502, '<html>'); return a.status === 'found' && a.data.x === 1 && b.status === 'missing' && b.code === 113033 && c.status === 'unjudged' } },
      { name: 'M4 凭据:env 齐备 FOUND、缺 secret MISSING、文件缺件不读即判', fn: () => { const e = resolveCredentials({ env: { MEIZU_CLIENT_ID: 'c', MEIZU_CLIENT_SECRET: 's' }, root: '/nope' }); const m = resolveCredentials({ env: {}, root: '/nope-meizu-xyz' }); return e.status === 'found' && m.status === 'missing' && !e.detail.includes('MEIZU_CLIENT_SECRET') && !JSON.stringify({ detail: e.detail }).includes('s'.repeat(9)) } },
      { name: 'M5 buildPublishPayload:detail 复用 + 覆盖新包/图标/截图/verDesc;缺核心字段逐枚点名', fn: () => { const { payload, missing } = buildPublishPayload({ detail: { name: '智汇AI', appDescription: '旧描述', category1Id: 1, category2Id: 7, tagId: 9, authorName: '公司', keyword: 'AI', softwareAuthorNum: '2025SR1904590', zbzShengId: 220000, certificates: 'a.png,b.png' }, listing: { full: '新描述', brief: '一句话', privacyPolicyUrl: 'https://aizhs.top/privacy' }, packageUrl: 'pkg.apk', icon: 'icon.png', screenShots: ['s1.png'], verDesc: 'v1.2 更新' }); return payload.packageUrl === 'pkg.apk' && payload.verDesc === 'v1.2 更新' && payload.certificates.length === 2 && missing.length === 0 } },
      { name: 'M6 发布缺字段 ⇒ MISSING 且零网络调用', fn: async () => { let called = false; const r = await publishVersion({ fetchImpl: async () => { called = true }, auth: {}, detail: {}, packageUrl: 'p', icon: 'i', screenShots: [], verDesc: 'v' }); return r.status === 'missing' && called === false } },
      { name: 'M7 状态码文案覆盖 20/30/50/70/100', fn: () => [20, 30, 50, 70, 100].map(statusText).join(',') === '待审核,审核不通过,上架,下架,审核中' },
      { name: 'M8 全流程 mock:token→list 未找到→上传 APK/图标/截图→publish→回读', fn: async () => { const calls = []; let published = false; const fetchImpl = async (url, init = {}) => { const u = String(url); calls.push(`${init.method ?? 'GET'} ${u.split('?')[0]}`); if (u.includes('/token')) return { status: 200, text: async () => '{"code":200,"value":{"accessToken":"AT","exprireTime":1}}' }; if (u.includes('/app/list')) return { status: 200, text: async () => JSON.stringify(published ? { code: 200, value: { total: 1, data: [{ id: 1, verId: 2, pkgName: 'zh.ai.sq', versionName: '1.2.0', status: 100 }] } } : { code: 200, value: { total: 0, data: [] } }) }; if (u.includes('/apk/upload')) return { status: 200, text: async () => '{"code":200,"value":{"destFileName":"apk-key"}}' }; if (u.includes('/image/upload')) return { status: 200, text: async () => '{"code":200,"value":{"destFileName":"img-key"}}' }; if (u.includes('/publish')) { published = true; return { status: 200, text: async () => '{"code":200,"value":{"verId":99}}' } } throw new Error('unexpected ' + u) }; const fs = await import('node:fs'); const os = await import('node:os'); const path = await import('node:path'); const d = fs.mkdtempSync(path.join(os.tmpdir(), 'meizu-')); const apk = path.join(d, 'a.apk'); const icon = path.join(d, 'i.png'); fs.writeFileSync(apk, 'APK'); fs.writeFileSync(icon, 'PNG'); try { const r = await runPhase({ phase: 'all', fetchImpl, creds: { clientId: 'c', clientSecret: 's', submitConfig: { appName: '智汇AI', appDesc: '描述', cat2id: 7, tagId: 9, authorName: '公司', keyword: 'AI', softwareAuthorNum: '123', zbzShengId: 220000, certificates: ['c.png'] } }, filePath: apk, iconPath: icon, env: {}, versionName: '1.2.0', notes: 'v1.2 更新' }); return r.status === 'found' && r.verId === 99 && calls.some((c) => c === 'POST ' + BASE + '/open/api/v1/app/publish') } finally { fs.rmSync(d, { recursive: true, force: true }) } } },
    ])
    process.exit(ok)
  }
  main()
    .then((code) => process.exit(code))
    .catch((e) => { console.error(`❌ ${e?.stack ?? e}`); process.exit(2) })
}

export const __test__ = { ENDPOINTS, STATUS_TEXT, statusText, resolveCredentials, signMeizu, commonHeaders, classifyMeizu, buildPublishPayload, runPhase, parseArgs }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
