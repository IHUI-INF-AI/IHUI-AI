// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 「让总管查这次失败的原因」（2026-12-14，第五轮）。
 *
 * 履历抽屉先有了这条入口，但真正信息最全的地方是**任务详情**：
 * 完整目标、报错原文、分步明细都在这一屏。人在这里看到「没跑成」，
 * 最想做的就是问一句为什么 —— 原先进详情只能自己把报错抄进对话框。
 *
 * 口径与履历一致：只预填、不发送；文案由 master-failure-brief 单一来源生成，
 * 两处出口共用同一句话，不各写一份（否则改一处必然漂一处）。
 */
import { ChevronRight } from 'lucide-react'

import { useTranslations } from 'next-intl'
import { agentDisplayName } from '@ihui/shared'
import { Button } from '@ihui/ui-react'
import { setPendingAiPrompt } from '@/lib/ai-handoff-pending'
import { useAiPanelStore } from '@/stores/ai-panel'
import { failureBriefPrompt, isFailureRun } from './master-failure-brief'

/** 够用的最小运行形状：两份任务详情（Web / 共享屏）的 run 字段都能直接传进来。 */
interface MasterReviewFailureSource {
  status: string
  goal?: string | null
  errorMessage?: string | null
  startedAt?: string | null
  createdAt?: string | null
  definitionName?: string | null
  metadata?: { leadAgent?: string | null } | null
}

interface MasterReviewFailureButtonProps {
  run: MasterReviewFailureSource
  /** 预填后要不要顺手关掉当前弹层（详情里通常要，避免面板被压在下面）。 */
  onDone?: () => void
  className?: string
}

export function MasterReviewFailureButton({ run, onDone, className }: MasterReviewFailureButtonProps) {
  const t = useTranslations('masterReviewFailure')
  if (!isFailureRun(run.status)) return null

  // 定义名常常是英文 slug（实测 `researcher`），先过 agentLabel 换中文，
  // 否则预填出去的是「查一下「researcher」…」——用户读不懂，总管也未必认得。
  const agentName = agentDisplayName(run.metadata?.leadAgent || run.definitionName, t('executor'))

  const review = () => {
    setPendingAiPrompt(
      failureBriefPrompt({
        agentName,
        run: {
          status: run.status,
          goal: run.goal ?? '',
          errorMessage: run.errorMessage ?? null,
          startedAt: run.startedAt ?? null,
          createdAt: run.createdAt ?? new Date().toISOString(),
        },
      }),
    )
    useAiPanelStore.getState().openMaster()
    onDone?.()
  }

  return (
    <div className={`flex justify-end ${className ?? ''}`}>
      <Button variant="ghost" size="auto"
        type="button"
        onClick={review}
        aria-label={t('aria', { name: agentName })}
        className="hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal inline-flex items-center gap-0.5 text-size-caption text-master-gold transition hover:opacity-80"
      >
        {t('button')}
        <ChevronRight className="h-3 w-3" aria-hidden />
      </Button>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠