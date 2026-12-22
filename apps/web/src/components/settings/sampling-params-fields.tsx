// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'

import { SamplingNumberField } from './sampling-number-field'
import {
  SAMPLING_LIMITS,
  type SamplingParamKey,
  type SamplingParams,
} from '@/stores/sampling-params'

interface SamplingNumberFieldsProps {
  namespace: 'chat.sampling' | 'settings.sampling'
  params: SamplingParams
  set: (key: SamplingParamKey) => (value: boolean | number | string | undefined) => void
  numberInputClassName: string
  numberInputStyle?: React.CSSProperties
}

/**
 * 四个数值采样参数(温度 / 候选词范围 / 候选词数量 / 最大输出长度)。
 *
 * 仅管理员/开发者可见(判据唯一源 = @ihui/shared/ui/sampling-params-spec 的
 * SAMPLING_DEVELOPER_KEYS);聊天「回答风格」弹窗的高级参数区与设置页卡片共用本组件,
 * 普通用户界面不渲染这一块。
 */
export function SamplingNumberFields({
  namespace,
  params,
  set,
  numberInputClassName,
  numberInputStyle,
}: SamplingNumberFieldsProps) {
  const t = useTranslations(namespace)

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
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
