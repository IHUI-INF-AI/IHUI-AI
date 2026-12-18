#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * register-app-version-latest.mjs — 把「某个 APK 版本」登记成 app_versions 的 latest 行(2026-10-29 立,Y-14)
 *
 * 为什么要它:更新卡读的是 `GET /api/app-version/latest?platform=android`,服务端判据是
 * `status='latest'` + platform(见 apps/api/src/routes/app-version.ts 的 /latest 处理),
 * 不是"取 buildNumber 最大的那行"。所以表里没有 latest 行时,端点会 200 回一个空 data,
 * App 侧就"没有可点的下载按钮"。§"登记"必须有可重复执行的器物,而不是让人去后台点三下。
 *
 * 两条执行腿(都能幂等,都不手改生产库):
 *   A. `--via api`(默认):走 admin 端点 `POST/PUT /api/app-version`。
 *      前置:一枚管理员 JWT(roleId>=1 的人用令牌)。`requireAdmin` 只认人用 JWT,
 *      internal service token **不能**打开 admin 面(见 plugins/require-permission.ts 注释)。
 *      ⇒ 这一腿是 OWNER-ONLY:令牌只能机主自己登录后给。
 *   B. `--via db`:直连生产库执行单事务 UPDATE/INSERT。
 *      前置:一台能连生产库的机器 + DATABASE_URL。生产库无直连通道、生产 Windows 部署机
 *      无 SSH ⇒ 这一腿同样只能在生产机上由机主执行,属于 OWNER-ONLY。
 *
 * 幂等(三态, 由 buildPlan() 纯函数决定;作用域 = platform + store 渠道格):
 *   noop   —— 该渠道已有唯一 latest 行且 version/buildNumber/downloadUrl 全等 ⇒ 一个字节都不写
 *   update —— 该渠道有同 version 行但状态/地址/构建号不符,或同渠道存在多条 latest ⇒ 收敛到一行
 *   create —— 该渠道完全没有该 version 行 ⇒ INSERT(status='latest')
 *   store 缺省 ⇒ 只看 store IS NULL 那一格(= 加列前的全集),其它渠道的 latest 一律不降级。
 *
 * 安全默认:`--apply` 不加就只打印计划(dry-run),绝不写。凭据缺失一律 exit 2「未判定」。
 *
 * 用法:
 *   node scripts/register-app-version-latest.mjs --help
 *   node scripts/register-app-version-latest.mjs                       # 打印计划(dry-run)
 *   node scripts/register-app-version-latest.mjs --apply --via api --admin-token "$JWT"
 *   node scripts/register-app-version-latest.mjs --apply --via db --db-url "$DATABASE_URL"
 *
 * 退出码:0 已执行或 dry-run 计划已打印 / 1 执行失败 / 2 未判定(缺凭据、缺参数、前置不满足)
 */
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import {
  DEFAULT_MOBILE_DOWNLOAD_URL,
  SITE_LEG_PUBLIC_BASE,
  isOfficialDownloadUrl,
} from './lib/mobile-download-leg.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = join(HERE, '..')

// 与票面/线上 apk 端点实测同源:0.0.9 / 26102816 来自 apk 文件名 ihui-ai-0.0.9-26102816.apk
// 与 302 响应头 x-release-version / x-release-version-code,不是抄票面文字。
// store = 分发渠道(2026-11-03 补):null = "不带渠道"那一格,与加列前的行为逐字同形;
// 现有调用方(publish-mobile-apk.mjs 的登记腿)不传 store ⇒ 继续只动官网 APK 那一格。
export const DEFAULTS = {
  platform: 'android',
  store: null,
  version: '0.0.9',
  buildNumber: 26102816,
  // 单一真源:scripts/data/mobile-download-leg.json(经 lib 读取,禁止在此再写字面量)
  downloadUrl: DEFAULT_MOBILE_DOWNLOAD_URL,
  baseUrl: SITE_LEG_PUBLIC_BASE,
}

// =============================================================================
// 纯决策(不碰网络/DB ⇒ 幂等性可被镜像测试逐条钉)
// =============================================================================

/**
 * store 归一:undefined / null / '' / 非字符串 ⇒ null(= 加列前那一格)。
 * 判据只有一条实现,buildPlan 与两条执行腿都问它,不得各自复算(§0.6/§22c)。
 */
export function normalizeStore(value) {
  if (value === undefined || value === null) return null
  const s = String(value).trim()
  return s === '' ? null : s
}

/**
 * 三段版本号比较:a<b ⇒ -1,a===b ⇒ 0,a>b ⇒ 1。
 * 只比数字段,非法/短段按 0 补 —— 只用于「防回退」这一条硬闸,不做任何业务语义。
 */
export function compareVersions(a, b) {
  const pa = String(a).split('.').map((x) => Number(x) || 0)
  const pb = String(b).split('.').map((x) => Number(x) || 0)
  const n = Math.max(pa.length, pb.length)
  for (let i = 0; i < n; i++) {
    const x = pa[i] ?? 0
    const y = pb[i] ?? 0
    if (x < y) return -1
    if (x > y) return 1
  }
  return 0
}

/**
 * @param {{id:string,version:string,buildNumber:number,status:string,downloadUrl?:string|null,store?:string|null}[]} rows 同平台全部行
 * @param {{version:string,buildNumber:number,downloadUrl:string,store?:string|null,allowDowngrade?:boolean}} desired
 * @returns {{action:'noop'|'update'|'create'|'refuse', targetId?:string|null, demoteIds:string[], store:string|null, reason:string}}
 */
export function buildPlan(rows, desired) {
  const store = normalizeStore(desired.store)
  // 作用域收窄到「同平台 + 同渠道」:渠道之间的 latest 互不降级(否则发华为会把官网那条挤掉,
  // 端内更新卡当场取不到包)。store 缺省 ⇒ 只看 store 为 null 的行 = 加列前的全集。
  const list = (Array.isArray(rows) ? rows : []).filter(
    (r) => normalizeStore(r && r.store) === store,
  )
  const latestRows = list.filter((r) => r.status === 'latest')
  const sameVersion = list.filter((r) => String(r.version) === String(desired.version))

  // 防回退污染（2026-12-15，事故驱动）：新登记版本严格低于当前同渠道 latest ⇒ 拒绝。
  // 事故：11:24 旧版测试副本用夹具 0.0.9/26102816 真登记，把刚发布的 1.33.2 降级，
  // 更新检查读到老版本、发版脚本算出的号跌破 FLOOR。回退是显式运维动作，必须带 allowDowngrade。
  if (latestRows.length > 0 && !desired.allowDowngrade) {
    const cur = latestRows[0]
    if (compareVersions(String(desired.version), String(cur.version)) < 0) {
      return {
        action: 'refuse',
        targetId: null,
        demoteIds: [],
        store,
        reason:
          `新登记 version=${desired.version} 严格低于当前同渠道 latest ${cur.version}(id=${cur.id}) ⇒ 拒绝回退（` +
          `确需回退请显式 allowDowngrade/--allow-downgrade）`,
      }
    }
  }

  if (
    latestRows.length === 1 &&
    sameVersion.length === 1 &&
    sameVersion[0].id === latestRows[0].id
  ) {
    const r = latestRows[0]
    const same =
      Number(r.buildNumber) === Number(desired.buildNumber) &&
      String(r.downloadUrl ?? '') === String(desired.downloadUrl)
    if (same) {
      return {
        action: 'noop',
        targetId: r.id,
        demoteIds: [],
        store,
        reason: `已是唯一 latest 且版本/地址一致(id=${r.id}) ⇒ 不写`,
      }
    }
    return {
      action: 'update',
      targetId: r.id,
      demoteIds: [],
      store,
      reason: `latest 行存在但内容不符(build ${r.buildNumber}→${desired.buildNumber}, url ${r.downloadUrl ?? 'null'}) ⇒ 就地收敛`,
    }
  }

  if (sameVersion.length > 0) {
    // 同 version 多行时取 buildNumber 最大的一条作为落点(其余同 version 的 latest 一并降级)
    const target = [...sameVersion].sort((a, b) => Number(b.buildNumber) - Number(a.buildNumber))[0]
    const demoteIds = latestRows.filter((r) => r.id !== target.id).map((r) => r.id)
    return {
      action: 'update',
      targetId: target.id,
      demoteIds,
      store,
      reason:
        `存在 ${sameVersion.length} 条 version=${desired.version} 行,选 buildNumber 最大的一条(id=${target.id});` +
        `另需降级 ${demoteIds.length} 条${store ? `渠道 ${store} 的` : '同渠道(store 空)的'} latest` +
        (latestRows.length > 1 ? `(当前该渠道 latest 有 ${latestRows.length} 条,数据已腐烂)` : ''),
    }
  }

  return {
    action: 'create',
    demoteIds: latestRows.map((r) => r.id),
    store,
    reason:
      `表内没有 ${desired.version} 行 ⇒ INSERT 为 latest` +
      (latestRows.length > 0
        ? `,并把既有 ${latestRows.length} 条 latest 降级`
        : '(当前该渠道无任何 latest 行,与线上空 data 现状一致)'),
  }
}

/** 参数形状校验(不合法 ⇒ 未判定,而不是发一个注定 400 的请求)。 */
export function validateDesired({ platform, store, version, buildNumber, downloadUrl }) {
  const red = []
  if (!/^[a-z]+$/.test(String(platform))) red.push(`platform 非法: ${platform}`)
  // store 只做"能不能进列宽/是不是渠道名的形状"这一条硬闸:渠道名单在变,不做枚举。
  const storeNorm = normalizeStore(store)
  if (storeNorm !== null && !/^[a-z0-9][a-z0-9_-]{0,31}$/.test(storeNorm))
    red.push(`store 非法(小写字母/数字/-/_ , 1-32 位): ${store}`)
  if (!/^\d+\.\d+\.\d+$/.test(String(version))) red.push(`version 不是 X.Y.Z: ${version}`)
  if (!Number.isInteger(Number(buildNumber)) || Number(buildNumber) <= 0)
    red.push(`buildNumber 不是正整数: ${buildNumber}`)
  let u = null
  try {
    u = new URL(String(downloadUrl))
  } catch {
    red.push(`downloadUrl 不是绝对 URL: ${downloadUrl}`)
  }
  if (u) {
    if (u.protocol !== 'https:') red.push(`downloadUrl 不是 https: ${downloadUrl}`)
    if (!isOfficialDownloadUrl(u))
      red.push(`downloadUrl 不在自有域或官方 Gitee 国内直链: ${u.hostname}${u.pathname}`)
    if (u.pathname.length > 512) red.push('downloadUrl 超过列宽 512')
    // 2026-11-11 真机事故:线上 android latest=0.0.20 那行登记的是 OSS **临时签名直链**
    // (...?OSSAccessKeyId=&Expires=&Signature=)。签名过期或 bucket 被禁用后,系统安装器
    // 拿到的是 XML 错误页而不是 APK ⇒ (33) packageinfo is null ⇒ 端内更新卡永久卡住。
    // 登记进表的必须是可长期复用的稳定件(单一真源 scripts/data/mobile-download-leg.json)。
    const signedKeys = [
      'OSSAccessKeyId',
      'Signature',
      'Expires',
      'X-Amz-Signature',
      'X-Amz-Expires',
      'X-Amz-Credential',
      'token',
      'sign',
    ]
    const signed = signedKeys.filter((k) => u.searchParams.has(k))
    if (signed.length > 0)
      red.push(`downloadUrl 带临时签名参数(${signed.join(',')}),会过期: ${downloadUrl}`)
    // 2026-12-16: web/cli/harmony 的 downloadUrl 指向网站入口，不是安装包文件；
    // 只有 android 需要 .apk、ios 需要 .ipa，其余平台不限定扩展名。
    const expectedExt = platform === 'android' ? '.apk' : platform === 'ios' ? '.ipa' : ''
    if (expectedExt && !new RegExp(`\\${expectedExt}$`, 'i').test(u.pathname))
      red.push(`downloadUrl 路径不是 ${expectedExt} 文件: ${u.pathname}`)
  }
  return red
}

// =============================================================================
// A 腿:admin 端点
// =============================================================================

async function apiJson(
  url,
  { method = 'GET', token, body, fetchImpl = fetch, timeoutMs = 20000 } = {},
) {
  const res = await fetchImpl(url, {
    method,
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'content-type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  let parsed = null
  try {
    parsed = JSON.parse(text)
  } catch {
    /* 非 JSON 由调用方按 HTTP 状态判 */
  }
  return { httpStatus: res.status, body: parsed, raw: text.slice(0, 300) }
}

/** 拉该平台全部行(分页收敛;pageSize 上限 100 由端点 schema 钉死)。 */
export async function fetchAllRowsViaApi({
  baseUrl,
  platform,
  token,
  fetchImpl = fetch,
  timeoutMs = 20000,
} = {}) {
  const out = []
  for (let page = 1; page <= 20; page++) {
    const r = await apiJson(
      `${baseUrl}/api/app-version?platform=${platform}&page=${page}&pageSize=100`,
      { token, fetchImpl, timeoutMs },
    )
    if (r.httpStatus === 401 || r.httpStatus === 403)
      throw new Error(`admin 令牌被拒(HTTP ${r.httpStatus}): ${r.raw}`)
    if (r.httpStatus !== 200 || r.body?.code !== 0)
      throw new Error(`admin 列表失败(HTTP ${r.httpStatus}): ${r.raw}`)
    const list = r.body?.data?.list
    if (!Array.isArray(list)) throw new Error('admin 列表响应缺 data.list')
    out.push(...list)
    if (list.length < 100) break
  }
  return out
}

export async function applyViaApi({
  baseUrl,
  platform,
  store,
  version,
  buildNumber,
  downloadUrl,
  token,
  apply,
  allowDowngrade,
  fetchImpl = fetch,
}) {
  const storeNorm = normalizeStore(store)
  const rows = await fetchAllRowsViaApi({ baseUrl, platform, token, fetchImpl })
  const plan = buildPlan(rows, { version, buildNumber, downloadUrl, store: storeNorm, allowDowngrade })
  console.log(`[plan] ${plan.action}: ${plan.reason}`)
  if (plan.action === 'refuse') return { plan, wrote: false }
  if (plan.action === 'noop' || !apply) return { plan, wrote: false }

  if (plan.action === 'create') {
    const r = await apiJson(`${baseUrl}/api/app-version`, {
      method: 'POST',
      token,
      fetchImpl,
      body: {
        version,
        platform,
        ...(storeNorm === null ? {} : { store: storeNorm }),
        buildNumber: Number(buildNumber),
        downloadUrl,
        status: 'latest',
      },
    })
    if (r.httpStatus !== 201 && r.httpStatus !== 200)
      throw new Error(`POST 失败(HTTP ${r.httpStatus}): ${r.raw}`)
    console.log(`[write] POST /api/app-version → 201 id=${r.body?.data?.version?.id ?? '?'}`)
  } else {
    if (!plan.targetId) throw new Error('update 计划缺 targetId')
    const r = await apiJson(`${baseUrl}/api/app-version/${plan.targetId}`, {
      method: 'PUT',
      token,
      fetchImpl,
      body: { status: 'latest', buildNumber: Number(buildNumber), downloadUrl, version },
    })
    if (r.httpStatus !== 200) throw new Error(`PUT 失败(HTTP ${r.httpStatus}): ${r.raw}`)
    console.log(`[write] PUT /api/app-version/${plan.targetId} → 200`)
  }

  // 自证:写后重读 /latest(公开端点),用与对账脚本同一判据复核
  const after = await apiJson(
    `${baseUrl}/api/app-version/latest?platform=${platform}` +
      (storeNorm === null ? '' : `&store=${encodeURIComponent(storeNorm)}`),
    {
      token: '',
      fetchImpl,
    },
  )
  const row = after.body?.data?.latest
  if (!row) throw new Error('写后 /latest 仍为空 ⇒ 登记没生效(不要报成功)')
  if (String(row.version) !== String(version) || Number(row.buildNumber) !== Number(buildNumber)) {
    throw new Error(
      `写后 /latest 指向 ${row.version}/${row.buildNumber},与目标 ${version}/${buildNumber} 不符`,
    )
  }
  // 渠道格也要自证:落错渠道 = 该渠道的端内更新卡取到别的渠道的包
  if (normalizeStore(row.store) !== storeNorm) {
    throw new Error(
      `写后 /latest 的 store=${JSON.stringify(row.store ?? null)},与目标 ${JSON.stringify(storeNorm)} 不符`,
    )
  }
  console.log(
    `[verify] /latest 现读 → ${row.version}/${row.buildNumber} store=${row.store ?? null} status=${row.status} url=${row.downloadUrl}`,
  )
  return { plan, wrote: true, row }
}

// =============================================================================
// B 腿:直连库(单事务;postgres.js 从 packages/database 解析,避免根目录解析失败)
// =============================================================================

export function loadPostgresDriver() {
  const requireFromPkg = createRequire(
    pathToFileURL(join(REPO, 'packages/database/package.json')).href,
  )
  const mod = requireFromPkg('postgres')
  return mod?.default ?? mod
}

/**
 * 连接形态单一源(2026-10-31 Y-14b):main() 与发布链(publish-mobile-apk.mjs 的登记腿)
 * 必须开同一种连接——参数漂移的排查成本永远落在下一次事故上。调用方负责 sql.end()。
 */
export function openDbConnection(dbUrl) {
  const postgres = loadPostgresDriver()
  return postgres(dbUrl, { max: 1, idle_timeout: 5, connect_timeout: 15, prepare: false })
}

/**
 * @param {{sql:Function, platform:string, store?:string|null, version:string, buildNumber:number, downloadUrl:string, apply:boolean}} p
 * 幂等:先读全部行 → buildPlan;noop 直接返回;否则单事务「降级该渠道其它 latest → 升格/INSERT」。
 * store 维度:降级与自证都按 (platform, store) 那一格算,渠道之间互不降级。
 * 单一 SQL 形态(cast + coalesce)⇒ store 为 null 时也走同一条语句,不产生两种文案漂移。
 */
export async function applyViaDb({
  sql,
  platform,
  store,
  version,
  buildNumber,
  downloadUrl,
  apply,
  allowDowngrade,
}) {
  const storeNorm = normalizeStore(store)
  const rows =
    await sql`select id, version, build_number, status, download_url, store from app_versions where platform = ${platform}`
  const mapped = rows.map((r) => ({
    id: r.id,
    version: r.version,
    buildNumber: Number(r.build_number),
    status: r.status,
    downloadUrl: r.download_url,
    store: r.store,
  }))
  const plan = buildPlan(mapped, { version, buildNumber, downloadUrl, store: storeNorm, allowDowngrade })
  console.log(`[plan] ${plan.action}: ${plan.reason}`)
  if (plan.action === 'refuse') return { plan, wrote: false }
  if (plan.action === 'noop' || !apply) return { plan, wrote: false }

  await sql.begin(async (tx) => {
    if (plan.action === 'create') {
      await tx`update app_versions set status = 'history', updated_at = now()
               where platform = ${platform} and status = 'latest'
                 and coalesce(store, '') = coalesce(cast(${storeNorm} as text), '')`
      await tx`insert into app_versions (version, platform, build_number, download_url, store, force_update, status, created_at, updated_at)
               values (${version}, ${platform}, ${Number(buildNumber)}, ${downloadUrl}, ${storeNorm}, false, 'latest', now(), now())`
    } else {
      // 先降级**同渠道其它** latest(含同 version 的重复行),再把目标行升格 —— 顺序反了会出现两条 latest
      await tx`update app_versions set status = 'history', updated_at = now()
               where platform = ${platform} and status = 'latest' and id <> ${plan.targetId}
                 and coalesce(store, '') = coalesce(cast(${storeNorm} as text), '')`
      await tx`update app_versions set status = 'latest', build_number = ${Number(buildNumber)},
               download_url = ${downloadUrl}, updated_at = now() where id = ${plan.targetId}`
    }
  })

  const after =
    await sql`select version, build_number, status, download_url, store from app_versions
                          where platform = ${platform} and status = 'latest'
                            and coalesce(store, '') = coalesce(cast(${storeNorm} as text), '')`
  if (after.length !== 1)
    throw new Error(
      `写后该渠道(platform=${platform}, store=${storeNorm ?? 'null'})latest 行数为 ${after.length},应为 1(不要报成功)`,
    )
  const row = after[0]
  if (String(row.version) !== String(version) || Number(row.build_number) !== Number(buildNumber)) {
    throw new Error(
      `写后 latest=${row.version}/${row.build_number},与目标 ${version}/${buildNumber} 不符`,
    )
  }
  if (normalizeStore(row.store) !== storeNorm) {
    throw new Error(
      `写后 latest 的 store=${JSON.stringify(row.store ?? null)},与目标 ${JSON.stringify(storeNorm)} 不符`,
    )
  }
  console.log(
    `[verify] db 现读 latest → ${row.version}/${row.build_number} store=${row.store ?? null} url=${row.download_url}`,
  )
  return { plan, wrote: true, row }
}

// =============================================================================
// CLI
// =============================================================================

export function parseArgs(argv, env = process.env) {
  const out = {
    via: 'api',
    baseUrl: DEFAULTS.baseUrl,
    platform: DEFAULTS.platform,
    store: DEFAULTS.store,
    version: DEFAULTS.version,
    buildNumber: DEFAULTS.buildNumber,
    downloadUrl: DEFAULTS.downloadUrl,
    token: env.IHUI_ADMIN_TOKEN || '',
    dbUrl: env.DATABASE_URL || '',
    apply: false,
    allowDowngrade: false,
    help: false,
  }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--via') out.via = argv[++i] ?? ''
    else if (a === '--base-url') out.baseUrl = (argv[++i] ?? '').replace(/\/+$/, '')
    else if (a === '--platform') out.platform = argv[++i] ?? ''
    else if (a === '--store') out.store = argv[++i] ?? ''
    else if (a === '--version') out.version = argv[++i] ?? ''
    else if (a === '--build-number') out.buildNumber = Number(argv[++i] ?? 0)
    else if (a === '--download-url') out.downloadUrl = argv[++i] ?? ''
    else if (a === '--admin-token') out.token = argv[++i] ?? ''
    else if (a === '--db-url') out.dbUrl = argv[++i] ?? ''
    else if (a === '--apply') out.apply = true
    else if (a === '--allow-downgrade') out.allowDowngrade = true
    else if (a === '--help' || a === '-h') out.help = true
    else throw new Error(`未知参数: ${a}`)
  }
  return out
}

const HELP = `用法: node scripts/register-app-version-latest.mjs [--via api|db] [选项] [--apply]

默认值(来自线上 apk 实测,不是抄票面):
  --platform android  --version 0.0.9  --build-number 26102816
  --download-url ${DEFAULTS.downloadUrl}
  --base-url ${DEFAULTS.baseUrl}
  --store  (可选:google_play/huawei/xiaomi/yingyongbao/honor/website…;不给 ⇒ 只动 store 为 NULL 那一格)

A 腿(需管理员 JWT,OWNER-ONLY):
  --via api --admin-token <JWT>   (或环境变量 IHUI_ADMIN_TOKEN)
B 腿(需生产库连接串,只能在生产机执行,OWNER-ONLY):
  --via db  --db-url <DATABASE_URL>  (或环境变量 DATABASE_URL)

不加 --apply = dry-run,只打印计划;退出码 0 未判定 2。
防回退:新版本严格低于当前同渠道 latest ⇒ 拒绝(plan=refuse);确需回退加 --allow-downgrade。`

async function main() {
  let args
  try {
    args = parseArgs(process.argv.slice(2))
  } catch (e) {
    console.error(`未判定: ${e.message}`)
    return 2
  }
  if (args.help) {
    console.log(HELP)
    return 0
  }
  if (args.via !== 'api' && args.via !== 'db') {
    console.error(`未判定: --via 只能是 api 或 db(收到 ${JSON.stringify(args.via)})`)
    return 2
  }
  const bad = validateDesired(args)
  if (bad.length > 0) {
    console.error(`未判定: 参数不合规 ⇒ 不发注定失败的请求\n  - ${bad.join('\n  - ')}`)
    return 2
  }

  if (args.via === 'api') {
    if (!args.token) {
      console.error(
        '未判定: A 腿缺管理员 JWT。requireAdmin 只认人用 JWT,internal token 打不开 admin 面 ⇒ 本腿 OWNER-ONLY。\n' +
          '  唯一命令(机主登录后把 JWT 填进 <JWT>):\n' +
          `  node scripts/register-app-version-latest.mjs --apply --via api --admin-token <JWT>`,
      )
      return 2
    }
    const r = await applyViaApi({ ...args, token: args.token })
    if (r.plan?.action === 'refuse') { console.error(`拒绝: ${r.plan.reason}`); return 2 }
    if (!r.wrote) console.log('[dry-run] 未写任何数据(加 --apply 才执行)')
    return 0
  }

  if (!args.dbUrl) {
    console.error(
      '未判定: B 腿缺 DATABASE_URL。生产库无直连通道、生产部署机无 SSH ⇒ 本腿只能在生产机上由机主执行(OWNER-ONLY)。\n' +
        '  唯一命令(在生产 Windows 机、仓库根目录、设好 DATABASE_URL 后):\n' +
        `  node scripts/register-app-version-latest.mjs --apply --via db`,
    )
    return 2
  }
  const sql = openDbConnection(args.dbUrl)
  try {
    const r = await applyViaDb({ sql, ...args })
    if (r.plan?.action === 'refuse') { console.error(`拒绝: ${r.plan.reason}`); return 2 }
    if (!r.wrote) console.log('[dry-run] 未写任何数据(加 --apply 才执行)')
    return 0
  } finally {
    await sql.end({ timeout: 5 }).catch(() => {})
  }
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  main()
    .then((code) => process.exit(code))
    .catch((e) => {
      console.error(`❌ ${e?.message ?? e}`)
      process.exit(1)
    })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
