// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 总管 · 新建智能体的一句话起草区（2026-12-10 O76 第十七刀），从表单原样抽出。 */
'use client'

import { useTranslations } from 'next-intl'
import { getAgentTemplates, seedAgentDraft } from './master-agent-draft'
import { inputClass } from './master-form-fields'
import { MasterButton } from '@/components/master/master-button'
import { Button, Input } from '@ihui/ui-react'

export function AgentCreateSeedPanel({
  oneLiner,
  setOneLiner,
  applySeed,
  draftNote,
}: {
  oneLiner: string
  setOneLiner: (value: string) => void
  applySeed: (seed: ReturnType<typeof seedAgentDraft>) => void
  draftNote: string
}) {
  const t = useTranslations('masterAgentForm')
  const draftT = useTranslations()
  const templates = getAgentTemplates(draftT)
  return (
    <div className="mt-3 rounded-xl bg-master-surface p-2.5">
      <label
        htmlFor="master-agent-one-liner"
        className="mb-1 block text-size-caption font-medium text-master-ink-muted"
      >
        {t('seedTitle')}
      </label>
      <div className="flex flex-wrap gap-2">
        <Input
          id="master-agent-one-liner"
          value={oneLiner}
          onChange={(event) => setOneLiner(event.target.value)}
          placeholder={t('seedPlaceholder')}
          maxLength={120}
          className={`${inputClass} min-w-0 flex-1 h-auto`}
        />
        <MasterButton
          tone="inkSolid"
          size="compact"
          onClick={() => applySeed(seedAgentDraft(oneLiner, draftT))}
        >
          {t('seedGenerate')}
        </MasterButton>
      </div>
      <div className="mt-2 flex flex-wrap gap-1">
        {templates.map((template) => (
          <Button size="auto"
            variant="bare"
            key={template.id}
            type="button"
            onClick={() => {
              setOneLiner(template.oneLiner)
              applySeed(seedAgentDraft(template.oneLiner, draftT))
            }}
            className="rounded-md border border-line-container bg-master-canvas px-2 py-0.5 text-size-badge text-master-ink-muted transition hover:bg-master-soft-2"
          >
            {template.label}
          </Button>
        ))}
      </div>
      {draftNote && <p className="mt-1.5 text-size-badge text-master-ink-faint">{draftNote}</p>}
    </div>
  )
}
