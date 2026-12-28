// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useNavigationStore } from '@/stores/navigation'

/**
 * NavigationProgress — 全局导航进度条
 *
 * 覆盖层已迁移到 GlobalShell 直接渲染(2026-08-05 根治方案):
 * 根因:条件渲染(if (!pending) return null)依赖 React 渲染周期,在 Next.js 16 导航中
 * 点击 Link 后客户端路由立即开始,React 渲染可能滞后,导致覆盖层显示延迟甚至不显示。
 * 用户点击后看不到任何视觉反馈,误以为"没有响应"。
 *
 * 根治:覆盖层直接在 GlobalShell 中渲染,始终在 DOM 中,
 * 通过 CSS transition 控制显示/隐藏(https://react.dev/reference/react-dom/components/common#conditional-rendering),
 * 不依赖条件渲染,保证点击后立即显示。
 *
 * 本组件只保留顶部进度条。
 */
export function NavigationProgress() {
  const t = useTranslations('common')
  const pending = useNavigationStore((s) => s.pending)
  const end = useNavigationStore((s) => s.end)
  const pathname = usePathname()
  const prevPathname = React.useRef(pathname)
  const fallbackTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  // 兜底定时器:防止 pending 永久卡住(导航失败后 pathname 不变、end 无法触发)。
  // 3s 足够:超过 3s 的加载反馈已由 (main)/loading.tsx 骨架承担,进度条卡着反而掩盖真实状态。
  React.useEffect(() => {
    if (pending && !fallbackTimerRef.current) {
      fallbackTimerRef.current = setTimeout(() => {
        end()
        fallbackTimerRef.current = null
      }, 3_000)
    }
    return () => {
      if (fallbackTimerRef.current) {
        clearTimeout(fallbackTimerRef.current)
        fallbackTimerRef.current = null
      }
    }
  }, [pending, end])

  // 检测 pathname 变化 → 导航完成,立即结束。
  // 2026-09-02 第三刀(切换慢根因修复):删除原"最小显示 200ms"人为延迟 —
  // 预取命中时路由切换 <50ms,新页面早已渲染完成却被 GlobalShell 不透明骨架盖住
  // 强制多等 200ms+75ms 淡出,把预取提速全部抵消。防"闪一下"的正确解法是
  // overlay 延迟显示(GlobalShell delay-150),而非延迟隐藏。
  React.useEffect(() => {
    if (prevPathname.current !== pathname) {
      prevPathname.current = pathname
      end()
    }
  }, [pathname, end])

  if (!pending) return null

  return (
    <>
      {/* 顶部进度条 */}
      <div
        className="fixed left-0 right-0 top-0 z-notification h-0.5 overflow-hidden bg-primary/10"
        role="progressbar"
        aria-label={t('pageLoading')}
      >
        <div className="h-full w-1/2 origin-left animate-[nav-progress_1s_ease-in-out_infinite] bg-primary" />
      </div>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠