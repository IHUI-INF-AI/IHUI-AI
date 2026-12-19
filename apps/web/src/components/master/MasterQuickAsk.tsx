// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 驾驶舱常驻「问总管」入口（2026-12-19 立）。
 *
 * 12-11 把对话收进右侧全局面板后，/master 上不再有输入框：<1280 宽度不自动开面板，
 * 关了面板后页面上只剩顶栏一个「总管对话」按钮，第一次来的人得先找入口再开口。
 * 这里补一条常驻问句输入条：回车或点「发给总管」直接把这句话放进总管对话的发送队列
 * 并打开面板 —— 和失败卡「重试/换人」、派活弹层走同一个队列，不另造第二套会话；
 * 空着提交只开面板。游客提交先唤起登录。
 */
import * as React from 'react'
import { ArrowUp, Sparkles } from 'lucide-react'

import { useAiPanelStore } from '@/stores/ai-panel'
import { useMasterFollowupStore } from '@/stores/master-followup'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import { cn } from '@/lib/utils'
import { MasterButton } from './master-button'
import { MASTER_FOCUS_RING } from './master-form-fields'

export const MASTER_QUICK_ASK_PLACEHOLDER = '问总管：说一件事，它来拆解、派活、盯结果…'

/** 把一句话交给总管（单一出口：驾驶舱输入条、命令面板共用）。 */
export function askMaster(question: string, options: { guest?: boolean } = {}): boolean {
  if (options.guest) {
    openLoginDialogOnce('/master')
    return false
  }
  useAiPanelStore.getState().openMaster()
  const text = question.trim()
  if (text) useMasterFollowupStore.getState().enqueue(text)
  return true
}

export function MasterQuickAsk({
  guest = false,
  className,
}: {
  guest?: boolean
  className?: string
}) {
  const [value, setValue] = React.useState('')

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (askMaster(value, { guest })) setValue('')
  }

  return (
    // stroke-exempt: 驾驶舱常驻问总线交互输入框外框（含输入与发送按钮）
    <form
      aria-label="问总管"
      data-testid="master-quick-ask"
      onSubmit={submit}
      className={cn(
        'mx-3 mt-3 flex items-center gap-2 rounded-xl border border-line-container bg-master-surface px-2.5 py-2 shadow-elevation-sm',
        className,
      )}
    >
      <Sparkles className="h-4 w-4 shrink-0 text-master-ink-muted" aria-hidden />
      <input
        type="text"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={MASTER_QUICK_ASK_PLACEHOLDER}
        aria-label="想对总管说什么"
        maxLength={4000}
        autoComplete="off"
        enterKeyHint="send"
        className={cn(
          'min-w-0 flex-1 border-0 bg-transparent py-1 text-size-label text-master-ink outline-none placeholder:text-master-ink-faint',
          MASTER_FOCUS_RING,
        )}
      />
      <MasterButton
        tone="inkSolid"
        size="compact"
        type="submit"
        aria-label="发给总管"
        className="h-7 shrink-0 gap-1 px-2 text-size-caption"
      >
        <ArrowUp className="h-3.5 w-3.5" aria-hidden />
        <span className="hidden @[520px]:inline">发给总管</span>
      </MasterButton>
    </form>
  )
}
