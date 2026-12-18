// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 扩编面板 · 「一句话说目标」区（2026-12-18 从 MasterExpandBoard.tsx 拆出）。
 * 只负责渲染与回调上抛：拆岗位、录用都仍由上层状态处理。
 */

import { CircleCheck, RefreshCw, Sparkles, UserPlus } from 'lucide-react'

import { Button, Textarea } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { TEAM_MAX_AGENTS, type ExpandHireResult, type TeamProposal } from './master-expand-kits'

export function ExpandBoardGoalTeam({
  goal,
  onGoalChange,
  teamBusy,
  proposing,
  proposeError,
  proposals,
  teamOnDuty,
  teamMissing,
  teamResult,
  hiringTeam,
  staffUnread,
  loading,
  onPropose,
  onHireTeam,
}: {
  goal: string
  onGoalChange: (value: string) => void
  teamBusy: boolean
  proposing: boolean
  proposeError: string
  proposals: TeamProposal[] | null
  teamOnDuty: (displayName: string) => boolean
  teamMissing: TeamProposal[]
  teamResult: ExpandHireResult | null
  hiringTeam: boolean
  staffUnread: boolean
  loading: boolean
  onPropose: () => void
  onHireTeam: () => void
}) {
  return (
    <section className="mb-2 rounded-lg bg-master-soft px-3 py-2.5">
      <h3 className="inline-flex items-center gap-1.5 text-size-label font-medium text-master-ink">
        <Sparkles className="h-3.5 w-3.5 text-master-gold" aria-hidden />
        一句话说目标：自动拆出一支新班子
      </h3>
      <p className="mt-0.5 text-size-badge leading-4 text-master-ink-subtle">
        写下你要做成的事，总管先替你拆成几个岗位给你过目；你点头才招进来，不会先建再问。
      </p>
      <Textarea
        value={goal}
        onChange={(e) => onGoalChange(e.target.value)}
        rows={2}
        maxLength={300}
        placeholder="例如：把一个小众茶叶品牌的短视频账号做起来，每周更 3 条，能带货"
        aria-label="说说你要做成的事"
        className="mt-2 resize-none text-size-label"
        disabled={teamBusy}
      />
      <div className="mt-1.5 flex items-center justify-between gap-2">
        <span className="text-size-badge text-master-ink-faint">
          最多拆 {TEAM_MAX_AGENTS} 个岗位 · 约 15 秒
        </span>
        <Button
          variant="default"
          size="xs"
          disabled={!goal.trim() || teamBusy}
          onClick={() => void onPropose()}
          aria-label="按目标自动拆岗位"
          className="gap-1 px-2 text-size-caption"
        >
          {proposing ? (
            <RefreshCw className="h-3 w-3 animate-spin" aria-hidden />
          ) : (
            <Sparkles className="h-3 w-3" aria-hidden />
          )}
          {proposing ? '正在拆岗位…' : '自动拆岗位'}
        </Button>
      </div>
      {proposeError ? (
        <p className="mt-1.5 text-size-badge leading-4 text-master-gold" role="status">
          {proposeError}
        </p>
      ) : null}
      {proposals && proposals.length > 0 ? (
        <div className="mt-2 rounded-md bg-master-surface px-2 py-1.5">
          <ul className="space-y-1">
            {proposals.map((item) => {
              const onDuty = teamOnDuty(item.displayName)
              return (
                <li key={item.displayName} className="flex items-start gap-2">
                  <span
                    className={cn(
                      'mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full',
                      onDuty ? 'bg-master-green' : 'bg-master-gold',
                    )}
                    aria-hidden
                  />
                  <div className="min-w-0 flex-1">
                    <span className="text-size-label text-master-ink">{item.displayName}</span>
                    <span
                      className={cn(
                        'ml-1.5 text-size-badge',
                        onDuty ? 'text-master-green' : 'text-master-gold',
                      )}
                    >
                      {onDuty ? '在位' : '新岗位'}
                    </span>
                    <p className="text-size-badge leading-4 text-master-ink-faint">
                      {item.goal || '模型没写职责说明，录用后可按岗位名补一句。'}
                    </p>
                  </div>
                </li>
              )
            })}
          </ul>
          {teamResult ? (
            <p className="mt-1.5 text-size-badge leading-4 text-master-ink-subtle">
              {teamResult.created.length > 0
                ? `已建 ${teamResult.created.length} 个岗位：${teamResult.created.join('、')}。`
                : ''}
              {teamResult.failed.length > 0
                ? `没建成 ${teamResult.failed.length} 个：${teamResult.failed
                    .map((f) => `${f.name}（${f.reason}）`)
                    .join('；')}。`
                : ''}
            </p>
          ) : null}
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-size-badge tabular-nums text-master-ink-subtle">
              共 {proposals.length} 个 · 缺 {teamMissing.length} 个
            </span>
            <Button
              variant={teamMissing.length > 0 ? 'default' : 'ghost'}
              size="xs"
              disabled={teamMissing.length === 0 || teamBusy || staffUnread || loading}
              onClick={() => void onHireTeam()}
              aria-label={
                teamMissing.length === 0
                  ? '拆出的岗位都已在位'
                  : `全部录用拆出的 ${teamMissing.length} 个岗位`
              }
              className={cn(
                'gap-1 px-2 text-size-caption',
                teamMissing.length === 0 &&
                  'text-master-ink-subtle hover:bg-master-soft hover:text-master-ink',
              )}
            >
              {hiringTeam ? (
                <RefreshCw className="h-3 w-3 animate-spin" aria-hidden />
              ) : teamMissing.length === 0 ? (
                <CircleCheck className="h-3 w-3" aria-hidden />
              ) : (
                <UserPlus className="h-3 w-3" aria-hidden />
              )}
              {hiringTeam
                ? '正在招人…'
                : teamMissing.length === 0
                  ? '这些岗位都已在位'
                  : `全部录用（建 ${teamMissing.length} 个岗）`}
            </Button>
          </div>
        </div>
      ) : null}
    </section>
  )
}
