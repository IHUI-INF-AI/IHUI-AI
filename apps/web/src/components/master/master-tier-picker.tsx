// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管对话 · 模型档位选择器（2026-12-16 立）。
 *
 * 为什么要有它：总管对话的工具条原来长的是通用 ModelSelector（per-turn 指定某个模型），
 * 而人格设置里另有一个「模型档位（自动/快档/强档）」—— 两处都能改、谁生效看后端优先级，
 * 用户改了一处另一处没变，互相打架。
 *
 * 现在收成一处：对话工具条只选档位，选中即保存到总管偏好（与人格设置同一份
 * `/api/master/profile`、同一个 useMasterPersona hook、同一条 `master:persona-changed` 广播），
 * 发消息时不再带 per-turn 的 model 覆盖，后端统一按 persona.modelTier 选腿。
 */
'use client'

import { useId, useRef, useState } from 'react'
import { Check, Gauge } from 'lucide-react'
import { ChevronDown } from '@/components/icons/lucide-safe'

import { PortalPanel } from '@/components/feedback/portal-panel'
import { toast } from '@/components/common/Toaster'
import { useMasterPersona } from '@/hooks/use-master-persona'
import { cn } from '@/lib/utils'
import { MasterButton } from './master-button'
import { describeMasterError } from './master-error-text'
import {
  MODEL_TIER_OPTIONS,
  modelTierLabel,
  normalizeModelTier,
  type MasterModelTier,
} from './master-persona-options'

export function MasterTierPicker({ disabled = false }: { disabled?: boolean }) {
  const { persona, save } = useMasterPersona()
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const anchorRef = useRef<HTMLButtonElement | null>(null)
  const panelId = useId()
  const tier = normalizeModelTier(persona.modelTier)

  const choose = async (next: MasterModelTier) => {
    setOpen(false)
    if (saving || disabled || next === tier) return
    setSaving(true)
    try {
      await save({ ...persona, modelTier: next === 'auto' ? null : next })
      toast.success(`模型档位已切到${modelTierLabel(next)}`, {
        description: '总管和它派出去的智能体都按这一档跑，下一句就生效',
      })
    } catch (err) {
      toast.error('档位没切成', { description: describeMasterError(err, '稍后再试') })
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <MasterButton
        ref={anchorRef}
        tone="line3"
        size="caption"
        type="button"
        disabled={disabled || saving}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={`模型档位：${modelTierLabel(tier)}，点击切换`}
        data-testid="master-tier-picker-trigger"
        onClick={() => setOpen((value) => !value)}
        className="h-8 gap-1 px-2.5"
      >
        <Gauge className="h-3.5 w-3.5 text-master-gold" aria-hidden />
        <span>{modelTierLabel(tier)}</span>
        <ChevronDown
          className={cn('h-3 w-3 text-master-ink-faint transition', open && 'rotate-180')}
          aria-hidden
        />
      </MasterButton>
      <PortalPanel
        open={open}
        anchorRef={anchorRef}
        side="top"
        align="center"
        gap={6}
        onClose={() => setOpen(false)}
        role="listbox"
        testId="master-tier-picker"
        className="w-[260px] rounded-xl border border-stroke-subtle bg-master-surface p-1.5 shadow-elevation-xl"
      >
        <p
          id={panelId}
          className="px-2 pb-1 pt-0.5 text-size-badge leading-4 text-master-ink-faint"
        >
          模型档位 · 总管和它派出去的智能体都按这一档跑，不改说话风格
        </p>
        <div className="flex flex-col gap-1">
          {MODEL_TIER_OPTIONS.map((option) => {
            const active = tier === option.value
            return (
              <MasterButton
                key={option.value}
                tone={active ? 'goldLine' : 'line3'}
                size="caption"
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => void choose(option.value)}
                className="w-full justify-start gap-2 whitespace-normal px-2 py-1.5 text-left"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 text-size-label">
                    {option.label}
                    {active ? <Check className="h-3 w-3 text-master-gold" aria-hidden /> : null}
                  </span>
                  <span className="mt-0.5 block text-size-badge font-normal leading-4 text-master-ink-subtle">
                    {option.hint}
                  </span>
                </span>
              </MasterButton>
            )
          })}
        </div>
      </PortalPanel>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
