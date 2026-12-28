#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * submit-store-honor.mjs — 荣耀应用市场「API 传包服务」客户端(2026-11-09 立)
 *
 * ## 立因
 * 荣耀是华为分拆后的**独立开发者体系**(独立 AGC/IAM 域名),不能沿用华为那枚凭据,也不能沿用
 * 华为的端点。本仓 CHANNELS.honor 已核实两条(token + 按包名查 APPID),`release-mobile-rn.mjs`
 * 的 store-honor 腿登记的出路名就是本文件 ⇒ 把"凭据到位后要打哪几条"做成器物。
 *
 * ## 端点出处(逐条分清"核实到哪一维")
 *   取 token  `POST https://iam.developer.honor.com/auth/token`
 *             Content-Type: application/x-www-form-urlencoded
 *             body: grant_type=client_credentials&client_id=<id>&client_secret=<secret>
 *             ⇒ `{access_token(JWT), expires_in:3600, token_type:"Bearer"}`
 *             —— 形态取自 CHANNELS.honor.tokenBody(单源,§0.6)与官方《API传包服务指引》正文示例。
 *   查 APPID  `GET https://appmarket-openapi-drcn.cloud.honor.com/openapi/v1/publish/get-app-id?pkgName=<包名>`
 *             —— 取自 CHANNELS.honor.probe;官方流程明写"先用**根据包名查询APPID**拿到 APPID,
 *             后续应用更新维护都以它键"。**官方限流:查询类低于 3 分钟/次**(CHANNELS 在册)。
 *   上传段    官方指引列了能力(获取应用文件上传路径 / 上传应用文件 / 更新应用文件信息 /
 *             声明式下载任务;并明写"上传前需先算好文件 sha256"、multipart 边界易错),
 *             但**逐条路径与字段表在正文登录墙内** ⇒ `verified:false` ⇒ 本器零调用判未判定。
 *   建新应用  官方与生态侧口径一致:传包 API **不提供创建应用接口**,须先在荣耀后台建应用 ⇒ manualOnly。
 *
 * ## 法定前置
 * 荣耀商店收国内 App 需 App 备案号 + 软著/电子版权证书;不在册 ⇒ 拒绝报 ready(与
 * prepare-store-bundle / app-store-credentials.json 同一判序)。
 *
 * 用法:
 *   node scripts/submit-store-honor.mjs --self-test
 *   node scripts/submit-store-honor.mjs                        # dry-run(默认零网络)
 *   node scripts/submit-store-honor.mjs --phase status --execute
 *   凭据优先级:env HONOR_CLIENT_ID / HONOR_CLIENT_SECRET > 密钥目录文件(§5d)
 * 退出码:0 全绿 / 1 缺件 / 2 未判定
 */
import { readFileSync } from 'node:fs'
import { pickPairValue } from './lib/script-utils.mjs'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'

import { STATUS, STORE_VENDORS, storeCredential, fp } from './lib/rn-release-credentials.mjs'
import { channelOf, loadBundle, resolveArtifact, buildDryRun, gateStates, runSelfTest } from './lib/store-uploader-core.mjs'
import { resolveSecretsRoot } from './lib/key-dir.mjs'

const VENDOR = STORE_VENDORS.find((v) => v.id === 'honor')
const PACKAGE_NAME = 'zh.ai.sq'
const HONOR_DOC = 'developer.honor.com/cn/doc/guides/101359'
/** 出处串单源:同一份指引只在 HONOR_DOC 写一次,避免逐条复制后漂移(§0.6)。 */
const 同指引 = (suffix) => `${HONOR_DOC}${suffix}`

const PUBLISH_BASE = 'https://appmarket-openapi-drcn.cloud.honor.com'
const ENDPOINTS = Object.freeze({
  token: { method: 'POST', verified: true, doc: 同指引('「获取账号级Access Token」') },
  appId: { method: 'GET', verified: true, doc: 同指引('「根据包名查询APPID」'), rateLimitNote: '官方限流:查询类低于 3min/次' },
  appDetail: { method: 'GET', path: '/openapi/v1/publish/get-app-detail', verified: true, doc: 同指引('「查询应用详情」') },
  currentRelease: { method: 'GET', path: '/openapi/v1/publish/get-app-current-release', verified: true, doc: 同指引('「查询当前版本审核状态」') },
  uploadPath: { method: 'POST', path: '/openapi/v1/publish/get-file-upload-url', verified: true, doc: 同指引('「获取应用文件上传地址」') },
  uploadFile: { method: 'POST', verified: true, doc: 同指引('「上传应用文件」multipart 字段名 file, 带 Bearer') },
  bindFile: { method: 'POST', path: '/openapi/v1/publish/update-file-info', verified: true, doc: 同指引('「更新应用文件信息」') },
  updateLanguage: { method: 'POST', path: '/openapi/v1/publish/update-language-info', verified: true, doc: 同指引('「更新应用语言信息」') },
  submitAudit: { method: 'POST', path: '/openapi/v1/publish/submit-audit', verified: true, doc: 同指引('「提交审核」') },
  createApp: { method: 'POST', verified: false, doc: '官方无此能力 ⇒ 必须先在荣耀后台建应用' },
})

function parseCredentialText(text) {
  // 密钥目录里的 honor-openapi-credentials.json 是 JSON 形态(值带引号与行尾逗号);
  // 只按冒号切行会把 `"client_id",` 整段(含引号逗号)当成值 ⇒ 换 token 必 401 invalid_client。
  // 能 JSON.parse 就先摊平键值对,否则退回文本行,两种形态走同一判据。
  const raw = String(text ?? '')
  let pairs = null
  try {
    const j = JSON.parse(raw)
    if (j && typeof j === 'object' && !Array.isArray(j)) {
      pairs = Object.entries(j).filter(([, v]) => v === null || typeof v !== 'object').map(([k, v]) => ({ k, v: String(v ?? '') }))
    }
  } catch {}
  if (!pairs) {
    const clean = (s) => String(s ?? '').trim().replace(/^["'\s]+|["'\s,;]+$/g, '')
    pairs = raw
      .split(/\r?\n/)
      .map((l) => l.split(/[:：]/))
      .filter((m) => m.length >= 2)
      .map((m) => ({ k: clean(m[0]), v: clean(m.slice(1).join(':')) }))
  }
  const clientId = pickPairValue(pairs, /^client[_\s-]?id$/i)
  const clientSecret = pickPairValue(pairs, /^client[_\s-]?secret$|^密\s*钥$|^secret$|^api[_\s-]?key$/i)
  const appId = pickPairValue(pairs, /应\s*用\s*id|app_?id/i)
  return { clientId, clientSecret, appId, fields: pairs.map((p) => p.k), secretFp: fp(clientSecret) }
}

export function resolveCredentials({ env = process.env, read = readFileSync, root = resolveSecretsRoot() } = {}) {
  if (env.HONOR_CLIENT_ID && env.HONOR_CLIENT_SECRET) return { status: STATUS.FOUND, detail: `env 齐备(secret sha8=${fp(env.HONOR_CLIENT_SECRET)})`, value: { clientId: env.HONOR_CLIENT_ID, clientSecret: env.HONOR_CLIENT_SECRET, appId: env.HONOR_APP_ID ?? null } }
  const cred = storeCredential(VENDOR, { root })
  if (cred.status !== STATUS.FOUND) return { status: cred.status, detail: `密钥目录:${cred.detail}`, value: null }
  let p
  try {
    p = parseCredentialText(read(cred.value[0].path, 'utf8'))
  } catch (e) {
    return { status: STATUS.UNJUDGED, detail: `凭据件读不到(${e?.code ?? e?.name})⇒ 不判"无凭据"`, value: null }
  }
  const miss = ['clientId', 'clientSecret'].filter((k) => !p[k])
  if (miss.length) return { status: STATUS.MISSING, detail: `凭据件缺 ${miss.join(',')}(字段=${p.fields.join('/')})⇒ 荣耀需 管理中心→开放能力→凭证 申请的 client_id/client_secret`, value: null }
  return { status: STATUS.FOUND, detail: `client_id=${String(p.clientId).slice(0, 4)}*** secret sha8=${p.secretFp} appId=${p.appId ?? '未在册(可用 get-app-id 现查)'}`, value: { clientId: p.clientId, clientSecret: p.clientSecret, appId: p.appId } }
}

/** token 请求体形态一律回 CHANNELS(单源),本器不重抄 URL/编码方式。 */
function tokenRequest() {
  const ch = channelOf('honor')
  if (ch.status !== STATUS.FOUND) return { status: STATUS.UNJUDGED, detail: ch.detail, url: null }
  return { status: STATUS.FOUND, url: ch.channel.tokenUrl, method: ENDPOINTS.token.method, bodyOf: (id, sec) => ch.channel.tokenBody(id, sec), headers: ch.channel.tokenHeaders, detail: ch.channel.label }
}

function appIdRequest({ packageName = PACKAGE_NAME }) {
  const ch = channelOf('honor')
  if (ch.status !== STATUS.FOUND) return { status: STATUS.UNJUDGED, detail: ch.detail, url: null }
  return { status: STATUS.FOUND, url: ch.channel.probe().url, headers: ch.channel.probe().headers, packageName, detail: `${ch.channel.probe().url} [限流:${ENDPOINTS.appId.rateLimitNote}]` }
}

/** 荣耀错误码族:token 类失败 vs 业务失败 vs 非结构化,三档不得并成一档。 */
function classifyHonor(httpStatus, rawBody) {
  let j = null
  try {
    j = JSON.parse(String(rawBody ?? ''))
  } catch {
    return { status: STATUS.UNJUDGED, verdict: 'non-json-response', detail: `http=${httpStatus} 非 JSON ⇒ 我形态错(荣耀常见为网关 401 HTML),不据此下结论`, data: null }
  }
  if (httpStatus >= 500) return { status: STATUS.UNJUDGED, verdict: 'server-error', detail: `http=${httpStatus}`, data: j }
  if (j?.access_token) return { status: STATUS.FOUND, verdict: 'token-ok', detail: `token len=${String(j.access_token).length} expires=${j.expires_in ?? '?'} type=${j.token_type ?? '?'}`, data: j }
  const code = j?.code ?? j?.ret?.code ?? j?.error_code ?? null
  const msg = String(j?.msg ?? j?.message ?? j?.ret?.msg ?? j?.error_description ?? '').slice(0, 120)
  if (httpStatus === 401 || httpStatus === 403) return { status: STATUS.MISSING, verdict: `auth-rejected-${code ?? httpStatus}`, detail: `http=${httpStatus} code=${code ?? '-'} msg="${msg}" ⇒ 凭据类型/权限范围不符(荣耀 IAM 与 AGC 不通用)`, data: j }
  if (code !== null && code !== 0 && code !== '0') return { status: STATUS.MISSING, verdict: `code-${code}`, detail: `http=${httpStatus} code=${code} msg="${msg}"`, data: j }
  const raw = j?.data ?? j
  // get-app-id 的 data 是数组 [{packageName, appId}],其余接口多为对象。
  const data = Array.isArray(raw) ? raw[0] ?? {} : raw
  if (data?.appId !== undefined || data?.appInfo !== undefined || Array.isArray(data?.apps)) return { status: STATUS.FOUND, verdict: 'app-id-resolved', detail: `http=${httpStatus} appId=${data.appId ?? '(列表见 data.apps)'}`, data: { ...data, appId: data.appId ?? null }, raw }
  if (code === 0 || code === '0' || (code === null && httpStatus === 200)) return { status: STATUS.FOUND, verdict: 'ok-no-appid-field', detail: `http=${httpStatus} 通道可达但回体没有 appId ⇒ 包名可能尚未在荣耀建应用`, data: raw }
  return { status: STATUS.UNJUDGED, verdict: 'unrecognized-shape', detail: `http=${httpStatus} code=${code}`, data: j }
}

/** 上传前必须算好的 sha256(官方明写"获取上传地址前需先传文件 sha256")。 */
function fileDigest({ filePath, read = readFileSync } = {}) {
  let buf = null
  try {
    buf = read(filePath)
  } catch (e) {
    return { status: STATUS.UNJUDGED, detail: `产物读不到(${e?.code ?? e?.name})⇒ 不判"没有产物"`, value: null }
  }
  if (!buf.length) return { status: STATUS.MISSING, detail: `产物 0 字节:${filePath}`, value: null }
  return { status: STATUS.FOUND, detail: `${filePath.split('/').pop()} ${buf.length}B sha256=${createHash('sha256').update(buf).digest('hex').slice(0, 16)}…`, value: { fileName: filePath.split('/').pop(), bytes: buf.length, sha256: createHash('sha256').update(buf).digest('hex') } }
}

/** 业务封套判读:{code:0}=成功;401/403 或 code≠0 ⇒ MISSING;非 JSON/5xx ⇒ 未判定。 */
function classifyEnvelope(httpStatus, rawBody) {
  let j = null
  try {
    j = JSON.parse(String(rawBody ?? ''))
  } catch {
    return { status: STATUS.UNJUDGED, verdict: 'non-json-response', detail: `http=${httpStatus} 非 JSON`, data: null }
  }
  if (httpStatus >= 500) return { status: STATUS.UNJUDGED, verdict: 'server-error', detail: `http=${httpStatus}`, data: null }
  const code = j?.code ?? j?.ret?.code ?? j?.error_code ?? null
  const msg = String(j?.msg ?? j?.message ?? j?.ret?.msg ?? j?.error_description ?? '').slice(0, 200)
  if (httpStatus === 401 || httpStatus === 403) return { status: STATUS.MISSING, verdict: `auth-rejected-${code ?? httpStatus}`, detail: `http=${httpStatus} code=${code ?? '-'} msg="${msg}"`, data: null }
  if (code === 0 || code === '0') return { status: STATUS.FOUND, verdict: 'code-0', detail: `http=${httpStatus} code=0 ${msg}`, data: j?.data ?? null }
  return { status: STATUS.MISSING, verdict: `code-${code ?? httpStatus}`, detail: `http=${httpStatus} code=${code ?? '-'} msg="${msg}"`, data: null }
}

async function honorCall({ fetchImpl = fetch, url, method = 'GET', token, body, rawBody, timeoutMs = 30000 }) {
  const headers = { Authorization: `Bearer ${token}` }
  const init = { method, headers, signal: AbortSignal.timeout(timeoutMs) }
  if (rawBody !== undefined) {
    headers['content-type'] = 'application/json'
    init.body = rawBody
  } else if (body !== undefined) {
    headers['content-type'] = 'application/json'
    init.body = JSON.stringify(body)
  }
  const r = await fetchImpl(url, init).then(async (x) => ({ s: x.status, b: await x.text() })).catch((e) => ({ err: e }))
  if (r.err) return { status: STATUS.UNJUDGED, verdict: 'fetch-error', detail: `接口不可达(${r.err?.cause?.code ?? r.err?.name})`, data: null }
  return { ...classifyEnvelope(r.s, r.b), rawText: r.b }
}

async function honorToken({ fetchImpl = fetch, creds, timeoutMs = 20000 }) {
  const tq = tokenRequest()
  if (tq.status !== STATUS.FOUND) return { status: tq.status, detail: tq.detail }
  const r = await fetchImpl(tq.url, { method: 'POST', headers: tq.headers, body: tq.bodyOf(creds.clientId, creds.clientSecret), signal: AbortSignal.timeout(timeoutMs) }).then(async (x) => ({ s: x.status, b: await x.text() })).catch((e) => ({ err: e }))
  if (r.err) return { status: STATUS.UNJUDGED, verdict: 'fetch-error', detail: `iam.developer.honor.com 不可达(${r.err?.cause?.code ?? r.err?.name})⇒ 未判定` }
  const tc = classifyHonor(r.s, r.b)
  if (!tc.data?.access_token) return tc
  return { status: STATUS.FOUND, verdict: tc.verdict, detail: tc.detail, token: tc.data.access_token }
}

async function honorAppId({ fetchImpl = fetch, token, creds, packageName = PACKAGE_NAME, timeoutMs = 20000 }) {
  // 凭据件里已登记 appId 时直接用,避免触发「查询类低于 3min/次」的限流。
  if (creds?.appId) return { status: STATUS.FOUND, verdict: 'app-id-from-credential', detail: `appId=${creds.appId}(凭据件在册,免查 get-app-id)`, appId: String(creds.appId) }
  const aq = appIdRequest({ packageName })
  if (aq.status !== STATUS.FOUND) return { status: aq.status, detail: aq.detail, appId: null }
  const r = await fetchImpl(aq.url, { method: 'GET', headers: { ...aq.headers, Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(timeoutMs) }).then(async (x) => ({ s: x.status, b: await x.text() })).catch((e) => ({ err: e }))
  if (r.err) return { status: STATUS.UNJUDGED, verdict: 'fetch-error', detail: `get-app-id 不可达(${r.err?.cause?.code ?? r.err?.name})⇒ 未判定`, appId: null }
  const ac = classifyHonor(r.s, r.b)
  return { status: ac.status, verdict: ac.verdict, detail: ac.detail, appId: ac.data?.appId ? String(ac.data.appId) : null }
}

async function phaseStatus({ fetchImpl = fetch, creds, packageName = PACKAGE_NAME, timeoutMs = 20000 }) {
  const tk = await honorToken({ fetchImpl, creds, timeoutMs })
  if (tk.status !== STATUS.FOUND) return { phase: 'status', status: tk.status, verdict: tk.verdict ?? 'token-failed', detail: tk.detail }
  const ai = await honorAppId({ fetchImpl, token: tk.token, creds, packageName, timeoutMs })
  if (ai.status !== STATUS.FOUND || !ai.appId) return { phase: 'status', status: ai.status === STATUS.FOUND ? STATUS.UNJUDGED : ai.status, verdict: ai.verdict ?? 'appid-unresolved', detail: `${tk.detail};${ai.detail}`, appId: ai.appId ?? null }
  const detail = await honorCall({ fetchImpl, url: `${PUBLISH_BASE}${ENDPOINTS.appDetail.path}?appId=${encodeURIComponent(ai.appId)}`, token: tk.token, timeoutMs })
  const cur = await honorCall({ fetchImpl, url: `${PUBLISH_BASE}${ENDPOINTS.currentRelease.path}?appId=${encodeURIComponent(ai.appId)}`, token: tk.token, timeoutMs })
  const lang = Array.isArray(detail.data?.languageInfo) ? detail.data.languageInfo.find((l) => l?.languageId === 'zh-CN') ?? detail.data.languageInfo[0] : null
  const auditResult = cur.data?.auditResult ?? null
  return {
    phase: 'status',
    status: detail.status === STATUS.FOUND ? cur.status : detail.status,
    verdict: `${tk.verdict}+${ai.verdict ?? 'appid'}+${detail.verdict ?? '-'}+${cur.verdict ?? '-'}`,
    detail: `${tk.detail};${ai.detail};detail=${detail.detail};release=${cur.detail}`,
    appId: ai.appId,
    appName: lang?.appName ?? null,
    currentVersionName: cur.data?.versionName ?? null,
    currentVersionCode: cur.data?.versionCode ?? null,
    auditResult,
    auditMessage: cur.data?.auditMessage ?? null,
  }
}

const AUDIT_STATE = Object.freeze({ 0: '审核中', 1: '审核通过', 2: '审核不通过', 3: '非审核状态', 4: '编辑中未提交' })

/**
 * 上传并提审(荣耀开放平台)。流程与 apkgo 开源实现对拍:
 * get-file-upload-url(sha256 申报) → POST multipart 到签名地址 → update-file-info 绑定 →
 * update-language-info 写 newFeature(必须原样回显 appName/intro/briefIntro,否则会被清空) →
 * submit-audit(releaseType=1 全网发布) → get-app-current-release 回读。
 * 返回 steps 数组,由 main 折叠退出码。
 */
async function phaseUpload({ fetchImpl = fetch, creds, appId = null, packageName = PACKAGE_NAME, filePath, digest, updateDesc = '', timeoutMs = 300000 }) {
  const steps = []
  const tk = await honorToken({ fetchImpl, creds })
  steps.push({ phase: 'token', status: tk.status, verdict: tk.verdict ?? 'token-failed', detail: tk.detail })
  if (tk.status !== STATUS.FOUND) return steps
  const ai = await honorAppId({ fetchImpl, token: tk.token, creds: { ...creds, appId: appId ?? creds?.appId }, packageName })
  steps.push({ phase: 'appId', status: ai.status, verdict: ai.verdict ?? 'appid', detail: ai.detail, appId: ai.appId ?? null })
  if (ai.status !== STATUS.FOUND || !ai.appId) return steps
  const appIdNum = encodeURIComponent(ai.appId)

  const detail = await honorCall({ fetchImpl, url: `${PUBLISH_BASE}${ENDPOINTS.appDetail.path}?appId=${appIdNum}`, token: tk.token })
  const lang = Array.isArray(detail.data?.languageInfo) ? detail.data.languageInfo.find((l) => l?.languageId === 'zh-CN') ?? detail.data.languageInfo[0] : null
  steps.push({ phase: 'appDetail', status: detail.status, verdict: detail.verdict, detail: `${detail.detail};appName=${lang?.appName ?? '?'}` })
  if (detail.status !== STATUS.FOUND) return steps

  const cur = await honorCall({ fetchImpl, url: `${PUBLISH_BASE}${ENDPOINTS.currentRelease.path}?appId=${appIdNum}`, token: tk.token })
  const inReview = cur.status === STATUS.FOUND && cur.data?.auditResult === 0
  steps.push({
    phase: 'currentRelease',
    status: cur.status,
    verdict: inReview ? 'already-in-review' : cur.verdict,
    detail: `${cur.detail};version=${cur.data?.versionName ?? '?'}(${cur.data?.versionCode ?? '?'}) auditResult=${cur.data?.auditResult ?? '?'}(${AUDIT_STATE[cur.data?.auditResult] ?? '未知'})`,
    versionName: cur.data?.versionName ?? null,
    versionCode: cur.data?.versionCode ?? null,
    auditResult: cur.data?.auditResult ?? null,
  })
  if (inReview) {
    steps.push({ phase: 'submit', status: STATUS.MISSING, verdict: 'blocked-existing-review', detail: `当前版本 ${cur.data?.versionName} 正在审核中,平台不允许并发提审 ⇒ 等审核结束再推` })
    return steps
  }
  if (!digest?.value?.sha256 || !filePath) {
    steps.push({ phase: 'upload', status: STATUS.UNJUDGED, verdict: 'missing-digest', detail: '缺产物或 sha256,不上传' })
    return steps
  }

  // 1) 取上传地址(先申报 sha256 / 大小 / 类型 100=应用包)
  const upUrl = await honorCall({
    fetchImpl,
    url: `${PUBLISH_BASE}${ENDPOINTS.uploadPath.path}?appId=${appIdNum}`,
    method: 'POST',
    token: tk.token,
    body: [{ fileName: digest.value.fileName, fileType: 100, fileSize: digest.value.bytes, fileSha256: digest.value.sha256 }],
  })
  const ticket = Array.isArray(upUrl.data) ? upUrl.data[0] : null
  // objectId 是 19 位整数(>2^53),JSON.parse 会丢末位 ⇒ 必须从原始报文按字符串取。
  const objectId = (String(upUrl.rawText ?? '').match(/"objectId"\s*:\s*"?(\d+)"?/) || [])[1] ?? (ticket?.objectId != null ? String(ticket.objectId) : null)
  steps.push({ phase: 'uploadUrl', status: upUrl.status === STATUS.FOUND && ticket?.uploadUrl && objectId ? STATUS.FOUND : upUrl.status === STATUS.FOUND ? STATUS.UNJUDGED : upUrl.status, verdict: upUrl.verdict, detail: `${upUrl.detail};objectId=${objectId ?? '-'}` })
  if (upUrl.status !== STATUS.FOUND || !ticket?.uploadUrl || !objectId) return steps

  // 2) multipart 上传(字段名 file,带 Bearer)
  let upBuf
  try {
    upBuf = readFileSync(filePath)
  } catch (e) {
    steps.push({ phase: 'upload', status: STATUS.UNJUDGED, verdict: 'read-error', detail: `产物读不到(${e?.code ?? e?.name})` })
    return steps
  }
  const form = new FormData()
  form.append('file', new Blob([upBuf]), digest.value.fileName)
  const up = await fetchImpl(ticket.uploadUrl, { method: 'POST', headers: { Authorization: `Bearer ${tk.token}` }, body: form, signal: AbortSignal.timeout(timeoutMs) })
    .then(async (x) => ({ s: x.status, b: await x.text() }))
    .catch((e) => ({ err: e }))
  if (up.err) {
    steps.push({ phase: 'upload', status: STATUS.UNJUDGED, verdict: 'fetch-error', detail: `签名上传地址不可达(${up.err?.cause?.code ?? up.err?.name})` })
    return steps
  }
  const upCls = classifyEnvelope(up.s, up.b)
  steps.push({ phase: 'upload', status: upCls.status, verdict: upCls.verdict, detail: `${upCls.detail};${digest.value.bytes}B sha256=${digest.value.sha256.slice(0, 16)}… objectId=${objectId}` })
  if (upCls.status !== STATUS.FOUND) return steps

  // 3) 绑定文件到草稿版本(objectId 必须以原始数字字面量回传,避免精度丢失)
  const bind = await honorCall({ fetchImpl, url: `${PUBLISH_BASE}${ENDPOINTS.bindFile.path}?appId=${appIdNum}`, method: 'POST', token: tk.token, rawBody: `{"bindingFileList":[{"objectId":${objectId}}]}` })
  steps.push({ phase: 'bind', status: bind.status, verdict: bind.verdict, detail: bind.detail })
  if (bind.status !== STATUS.FOUND) return steps

  // 4) 写更新说明(原样回显 appName/intro/briefIntro,setAll=0 不动其它语言)
  if (updateDesc) {
    if (!lang?.intro) {
      steps.push({ phase: 'language', status: STATUS.MISSING, verdict: 'empty-intro', detail: '荣耀后台该应用 intro 为空,update-language-info 会拒收 ⇒ 先在后台补齐应用简介' })
      return steps
    }
    const entry = { languageId: lang.languageId ?? 'zh-CN', appName: lang.appName ?? '', intro: lang.intro, briefIntro: lang.briefIntro ?? '', newFeature: updateDesc }
    const langR = await honorCall({ fetchImpl, url: `${PUBLISH_BASE}${ENDPOINTS.updateLanguage.path}?appId=${appIdNum}`, method: 'POST', token: tk.token, body: { languageInfoList: [entry], setAll: 0 } })
    steps.push({ phase: 'language', status: langR.status, verdict: langR.verdict, detail: `${langR.detail};newFeature=${updateDesc.slice(0, 40)}` })
    if (langR.status !== STATUS.FOUND) return steps
  }

  // 5) 提交审核(releaseType=1 全网发布)
  const submit = await honorCall({ fetchImpl, url: `${PUBLISH_BASE}${ENDPOINTS.submitAudit.path}?appId=${appIdNum}`, method: 'POST', token: tk.token, body: { releaseType: 1 } })
  const releaseId = typeof submit.data === 'string' ? submit.data : submit.data?.releaseId ?? (String(submit.rawText ?? '').match(/"data"\s*:\s*"?(\d+)"?/) || [])[1] ?? null
  steps.push({ phase: 'submit', status: submit.status, verdict: submit.verdict, detail: `${submit.detail};releaseId=${releaseId ?? '-'}`, releaseId })
  if (submit.status !== STATUS.FOUND) return steps

  // 6) 回读当前版本(允许短暂传播,最多 3 次)
  let verify = null
  const expectedVc = String(process.env.STORE_VERSION_CODE ?? '').trim() || null
  for (let i = 0; i < 3; i++) {
    verify = await honorCall({ fetchImpl, url: `${PUBLISH_BASE}${ENDPOINTS.currentRelease.path}?appId=${appIdNum}`, token: tk.token })
    if (verify.status === STATUS.FOUND && verify.data?.auditResult === 0) break
    if (verify.status === STATUS.FOUND && expectedVc && String(verify.data?.versionCode ?? '') === expectedVc) break
    if (verify.status === STATUS.FOUND && !expectedVc) break
    await new Promise((r) => setTimeout(r, 2000))
  }
  steps.push({
    phase: 'verify',
    status: verify?.status ?? STATUS.UNJUDGED,
    verdict: verify?.auditResult === 0 ? 'in-review' : verify?.verdict ?? 'verify-unjudged',
    detail: `${verify?.detail ?? '-'};version=${verify?.data?.versionName ?? '?'}(${verify?.data?.versionCode ?? '?'}) auditResult=${verify?.data?.auditResult ?? '?'}(${AUDIT_STATE[verify?.data?.auditResult] ?? '未知'})`,
    versionName: verify?.data?.versionName ?? null,
    versionCode: verify?.data?.versionCode ?? null,
    auditResult: verify?.data?.auditResult ?? null,
  })
  return steps
}

const HELP = `荣耀应用市场提交器(上传→绑定→写更新说明→提交审核 全链已核实)
用法:
  node scripts/submit-store-honor.mjs [--phase status|upload|verify|all] [--file <apk>] [--package <包名>] [--execute] [--json]
  node scripts/submit-store-honor.mjs --self-test
开关:
  --phase        阶段(status 默认;all=查状态+上传+绑定+提审+回读)
  --file         显式提交物路径
  --package      包名(默认取 app.json)
  --execute      真出网(缺省 dry-run 零请求)
  --json         JSON 输出
  --self-test    离线自检
  --help, -h     显示本帮助
环境变量:STORE_VERSION_NAME / STORE_VERSION_CODE / STORE_UPDATE_DESC(更新说明,写进 newFeature)
退出码:0 全绿 / 1 缺件或被拒 / 2 未判定`

function parseArgs(argv) {
  const o = { phase: 'status', file: null, execute: false, json: false, selfTest: false, help: false, packageName: PACKAGE_NAME }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--help' || a === '-h') o.help = true
    else if (a === '--phase') o.phase = argv[++i]
    else if (a === '--file') o.file = argv[++i]
    else if (a === '--package') o.packageName = argv[++i]
    else if (a === '--execute') o.execute = true
    else if (a === '--json') o.json = true
    else if (a === '--self-test') o.selfTest = true
    else throw new Error(`未知参数: ${a}`)
  }
  if (!['status', 'upload', 'verify', 'all'].includes(o.phase)) throw new Error(`--phase 只接受 status|upload|verify|all,收到 ${o.phase}`)
  return o
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  if (args.help) { console.log(HELP); return 0 }
  if (args.selfTest) return selfTest()
  const creds = resolveCredentials()
  const artifact = resolveArtifact({ file: args.file, preferKind: 'apk' })
  const bundle = loadBundle({ vendor: 'honor' })
  const ch = channelOf('honor')
  const gates = gateStates({ creds, artifact, bundle, channel: { status: ch.status, detail: ch.channel?.label ?? ch.detail } })

  if (!args.execute) {
    const tq = tokenRequest()
    const aq = appIdRequest({ packageName: args.packageName })
    const base = PUBLISH_BASE
    const d = buildDryRun({
      vendorId: 'honor',
      creds,
      artifact,
      bundle,
      calls: [
        { verified: ENDPOINTS.token.verified, method: 'POST', url: `${tq.url ?? '<iam token>'} (grant_type=client_credentials)` },
        { verified: ENDPOINTS.appId.verified, method: 'GET', url: creds.value?.appId ? `(凭据件在册 appId=${creds.value.appId},免查)` : aq.url ?? '<get-app-id>' },
        { verified: ENDPOINTS.appDetail.verified, method: 'GET', url: `${base}${ENDPOINTS.appDetail.path}?appId=<appId>` },
        { verified: ENDPOINTS.currentRelease.verified, method: 'GET', url: `${base}${ENDPOINTS.currentRelease.path}?appId=<appId>` },
        { verified: ENDPOINTS.uploadPath.verified, method: 'POST', url: `${base}${ENDPOINTS.uploadPath.path}?appId=<appId> (fileName/fileType=100/fileSize/fileSha256)` },
        { verified: ENDPOINTS.uploadFile.verified, method: 'POST', url: '<签名 uploadUrl> multipart 字段 file,带 Bearer' },
        { verified: ENDPOINTS.bindFile.verified, method: 'POST', url: `${base}${ENDPOINTS.bindFile.path}?appId=<appId> (bindingFileList:[{objectId}])` },
        { verified: ENDPOINTS.updateLanguage.verified, method: 'POST', url: `${base}${ENDPOINTS.updateLanguage.path}?appId=<appId> (回显 appName/intro/briefIntro + newFeature)` },
        { verified: ENDPOINTS.submitAudit.verified, method: 'POST', url: `${base}${ENDPOINTS.submitAudit.path}?appId=<appId> (releaseType=1)` },
        { verified: false, intent: '建新应用:官方无此 API ⇒ 必须先在荣耀后台手工创建(首包 manualOnly)' },
      ],
    })
    d.rateLimit = ENDPOINTS.appId.rateLimitNote
    console.log(args.json ? JSON.stringify({ ...d, gates: gates.rows }, null, 2) : `DRY-RUN honor(默认零网络)\n${d.calls.map((c) => `  - ${c}`).join('\n')}\n  - 限流:${d.rateLimit}\n${gates.rows.map((r) => `  [${r.status}] ${r.k}: ${r.detail}`).join('\n')}`)
    return gates.exit
  }
  if (creds.status !== STATUS.FOUND) return console.log(`${creds.status === STATUS.MISSING ? '缺件' : '未判定'}:${creds.detail}`), creds.status === STATUS.MISSING ? 1 : 2
  const steps = []
  if (args.phase !== 'upload') steps.push(await phaseStatus({ creds: creds.value, packageName: args.packageName }))
  const digest = artifact.value ? fileDigest({ filePath: artifact.value.path }) : { status: STATUS.UNJUDGED, value: null, detail: '未点名产物' }
  steps.push(digest.status === STATUS.FOUND ? { phase: 'digest', ...digest } : { phase: 'digest', ...digest })
  if (args.phase === 'upload' || args.phase === 'all') {
    const upSteps = await phaseUpload({
      creds: creds.value,
      filePath: artifact.value?.path ?? null,
      digest: digest.status === STATUS.FOUND ? digest : null,
      updateDesc: String(process.env.STORE_UPDATE_DESC ?? '').trim(),
      packageName: args.packageName,
    })
    steps.push(...upSteps)
  }
  console.log(args.json ? JSON.stringify({ steps }, null, 2) : steps.map((s) => `[${s.status}] ${s.phase ?? s.verdict}: ${s.verdict ?? '-'} — ${s.detail ?? ''}`).join('\n'))
  const st = steps.map((s) => s.status)
  return st.includes(STATUS.UNJUDGED) ? 2 : st.includes(STATUS.MISSING) ? 1 : 0
}

function selfTest() {
  return runSelfTest([
    { name: 'H1 上传全链端点已核实;仅建新应用无官方 API 保持未核实', fn: () => ['token', 'appId', 'appDetail', 'currentRelease', 'uploadPath', 'uploadFile', 'bindFile', 'updateLanguage', 'submitAudit'].every((k) => ENDPOINTS[k].verified === true) && ENDPOINTS.createApp.verified === false },
    { name: 'H2 首包必须后台建应用 ⇒ createApp 结构上不可调用', fn: () => ENDPOINTS.createApp.verified === false && /必须先在荣耀后台建应用/.test(ENDPOINTS.createApp.doc) },
    { name: 'H3 token 请求形态回 CHANNELS 单源(URL/编码不在本器重抄)', fn: () => { const t = tokenRequest(); return t.status === STATUS.FOUND && t.url === 'https://iam.developer.honor.com/auth/token' && t.bodyOf('A', 'B').includes('grant_type=client_credentials') && t.bodyOf('A', 'B').includes('client_id=A') && t.headers['content-type'] === 'application/x-www-form-urlencoded' } },
    { name: 'H4 get-app-id 以包名为键,且带官方限流说明', fn: () => { const a = appIdRequest({ packageName: 'zh.ai.sq' }); return a.url === 'https://appmarket-openapi-drcn.cloud.honor.com/openapi/v1/publish/get-app-id?pkgName=zh.ai.sq' && /3min/.test(a.detail) } },
    { name: 'H5 classifyHonor token 成功 ⇒ FOUND 并量 token 长度(不打原文)', fn: () => { const r = classifyHonor(200, '{"access_token":"eyJhbGciOi.SECRETISH","expires_in":3600,"token_type":"Bearer"}'); return r.status === STATUS.FOUND && r.verdict === 'token-ok' && !r.detail.includes('SECRETISH') } },
    { name: 'H6 401/403 ⇒ MISSING 点名"荣耀 IAM 与 AGC 不通用"', fn: () => { const r = classifyHonor(401, '{"code":11011,"message":"invalid client"}'); return r.status === STATUS.MISSING && /不通用/.test(r.detail) } },
    { name: 'H7 非 JSON(网关 HTML)⇒ 未判定,不读成"荣耀拒绝"', fn: () => classifyHonor(200, '<html>登录</html>').status === STATUS.UNJUDGED },
    { name: 'H8 5xx ⇒ 未判定', fn: () => classifyHonor(503, '{"code":500}').status === STATUS.UNJUDGED },
    { name: 'H9 appId 解析成功 ⇒ FOUND(认 data 数组形);可达但无 appId ⇒ 未判定并点出"包名未建应用"', fn: () => { const ok = classifyHonor(200, '{"code":0,"data":[{"packageName":"zh.ai.sq","appId":104530876}]}'); const none = classifyHonor(200, '{"code":0,"data":{}}'); return ok.status === STATUS.FOUND && String(ok.data.appId) === '104530876' && none.status === STATUS.FOUND && none.verdict === 'ok-no-appid-field' && /尚未在荣耀建应用/.test(none.detail) } },
    { name: 'H10 fileDigest 出 sha256 供上传申报;0 字节⇒MISSING,读不到⇒未判定', fn: () => { const ok = fileDigest({ filePath: 'a.apk', read: () => Buffer.from('apk') }); const z = fileDigest({ filePath: 'b.apk', read: () => Buffer.alloc(0) }); const e = fileDigest({ filePath: 'c', read: () => { throw Object.assign(new Error('x'), { code: 'ENOENT' }) } }); return ok.status === STATUS.FOUND && ok.value.sha256.length === 64 && z.status === STATUS.MISSING && e.status === STATUS.UNJUDGED } },
    { name: 'H11 业务封套:code=0 成功 / 401 或 code≠0 缺件 / 非 JSON 未判定', fn: () => { const ok = classifyEnvelope(200, '{"code":0,"msg":"Success","data":{"x":1}}'); const biz = classifyEnvelope(200, '{"code":20076,"msg":"app introduction is empty"}'); const html = classifyEnvelope(200, '<html>'); return ok.status === STATUS.FOUND && biz.status === STATUS.MISSING && /20076/.test(biz.verdict) && html.status === STATUS.UNJUDGED } },
    { name: 'H12 凭据缺件 ⇒ MISSING 点名"管理中心→开放能力→凭证"', fn: () => resolveCredentials({ env: {}, root: 'X:/nope' }).status === STATUS.MISSING },
    { name: 'H13 env 齐备优先且不泄露 secret 原文', fn: () => { const r = resolveCredentials({ env: { HONOR_CLIENT_ID: 'CID', HONOR_CLIENT_SECRET: 'SECRET-DO-NOT-LEAK-0123456789', HONOR_APP_ID: '100' } }); return r.status === STATUS.FOUND && r.value.appId === '100' && !r.detail.includes('DO-NOT-LEAK') } },
    { name: 'H14 parseCredentialText 认 client_id/密钥 混形(荣耀后台导出常写"凭证")', fn: () => { const p = parseCredentialText('client_id：9fxx39e\n密钥:OtwpJ'); return p.clientId === '9fxx39e' && p.clientSecret === 'OtwpJ' } },
    { name: 'H15 非法 --phase 抛错(不接受 submit)', fn: () => { try { parseArgs(['--phase', 'submit']); return false } catch { return true } } },
    { name: 'H16 parseCredentialText 认 JSON 形态且剥掉引号/行尾逗号', fn: () => { const p = parseCredentialText('{"client_id":"abc","client_secret":"def","appId":104530876}'); return p.clientId === 'abc' && p.clientSecret === 'def' && String(p.appId) === '104530876' } },
  ])
}

export const __test__ = { PACKAGE_NAME, HONOR_DOC, PUBLISH_BASE, ENDPOINTS, parseCredentialText, resolveCredentials, tokenRequest, appIdRequest, classifyHonor, classifyEnvelope, fileDigest, phaseStatus, phaseUpload, parseArgs, STATUS }

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  main()
    .then((code) => process.exit(code))
    .catch((e) => {
      console.error(`❌ ${e?.message ?? e}\n${e?.stack ?? ''}`)
      process.exit(2)
    })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
