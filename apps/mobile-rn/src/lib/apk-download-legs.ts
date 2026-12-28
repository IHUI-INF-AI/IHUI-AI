// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// i18n-content-exempt-file: 多语言常量数据定义(label/title/description等选项值,内容体系定为中文单语,产品决策2026-11-15) until 2027-05-31

/**
 * APK 下载腿选择(2026-11-04 立)。
 *
 * 现场(手机 2411DRN47C,干净网络,无代理):
 *   `www.aizhs.top/downloads/mobile/ihui-ai-latest.apk` 的 302 落到带版本号副本,
 *   响应头 `Server: cloudflare` / `CF-RAY: …-LAX` / `cf-cache-status: EXPIRED` —— 国内腿
 *   在 DNS/CDN 上没生效,唯一活着的入口是 Cloudflare 洛杉矶。跟随 302 取 512KB,25s 只
 *   收到 262144B(≈10KB/s),手机侧 30s 直接 0 字节超时。同一台手机打 Gitee API 是
 *   `200 / ttfb 0.32s / 180.76.199.13`。
 *
 * 仓库里「国内走国内网络」的设定本来就有:`apps/web/src/lib/desktop-download-leg.ts`
 * 按访客地域分腿(CN → Gitee),`desktop-feed-live.ts` 用 Content-Length 做 Gitee 字节对账。
 * **缺的只是应用内 APK 更新没接这条腿** —— 它只拿服务端下发的单条 `downloadUrl`。
 *
 * 这里不复刻「按 IP 猜地域」:RN 客户端没有 `cf-ipcountry`,猜错会把国内用户静默推去
 * 更慢的腿(与桌面端那句「没信号 ⇒ 保持现状」同源纪律)。改为**实测竞速**:
 *   1. 对服务端主腿与 Gitee 国内腿并发发一条 256KB 的 `Range` 探针,**真把字节读回来**;
 *      HEAD 不够 —— 主腿的 HEAD 可以 1.5s 就回,真正的病是大文件吞吐,不是 TTFB。
 *   2. 8s 内没读回来 ⇒ 该腿淘汰(现网主腿正是这一型);
 *   3. 两条都量到 `Content-Range` 总长时**必须相等**才允许选国内腿 —— 桌面端
 *      「同名附件冒名旧包 ⇒ 下载成功但验签必失败」的教训,不能在这里重演;
 *   4. 只有国内腿可用 ⇒ 如实记「单边降级」,不静默、也不假装对过账;
 *   5. 全灭 / 任何异常 ⇒ **保持服务端主腿**。失败方向恒为「不多要权限、不猜」。
 *
 * 为什么探针用 XHR 而不是 fetch:RN 的 XHR + `responseType='arraybuffer'` 在本仓
 * `ranged-download.ts` 已真机验过能稳定拿到 `Content-Range`;而服务端若不认 Range
 * 退回 200 全文,XHR 的 timeout 会直接把这条腿淘汰,不会把 85MB 拉进 JS 堆。
 */

import { toUserFriendlyMessage } from '@ihui/shared/utils/error-messages'
export type ApkLegId = 'site' | 'cn'

interface ApkLeg {
  id: ApkLegId
  url: string
}

/** 国内腿固定 tag:发布脚本每次替换同名附件,URL 恒定(与站点腿 latest 指针同形)。 */
const APK_CN_LEG_TAG = 'mobile-apk-latest'
const APK_CN_LEG_ASSET = 'ihui-ai-latest.apk'
/** 固定 tag 下所有附件共用的直链前缀(单文件腿与多分片清单都挂在它下面)。 */
const APK_CN_LEG_BASE = `https://gitee.com/JLSLSSZWHYXGS_0/ihui-apk-leg/releases/download/${APK_CN_LEG_TAG}`
export const APK_CN_LEG_URL = `${APK_CN_LEG_BASE}/${APK_CN_LEG_ASSET}`
/**
 * 多分片清单的固定附件名(2026-11-05 立)。
 * 单文件腿仍是同 tag 下的整包;清单只描述"这次这个包切成了哪几份",分片名由清单自带,
 * 客户端不构造名字 ⇒ 发版换份数/切法都不需要改客户端。
 * ⚠️ 与 scripts/publish-mobile-apk-gitee.py 的 PARTS_MANIFEST_ASSET 逐字一致(发布侧写、客户端读)。
 */
const APK_PARTS_MANIFEST_ASSET = 'ihui-ai-parts.json'
/**
 * 多分片下载走 Gitee 仓库 raw 直链(2026-12-23 实测):release 附件域 foruda 单 IP 会被压到
 * ~0.7MB/s,同仓 raw 域 16 路并发可达 ~17MB/s,且 raw 直链无二次跳转(TTFB ~0.2s)。
 * 客户端只读这份清单;发布侧同时把最新清单与当版后缀分片写到仓库 master(旧 release 腿保留给老版本)。
 */
const APK_PARTS_RAW_BASE = 'https://raw.giteeusercontent.com/JLSLSSZWHYXGS_0/ihui-apk-leg/raw/master'
export const APK_PARTS_MANIFEST_URL = `${APK_PARTS_RAW_BASE}/${APK_PARTS_MANIFEST_ASSET}`

/**
 * 零成本国内自建直出源(2026-12-18 立):生产服务器自带的 cdn-server 直接托管
 * `deploy/server-root/downloads/mobile/` 下的版本化 APK,支持 Range 分片、7 天缓存头。
 * 2026-12-23 根治:必须写死国内直连边缘,不再随 API/Web 直连基址 env 推导 ——
 * 一旦构建环境把 DIRECT_WEB 指到 www.aizhs.top,快腿会被悄悄漂到 Cloudflare 慢腿
 * (端内下载从 ~15MB/s 掉到 <1MB/s),而 APK 下载源只有 fast.aizhs.top:8443 这一处。
 */
export const APK_SELF_HOSTED_ORIGIN = 'https://fast.aizhs.top:8443'

/** 域名白名单,与 desktop-download-leg.ts 的 RELEASE_TARGET_ALLOWED_ORIGINS 同源纪律。 */
const APK_LEG_ALLOWED_ORIGINS: readonly string[] = [
  // 2026-11-06: 快腿 = 阿里云 OSS 北京节点(CNAME apk.aizhs.top,签名直链)。
  // 实测单流 38–48MB/s,而站点腿(EdgeOne)单流 0.28MB/s、12 路并发封顶 3.87MB/s。
  // 服务端 latest 的 downloadUrl 指向它;Gitee 仍是国内兜底腿。
  'https://apk.aizhs.top',
  'https://www.aizhs.top',
  // 生产服务器自建直出(零成本、支持 Range 多连接)。
  APK_SELF_HOSTED_ORIGIN,
  'https://gitee.com',
  'https://github.com',
  'https://objects.githubusercontent.com',
]

/** 官网签名 APK 的体积下限,与 scripts/data/mobile-download-leg.json 的 minApkBytes 同源。 */
export const APK_MIN_BYTES = 50 * 1024 * 1024
/** 探针片:256KB 足够让慢腿暴露吞吐,又不会把首片拖成几分钟。 */
export const APK_PROBE_BYTES = 256 * 1024
/** 单腿探针上限:现网跨境主腿 8s 内拿不回 256KB,正好被淘汰。 */
const DEFAULT_LEG_PROBE_TIMEOUT_MS = 8000

export function isAllowedLegUrl(raw: string): boolean {
  try {
    const u = new URL(String(raw ?? ''))
    return u.protocol === 'https:' && APK_LEG_ALLOWED_ORIGINS.includes(u.origin)
  } catch {
    return false
  }
}

/**
 * 由版本号 + 构建号拼出生产自建边缘的版本化 APK 直链。
 * 拿不到合规的版本号/构建号 ⇒ 返回 null(由调用方继续用服务端下发地址,不猜文件名)。
 */
export function buildSelfHostedApkUrl(
  version: string | null | undefined,
  buildNumber: number | string | null | undefined,
): string | null {
  const v = String(version ?? '').trim()
  const b = String(buildNumber ?? '').trim()
  if (!/^\d+\.\d+\.\d+$/.test(v) || !/^[1-9]\d*$/.test(b)) return null
  return `${APK_SELF_HOSTED_ORIGIN}/downloads/mobile/ihui-ai-${v}-${b}.apk`
}

function parseSelfHostedHttpsUrl(raw: string): URL | null {
  try {
    const u = new URL(String(raw ?? ''))
    return u.protocol === 'https:' && u.origin === APK_SELF_HOSTED_ORIGIN ? u : null
  } catch {
    return null
  }
}

/** 是否属于生产自建边缘的版本化 APK 直链(下载时据此走原生单流直写盘,不进 Gitee 慢腿)。 */
export function isSelfHostedApkUrl(raw: string): boolean {
  const u = parseSelfHostedHttpsUrl(raw)
  return !!u && u.pathname.startsWith('/downloads/mobile/') && u.pathname.endsWith('.apk')
}

/**
 * 自建边缘的 APK 获取入口:版本化直链,或服务端跳板 `/api/app-version/download/latest`。
 * 后者不带 Range 时 302 到数据库登记地址(正常即 fast 固定指针),同样应走原生单流,
 * 避免旧客户端/缺构建号时被分片清单拖进 Gitee 慢腿。
 */
export function isSelfHostedApkDownloadUrl(raw: string): boolean {
  const u = parseSelfHostedHttpsUrl(raw)
  if (!u) return false
  if (u.pathname === '/api/app-version/download/latest') return true
  return u.pathname.startsWith('/downloads/mobile/') && u.pathname.endsWith('.apk')
}

/**
 * 候选腿：只有服务端下发的那一条（apk.aizhs.top 或自建边缘直链）。
 * 2026-12-07 收敛：国内分片腿、站点腿全部退役 —— 对外只保留一个下载地址，
 * 速度靠同一条地址上的多连接并行拉满，不再让客户端做多腿探测与竞速。
 */
export function buildLegCandidates(primaryUrl: string): ApkLeg[] {
  if (!isAllowedLegUrl(primaryUrl)) return []
  return [{ id: 'site', url: primaryUrl }]
}

/**
 * `bytes 0-262143/84915649` → 84915649。
 * 没有 Content-Range 时才允许退到 Content-Length —— Gitee Release 不认 Range(实测 200 整包,
 * 没有 Content-Range),总量只能取它;此前的"绝不猜"针对的是未跟随 302 时的跳转体长度,
 * 而探针的 XHR 已跟随到最终资源,status=200 的 Content-Length 就是资源长度。
 * Content-Range 存在但读不懂 ⇒ 仍然返回 null,不拿分片长度冒充总量。
 */
export function parseProbeTotal(
  contentRange: string | null,
  contentLength: string | null = null,
): number | null {
  const rawRange = String(contentRange ?? '').trim()
  if (rawRange) {
    const m = /\/\s*(\d+)\s*$/.exec(rawRange)
    if (!m) return null
    const n = Number(m[1])
    return Number.isFinite(n) && n > 0 ? n : null
  }
  const rawLength = String(contentLength ?? '').trim()
  if (!/^\d+$/.test(rawLength)) return null
  const n = Number(rawLength)
  return Number.isFinite(n) && n > 0 ? n : null
}

export interface LegProbe {
  id: ApkLegId
  url: string
  status: number
  /** 包的总字节数(来自 Content-Range 的 /total,不是这一片的长度) */
  totalBytes: number | null
  /** 探针真读回来的字节数;0 表示没到货 */
  receivedBytes: number
  elapsedMs: number
  error: string | null
}

interface LegChoice {
  url: string
  leg: ApkLegId
  reason: string
  /** 是否真的跑过探针;主腿不合法 / 只有一条腿时为 false */
  probed: boolean
}

/**
 * 纯判据:选腿。任何"量不到"都不折算成绿。
 * 体积对账只在两条腿都量到时做;主腿量不到而国内腿可用时,允许单边降级但如实记原因。
 */
export function pickLeg(probes: LegProbe[], primaryUrl: string): LegChoice {
  const usable = (probes || []).filter(
    (p) =>
      (p.status === 200 || p.status === 206) &&
      p.receivedBytes > 0 &&
      p.totalBytes !== null &&
      p.totalBytes >= APK_MIN_BYTES &&
      !p.error,
  )
  if (usable.length === 0) {
    return {
      url: primaryUrl,
      leg: 'site',
      reason: '所有腿探针都不可用(超时/非 200-206/体积量不到)⇒ 保持服务端主腿',
      probed: true,
    }
  }

  const site = usable.find((p) => p.id === 'site') ?? null
  const cn = usable.find((p) => p.id === 'cn') ?? null
  let eligible = usable
  let note = ''
  if (site && cn) {
    if (site.totalBytes !== cn.totalBytes) {
      // 冒名旧包防线:两条腿不是同一枚包 ⇒ 国内腿再快也不许用。
      eligible = [site]
      note = ` · 体积对账 different(${site.totalBytes}/${cn.totalBytes}) ⇒ 只用权威腿`
    } else {
      note = ` · 体积对账 same(${site.totalBytes})`
    }
  } else if (cn && !site) {
    note = ' · 主腿量不到 ⇒ 单边降级到国内腿(如实记录,不假装对过账)'
  }

  const fastest = eligible.reduce((a, b) => (b.elapsedMs < a.elapsedMs ? b : a))
  return {
    url: fastest.url,
    leg: fastest.id,
    reason: `${fastest.id} 探针 ${fastest.elapsedMs}ms 最快${note}`,
    probed: true,
  }
}

export type LegProbeTransport = (
  leg: ApkLeg,
  timeoutMs: number,
) => Promise<Omit<LegProbe, 'id' | 'url'>>

/**
 * 默认探针:RN XHR + arraybuffer,真读到 256KB 就撤单。
 * 两条腿的形态都要量:
 *   - 认 Range 的腿 ⇒ 206 + Content-Range,onload 后按整片结算;
 *   - 不认 Range 的腿(Gitee Release 实测如此)⇒ 200 整包,没有 Content-Range,
 *     靠 onprogress 数真实到货字节,到 256KB 主动 abort,总量取最终资源的 Content-Length。
 * 不 abort 的话,85MB 会整包进 JS 堆 —— 探针不该比下载本身更重。
 */
const xhrLegProbe: LegProbeTransport = (leg, timeoutMs) =>
  new Promise((resolve) => {
    const started = Date.now()
    let settled = false
    let progressBytes = 0
    let probeAborted = false
    let seenStatus = 0
    const finish = (out: Omit<LegProbe, 'id' | 'url'>) => {
      if (settled) return
      settled = true
      resolve({ ...out, elapsedMs: Math.max(0, Date.now() - started) })
    }
    let xhr: XMLHttpRequest
    try {
      xhr = new XMLHttpRequest()
    } catch (e) {
      finish({
        status: 0,
        totalBytes: null,
        receivedBytes: 0,
        elapsedMs: 0,
        error: String(e),
      })
      return
    }
    /** 头只在 readyState>=2 后可见;abort/timeout 路径上读不到就退回 null,不猜。 */
    const readTotal = (): number | null => {
      try {
        return parseProbeTotal(
          xhr.getResponseHeader('Content-Range'),
          xhr.getResponseHeader('Content-Length'),
        )
      } catch {
        return null
      }
    }
    xhr.responseType = 'arraybuffer'
    xhr.timeout = timeoutMs
    xhr.onprogress = (e) => {
      const loaded = Number(e?.loaded)
      if (Number.isFinite(loaded) && loaded > progressBytes) progressBytes = loaded
      if (xhr.status) seenStatus = xhr.status
      if (!probeAborted && progressBytes >= APK_PROBE_BYTES) {
        probeAborted = true
        try {
          xhr.abort()
        } catch {
          /* abort 失败就让 onload/timeout 收尾,不在这里结算 */
        }
      }
    }
    xhr.onload = () => {
      const body = xhr.response
      const received = body instanceof ArrayBuffer ? body.byteLength : progressBytes
      finish({
        status: xhr.status,
        totalBytes: readTotal(),
        receivedBytes: received,
        elapsedMs: 0,
        error: null,
      })
    }
    xhr.onabort = () =>
      finish({
        status: xhr.status || seenStatus || (probeAborted ? 200 : 0),
        totalBytes: readTotal(),
        receivedBytes: progressBytes,
        elapsedMs: 0,
        error: probeAborted ? null : 'XHR abort',
      })
    xhr.onerror = () =>
      finish({
        status: 0,
        totalBytes: null,
        receivedBytes: 0,
        elapsedMs: 0,
        error: 'XHR onerror',
      })
    xhr.ontimeout = () => {
      // 已经真读到字节、且总量可读 ⇒ 如实按"慢腿"结算,让 pickLeg 用实测吞吐比;
      // 一个字节都没到 ⇒ 仍按超时淘汰。
      const totalBytes = readTotal()
      if (progressBytes > 0 && totalBytes !== null) {
        finish({
          status: xhr.status || seenStatus || 200,
          totalBytes,
          receivedBytes: progressBytes,
          elapsedMs: 0,
          error: null,
        })
        return
      }
      finish({
        status: 0,
        totalBytes: null,
        receivedBytes: 0,
        elapsedMs: 0,
        error: `探针 ${timeoutMs}ms 超时`,
      })
    }
    try {
      xhr.open('GET', leg.url, true)
      xhr.setRequestHeader('Range', `bytes=0-${APK_PROBE_BYTES - 1}`)
      xhr.send()
    } catch (e) {
      finish({
        status: 0,
        totalBytes: null,
        receivedBytes: 0,
        elapsedMs: 0,
        error: String(e),
      })
    }
  })

interface ResolveLegOptions {
  timeoutMs?: number
  /** 测试注入点;生产省略走 xhrLegProbe */
  transport?: LegProbeTransport
}

/**
 * 选腿入口。**永不抛**:探测层任何异常都吞掉并回退服务端主腿,
 * 让"选腿"这件事没有能力把更新入口弄坏。
 */
export async function resolveApkDownloadUrl(
  primaryUrl: string,
  opts: ResolveLegOptions = {},
): Promise<LegChoice> {
  const legs = buildLegCandidates(primaryUrl)
  const fallback: LegChoice = {
    url: primaryUrl,
    leg: legs[0]?.id ?? 'site',
    reason: '主腿不在允许域 / 只有一条腿 ⇒ 不探测,保持服务端主腿',
    probed: false,
  }
  if (legs.length < 2) return fallback
  const timeoutMs = Math.max(1000, opts.timeoutMs ?? DEFAULT_LEG_PROBE_TIMEOUT_MS)
  const transport = opts.transport ?? xhrLegProbe
  try {
    const results = await Promise.all(
      legs.map(async (leg) => {
        try {
          const out = await transport(leg, timeoutMs)
          return { id: leg.id, url: leg.url, ...out }
        } catch (e) {
          return {
            id: leg.id,
            url: leg.url,
            status: 0,
            totalBytes: null,
            receivedBytes: 0,
            elapsedMs: timeoutMs,
            error: toUserFriendlyMessage(e),
          } satisfies LegProbe
        }
      }),
    )
    return pickLeg(results, primaryUrl)
  } catch {
    return fallback
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
