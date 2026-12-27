// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'
import { useTranslations } from 'next-intl'
import { useNavigationStore } from '@/stores/navigation'
import { AiStuckHint } from '@/components/ai/ai-stuck-hint'
import { PageSkeleton } from './PageSkeleton'

// PageSkeleton 无 props,memo 后在 pending 切换时可整体跳过重渲染。
const MemoPageSkeleton = React.memo(PageSkeleton)

/**
 * NavLoadingOverlay — 内容区导航加载覆盖层(2026-09-13 从 GlobalShell 拆出)
 *
 * 拆分原因(实测):覆盖层原本直接渲染在 GlobalShell 内,于是 GlobalShell 必须订阅
 * `pending`。GlobalShell 是**包住整棵路由树(children)的壳**,它一重渲染就带着全站
 * 页面、侧栏容器、WebWorkPanel、PWA 提示、埋点组件一起走一遍渲染。
 * A/B 四模式实测:点击侧栏时 `startNav()` 这一路给 click→pushState 增加 85ms,
 * 并产生 56ms 首帧同步长任务(both 模式叠加后达 94ms)。
 *
 * 根治:把订阅下沉到这个只渲染"一个 div + 骨架"的叶子组件。GlobalShell 不再订阅
 * pending → 点击时零重渲染;覆盖层自身重渲染成本仅一个 div 的 className 切换。
 *
 * 时序设计沿用 2026-09-02 第三刀:始终在 DOM 中(不条件渲染),
 * 显示走 delay-150 延迟淡入、隐藏走 duration-75 立即淡出 ——
 * 预取命中的快切换(<150ms)骨架从未开始淡入,用户直接看到新页面,零骨架闪现。
 */
export function NavLoadingOverlay() {
  const t = useTranslations('common')
  const pending = useNavigationStore((s) => s.pending)
  return (
    <div
      className={cn(
        // 与工作区卡片同几何(右下各 8px、左吃 --topbar-content-left)：加载罩只盖卡片，不冒出到卡片外的边距。
        'absolute inset-0 z-10 mr-2 mb-2 ml-[var(--topbar-content-left)] bg-background transition-opacity',
        pending
          ? 'opacity-100 duration-100 delay-150'
          : 'pointer-events-none opacity-0 duration-75',
      )}
      role="status"
      aria-label={t('pageLoading')}
    >
      <MemoPageSkeleton />
      <div className="absolute inset-x-0 bottom-6 flex justify-center px-4">
        <AiStuckHint active={pending} />
      </div>
    </div>
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
