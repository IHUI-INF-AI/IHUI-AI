// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * ProviderCardV2 — 展开式 provider + 多个 model(2026-07-22 立)
 *
 * 单 provider 卡片,内部展示其下所有 model(子表),支持:
 *  - Provider 启用/停用
 *  - 连通测试(provider 级 / 单 model 级)
 *  - 拉取上游 model 列表
 *  - 添加/编辑/删除 model
 *  - 健康状态 + 30 天用量展示
 */
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { confirmDialog } from '@/components/feedback'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useTranslations, useLocale } from 'next-intl'
import { toast } from '@/components/common'
import {
  ArrowLeftRight,
  Activity,
  CheckCircle2,
  Copy,
  Edit3,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Star,
  XCircle,
  Zap,
} from 'lucide-react'

import { Loading, Badge, Button, Card, CardContent, Switch } from '@ihui/ui-react'
import { Alert, Tooltip } from '@/components/feedback'
import { TruncatedText } from '@/components/common'
import { formatDate } from '@/lib/date-utils'

import {
  autoConfigureProviderV2,
  deleteModelV2,
  deleteProviderV2,
  fetchModelsV2,
  fetchProviderBalanceV2,
  fetchUpstreamModelsV2,
  formatProviderBalance,
  testModelV2,
  testProviderV2,
  toggleProviderV2,
} from './helpers-v2'
import type { PlatformTemplate, UpstreamModel } from './types'
import {
  toProviderHealthStatus,
  type ProviderHealthStatus,
  type UserLlmModel,
  type UserLlmProvider,
} from './types-v2'

interface Props {
  provider: UserLlmProvider
  template: PlatformTemplate | undefined
  onEditProvider: (p: UserLlmProvider) => void
  onAddModel: (p: UserLlmProvider) => void
  onEditModel: (p: UserLlmProvider, m: UserLlmModel) => void
  /** 深度功能:把 model 加入对比(2026-07-22 立) */
  onCompareModel: (p: UserLlmProvider, m: UserLlmModel) => void
  /** 深度功能:把 model 配置复制到其他 provider(2026-07-22 立) */
  onCopyModelToProvider: (p: UserLlmProvider, m: UserLlmModel) => void
  onDeleted: (id: number) => void
}

/**
 * 健康档位 → 徽章配色(G-716 立,2026-09-29)。
 *
 * 改动前是四段三元 if 猜色:漏一档不会红,只会静默落进最后一档 ——
 * 与"把没判到当可用"是同一型(fail-open 的呈现面版本)。
 * 现在按封闭联合建 `Record`,新增档位忘了配色 tsc 当场红。
 * 配色沿用既有档:healthy 绿 / degraded 琥珀 / down 红 / unknown 中性 muted。
 */
const HEALTH_BADGE_CLASS: Record<ProviderHealthStatus, string> = {
  healthy: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400',
  degraded: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400',
  down: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400',
  unknown: 'bg-muted text-muted-foreground',
}

/**
 * 健康档位 → 词表键(`llmSettings.v2.health.*`,五语言齐)。
 *
 * 写成四个**字面量**而不是用模板串动态拼键名:死 key 扫描与
 * `check-word-table-resolvable` 都按字面量取词,动态拼会让这四档在账面上"无人引用"
 * (同仓先例:守门 74 拦的"端内取词缺键回显 toolReadFile"、守门 105 拦的动态路径 G4)。
 * 值类型是封闭联合 ⇒ 加档位忘了配键,`Record` 与调用点同时红,不会静默回显键名。
 */
const HEALTH_LABEL_KEYS: Record<
  ProviderHealthStatus,
  'health.healthy' | 'health.degraded' | 'health.down' | 'health.unknown'
> = {
  healthy: 'health.healthy',
  degraded: 'health.degraded',
  down: 'health.down',
  unknown: 'health.unknown',
}

export function ProviderCardV2({
  provider,
  template,
  onEditProvider,
  onAddModel,
  onEditModel,
  onCompareModel,
  onCopyModelToProvider,
  onDeleted,
}: Props) {
  const t = useTranslations('llmSettings.v2')
  const locale = useLocale()
  const qc = useQueryClient()
  const [showUpstream, setShowUpstream] = React.useState(false)
  const [upstreamModels, setUpstreamModels] = React.useState<UpstreamModel[]>([])
  const [showAllModels, setShowAllModels] = React.useState(false)

  const invalidate = () => qc.invalidateQueries({ queryKey: ['v2-providers'] })

  // 该 provider 下的 models(子表数据)
  // 登录态门:未就绪/未登录不发注定 401 的挂载请求
  const { allow } = useAuthGate()
  const { data: modelsData, isLoading: modelsLoading } = useQuery({
    queryKey: ['v2-models', provider.id],
    queryFn: () => fetchModelsV2(provider.id),
    enabled: allow && provider.models === undefined,
    initialData: provider.models
      ? { list: provider.models, total: provider.models.length }
      : undefined,
  })
  const models = modelsData?.list ?? provider.models ?? []

  // 上游剩余额度（只读、不计费；仅平台支持且配置了密钥时查询）
  const {
    data: balance,
    isFetching: balanceFetching,
    refetch: refetchBalance,
  } = useQuery({
    queryKey: ['v2-provider-balance', provider.id],
    queryFn: () => fetchProviderBalanceV2(provider.id),
    enabled: allow && Boolean(provider.hasApiKey),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: false,
  })
  const balanceText = balance ? formatProviderBalance(balance) : ''

  // Provider 级测试
  const testProvMut = useMutation({
    mutationFn: () => testProviderV2(provider.id),
    onSuccess: (res) => {
      toast.success(t('testSuccess'), {
        description: res.message ?? t('testTimeOnly', { ms: res.responseMs ?? 0 }),
        icon: <CheckCircle2 className="h-4 w-4 text-emerald-600" />,
      })
      invalidate()
    },
    onError: (e: Error) =>
      toast.error(t('testFailed'), {
        description: toUserFriendlyMessage(e),
        icon: <XCircle className="h-4 w-4 text-red-600" />,
      }),
  })

  // Provider 启用切换
  const toggleMut = useMutation({
    mutationFn: (enabled: boolean) => toggleProviderV2(provider.id, enabled),
    onSuccess: invalidate,
  })

  // 同步上游全部模型、重新测试连通性并更新余额（已有服务商一键补齐）
  const syncMut = useMutation({
    mutationFn: () => autoConfigureProviderV2(provider.id),
    onSuccess: (res) => {
      qc.setQueryData(['v2-models', provider.id], { list: res.models, total: res.models.length })
      qc.setQueryData(['v2-provider-balance', provider.id], res.balance)
      qc.invalidateQueries({ queryKey: ['v2-providers'] })
      const testFailed = res.testOk === false
      const description = testFailed
        ? t('syncTestFailedDesc', { error: res.testError ?? t('testFailed') })
        : undefined
      const options = description ? { description } : undefined
      if (res.modelsAdded > 0) {
        const message = t('syncModelsAdded', { added: res.modelsAdded, total: res.modelsTotal })
        if (testFailed) toast.warning(message, options)
        else toast.success(message, options)
      } else if (res.modelError) {
        toast.warning(t('syncModelsFailed'), { description: res.modelError })
      } else {
        const message = t('syncModelsNone', { total: res.modelsTotal })
        if (testFailed) toast.warning(message, options)
        else toast.success(message, options)
      }
    },
    onError: (e: Error) =>
      toast.error(t('syncModelsFailed'), { description: toUserFriendlyMessage(e) }),
  })

  // 拉取上游 model
  const fetchMut = useMutation({
    mutationFn: () => fetchUpstreamModelsV2(provider.id),
    onSuccess: (res) => {
      setUpstreamModels(res.models)
      toast.success(res.message ?? t('fetchSuccess', { total: res.total }), {
        icon: <Sparkles className="h-4 w-4 text-amber-500" />,
      })
    },
    onError: (e: Error) => toast.error(t('fetchFailed'), { description: toUserFriendlyMessage(e) }),
  })

  // 删除 provider
  const delProvMut = useMutation({
    mutationFn: () => deleteProviderV2(provider.id),
    onSuccess: () => {
      toast.success(t('providerDeleted'))
      invalidate()
      onDeleted(provider.id)
    },
    onError: (e: Error) =>
      toast.error(t('deleteFailed'), { description: toUserFriendlyMessage(e) }),
  })

  // Model 操作
  const delModelMut = useMutation({
    mutationFn: (mid: number) => deleteModelV2(provider.id, mid),
    onSuccess: () => {
      toast.success(t('modelDeleted'))
      invalidate()
    },
    onError: (e: Error) =>
      toast.error(t('deleteFailed'), { description: toUserFriendlyMessage(e) }),
  })

  const testModelMut = useMutation({
    mutationFn: (mid: number) => testModelV2(provider.id, mid),
    onSuccess: (res) => {
      toast.success(t('testSuccess'), {
        description: res.message ?? t('testTimeOnly', { ms: res.responseMs ?? 0 }),
      })
      invalidate()
    },
    onError: (e: Error) => toast.error(t('testFailed'), { description: toUserFriendlyMessage(e) }),
  })

  function handleDeleteProvider() {
    void confirmDialog({ title: t('deleteProviderConfirm', { name: provider.name }) }).then(
      (ok) => {
        if (ok) delProvMut.mutate()
      },
    )
  }

  function handleDeleteModel(m: UserLlmModel) {
    void confirmDialog({ title: t('deleteModelConfirm', { id: m.modelId }) }).then((ok) => {
      if (ok) delModelMut.mutate(m.id)
    })
  }

  const tplName = template?.name ?? provider.providerCode
  const protocolLabel =
    provider.apiFormat === 'anthropic_messages'
      ? t('protocolAnthropic')
      : provider.apiFormat === 'openai_responses'
        ? t('protocolOpenaiResponses')
        : t('protocolOpenaiCompat')
  const testFailed = provider.lastTestStatus === 'failed'
  const testOk = provider.lastTestStatus === 'success'
  // G-716(2026-09-29):先按封闭值域收敛,再取配色与文案。
  // 收敛这一步不能省:`health_status` 在 DB 是 varchar(16) 自由文本,类型上的联合挡不住
  // 接口送来一个值域外的串;把它落进 'unknown'(schema 缺省档 = "本轮无法判定"),
  // 而不是原样渲染出去 —— 改动前正是原样渲染,用户看到的是裸英文枚举。
  const healthStatus = toProviderHealthStatus(provider.healthStatus)
  const healthColor = HEALTH_BADGE_CLASS[healthStatus]
  const healthLabel = t(HEALTH_LABEL_KEYS[healthStatus])

  return (
    <Card className={!provider.enabled ? 'opacity-60' : undefined}>
      <CardContent className="min-[640px]:p-3 space-y-3 p-3">
        {/* Header: name + badges + actions */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 className="truncate section-title-sm">{provider.name}</h3>
              <Badge
                variant={provider.enabled ? 'default' : 'secondary'}
                className="shrink-0 whitespace-nowrap text-label"
              >
                {provider.enabled ? t('enabled') : t('disabled')}
              </Badge>
              {!provider.hasApiKey ? (
                <Badge
                  variant="outline"
                  className="shrink-0 whitespace-nowrap text-label text-amber-600"
                >
                  {t('noKey')}
                </Badge>
              ) : null}
              <Badge
                variant="outline"
                className={`shrink-0 whitespace-nowrap text-label ${healthColor}`}
              >
                <Activity className="mr-1 inline h-3 w-3 shrink-0" />
                {/* G-716:文案经 HEALTH_LABEL_KEYS 取词表(与同组件 noKey 徽章同一口径);
                    改动前这里直出枚举原文,同一组件两种口径 */}
                <span className="whitespace-nowrap">{healthLabel}</span>
              </Badge>
            </div>
            <p className="mt-0.5 truncate text-label text-muted-foreground">
              {tplName} · {protocolLabel}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <Switch
              checked={provider.enabled}
              onCheckedChange={(v) => {
                toggleMut.mutate(v)
                toast.success(v ? t('enabledToast') : t('disabledToast'))
              }}
              disabled={toggleMut.isPending}
            />
          </div>
        </div>

        {/* Info line: baseUrl · test status · usage stats */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-label text-muted-foreground">
          <TruncatedText
            value={provider.baseUrl}
            mono
            className="font-mono text-muted-foreground"
          />
          <span className="shrink-0 text-muted-foreground/40">·</span>
          <span
            className={
              testOk
                ? 'text-emerald-600 dark:text-emerald-400'
                : testFailed
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-muted-foreground'
            }
          >
            {testOk
              ? t('testSuccessWithTime', {
                  ms: provider.lastTestResponseMs ?? 0,
                  date: provider.lastTestedAt ? formatDate(provider.lastTestedAt, locale) : '—',
                })
              : provider.lastTestedAt
                ? t('testFailedWithTime', {
                    date: provider.lastTestedAt ? formatDate(provider.lastTestedAt, locale) : '—',
                  })
                : t('untested')}
          </span>
          {(provider.usage30dTokens > 0 || provider.usage30dCostCents > 0) && (
            <>
              <span className="shrink-0 text-muted-foreground/40">·</span>
              <span className="whitespace-nowrap font-mono tabular-nums text-muted-foreground">
                {(provider.usage30dTokens / 1000).toFixed(1)}K tokens
              </span>
              <span className="whitespace-nowrap font-mono tabular-nums text-muted-foreground">
                ${(provider.usage30dCostCents / 100).toFixed(2)}
              </span>
            </>
          )}
          {balance && balance.supported ? (
            <>
              <span className="shrink-0 text-muted-foreground/40">·</span>
              {balance.ok && balanceText ? (
                <span className="whitespace-nowrap tabular-nums text-foreground">
                  {t('balanceLabel')} <span className="font-mono">{balanceText}</span>
                </span>
              ) : (
                <Tooltip content={balance.error ?? t('balanceUnavailable')}>
                  <span className="cursor-help whitespace-nowrap text-muted-foreground">
                    {t('balanceUnavailable')}
                  </span>
                </Tooltip>
              )}
              <Tooltip content={t('refreshBalance')}>
                <span className="inline-flex">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-4 w-4 p-0 text-muted-foreground"
                    onClick={() => void refetchBalance()}
                    disabled={balanceFetching}
                    aria-label={t('refreshBalance')}
                  >
                    {balanceFetching ? (
                      <Loading iconOnly size="md" className="h-2.5 w-2.5" />
                    ) : (
                      <RefreshCw className="h-2.5 w-2.5" />
                    )}
                  </Button>
                </span>
              </Tooltip>
            </>
          ) : null}
        </div>

        {/* Failed error message */}
        {testFailed && provider.lastTestError ? (
          <Alert variant="warning" description={provider.lastTestError} />
        ) : null}

        {/* Models list (子表) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-3">
            <p className="min-w-0 flex-1 truncate text-label font-medium text-muted-foreground">
              {t('modelsCount', { count: models.length })}
            </p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 shrink-0 whitespace-nowrap px-2 text-label"
              onClick={() => onAddModel(provider)}
            >
              <Plus className="mr-1 h-3 w-3 shrink-0" />
              {t('addModel')}
            </Button>
          </div>

          {modelsLoading ? (
            <div className="flex items-center justify-center gap-1.5 py-2 text-label text-muted-foreground">
              <Loading iconOnly size="md" className="h-3 w-3" />
              {t('loading')}
            </div>
          ) : models.length === 0 ? (
            <div className="rounded-md border border-dashed py-3 text-center text-label text-muted-foreground">
              {t('noModels')}
              <Button
                type="button"
                variant="link"
                size="sm"
                className="ml-1 h-auto p-0 text-label"
                onClick={() => onAddModel(provider)}
              >
                {t('addFirstModel')}
              </Button>
            </div>
          ) : (
            <ul className="space-y-1">
              {(showAllModels ? models : models.slice(0, 3)).map((m) => (
                <li
                  key={m.id}
                  className={`flex items-center justify-between gap-2 rounded-md border bg-muted/20 px-2 py-1.5 text-label ${
                    !m.enabled ? 'opacity-50' : ''
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-1.5">
                    {m.isDefault ? (
                      <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                    ) : (
                      <span className="w-3" />
                    )}
                    <code className="truncate font-mono">{m.displayName || m.modelId}</code>
                    <span className="shrink-0 whitespace-nowrap tabular-nums text-label text-muted-foreground">
                      {(m.contextLength / 1000).toFixed(0)}K
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <Tooltip content={t('test')}>
                      <span className="inline-flex">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-6 w-6 p-0"
                          onClick={() => testModelMut.mutate(m.id)}
                          disabled={testModelMut.isPending || !provider.hasApiKey}
                        >
                          {testModelMut.isPending ? (
                            <Loading iconOnly size="md" className="h-3 w-3" />
                          ) : (
                            <Zap className="h-3 w-3" />
                          )}
                        </Button>
                      </span>
                    </Tooltip>
                    <Tooltip content={t('compare')}>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0"
                        onClick={() => onCompareModel(provider, m)}
                      >
                        <ArrowLeftRight className="h-3 w-3" />
                      </Button>
                    </Tooltip>
                    <Tooltip content={t('copyToProvider')}>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0"
                        onClick={() => onCopyModelToProvider(provider, m)}
                      >
                        <Copy className="h-3 w-3" />
                      </Button>
                    </Tooltip>
                    <Tooltip content={t('edit')}>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0"
                        onClick={() => onEditModel(provider, m)}
                      >
                        <Edit3 className="h-3 w-3" />
                      </Button>
                    </Tooltip>
                    <Tooltip content={t('delete')}>
                      <span className="inline-flex">
                        <RowDeleteButton
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-6 w-6 p-0 text-muted-foreground hover:text-destructive"
                          onClick={() => handleDeleteModel(m)}
                          disabled={delModelMut.isPending}
                          tone="default"
                          iconClassName="h-3 w-3"
                        />
                      </span>
                    </Tooltip>
                  </div>
                </li>
              ))}
              {models.length > 3 ? (
                <li className="flex justify-center pt-0.5">
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="h-auto p-0 text-label"
                    onClick={() => setShowAllModels((v) => !v)}
                  >
                    {showAllModels
                      ? t('collapseModels')
                      : t('showAllModels', { count: models.length })}
                  </Button>
                </li>
              ) : null}
            </ul>
          )}
        </div>

        {/* Upstream models (折叠) */}
        {showUpstream ? (
          <div className="rounded-md border bg-muted/30 p-2">
            {fetchMut.isPending ? (
              <div className="flex items-center justify-center gap-1.5 py-3 text-label text-muted-foreground">
                <Loading iconOnly size="md" className="h-3 w-3" />
                {t('fetching')}
              </div>
            ) : upstreamModels.length === 0 ? (
              <div className="py-2 text-center text-label text-muted-foreground">
                {t('noModelsReturned')}
              </div>
            ) : (
              <ul className="max-h-32 space-y-0.5 overflow-y-auto text-label">
                {upstreamModels.slice(0, 30).map((m) => (
                  <li key={m.id} className="flex items-center justify-between gap-2">
                    <code className="truncate font-mono">{m.id}</code>
                    {m.context_length ? (
                      <span className="shrink-0 whitespace-nowrap tabular-nums text-label text-muted-foreground">
                        {(m.context_length / 1000).toFixed(0)}K
                      </span>
                    ) : null}
                  </li>
                ))}
                {upstreamModels.length > 30 ? (
                  <li className="pt-1 text-center text-label text-muted-foreground">
                    {t('more', { total: upstreamModels.length })}
                  </li>
                ) : null}
              </ul>
            )}
          </div>
        ) : null}

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 mt-2 pt-2">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
            <Tooltip content={!provider.hasApiKey ? t('needKeyFirst') : t('test')}>
              <span className="inline-flex">
                <Button
                  variant="outline"
                  size="xs"
                  className="shrink-0 whitespace-nowrap px-2 text-label"
                  onClick={() => testProvMut.mutate()}
                  disabled={testProvMut.isPending || !provider.hasApiKey}
                >
                  {testProvMut.isPending ? (
                    <Loading iconOnly size="md" className="mr-1 h-3 w-3 shrink-0" />
                  ) : (
                    <ShieldCheck className="mr-1 h-3 w-3 shrink-0" />
                  )}
                  {t('test')}
                </Button>
              </span>
            </Tooltip>
            <Tooltip content={!provider.hasApiKey ? t('needKeyFirst') : t('syncModelsTooltip')}>
              <span className="inline-flex">
                <Button
                  variant="outline"
                  size="xs"
                  className="shrink-0 whitespace-nowrap px-2 text-label"
                  onClick={() => syncMut.mutate()}
                  disabled={syncMut.isPending || !provider.hasApiKey}
                >
                  {syncMut.isPending ? (
                    <Loading iconOnly size="md" className="mr-1 h-3 w-3 shrink-0" />
                  ) : (
                    <RefreshCw className="mr-1 h-3 w-3 shrink-0" />
                  )}
                  {t('syncModels')}
                </Button>
              </span>
            </Tooltip>
            <Tooltip content={t('fetchModels')}>
              <Button
                variant="outline"
                size="xs"
                className="shrink-0 whitespace-nowrap px-2 text-label"
                onClick={() => {
                  setShowUpstream((s) => !s)
                  if (!showUpstream && upstreamModels.length === 0) fetchMut.mutate()
                }}
              >
                <Sparkles className="mr-1 h-3 w-3 shrink-0" />
                {showUpstream ? t('hideModels') : t('fetchModels')}
              </Button>
            </Tooltip>
            <Button
              variant="outline"
              size="xs"
              className="shrink-0 whitespace-nowrap px-2 text-label"
              onClick={() => onEditProvider(provider)}
            >
              <Edit3 className="mr-1 h-3 w-3 shrink-0" />
              {t('edit')}
            </Button>
          </div>
          <Tooltip content={t('delete')}>
            <span className="inline-flex">
              <RowDeleteButton
                variant="ghost"
                size="icon-xs"
                tone="default"
                className="text-muted-foreground hover:text-destructive"
                onClick={handleDeleteProvider}
                disabled={delProvMut.isPending}
                loading={delProvMut.isPending}
                iconClassName="h-3 w-3"
              />
            </span>
          </Tooltip>
        </div>
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
