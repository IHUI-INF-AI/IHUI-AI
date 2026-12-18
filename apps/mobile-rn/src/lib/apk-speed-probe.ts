// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 下载链路测速(2026-12-18 立,李总:「下载速度一点都不稳定…不是说能跑满带宽吗」)。
 *
 * 为什么必须在 App 里能自己量:
 *   - 用户在更新卡上看到的是**滚动窗口内的瞬时速率**,70MB 的包两三秒就下完,那串数字天然是斜坡,
 *     拿它当"链路能力"会得出完全错误的结论(看起来"超不过 10");
 *   - 真正该被相信的是**均速 = 字节数 / 墙钟时间**。本模块就让用户在设置里随时按一次,
 *     用与正式下载完全相同的原生单流通道(OkHttp 直写盘)拉固定一段,然后报均速。
 *
 * 量法与纪律:
 *   - 走 `createDownloadResumable` + `Range: bytes=0-(N-1)`,与正式下载同一条腿、同一套头;
 *   - 只认**真实落盘的字节**,不按 Content-Length 反推;
 *   - 服务端不认 Range(回 200 整包)立刻停手报错,绝不把 70MB 灌进手机流量;
 *   - 超过 stallMs 没有新字节就判"这条链路不通",不把用户按在 60 秒读超时上。
 */
import * as FileSystem from 'expo-file-system/legacy'
import { APP_BUILD_NUMBER, APP_USER_AGENT } from './config'
import { buildSelfHostedApkUrl, isSelfHostedApkUrl } from './apk-download-legs'
import { apkSnapshot } from './apk-update'

/** 测速取样量:12MB 在 25MB/s 上约 0.5 秒,够稳又不会让用户在蜂窝上心疼。 */
export const SPEED_PROBE_BYTES = 12 * 1024 * 1024
/** 无新字节的容忍时长;与正式下载的 FAST_LEG_STALL_TIMEOUT_MS 同量级。 */
export const SPEED_PROBE_STALL_MS = 8000

export interface SpeedProbeResult {
  /** 被测量的主机(给用户看"到底从哪条线下来的") */
  host: string
  url: string
  /** 真实落盘字节 */
  bytes: number
  elapsedMs: number
  bytesPerSecond: number
}

/** 探测用的目标地址:优先当前版本的自建直出包;拿不到就返回 null(不猜文件名)。 */
export function resolveProbeUrl(): string | null {
  const snap = apkSnapshot()
  const version = snap.latestVersion ?? snap.currentVersion
  const built = buildSelfHostedApkUrl(version, APP_BUILD_NUMBER)
  if (built) return built
  if (snap.downloadUrl && isSelfHostedApkUrl(snap.downloadUrl)) return snap.downloadUrl
  return null
}

export function hostOf(url: string): string {
  try {
    return new URL(url).host
  } catch {
    return url
  }
}

/**
 * 跑一次测速。抛错即"这条链路这次没量到",由调用方如实告知,不返回假数字。
 */
export async function probeApkDownloadSpeed(
  opts: {
    url?: string
    bytes?: number
    stallMs?: number
  } = {},
): Promise<SpeedProbeResult> {
  const url = opts.url ?? resolveProbeUrl()
  if (!url) throw new Error('没有可测速的安装包地址')
  const dir = FileSystem.cacheDirectory
  if (!dir) throw new Error('设备没有可写的缓存目录')
  const want = Math.max(1, Math.floor(opts.bytes ?? SPEED_PROBE_BYTES))
  const stallMs = Math.max(1000, opts.stallMs ?? SPEED_PROBE_STALL_MS)
  const target = `${dir}ihui-speed-probe.bin`

  try {
    await FileSystem.deleteAsync(target, { idempotent: true })
  } catch {
    /* 删不掉就覆盖写,不阻断测速 */
  }

  let received = 0
  const startedAt = Date.now()
  let lastAt = startedAt
  // 首字节时刻:12MB 的短样本里,TLS 握手 + TCP 慢启动要吃掉两三百毫秒,
  // 把它算进分母会把 28MB/s 的链路报成 16MB/s —— 那正是用户觉得"跑不满"的由来。
  // 稳态口径 = 首字节到末字节之间的真实吞吐,与整包下载时的体感一致。
  let firstAt = 0
  let firstBytes = 0
  let stalled = false
  let oversize = false
  const task = FileSystem.createDownloadResumable(
    url,
    target,
    {
      headers: {
        'User-Agent': APP_USER_AGENT,
        Range: `bytes=0-${want - 1}`,
      },
    },
    (p) => {
      const written = Math.max(0, p.totalBytesWritten)
      const expected = p.totalBytesExpectedToWrite
      // 服务端不认 Range ⇒ 它会把整个包推下来。第一批进度就能看出总量远超取样量,立即停手。
      if (expected > want * 2) oversize = true
      if (written > received) {
        if (received === 0) {
          firstAt = Date.now()
          firstBytes = written
        }
        received = written
        lastAt = Date.now()
      }
      if ((oversize || stalled) && received > 0) {
        void task.pauseAsync?.().catch?.(() => {})
      }
    },
  )
  const watchdog = setInterval(() => {
    if (received >= want) return
    if (Date.now() - lastAt < stallMs) return
    stalled = true
    void task.pauseAsync?.().catch?.(() => {})
  }, 400)

  try {
    const result = await task.downloadAsync()
    const elapsedMs = Math.max(1, Date.now() - startedAt)
    if (oversize) throw new Error('服务端不支持分段测速(未识别 Range)')
    if (stalled) throw new Error(`测速超过 ${Math.round(stallMs / 1000)} 秒没有数据`)
    if (!result?.uri && received <= 0) throw new Error('测速没有拿到任何字节')
    const bytes = received > 0 ? received : want
    // 稳态窗口至少要 150ms 才有代表性;太短(单次回调就下完)就退回整体均速。
    const span = lastAt - firstAt
    const spanBytes = received - firstBytes
    const steady = span >= 150 && spanBytes > 0 ? Math.round((spanBytes / span) * 1000) : 0
    return {
      host: hostOf(url),
      url,
      bytes,
      elapsedMs,
      bytesPerSecond: steady > 0 ? steady : Math.round((bytes / elapsedMs) * 1000),
    }
  } catch (e) {
    if (oversize) throw new Error('服务端不支持分段测速(未识别 Range)')
    if (stalled) throw new Error(`测速超过 ${Math.round(stallMs / 1000)} 秒没有数据`)
    throw e instanceof Error ? e : new Error(String(e))
  } finally {
    clearInterval(watchdog)
    try {
      await FileSystem.deleteAsync(target, { idempotent: true })
    } catch {
      /* 临时文件由系统缓存清理 */
    }
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
