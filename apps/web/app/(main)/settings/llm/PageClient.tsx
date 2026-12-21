// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 用户级 LLM 配置中心 — 主页面 v2(2026-07-22 升级)
 *
 * 方案 B 整合:两栏布局
 *  - 左侧:GroupSidebar(分组导航 + 添加分组)
 *  - 右侧:ProviderCardV2 列表(每个 provider 卡片含其下所有 model)
 *
 * 深度功能(2026-07-22):
 *  - 批量导入/导出(BulkImportExportDialog)
 *  - 跨 Provider 模型对比(CompareModelsDialog)
 *  - 一键复制 model 到其他 provider(CopyModelDialog)
 *  - 模板选择 + 行业通用英文术语(Temperature / Max Tokens 等)
 */
import { semanticIconComponent } from '@/lib/generated/semantic-icons'
import * as React from 'react'
import { useSearchParams } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { safeDecodeURIComponent } from '@ihui/shared/utils/safe-decode-uri'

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
import { Container } from '@/components/layout'
import { Alert } from '@/components/feedback'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { useAuthGate } from '@/hooks/use-auth-gate'
import {
  BookOpen,
  KeyRound,
  Loader2,
  PackagePlus,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react'

import { GroupSidebar } from './GroupSidebar'
import { ProviderCardV2 } from './ProviderCardV2'
import { ProviderFormDialog } from './ProviderFormDialog'
import { ModelFormDialog } from './ModelFormDialog'
import { BulkImportExportDialog } from './BulkImportExportDialog'
import { CompareModelsDialog } from './CompareModelsDialog'
import { CopyModelDialog } from './CopyModelDialog'
import { fetchProvidersV2, fetchTemplatesV2, fetchGroupsV2 } from './helpers-v2'
import { FALLBACK_FREE_CHANNELS, fetchFreeChannels } from './free-channels'
import type { PlatformTemplate } from './types'
import type { ProviderGroup, UserLlmModel, UserLlmProvider } from './types-v2'
import type { ProviderFormState } from './types-v2'
const MagicIcon = semanticIconComponent('aiMagic')

export default function UserLlmConfigsPage() {
  const t = useTranslations('llmSettings')
  const tV2 = useTranslations('llmSettings.v2')
  const tc = useTranslations('common')
  const qc = useQueryClient()
  // 登录态门(与签到助手同型):未就绪/未登录不发注定 401 的挂载请求
  const { allow } = useAuthGate()

  // 选中的 group('__all__' | '__ungrouped__' | groupCode)
  const [activeGroup, setActiveGroup] = React.useState('__all__')

  // Dialog 状态
  const [provDialogOpen, setProvDialogOpen] = React.useState(false)
  const [editingProvider, setEditingProvider] = React.useState<UserLlmProvider | null>(null)
  /** 外部预填(如排行榜一键导入,通过 ?prefill=base64 传递) */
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

  // BYOK 模式 onboarding:仅首次访问弹出(localStorage 标记)
  // hydration 安全:初始 false,mounted 后读取 localStorage 决定是否显示
  const BYOK_ONBOARDING_KEY = 'ihui-byok-onboarding-dismissed'
  const [mounted, setMounted] = React.useState(false)
  const [showOnboarding, setShowOnboarding] = React.useState(false)

  React.useEffect(() => {
    setMounted(true)
    if (typeof window !== 'undefined' && !localStorage.getItem(BYOK_ONBOARDING_KEY)) {
      setShowOnboarding(true)
    }
  }, [BYOK_ONBOARDING_KEY])

  function dismissOnboarding() {
    if (typeof window !== 'undefined') {
      localStorage.setItem(BYOK_ONBOARDING_KEY, '1')
    }
    setShowOnboarding(false)
  }

  function reopenOnboarding() {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(BYOK_ONBOARDING_KEY)
    }
    setShowOnboarding(true)
  }

  // 加载模板
  const { data: tplData } = useQuery({
    queryKey: ['v2-templates'],
    queryFn: () => fetchTemplatesV2(),
    staleTime: 5 * 60_000,
    enabled: allow,
  })
  const templates: PlatformTemplate[] = React.useMemo(() => tplData?.templates ?? [], [tplData])
  const templateMap = React.useMemo(
    () => Object.fromEntries(templates.map((tpl) => [tpl.code, tpl])),
    [templates],
  )

  // 外部预填:从 ?prefill=base64 读取(如排行榜一键导入)
  // ref 标记只消费一次:useSearchParams 返回对象引用不稳定,直接依赖会导致弹窗重复触发
  const searchParams = useSearchParams()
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
      // 解码失败,忽略
    }
  }, [searchParams])

  // 加载 provider 列表
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['v2-providers'],
    queryFn: () => fetchProvidersV2(),
    enabled: allow,
  })
  // 加载分组实体(/llm-groups,含 id/label;用于分组 CRUD 与 existingGroups 下拉)
  const { data: groupsData } = useQuery({
    queryKey: ['v2-groups'],
    queryFn: () => fetchGroupsV2(),
    staleTime: 60_000,
    enabled: allow,
  })
  const groups: ProviderGroup[] = React.useMemo(() => {
    // 聚合接口不返回 group 实体 id,按 label 从 /llm-groups 注入,供删除/编辑分组使用
    const idMap = new Map((groupsData?.list ?? []).map((g) => [g.label, g.id]))
    return (data?.groups ?? []).map((g) => ({ ...g, id: idMap.get(g.group) }))
  }, [data, groupsData])

  // 免费渠道清单：与后端免费渠道注册表实时同步，替代页面内硬编码的 5 张卡片
  const {
    data: freeChannelsData,
    isLoading: freeChannelsLoading,
    isError: freeChannelsError,
    refetch: refetchFreeChannels,
  } = useQuery({
    queryKey: ['llm-free-channels'],
    queryFn: fetchFreeChannels,
    staleTime: 10 * 60_000,
    enabled: allow,
  })
  const freeChannels = freeChannelsData ?? FALLBACK_FREE_CHANNELS
  const allProviders: UserLlmProvider[] = React.useMemo(
    () => groups.flatMap((g) => g.providers),
    [groups],
  )
  const existingGroups = React.useMemo(
    () =>
      (groupsData?.list ?? []).map((g) => ({
        group: g.id.toString(),
        groupLabel: g.label,
      })),
    [groupsData],
  )

  // 按 activeGroup 过滤 provider
  const visibleProviders: UserLlmProvider[] = React.useMemo(() => {
    if (activeGroup === '__all__') return allProviders
    if (activeGroup === '__ungrouped__') {
      return allProviders.filter(
        (p) =>
          !p.providerGroup ||
          p.providerGroup === 'default' ||
          p.providerGroup === '' ||
          p.providerGroup === null,
      )
    }
    return allProviders.filter((p) => p.providerGroup === activeGroup)
  }, [allProviders, activeGroup])

  const total = allProviders.length
  const enabledCount = allProviders.filter((p) => p.enabled).length

  function openCreateProvider() {
    setEditingProvider(null)
    setProvDialogOpen(true)
  }
  function openEditProvider(prov: UserLlmProvider) {
    setEditingProvider(prov)
    setProvDialogOpen(true)
  }
  function openAddModel(prov: UserLlmProvider) {
    setEditingModel(null)
    setModelDialogProvider(prov)
    setModelDialogOpen(true)
  }
  function openEditModel(prov: UserLlmProvider, m: UserLlmModel) {
    setEditingModel(m)
    setModelDialogProvider(prov)
    setModelDialogOpen(true)
  }
  function handleCompareModel(_prov: UserLlmProvider, m: UserLlmModel) {
    setCompareSelectedIds([m.id])
    setCompareOpen(true)
  }
  function handleCopyModel(prov: UserLlmProvider, m: UserLlmModel) {
    setCopySource({ prov, m })
  }
  function refreshAll() {
    qc.invalidateQueries({ queryKey: ['v2-providers'] })
  }

  return (
    <Container maxWidth="xl" padding={false} className="px-4 py-4 space-y-5">
      {/* Header */}
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h1 className="flex items-center gap-2 text-display font-bold tracking-tight">
            <KeyRound className="h-6 w-6 shrink-0 text-primary" />
            <span className="truncate">{t('title')}</span>
          </h1>
          <p className="text-label text-muted-foreground">{t('subtitle')}</p>
        </div>
        <div className="flex shrink-0 flex-nowrap items-center gap-2">
          <Button
            onClick={() => setBulkOpen(true)}
            size="sm"
            variant="outline"
            className="shrink-0 whitespace-nowrap"
          >
            <PackagePlus className="mr-1.5 h-4 w-4 shrink-0" />
            {tV2('bulk.title')}
          </Button>
          <Button asChild size="sm" variant="outline" className="shrink-0 whitespace-nowrap">
            <a href="/settings/import">
              <Upload className="mr-1.5 h-4 w-4 shrink-0" />
              <span className="whitespace-nowrap">{t('importCliConfig')}</span>
            </a>
          </Button>
          <Button onClick={openCreateProvider} size="sm" className="shrink-0 whitespace-nowrap">
            <Sparkles className="mr-1.5 h-4 w-4 shrink-0" />
            {tV2('newProvider')}
          </Button>
        </div>
      </header>

      {/* Info Banner */}
      <Alert variant="info" title={t('infoTitle')} description={t('infoDesc')} />

      {/* BYOK 模式提示 */}
      <div className="flex items-start gap-2 rounded-lg bg-muted/30 p-3 text-label text-muted-foreground">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-500" />
        <p className="min-w-0 flex-1">
          <span className="whitespace-nowrap font-medium text-foreground">
            {tV2('byok.modeLabel')}
          </span>
          {tV2('byok.modeDesc')}
        </p>
        {mounted && (
          <Button
            onClick={reopenOnboarding}
            size="xs"
            variant="ghost"
            className="shrink-0 whitespace-nowrap px-2 text-label"
          >
            <BookOpen className="mr-1 h-3.5 w-3.5 shrink-0" />
            <span className="whitespace-nowrap">{tV2('byok.viewGuide')}</span>
          </Button>
        )}
      </div>

      {/* Two-column layout */}
      <div className="grid grid-cols-1 gap-4 min-[768px]:grid-cols-[200px_1fr]">
        <div className="rounded-lg border bg-card p-3">
          <GroupSidebar groups={groups} activeGroup={activeGroup} onChange={setActiveGroup} />
        </div>
        <div className="space-y-3">
          {/* Toolbar */}
          <div className="flex items-center justify-between">
            <p className="min-w-0 flex-1 truncate text-body tabular-nums text-muted-foreground">
              {tV2('listCount', { total, enabledCount })}
            </p>
            {visibleProviders.length > 0 && (
              <Button
                onClick={openCreateProvider}
                size="sm"
                variant="outline"
                className="shrink-0 whitespace-nowrap"
              >
                <Sparkles className="mr-1.5 h-4 w-4 shrink-0" />
                {tV2('newProvider')}
              </Button>
            )}
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-8 text-muted-foreground">
              <Loader2 className="mr-2 h-4 w-4 shrink-0 animate-spin" />
              <span className="whitespace-nowrap">{t('loading')}</span>
            </div>
          ) : isError ? (
            // 拉取失败不得复用"还没有配置任何模型服务商"的空态:那会让用户以为已配置的密钥被清空,
            // 进而重复添加。
            <Card>
              <CardContent className="flex flex-col items-center gap-3 py-8 text-center">
                <p className="text-body font-medium">{tV2('fetchFailed')}</p>
                <Button size="sm" variant="outline" onClick={() => void refetch()}>
                  {tc('retry')}
                </Button>
              </CardContent>
            </Card>
          ) : visibleProviders.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center gap-3 py-8 text-center">
                <div className="rounded-md bg-primary/10 p-3">
                  <MagicIcon className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <p className="text-body font-medium">{tV2('emptyTitle')}</p>
                  <p className="mt-1 text-label text-muted-foreground">{tV2('emptyDesc')}</p>
                </div>
                <Button
                  onClick={openCreateProvider}
                  variant="outline"
                  size="sm"
                  className="shrink-0 whitespace-nowrap"
                >
                  <Sparkles className="mr-1.5 h-4 w-4 shrink-0" />
                  {tV2('firstProvider')}
                </Button>
                <AiAssistButton ctx={{ channel: 'list', errorCode: 'settings.llm_no_provider' }} />
                {templates.length > 0 && (
                  <div className="mt-4 w-full">
                    <p className="mb-2 text-label text-muted-foreground">
                      {tV2('quickStartTitle')}
                    </p>
                    <div className="flex flex-wrap justify-center gap-2">
                      {templates
                        .filter(
                          (tpl) =>
                            tpl.isOfficial &&
                            ['openai', 'deepseek', 'zhipu', 'alibaba', 'moonshot'].includes(
                              tpl.code,
                            ),
                        )
                        .map((tpl) => (
                          <button
                            key={tpl.code}
                            type="button"
                            onClick={() => {
                              setEditingProvider(null)
                              setProvDialogOpen(true)
                            }}
                            className="rounded-md border border-input px-3 py-1 text-label transition-colors hover:border-brand-accent-deep hover:bg-primary/5"
                          >
                            {tpl.name}
                          </button>
                        ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-3 min-[1280px]:grid-cols-2">
              {visibleProviders.map((p) => (
                <ProviderCardV2
                  key={p.id}
                  provider={p}
                  template={templateMap[p.providerCode]}
                  onEditProvider={openEditProvider}
                  onAddModel={openAddModel}
                  onEditModel={openEditModel}
                  onCompareModel={handleCompareModel}
                  onCopyModelToProvider={handleCopyModel}
                  onDeleted={refreshAll}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Security notice */}
      <div className="flex items-start gap-2 rounded-md border border-dashed p-3 text-label text-muted-foreground">
        <p>{t('securityNotice')}</p>
      </div>

      {/* Provider create/edit dialog */}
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

      {/* Model create/edit dialog */}
      <ModelFormDialog
        open={modelDialogOpen}
        provider={modelDialogProvider}
        model={editingModel}
        onClose={() => setModelDialogOpen(false)}
        onSaved={refreshAll}
      />

      {/* Bulk import/export */}
      <BulkImportExportDialog open={bulkOpen} onClose={() => setBulkOpen(false)} />

      {/* Cross-provider model compare */}
      <CompareModelsDialog
        open={compareOpen}
        providers={allProviders}
        initialSelectedIds={compareSelectedIds}
        onClose={() => setCompareOpen(false)}
      />

      {/* Copy model to other provider */}
      <CopyModelDialog
        open={Boolean(copySource)}
        sourceProvider={copySource?.prov ?? null}
        sourceModel={copySource?.m ?? null}
        allProviders={allProviders}
        onClose={() => setCopySource(null)}
        onSaved={refreshAll}
      />

      {/* BYOK 模式 onboarding:首次访问引导（紧凑双栏布局） */}
      <Dialog open={mounted && showOnboarding} onOpenChange={(o) => !o && dismissOnboarding()}>
        <DialogContent className="max-w-2xl gap-0 p-0 min-[640px]:rounded-xl">
          <DialogHeader className="space-y-1 border-b border-line-divider p-3 pr-10">
            <DialogTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-5 w-5 shrink-0 text-primary" />
              <span className="whitespace-nowrap">{tV2('byok.welcomeTitle')}</span>
            </DialogTitle>
            <DialogDescription className="text-label">{tV2('byok.welcomeDesc')}</DialogDescription>
          </DialogHeader>

          <div className="grid max-h-[72vh] gap-3 overflow-y-auto p-3 text-body min-[640px]:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <div className="space-y-3">
              {/* 价值说明 */}
              <section className="space-y-1">
                <p className="text-label font-medium text-foreground">{tV2('byok.whyTitle')}</p>
                <p className="text-size-caption leading-relaxed text-muted-foreground">
                  {tV2('byok.whyDesc')}
                </p>
              </section>

              {/* 操作步骤 */}
              <section className="space-y-1.5">
                <p className="text-label font-medium text-foreground">{tV2('byok.stepsTitle')}</p>
                <ol className="list-decimal space-y-1 pl-4 text-size-caption leading-snug text-muted-foreground">
                  <li>{tV2('byok.step1')}</li>
                  <li>{tV2('byok.step2')}</li>
                  <li>{tV2('byok.step3')}</li>
                  <li>{tV2('byok.step4')}</li>
                  <li>{tV2('byok.step5')}</li>
                </ol>
              </section>
            </div>

            {/* 免费渠道推荐：与后端注册表实时同步 */}
            <section className="min-w-0 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-label font-medium text-foreground">
                  {tV2('byok.freeProvidersTitle')}
                </p>
                <span className="flex shrink-0 items-center gap-1 text-size-caption text-muted-foreground">
                  {freeChannelsLoading && !freeChannelsData ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    tV2('byok.freeProvidersCount', { count: freeChannels.length })
                  )}
                </span>
              </div>

              {freeChannelsLoading && !freeChannelsData ? (
                <div className="flex h-[228px] items-center justify-center gap-2 rounded-lg bg-muted/30 text-size-caption text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{tV2('byok.freeProvidersLoading')}</span>
                </div>
              ) : (
                <div className="grid max-h-[228px] grid-cols-2 gap-1.5 overflow-y-auto pr-0.5">
                  {freeChannels.map((ch) => (
                    <a
                      key={ch.code}
                      href={ch.signupUrl || undefined}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={ch.name}
                      className="group flex min-w-0 flex-col gap-0.5 rounded-lg border border-line-divider bg-card px-2.5 py-1.5 transition-colors hover:border-line-container hover:bg-muted/40"
                    >
                      <span className="truncate text-label font-medium text-foreground">
                        {ch.name}
                      </span>
                      <span className="truncate text-size-caption text-muted-foreground">
                        {ch.zeroCost
                          ? tV2('byok.noKeyBadge')
                          : tV2('byok.freeQuotaBadge')}
                      </span>
                    </a>
                  ))}
                </div>
              )}

              {freeChannelsError && (
                <p className="text-size-caption text-muted-foreground">
                  {tV2('byok.freeProvidersError')}{' '}
                  <button
                    type="button"
                    onClick={() => void refetchFreeChannels()}
                    className="font-medium text-foreground underline underline-offset-2"
                  >
                    {tc('retry')}
                  </button>
                </p>
              )}
              <p className="text-size-caption leading-snug text-muted-foreground">
                {tV2('byok.freeNote')}
              </p>
            </section>
          </div>

          <DialogFooter className="border-t border-line-divider p-2.5">
            <Button
              onClick={dismissOnboarding}
              size="sm"
              className="w-full shrink-0 whitespace-nowrap min-[640px]:w-auto"
            >
              <span className="whitespace-nowrap">{tV2('byok.gotIt')}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Container>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
