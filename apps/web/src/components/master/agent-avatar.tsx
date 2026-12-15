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
 *  3. 2px 状态环：在跑金 / 失败红 / 暂停琥珀；可用与闲置不画环，避免满屏彩色。
 *
 * 状态环只回答「当前或最近一次运行的结局」，不替代卡片上的健康徽章：
 * 健康徽章看 7 天成功率，状态环看「此刻在不在跑、上次是不是崩了」。
 */

import { cn } from '@/lib/utils'

export type AgentAvatarStatus = 'running' | 'failed' | 'paused' | 'active' | 'idle' | 'disabled'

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

/** 名字 → 首字。中文取前两个汉字；英文/混合取前两个词的首字母；实在没有就给「?」。 */
export function agentInitials(name: string): string {
  const normalized = String(name ?? '')
    .trim()
    .replace(/^@+/, '')
  if (!normalized) return '?'
  const first = normalized[0] ?? ''
  if (/[\u3400-\u9fff]/.test(first)) {
    const han = normalized.match(/[\u3400-\u9fff]/g) ?? []
    return han.slice(0, 2).join('') || first
  }
  const parts = normalized.split(/[\s._\-/·]+/).filter(Boolean)
  const firstPart = parts[0]
  const secondPart = parts[1]
  if (firstPart && secondPart) {
    return `${firstPart[0] ?? ''}${secondPart[0] ?? ''}`.toUpperCase()
  }
  return normalized.slice(0, 2).toUpperCase()
}

/**
 * 运行状态 + 定义状态 → 头像环状态。
 *
 * 优先级：在跑 > 失败/超时 > 暂停/等你确认 > 可用 > 停用 > 闲置。
 * `blocked` 是「卡在等你审批」，不是崩溃，归到琥珀色暂停档；
 * 这样用户看到红环就知道是真失败，不会被「待确认」吓到。
 */
export function agentAvatarStatus(input: {
  status?: string | null
  lastRunStatus?: string | null
}): AgentAvatarStatus {
  const run = String(input.lastRunStatus ?? '')
    .trim()
    .toLowerCase()
  if (run === 'running' || run === 'queued') return 'running'
  if (run === 'failed' || run === 'timeout') return 'failed'
  if (run === 'paused' || run === 'blocked') return 'paused'
  const status = String(input.status ?? '')
    .trim()
    .toLowerCase()
  if (status === 'active' || status === 'published') return 'active'
  if (status === 'disabled' || status === 'deleted' || status === 'archived') return 'disabled'
  return 'idle'
}

function hashName(name: string): number {
  let hash = 0
  for (let index = 0; index < name.length; index += 1) {
    hash = (hash * 31 + name.charCodeAt(index)) >>> 0
  }
  return hash
}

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
  const tone = TONE_CLASS[hashName(label) % TONE_CLASS.length]
  return (
    <span
      data-testid="agent-avatar"
      data-status={status}
      aria-hidden="true"
      className={cn('inline-flex shrink-0 rounded-lg p-0.5', RING_CLASS[status], className)}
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
