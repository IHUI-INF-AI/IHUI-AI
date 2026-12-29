// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 回答风格预设选择器(2026-12-22 李总拍板)
 *
 * 原先普通用户只能在「采样参数」下拉里选一个原生 select;现在改成看得懂的风格卡片:
 * 每张卡片带名称 + 一句白话说明,选中态有勾选标记,键盘/读屏走 radiogroup 语义。
 * 聊天「回答风格」弹窗与设置页「AI 回答偏好」卡片共用本组件(单一实现)。
 */

import { Button } from '@ihui/ui-react'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Check } from 'lucide-react'

import { cn } from '@/lib/utils'
import {
  PERSONALITY_PRESET_IDS,
  type PersonalityPresetId,
} from '@/components/chat/personality-presets'

interface PersonalityPresetCopy {
  label: string
  description: string
  prompt: string
}

/** 六种风格在 chat.personalityPresets 下的相对键(逐枚写全,不用拼接键名) */
const PRESET_COPY_KEYS: Record<
  PersonalityPresetId,
  { label: string; description: string; prompt: string }
> = {
  default: {
    label: 'default.label',
    description: 'default.description',
    prompt: 'default.prompt',
  },
  concise: {
    label: 'concise.label',
    description: 'concise.description',
    prompt: 'concise.prompt',
  },
  developer: {
    label: 'developer.label',
    description: 'developer.description',
    prompt: 'developer.prompt',
  },
  translator: {
    label: 'translator.label',
    description: 'translator.description',
    prompt: 'translator.prompt',
  },
  tutor: {
    label: 'tutor.label',
    description: 'tutor.description',
    prompt: 'tutor.prompt',
  },
  creative: {
    label: 'creative.label',
    description: 'creative.description',
    prompt: 'creative.prompt',
  },
}

/** 取当前语言的六种风格文案(聊天弹窗 / 设置卡片共用) */
export function usePersonalityPresetCopy(): Record<PersonalityPresetId, PersonalityPresetCopy> {
  const t = useTranslations('chat.personalityPresets')
  return React.useMemo(() => {
    const out = {} as Record<PersonalityPresetId, PersonalityPresetCopy>
    for (const id of PERSONALITY_PRESET_IDS) {
      const keys = PRESET_COPY_KEYS[id]
      out[id] = {
        label: t(keys.label),
        description: t(keys.description),
        prompt: t(keys.prompt),
      }
    }
    return out
  }, [t])
}

/** 当前 systemPrompt 精确匹配哪种风格;空文本或手改过的自定义文本 → undefined */
export function activePersonalityPreset(
  systemPrompt: string,
  copy: Record<PersonalityPresetId, PersonalityPresetCopy>,
): PersonalityPresetId | undefined {
  if (!systemPrompt) return undefined
  return PERSONALITY_PRESET_IDS.find((id) => copy[id].prompt === systemPrompt)
}

export function PersonalityPresetPicker({
  value,
  onChange,
  ariaLabel,
  testIdPrefix = 'sampling-preset',
}: {
  /** 当前 systemPrompt 文本 */
  value: string
  /** 选中某种风格 → 回写它的 prompt 文本(与既有 setParam 契约一致) */
  onChange: (prompt: string) => void
  ariaLabel: string
  testIdPrefix?: string
}) {
  const copy = usePersonalityPresetCopy()
  const active = activePersonalityPreset(value, copy)

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className="grid grid-cols-1 gap-1.5 sm:grid-cols-2"
    >
      {PERSONALITY_PRESET_IDS.map((id) => {
        const item = copy[id]
        const selected = active === id
        return (
          <Button
            variant="bare"
            size="auto"
            key={id}
            type="button"
            role="radio"
            aria-checked={selected}
            data-testid={`${testIdPrefix}-${id}`}
            onClick={() => onChange(item.prompt)}
            className={cn(
              'rounded-md border px-2.5 py-2 text-left transition-colors',
              'focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus',
              selected
                ? 'border-line-selected bg-accent text-foreground'
                : 'border-line-container bg-transparent hover:bg-accent',
            )}
          >
            <span className="flex items-center gap-1.5">
              <span className="text-label font-medium">{item.label}</span>
              {selected ? (
                <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
              ) : null}
            </span>
            <span className="mt-0.5 block text-size-caption leading-snug text-muted-foreground">
              {item.description}
            </span>
          </Button>
        )
      })}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
