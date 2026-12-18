// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 小程序端网络状态单例(2026-12-06 立)。
 *
 * 立因:RN/Web 的连通性提示已是"顶部滑下浮层",小程序此前只有微信原生 toast
 * (2 秒自动消失、只有断网一句、没有慢网档)。本文件补齐能力,判据一行不抄 ——
 * 档位/阈值/横幅映射全部来自 `@ihui/shared/utils/connectivity`(与 RN/Web 同一份)。
 *
 * 只做三件事:
 * ① 用 Taro.request 计时探测(端上"怎么探"的唯一形态,任何 statusCode 都算应答);
 * ② 模块单例广播 —— 小程序每个页面各挂一个 ThemeRoot,若各自探测会重复打请求;
 * ③ 非 online 档 10s 复探,网络回来自动解除(与 web 端同档,不靠用户手动刷新)。
 */
import Taro from '@tarojs/taro'
import {
  bannerKindFor,
  createConnectivityTracker,
  DEFAULT_CONNECTIVITY_THRESHOLDS,
  type ConnectivityBannerKind,
  type ConnectivityReason,
  type ConnectivitySnapshot,
  type ProbeRound,
  type ProbeSample,
} from '@ihui/shared/utils/connectivity'

import { BASE_URL } from '@/utils/api-config'

const PROBE_TIMEOUT_MS = 6_000
const INTERVAL_MS = 30_000
const RETRY_INTERVAL_MS = 10_000

const tracker = createConnectivityTracker(DEFAULT_CONNECTIVITY_THRESHOLDS)

let snapshot: ConnectivitySnapshot = tracker.peek()
let banner: ConnectivityBannerKind = bannerKindFor(snapshot)
let version = 0
let timer: ReturnType<typeof setTimeout> | null = null
let inFlight = false
let subscribers = 0
const listeners = new Set<() => void>()

/** 单个探测目标:拿到任何 HTTP 状态码都算"传输路径存在",健康度不是本判据的事实面。 */
async function probeOnce(target: string): Promise<ProbeSample> {
  const started = Date.now()
  try {
    const res = await Taro.request({ url: target, method: 'GET', timeout: PROBE_TIMEOUT_MS })
    return {
      target,
      kind: 'response',
      httpStatus: res.statusCode,
      latencyMs: Date.now() - started,
    }
  } catch (error) {
    const errMsg = String((error as { errMsg?: string } | undefined)?.errMsg ?? error)
    return /timeout/i.test(errMsg)
      ? { target, kind: 'timeout', latencyMs: Date.now() - started }
      : { target, kind: 'unreachable', detail: errMsg }
  }
}

/** 一轮探测:设备信号取系统网络类型,目标取 API 健康检查(BASE_URL 已含 /api)。 */
async function probeRound(): Promise<ProbeRound> {
  let deviceSignal: ProbeRound['deviceSignal'] = 'unknown'
  try {
    const net = await Taro.getNetworkType()
    deviceSignal = net.networkType === 'none' ? 'offline' : net.networkType ? 'online' : 'unknown'
  } catch {
    deviceSignal = 'unknown'
  }
  const sample = await probeOnce(`${BASE_URL}/health`)
  return { deviceSignal, samples: [sample] }
}

function schedule(): void {
  if (subscribers === 0) return
  if (timer) clearTimeout(timer)
  const delay = snapshot.status === 'online' ? INTERVAL_MS : RETRY_INTERVAL_MS
  timer = setTimeout(() => {
    void runProbe()
  }, delay)
}

async function runProbe(): Promise<void> {
  if (inFlight) return
  inFlight = true
  try {
    const round = await probeRound()
    snapshot = tracker.observe(round)
  } catch (error) {
    // 探测机制自身坏了 ⇒ 未判定(与 RN/Web 同口径),绝不冒红
    snapshot = tracker.observe({
      deviceSignal: 'unknown',
      samples: [
        {
          target: 'connectivity-probe',
          kind: 'not-probed',
          reason: `探测抛出异常:${String(error)}`,
        },
      ],
    })
  } finally {
    inFlight = false
  }
  banner = bannerKindFor(snapshot)
  version += 1
  listeners.forEach((fn) => fn())
  schedule()
}

let deviceListenerBound = false

/** 系统网络变化(切飞行/断 WiFi)立即重探一次,不必等排期;失败无妨,下一轮照跑。 */
function bindDeviceNetworkSignal(): void {
  if (deviceListenerBound) return
  if (typeof Taro.onNetworkStatusChange !== 'function') return
  deviceListenerBound = true
  Taro.onNetworkStatusChange(() => {
    void runProbe()
  })
}

/** 页面组件订阅:只有第一个订阅者会真正启动探测,最后一个退订后停表。 */
export function subscribeNetworkStatus(listener: () => void): () => void {
  listeners.add(listener)
  subscribers += 1
  if (subscribers === 1) {
    bindDeviceNetworkSignal()
    void runProbe()
  }
  return () => {
    listeners.delete(listener)
    subscribers -= 1
    if (subscribers === 0 && timer) {
      clearTimeout(timer)
      timer = null
    }
  }
}

/** 供 useSyncExternalStore 的稳定快照(版本号);真正的状态用 getNetworkStatus 读。 */
export function getNetworkStatusVersion(): number {
  return version
}

export function getNetworkStatus(): {
  readonly banner: ConnectivityBannerKind
  readonly reason: ConnectivityReason
} {
  return { banner, reason: snapshot.reason }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
