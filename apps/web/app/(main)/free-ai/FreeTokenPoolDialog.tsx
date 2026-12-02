// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 「存入号池」面板（2026-12-03 立）。
 *
 * 一句话说清为什么要有它：雷达上架的条目只是「哪里能领」，领到手的密钥
 * 才是项目能真正用上的东西。这个面板把密钥写进项目的中转号池，
 * 存完立刻能在这套系统里被调用。
 *
 * 三条纪律：
 * 1. 密钥只走接口，不写进 localStorage、不进 URL、不打日志。
 * 2. 渠道认不出来就明说「需要显式指定」，不猜一个渠道把密钥塞进去。
 * 3. 渠道没注册时如实说「存了但没启用」，不假装成功。
 */

import { useCallback, useState } from 'react'
import { useTranslations } from 'next-intl'
import { AlertTriangle, CheckCircle2, KeyRound, Loader2, X } from 'lucide-react'

import { saveFreeTokenOfferToPool, type FreeTokenOffer } from '@ihui/api-client'
import { cn } from '@/lib/utils'

interface Props {
  offer: FreeTokenOffer
  onClose: () => void
  onSaved?: () => void
}

export function FreeTokenPoolDialog({ offer, onClose, onSaved }: Props) {
  const t = useTranslations('freeAi')
  const [apiKey, setApiKey] = useState('')
  const [providerCode, setProviderCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<{ enabled: boolean; note: string; keyPrefix?: string } | null>(
    null,
  )

  const submit = useCallback(async () => {
    const key = apiKey.trim()
    if (key.length < 8) {
      setError(t('poolKeyTooShort'))
      return
    }
    setBusy(true)
    setError(null)
    const res = await saveFreeTokenOfferToPool(offer.id, {
      apiKey: key,
      providerCode: providerCode.trim() || undefined,
    })
    setBusy(false)
    if (!res.success) {
      setError(res.error ?? t('poolSaveFailed'))
      return
    }
    setSaved(res.data)
    setApiKey('')
    onSaved?.()
  }, [apiKey, offer.id, providerCode, t, onSaved])

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label={t('poolTitle')}
      data-testid="free-token-pool-dialog"
    >
      <div className="w-full max-w-lg rounded-xl border border-border bg-card p-4 shadow-2xl">
        <header className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-size-badge text-muted-foreground">{offer.provider}</div>
            <h3 className="truncate text-body font-semibold" title={offer.title}>
              {t('poolTitle')}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('claimAgentClose')}
            className="rounded p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <p className="mt-2 text-size-badge leading-relaxed text-muted-foreground">
          {t('poolIntro')}
        </p>

        {saved ? (
          <div
            className={cn(
              'mt-3 flex items-start gap-2 rounded-md border px-2.5 py-2 text-size-badge leading-relaxed',
              saved.enabled
                ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-300'
                : 'border-amber-500/40 bg-amber-500/5 text-amber-300/90',
            )}
          >
            {saved.enabled ? (
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            ) : (
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            )}
            <span>
              {saved.note}
              {saved.keyPrefix ? ` · ${saved.keyPrefix}` : ''}
            </span>
          </div>
        ) : (
          <div className="mt-3 space-y-2.5">
            <label className="block">
              <span className="text-size-badge text-muted-foreground">{t('poolApiKey')}</span>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={t('poolApiKeyPlaceholder')}
                autoComplete="off"
                spellCheck={false}
                className="mt-1 h-9 w-full rounded-md border border-stroke-field bg-transparent px-2.5 text-body outline-none focus:border-stroke-focus"
              />
            </label>
            <label className="block">
              <span className="text-size-badge text-muted-foreground">{t('poolChannel')}</span>
              <input
                type="text"
                value={providerCode}
                onChange={(e) => setProviderCode(e.target.value)}
                placeholder={t('poolChannelPlaceholder')}
                autoComplete="off"
                spellCheck={false}
                className="mt-1 h-9 w-full rounded-md border border-stroke-field bg-transparent px-2.5 text-body outline-none focus:border-stroke-focus"
              />
              <span className="mt-1 block text-size-badge text-muted-foreground/80">
                {t('poolChannelHint')}
              </span>
            </label>

            {error && (
              <div className="flex items-start gap-2 rounded-md border border-red-500/40 bg-red-500/5 px-2.5 py-2 text-size-badge text-red-300">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => void submit()}
              disabled={busy}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md bg-cta text-cta-foreground transition-colors hover:bg-cta/90 disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <KeyRound className="h-3.5 w-3.5" />
              )}
              {t('poolSave')}
            </button>
          </div>
        )}

        <footer className="mt-3 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border px-2.5 py-1 text-size-badge text-muted-foreground transition-colors hover:text-foreground"
          >
            {saved ? t('poolDone') : t('claimAgentClose')}
          </button>
        </footer>
      </div>
    </div>
  )
}

export default FreeTokenPoolDialog
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
