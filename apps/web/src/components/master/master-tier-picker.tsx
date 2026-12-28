// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Check, ChevronLeft, ChevronRight, Gauge } from 'lucide-react'
import { ChevronDown } from '@/components/icons/lucide-safe'
import { Button, SearchInput } from '@ihui/ui-react'

import { toast } from '@/components/common/Toaster'
import { useMasterPersona } from '@/hooks/use-master-persona'
import { cn } from '@/lib/utils'
import { useLayerEscape } from '@/hooks/use-layer-escape'
import { describeMasterError } from './master-error-text'
import { fetchChatModelCatalog } from '@/lib/models-api'
import { buildOptionsFromApi } from '@/components/chat/model-selector-options'
import { isBlockingReason } from '@/components/chat/model-selector-parts'
import { modelIconVendorOf } from '@/components/chat/model-tier-utils'
import { BrandIconDeferred } from '@/components/ai/brand-icon-deferred'
import {
  MODEL_TIER_OPTIONS,
  MODEL_TIER_PANEL_HINT,
  modelTierLabel,
  normalizeModelTier,
  normalizeMasterTierModelMap,
  type MasterModelTier,
  type MasterTierModelMap,
} from './master-persona-options'

interface TierModelChoice {
  value: string
  label: string
  vendor?: string
  iconUrl?: string
}

/** 总管对话 · 模型档位选择器（Web 原生版，2026-12-20 收口；2026-12-28 支持每个档位单独选模型）。 */
export function MasterTierPicker({ disabled = false }: { disabled?: boolean }) {
  const t = useTranslations('masterTierPicker')
  const { persona, save } = useMasterPersona()
  const [saving, setSaving] = useState(false)
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<'tiers' | 'models'>('tiers')
  const [pickTier, setPickTier] = useState<MasterModelTier | null>(null)
  const [choices, setChoices] = useState<TierModelChoice[]>([])
  const [choicesLoading, setChoicesLoading] = useState(false)
  const [choicesError, setChoicesError] = useState('')
  const [query, setQuery] = useState('')
  const rootRef = useRef<HTMLDivElement | null>(null)
  const choicesRequestedRef = useRef(false)
  const pickerId = useId()

  const tier = normalizeModelTier(persona.modelTier)
  const tierModels = useMemo(
    () => normalizeMasterTierModelMap(persona.modelTierModels),
    [persona.modelTierModels],
  )
  const blocked = disabled || saving

  function close() {
    setOpen(false)
    setView('tiers')
    setPickTier(null)
    setQuery('')
  }

  useLayerEscape(open, pickerId, close)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) close()
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
    }
  }, [open])

  const loadChoices = useCallback(
    async (force = false) => {
      choicesRequestedRef.current = true
      setChoicesLoading(true)
      setChoicesError('')
      try {
        const catalog = await fetchChatModelCatalog(force)
        const seenValues = new Set<string>()
        const next = buildOptionsFromApi(catalog.models)
          .filter(
            (opt) =>
              opt.value !== 'default' &&
              !opt.locked &&
              !(opt.healthReason && isBlockingReason(opt.healthReason)) &&
              (!opt.category || opt.category === 'chat' || opt.category === 'vision'),
          )
          .filter((opt) => {
            if (!opt.value || seenValues.has(opt.value)) return false
            seenValues.add(opt.value)
            return true
          })
          .map((opt) => ({
            value: opt.value,
            label: opt.label,
            vendor: modelIconVendorOf(opt, false),
            iconUrl: opt.iconUrl,
          }))
        setChoices(next)
        if (next.length === 0) {
          choicesRequestedRef.current = false
          setChoicesError(t('modelsLoadFailed'))
        }
      } catch {
        choicesRequestedRef.current = false
        setChoicesError(t('modelsLoadFailed'))
      } finally {
        setChoicesLoading(false)
      }
    },
    [t],
  )

  // 档位面板一打开就预取模型目录：否则已指定模型的档位只能显示原始模型 id，
  // 必须点进模型列表后才变回可读名称。
  useEffect(() => {
    if (!open || choicesRequestedRef.current) return
    void loadChoices(false)
  }, [open, loadChoices])

  const openModelChooser = (nextTier: MasterModelTier) => {
    setPickTier(nextTier)
    setView('models')
    setQuery('')
    if (choices.length === 0 && !choicesLoading) void loadChoices(false)
  }

  const choose = async (next: MasterModelTier) => {
    close()
    if (blocked || next === tier) return
    setSaving(true)
    try {
      await save({
        ...persona,
        modelTier: next === 'auto' ? null : next,
        modelTierModels: tierModels,
      })
      toast.success(t('switched', { label: modelTierLabel(next) }), {
        description: t('switchedDesc'),
      })
    } catch (err) {
      toast.error(t('failed'), { description: describeMasterError(err, t('retryLater')) })
    } finally {
      setSaving(false)
    }
  }

  const saveTierModel = async (modelId: string | null) => {
    if (!pickTier || blocked) return
    const targetTier = pickTier
    const nextModels: MasterTierModelMap = { ...tierModels, [targetTier]: modelId }
    setSaving(true)
    try {
      await save({ ...persona, modelTierModels: nextModels })
      toast.success(
        t(modelId ? 'modelSaved' : 'modelCleared', {
          label: modelTierLabel(targetTier),
        }),
        { description: t('switchedDesc') },
      )
      setView('tiers')
      setPickTier(null)
      setQuery('')
    } catch (err) {
      toast.error(t('failed'), { description: describeMasterError(err, t('retryLater')) })
    } finally {
      setSaving(false)
    }
  }

  const filteredChoices = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return choices
    return choices.filter(
      (choice) =>
        choice.label.toLowerCase().includes(q) || choice.value.toLowerCase().includes(q),
    )
  }, [choices, query])

  const pickOption = pickTier
    ? MODEL_TIER_OPTIONS.find((option) => option.value === pickTier)
    : undefined
  const pickedModel = pickTier ? tierModels[pickTier] : null

  const modelLabelOf = (tierKey: MasterModelTier): string => {
    const selected = tierModels[tierKey]
    if (!selected) return t('modelDefault')
    return choices.find((choice) => choice.value === selected)?.label ?? selected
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
        onClick={() => (open ? close() : setOpen(true))}
        className="inline-flex min-w-0 items-center gap-1 rounded-md px-2 text-title font-medium text-foreground transition-colors hover:bg-accent focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Gauge className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span className="max-w-40 truncate">
          {t('listAria')} · {modelTierLabel(tier)}
        </span>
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
          aria-label={
            view === 'models' && pickOption
              ? t('chooseModel', { label: pickOption.label })
              : t('listAria')
          }
          className="absolute bottom-full left-0 z-popover mb-1.5 w-[280px] max-w-[calc(100vw-24px)] rounded-lg border border-line-divider bg-card p-1.5 shadow-elevation-lg"
        >
          {view === 'tiers' ? (
            <>
              <p className="px-2 pb-1.5 pt-1 text-label leading-snug text-muted-foreground">
                {MODEL_TIER_PANEL_HINT}
              </p>
              <div className="space-y-1">
                {MODEL_TIER_OPTIONS.map((option) => {
                  const active = tier === option.value
                  return (
                    <div
                      key={option.value}
                      className={cn(
                        'rounded-md border transition-colors',
                        active
                          ? 'border-line-selected bg-muted'
                          : 'border-transparent hover:bg-muted/40',
                      )}
                    >
                      <Button
                        variant="bare"
                        type="button"
                        role="option"
                        aria-selected={active}
                        disabled={blocked}
                        onClick={() => void choose(option.value)}
                        className="flex h-auto w-full flex-col items-start justify-start gap-0.5 rounded-md px-2.5 pb-1 pt-2 text-left transition-colors"
                      >
                        <span className="flex items-center gap-1.5">
                          <span className="text-body font-medium">{option.label}</span>
                          {active ? (
                            <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                          ) : null}
                        </span>
                        <span className="block w-full text-label leading-snug text-muted-foreground">
                          {option.hint}
                        </span>
                      </Button>
                      <Button
                        variant="bare"
                        type="button"
                        aria-label={t('chooseModel', { label: option.label })}
                        disabled={blocked}
                        onClick={() => openModelChooser(option.value)}
                        className="flex h-auto w-full items-center justify-between gap-2 rounded-md px-2.5 pb-2 pt-1 text-left text-label text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
                      >
                        <span
                          className="min-w-0 truncate"
                          title={tierModels[option.value] ?? undefined}
                        >
                          {t('modelValue', { model: modelLabelOf(option.value) })}
                        </span>
                        <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      </Button>
                    </div>
                  )
                })}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-1 px-1 pb-1 pt-0.5">
                <Button
                  variant="bare"
                  size="xs"
                  type="button"
                  aria-label={t('backToTiers')}
                  onClick={() => {
                    setView('tiers')
                    setPickTier(null)
                    setQuery('')
                  }}
                  className="inline-flex items-center gap-1 px-1.5 text-label text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('backToTiers')}</span>
                </Button>
              </div>
              <p className="px-2 pb-1.5 text-label text-muted-foreground">
                {t('chooseModel', { label: pickOption?.label ?? '' })}
              </p>
              <SearchInput
                variant="bare"
                wrapperClassName="mb-1.5"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('searchPlaceholder')}
                aria-label={t('searchPlaceholder')}
              />
              <div className="max-h-64 space-y-1 overflow-y-auto">
                <Button
                  variant="bare"
                  size="auto"
                  type="button"
                  role="option"
                  aria-selected={!pickedModel}
                  disabled={blocked}
                  onClick={() => void saveTierModel(null)}
                  className={cn(
                    'flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left transition-colors disabled:opacity-50',
                    !pickedModel ? 'bg-muted' : 'hover:bg-muted/60',
                  )}
                >
                  <span className="flex flex-col items-start">
                    <span className="text-body font-medium">{t('modelDefault')}</span>
                    <span className="text-label text-muted-foreground">
                      {t('modelDefaultHint')}
                    </span>
                  </span>
                  {!pickedModel ? (
                    <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                  ) : null}
                </Button>
                {choicesLoading ? (
                  <p className="px-2 py-2 text-label text-muted-foreground">
                    {t('modelsLoading')}
                  </p>
                ) : choicesError ? (
                  <div className="flex items-center justify-between gap-2 px-2 py-2 text-label text-muted-foreground">
                    <span>{choicesError}</span>
                    <Button
                      variant="bare"
                      size="xs"
                      type="button"
                      onClick={() => void loadChoices(true)}
                      className="shrink-0 px-2 text-label text-foreground hover:bg-muted"
                    >
                      {t('retry')}
                    </Button>
                  </div>
                ) : (
                  <>
                    {filteredChoices.map((choice) => {
                      const active = pickedModel === choice.value
                      return (
                        <Button
                          variant="bare"
                          size="auto"
                          key={choice.value}
                          type="button"
                          role="option"
                          aria-selected={active}
                          disabled={blocked}
                          onClick={() => void saveTierModel(choice.value)}
                          className={cn(
                            'flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-body transition-colors disabled:opacity-50',
                            active ? 'bg-muted' : 'hover:bg-muted/60',
                          )}
                        >
                          <BrandIconDeferred
                            vendor={choice.vendor}
                            iconUrl={choice.iconUrl}
                            size={18}
                            className="shrink-0 text-muted-foreground"
                          />
                          <span className="min-w-0 flex-1 truncate" title={choice.label}>
                            {choice.label}
                          </span>
                          {active ? (
                            <Check
                              className="h-3.5 w-3.5 shrink-0 text-primary"
                              aria-hidden="true"
                            />
                          ) : null}
                        </Button>
                      )
                    })}
                    {filteredChoices.length === 0 ? (
                      <p className="px-2 py-2 text-label text-muted-foreground">
                        {t('modelsEmpty')}
                      </p>
                    ) : null}
                  </>
                )}
              </div>
            </>
          )}
        </div>
      ) : null}
    </div>
  )
}
