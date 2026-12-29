// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { toFriendlyOr } from '@ihui/shared/utils'
import * as React from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { ShieldAlert } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Button,
} from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { apiOrThrow } from '@/lib/api'
import {
  PAID_CONSENT_MAX_MODELS,
  storePaidConsentToken,
  useAiPaidConsentDialogStore,
  type AiPaidConsentRequest,
} from '@/stores/ai-paid-consent-dialog'

interface AllowEntry {
  providerCode: string
  modelId: string
}

interface PolicyChannel {
  id: number
  name: string
  providerCode: string
  models: Array<{ modelId: string; displayName: string | null }>
}

interface CatalogData {
  channels: PolicyChannel[]
}

const KEY_SEP = '\u0000'
// 后端错误文案里出现该关键词时提示去开启两步验证(兼容服务端中文原文与当前界面语言)
const TOTP_HINT = '\u4e24\u6b65\u9a8c\u8bc1'
const entryKey = (providerCode: string, modelId: string) =>
  `${providerCode.toLowerCase()}${KEY_SEP}${modelId.toLowerCase()}`

const normalizeModel = (model: string) => model.trim().toLowerCase()

function modelMatches(requested: string, candidate: string): boolean {
  const req = normalizeModel(requested)
  const cand = normalizeModel(candidate)
  if (!req || !cand) return false
  if (req === cand) return true
  // 网关点名的模型可能带厂商前缀（如 swiftapi/glm-5.4），渠道清单里存裸模型名。
  const tail = req.includes('/') ? req.slice(req.lastIndexOf('/') + 1) : req
  return tail === cand || req === cand.slice(cand.lastIndexOf('/') + 1)
}

function findRequestedEntry(
  data: CatalogData | undefined,
  request: AiPaidConsentRequest | null,
): { key: string; channel: PolicyChannel; modelId: string } | null {
  if (!data || !request?.modelId) return null
  const wantedProvider = (request.providerCode ?? '').trim().toLowerCase()
  const ordered = wantedProvider
    ? [
        ...data.channels.filter((ch) => ch.providerCode.toLowerCase() === wantedProvider),
        ...data.channels.filter((ch) => ch.providerCode.toLowerCase() !== wantedProvider),
      ]
    : data.channels
  for (const channel of ordered) {
    for (const model of channel.models) {
      if (modelMatches(request.modelId, model.modelId)) {
        return {
          key: entryKey(channel.providerCode, model.modelId),
          channel,
          modelId: model.modelId,
        }
      }
    }
  }
  return null
}

/**
 * 运行时付费模型授权确认弹窗（2026-12-22 立）。
 *
 * AI 请求命中平台付费通道、被授权门拦截时自动弹出：默认展示本次请求的模型，
 * 由管理员勾选允许用于本次的模型；确认后后端签发 2 分钟单次同意短票，
 * 只对当前用户 + 所选模型生效，不改长期白名单，随后自动重试被拦截的这一轮。
 */
export function PaidConsentDialog() {
  const t = useTranslations('ai.paidConsent')
  const request = useAiPaidConsentDialogStore((s) => s.request)
  const close = useAiPaidConsentDialogStore((s) => s.close)
  const open = Boolean(request)

  const [selected, setSelected] = React.useState<Set<string>>(new Set())
  const [search, setSearch] = React.useState('')
  const [showAllChannels, setShowAllChannels] = React.useState(false)
  const [saveError, setSaveError] = React.useState<string | null>(null)
  const initializedSig = React.useRef('')

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['ai', 'paid-channel-catalog'],
    queryFn: () => apiOrThrow<CatalogData>('/api/ai/paid-channel-catalog'),
    enabled: open,
    staleTime: 30_000,
    retry: false,
  })

  React.useEffect(() => {
    setSearch('')
    setShowAllChannels(false)
    setSaveError(null)
    if (!request) initializedSig.current = ''
  }, [request])

  const providerLabelFor = React.useCallback(
    (providerCode: string): string | null => {
      switch (providerCode) {
        case 'tencent':
          return t('providerTencent')
        case 'dashscope':
          return t('providerDashscope')
        case 'doubao':
          return t('providerDoubao')
        case 'gemini':
          return t('providerGemini')
        case 'kling':
          return t('providerKling')
        case 'suno':
          return t('providerSuno')
        case 'sora2':
          return t('providerSora')
        case 'jimeng4':
          return t('providerJimeng')
        case 'volcengine':
          return t('providerVolcengine')
        case 'swiftapi_image':
          return t('providerSwiftapiImage')
        default:
          return null
      }
    },
    [t],
  )

  const matchedEntry = React.useMemo(() => findRequestedEntry(data, request), [data, request])

  const requestedEntry = React.useMemo(() => {
    if (matchedEntry) return matchedEntry
    if (!data || !request?.modelId) return null
    const providerCode = (request.providerCode ?? '').trim().toLowerCase() || 'platform-paid'
    const channelName =
      providerLabelFor(providerCode) ??
      (request.providerCode
        ? t('providerFallbackWithCode', { code: request.providerCode })
        : t('providerFallback'))
    return {
      key: entryKey(providerCode, request.modelId),
      channel: {
        id: -1,
        name: channelName,
        providerCode,
        models: [{ modelId: request.modelId, displayName: null }],
      },
      modelId: request.modelId,
    }
  }, [data, matchedEntry, request, providerLabelFor, t])

  /** 本次请求必须一并授权的模型（主请求模型 + 多步骤编排额外依赖的模型）。 */
  const requiredEntries = React.useMemo(() => {
    const list: Array<{ key: string; channel: PolicyChannel; modelId: string }> = []
    const seen = new Set<string>()
    const add = (entry: { key: string; channel: PolicyChannel; modelId: string }) => {
      if (seen.has(entry.key)) return
      seen.add(entry.key)
      list.push(entry)
    }
    if (requestedEntry) add(requestedEntry)
    const syntheticByProvider = new Map<string, PolicyChannel>()
    let syntheticIndex = 0
    for (const required of request?.requiredModels ?? []) {
      if (!required?.modelId) continue
      const providerCode = (required.providerCode || 'platform-paid').trim().toLowerCase()
      if (
        requestedEntry &&
        modelMatches(required.modelId, requestedEntry.modelId) &&
        requestedEntry.channel.providerCode.toLowerCase() === providerCode
      ) {
        continue
      }
      const hit = findRequestedEntry(data, {
        providerCode: required.providerCode,
        modelId: required.modelId,
      })
      if (hit) {
        add(hit)
        continue
      }
      let channel = syntheticByProvider.get(providerCode)
      if (!channel) {
        channel = {
          id: -1000 - syntheticIndex++,
          name:
            providerLabelFor(providerCode) ??
            (required.providerCode
              ? t('providerFallbackWithCode', { code: required.providerCode })
              : t('providerFallback')),
          providerCode,
          models: [],
        }
        syntheticByProvider.set(providerCode, channel)
      }
      if (!channel.models.some((m) => m.modelId === required.modelId)) {
        channel.models.push({ modelId: required.modelId, displayName: null })
      }
      add({
        key: entryKey(providerCode, required.modelId),
        channel,
        modelId: required.modelId,
      })
    }
    return list
  }, [request, data, requestedEntry, providerLabelFor, t])

  const extraChannels = React.useMemo(() => {
    const seen = new Set<number>()
    const out: PolicyChannel[] = []
    for (const entry of requiredEntries) {
      if (entry.channel.id >= 0 || seen.has(entry.channel.id)) continue
      seen.add(entry.channel.id)
      out.push(entry.channel)
    }
    return out
  }, [requiredEntries])

  const allChannels = React.useMemo(() => {
    const fromCatalog = data?.channels ?? []
    const missingExtra = extraChannels.filter(
      (channel) => !fromCatalog.some((item) => item.id === channel.id),
    )
    return [...fromCatalog, ...missingExtra]
  }, [data, extraChannels])

  React.useEffect(() => {
    if (!request || !data) return
    const sig = `${request.providerCode ?? ''}|${request.modelId ?? ''}|${(
      request.requiredModels ?? []
    )
      .map((m) => `${m.providerCode}:${m.modelId}`)
      .join(',')}`
    if (initializedSig.current === sig) return
    initializedSig.current = sig
    const next = new Set<string>()
    for (const entry of requiredEntries) next.add(entry.key)
    setSelected(next)
  }, [request, data, requiredEntries])

  const toggleModel = React.useCallback((providerCode: string, modelId: string) => {
    const key = entryKey(providerCode, modelId)
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }, [])

  const saveMut = useMutation({
    mutationFn: async () => {
      const allowedModels: AllowEntry[] = []
      for (const channel of allChannels) {
        for (const model of channel.models) {
          if (selected.has(entryKey(channel.providerCode, model.modelId))) {
            allowedModels.push({ providerCode: channel.providerCode, modelId: model.modelId })
          }
        }
      }
      const result = await apiOrThrow<{ token: string; expiresIn: number }>(
        '/api/ai/paid-channel-consent',
        {
          method: 'POST',
          body: JSON.stringify({ allowedModels }),
        },
      )
      return { ...result, allowedModels }
    },
    onSuccess: (result) => {
      const req = request
      const allRequiredCovered =
        requiredEntries.length > 0 &&
        requiredEntries.every((entry) => allowedModelsCover(result.allowedModels, entry.modelId))
      const willRetry = Boolean(allRequiredCovered && (req?.messageId || req?.onRetry))
      if (allRequiredCovered) {
        storePaidConsentToken(result.token, result.expiresIn, result.allowedModels)
      }
      close()
      if (willRetry && req) {
        toast.success(t('consentSuccessRetry'))
        window.setTimeout(() => {
          if (req.onRetry) {
            void Promise.resolve(req.onRetry()).catch(() => undefined)
            return
          }
          if (req.messageId) {
            window.dispatchEvent(
              new CustomEvent('ihui:retry-message', {
                detail: { messageId: req.messageId, paneId: req.paneId },
              }),
            )
          }
        }, 80)
      } else {
        toast.success(t('consentSuccessRecorded'))
      }
    },
    onError: (e: Error) => setSaveError(toFriendlyOr(e, t('saveFailed'))),
  })

  if (!request) return null

  const keyword = search.trim().toLowerCase()
  const scopedChannels = requiredEntries
    .map((entry) => entry.channel)
    .filter((channel, index, list) => list.findIndex((item) => item.id === channel.id) === index)
  const scopeToRequested = Boolean(requiredEntries.length > 0 && !showAllChannels && !keyword)
  const requiredKeySet = new Set(requiredEntries.map((entry) => entry.key))
  const sourceChannels = scopeToRequested ? scopedChannels : allChannels
  const channels = sourceChannels
    .map((channel) => {
      const models = keyword
        ? channel.models.filter(
            (model) =>
              model.modelId.toLowerCase().includes(keyword) ||
              (model.displayName ?? '').toLowerCase().includes(keyword) ||
              channel.name.toLowerCase().includes(keyword),
          )
        : scopeToRequested
          ? channel.models.filter((model) =>
              requiredKeySet.has(entryKey(channel.providerCode, model.modelId)),
            )
          : channel.models
      return { ...channel, models }
    })
    .filter((channel) => channel.models.length > 0)

  const requestedMissing = Boolean(data && request?.modelId && !matchedEntry)
  const missingRequired = requiredEntries.filter((entry) => !selected.has(entry.key))
  const willRetry =
    requiredEntries.length > 0 &&
    missingRequired.length === 0 &&
    Boolean(request.messageId || request.onRetry)
  const loadErrorText = isError ? toFriendlyOr(error, t('loadFailed')) : ''
  const needsTotp = loadErrorText.includes(TOTP_HINT) || loadErrorText.includes(t('twoFactorHint'))
  const selectedCount = selected.size
  const mustKeepRequested = missingRequired.length > 0

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !saveMut.isPending) close()
      }}
    >
      {/* 授权弹窗必须始终可见：禁用入场动画，避免动画被挂起时停在 opacity:0。 */}
      <DialogContent
        portalContainer={request?.container ?? undefined}
        className="max-h-[88vh] max-w-lg overflow-y-auto"
        style={{ animation: 'none' }}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-amber-600" />
            {t('title')}
          </DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="rounded-lg border border-line-container bg-muted/40 p-3">
            <div className="text-size-caption text-muted-foreground">{t('requestModelLabel')}</div>
            <div className="mt-1 break-all text-label font-medium text-foreground">
              {request.modelId || t('unknownModel')}
            </div>
            <div className="mt-0.5 text-size-caption text-muted-foreground">
              {t('channelLabel', {
                channel: requestedEntry?.channel.name ?? t('platformPaidChannel'),
              })}
            </div>
            {requiredEntries.length > 1 && (
              <div className="mt-0.5 break-all text-size-caption text-muted-foreground">
                {t('alsoRequired', {
                  models: requiredEntries.map((entry) => entry.modelId).join(t('listSeparator')),
                })}
              </div>
            )}
          </div>

          {isLoading ? (
            <div className="rounded-md bg-muted/40 p-4 text-label text-muted-foreground">
              {t('loadingCatalog')}
            </div>
          ) : isError ? (
            <div className="space-y-2 rounded-md bg-destructive/5 p-3 text-label text-destructive">
              <div>{loadErrorText || t('loadFailed')}</div>
              <div className="flex flex-wrap items-center gap-3">
                {needsTotp && (
                  <Link
                    href="/settings/login-security"
                    className="text-foreground underline underline-offset-2"
                  >
                    {t('enableTwoFactor')}
                  </Link>
                )}
                <Button
                  variant="bare"
                  type="button"
                  onClick={() => void refetch()}
                  className="rounded-md border border-line-container px-2.5 py-1 text-foreground hover:bg-muted"
                >
                  {t('reload')}
                </Button>
              </div>
            </div>
          ) : (
            <>
              {requestedMissing && (
                <div className="rounded-md bg-amber-500/10 p-2.5 text-label text-amber-800 dark:text-amber-300">
                  {t('requestedMissing')}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <SearchInput
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t('searchPlaceholder')}
                  aria-label={t('searchPlaceholder')}
                  wrapperClassName="min-w-[180px] flex-1"
                />
                <span className="text-size-caption text-muted-foreground">
                  {t('selectedCount', { count: selectedCount })}
                </span>
              </div>

              {data && requestedEntry && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/40 px-2.5 py-1.5 text-size-caption text-muted-foreground">
                  <span>
                    {keyword
                      ? t('searchingAll')
                      : showAllChannels
                        ? t('showAllChannels', { count: data.channels.length })
                        : t('onlyRequested', { count: requiredEntries.length })}
                  </span>
                  <Button
                    variant="bare"
                    size="auto"
                    type="button"
                    onClick={() => {
                      if (keyword || showAllChannels) {
                        setSearch('')
                        setShowAllChannels(false)
                      } else {
                        setShowAllChannels(true)
                      }
                    }}
                    className="text-foreground underline underline-offset-2 hover:no-underline"
                  >
                    {keyword || showAllChannels ? t('onlyRequestedAction') : t('viewAllChannels')}
                  </Button>
                </div>
              )}

              {selectedCount >= PAID_CONSENT_MAX_MODELS && (
                <div className="text-size-caption text-muted-foreground">
                  {t('maxReached', { max: PAID_CONSENT_MAX_MODELS })}
                </div>
              )}

              <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                {channels.length === 0 ? (
                  <div className="rounded-md bg-muted/40 p-3 text-label text-muted-foreground">
                    {t('noMatch')}
                  </div>
                ) : (
                  channels.map((channel) => (
                    <div key={channel.id} className="rounded-md border border-line-container p-2.5">
                      <div className="mb-1.5 text-label font-medium text-foreground">
                        {channel.name}
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                        {channel.models.map((model) => {
                          const key = entryKey(channel.providerCode, model.modelId)
                          const checked = selected.has(key)
                          const reachedLimit = selectedCount >= PAID_CONSENT_MAX_MODELS && !checked
                          return (
                            <label
                              key={`${channel.id}-${model.modelId}`}
                              className={`flex items-center gap-1.5 text-label text-foreground ${reachedLimit ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
                            >
                              <input
                                type="checkbox"
                                className="h-3.5 w-3.5"
                                checked={checked}
                                disabled={reachedLimit}
                                onChange={() => toggleModel(channel.providerCode, model.modelId)}
                              />
                              <span>{model.displayName || model.modelId}</span>
                              {model.displayName && model.displayName !== model.modelId && (
                                <span className="text-size-caption text-muted-foreground">
                                  ({model.modelId})
                                </span>
                              )}
                            </label>
                          )
                        })}
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="text-size-caption text-muted-foreground">{t('consentValidity')}</div>
              {mustKeepRequested && (
                <div className="text-size-caption text-amber-700 dark:text-amber-400">
                  {t('mustKeep', {
                    models: missingRequired.map((entry) => entry.modelId).join(t('listSeparator')),
                  })}
                </div>
              )}
              {saveError && <div className="text-label text-destructive">{saveError}</div>}
            </>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button
            variant="bare"
            type="button"
            disabled={saveMut.isPending}
            onClick={close}
            className="rounded-md border border-line-container px-3 py-1.5 text-label text-foreground hover:bg-muted disabled:opacity-50"
          >
            {t('notNow')}
          </Button>
          <Button
            variant="bare"
            type="button"
            disabled={
              isLoading ||
              isError ||
              saveMut.isPending ||
              selectedCount === 0 ||
              mustKeepRequested ||
              !data
            }
            onClick={() => {
              setSaveError(null)
              saveMut.mutate()
            }}
            className="rounded-md bg-cta px-3 py-1.5 text-label text-cta-foreground disabled:opacity-50"
          >
            {saveMut.isPending
              ? t('saving')
              : willRetry
                ? t('consentAndContinue')
                : t('consentSelected')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function allowedModelsCover(allowed: AllowEntry[], modelId: string | undefined): boolean {
  if (!modelId) return false
  return allowed.some((entry) => modelMatches(modelId, entry.modelId))
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
