#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * submit-store-samsung.mjs — 三星 Galaxy Store Content Publish API 客户端(2026-12-24 接入)
 *
 * 官方文档:https://developer.samsung.com/galaxy-store/galaxy-store-developer-api/content-publish-api/overview.html
 * 链路:RS256 JWT(iss=serviceAccount, scope=publishing)→ POST /auth/accessToken →
 *       GET /seller/contentInfo → APK 上传(createUploadSessionId + galaxyapi/fileUpload) →
 *       POST /seller/contentUpdate(进 REGISTERING)→ POST /seller/v2/content/binary 挂包 →
 *       POST /seller/contentSubmit 提审 → contentInfo 回读。
 * 凭据优先级:env SAMSUNG_SERVICE_ACCOUNT + SAMSUNG_PRIVATE_KEY(PEM)+ SAMSUNG_CONTENT_ID >
 *       密钥库 samsung-galaxy-store-credentials.json(serviceAccount/contentId/privateKeyPath|privateKey)。
 * 默认 dry-run 零出网;`--execute` 才调用。输出不回显私钥。
 *
 * 用法:
 *   node scripts/submit-store-samsung.mjs --self-test
 *   node scripts/submit-store-samsung.mjs                    # dry-run
 *   node scripts/submit-store-samsung.mjs --phase status --execute
 *   node scripts/submit-store-samsung.mjs --phase all --file <apk> --execute
 * 退出码:0 达成 / 1 缺件 / 2 未判定
 */
import { existsSync, readFileSync, statSync } from 'node:fs'
import { createSign, createVerify, generateKeyPairSync } from 'node:crypto'
import { basename, dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { STATUS, STORE_VENDORS, storeCredential, fp } from './lib/rn-release-credentials.mjs'
import { loadBundle, resolveArtifact, foldExit, runSelfTest } from './lib/store-uploader-core.mjs'
import { resolveSecretsRoot } from './lib/key-dir.mjs'

const VENDOR = STORE_VENDORS.find((v) => v.id === 'samsung')
const ROOT = join(import.meta.dirname, '..')
const DEFAULT_PRIVACY_URL = 'https://aizhs.top/privacy'

export const ENDPOINTS = Object.freeze({
  token: 'https://devapi.samsungapps.com/auth/accessToken',
  contentInfo: 'https://devapi.samsungapps.com/seller/contentInfo',
  uploadSession: 'https://devapi.samsungapps.com/seller/createUploadSessionId',
  fileUpload: 'https://seller.samsungapps.com/galaxyapi/fileUpload',
  contentUpdate: 'https://devapi.samsungapps.com/seller/contentUpdate',
  contentBinary: 'https://devapi.samsungapps.com/seller/v2/content/binary',
  contentSubmit: 'https://devapi.samsungapps.com/seller/contentSubmit',
})

export function base64url(input) {
  return Buffer.from(input).toString('base64').replace(/=+$/g, '').replace(/\+/g, '-').replace(/\//g, '_')
}

export function signSamsungJwt(serviceAccount, privateKey, { now = Math.round(Date.now() / 1000) } = {}) {
  const header = { alg: 'RS256', typ: 'JWT' }
  const payload = { iss: serviceAccount, scopes: ['publishing'], iat: now, exp: now + 15 * 60 }
  const input = `${base64url(JSON.stringify(header))}.${base64url(JSON.stringify(payload))}`
  const pem = String(privateKey ?? '').replace(/\\n/g, '\n')
  const sig = createSign('RSA-SHA256').update(input).sign(pem)
  return `${input}.${base64url(sig)}`
}

function parseCredential(text, filePath) {
  let j
  try { j = JSON.parse(String(text ?? '')) } catch { return null }
  if (!j || typeof j !== 'object' || Array.isArray(j)) return null
  const serviceAccount = j.serviceAccount ?? j.service_account ?? j.serviceAccountId ?? null
  const contentId = j.contentId ?? j.content_id ?? null
  let privateKey = j.privateKey ?? j.private_key ?? null
  const keyPath = j.privateKeyPath ?? j.private_key_path ?? null
  if (!privateKey && keyPath && filePath) {
    const p = resolve(dirname(filePath), String(keyPath))
    if (existsSync(p)) {
      try { privateKey = readFileSync(p, 'utf8') } catch { privateKey = null }
    }
  }
  return { serviceAccount, contentId, privateKey, fields: Object.keys(j) }
}

export function resolveCredentials({ env = process.env, read = readFileSync, root = resolveSecretsRoot() } = {}) {
  if (env.SAMSUNG_SERVICE_ACCOUNT && env.SAMSUNG_PRIVATE_KEY && env.SAMSUNG_CONTENT_ID) {
    return {
      status: STATUS.FOUND,
      detail: `env 齐备(account=${String(env.SAMSUNG_SERVICE_ACCOUNT).slice(0, 6)}*** key sha8=${fp(env.SAMSUNG_PRIVATE_KEY)} contentId=${env.SAMSUNG_CONTENT_ID})`,
      value: { serviceAccount: String(env.SAMSUNG_SERVICE_ACCOUNT), privateKey: String(env.SAMSUNG_PRIVATE_KEY).replace(/\\n/g, '\n'), contentId: String(env.SAMSUNG_CONTENT_ID) },
    }
  }
  const cred = storeCredential(VENDOR, { root })
  if (cred.status !== STATUS.FOUND) return { status: cred.status, detail: `密钥目录:${cred.detail}`, value: null }
  let p
  try {
    p = parseCredential(read(cred.value[0].path, 'utf8'), cred.value[0].path)
  } catch (e) {
    return { status: STATUS.UNJUDGED, detail: `凭据件读不到(${e?.code ?? e?.name})⇒ 不判"无凭据"`, value: null }
  }
  if (!p) return { status: STATUS.MISSING, detail: '凭据件不是合法 JSON(需 serviceAccount/contentId/privateKey 或 privateKeyPath)', value: null }
  const miss = [['serviceAccount', 'serviceAccount'], ['contentId', 'contentId'], ['privateKey', 'privateKey(或 privateKeyPath 指向存在的 PEM)']].filter(([k]) => !p[k]).map(([, l]) => l)
  if (miss.length) return { status: STATUS.MISSING, detail: `凭据件缺 ${miss.join(' + ')}(字段=${p.fields.join('/')})`, value: null }
  return {
    status: STATUS.FOUND,
    detail: `account=${String(p.serviceAccount).slice(0, 6)}*** key sha8=${fp(p.privateKey)} contentId=${p.contentId}`,
    value: { serviceAccount: String(p.serviceAccount), contentId: String(p.contentId), privateKey: String(p.privateKey).replace(/\\n/g, '\n') },
  }
}

export function classifySamsung(httpStatus, rawBody) {
  let j = null
  try { j = rawBody === '' ? null : JSON.parse(String(rawBody)) } catch {
    return { status: STATUS.UNJUDGED, verdict: 'non-json-response', detail: `http=${httpStatus} 非 JSON ⇒ 不据此下结论`, data: null }
  }
  if (httpStatus >= 500) return { status: STATUS.UNJUDGED, verdict: 'server-error', detail: `http=${httpStatus}`, data: j }
  if (httpStatus === 401 || httpStatus === 403) return { status: STATUS.MISSING, verdict: `auth-rejected-${httpStatus}`, detail: `http=${httpStatus} ${String(j?.message ?? j?.errorCode ?? '').slice(0, 120)}`, data: j }
  if (httpStatus >= 200 && httpStatus < 300) return { status: STATUS.FOUND, verdict: `http-${httpStatus}`, detail: `http=${httpStatus}`, data: j }
  return { status: STATUS.MISSING, verdict: `http-${httpStatus}`, detail: `http=${httpStatus} ${String(j?.message ?? j?.errorCode ?? JSON.stringify(j ?? {})).slice(0, 140)}`, data: j }
}

async function call({ fetchImpl = fetch, url, method = 'GET', headers = {}, body = null, timeoutMs = 30000 } = {}) {
  try {
    const r = await fetchImpl(url, { method, headers, ...(body !== null ? { body } : {}), signal: AbortSignal.timeout(timeoutMs) })
    return classifySamsung(r.status, await r.text())
  } catch (e) {
    return { status: STATUS.UNJUDGED, verdict: 'fetch-error', detail: `三星接口不可达(${e?.cause?.code ?? e?.name})⇒ 未判定`, data: null }
  }
}

export async function fetchAccessToken({ fetchImpl = fetch, creds, timeoutMs = 20000 } = {}) {
  const jwt = signSamsungJwt(creds.serviceAccount, creds.privateKey)
  const c = await call({ fetchImpl, url: ENDPOINTS.token, method: 'POST', headers: { Authorization: `Bearer ${jwt}`, 'Content-Type': 'application/json' }, timeoutMs })
  if (c.status !== STATUS.FOUND) return { ...c, accessToken: null }
  const token = c.data?.createdItem?.accessToken ?? c.data?.accessToken ?? null
  if (!token) return { status: STATUS.UNJUDGED, verdict: 'token-missing', detail: `http=200 但无 createdItem.accessToken(${JSON.stringify(c.data ?? {}).slice(0, 120)})`, accessToken: null }
  return { status: STATUS.FOUND, verdict: 'token-ok', detail: `accessToken len=${String(token).length}`, accessToken: String(token) }
}

const authHeaders = (token, serviceAccount, json = true) => ({
  Authorization: `Bearer ${token}`,
  'service-account-id': serviceAccount,
  ...(json ? { 'content-type': 'application/json' } : {}),
})

export async function fetchContentInfo({ fetchImpl = fetch, token, serviceAccount, contentId, timeoutMs = 20000 } = {}) {
  const c = await call({ fetchImpl, url: `${ENDPOINTS.contentInfo}?contentId=${encodeURIComponent(contentId)}`, method: 'GET', headers: authHeaders(token, serviceAccount, false), timeoutMs })
  if (c.status !== STATUS.FOUND) return { ...c, apps: [] }
  const raw = c.data
  const apps = Array.isArray(raw) ? raw : Array.isArray(raw?.contentList) ? raw.contentList : raw?.contentId ? [raw] : []
  if (!apps.length) return { status: STATUS.MISSING, verdict: 'content-not-found', detail: `contentInfo 返回空(contentId=${contentId})⇒ 该应用未在 Seller Portal 注册或 contentId 不符`, apps: [] }
  return { status: STATUS.FOUND, verdict: 'content-info-ok', detail: `contentStatus=${apps[0]?.contentStatus ?? '?'}`, apps }
}

export async function uploadBytes({ fetchImpl = fetch, token, serviceAccount, bytes, fileName, timeoutMs = 900000 } = {}) {
  const s = await call({ fetchImpl, url: ENDPOINTS.uploadSession, method: 'POST', headers: authHeaders(token, serviceAccount), body: JSON.stringify({}), timeoutMs: 30000 })
  if (s.status !== STATUS.FOUND) return { ...s, fileKey: null }
  const sessionId = s.data?.sessionId ? String(s.data.sessionId) : null
  if (!sessionId) return { status: STATUS.UNJUDGED, verdict: 'no-session-id', detail: 'createUploadSessionId 无 sessionId', fileKey: null }
  const form = new FormData()
  form.append('sessionId', sessionId)
  form.append('file', new Blob([bytes]), fileName)
  try {
    const r = await fetchImpl(ENDPOINTS.fileUpload, { method: 'POST', headers: authHeaders(token, serviceAccount, false), body: form, signal: AbortSignal.timeout(timeoutMs) })
    const c = classifySamsung(r.status, await r.text())
    if (c.status !== STATUS.FOUND) return { ...c, fileKey: null }
    const fileKey = c.data?.fileKey ? String(c.data.fileKey) : null
    if (!fileKey) return { status: STATUS.UNJUDGED, verdict: 'no-file-key', detail: 'fileUpload 无 fileKey', fileKey: null }
    return { status: STATUS.FOUND, verdict: 'file-uploaded', detail: `fileKey=${fileKey} size=${c.data?.fileSize ?? '?'}`, fileKey }
  } catch (e) {
    return { status: STATUS.UNJUDGED, verdict: 'fetch-error', detail: `fileUpload 不可达(${e?.cause?.code ?? e?.name})⇒ 未判定`, fileKey: null }
  }
}

export function buildContentUpdateBody({ app, contentId, updateDesc, privacyPolicyUrl = DEFAULT_PRIVACY_URL, listing = {} } = {}) {
  const body = {
    contentId: String(contentId),
    newFeature: String(updateDesc ?? '').slice(0, 4000),
    ageLimit: String(app?.ageLimit ?? '12'),
    chinaAgeLimit: String(app?.chinaAgeLimit ?? '12'),
    usExportLaws: Boolean(app?.usExportLaws ?? true),
    defaultLanguageCode: String(app?.defaultLanguageCode ?? 'CHS'),
    paid: String(app?.paid ?? 'N'),
    addLanguage: null,
    sellCountryList: null,
    privatePolicyURL: privacyPolicyUrl ?? null,
    screenshots: null,
    publicationType: String(app?.publicationType ?? '01'),
  }
  if (listing.appTitle) body.appTitle = String(listing.appTitle)
  if (listing.shortDescription) body.shortDescription = String(listing.shortDescription)
  if (listing.longDescription) body.longDescription = String(listing.longDescription)
  return body
}

/** 完整提审:token→contentInfo→上传 APK→contentUpdate→v2 挂包→contentSubmit。 */
export async function runPhase({ phase = 'all', fetchImpl = fetch, creds, filePath = null, env = process.env, notes = null, versionName = null } = {}) {
  if (!creds) return { status: STATUS.MISSING, verdict: 'no-credentials', detail: '三星凭据未到位 ⇒ 零调用' }
  const t = await fetchAccessToken({ fetchImpl, creds })
  if (t.status !== STATUS.FOUND) return { phase, status: t.status, verdict: t.verdict, detail: t.detail }
  const info = await fetchContentInfo({ fetchImpl, token: t.accessToken, serviceAccount: creds.serviceAccount, contentId: creds.contentId })
  if (info.status !== STATUS.FOUND) return { phase, status: info.status, verdict: info.verdict, detail: info.detail }
  if (phase === 'status') return { phase, status: STATUS.FOUND, verdict: 'status-ok', detail: `${info.detail};contentId=${creds.contentId}` }
  const art = resolveArtifact({ file: filePath, preferKind: 'apk' })
  if (art.status !== STATUS.FOUND) return { phase, status: art.status, detail: `APK 产物:${art.detail}` }
  const bundle = loadBundle({ vendor: 'samsung' })
  const listing = bundle.status === STATUS.FOUND ? bundle.files.listing ?? {} : {}
  const ver = versionName || env.STORE_VERSION_NAME || readApkVersionName()
  const desc = notes || env.STORE_UPDATE_DESC || (ver ? `AI丨智汇社 ${ver} 更新` : '版本更新')
  const up = await uploadBytes({ fetchImpl, token: t.accessToken, serviceAccount: creds.serviceAccount, bytes: readFileSync(art.value.path), fileName: basename(art.value.path) })
  if (up.status !== STATUS.FOUND) return { phase, status: up.status, verdict: up.verdict, detail: `APK 上传:${up.detail}` }
  const body = buildContentUpdateBody({ app: info.apps[0], contentId: creds.contentId, updateDesc: desc, privacyPolicyUrl: listing.privacyPolicyUrl || env.STORE_PRIVACY_URL || DEFAULT_PRIVACY_URL, listing })
  const upd = await call({ fetchImpl, url: ENDPOINTS.contentUpdate, method: 'POST', headers: authHeaders(t.accessToken, creds.serviceAccount), body: JSON.stringify(body), timeoutMs: 30000 })
  if (upd.status !== STATUS.FOUND) return { phase, status: upd.status, verdict: 'content-update-failed', detail: `contentUpdate:${upd.detail}` }
  const bin = await call({ fetchImpl, url: ENDPOINTS.contentBinary, method: 'POST', headers: authHeaders(t.accessToken, creds.serviceAccount), body: JSON.stringify({ contentId: String(creds.contentId), filekey: up.fileKey, gms: 'N' }), timeoutMs: 30000 })
  if (bin.status !== STATUS.FOUND) return { phase, status: bin.status, verdict: 'binary-attach-failed', detail: `v2/binary:${bin.detail}` }
  const sub = await call({ fetchImpl, url: ENDPOINTS.contentSubmit, method: 'POST', headers: authHeaders(t.accessToken, creds.serviceAccount), body: JSON.stringify({ contentId: String(creds.contentId) }), timeoutMs: 30000 })
  if (sub.status !== STATUS.FOUND) return { phase, status: sub.status, verdict: 'submit-failed', detail: `contentSubmit:${sub.detail}` }
  const after = await fetchContentInfo({ fetchImpl, token: t.accessToken, serviceAccount: creds.serviceAccount, contentId: creds.contentId })
  return {
    phase,
    status: STATUS.FOUND,
    verdict: 'submitted-for-review',
    detail: `APK ${art.value.bytes}B 已上传并提审(contentSubmit http=204 accepted);回读:${after.status === STATUS.FOUND ? after.detail : '未判定(' + after.detail + ')'} ⇒ 审核通过后上架`,
    fileKey: up.fileKey,
  }
}

function readApkVersionName() {
  try {
    const meta = JSON.parse(readFileSync(join(ROOT, 'apps', 'mobile-rn', 'android', 'app', 'build', 'outputs', 'apk', 'release', 'output-metadata.json'), 'utf8'))
    const el = Array.isArray(meta?.elements) ? meta.elements[0] : null
    return el?.versionName ? String(el.versionName) : null
  } catch { return null }
}

function usage() {
  return [
    '用法: node scripts/submit-store-samsung.mjs [--phase all|status] [--file <apk>] [--execute] [--json]',
    '凭据: env SAMSUNG_SERVICE_ACCOUNT/SAMSUNG_PRIVATE_KEY/SAMSUNG_CONTENT_ID 或密钥库 samsung-galaxy-store-credentials.json',
    '退出码:0 达成 / 1 缺件 / 2 未判定',
  ].join('\n')
}

function parseArgs(argv) {
  const o = { phase: 'all', file: null, execute: false, json: false, selfTest: false, help: false, notes: null, versionName: null }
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
    else if (a === '--notes') o.notes = val()
    else if (a === '--version-name') o.versionName = val()
    else throw new Error(`未知开关 ${a}`)
  }
  if (!['all', 'status'].includes(o.phase)) throw new Error('--phase 只接受 all|status')
  return o
}

async function main(argv = process.argv.slice(2), { env = process.env, fetchImpl = fetch } = {}) {
  let o
  try { o = parseArgs(argv) } catch (e) { console.log(`❔ 未判定:${e.message}\n${usage()}`); return 2 }
  if (o.help) { console.log(usage()); return 0 }
  const credsR = resolveCredentials({ env })
  const art = resolveArtifact({ file: o.file, preferKind: 'apk' })
  if (!o.execute) {
    console.log('三星 Galaxy Store 提交器 — 默认 dry-run(零出网)')
    console.log(`  [${credsR.status}] 凭据:${credsR.detail}`)
    console.log(`  [${art.status}] 产物:${art.detail}`)
    console.log(`  [计划] ${ENDPOINTS.token} → ${ENDPOINTS.contentInfo} → ${ENDPOINTS.uploadSession}+${ENDPOINTS.fileUpload} → ${ENDPOINTS.contentUpdate} → ${ENDPOINTS.contentBinary} → ${ENDPOINTS.contentSubmit}`)
    return foldExit([credsR.status, o.phase === 'status' ? STATUS.FOUND : art.status])
  }
  if (credsR.status !== STATUS.FOUND) { console.log(`[${credsR.status}] ${credsR.detail}`); return foldExit([credsR.status]) }
  const r = await runPhase({ phase: o.phase, fetchImpl, creds: credsR.value, filePath: o.file, env, notes: o.notes, versionName: o.versionName })
  if (o.json) console.log(JSON.stringify(r, null, 2))
  console.log(`[${r.status}] ${r.verdict ?? ''} ${r.detail}`)
  return foldExit([r.status])
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

if (isDirectRun) {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) {
    const pair = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } })
    const ok = await runSelfTest([
      { name: 'S1 JWT:RS256 三段结构,claims iss/scopes/iat/exp 可验签', fn: () => { const now = 1700000000; const jwt = signSamsungJwt('svc@example.com', pair.privateKey, { now }); const [h, p, s] = jwt.split('.'); const claims = JSON.parse(Buffer.from(p.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')); const valid = createVerify('RSA-SHA256').update(`${h}.${p}`).verify(pair.publicKey, Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64')); return valid && claims.iss === 'svc@example.com' && claims.scopes[0] === 'publishing' && claims.exp === now + 900 } },
      { name: 'S2 凭据:env 齐备 FOUND;全空 MISSING;输出不回显私钥', fn: () => { const e = resolveCredentials({ env: { SAMSUNG_SERVICE_ACCOUNT: 'svc', SAMSUNG_PRIVATE_KEY: pair.privateKey, SAMSUNG_CONTENT_ID: '123' }, root: '/nope' }); const m = resolveCredentials({ env: {}, root: '/nope-samsung-xyz' }); return e.status === 'found' && m.status === 'missing' && !e.detail.includes('PRIVATE KEY') } },
      { name: 'S3 classifySamsung:2xx FOUND;401/403 MISSING;5xx/非 JSON 未判定', fn: () => classifySamsung(200, '{"ok":true}').status === 'found' && classifySamsung(401, '{"message":"bad"}').status === 'missing' && classifySamsung(503, '{}').status === 'unjudged' && classifySamsung(200, '<html>').status === 'unjudged' },
      { name: 'S4 contentUpdate 体:回填线上年龄分级/发布类型并写入 newFeature/privacy', fn: () => { const b = buildContentUpdateBody({ app: { ageLimit: '18', chinaAgeLimit: '18', publicationType: '02', paid: 'N', defaultLanguageCode: 'ENG', usExportLaws: true }, contentId: '123', updateDesc: '1.2.0 更新' }); return b.contentId === '123' && b.newFeature === '1.2.0 更新' && b.ageLimit === '18' && b.publicationType === '02' && b.privatePolicyURL === DEFAULT_PRIVACY_URL && b.screenshots === null } },
      { name: 'S5 缺凭据 ⇒ MISSING 且零网络调用', fn: async () => { let called = false; const r = await runPhase({ fetchImpl: async () => { called = true }, creds: null }); return r.status === 'missing' && called === false } },
      { name: 'S6 全流程 mock:token→contentInfo→session→upload→update→binary→submit→回读', fn: async () => { const calls = []; let infoCount = 0; const fetchImpl = async (url, init = {}) => { const u = String(url); calls.push(`${init.method ?? 'GET'} ${u.split('?')[0]}`); const j = (o, s = 200) => ({ status: s, text: async () => JSON.stringify(o) }); if (u === ENDPOINTS.token) return j({ ok: true, createdItem: { accessToken: 'AT' } }); if (u.startsWith(ENDPOINTS.contentInfo)) { infoCount++; return j([{ contentId: '123', contentStatus: infoCount === 1 ? 'FOR_SALE' : 'REGISTERING', ageLimit: '18', chinaAgeLimit: '18', publicationType: '01', defaultLanguageCode: 'CHS', paid: 'N', usExportLaws: true }]) } if (u === ENDPOINTS.uploadSession) return j({ sessionId: 'SID' }); if (u === ENDPOINTS.fileUpload) return j({ fileKey: 'FK1', fileName: 'a.apk', fileSize: '3' }); if (u === ENDPOINTS.contentUpdate) return j({ ok: true }); if (u === ENDPOINTS.contentBinary) return j({ binarySeq: '2' }); if (u === ENDPOINTS.contentSubmit) return { status: 204, text: async () => '' }; throw new Error('unexpected ' + u) }; const fs = await import('node:fs'); const os = await import('node:os'); const path = await import('node:path'); const d = fs.mkdtempSync(path.join(os.tmpdir(), 'samsung-')); const apk = path.join(d, 'a.apk'); fs.writeFileSync(apk, 'APK'); try { const r = await runPhase({ phase: 'all', fetchImpl, creds: { serviceAccount: 'svc', privateKey: pair.privateKey, contentId: '123' }, filePath: apk, env: {}, notes: '1.2.0 更新', versionName: '1.2.0' }); return r.status === 'found' && r.verdict === 'submitted-for-review' && calls.includes('POST ' + ENDPOINTS.contentSubmit) && calls.filter((c) => c === 'GET ' + ENDPOINTS.contentInfo).length === 2 } finally { fs.rmSync(d, { recursive: true, force: true }) } } },
    ])
    process.exit(ok)
  }
  main()
    .then((code) => process.exit(code))
    .catch((e) => { console.error(`❌ ${e?.stack ?? e}`); process.exit(2) })
}

export const __test__ = { ENDPOINTS, resolveCredentials, signSamsungJwt, classifySamsung, buildContentUpdateBody, runPhase, parseArgs }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
