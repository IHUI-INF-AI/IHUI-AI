#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * publish-mobile-apk.mjs — 把 mobile-rn release APK 发到固定的公网地址(2026-10-29 立)
 *
 * 固定地址(用户永远用这一条,不再跟着版本号换):
 *   https://www.aizhs.top/downloads/mobile/ihui-ai-latest.apk   (站点腿;⚠️ 2026-11-04 现读:国内 EdgeOne 腿并不在生效链上,实际由 Cloudflare 洛杉矶边缘跨境回源 —— 取证响应头与选腿判据单源见 `apps/mobile-rn/src/lib/apk-download-legs.ts`,本行不复制速率数字以免两处漂移)
 *   旧地址 https://www.aizhs.top/remote-images/download/ihui-ai-latest.apk 由 cdn-server
 *   别名继续 302(2026-11-24 起),新代码不得再写。
 *
 * 为什么只剩一条腿:COS/CF 备用腿(dl.aizhs.top → 腾讯云 COS 桶 ihui-download-1367022840)已于
 * 2026-10-30 整桶下线。它按外网下行流量计费(0.5 元/GB),建桶当天被下载 3.48GB 就扣了 1.54 元
 * 并把账户打成欠费;而它本身只是冗余(实测国内 3–6 KB/s,比站点腿慢两个数量级)。站点腿同文件
 * 同字节且本月零扣费 —— 要再开第二条收费腿,先把这笔账算清。
 *
 * 为什么要这一步:出包脚本只管产出 app-release.apk,而"把包交到手机上"此前每次都要人工
 * 找地方传、再贴一条带版本号的地址(用户手里那条旧地址随后就失效)。现在出包链末尾直接
 * 落版本名副本 + 翻指针 ⇒ 链接恒定,版本信息走 `--version/--version-code`。
 *
 * 链路形状(2026-10-29 实测):
 *   站点腿:本机 → `deploy/server-root/downloads/mobile/`(线上 cdn-server 的 --root)
 *           → 边缘(现读:走 Cloudflare LAX,EdgeOne 未在生效链上,见上)→ 用户。`…/ihui-ai-latest.apk` 不是实物文件,而是 cdn-server 读旁边
 *           `ihui-ai-latest.apk.redirect.json` 转出的 no-cache 302;真正被边缘长缓存的是带
 *           版本号那份(字节恒定才谈得上缓存)。
 *
 * latest 指针必须 `no-cache`:否则任一层把旧包缓存住,用户拿到的还是上一版,
 * 而页面/文件名看不出差别(与"线上版本标记会骗"同型)。带版本号的副本反过来给长缓存。
 *
 * 站点腿落点不写死盘符:生产签出根一律问单源 `scripts/lib/prod-checkout-root.mjs` 的
 * `prodCheckoutRoot`(2026-11-01 收口,RP-90 第三处);根取不到或落点不存在 ⇒ exit 2 点名已试路径
 * —— 主仓影子目录不是线上 cdn-server 的 `--root`,所以**不再静默回落**(静默跳过 = 对外地址停在
 * 旧包而账面是绿的;静默回落 = 把包发到没人服务的目录而账面同样是绿的)。
 *
 * 用法:
 *   node scripts/publish-mobile-apk.mjs --apk <path> --version 0.0.9 --version-code 26102816
 *   node scripts/publish-mobile-apk.mjs --apk <path> --version 0.0.9 --version-code 26102816 --dry-run
 *
 * 发布链最后一环 = 登记 app_versions 的 latest 行(Y-14 结构性根因,2026-10-31 立):
 * 线上更新卡读 `GET /api/app-version/latest?platform=android`,判据是 `status='latest'` 行本身;
 * 表里没有 ⇒ 端点 200 回空 data ⇒ 用户没有可点的下载按钮,而监控侧永远是一条 200。此前本脚本
 * 全文零处引用 app_versions ⇒ 发布链只推包、从不登记,手工登记一次下次发布照样空。
 * 三态判据(noop/update/create)、参数校验与写后自证**全部复用** register-app-version-latest.mjs
 * 的出口(buildPlan 经 applyViaDb/applyViaApi 单源执行,§0.6/§22c,本文件不复抄)。
 * 选腿(env 实有凭据,db 优先):DATABASE_URL ⇒ `--via db` 腿;否则 IHUI_ADMIN_TOKEN ⇒ api 腿;
 * 两者皆无 ⇒ 站点腿照常落地,但打印「未登记 + 缺哪条凭据 + 唯一可复制整改命令」并**以 1 退出**
 * (§0.10:失效方向恒为"多喊一次",绝不静默成功——静默正是本票的病根)。
 * 〔原头注登记的 `--no-latest` 示例 parseArgs 从未实现,按 §0.8 删除死出路〕
 *
 * 退出码:0 成功(站点腿 + 登记腿都落地或本就 noop)/ 1 失败(落盘、公网自证不过,或
 *        app_versions 未登记/登记执行失败)/ 2 未判定(缺参数、APK、站点落点,或参数做不出合法登记行)
 */
import { createHash } from 'node:crypto'
import {
  closeSync,
  copyFileSync,
  createReadStream,
  existsSync,
  openSync,
  readFileSync,
  readSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { prodCheckoutRoot } from './lib/prod-checkout-root.mjs'
import {
  LATEST_KEY as SINGLE_SOURCE_LATEST_KEY,
  SITE_LEG_PUBLIC_BASE,
  SITE_LEG_REL_DIR,
  SITE_LEG_URL_PREFIX,
} from './lib/mobile-download-leg.mjs'
import {
  applyViaApi,
  applyViaDb,
  openDbConnection,
  validateDesired,
} from './register-app-version-latest.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = join(HERE, '..')

/** 固定文件名与站点腿地址均取自 `scripts/data/mobile-download-leg.json` 单源,不再保留字面量。 */
export const LATEST_KEY = SINGLE_SOURCE_LATEST_KEY

/**
 * 站点 CDN 腿(2026-10-29 立,2026-10-30 起为唯一出口)。
 *
 * 固定地址的新鲜度靠指针,不靠"同名覆盖 + 短缓存":版本名文件在边缘给 7 天长缓存(字节
 * 不变才谈得上缓存),而 `<latest>.apk` 这条请求由 cdn-server 读旁边的 `.redirect.json`
 * 转成 no-cache 302。这样"用户记一条地址"和"永远拿到最新包"同时成立,且 302 只有几百字节,
 * 每次回源的成本与包大小无关。
 */
export const SITE_LEG = {
  PublicBase: SITE_LEG_PUBLIC_BASE,
  UrlPrefix: SITE_LEG_URL_PREFIX,
  RelDir: SITE_LEG_REL_DIR,
}

/** 站点腿的公网地址(版本名或固定名同一个命名空间) */
export function siteLegUrl(key) {
  return `${SITE_LEG.PublicBase}${SITE_LEG.UrlPrefix}/${key}`
}

/**
 * 落点选择:只认生产签出(线上 cdn-server 的 `--root` 就是它)。
 * 生产根取不到 / 落点不存在 ⇒ chosen=null,调用方必须**以 2 退出**并点名已试路径;
 * 既不许"跳过站点腿还报成功",也不许改发主仓影子目录 —— 两者都让账面是绿的而用户拿到旧包。
 *
 * 生产根一律问单源 `lib/prod-checkout-root.mjs`(2026-11-01,RP-90 第三处)。此前这里自己拼
 * `join(devEnvRoot(repoRoot),'ihui-prod')`:该写法在「仓内 `.DevEnv` 根在、`ihui-prod` 留盘根侧」
 * 的机器上候选**恒缺** ⇒ chosen 静默落 `repo` 源(主仓影子目录)⇒ 站点腿发的不是生产 checkout
 * 而账面全绿(不是报错,是选错了源 —— 与本文件头注"静默"同族)。
 *
 * `repo` 候选仍列在 candidates 里,但**只作诊断点名**(已试路径),永不参与选择:主仓
 * `deploy/server-root/…` 是开发工作树里的影子目录,不是线上落点。
 *
 * 单源抛错时照旧不炸(prod 源缺席 ⇒ chosen=null),但**不静默**:打一行点名,免得"取不到"被读成"没有"。
 */
export function siteLegPlan({ repoRoot = REPO, env = process.env, exists = existsSync } = {}) {
  const candidates = []
  let prodDir = null
  try {
    // exists/env 一并下透单源(§22c 构造面可证):候选生成与命中裁决必须落在同一个面上,
    // 否则会出现"候选用假值面生成、命中用真值面裁决"的撕裂(deploy-decisions-face 2026-10-30 踩过)。
    prodDir = prodCheckoutRoot(repoRoot, exists, env)
  } catch (e) {
    prodDir = null
    console.warn(
      `[publish] 站点腿: 生产 checkout 根取不到(单源 prodCheckoutRoot 抛错)⇒ 未判定,不回落主仓影子目录: ${String(e?.message ?? e).slice(0, 160)}`,
    )
  }
  if (prodDir) candidates.push({ source: 'prod-checkout', dir: join(prodDir, SITE_LEG.RelDir) })
  // repo 候选默认只作诊断点名:主仓 deploy/server-root/… 在"独立生产机"形态下是开发工作树里的
  // 影子目录,不是线上落点;静默选它 = 包发到没人服务的目录而账面全绿。
  candidates.push({ source: 'repo', dir: join(repoRoot, SITE_LEG.RelDir) })
  // 显式 IHUI_SITE_CDN_DIR = 调用方对"线上 --root 就是它"的**强声明**(同 prod-checkout-root 判据
  // 第 2 条:给了就必须用,不越权回落)。此前该值只出现在返回值里、从未参与 chosen —— 半成品,
  // 2026-12-15 补全。谁有资格做这个声明:main 的 probeLocalCdnRoot —— 本机即生产形态下(实测
  // cdn-server 在 127.0.0.1:8801 从 repo 内目录服务、www.aizhs.top 经 Cloudflare tunnel 绕回本机),
  // 它先让 8801 的 302 行为自证"这棵树就是线上根",拿证后才声明。**不靠"目录存在"猜**。
  const envOverride = (env.IHUI_SITE_CDN_DIR || '').trim() || null
  if (envOverride) {
    const envCandidate = { source: 'env(IHUI_SITE_CDN_DIR)', dir: envOverride }
    return {
      candidates: [envCandidate, ...candidates],
      chosen: exists(envOverride) ? envCandidate : null,
      envOverride,
    }
  }
  const prodHit =
    prodDir && exists(join(prodDir, SITE_LEG.RelDir))
      ? candidates.find((c) => c.source === 'prod-checkout')
      : null
  return { candidates, chosen: prodHit, envOverride }
}

/**
 * 本机 cdn-server 探测(2026-12-15 立,本机即生产形态)。
 *
 * 实测形态(铁证):prod ssh 的 IP=192.168.1.244=本机 IP、repo HEAD 与本机逐字一致;本地
 * `GET 127.0.0.1:8801/downloads/mobile/ihui-ai-latest.apk` 的 302 Location 与本地
 * `ihui-ai-latest.apk.redirect.json` 的 url 逐字一致、字节数一致 —— cdn-server 就在本机
 * 8801 跑,www.aizhs.top 由 Cloudflare tunnel 绕回本机,repo 内
 * `deploy/server-root/downloads/mobile` 就是线上 --root(不是影子);而 prod-checkout
 * (`<DevEnv>/ihui-prod`)在本机不存在,旧判据下发布永远 exit 2(APK 构建成功也不上线)。
 *
 * 判据是**线上行为自证**,不是"目录存在":GET 本机 8801 的固定地址,必须 302 且 Location
 * 以本站公开基址开头 —— 证明 8801 真的在服务这棵树。探测不出 ⇒ 返回 null,让 siteLegPlan
 * 按原语义落未判定并点名,不猜、不回落。
 *
 * 开关:IHUI_SITE_CDN_PROBE=0 关闭(离线夹具/CI 不应发真请求);IHUI_CDN_PROBE_PORT 改端口。
 */
export async function probeLocalCdnRoot({
  repoRoot = REPO,
  fetchImpl = fetch,
  env = process.env,
} = {}) {
  const off = String(env.IHUI_SITE_CDN_PROBE ?? '1')
    .trim()
    .toLowerCase()
  if (off === '0' || off === 'off' || off === 'false') return null
  // 隔离尊重（2026-12-15 补，事故驱动）：显式把 IHUI_DEVENV_ROOT 指向一个其下没有 ihui-prod 的根
  // ⇒ 这是测试/隔离面（唯一意图是制造"生产根缺失"），此时**不许**探测本机 8801：
  // 实测 11:24 旧版测试副本靠 `IHUI_DEVENV_ROOT=<空目录>` 隔离站点腿，探测臂却无视它、
  // 直接判"本机即生产"并让登记腿用测试夹具 0.0.9/26102816 真写生产库、把刚发布的 1.33.2 降级。
  // 生产主链从不设 IHUI_DEVENV_ROOT，所以探测臂在生产上不受影响。
  const devenv = String(env.IHUI_DEVENV_ROOT ?? '').trim()
  if (devenv && !existsSync(join(devenv, 'ihui-prod'))) return null
  const port = String(env.IHUI_CDN_PROBE_PORT || '8801').trim()
  const url = `http://127.0.0.1:${port}${SITE_LEG.UrlPrefix}/${LATEST_KEY}`
  try {
    const r = await fetchImpl(url, { redirect: 'manual', signal: AbortSignal.timeout(4000) })
    await r.body?.cancel().catch(() => {})
    if (r.status !== 302) return null
    const loc = r.headers.get('location') || ''
    if (!loc.startsWith(`${SITE_LEG.PublicBase}${SITE_LEG.UrlPrefix}/`)) return null
    return join(repoRoot, SITE_LEG.RelDir)
  } catch {
    return null
  }
}

/** 流式 sha256(81MB 不整块进内存) */
export function sha256File(file) {
  return new Promise((resolve, reject) => {
    const h = createHash('sha256')
    createReadStream(file)
      .on('data', (c) => h.update(c))
      .on('end', () => resolve(h.digest('hex')))
      .on('error', reject)
  })
}

/**
 * npm 国内镜像腿校验闸(2026-12-29 根治「更新窗口弹了但下载不动」):
 * 客户端 1.42.x 下载整包更新时第一优先走 `@ihui-ai/mobile-apk@<version>` 的 npmmirror CDN;
 * 此前有人只手工跑了站点腿,漏发 npm 镜像包就翻了 latest 指针并登记了 app_versions ——
 * 用户看到更新弹窗,但下载腿在 404 上空转,直接流失。
 *
 * 所以站点发布脚本不再允许「只发站点腿」:翻指针与登记 DB 之前,必须从国内 CDN 实际读到
 * 这版 npm 包的 tar 头与首段 APK 字节,并与本地安装包逐字节对拍。取不到/版本或体积不符
 * 一律判未判定(exit 2),既不翻指针也不登记。
 */
export const NPM_MIRROR_CDN_BASE = 'https://cdn.npmmirror.com/packages/%40ihui-ai/mobile-apk'
export const NPM_MIRROR_BLOCK_BYTES = 65535 + 5
export const NPM_MIRROR_GZIP_DATA_OFFSET = 10
export const NPM_MIRROR_APK_TAR_OFFSET = 512

export function npmMirrorTarballUrl(version) {
  const v = encodeURIComponent(String(version ?? '').trim())
  return `${NPM_MIRROR_CDN_BASE}/${v}/mobile-apk-${v}.tgz`
}

function parseStoredTgzHead(head) {
  if (!Buffer.isBuffer(head) || head.length < 1024) throw new Error('npm 镜像 tar 头响应不足 1KB')
  const flags = head[NPM_MIRROR_GZIP_DATA_OFFSET] ?? 0
  const btype = (flags >> 1) & 0x03
  const len =
    (head[NPM_MIRROR_GZIP_DATA_OFFSET + 1] ?? 0) |
    ((head[NPM_MIRROR_GZIP_DATA_OFFSET + 2] ?? 0) << 8)
  const nlen =
    (head[NPM_MIRROR_GZIP_DATA_OFFSET + 3] ?? 0) |
    ((head[NPM_MIRROR_GZIP_DATA_OFFSET + 4] ?? 0) << 8)
  if (btype !== 0 || (len ^ 0xffff) !== nlen || len === 0) {
    throw new Error('npm 镜像不是零压缩 gzip 存储块格式')
  }
  const tarAt = NPM_MIRROR_GZIP_DATA_OFFSET + 5
  const name = head
    .subarray(tarAt, tarAt + 100)
    .toString('ascii')
    .replace(/\0[\s\S]*$/, '')
    .trim()
  const sizeRaw = head
    .subarray(tarAt + 124, tarAt + 136)
    .toString('ascii')
    .replace(/\0/g, '')
    .trim()
  if (!/^[0-7]+$/.test(sizeRaw)) throw new Error(`npm 镜像 tar 大小字段非法:${sizeRaw}`)
  return { name, size: parseInt(sizeRaw, 8) }
}

function extractStoredBlockBytes(raw, apkBytes) {
  if (!Number.isInteger(apkBytes) || apkBytes <= 0) throw new Error('APK 取样长度非法')
  const uStart = NPM_MIRROR_APK_TAR_OFFSET
  const uEnd = uStart + apkBytes
  const firstBlock = Math.floor(uStart / 65535)
  const lastBlock = Math.floor((uEnd - 1) / 65535)
  const out = Buffer.alloc(apkBytes)
  let rawPos = 0
  let blockIndex = firstBlock
  let uPos = blockIndex * 65535
  let written = 0
  while (written < apkBytes) {
    if (rawPos + 5 > raw.length) throw new Error('npm 镜像 Range 数据提前结束')
    const flags = raw[rawPos] ?? 0
    const btype = (flags >> 1) & 0x03
    const len = (raw[rawPos + 1] ?? 0) | ((raw[rawPos + 2] ?? 0) << 8)
    const nlen = (raw[rawPos + 3] ?? 0) | ((raw[rawPos + 4] ?? 0) << 8)
    if (btype !== 0 || (len ^ 0xffff) !== nlen || len === 0) throw new Error('npm 镜像存储块头损坏')
    if (rawPos + 5 + len > raw.length) throw new Error('npm 镜像存储块被截断')
    const blockStart = uPos
    const blockEnd = uPos + len
    const copyStart = Math.max(uStart, blockStart)
    const copyEnd = Math.min(uEnd, blockEnd)
    if (copyEnd > copyStart) {
      const take = copyEnd - copyStart
      const srcAt = rawPos + 5 + (copyStart - blockStart)
      raw.copy(out, copyStart - uStart, srcAt, srcAt + take)
      written += take
    }
    rawPos += 5 + len
    uPos = blockEnd
    blockIndex += 1
  }
  return out
}

export async function verifyNpmMirrorLeg({
  version,
  versionCode,
  expectedSize,
  apkPath,
  fetchImpl = fetch,
}) {
  const v = String(version ?? '').trim()
  const code = Number(versionCode)
  const url = npmMirrorTarballUrl(v)
  try {
    const signal = () => AbortSignal.timeout(10_000)
    const headRes = await fetchImpl(url, { headers: { Range: 'bytes=0-1023' }, signal: signal() })
    if (headRes.status !== 206)
      return { ok: false, url, reason: `CDN 探测返回 HTTP ${headRes.status}` }
    const head = Buffer.from(await headRes.arrayBuffer())
    const parsed = parseStoredTgzHead(head)
    const expectedName = `package/ihui-ai-${v}-${code}.apk`
    if (parsed.name !== expectedName) {
      return { ok: false, url, reason: `CDN 包内文件名 ${parsed.name || '(空)'} ≠ ${expectedName}` }
    }
    if (parsed.size !== expectedSize) {
      return { ok: false, url, reason: `CDN 包内 APK 大小 ${parsed.size} ≠ 本地 ${expectedSize}` }
    }
    const sampleBytes = Math.min(64 * 1024, expectedSize)
    const uStart = NPM_MIRROR_APK_TAR_OFFSET
    const uEnd = uStart + sampleBytes
    const firstBlock = Math.floor(uStart / 65535)
    const lastBlock = Math.floor((uEnd - 1) / 65535)
    const tgzStart = NPM_MIRROR_GZIP_DATA_OFFSET + firstBlock * NPM_MIRROR_BLOCK_BYTES
    const tgzEnd = NPM_MIRROR_GZIP_DATA_OFFSET + lastBlock * NPM_MIRROR_BLOCK_BYTES + 5 + 65535 - 1
    const chunkRes = await fetchImpl(url, {
      headers: { Range: `bytes=${tgzStart}-${tgzEnd}` },
      signal: signal(),
    })
    if (chunkRes.status !== 206) {
      return { ok: false, url, reason: `CDN 首片 Range 返回 HTTP ${chunkRes.status}` }
    }
    const raw = Buffer.from(await chunkRes.arrayBuffer())
    const cdnHead = extractStoredBlockBytes(raw, sampleBytes)
    const local = Buffer.alloc(sampleBytes)
    const fd = openSync(apkPath, 'r')
    try {
      const n = readSync(fd, local, 0, sampleBytes, 0)
      if (n !== sampleBytes) return { ok: false, url, reason: `本地 APK 首段只读到 ${n} 字节` }
    } finally {
      closeSync(fd)
    }
    if (!cdnHead.equals(local)) {
      return { ok: false, url, reason: 'CDN 首段 APK 字节与本地安装包不一致' }
    }
    return { ok: true, url, reason: 'CDN tar 头、版本号、体积与首段字节全部一致' }
  } catch (e) {
    return { ok: false, url, reason: String(e?.message ?? e).slice(0, 240) }
  }
}

/**
 * 写站点腿:①先落版本名并回读大小 ②再翻指针。顺序不可颠倒——先翻指针等于把用户
 * 指向一个还没落地的文件(302 打到 404),而 404 在边缘会被当成"这个包不存在"缓存住。
 *
 * `latestKey`/`ext` 是为 iOS 的 `.ipa` 复用同一序列而开的口(默认值就是 Android 老形态,
 * 老调用点逐字不变)。`apk` 这个属性名保留 = 源文件路径,不改名是为了不动既有镜像测试的调用面。
 */
export function publishSiteLeg({
  apk,
  dir,
  version,
  versionCode,
  sha256,
  size,
  latestKey = LATEST_KEY,
  ext = 'apk',
  force = false,
}) {
  const vKey = versionKey(version, versionCode, { ext })
  const target = join(dir, vKey)
  /**
   * 同名不同内容一律拒绝(2026-12-15 立,1KB 假包事故的放大机制):
   * 版本副本按 buildNumber 命名、语义上不可变,CDN 也按 max-age=604800 缓存 7 天。
   * 一旦同名被不同内容覆盖,边缘缓存仍是旧字节 ⇒ 用户拿到旧包且无从察觉。
   * 同尺寸视为重复发布(幂等放行);确需重发同版本必须显式 --force 并在提交信息里写明原因。
   */
  if (!force && existsSync(target)) {
    const prev = statSync(target).size
    if (prev !== size) {
      throw new Error(
        `同名不同内容: ${vKey} 已存在 ${prev} 字节,本次 ${size} 字节 ⇒ 拒绝覆盖(升 buildNumber;确需重发同版本请显式 --force 并说明)`,
      )
    }
  }
  copyFileSync(apk, target)
  const back = statSync(target).size
  if (back !== size) throw new Error(`站点腿回读大小不符: 源 ${size} / 落点 ${back} (${target})`)
  const pointer = {
    url: siteLegUrl(vKey),
    version: String(version),
    versionCode: String(versionCode),
    size,
    sha256,
    publishedAt: new Date().toISOString(),
  }
  const pointerPath = join(dir, `${latestKey}.redirect.json`)
  writeFileSync(pointerPath, JSON.stringify(pointer, null, 2) + '\n')
  return { vKey, target, pointerPath, pointer }
}

/**
 * 公网自证:固定地址必须 302 到本次版本,且那条 Location 真的是 apk 字节。
 * 只读响应头不看正文(取完立刻 cancel,避免把 81MB 拖回来自己测自己)。
 * 判不出 ⇒ 抛错(整条发布按失败处理),不返回"大概没问题"。
 */
export async function verifySiteLegLive({
  latestKey = LATEST_KEY,
  latestUrl = siteLegUrl(latestKey),
  expectSize,
  expectVersionCode,
  ext = '.apk',
  contentTypeNeedle = 'vnd.android.package-archive',
  expectLabel = 'apk',
  fetchImpl = fetch,
  timeoutMs = 30000,
} = {}) {
  const signal = () => AbortSignal.timeout(timeoutMs)
  const r = await fetchImpl(latestUrl, { redirect: 'manual', signal: signal() })
  await r.body?.cancel().catch(() => {})
  if (r.status !== 302) throw new Error(`固定地址未按 302 应答: HTTP ${r.status} (${latestUrl})`)
  const loc = r.headers.get('location') || ''
  if (!loc.startsWith('https://')) throw new Error(`302 目标不是 https: ${loc || '(缺 Location)'}`)
  if (expectVersionCode && !loc.includes(`-${expectVersionCode}${ext}`))
    throw new Error(`固定地址仍指向旧包: ${loc}`)
  const f = await fetchImpl(loc, { headers: { range: 'bytes=0-0' }, signal: signal() })
  await f.body?.cancel().catch(() => {})
  const ct = f.headers.get('content-type') || ''
  if (f.status !== 200 && f.status !== 206)
    throw new Error(`版本副本公网取不到: HTTP ${f.status} (${loc})`)
  if (!ct.includes(contentTypeNeedle))
    throw new Error(
      `公网 Content-Type=${ct || '(空)'},不是 ${expectLabel} —— 多半落到占位图/缺文件`,
    )
  const cr = f.headers.get('content-range') || ''
  const remote = Number(cr.includes('/') ? cr.split('/')[1] : f.headers.get('content-length') || 0)
  if (expectSize && remote !== Number(expectSize))
    throw new Error(`公网回读大小不符: 本地 ${expectSize} / 公网 ${remote}`)
  return { location: loc, status: f.status, contentType: ct, size: remote }
}

/** APK 真实性下限:RN 发行包带 so 库,正常不低于几十 MB;5MB 足以挡住夹具/占位文件,又不误伤。 */
export const MIN_APK_BYTES = 5 * 1024 * 1024
const ZIP_LOCAL_MAGIC = Buffer.from([0x50, 0x4b, 0x03, 0x04])
const ZIP_EOCD_MAGIC = Buffer.from([0x50, 0x4b, 0x05, 0x06])

/**
 * 发布前 APK 真实性闸(2026-12-15 立)。只判「存在 + 回读大小」曾让 1024 字节假文件
 * 一路走进 CDN 并被 Cloudflare 边缘缓存 7 天;这里按 ZIP 结构判定,不猜格式:
 *   1) 字节数不低于 MIN_APK_BYTES;
 *   2) 文件头是 ZIP 本地文件头 PK\x03\x04;
 *   3) 尾部 64KB 内找得到 ZIP 中央目录结束标记 PK\x05\x06(排除截断)。
 * 只返回结论(不退出进程),CLI 主流程据此 exit 2;函数层保持可被单测直接调用。
 */
export function assertRealApk(apkPath) {
  const { size } = statSync(apkPath)
  if (size < MIN_APK_BYTES) {
    return {
      ok: false,
      reason: `文件只有 ${size} 字节,低于 APK 下限 ${MIN_APK_BYTES}(5MB) —— 不是真实安装包`,
    }
  }
  const fd = openSync(apkPath, 'r')
  try {
    const head = Buffer.alloc(4)
    readSync(fd, head, 0, 4, 0)
    if (!head.equals(ZIP_LOCAL_MAGIC)) {
      return {
        ok: false,
        reason: `文件头不是 ZIP 结构(PK\\x03\\x04),实际为 ${head.toString('hex')} —— 不是 APK`,
      }
    }
    const tailLen = Math.min(65536, size)
    const tail = Buffer.alloc(tailLen)
    readSync(fd, tail, 0, tailLen, size - tailLen)
    if (tail.indexOf(ZIP_EOCD_MAGIC) < 0) {
      return {
        ok: false,
        reason: '尾部 64KB 内没有 ZIP 中央目录结束标记(PK\\x05\\x06) —— 文件被截断或不是完整 APK',
      }
    }
    return { ok: true, reason: '' }
  } finally {
    closeSync(fd)
  }
}

/** 版本副本的 key:ihui-ai-<version>-<code>.apk(与历史手工命名保持一致;ext 供 .ipa 复用) */
export function versionKey(version, versionCode, { ext = 'apk' } = {}) {
  const v = String(version ?? '').trim()
  const c = String(versionCode ?? '').trim()
  if (!v || !c) throw new Error('versionKey: version 与 versionCode 都必须非空')
  return `ihui-ai-${v}-${c}.${ext}`
}

// =============================================================================
// 登记腿(Y-14 结构性根因:发布链必须把包登记进 app_versions,判据单源见头注)
// =============================================================================

/**
 * 从发布进程环境选登记腿:DATABASE_URL(db 腿)优先,其次 IHUI_ADMIN_TOKEN(api 腿)。
 * 只回凭据**名**;值仅用于传给登记器物自身的腿,永不进日志/告警正文(§5e:输出恒脱敏)。
 * env 两把皆空 ⇒ 点读仓内标准配置面 .env(守护/服务身份下 env 常残缺,2026-11-10 iOS 腿实测
 * 发布链跑到登记前一切正常、只缺这一把键;`.env` 是本仓既定凭据落点,§5d/§5f 同族手法)。
 * 值同样绝不进日志;文件缺失/无键 ⇒ 维持原"无凭据"结论,不猜不落绿。
 */
export function registerLegFromEnv(env = process.env, opts = {}) {
  const dbUrl = String(env.DATABASE_URL ?? '').trim()
  if (dbUrl) return { leg: 'db', credential: 'DATABASE_URL', value: dbUrl }
  const token = String(env.IHUI_ADMIN_TOKEN ?? '').trim()
  if (token) return { leg: 'api', credential: 'IHUI_ADMIN_TOKEN', value: token }
  // 测试面哨兵（2026-12-15，事故驱动）：显式 IHUI_DEVENV_ROOT = 测试/隔离面（生产主链从不设它，
  // 全仓只有测试与 prodCheckoutRoot 读它），此时**不许**读 .env 兜底 —— 否则夹具进程会拿到生产
  // DATABASE_URL 真写库（实测 11:24 旧版测试副本用夹具 0.0.9/26102816 把刚发布的 1.33.2 降级）。
  // 测试若想验 .env 兜底语义，显式传 opts.envFiles/readText 夹具（不经过本哨兵）。
  if (!opts.envFiles && String(env.IHUI_DEVENV_ROOT ?? '').trim()) {
    return { leg: null, credential: null, value: '' }
  }
  const read = opts.readText ?? ((p) => readFileSync(p, 'utf-8'))
  // 默认用真文件系统探存在;测试注入 readText 时直接让 read 自己抛(夹具不需同时伪造 exists)
  const has = opts.exists ?? (opts.readText ? () => true : existsSync)
  const files = opts.envFiles ?? [join(REPO, '.env'), join(REPO, 'apps', 'api', '.env')]
  for (const key of ['DATABASE_URL', 'IHUI_ADMIN_TOKEN']) {
    for (const f of files) {
      let v = ''
      try {
        if (!has(f)) continue
        const m = new RegExp(`^${key}=(.*)$`, 'm').exec(read(f))
        v = (m ? m[1] : '')
          .trim()
          .replace(/^"(.*)"$/, '$1')
          .replace(/^'(.*)'$/, '$1')
      } catch {
        continue
      }
      if (v)
        return { leg: key === 'DATABASE_URL' ? 'db' : 'api', credential: `${key}(.env)`, value: v }
    }
  }
  return { leg: null, credential: null, value: '' }
}

/** 唯一可复制整改命令:只含参数与 env 名,绝不含凭据值。 */
export function registerRemediationCommand({
  version,
  versionCode,
  latestKey = LATEST_KEY,
  platform,
  downloadUrl,
}) {
  const platArg = platform ? ` --platform ${platform}` : ''
  const url = downloadUrl || siteLegUrl(latestKey)
  return (
    'node scripts/register-app-version-latest.mjs --apply --via db --db-url "$DATABASE_URL"' +
    ` --version ${version} --build-number ${versionCode} --download-url ${url}${platArg}`
  )
}

/**
 * 站点腿落地后的登记动作。三态/校验/写后自证全部委托 register-app-version-latest.mjs
 * (buildPlan 只在它那一处实现,§0.6);本函数只做"选腿 + 调用 + 归一结论"。
 * 返回:
 *   {status:'registered'|'noop', leg, plan} —— 登记已落地 / 数据本就一致不写一字节
 *   {status:'unregistered', leg:null}      —— 两腿凭据皆无 ⇒ 调用方必须非零退出并喊人
 * 有凭据但执行失败 ⇒ throw(由 publishRegisterStep 归一为「包已发+登记失败+命令」的喊法)。
 * deps 仅供测试注入(openDb/applyViaDb/applyViaApi),生产路径全用登记器导出的真出口。
 */
export async function registerAppVersionAfterPublish({
  version,
  versionCode,
  platform = 'android',
  downloadUrl = siteLegUrl(LATEST_KEY),
  baseUrl = SITE_LEG.PublicBase,
  env = process.env,
  deps = {},
} = {}) {
  const buildNumber = Number(versionCode)
  const bad = validateDesired({ platform, version, buildNumber, downloadUrl })
  if (bad.length > 0) throw new Error(`登记参数不合规: ${bad.join('; ')}`)
  // registerLegOpts 只供测试把 .env 兜底夹具化(envFiles:[] 隔离生产配置面);生产不传,走默认两把 .env
  const sel = (deps.registerLegFromEnv ?? registerLegFromEnv)(env, deps.registerLegOpts ?? {})

  if (!sel.leg) return { status: 'unregistered', leg: null }
  const desired = { platform, version, buildNumber, downloadUrl }
  if (sel.leg === 'db') {
    const sql = (deps.openDb ?? openDbConnection)(sel.value)
    try {
      const r = await (deps.applyViaDb ?? applyViaDb)({ sql, ...desired, apply: true })
      return { status: r.wrote ? 'registered' : 'noop', leg: 'db', plan: r.plan }
    } finally {
      if (typeof sql?.end === 'function') {
        try {
          await sql.end({ timeout: 5 })
        } catch {
          /* 关连接失败不改变登记结论(登记器 main 同款收尾) */
        }
      }
    }
  }
  const r = await (deps.applyViaApi ?? applyViaApi)({
    baseUrl,
    token: sel.value,
    ...desired,
    apply: true,
  })
  return { status: r.wrote ? 'registered' : 'noop', leg: 'api', plan: r.plan }
}

/**
 * main 的登记步包装:成功打 ✓,「未登记 / 登记执行失败」都打点名缺什么 + 唯一可复制命令。
 * 返回 {ok:false,...} 时 main 必须以 1 退出——这条契约由镜像测试 W4/W8 钉住。
 */
export async function publishRegisterStep({
  version,
  versionCode,
  platform = 'android',
  latestKey = LATEST_KEY,
  downloadUrl,
  env = process.env,
  out = (m) => console.log(m),
  err = (m) => console.error(m),
  deps = {},
} = {}) {
  const cmd = registerRemediationCommand({
    version,
    versionCode,
    latestKey,
    downloadUrl,
    ...(platform === 'android' ? {} : { platform }),
  })
  let r
  try {
    r = await registerAppVersionAfterPublish({
      version,
      versionCode,
      platform,
      downloadUrl: downloadUrl || siteLegUrl(latestKey),
      env,
      deps,
    })
  } catch (e) {
    err(
      `[publish] ✗ app_versions 登记执行失败(站点腿已落地,禁止重发整包补登记): ${String(e?.message ?? e).slice(0, 300)}\n` +
        `          修好凭据/网络后只跑登记这一条(幂等):\n          ${cmd}`,
    )
    return { ok: false, status: 'register-error' }
  }
  if (r.status === 'unregistered') {
    err(
      `[publish] ✗ app_versions 未登记:站点腿已发布,但本进程既无 DATABASE_URL(db 腿)也无 IHUI_ADMIN_TOKEN(api 腿) ⇒\n` +
        `          App 内更新卡(GET /api/app-version/latest?platform=android)仍是空/旧,用户没有可点的下载按钮。\n` +
        `          备好任一凭据后,唯一整改命令(幂等,与发布链同一三态判据):\n          ${cmd}`,
    )
    return { ok: false, status: 'unregistered' }
  }
  out(
    `[publish] ✓ app_versions 登记${r.status === 'noop' ? '无需写(已是唯一 latest,noop)' : '已落地'} leg=${r.leg} plan=${r.plan.action}`,
  )
  return { ok: true, status: r.status, leg: r.leg, plan: r.plan }
}

function parseArgs(argv) {
  const out = { apk: '', version: '', versionCode: '', dryRun: false }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--apk') out.apk = argv[++i] ?? ''
    else if (a === '--version') out.version = argv[++i] ?? ''
    else if (a === '--version-code') out.versionCode = argv[++i] ?? ''
    else if (a === '--download-url') out.downloadUrl = argv[++i] ?? ''
    else if (a === '--dry-run') out.dryRun = true
    else if (a === '--force') out.force = true
    else if (a === '--help' || a === '-h') out.help = true
    else throw new Error(`未知参数: ${a}`)
  }
  return out
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  if (args.help) {
    console.log(
      '用法: node scripts/publish-mobile-apk.mjs --apk <path> --version <semver> --version-code <int> [--download-url <https 快腿地址>] [--dry-run] [--force 覆盖同名不同内容]',
    )
    return 0
  }
  if (!args.apk || !args.version || !args.versionCode) {
    console.error('未判定: --apk / --version / --version-code 三者都必填')
    return 2
  }
  if (!existsSync(args.apk)) {
    console.error(`未判定: APK 不存在 ${args.apk}`)
    return 2
  }
  // 2026-12-15 事故:只验「存在 + 回读大小」让 1024 字节假文件一路走进 CDN 并被边缘缓存 7 天。
  // 真实性闸放在 CLI 入口(函数层保持纯粹可测),不通过就既不落包也不登记。
  const real = assertRealApk(args.apk)
  if (!real.ok) {
    console.error(`未判定: --apk 不是可发布的真实安装包 ⇒ 拒绝落包与登记\n  - ${real.reason}`)
    return 2
  }
  // 做不出合法登记行的参数,要在落 85MB 包之前就地未判定(而不是站点腿翻完指针才发现登记不了)
  // 快腿地址(OSS 签名直链)必须与站点腿同样通过 validateDesired 的 https 判据;
  // 站点腿本身永远是兜底真相,快腿只是"用户点下载时优先走的那条"。
  const downloadUrl = args.downloadUrl || siteLegUrl(LATEST_KEY)
  const regBad = validateDesired({
    platform: 'android',
    version: args.version,
    buildNumber: Number(args.versionCode),
    downloadUrl,
  })
  if (regBad.length > 0) {
    console.error(
      '未判定: 发布参数做不出合法 app_versions 登记行 ⇒ 拒绝落包\n  - ' + regBad.join('\n  - '),
    )
    return 2
  }
  const size = statSync(args.apk).size
  const sha = await sha256File(args.apk)
  // 本机即生产形态(2026-12-15):先让线上行为自证(8801 的 302 落在本站),拿证才把 repo
  // 站点目录声明进 IHUI_SITE_CDN_DIR;探测不出就按原语义走 prod-checkout/未判定,不猜。
  const localCdnRoot = await probeLocalCdnRoot()
  const plan = localCdnRoot
    ? siteLegPlan({ env: { ...process.env, IHUI_SITE_CDN_DIR: localCdnRoot } })
    : siteLegPlan()
  if (!plan.chosen) {
    console.error('未判定: 站点 CDN 落点不存在 ⇒ 固定地址不会更新,拒绝把发布报成成功')
    console.error('  已试: ' + plan.candidates.map((c) => `${c.source}=${c.dir}`).join(' | '))
    console.error('  主仓影子目录不是线上 cdn-server 的 --root ⇒ 不选它(repo 仅作诊断点名)')
    return 2
  }
  const vKey = versionKey(args.version, args.versionCode)

  const sizeMB = (size / 1048576).toFixed(1)
  console.log(`[publish] ${args.apk} (${sizeMB} MB, sha256=${sha.slice(0, 16)}…)`)
  console.log(
    `[publish]   站点腿 ${vKey}  →  ${siteLegUrl(vKey)}  (落点 ${plan.chosen.dir}, 取自 ${plan.chosen.source})`,
  )
  console.log(
    `[publish]   站点腿固定地址指针 ${LATEST_KEY}.redirect.json → ${siteLegUrl(LATEST_KEY)}`,
  )

  if (args.dryRun) {
    const sel = registerLegFromEnv()
    console.log('[publish] --dry-run: 只打印计划,未落盘')
    console.log(
      sel.leg
        ? `[publish]   --dry-run: app_versions 登记腿 = ${sel.leg}(凭据 ${sel.credential} 在位,正式发布后才执行)`
        : '[publish]   --dry-run: app_versions 登记凭据缺失(DATABASE_URL / IHUI_ADMIN_TOKEN 皆无)⇒ 正式发布时站点腿落地后仍会以 1 退出喊人,更新卡不会自己变绿',
    )
    return 0
  }

  // 2026-12-29 根治:在翻 latest 指针与登记 app_versions 之前,先证明这版 npm 国内镜像包已就绪
  // 且与本地安装包一致。只发站点腿会让客户端第一优先下载腿(1.42.x 起)空转,用户看到更新窗口却下不动。
  const npmLeg = await verifyNpmMirrorLeg({
    version: args.version,
    versionCode: args.versionCode,
    expectedSize: size,
    apkPath: args.apk,
  })
  if (!npmLeg.ok) {
    console.error('[publish] ✗ npm 国内镜像腿未通过校验 ⇒ 拒绝翻 latest 指针与登记 app_versions')
    console.error(`[publish]   镜像地址: ${npmLeg.url}`)
    console.error(`[publish]   失败原因: ${npmLeg.reason}`)
    console.error(
      `[publish]   整改命令: node scripts/publish-mobile-apk-npm.mjs --apk "${args.apk}" --version ${args.version} --version-code ${args.versionCode}`,
    )
    return 2
  }
  console.log(`[publish] ✓ npm 国内镜像腿已就绪且与本地包一致 (${npmLeg.url})`)

  // 版本名先落盘,指针最后翻(顺序反了等于把用户 302 到一个还不存在的文件)
  const site = publishSiteLeg({
    apk: args.apk,
    dir: plan.chosen.dir,
    version: args.version,
    versionCode: args.versionCode,
    sha256: sha,
    size,
    force: args.force === true,
  })
  console.log(
    `[publish] ✓ 站点腿 ${site.vKey} (${(statSync(site.target).size / 1048576).toFixed(1)} MB, 回读一致)`,
  )
  console.log(`[publish] ✓ 指针已翻 → ${site.pointer.url}`)

  // 翻指针后必须重写逐文件清单(2026-12-06 立;与 publish-mobile-ipa.mjs 同因):
  // update-files.json 记录 redirect 的 sha256,指针一翻内容就变;停在旧的会让部署环 prebuild
  // 的逐文件自校验报 sha256_mismatch 并中止发布。APK/IPA 共用同一份清单,两条发布腿都必须收口。
  try {
    const { writeUpdateFileManifest } = await import('./update-file-manifest.mjs')
    await writeUpdateFileManifest(plan.chosen.dir)
    console.log('[publish] ✓ 逐文件清单已重写(update-files.json)')
  } catch (e) {
    console.log(`[publish] WARN 逐文件清单重写失败(不阻断发布,部署环会重算): ${e?.message ?? e}`)
  }

  // 发版即回收历史安装包(2027-01-01 李总定规:「谁会安历史包」—— 下载目录只留当前这一版):
  // 官方 CI→生产中继链此前从不回收(只有本地 build 脚本调过,且在另一条路),iOS ipa 更是从没清过。
  // 与 CLI/本地构建同一实现(prune-mobile-apk.mjs),APK/IPA 各按自己的 302 指针只留当前版。
  try {
    const { pruneMobileDownloads } = await import('./prune-mobile-apk.mjs')
    const pr = await pruneMobileDownloads({ dir: plan.chosen.dir })
    if (pr.ok) {
      console.log(
        `[publish] ✓ 历史安装包已回收:删 ${pr.removed.length} 个 / 回收 ${pr.freedMB} MB,现留 ${pr.keep.join(', ') || '(无)'}`,
      )
    } else {
      console.log(
        `[publish] WARN 历史安装包回收未判定(不改发布结果,一个文件都没删): ${pr.undetermined}`,
      )
    }
  } catch (e) {
    console.log(`[publish] WARN 历史安装包回收失败(不阻断发布): ${e?.message ?? e}`)
  }

  // 公网自证分两种结局,口径必须分开(2026-12-18 李总投诉"每次构建都报失败"后收口):
  // ① 固定地址能正常 302、只是还指向旧版本 ⇒ 生产腿尚未同步,是"发布→部署"的先后顺序问题,
  //    包本身与本地指针都已回读一致,不能把整次构建判成失败(否则真故障被噪音淹没);
  // ② 302 丢了 / 不是 https / 拿不到版本副本 / 内容类型不对 ⇒ 真故障,照旧 1 退出喊人。
  let live = null
  try {
    live = await verifySiteLegLive({ expectSize: size, expectVersionCode: args.versionCode })
  } catch (e) {
    const msg = String(e?.message ?? e)
    if (!msg.startsWith('固定地址仍指向旧包')) throw e
    console.log(`[publish] WARN 生产腿待同步 —— ${msg}`)
    console.log('[publish]   本地站点腿与固定地址指针已回读一致;生产机同步该文件后固定地址即生效。')
    console.log(
      `[publish]   复验: curl -sI ${siteLegUrl(LATEST_KEY)} | findstr /i location  (应含 ${vKey})`,
    )
  }
  if (live) {
    console.log(
      `[publish] ✓ 公网自证 HTTP ${live.status} content-range 大小 ${live.size} → ${live.location}`,
    )
  }

  // 登记步(Y-14):没有它,发布链就是"只推包、从不登记"——手工补一次,下次发布照样空。
  const step = await publishRegisterStep({
    version: args.version,
    versionCode: args.versionCode,
    downloadUrl,
  })
  if (!step.ok) return 1

  console.log(`\n下载地址(固定): ${siteLegUrl(LATEST_KEY)}`)
  console.log(`本次版本副本: ${siteLegUrl(vKey)}`)
  if (downloadUrl !== siteLegUrl(LATEST_KEY))
    console.log(`快腿(已登记为 App 内下载地址): ${downloadUrl}`)
  console.log(`SHA256: ${sha}`)
  return 0
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  main()
    .then((code) => {
      process.exitCode = code
    })
    .catch((e) => {
      console.error(`❌ ${e?.message ?? e}`)
      process.exitCode = 1
    })
}

export const __test__ = {
  versionKey,
  siteLegUrl,
  npmMirrorTarballUrl,
  verifyNpmMirrorLeg,
  NPM_MIRROR_APK_TAR_OFFSET,
  siteLegPlan,
  publishSiteLeg,
  verifySiteLegLive,
  sha256File,
  assertRealApk,
  MIN_APK_BYTES,
  SITE_LEG,
  LATEST_KEY,
  // 登记腿(Y-14;判据本体在 register-app-version-latest.mjs,这里只是接线出口)
  registerLegFromEnv,
  registerRemediationCommand,
  registerAppVersionAfterPublish,
  publishRegisterStep,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
