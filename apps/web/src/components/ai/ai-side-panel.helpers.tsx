// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * ai-side-panel 的纯辅助件(2026-12-11 抽离,零行为变更)。
 *
 * 抽离口径:只搬「无状态 / 无 store / 无跨模块副作用」的 9 枚辅助件,
 * 面板本体(`ai-side-panel.tsx`)继续持有全部状态机与业务流程;
 * 这里导出的每一项在拆分前后逐字符一致(仅补 export 与局部 import),
 * 因此渲染结果、类名、内联样式、测量时序全部不变。
 *
 * 为什么不混进面板本体:面板主体是 2000+ 行的巨型组件,
 * 辅助件沉在底部时难以被单测与二次复用;放同目录独立文件后,
 * 消费方 import 的仍是同一份实现(面板本体从这里 import 回去),不产生第二份真相源。
 */

import * as React from 'react'
import dynamic from 'next/dynamic'
import { rnRadius } from '@ihui/design-tokens'
import type { BrandIconProps } from '@/components/ai/brand-icon'
import { cn } from '@/lib/utils'

/**
 * BrandIcon 的延迟渲染包装:占位与真实图标同尺寸,加载完成时不跳动。
 *
 * 延迟导入指令原样搬自面板本体 —— 它与本包装件同属「怎么懒加载 BrandIcon」这一个关注点,
 * 分开保存会让 future 读者以为还有第二处动态导入口径。
 */
const BrandIconLazy = dynamic(
  () => import('@/components/ai/brand-icon').then((m) => m.BrandIcon),
  {
    ssr: false,
    loading: () => null,
  },
)

/**
 * 按模板开监看时的瞬时失败:浏览器内核刚崩/连接被掐/网关超时,重连一次通常能过。
 * 这里只判"可以原地重建再试"的几类,校验错(参数不合法)不重试。
 */
export function isTransientTemplateError(error?: string, status?: number): boolean {
  if (status === 502 || status === 503 || status === 504) return true
  const text = (error || '').toLowerCase()
  return (
    text.includes('target closed') ||
    text.includes('browser closed') ||
    text.includes('playwright') ||
    text.includes('net::') ||
    text.includes('err_') ||
    text.includes('超时') ||
    text.includes('连接中断') ||
    text.includes('服务内部错误')
  )
}

/** 品牌图标的延迟渲染包装:占位与真实图标同尺寸,加载完成时不跳动 */
export function BrandIconDeferred({ size = 16, className, vendor, fallbackIcon }: BrandIconProps) {
  return (
    <React.Suspense
      fallback={
        // 2026-12-27 李总截图根治:预水合 / 分包未到时的占位不再留空方块
        // (旧占位是暗色面板里与底色几乎同色的灰底方块,面板标题左侧的 logo 槽肉眼就是一个空洞)。
        // 改为按同尺寸直出项目真实品牌图(纯图标 logo-36.png,与 BrandIcon 无厂商时的默认兜底同源),
        // 前端尺寸/对齐零跳动,SSR 字节稳定(不走 next/image 客户端优化)。
        <span
          aria-hidden
          className={cn('inline-block shrink-0', className)}
          style={{ width: size, height: size }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- 预水合占位须 SSR 直出真实图,与真实图标同尺寸 */}
          <img
            src="/images/logo-36.png?v=20261203"
            alt=""
            width={size}
            height={size}
            draggable={false}
            className="h-full w-full select-none object-contain"
          />
        </span>
      }
    >
      <BrandIconLazy
        size={size}
        className={className}
        vendor={vendor}
        fallbackIcon={fallbackIcon}
      />
    </React.Suspense>
  )
}

/** 浮窗默认位置锚点:工作内容展示区(#work-area-portal-root)左下角,向上弹出
 *  - left: 工作区左边缘 + 16px(紧贴 sidebar 右侧,留 16px 缓冲)
 *  - bottom: 工作区底边 - 16px(底部对齐,面板高度变化时顶部向上扩展 = "向上弹出"视觉效果)
 *  - 测量失败回退: left=256(sidebar 默认 240 + 16), bottom=innerHeight-16
 *  - 仅在 floatPosition 为哨兵(-1)时使用;拖拽后的坐标是**会话级**(不持久化),
 *    出口统一经 lib/ai-panel-bucket 的 resolveFloatRect 做视口收口。
 *  - 2026-09-01 fix:浮窗位置在 workAreaCollapsed 变化时不应跳变 → 缓存,只在首次使用时计算
 *    (每次 render 重新 getBoundingClientRect 会因主界面 reflow 得出不同值,导致浮窗位置抖动) */
function getDefaultFloatAnchor(): { left: number; bottom: number } {
  if (typeof window === 'undefined') return { left: 256, bottom: 1000 }
  const root = document.getElementById('work-area-portal-root')
  const rect = root?.getBoundingClientRect()
  // 2026-12-20 预水合浮窗对齐：浮窗首次出现时停靠节点可能仍在 flex 流里占着 480px，
  // 此刻直接量 work-area 左缘会得到「侧栏 + 面板宽」，锚点永久偏到右侧。
  // 侧栏右缘就是浮窗态工作区的真实左缘（面板 fixed 不占位），优先按侧栏测；
  // 注意 Sidebar 在 <1024 会被 CSS 强制折叠为 60px，所以须量元素实际 rect，不读根变量。
  const sidebar = document.querySelector('aside[data-main-sidebar]')
  const sidebarRect = sidebar?.getBoundingClientRect()
  const leftBase = sidebarRect && sidebarRect.width > 0 ? sidebarRect.right : rect ? rect.left : 240
  return {
    left: leftBase + 16,
    bottom: rect ? rect.bottom - 16 : window.innerHeight - 16,
  }
}

// 锚点缓存(2026-11-11 修):原先是**模块求值**时测量 —— 模块 import 早于工作区挂载,
// 实测拿不到 #work-area-portal-root 就永久回落 256/innerHeight。改为首次真正用到
// (浮窗分支渲染 / 拖拽起手)时测量一次并缓存:此时布局已就绪,且不会每帧 reflow。
let _floatAnchorCache: { left: number; bottom: number } | null = null
export function getFloatAnchor(): { left: number; bottom: number } {
  if (!_floatAnchorCache) _floatAnchorCache = getDefaultFloatAnchor()
  return _floatAnchorCache
}

/**
 * FAB(最小化图标)的固定默认落点(2026-11-11 用户定档):工作区左下角,四向内缩 16px。
 *
 * 此前「没拖过」的落点 = **浮窗矩形左下角** —— 面板被拖到哪,最小化后图标就出现在哪,
 * 同一颗按钮每次出现在不同地方,用户找不到。现在与面板位置彻底解耦:
 *   没拖过 → 永远回工作区左下角这一处;拖过 → 跟随 floatFabPosition。
 */
export function getDefaultFabPosition(size: number): { x: number; y: number } {
  const anchor = getFloatAnchor()
  return { x: anchor.left, y: anchor.bottom - size }
}

/** 自定义"工作展示区"图标(对齐设计稿):大圆角面板 + 短竖线,竖线两端不贴外框
 *  left=false 竖线在右侧(工作区展开状态);left=true 竖线在左侧(工作区收起状态) */
export function PanelRightRounded({
  left = false,
  ...props
}: React.SVGProps<SVGSVGElement> & { left?: boolean }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <rect width="18" height="18" x="3" y="3" rx={rnRadius.md} />
      <path d={left ? 'M7.5 8v8' : 'M16.5 8v8'} />
    </svg>
  )
}

/** 自定义"环境信息"图标:大圆角面板 + 菜单三条横线,选中切换为打勾 */
export function EnvInfoRounded({
  checked = false,
  ...props
}: React.SVGProps<SVGSVGElement> & { checked?: boolean }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <rect width="18" height="18" x="3" y="3" rx={rnRadius.md} />
      {checked ? (
        <path d="M8 12.5l2.5 2.5 5.5-6" />
      ) : (
        <>
          <path d="M8 8h8" />
          <path d="M8 12h8" />
          <path d="M8 16h8" />
        </>
      )}
    </svg>
  )
}

/**
 * 公开文档路由判定(2026-11-03 立,S5 票:游客在手机上看文档正文被面板整屏抢占)。
 * `/docs` 的精确条目住在 `src/lib/login-dialog-trigger.ts` 的 PUBLIC_PATHS(游客可达白名单,
 * 与 proxy 对齐的那一份);文档子页(`/docs/api`、`/docs/manual` …)由 `app/(main)/docs/**` 提供,
 * 白名单按精确路径匹配不含子页 ⇒ 此处只按 `/docs` 前缀补齐"文档站"这一族。
 * 返回值仅作面板形态的输入,不落任何 store ⇒ 不构成第二份显示状态真相源。
 */
const PUBLIC_DOCS_PREFIX = '/docs'
export function isPublicDocsRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return false
  const pathOnly = pathname.split('?')[0]?.split('#')[0] ?? ''
  return pathOnly === PUBLIC_DOCS_PREFIX || pathOnly.startsWith(`${PUBLIC_DOCS_PREFIX}/`)
}

/**
 * 找出面板里"真正在滚"的元素(消息列表/历史区的滚动容器)。
 * 为什么不写死选择器:消息流承载件在 D73 窗格化后有多种分支,依赖内部 class/testid
 * 会让本功能随下游改版静默失效。这里按「能滚 + 溢出量最大」取,与实现解耦。
 * 只在最小化/关闭/重开的用户动作里调用(非渲染路径),O(n) 扫描可忽略。
 */
export function findPanelScrollContainer(root: HTMLElement | null): HTMLElement | null {
  if (!root) return null
  let best: HTMLElement | null = null
  let bestRange = 0
  for (const el of root.querySelectorAll<HTMLElement>('*')) {
    const range = el.scrollHeight - el.clientHeight
    if (range <= 8) continue
    const { overflowY } = window.getComputedStyle(el)
    if (overflowY !== 'auto' && overflowY !== 'scroll') continue
    if (range > bestRange) {
      best = el
      bestRange = range
    }
  }
  return best
}

/**
 * 游客公开文档页的面板形态:保留 `fixed inset-0` 类名(DevTools/E2E/globals.css 的
 * `.ai-panel-root.fixed.inset-0 > aside` 安全区规则都靠它),只用 inline `top` 把盒子
 * 下移到视口下沿 ⇒ 文档占首屏主体、面板成为底部抽屉。类名一个字未动,可整体回退。
 *
 * 与 `isPublicDocsRoute` 是同一族的"公开文档页形态"常量,随判定一起搬来,
 * 避免判定在本文件、样式在面板本体两头分居。
 */
export const GUEST_DOCS_FLOAT_STYLE: React.CSSProperties = { top: '52%' }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠