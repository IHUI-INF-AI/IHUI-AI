// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Button } from '@ihui/ui-react'
import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { ChevronLeft } from 'lucide-react'
import { rnRadius } from '@ihui/design-tokens'
import {
  createWebviewBridgeEvent,
  postWebviewBridgeEvent,
} from '@ihui/shared/constants/webview-bridge'
import { cn } from '@/lib/utils'
import { canUseBrowserBack } from '@/lib/browser-back'
import { useTopBarBackStore } from '@/stores/topbar-back'
import { TOPBAR_BTN_BASE } from '@/lib/nav-styles'
import { Tooltip } from '@/components/feedback'

// ================== 子组件 ==================

/**
 * TopBarBackButton — 统一返回键(2026-09-08 立,用户需求):
 * 全站工作展示区所有页面的返回键唯一渲染点,位于顶栏搜索按钮右侧、加号左侧。
 *
 * 显隐机制(topbar-back store 驱动):
 * - 页面挂载 <BackButton /> 或调用 useTopBarBack(config) 声明返回意图 → 本按钮动画拉出
 * - 页面卸载或撤回声明(config → null)→ 动画收起,1150ms 后过渡完整播放再卸载 DOM,
 *   不在 flex 布局留下空位(收起态用 -ml-1 吃掉相邻 gap-1,搜索/加号间距与无按钮时一致)
 *
 * 拉出动画(2026-09-09 四次反馈"还是快"后大幅放缓):1000ms(1s,刻意慢速让用户
 * 明确注意到按钮出现)cubic-bezier(0.65,0,0.35,1)(easeInOutCubic,零速度起步/收尾,
 * 无"猛冲"生硬感),外层 wrapper 过渡 width 0→36px + opacity,内层 slide 层
 * translate-x -20px→0 滑出,两层叠加呈"从搜索按钮后抽出"的柔顺层次感
 * (motion-reduce 下仅淡入淡出)。
 *
 * 返回行为优先级:config.onBack(页内自定义返回,如详情→列表)> router.back()>
 * router.push(config.fallbackHref ?? '/')(无历史记录时的降级)。
 */
export function TopBarBackButton() {
  const tCommon = useTranslations('common')
  const router = useRouter()
  const config = useTopBarBackStore((s) => s.config)
  // 两态动画状态机:mounted 控制 DOM 挂载(收起动画需要 DOM 存在),expanded 控制展开
  const [mounted, setMounted] = React.useState(!!config)
  const [expanded, setExpanded] = React.useState(false)

  React.useEffect(() => {
    if (config) {
      setMounted(true)
      // 双 rAF:确保先以 0 宽态完成挂载,下一帧再展开,否则过渡不会触发(直接跳到终态)
      let raf2 = 0
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => setExpanded(true))
      })
      return () => {
        cancelAnimationFrame(raf1)
        cancelAnimationFrame(raf2)
      }
    }
    setExpanded(false)
  }, [config])

  React.useEffect(() => {
    if (mounted || config) return
    // 1150ms > 统一动效 token 1000ms(--duration-unified),确保收起过渡完整播放后再卸载 DOM
    const timer = setTimeout(() => setMounted(false), 1150)
    return () => clearTimeout(timer)
  }, [mounted, config])

  const handleBack = React.useCallback(() => {
    const cfg = useTopBarBackStore.getState().config
    if (!cfg) return
    if (cfg.onBack) {
      cfg.onBack()
      return
    }
    if (canUseBrowserBack()) {
      router.back()
      return
    }
    // 无 H5 历史且跑在 App 内 WebView：让原生收掉承载页，不要用 router.push 硬造一条
    // 无返回栈的 H5 记录。普通浏览器没有桥，post 返回 false，仍走 fallbackHref。
    if (
      typeof window !== 'undefined' &&
      postWebviewBridgeEvent(
        createWebviewBridgeEvent({ type: 'nav', action: 'back', status: 'ok' }),
      )
    ) {
      return
    }
    router.push(cfg.fallbackHref ?? '/')
  }, [router])

  if (!mounted) return null

  return (
    <div
      aria-hidden={!expanded}
      data-testid="topbar-back-button"
      // 2026-09-09 四次反馈"还是快":500ms → 1000ms(1s,刻意慢速让用户注意到),
      // 曲线 easeInOutCubic(cubic-bezier(0.65,0,0.35,1),零速度起步/收尾,
      // 无"猛冲"生硬感)。内层独立 slide 层做 translate-x -20px→0 滑出
      // (与 wrapper 宽度展开叠加,呈"从搜索按钮后抽出"的层次感;独立元素避免
      // 与 TOPBAR_BTN_BASE 的 transition-colors 属性冲突)。
      className={cn(
        'h-full shrink-0 overflow-hidden transition-[width,margin-left,opacity] duration-(--duration-unified) ease-unified motion-reduce:transition-opacity motion-reduce:duration-200',
        expanded ? 'ml-0 w-9 opacity-100' : '-ml-1 w-0 opacity-0',
      )}
    >
      <div
        className={cn(
          'h-full transition-transform duration-(--duration-unified) ease-unified motion-reduce:transition-none',
          expanded ? 'translate-x-0' : '-translate-x-5',
        )}
      >
        <Tooltip content={tCommon('back')} side="bottom">
          <Button
            variant="bare"
            size="icon-lg"
            type="button"
            aria-label={tCommon('back')}
            tabIndex={expanded ? 0 : -1}
            onClick={handleBack}
            // 2026-09-02 治理:自写 popover trigger 加 data-state 抑制关闭后焦点环常驻(同 Plus/搜索按钮)
            data-state={expanded ? 'open' : 'closed'}
            className={cn(TOPBAR_BTN_BASE, 'dark:bg-shell-panel')}
          >
            {/* 2026-09-09 用户规则:箭头只需要一个向左的角,不要横线(ArrowLeft← → ChevronLeft<) */}
            <ChevronLeft />
          </Button>
        </Tooltip>
      </div>
    </div>
  )
}

/** 窗口控制按钮(Min/Max/Close) — 2026-07-30 第十轮"做减法 v6"
 *  - 容器尺寸走 Button size="icon-lg"(36px 方块),外观复用 TOPBAR_BTN_BASE(色/悬停/焦点)
 *  - variant === 'close' 保留红色 hover 样式(差异项,关闭按钮需特别视觉警示)
 *  - 2026-09-02 晚(19:31 用户反馈"背景红色不够红,图标也不够纯白或纯黑"):
 *    推翻上午"16/64 律克制"决定,直接上实心红底 + 纯白图标 —— 与 Windows 11 原生关闭按钮
 *    hover(#c42b1c 红底白 X)同构。背景 hover/focus-visible 用 bg-red-600(#dc2626,比 Win11
 *    更鲜亮一档,暗色背景下仍保持"红"的辨识度),active 加深 bg-red-700;图标统一纯白
 *    (红底白图标为 Win/macOS 通用惯例,深浅主题一致,不再用红字红条)。 */
export function WindowControlButton({
  onClick,
  ariaLabel,
  icon,
  variant,
}: {
  onClick: () => void | Promise<void>
  ariaLabel: string
  icon: React.ReactNode
  variant?: 'close'
}) {
  return (
    <Button
      variant="bare"
      size="icon-lg"
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className={cn(
        TOPBAR_BTN_BASE,
        // 窗口失焦的非活动态弱化不写在这里:见 globals.css 的
        // [data-window-controls][data-window-inactive='true'] > button 规则(原因已在那处说明)
        // 2026-07-30 用户规则:"应该有背景色设定啊 全局统一 hover时突出"
        //   - 默认 bg + hover 已提到 TOPBAR_BTN_BASE 统一(默认 hover:bg-accent)
        //   - close 变体保留红色 hover(差异项:关闭按钮需特别视觉警示),覆盖默认 hover:bg-accent
        variant === 'close'
          ? 'hover:bg-red-600 hover:text-white focus-visible:bg-red-600 focus-visible:text-white active:bg-red-700'
          : '',
      )}
    >
      {icon}
    </Button>
  )
}

/** 还原图标(用 lucide-react 的 `Copy` 不可表达,自绘最小实现) */
export function RestoreIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1" {...props}>
      <rect x="2.5" y="2.5" width="6" height="6" rx={rnRadius.xs} />
      <path d="M4 0.5 H10.5 V7" />
    </svg>
  )
}
