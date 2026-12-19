// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import Link from 'next/link'
import { MessageCircle } from 'lucide-react'

import { MasterButton } from './master-button'
import { MasterDispatchButton } from './master-dispatch-composer'

type BriefT = (key: string, values?: Record<string, string | number>) => string

/**
 * 智能体履历抽屉底栏（2026-12-19 拆分自 MasterAgentBriefDrawer）：
 * 派活主按钮 / 不能派活的原因 + 「对话」单聊入口 + 查看全部任务。
 */
export function MasterAgentBriefFooter({
  canDispatch,
  isRole,
  hasReg,
  regActive,
  title,
  onDispatchSubmitted,
  onChat,
  t,
}: {
  canDispatch: boolean
  isRole: boolean
  hasReg: boolean
  regActive: boolean
  title: string
  onDispatchSubmitted: () => void
  onChat: () => void
  t: BriefT
}) {
  return (
    <footer className="flex shrink-0 flex-wrap items-center gap-2 border-t border-line-divider px-4 py-3">
      {canDispatch ? (
        <MasterDispatchButton
          agentName={title}
          tone="inkSolid"
          label={t('dispatch')}
          onSubmitted={onDispatchSubmitted}
        />
      ) : isRole ? (
        <span className="text-size-caption leading-5 text-master-ink-faint">
          {t('roleCantDispatch')}
        </span>
      ) : (
        <span className="text-size-caption leading-5 text-master-ink-faint">{t('linkFirst')}</span>
      )}
      {hasReg ? (
        <MasterButton onClick={onChat} disabled={!regActive}>
          <MessageCircle className="h-3.5 w-3.5" />
          {t('chat')}
        </MasterButton>
      ) : null}
      <Link
        href="/master?view=tasks"
        className="rounded-md px-1 py-0.5 text-size-caption text-master-ink-subtle underline underline-offset-2 transition hover:text-master-ink"
      >
        {t('openTasks')}
      </Link>
    </footer>
  )
}
