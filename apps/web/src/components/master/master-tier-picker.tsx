// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Check, Gauge } from 'lucide-react'
import { ChevronDown } from '@/components/icons/lucide-safe'

import { toast } from '@/components/common/Toaster'
import { useMasterPersona } from '@/hooks/use-master-persona'
import { cn } from '@/lib/utils'
import { useLayerEscape } from '@/hooks/use-layer-escape'
import { describeMasterError } from './master-error-text'
import {
  MODEL_TIER_OPTIONS,
  MODEL_TIER_PANEL_HINT,
  modelTierLabel,
  normalizeModelTier,
  type MasterModelTier,
} from './master-persona-options'
import { Button } from '@ihui/ui-react'

/** 总管对话 · 模型档位选择器（Web 原生版，2026-12-20 收口）。 */
export function MasterTierPicker({ disabled = false }: { disabled?: boolean }) {
  const t = useTranslations('masterTierPicker')
  const { persona, save } = useMasterPersona()
  const [saving, setSaving] = useState(false)
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement | null>(null)
  const pickerId = useId()

  useLayerEscape(open, pickerId, () => setOpen(false))

  const tier = normalizeModelTier(persona.modelTier)
  const blocked = disabled || saving

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
    }
  }, [open])

  const choose = async (next: MasterModelTier) => {
    setOpen(false)
    if (blocked || next === tier) return
    setSaving(true)
    try {
      await save({ ...persona, modelTier: next === 'auto' ? null : next })
      toast.success(t('switched', { label: modelTierLabel(next) }), {
        description: t('switchedDesc'),
      })
    } catch (err) {
      toast.error(t('failed'), { description: describeMasterError(err, t('retryLater')) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="relative shrink-0" ref={rootRef}>
      <Button
        size="sm"
        variant="bare"
        type="button"
        data-testid="master-tier-picker-trigger"
        aria-label={t('triggerAria', { label: modelTierLabel(tier) })}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={blocked}
        onClick={() => setOpen((current) => !current)}
        className="inline-flex min-w-0 items-center gap-1 rounded-md px-2 text-title font-medium text-foreground transition-colors hover:bg-accent focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Gauge className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span className="max-w-40 truncate">{modelTierLabel(tier)}</span>
        <ChevronDown
          className={cn(
            'h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform',
            open ? 'rotate-180' : '',
          )}
          aria-hidden="true"
        />
      </Button>

      {open ? (
        <div
          role="listbox"
          aria-label={t('listAria')}
          className="absolute bottom-full left-0 z-popover mb-1.5 w-[260px] rounded-lg border border-line-divider bg-card p-1.5 shadow-elevation-lg"
        >
          <p className="px-2 pb-1.5 pt-1 text-label leading-snug text-muted-foreground">
            {MODEL_TIER_PANEL_HINT}
          </p>
          <div className="space-y-1">
            {MODEL_TIER_OPTIONS.map((option) => {
              const active = tier === option.value
              return (
                <Button
                  variant="bare"
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => void choose(option.value)}
                  className={cn(
                    'h-auto gap-0 justify-start w-full rounded-md px-2.5 py-2 text-left transition-colors',
                    active
                      ? 'h-auto gap-0 justify-start bg-muted'
                      : 'h-auto gap-0 justify-start hover:bg-muted/60',
                  )}
                >
                  <span className="flex items-center gap-2">
                    <span className="text-body font-medium">{option.label}</span>
                    {active ? (
                      <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    ) : null}
                  </span>
                  <span className="mt-0.5 block text-label leading-snug text-muted-foreground">
                    {option.hint}
                  </span>
                </Button>
              )
            })}
          </div>
        </div>
      ) : null}
    </div>
  )
}
