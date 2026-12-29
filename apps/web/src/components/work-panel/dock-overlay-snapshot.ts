/** 停靠浏览器打开浮层时抓取画面快照的依赖。 */
import { toUserFriendlyMessage } from '@ihui/shared/utils/error-messages'
interface DockOverlaySnapshotOptions {
  capture: () => Promise<{ ok: boolean; screenshot?: string; error?: string; blank?: boolean }>
  wait?: (ms: number) => Promise<void>
  now?: () => number
  attempts?: number
  retryDelayMs?: number
  budgetMs?: number
}

/** 原生页显隐切换的依赖。 */
interface DockPageVisibleOptions {
  wait?: (ms: number) => Promise<void>
  attempts?: number
  retryDelayMs?: number
}

const DEFAULT_RETRY_DELAY_MS = 120
const MAX_SNAPSHOT_ATTEMPTS = 3
// 菜单/弹层打开时需要尽快显示，但刚关闭标签等极端时机原生侧可能需要一次
// 抓帧超时 + 屏幕抓取兜底；预算留够兜底往返，仍不让界面无限等下去。
const SNAPSHOT_BUDGET_MS = 1600

function defaultWait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

function withDeadline<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise<T>((resolve) => {
    let settled = false
    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      resolve(fallback)
    }, ms)
    promise.then(
      (value) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        resolve(value)
      },
      () => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        resolve(fallback)
      },
    )
  })
}

/**
 * 抓取停靠原生页的一帧画面，作为打开 HTML 浮层时的背景垫底。
 *
 * 单次抓帧可能遇到 WebView2 暂时忙碌或 COM 回调偶发失败；原实现只试一次，失败就直接
 * 隐藏原生页，浮层背后会露出空白。这里在总时间预算内快速重试，超时则立刻放弃（由调用方
 * 继续隐藏原生页），既避免菜单被拖住，也避免一次偶发失败造成黑底。
 */
export async function captureDockOverlaySnapshot({
  capture,
  wait = defaultWait,
  now = Date.now,
  attempts = MAX_SNAPSHOT_ATTEMPTS,
  retryDelayMs = DEFAULT_RETRY_DELAY_MS,
  budgetMs = SNAPSHOT_BUDGET_MS,
}: DockOverlaySnapshotOptions): Promise<string | null> {
  const deadline = now() + budgetMs
  const maxAttempts = Math.max(1, attempts)

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const remaining = deadline - now()
    if (remaining <= 0) break
    const shot = await withDeadline(
      Promise.resolve()
        .then(() => capture())
        .catch(() => null),
      remaining,
      null,
    )
    if (shot?.ok && shot.screenshot && shot.blank !== true) {
      return `data:image/png;base64,${shot.screenshot}`
    }
    const left = deadline - now()
    if (left <= 0 || attempt === maxAttempts - 1) break
    await wait(Math.min(retryDelayMs, left))
  }

  return null
}

/**
 * 切换停靠原生页显隐并在返回错误时重试。
 *
 * 显隐 IPC 失败时不会抛异常，而是返回错误文案；这里只在成功（返回 null）时报告成功，
 * 让调用方决定是否保留背景快照，避免页面已隐藏却把垫底图清掉造成白屏。
 */
export async function setDockPageVisibleWithRetry(
  setVisible: (visible: boolean) => Promise<string | null>,
  visible: boolean,
  {
    wait = defaultWait,
    attempts = MAX_SNAPSHOT_ATTEMPTS,
    retryDelayMs = DEFAULT_RETRY_DELAY_MS,
    fallbackMessage = 'Dock page visibility toggle failed',
  }: DockPageVisibleOptions & { readonly fallbackMessage?: string } = {},
): Promise<string | null> {
  const maxAttempts = Math.max(1, attempts)
  let lastError: string | null = null

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      lastError = await setVisible(visible)
    } catch (error) {
      lastError = toUserFriendlyMessage(error)
    }
    if (!lastError) return null
    if (attempt < maxAttempts - 1) await wait(retryDelayMs)
  }

  return lastError ?? fallbackMessage
}