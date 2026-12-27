// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import { cn } from '../lib/utils'
import { SECTION_GAP_PX, SECTION_RADIUS_TIER } from '@ihui/shared/ui/section-spec'

/**
 * Section / SectionHeader —— Web 端「区域容器」唯一载体（2026-12-18 立）。
 *
 * 立因（与 section-spec 头注同源）：区域在代码里没有载体，只剩裸 `<div>` + 任意 className，
 * 守门只能在事后按「结构标签 + 四边 border + stroke」猜它是不是区域（R8 曾积 81 条待判）。
 * 本件把「区域」变成一次组件选择：选了 Section，**物理上不可能出现四边描边**——
 * 本文件从头到尾没有一个 border / ring / outline 类，也不接受任何描边 prop。
 *
 * 三种合法形态（区域只有这三种，不提供第四种）：
 *   1. 透明无框（默认 surface="plain"）：靠 SectionHeader 的区块标题 + 间距分区，最常用。
 *   2. 极浅底（surface="muted"）：需要视觉分组时给**底**不给线；暗色下比 1px 线更干净（抗锯齿不发抖）。
 *   3. 单条分割线：需要断开时用 `<Divider />` / `border-t border-line-divider` 单边，
 *      绝不画四边——四边框属于 L3 浮层/控件，不属于区域。
 *
 * 与 Card 的分工（AGENTS.md 容器分层）：
 *   Section = L1 区域（无框、无影、透明或极浅底）；Card = L2 卡片（`bg-card` + 圆角，无框无影）。
 *   区域内要放卡片就用 Card，不要用 Section 冒充卡片（Section 没有 `bg-card` 档，这是刻意的）。
 *
 * 与 RN 的同源：几何取 `@ihui/shared/ui/section-spec`（间距、圆角档），
 * RN 薄壳见 `packages/app/src/components/Section.tsx`，两端 API 形状对齐。
 */

const RADIUS_CLASS: Record<typeof SECTION_RADIUS_TIER, string> = { lg: 'rounded-lg' }
const GAP_CLASS: Record<number, string> = { 8: 'gap-2' }

export interface SectionHeaderProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
  /** 区段标题（必填，区域的分区依据） */
  title: React.ReactNode
  /** 副标题/说明，12px 次要色，跟在标题下方 */
  subtitle?: React.ReactNode
  /** 右侧动作槽（筛选、切换、更多入口），单行不换行 */
  actions?: React.ReactNode
  /** 标题层级：页面已有 h1 时用默认 h2；区域内再嵌套时下调 */
  headingLevel?: 'h2' | 'h3' | 'h4'
  /** 供 Section 自动关联 aria-labelledby（外部一般不用传） */
  titleId?: string
}

const SectionHeader = React.forwardRef<HTMLDivElement, SectionHeaderProps>(
  ({ title, subtitle, actions, headingLevel = 'h2', titleId, className, ...props }, ref) => {
    const Heading = headingLevel
    return (
      <div ref={ref} className={cn('flex items-end justify-between gap-2', className)} {...props}>
        <div className="min-w-0">
          <Heading id={titleId} className="text-base font-semibold leading-tight tracking-tight">
            {title}
          </Heading>
          {subtitle ? <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p> : null}
        </div>
        {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
      </div>
    )
  },
)
SectionHeader.displayName = 'SectionHeader'

export interface SectionProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  /** 区段标题；不传则退化为纯布局容器（仍无框） */
  title?: React.ReactNode
  subtitle?: React.ReactNode
  actions?: React.ReactNode
  /**
   * plain（默认）：透明无框，靠标题 + 间距分区。
   * muted：极浅底 + 圆角，需要视觉分组时用；这是「用底不用线」的落点。
   */
  surface?: 'plain' | 'muted'
  headingLevel?: 'h2' | 'h3' | 'h4'
  /**
   * 自定义标题锚点 id（用于 aria-labelledby）。
   * 不传时：title 是字符串就走 `aria-label`；是节点则不设 —— 需要读屏播报时由调用方传本字段。
   * 组件本身不调 useId，保持与 Card 同级的 server-safe（RSC 里零客户端边界）。
   */
  titleId?: string
}

const Section = React.forwardRef<HTMLElement, SectionProps>(
  (
    {
      title,
      subtitle,
      actions,
      surface = 'plain',
      headingLevel = 'h2',
      titleId,
      className,
      children,
      ...props
    },
    ref,
  ) => {
    const hasTitle = Boolean(title)
    return (
      <section
        ref={ref}
        aria-labelledby={hasTitle ? titleId : undefined}
        aria-label={hasTitle && !titleId && typeof title === 'string' ? title : undefined}
        className={cn(
          'flex flex-col',
          GAP_CLASS[SECTION_GAP_PX],
          surface === 'muted' && cn('bg-muted/40', RADIUS_CLASS[SECTION_RADIUS_TIER], 'p-3'),
          className,
        )}
        {...props}
      >
        {hasTitle ? (
          <SectionHeader
            title={title}
            subtitle={subtitle}
            actions={actions}
            headingLevel={headingLevel}
            titleId={titleId}
          />
        ) : null}
        {children}
      </section>
    )
  },
)
Section.displayName = 'Section'

export { Section, SectionHeader }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
