// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

/**
 * 智能体统一身份（2026-12-15 立）。
 *
 * 之前「我的智能体」上百条清单里都是同一个 `Bot` 图标 + 名字：
 * 认人全靠读字，扫一屏看不出「谁是谁」，也看不出「谁正在跑 / 上次崩了」。
 * 这里只做三件事，不引入第二套头像/状态体系：
 *  1. 名字首字（中文取前两个汉字，英文取前两个词首字母）—— 一眼区分；
 *  2. 确定性中性底色（按名字哈希取 master-soft-2/3/4，不写裸色）；
 *  3. 1px 状态环：在跑金 / 失败红 / 暂停琥珀；可用与闲置不画环（落回内层 1px 中性描边），避免满屏彩色。
 *
 * 状态环只回答「当前或最近一次运行的结局」，不替代卡片上的健康徽章：
 * 健康徽章看 7 天成功率，状态环看「此刻在不在跑、上次是不是崩了」。
 */

import { agentAvatarToneIndex, agentInitials, type AgentAvatarStatus } from '@ihui/shared'

import { cn } from '@/lib/utils'

const RING_CLASS: Record<AgentAvatarStatus, string> = {
  running: 'bg-master-gold',
  failed: 'bg-master-red',
  paused: 'bg-master-orange',
  // 可用与闲置不画环：绿色环铺满清单会像「全员报警」，反而看不出重点。
  active: 'bg-transparent',
  idle: 'bg-transparent',
  disabled: 'bg-transparent',
}

const TONE_CLASS = ['bg-master-soft-2', 'bg-master-soft-3', 'bg-master-soft-4'] as const

const SIZE_CLASS = {
  sm: 'h-7 w-7 text-size-badge',
  md: 'h-9 w-9 text-size-label',
  lg: 'h-12 w-12 text-size-body',
} as const

export function AgentAvatar({
  name,
  status = 'idle',
  size = 'md',
  className,
}: {
  name: string
  status?: AgentAvatarStatus
  size?: keyof typeof SIZE_CLASS
  className?: string
}) {
  const label = String(name ?? '').trim() || '未命名智能体'
  const tone = TONE_CLASS[agentAvatarToneIndex(label)]
  return (
    <span
      data-testid="agent-avatar"
      data-status={status}
      aria-hidden="true"
      className={cn('inline-flex shrink-0 rounded-lg p-px', RING_CLASS[status], className)}
    >
      <span
        className={cn(
          // 文字盒光学居中：固定高度 + leading-none + pt-px（门 350 同一口径）。
          // 2026-12-15 补 1px 中性描边：master-soft-2 在米白卡片上几乎与底同色，
          // 只留文字会读成「一行小字」而不是头像；描边只取中性档，不碰墨档。
          'inline-flex items-center justify-center rounded-md border border-master-line-2 pt-px font-semibold leading-none text-master-ink',
          tone,
          SIZE_CLASS[size],
        )}
      >
        {agentInitials(label)}
      </span>
    </span>
  )
}
