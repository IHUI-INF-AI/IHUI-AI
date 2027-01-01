// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管首次使用引导（2026-12-19 立）。
 *
 * 登录用户第一次进 /master 时给一条可关闭的三步路径，并允许一键让总管
 * 带着跑一遍（只预填示例提示词，不自动发送）。游客不显示；点「不再提示」
 * 后按浏览器记住，不再打扰。SSR 首帧不读 localStorage，挂载后再决定显隐。
 */
import { useEffect, useState } from 'react'
import { Button } from '@ihui/ui-react'
import { Sparkles, X } from 'lucide-react'

import { setPendingAiPrompt } from '@/lib/ai-handoff-pending'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useTranslations } from 'next-intl'
import { MASTER_FOCUS_RING } from './master-form-fields'

export const MASTER_FIRST_RUN_GUIDE_STORAGE_KEY = 'ihui.master.firstRunGuide.dismissed.v1'

/** 首屏引导的预填提示词键（Y1-Q4-03）：文案走当前语言词库，绝不把整本 2MB 词库包静态打进客户端。 */
export const MASTER_FIRST_RUN_GUIDE_PROMPT_KEY = 'guidePrompt' as const

const STEPS = [
  { titleKey: 'guideStep1Title', descKey: 'guideStep1Desc' },
  { titleKey: 'guideStep2Title', descKey: 'guideStep2Desc' },
  { titleKey: 'guideStep3Title', descKey: 'guideStep3Desc' },
] as const

function readDismissed(): boolean {
  try {
    return window.localStorage.getItem(MASTER_FIRST_RUN_GUIDE_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

function writeDismissed(): void {
  try {
    window.localStorage.setItem(MASTER_FIRST_RUN_GUIDE_STORAGE_KEY, '1')
  } catch {
    // 隐私模式/配额满：本次会话先收起，不打断使用。
  }
}

export function MasterFirstRunGuide({ guest = false }: { guest?: boolean }) {
  const t = useTranslations('masterCockpit')
  const [hidden, setHidden] = useState(true)

  useEffect(() => {
    setHidden(guest || readDismissed())
  }, [guest])

  if (guest || hidden) return null

  const startTour = () => {
    setPendingAiPrompt(t(MASTER_FIRST_RUN_GUIDE_PROMPT_KEY))
    useAiPanelStore.getState().openMaster()
    setHidden(true)
  }

  const dismissForever = () => {
    writeDismissed()
    setHidden(true)
  }

  return (
    <section
      aria-label={t('guideAria')}
      data-testid="master-first-run-guide"
      className="mx-3 mt-3 rounded-xl border border-line-container bg-master-surface px-3 py-2.5 shadow-elevation-sm"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-size-label font-medium text-master-ink">
            <Sparkles className="h-3.5 w-3.5 text-master-ink-muted" aria-hidden />
            {t('guideTitle')}
          </p>
          <ol className="mt-2 grid gap-2 sm:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step.titleKey} className="flex items-start gap-2">
                <span
                  aria-hidden
                  className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-master-soft text-size-badge font-medium text-master-ink-muted"
                >
                  {index + 1}
                </span>
                <span className="min-w-0">
                  <span className="block text-size-caption font-medium text-master-ink">
                    {t(step.titleKey)}
                  </span>
                  <span className="block text-size-caption text-master-ink-subtle">
                    {t(step.descKey)}
                  </span>
                </span>
              </li>
            ))}
          </ol>
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <Button
              size="xs"
              type="button"
              onClick={startTour}
              data-tooltip={t(MASTER_FIRST_RUN_GUIDE_PROMPT_KEY)}
              aria-label={t(MASTER_FIRST_RUN_GUIDE_PROMPT_KEY)}

            >
              <Sparkles className="h-3 w-3" aria-hidden />
              {t('guideStart')}
            </Button>
            <Button
              variant="ghost"
              size="xs"
              type="button"
              onClick={dismissForever}
              className="text-master-ink-muted"
            >
              {t('guideDismiss')}
            </Button>
          </div>
        </div>
        <Button
          size="icon-xs"
          variant="icon-muted"
          type="button"
          aria-label={t('guideCloseAria')}
          onClick={() => setHidden(true)}
          className={`shrink-0 text-master-ink-muted transition hover:bg-master-soft hover:text-master-ink ${MASTER_FOCUS_RING}`}
        >
          <X className="h-4 w-4" aria-hidden />
        </Button>
      </div>
    </section>
  )
}
