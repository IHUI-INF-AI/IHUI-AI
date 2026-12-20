// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Label, Switch, Textarea } from '@ihui/ui-react'

import { SamplingNumberField } from './sampling-number-field'
import {
  SAMPLING_LIMITS,
  type SamplingParamKey,
  type SamplingParams,
} from '@/stores/sampling-params'

/** 采样参数四项、知识库开关与 system prompt 的统一表单区(聊天面板与设置卡片共用)。 */
export function SamplingParamsFields({
  namespace,
  params,
  set,
  numberInputClassName,
  numberInputStyle,
  knowledgeContextId,
  knowledgeContextTestId,
  promptTextareaRows,
  promptTextareaClassName,
  beforePromptTextarea,
}: {
  namespace: 'chat.sampling' | 'settings.sampling'
  params: SamplingParams
  set: (key: SamplingParamKey) => (value: boolean | number | string | undefined) => void
  numberInputClassName: string
  numberInputStyle?: React.CSSProperties
  knowledgeContextId: string
  knowledgeContextTestId: string
  promptTextareaRows: number
  promptTextareaClassName: string
  beforePromptTextarea?: React.ReactNode
}) {
  const t = useTranslations(namespace)
  const systemPrompt = params.systemPrompt ?? ''

  return (
    <>
      <SamplingNumberField
        namespace={namespace}
        inputClassName={numberInputClassName}
        inputStyle={numberInputStyle}
        testId="sampling-temperature"
        label={t('temperature')}
        hint={t('temperatureHint')}
        value={params.temperature}
        min={SAMPLING_LIMITS.temperature.min}
        max={SAMPLING_LIMITS.temperature.max}
        step={SAMPLING_LIMITS.temperature.step}
        onChange={set('temperature')}
      />
      <SamplingNumberField
        namespace={namespace}
        inputClassName={numberInputClassName}
        inputStyle={numberInputStyle}
        testId="sampling-top-p"
        label={t('topP')}
        hint={t('topPHint')}
        value={params.topP}
        min={SAMPLING_LIMITS.topP.min}
        max={SAMPLING_LIMITS.topP.max}
        step={SAMPLING_LIMITS.topP.step}
        onChange={set('topP')}
      />
      <SamplingNumberField
        namespace={namespace}
        inputClassName={numberInputClassName}
        inputStyle={numberInputStyle}
        testId="sampling-top-k"
        label={t('topK')}
        hint={t('topKHint')}
        value={params.topK}
        min={SAMPLING_LIMITS.topK.min}
        max={SAMPLING_LIMITS.topK.max}
        step={SAMPLING_LIMITS.topK.step}
        onChange={set('topK')}
      />
      <SamplingNumberField
        namespace={namespace}
        inputClassName={numberInputClassName}
        inputStyle={numberInputStyle}
        testId="sampling-max-tokens"
        label={t('maxTokens')}
        hint={t('maxTokensHint')}
        value={params.maxTokens}
        min={SAMPLING_LIMITS.maxTokens.min}
        max={SAMPLING_LIMITS.maxTokens.max}
        step={SAMPLING_LIMITS.maxTokens.step}
        onChange={set('maxTokens')}
      />

      {/* P1 #26(2026-09-16 立):知识库默认注入开关。checked = knowledgeContext !== false
          (undefined/true 均为默认开);打开即回默认(不落盘),关闭显式存 false。 */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <Label htmlFor={knowledgeContextId} className="text-label font-medium">
            {t('knowledgeContext')}
          </Label>
          <p className="text-size-caption leading-snug text-muted-foreground">
            {t('knowledgeContextHint')}
          </p>
        </div>
        <Switch
          id={knowledgeContextId}
          data-testid={knowledgeContextTestId}
          checked={params.knowledgeContext !== false}
          onCheckedChange={(checked) => set('knowledgeContext')(checked)}
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="sampling-system-prompt" className="text-label font-medium">
            {t('systemPrompt')}
          </Label>
          <span className="text-size-caption tabular-nums text-muted-foreground">
            {systemPrompt.length}/{SAMPLING_LIMITS.systemPromptMax}
          </span>
        </div>
        {beforePromptTextarea}
        <Textarea
          id="sampling-system-prompt"
          data-testid="sampling-system-prompt"
          value={systemPrompt}
          maxLength={SAMPLING_LIMITS.systemPromptMax}
          placeholder={t('systemPromptPlaceholder')}
          onChange={(e) => set('systemPrompt')(e.target.value)}
          rows={promptTextareaRows}
          className={promptTextareaClassName}
        />
        <p className="text-size-caption leading-snug text-muted-foreground">
          {t('systemPromptHint')}
        </p>
      </div>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
