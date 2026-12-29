// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 「我的」tab 入口(主包 tab 页)。
 *
 * 2026-12-26 李总指出该页仍是旧自绘样式且头部显示「文案暂不可用」,与 RN 端「我的」不一致。
 * 现与 pages/community/index → pkg-mirror2/community 同一形制:主包只留 tab 页硬入口,
 * 立即 redirectTo 到 pkg-mirror2/user/index(同一份 RN 壳 ProfileScreen + rn-compat),
 * 视觉/交互与 RN 端同源。主包不再携带旧「我的」页闭包,同时给主包 2MB 上限腾空间。
 */
import '@/polyfills'
import Taro, { useDidShow } from '@tarojs/taro'
import ThemeRoot from '@/components/ThemeRoot'

const IS_H5 = process.env.TARO_ENV === 'h5'
const ENTRY_ROUTE = 'pages/user/index'
const MIRROR_USER_URL = '/pkg-mirror2/user/index'
const SETTLE_MS = 1200
const THROTTLE_MS = 800
const GUARD_TICK_MS = 1000
const MAX_ATTEMPTS = 6

let lastJumpAt = 0
let pendingTimer: ReturnType<typeof setTimeout> | null = null
let attempts = 0

function topRoute(): string | undefined {
  try {
    const pages = Taro.getCurrentPages()
    const list = Array.isArray(pages) ? pages : []
    const top = list.length > 0 ? (list[list.length - 1] as { route?: string }) : undefined
    return top && typeof top.route === 'string' ? top.route : undefined
  } catch {
    return undefined
  }
}

function jumpToMirrorUser(): void {
  try {
    void Taro.redirectTo({
      url: MIRROR_USER_URL,
      fail: () => {
        void Taro.navigateTo({ url: MIRROR_USER_URL })
      },
    })
  } catch {
    /* 运行时未就绪时忽略 */
  }
}

function scheduleEntryJump(): void {
  if (pendingTimer) return
  if (Date.now() - lastJumpAt < THROTTLE_MS) return
  pendingTimer = setTimeout(() => {
    pendingTimer = null
    if (topRoute() !== ENTRY_ROUTE) return
    if (attempts >= MAX_ATTEMPTS) return
    attempts += 1
    lastJumpAt = Date.now()
    jumpToMirrorUser()
  }, SETTLE_MS)
}

function installEntryGuard(): void {
  setInterval(() => {
    const route = topRoute()
    if (route !== ENTRY_ROUTE) {
      attempts = 0
      return
    }
    scheduleEntryJump()
  }, GUARD_TICK_MS)
}

if (!IS_H5) {
  installEntryGuard()
}

export default function UserEntry() {
  useDidShow(() => {
    scheduleEntryJump()
  })
  if (!IS_H5) scheduleEntryJump()
  return <ThemeRoot banner={false} />
}