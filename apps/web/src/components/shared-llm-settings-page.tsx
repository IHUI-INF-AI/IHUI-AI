// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * Web 承载器 —— `/settings/llm` 的唯一入口,把共享屏 `LlmSettingsScreen` 接上本端能力。
 *
 * 分工(与团队屏 / AI 世界同一套做法):
 *  - 共享屏画界面、发事件:供应商卡片、分组筛选、模型行、健康/用量、BYOK 四步向导。
 *  - 本文件管平台侧:取数(React Query)、鉴权门、弹窗表单、批量导入导出、模型对比、
 *    一键复制、模板快捷开始、`?prefill=` 外部预填、首次访问引导。
 *
 * 共享屏是"能力探测式"的:传了哪个回调就显示哪个操作。这里传全量能力,
 * 于是 Web 得到的界面与原 `PageClient` 一致;RN 只传简版也照常跑。
 */
import * as React from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useTheme } from 'next-themes'
import { toast } from 'sonner'
import { PackagePlus, Sparkles, Upload } from 'lucide-react'

import {
  Button,
  Card,
  CardContent,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@ihui/ui-react'
import {
  LlmSettingsScreen,
  type LlmGroupView,
  type LlmProviderRowView,
  type LlmUpstreamModelView,
} from '@ihui/rn-app/features/llm-settings/LlmSettingsScreen'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { confirmDialog } from '@/components/feedback'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { safeDecodeURIComponent } from '@ihui/shared/utils/safe-decode-uri'

import { ProviderFormDialog } from '../../app/(main)/settings/llm/ProviderFormDialog'
import { ModelFormDialog } from '../../app/(main)/settings/llm/ModelFormDialog'
import { BulkImportExportDialog } from '../../app/(main)/settings/llm/BulkImportExportDialog'
import { CompareModelsDialog } from '../../app/(main)/settings/llm/CompareModelsDialog'
import {
  LlmCopyModelDialog,
  type LlmCopyFields,
} from '@ihui/rn-app/features/llm-settings/copy-model-dialog'
import {
  deleteModelV2,
  deleteProviderV2,
  fetchGroupsV2,
  fetchModelsV2,
  fetchProvidersV2,
  fetchTemplatesV2,
  fetchUpstreamModelsV2,
  testModelV2,
  testProviderV2,
  toggleProviderV2,
} from '../../app/(main)/settings/llm/helpers-v2'
import type { PlatformTemplate } from '../../app/(main)/settings/llm/types'
import type {
  ProviderFormState,
  UserLlmModel,
  UserLlmProvider,
} from '../../app/(main)/settings/llm/types-v2'

type TFunc = (key: string, params?: Record<string, string | number>) => string

const BYOK_ONBOARDING_KEY = 'ihui-byok-onboarding-dismissed'

export function SharedLlmSettingsPage() {
  const t = useTranslations() as unknown as TFunc
  const qc = useQueryClient()
  const router = useRouter()
  const searchParams = useSearchParams()
  const { resolvedTheme } = useTheme()
  const { allow } = useAuthGate()

  /** 条目级进行中标记,键形如 `test:3`、`del-model:3:7` */
  const [pending, setPending] = React.useState<Record<string, boolean>>({})
  const mark = React.useCallback((key: string) => {
    setPending((p) => ({ ...p, [key]: true }))
  }, [])
  const unmark = React.useCallback((key: string) => {
    setPending((p) => {
      const next = { ...p }
      delete next[key]
      return next
    })
  }, [])

  const [activeGroup, setActiveGroup] = React.useState('__all__')
  const [upstreamByProvider, setUpstreamByProvider] = React.useState<
    Record<string, LlmUpstreamModelView[]>
  >({})

  const [provDialogOpen, setProvDialogOpen] = React.useState(false)
  const [editingProvider, setEditingProvider] = React.useState<UserLlmProvider | null>(null)
  const [prefill, setPrefill] = React.useState<Partial<ProviderFormState> | null>(null)

  const [modelDialogOpen, setModelDialogOpen] = React.useState(false)
  const [modelDialogProvider, setModelDialogProvider] = React.useState<UserLlmProvider | null>(null)
  const [editingModel, setEditingModel] = React.useState<UserLlmModel | null>(null)

  const [bulkOpen, setBulkOpen] = React.useState(false)
  const [compareOpen, setCompareOpen] = React.useState(false)
  const [compareSelectedIds, setCompareSelectedIds] = React.useState<number[]>([])
  const [copySource, setCopySource] = React.useState<{
    prov: UserLlmProvider
    m: UserLlmModel
  } | null>(null)

  // 首次访问引导:hydration 安全(mounted 后才读 localStorage)
  const [mounted, setMounted] = React.useState(false)
  const [showOnboarding, setShowOnboarding] = React.useState(false)
  React.useEffect(() => {
    setMounted(true)
    if (typeof window !== 'undefined' && !localStorage.getItem(BYOK_ONBOARDING_KEY)) {
      setShowOnboarding(true)
    }
  }, [])
  const dismissOnboarding = React.useCallback(() => {
    if (typeof window !== 'undefined') localStorage.setItem(BYOK_ONBOARDING_KEY, '1')
    setShowOnboarding(false)
  }, [])

  // —— 取数 ——
  const { data: tplData } = useQuery({
    queryKey: ['v2-templates'],
    queryFn: () => fetchTemplatesV2(),
    staleTime: 5 * 60_000,
    enabled: allow,
  })
  const templates: PlatformTemplate[] = React.useMemo(() => tplData?.templates ?? [], [tplData])

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['v2-providers'],
    queryFn: () => fetchProvidersV2(),
    enabled: allow,
  })
  const { data: groupsData } = useQuery({
    queryKey: ['v2-groups'],
    queryFn: () => fetchGroupsV2(),
    staleTime: 60_000,
    enabled: allow,
  })

  const rawGroups = React.useMemo(
    () =>
      (data?.groups ?? []).map((g) => ({
        group: g.group,
        groupLabel: g.groupLabel,
        providers: g.providers,
      })),
    [data],
  )
  const flatProviders: UserLlmProvider[] = React.useMemo(
    () => rawGroups.flatMap((g) => g.providers),
    [rawGroups],
  )

  /**
   * 聚合接口通常带 models;个别 provider 缺 models 时按需补取。
   * 用 ref 记在飞集合,避免 effect 因自身写入 state 而反复触发。
   */
  const [modelsFallback, setModelsFallback] = React.useState<Record<number, UserLlmModel[]>>({})
  const fetchedModelsRef = React.useRef<Set<number>>(new Set())
  React.useEffect(() => {
    if (!allow || flatProviders.length === 0) return
    const missing = flatProviders.filter(
      (p) => p.models === undefined && !fetchedModelsRef.current.has(p.id),
    )
    if (missing.length === 0) return
    for (const p of missing) fetchedModelsRef.current.add(p.id)
    let cancelled = false
    void Promise.all(
      missing.map(async (p) => {
        try {
          const r = await fetchModelsV2(p.id)
          return [p.id, r.list] as const
        } catch {
          return [p.id, [] as UserLlmModel[]] as const
        }
      }),
    ).then((list) => {
      if (cancelled) return
      setModelsFallback((prev) => {
        const next = { ...prev }
        for (const [id, l] of list) next[id] = l
        return next
      })
    })
    return () => {
      cancelled = true
    }
  }, [allow, flatProviders])

  /** 带完整模型树的 provider(弹窗与对比都用这一份) */
  const providersWithModels: UserLlmProvider[] = React.useMemo(
    () =>
      flatProviders.map((p) =>
        p.models !== undefined ? p : { ...p, models: modelsFallback[p.id] },
      ),
    [flatProviders, modelsFallback],
  )

  const groups: LlmGroupView[] = React.useMemo(
    () =>
      rawGroups
        .filter((g) => g.group !== 'default' && g.group !== '__ungrouped__')
        .map((g) => ({ group: g.group, groupLabel: g.groupLabel, count: g.providers.length })),
    [rawGroups],
  )

  const existingGroups = React.useMemo(
    () =>
      (groupsData?.list ?? []).map((g) => ({
        group: g.id.toString(),
        groupLabel: g.label,
      })),
    [groupsData],
  )

  const visibleProviders: UserLlmProvider[] = React.useMemo(() => {
    if (activeGroup === '__all__') return providersWithModels
    if (activeGroup === '__ungrouped__') {
      return providersWithModels.filter(
        (p) =>
          !p.providerGroup || p.providerGroup === 'default' || p.providerGroup === '',
      )
    }
    return providersWithModels.filter((p) => p.providerGroup === activeGroup)
  }, [providersWithModels, activeGroup])

  /** 传给屏的行视图 */
  const rows: LlmProviderRowView[] = React.useMemo(
    () =>
      visibleProviders.map((p) => ({
        id: p.id,
        name: p.name,
        baseUrl: p.baseUrl,
        enabled: p.enabled,
        providerCode: p.providerCode,
        apiFormat: p.apiFormat,
        hasApiKey: p.hasApiKey,
        healthStatus: p.healthStatus,
        lastTestStatus: p.lastTestStatus,
        lastTestResponseMs: p.lastTestResponseMs ?? null,
        lastTestError: p.lastTestError ?? null,
        usage30dTokens: p.usage30dTokens,
        usage30dCostCents: p.usage30dCostCents,
        // undefined 时屏内不渲染模型区(比谎报"0 个模型"诚实)
        models: p.models,
      })),
    [visibleProviders],
  )

  /** 外部预填:?prefill=base64(ref 标记只消费一次,useSearchParams 引用不稳定) */
  const prefilledRef = React.useRef(false)
  React.useEffect(() => {
    const encoded = searchParams.get('prefill')
    if (!encoded || prefilledRef.current) return
    prefilledRef.current = true
    try {
      const json = safeDecodeURIComponent(atob(encoded))
      const payload = JSON.parse(json) as Partial<ProviderFormState>
      setPrefill(payload)
      setEditingProvider(null)
      setProvDialogOpen(true)
    } catch {
      /* 解码失败,忽略 */
    }
  }, [searchParams])

  const refreshAll = React.useCallback(() => {
    void qc.invalidateQueries({ queryKey: ['v2-providers'] })
  }, [qc])

  // —— 操作(全部由屏发事件驱动) ——
  const onToggleProvider = React.useCallback(
    async (p: LlmProviderRowView, enabled: boolean) => {
      const key = `toggle:${p.id}`
      mark(key)
      try {
        await toggleProviderV2(p.id as number, enabled)
        toast.success(
          enabled ? t('llmSettings.v2.enabledToast') : t('llmSettings.v2.disabledToast'),
        )
        refreshAll()
      } catch (e) {
        toast.error(t('common.error'), { description: (e as Error).message })
      } finally {
        unmark(key)
      }
    },
    [mark, refreshAll, t, unmark],
  )

  const onTestProvider = React.useCallback(
    async (p: LlmProviderRowView) => {
      const key = `test:${p.id}`
      mark(key)
      try {
        const res = await testProviderV2(p.id as number)
        toast.success(t('llmSettings.v2.testSuccess'), {
          description: res.message ?? t('llmSettings.v2.testTimeOnly', { ms: res.responseMs ?? 0 }),
        })
        refreshAll()
      } catch (e) {
        toast.error(t('llmSettings.v2.testFailed'), { description: (e as Error).message })
      } finally {
        unmark(key)
      }
    },
    [mark, refreshAll, t, unmark],
  )

  const onFetchUpstream = React.useCallback(
    async (p: LlmProviderRowView) => {
      const key = `fetch:${p.id}`
      mark(key)
      try {
        const res = await fetchUpstreamModelsV2(p.id as number)
        setUpstreamByProvider((prev) => ({
          ...prev,
          [String(p.id)]: res.models.map((m) => ({
            id: m.id,
            contextLength: m.context_length ?? null,
          })),
        }))
        toast.success(res.message ?? t('llmSettings.v2.fetchSuccess', { total: res.total }))
      } catch (e) {
        toast.error(t('llmSettings.v2.fetchFailed'), { description: (e as Error).message })
      } finally {
        unmark(key)
      }
    },
    [mark, t, unmark],
  )

  const onDeleteProvider = React.useCallback(
    async (p: LlmProviderRowView) => {
      const ok = await confirmDialog({
        title: t('llmSettings.v2.deleteProviderConfirm', { name: p.name }),
      })
      if (!ok) return
      const key = `del-provider:${p.id}`
      mark(key)
      try {
        await deleteProviderV2(p.id as number)
        toast.success(t('llmSettings.v2.providerDeleted'))
        refreshAll()
      } catch (e) {
        toast.error(t('llmSettings.v2.deleteFailed'), { description: (e as Error).message })
      } finally {
        unmark(key)
      }
    },
    [mark, refreshAll, t, unmark],
  )

  const onDeleteModel = React.useCallback(
    async (p: LlmProviderRowView, m: { id: number | string; modelId: string }) => {
      const ok = await confirmDialog({
        title: t('llmSettings.v2.deleteModelConfirm', { id: m.modelId }),
      })
      if (!ok) return
      const key = `del-model:${p.id}:${m.id}`
      mark(key)
      try {
        await deleteModelV2(p.id as number, m.id as number)
        toast.success(t('llmSettings.v2.modelDeleted'))
        refreshAll()
      } catch (e) {
        toast.error(t('llmSettings.v2.deleteFailed'), { description: (e as Error).message })
      } finally {
        unmark(key)
      }
    },
    [mark, refreshAll, t, unmark],
  )

  const onTestModel = React.useCallback(
    async (p: LlmProviderRowView, m: { id: number | string }) => {
      const key = `test-model:${p.id}:${m.id}`
      mark(key)
      try {
        const res = await testModelV2(p.id as number, m.id as number)
        toast.success(t('llmSettings.v2.testSuccess'), {
          description: res.message ?? t('llmSettings.v2.testTimeOnly', { ms: res.responseMs ?? 0 }),
        })
        refreshAll()
      } catch (e) {
        toast.error(t('llmSettings.v2.testFailed'), { description: (e as Error).message })
      } finally {
        unmark(key)
      }
    },
    [mark, refreshAll, t, unmark],
  )

  function openCreateProvider() {
    setEditingProvider(null)
    setPrefill(null)
    setProvDialogOpen(true)
  }
  function openEditProvider(p: LlmProviderRowView) {
    setEditingProvider(providersWithModels.find((x) => x.id === p.id) ?? null)
    setProvDialogOpen(true)
  }
  function openAddModel(p: LlmProviderRowView) {
    setEditingModel(null)
    setModelDialogProvider(providersWithModels.find((x) => x.id === p.id) ?? null)
    setModelDialogOpen(true)
  }
  function openEditModel(p: LlmProviderRowView, m: { id: number | string }) {
    const originProv = providersWithModels.find((x) => x.id === p.id) ?? null
    setEditingModel(originProv?.models?.find((x) => x.id === m.id) ?? null)
    setModelDialogProvider(originProv)
    setModelDialogOpen(true)
  }
  function openCompare(_p: LlmProviderRowView, m: { id: number | string }) {
    setCompareSelectedIds([m.id as number])
    setCompareOpen(true)
  }
  function openCopy(p: LlmProviderRowView, m: { id: number | string }) {
    const originProv = providersWithModels.find((x) => x.id === p.id) ?? null
    const originModel = originProv?.models?.find((x) => x.id === m.id) ?? null
    if (originProv && originModel) setCopySource({ prov: originProv, m: originModel })
  }

  /** 空态快捷开始:官方模板里挑五家常用(与原 PageClient 同口径) */
  const quickStartTemplates = React.useMemo(
    () =>
      templates.filter(
        (tpl) =>
          tpl.isOfficial &&
          ['openai', 'deepseek', 'zhipu', 'alibaba', 'moonshot'].includes(tpl.code),
      ),
    [templates],
  )

  const headerActions = React.useCallback(
    () => (
      <>
        <Button onClick={() => setBulkOpen(true)} size="sm" variant="outline">
          <PackagePlus className="mr-1.5 h-4 w-4" />
          {t('llmSettings.v2.bulk.title')}
        </Button>
        <Button asChild size="sm" variant="outline">
          <a href="/settings/import">
            <Upload className="mr-1.5 h-4 w-4" />
            {t('llmSettings.importCliConfig')}
          </a>
        </Button>
        <Button onClick={openCreateProvider} size="sm">
          <Sparkles className="mr-1.5 h-4 w-4" />
          {t('llmSettings.v2.newProvider')}
        </Button>
      </>
    ),
    // openCreateProvider 只改本地 state,不闭包任何外部值
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t],
  )

  const emptyExtra = React.useCallback(
    () => (
      <>
        <Button onClick={openCreateProvider} variant="outline" size="sm">
          <Sparkles className="mr-1.5 h-4 w-4" />
          {t('llmSettings.v2.firstProvider')}
        </Button>
        <AiAssistButton ctx={{ channel: 'list', errorCode: 'settings.llm_no_provider' }} />
        {quickStartTemplates.length > 0 ? (
          <div className="w-full">
            <p className="mb-2 text-center text-label text-muted-foreground">
              {t('llmSettings.v2.quickStartTitle')}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {quickStartTemplates.map((tpl) => (
                <button
                  key={tpl.code}
                  type="button"
                  onClick={openCreateProvider}
                  className="rounded-md border border-input px-3 py-1 text-label transition-colors hover:border-brand-accent-deep hover:bg-primary/5"
                >
                  {tpl.name}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </>
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [quickStartTemplates, t],
  )

  /** 屏尾挂载区:全部平台弹窗与首次引导(不包 useCallback,避免长依赖列表漏项) */
  function renderExtraDialogs() {
    return (
      <>
        <ProviderFormDialog
          open={provDialogOpen}
          provider={editingProvider}
          templates={templates}
          existingGroups={existingGroups}
          prefill={prefill}
          onClose={() => {
            setProvDialogOpen(false)
            setPrefill(null)
          }}
          onSaved={refreshAll}
        />
        <ModelFormDialog
          open={modelDialogOpen}
          provider={modelDialogProvider}
          model={editingModel}
          onClose={() => setModelDialogOpen(false)}
          onSaved={refreshAll}
        />
        <BulkImportExportDialog open={bulkOpen} onClose={() => setBulkOpen(false)} />
        <CompareModelsDialog
          open={compareOpen}
          providers={providersWithModels}
          initialSelectedIds={compareSelectedIds}
          onClose={() => setCompareOpen(false)}
        />
        <LlmCopyModelDialog
          visible={Boolean(copySource)}
          t={t}
          colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
          layout="dialog"
          sourceProviderName={copySource?.prov?.name}
          sourceModel={
            copySource?.m
              ? {
                  modelId: copySource.m.modelId,
                  displayName: copySource.m.displayName,
                  contextLength: copySource.m.contextLength,
                  inputPricePer1k: copySource.m.inputPricePer1k,
                  outputPricePer1k: copySource.m.outputPricePer1k,
                }
              : null
          }
          targets={providersWithModels
            .filter((p) => p.id !== copySource?.prov?.id)
            .map((p) => ({ id: p.id, name: p.name, providerCode: p.providerCode ?? undefined }))}
          onCopy={async (targetId: number | string, fields: LlmCopyFields) => {
            const m = copySource?.m
            if (!m) return
            const form = modelToForm(m)
            await createModelV2(Number(targetId), {
              id: null,
              modelId: `${m.modelId}-copy`,
              displayName: fields.displayName ? form.displayName || m.modelId : '',
              contextLength: fields.contextLength ? form.contextLength : 32000,
              inputPricePer1k: fields.price ? form.inputPricePer1k : '0',
              outputPricePer1k: fields.price ? form.outputPricePer1k : '0',
              params: fields.defaultParams ? form.params : {},
              advancedJson: fields.defaultParams ? form.advancedJson : '',
              enabled: fields.enabled ? m.enabled : false,
              isDefault: fields.isDefault ? m.isDefault : false,
              sortOrder: 0,
            })
            refreshAll()
          }}
          onClose={() => setCopySource(null)}
        />
        <Dialog open={mounted && showOnboarding} onOpenChange={(o) => !o && dismissOnboarding()}>
          <DialogContent className="max-w-lg gap-0 p-0 min-[640px]:rounded-lg">
            <DialogHeader className="space-y-2 p-3">
              <DialogTitle className="flex items-center gap-2 text-base">
                {t('llmSettings.v2.byok.welcomeTitle')}
              </DialogTitle>
              <DialogDescription className="text-label">
                {t('llmSettings.v2.byok.welcomeDesc')}
              </DialogDescription>
            </DialogHeader>
            <div className="max-h-[70vh] space-y-4 overflow-y-auto p-3 text-body">
              <section className="space-y-1.5">
                <p className="font-medium text-foreground">{t('llmSettings.v2.byok.whyTitle')}</p>
                <p className="text-label leading-relaxed text-muted-foreground">
                  {t('llmSettings.v2.byok.whyDesc')}
                </p>
              </section>
              <section className="space-y-2">
                <p className="font-medium text-foreground">
                  {t('llmSettings.v2.byok.freeProvidersTitle')}
                </p>
                <div className="grid grid-cols-1 gap-2 min-[640px]:grid-cols-2">
                  {(
                    [
                      ['Cloudflare Workers AI', 'llmSettings.v2.byok.cfDesc'],
                      ['GitHub Models', 'llmSettings.v2.byok.githubDesc'],
                      ['HuggingFace', 'llmSettings.v2.byok.hfDesc'],
                      ['Pollinations', 'llmSettings.v2.byok.pollinationsDesc'],
                      ['LLM7', 'llmSettings.v2.byok.llm7Desc'],
                    ] satisfies [string, string][]
                  ).map(([name, descKey]) => (
                    <Card key={name} className={name === 'LLM7' ? 'min-[640px]:col-span-2' : ''}>
                      <CardContent className="space-y-0.5 p-3">
                        <p className="text-label font-medium">{name}</p>
                        <p className="text-size-caption text-muted-foreground">{t(descKey)}</p>
                      </CardContent>
                    </Card>
                  ))}
                </div>
                <p className="text-size-caption text-emerald-600 dark:text-emerald-500">
                  {t('llmSettings.v2.byok.freeNote')}
                </p>
              </section>
              <section className="space-y-2">
                <p className="font-medium text-foreground">{t('llmSettings.v2.byok.stepsTitle')}</p>
                <div className="space-y-1 text-label leading-relaxed text-muted-foreground">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <p key={i}>
                      <span className="mr-1.5 tabular-nums text-foreground">{i}.</span>
                      {t(`llmSettings.v2.byok.step${i}`)}
                    </p>
                  ))}
                </div>
              </section>
            </div>
            <DialogFooter className="p-3">
              <Button onClick={dismissOnboarding} size="sm" className="w-full min-[640px]:w-auto">
                {t('llmSettings.v2.byok.gotIt')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </>
    )
  }

  return (
    <LlmSettingsScreen
      t={t}
      colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      onBack={() => router.back()}
      loading={isLoading}
      error={isError ? t('llmSettings.v2.fetchFailed') : null}
      providers={rows}
      groups={groups}
      activeGroup={activeGroup}
      onSelectGroup={setActiveGroup}
      groupAllLabel={t('llmSettings.v2.groupSidebar.all')}
      groupUngroupedLabel={t('llmSettings.v2.groupSidebar.ungrouped')}
      showCountLine
      pending={pending}
      onToggleProvider={(p, enabled) => void onToggleProvider(p, enabled)}
      onTestProvider={(p) => void onTestProvider(p)}
      onFetchUpstream={(p) => void onFetchUpstream(p)}
      onDeleteProvider={(p) => void onDeleteProvider(p)}
      onEditProvider={openEditProvider}
      onAddModel={openAddModel}
      upstreamByProvider={upstreamByProvider}
      onTestModel={(p, m) => void onTestModel(p, m)}
      onCompareModel={openCompare}
      onCopyModel={openCopy}
      onEditModel={openEditModel}
      onDeleteModel={(p, m) => void onDeleteModel(p, m)}
      renderHeaderActions={headerActions}
      renderEmptyExtra={emptyExtra}
      renderExtraDialogs={renderExtraDialogs}
      securityNote={t('llmSettings.securityNotice')}
      // Web 不使用四步向导(用表单弹窗);空清单 ⇒ 屏头不渲染向导入口
      wizardProviders={[]}
      wizardOpen={false}
      wizardStep={0}
      selectedCode={null}
      apiKey=""
      verifyState="idle"
      verifyMsg=""
      actionPending={false}
      onRetry={() => void refetch()}
      onNext={() => {}}
      onWizardOpen={() => {}}
      onWizardClose={() => {}}
      onSelectProvider={() => {}}
      onApiKeyChange={() => {}}
      onVerify={() => {}}
      onActivate={() => {}}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
