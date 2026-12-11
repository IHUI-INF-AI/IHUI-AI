// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 总管 · 团队运行详情（2026-12-10 O76 第二十一刀），从面板原样抽出。 */
'use client'

import { ArrowLeft } from 'lucide-react'
import type { SubagentDispatch } from '@ihui/api-client'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'

import {
  FAILED_STATUS,
  RUNNING_STATUS,
  STATUS_DOT,
  STATUS_LABEL,
  formatTime,
} from './team-runs-meta'
import { TapTarget } from '@ihui/ui-react'

export function TeamRunDetail({
  selected,
  onBack,
  busyId,
  actionError,
  setActionError,
  confirmCancel,
  setConfirmCancel,
  stopDispatch,
  continueDispatch,
}: {
  selected: SubagentDispatch
  onBack: () => void
  busyId: string | null
  actionError: string
  setActionError: (value: string) => void
  confirmCancel: SubagentDispatch | null
  setConfirmCancel: (value: SubagentDispatch | null) => void
  stopDispatch: (dispatch: SubagentDispatch) => Promise<void>
  continueDispatch: (dispatch: SubagentDispatch) => Promise<void>
}) {
  return (
      <div className="flex h-full min-h-0 flex-col overflow-auto">
        <div className="flex shrink-0 items-center gap-2 px-4 py-3">
          <TapTarget
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-size-label text-master-ink-muted transition hover:bg-master-soft-4 hover:text-master-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            返回团队运行
          </TapTarget>
        </div>
        <div className="flex flex-col gap-3 px-4 pb-5">
          <div className="rounded-lg border border-master-soft-4 bg-master-canvas p-4">
            <div className="flex items-start gap-2">
              <span
                className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                  STATUS_DOT[selected.status] ?? 'bg-master-ink-faint'
                }`}
              />
              <div className="min-w-0">
                <p className="text-size-strong leading-6 text-master-ink">{selected.goal}</p>
                <p className="mt-1 text-size-label text-master-ink-subtle">
                  {STATUS_LABEL[selected.status] ?? selected.status}
                  {selected.agentRole ? ` · ${selected.agentRole}` : ''}
                  {selected.orchestration ? ` · ${selected.orchestration}` : ''}
                  {` · ${formatTime(selected.createdAt)}`}
                </p>
              </div>
            </div>
            {selected.result && (
              <p className="mt-3 whitespace-pre-wrap break-words rounded-md bg-master-soft-2 p-3 text-size-label leading-6 text-master-ink-muted">
                {selected.result}
              </p>
            )}
            {selected.errorMessage && (
              <p className="mt-3 whitespace-pre-wrap break-words rounded-md bg-master-soft-2 p-3 text-size-label leading-6 text-master-red">
                {selected.errorMessage}
              </p>
            )}
          </div>
          {selected.metrics && (
            <div className="grid grid-cols-2 gap-2 text-size-label text-master-ink-subtle">
              <span>Token：{selected.metrics.totalTokens ?? '未判定'}</span>
              <span>已耗时：{Math.round((selected.metrics.elapsedMs ?? 0) / 1000)} 秒</span>
              <span>步骤：{selected.metrics.steps?.length ?? 0}</span>
              <span>工具调用：{selected.metrics.toolCalls ?? '未判定'}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {RUNNING_STATUS.has(selected.status) && (
              <button
                type="button"
                disabled={busyId === selected.id}
                onClick={() => {
                  setActionError('')
                  setConfirmCancel(selected)
                }}
                className="inline-flex h-8 items-center rounded-md border border-master-line-3 bg-master-canvas px-3 text-size-label text-master-red transition hover:bg-master-soft-2 disabled:opacity-50"
              >
                停止这个任务
              </button>
            )}
            {FAILED_STATUS.has(selected.status) && (
              <button
                type="button"
                disabled={busyId === selected.id}
                onClick={() => void continueDispatch(selected)}
                className="inline-flex h-8 items-center rounded-md border border-master-line-3 bg-master-canvas px-3 text-size-label text-master-ink transition hover:bg-master-soft-2 disabled:opacity-50"
              >
                {busyId === selected.id ? '正在继续…' : '从检查点继续'}
              </button>
            )}
            {actionError && (
              <p className="min-w-0 flex-1 text-size-label text-master-red">{actionError}</p>
            )}
          </div>
        </div>
        <ConfirmDialog
          open={Boolean(confirmCancel)}
          title="停止这个任务？"
          description={
            confirmCancel
              ? `「${confirmCancel.goal}」会立即停下，已完成的步骤与产物保留。`
              : undefined
          }
          confirmText="停止"
          variant="destructive"
          onCancel={() => setConfirmCancel(null)}
          onConfirm={() => {
            if (confirmCancel) void stopDispatch(confirmCancel)
          }}
        />
      </div>
  )
}
