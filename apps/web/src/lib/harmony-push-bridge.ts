// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

type HarmonyPushBridge = {
  /** 鸿蒙 ArkWeb 同步代理返回状态码；其他实现可能返回 Promise。 */
  unregister?: () => Promise<boolean> | number
}

// 原生注销单次连接/读取各 1.5s；弱网首次超时后还要留给轮询触发重试并完成的时间，
// 否则 Web 会在原生重试完成前就吊销会话，导致重试请求被 401 拒绝。
const HARMONY_PUSH_LOGOUT_TIMEOUT_MS = 6000
const HARMONY_PUSH_POLL_MS = 50
/** 原生返回 1 表示正在注销，页面需要继续轮询到 0/2 再发起登出。 */
const HARMONY_PUSH_UNREGISTER_PENDING = 1

let inFlight: Promise<void> | null = null

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * 鸿蒙 ArkWeb 容器里退出登录前先调用原生桥注销本机推送 token。
 * 普通浏览器没有 window.ihuiHarmonyPush，会立即返回；原生调用失败/超时也不阻塞 Web 登出。
 * 两套 Web 登出入口（旧 auth store 与共享 auth store）会先后触发，这里合并成同一次原生调用。
 */
export async function unregisterHarmonyPushBeforeLogout(
  timeoutMs: number = HARMONY_PUSH_LOGOUT_TIMEOUT_MS,
): Promise<void> {
  if (typeof window === 'undefined') return
  const bridge = (window as typeof window & { ihuiHarmonyPush?: HarmonyPushBridge }).ihuiHarmonyPush
  if (!bridge || typeof bridge.unregister !== 'function') return
  if (inFlight) return inFlight
  const unregister = bridge.unregister.bind(bridge)

  const task = (async () => {
    const deadline = Date.now() + timeoutMs
    try {
      const first = unregister()
      if (typeof first === 'number') {
        let state = first
        while (state === HARMONY_PUSH_UNREGISTER_PENDING && Date.now() < deadline) {
          await delay(HARMONY_PUSH_POLL_MS)
          const next = unregister()
          if (typeof next === 'number') {
            state = next
          } else {
            await Promise.race([next, delay(Math.max(0, deadline - Date.now()))])
            break
          }
        }
        return
      }
      let timer: ReturnType<typeof setTimeout> | undefined
      try {
        await Promise.race([
          Promise.resolve(first),
          new Promise<void>((resolve) => {
            timer = setTimeout(resolve, timeoutMs)
          }),
        ])
      } finally {
        if (timer !== undefined) clearTimeout(timer)
      }
    } catch {
      // 原生桥异常不阻塞 Web 登出
    }
  })()
  inFlight = task
  try {
    await task
  } finally {
    if (inFlight === task) inFlight = null
  }
}
