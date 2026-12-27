// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// 镜像 packages/app/src/features/community-home/CommunityHomeScreen.tsx

/**
 * 社区 tab 入口(主包 tab 页)。
 *
 * 2026-12-26 李总实拍指出:该页仍是 1507 行旧 Uniapp 自绘样式(早上好+9宫格发现+旧输入框),
 * 与 RN 端 HomeMain → CommunityMainScreen 的新社区页完全不一致。
 * 现与 pages/index/index → pkg-mirror2/home 同一形制:主包只留 tab 页硬入口,立即 redirectTo 到
 * pkg-mirror2/community/index(同一份 RN 壳 CommunityMainScreen + rn-compat),视觉/交互与 RN 同源。
 * 主包不再携带旧社区页闭包,同时给主包 2MB 上限腾空间。
 */
import '@/polyfills'
import Taro, { useDidShow } from '@tarojs/taro'
import ThemeRoot from '@/components/ThemeRoot'

const IS_H5 = process.env.TARO_ENV === 'h5'
const ENTRY_ROUTE = 'pages/community/index'
const MIRROR_COMMUNITY_URL = '/pkg-mirror2/community/index'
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

function jumpToMirrorCommunity(): void {
  try {
    void Taro.redirectTo({
      url: MIRROR_COMMUNITY_URL,
      fail: () => {
        void Taro.navigateTo({ url: MIRROR_COMMUNITY_URL })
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
    jumpToMirrorCommunity()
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

export default function CommunityEntry() {
  useDidShow(() => {
    scheduleEntryJump()
  })
  if (!IS_H5) scheduleEntryJump()
  return <ThemeRoot banner={false} />
}