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
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { safeDecodeURIComponent } from '@ihui/shared/utils/safe-decode-uri'

import { Loading, Button, Card, CardContent, StatusPill } from '@ihui/ui-react'
import { Container } from '@/components/layout'
import { PortalPanel } from '@/components/feedback/portal-panel'
import { AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import {
  BookOpen,
  KeyRound,
  MoreHorizontal,
  PackagePlus,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react'
import { ChevronDown, ExternalLink } from '@/components/icons/lucide-safe'

import { GroupSidebar } from './GroupSidebar'
import { fetchProvidersV2, fetchTemplatesV2, fetchGroupsV2 } from './helpers-v2'
import { FALLBACK_FREE_CHANNELS, fetchFreeChannels } from './free-channels'
import type { FreeChannelItem } from './free-channels'
import type { PlatformTemplate } from './types'
import type { ProviderGroup, UserLlmModel, UserLlmProvider } from './types-v2'
import type { ProviderFormState } from './types-v2'

/** 提供商卡片列表、AI 辅助与五个重型弹窗按需加载，模型设置首屏先出分组导航。 */
const ProviderCardV2 = dynamic(() => import('./ProviderCardV2').then((m) => m.ProviderCardV2), {
  loading: () => null,
})
const AiAssistButton = dynamic(
  () => import('@/components/ai/ai-assist').then((m) => m.AiAssistButton),
  { loading: () => null },
)

/** 五个重型表单/对比/导入弹窗仅在打开时加载,模型设置首屏不再下载全部弹窗代码。 */
const ProviderFormDialog = dynamic(
  () => import('./ProviderFormDialog').then((m) => m.ProviderFormDialog),
  { loading: () => null },
)
const ModelFormDialog = dynamic(() => import('./ModelFormDialog').then((m) => m.ModelFormDialog), {
  loading: () => null,
})
const BulkImportExportDialog = dynamic(
  () => import('./BulkImportExportDialog').then((m) => m.BulkImportExportDialog),
  { loading: () => null },
)
const CompareModelsDialog = dynamic(
  () => import('./CompareModelsDialog').then((m) => m.CompareModelsDialog),
  { loading: () => null },
)
const CopyModelDialog = dynamic(() => import('./CopyModelDialog').then((m) => m.CopyModelDialog), {
  loading: () => null,
})
const MagicIcon = semanticIconComponent('aiMagic')

/** 免费渠道注册表 provider_code → 官方平台模板 code 的别名映射 */
const QUICK_CHANNEL_TEMPLATE_ALIAS: Record<string, string> = {
  qwen: 'alibaba',
  doubao: 'bytedance',
  wenxin: 'baidu',
  gemini: 'google',
}

/** 这些渠道的接入地址带账号专属路径，不能直接一键填入通用地址，仍保留在「查看引导」清单中 */
const NON_DIRECT_QUICK_CHANNELS = new Set(['cloudflare_workers_ai'])

interface QuickChannelItem {
  key: string
  name: string
  badge: 'free' | 'recommend'
  quota?: string
  template?: PlatformTemplate
  channel?: FreeChannelItem
}

function normalizeApiFormat(value: string | undefined): ProviderFormState['apiFormat'] {
  if (value === 'anthropic_messages' || value === 'openai_responses') return value
  return 'openai_chat'
}

export default function UserLlmConfigsPage() {
  const t = useTranslations('llmSettings')
  const tV2 = useTranslations('llmSettings.v2')
  const tc = useTranslations('common')
  const qc = useQueryClient()
  // 登录态门：确认中先显加载，确未登录显本页专属引导，未登录不发注定 401 的挂载请求
  const { ready, allow } = useAuthGate()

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

  // 接入引导：收进页头菜单栏，默认收起；点击“查看引导”展开下拉浮层，不自动弹窗
  // 浮层走全站统一 PortalPanel（portal 到 body + 视口 clamp/翻转 + 外点/Esc 关闭），
  // 不放在页头滚动容器内，避免被 overflow 裁剪或撑出可视区。
  const [guideOpen, setGuideOpen] = React.useState(false)
  const guideAnchorRef = React.useRef<HTMLDivElement>(null)
  const closeGuide = React.useCallback(() => setGuideOpen(false), [])

  // 次要操作收进「更多」菜单，避免窄工作区里页头按钮换行占两行
  const [moreOpen, setMoreOpen] = React.useState(false)
  const moreAnchorRef = React.useRef<HTMLDivElement>(null)
  const closeMore = React.useCallback(() => setMoreOpen(false), [])
  const [showAllQuick, setShowAllQuick] = React.useState(false)
  const [showAllPlatform, setShowAllPlatform] = React.useState(false)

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
    if (!allow) return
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
  }, [searchParams, allow])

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

  // 空态快捷平台：直接吃免费渠道注册表（接口实时同步），不再写死 5 个平台
  const quickChannels = React.useMemo<QuickChannelItem[]>(() => {
    const out: QuickChannelItem[] = []
    const seen = new Set<string>()
    const deepseekTpl = templateMap['deepseek']
    if (deepseekTpl) {
      out.push({
        key: 'deepseek',
        name: deepseekTpl.name,
        badge: 'recommend',
        template: deepseekTpl,
      })
      seen.add('deepseek')
    }
    for (const ch of freeChannels) {
      if (ch.zeroCost) continue
      if (NON_DIRECT_QUICK_CHANNELS.has(ch.code)) continue
      if (seen.has(ch.code)) continue
      const tpl = templateMap[ch.code] ?? templateMap[QUICK_CHANNEL_TEMPLATE_ALIAS[ch.code] ?? '']
      if (!tpl && !ch.baseUrl) continue
      seen.add(ch.code)
      out.push({
        key: ch.code,
        name: tpl?.name ?? ch.name,
        badge: 'free',
        quota: ch.quota || undefined,
        template: tpl,
        channel: ch,
      })
    }
    return out
  }, [freeChannels, templateMap])

  const total = allProviders.length
  const enabledCount = allProviders.filter((p) => p.enabled).length
  const platform = data?.platform

  function openCreateProvider() {
    setPrefill(null)
    setEditingProvider(null)
    setProvDialogOpen(true)
  }
  function openCreateProviderWithTemplate(tpl: PlatformTemplate) {
    setPrefill({
      providerCode: tpl.code,
      name: tpl.name,
      baseUrlOverride: tpl.baseUrl,
      apiFormat: tpl.apiFormat ?? 'openai_chat',
    })
    setEditingProvider(null)
    setProvDialogOpen(true)
  }
  function openCreateProviderFromQuick(item: QuickChannelItem) {
    setGuideOpen(false)
    setMoreOpen(false)
    if (item.template) {
      openCreateProviderWithTemplate(item.template)
      return
    }
    setPrefill({
      providerCode: 'custom',
      name: item.name,
      baseUrlOverride: item.channel?.baseUrl ?? '',
      apiFormat: normalizeApiFormat(item.channel?.protocol),
    })
    setEditingProvider(null)
    setProvDialogOpen(true)
  }
  function openEditProvider(prov: UserLlmProvider) {
    setPrefill(null)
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
    qc.invalidateQueries({ queryKey: ['v2-models'] })
    qc.invalidateQueries({ queryKey: ['v2-provider-balance'] })
  }

  if (!ready || !allow) {
    return (
      <Container maxWidth="xl" padding={false} className="px-4 py-4 space-y-5">
        <header className="space-y-1">
          <h1 className="flex items-center gap-2 page-title">
            <KeyRound className="h-6 w-6 shrink-0 text-primary" />
            <span className="truncate">{t('title')}</span>
          </h1>
          <p className="text-label text-muted-foreground">{t('subtitle')}</p>
        </header>
        {!ready ? (
          <p className="flex items-center justify-center gap-2 py-10 text-center text-body text-muted-foreground">
            <Loading iconOnly size="md" className="h-4 w-4" />
            {tc('loading')}
          </p>
        ) : (
          <AuthGatePrompt message={t('loginRequired')} />
        )}
      </Container>
    )
  }

  return (
    <Container maxWidth="xl" padding={false} className="px-4 py-4 space-y-5">
      {/* Header */}
      <header className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="min-w-[200px] flex-1 space-y-1">
          <h1 className="flex items-center gap-2 page-title">
            <KeyRound className="h-6 w-6 shrink-0 text-primary" />
            <span className="truncate">{t('title')}</span>
          </h1>
          <p className="text-label text-muted-foreground">{t('subtitle')}</p>
        </div>
        <div className="ml-auto flex min-w-0 shrink-0 flex-wrap items-center justify-end gap-2">
          <div ref={guideAnchorRef}>
            <Button
              type="button"
              onClick={() => {
                setMoreOpen(false)
                setGuideOpen((open) => !open)
              }}
              size="sm"
              variant="outline"
              aria-expanded={guideOpen}
              aria-haspopup="dialog"
              className="shrink-0 whitespace-nowrap"
            >
              <BookOpen className="mr-1.5 h-4 w-4 shrink-0" />
              <span className="whitespace-nowrap">{tV2('byok.viewGuide')}</span>
              <ChevronDown
                className={
                  'ml-1 h-3.5 w-3.5 shrink-0 transition-transform' +
                  (guideOpen ? ' rotate-180' : '')
                }
              />
            </Button>
          </div>
          <div ref={moreAnchorRef}>
            <Button
              type="button"
              onClick={() => {
                setGuideOpen(false)
                setMoreOpen((open) => !open)
              }}
              size="sm"
              variant="outline"
              aria-expanded={moreOpen}
              aria-haspopup="menu"
              className="shrink-0 whitespace-nowrap"
            >
              <MoreHorizontal className="mr-1 h-4 w-4 shrink-0" />
              <span className="whitespace-nowrap">{tc('more')}</span>
            </Button>
          </div>
          <Button
            onClick={() => {
              setGuideOpen(false)
              setMoreOpen(false)
              openCreateProvider()
            }}
            size="sm"
            className="shrink-0 whitespace-nowrap"
          >
            <Sparkles className="mr-1.5 h-4 w-4 shrink-0" />
            {tV2('newProvider')}
          </Button>
          <PortalPanel
            open={moreOpen}
            anchorRef={moreAnchorRef}
            side="bottom"
            align="center"
            gap={6}
            onClose={closeMore}
            role="menu"
            testId="llm-more-panel"
            className="w-52 overflow-hidden rounded-xl border border-line-container bg-card p-1 text-left shadow-elevation-xl"
          >
            <Button
              variant="bare"
              size="auto"
              type="button"
              role="menuitem"
              onClick={() => {
                setMoreOpen(false)
                setBulkOpen(true)
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-label text-foreground transition-colors hover:bg-muted"
            >
              <PackagePlus className="h-4 w-4 shrink-0" />
              {tV2('bulk.title')}
            </Button>
            <Link
              role="menuitem"
              href="/settings/import"
              onClick={() => setMoreOpen(false)}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-label text-foreground transition-colors hover:bg-muted"
            >
              <Upload className="h-4 w-4 shrink-0" />
              {t('importCliConfig')}
            </Link>
          </PortalPanel>
          <PortalPanel
            open={guideOpen}
            anchorRef={guideAnchorRef}
            side="bottom"
            align="center"
            gap={8}
            onClose={closeGuide}
            role="dialog"
            testId="llm-guide-panel"
            className="flex w-[620px] max-w-[calc(100vw-16px)] flex-col overflow-hidden rounded-xl border border-line-container bg-card text-left shadow-elevation-xl"
          >
            <div className="shrink-0 px-4 py-3">
              <div className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="section-title-sm text-foreground">{tV2('byok.welcomeTitle')}</p>
                    <StatusPill className="inline-flex shrink-0 items-center rounded-md bg-muted px-2 py-0.5 text-size-caption font-medium text-foreground">
                      {tV2('byok.zeroFeeBadge')}
                    </StatusPill>
                  </div>
                  <p className="mt-1 text-size-caption leading-relaxed text-muted-foreground">
                    <span className="font-medium text-foreground">{tV2('byok.modeLabel')}</span>
                    {tV2('byok.modeDesc')}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid min-h-0 flex-1 gap-3 overflow-y-auto bg-muted/20 p-4 text-body min-[560px]:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)]">
              <div className="space-y-3">
                <section className="space-y-1">
                  <p className="text-label font-medium text-foreground">{tV2('byok.whyTitle')}</p>
                  <p className="text-size-caption leading-relaxed text-muted-foreground">
                    {tV2('byok.whyDesc')}
                  </p>
                </section>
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

              <section className="min-w-0 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-label font-medium text-foreground">
                    {tV2('byok.freeProvidersTitle')}
                  </p>
                  <span className="flex shrink-0 items-center gap-1 text-size-caption text-muted-foreground">
                    {freeChannelsLoading && !freeChannelsData ? (
                      <Loading iconOnly size="md" className="h-3 w-3" />
                    ) : (
                      tV2('byok.freeProvidersCount', { count: freeChannels.length })
                    )}
                  </span>
                </div>

                {freeChannelsLoading && !freeChannelsData ? (
                  <div className="flex h-[180px] items-center justify-center gap-2 rounded-lg bg-card text-size-caption text-muted-foreground">
                    <Loading iconOnly size="md" className="h-4 w-4" />
                    <span>{tV2('byok.freeProvidersLoading')}</span>
                  </div>
                ) : (
                  <div className="grid max-h-[205px] grid-cols-1 gap-1.5 overflow-y-auto pr-0.5 min-[520px]:grid-cols-2">
                    {freeChannels.map((ch) => (
                      <a
                        key={ch.code}
                        href={ch.signupUrl || undefined}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-tooltip={ch.quota ? `${ch.name} · ${ch.quota}` : ch.name}
                        className="group flex min-w-0 flex-col gap-0.5 rounded-lg border border-line-divider bg-card px-2.5 py-1.5 transition-colors hover:border-line-container hover:bg-muted/40"
                      >
                        <span className="truncate text-label font-medium text-foreground">
                          {ch.name}
                        </span>
                        <span className="line-clamp-2 text-size-caption leading-snug text-muted-foreground">
                          <span className="font-medium text-foreground/80">
                            {ch.zeroCost ? tV2('byok.noKeyBadge') : tV2('byok.freeQuotaBadge')}
                          </span>
                          {ch.quota ? ` · ${ch.quota}` : ''}
                        </span>
                      </a>
                    ))}
                  </div>
                )}

                {freeChannelsError && (
                  <p className="text-size-caption text-muted-foreground">
                    {tV2('byok.freeProvidersError')}{' '}
                    <Button
                      variant="bare"
                      size="auto"
                      type="button"
                      onClick={() => void refetchFreeChannels()}
                      className="font-medium text-foreground underline underline-offset-2"
                    >
                      {tc('retry')}
                    </Button>
                  </p>
                )}
              </section>
            </div>

            <div className="flex shrink-0 items-center justify-between gap-3 px-4 py-2">
              <p className="min-w-0 flex-1 text-size-caption leading-snug text-muted-foreground">
                {tV2('byok.freeNote')}
              </p>
              <Button
                type="button"
                onClick={() => setGuideOpen(false)}
                size="xs"
                variant="ghost"
                className="shrink-0 whitespace-nowrap"
              >
                {tV2('byok.gotIt')}
              </Button>
            </div>
          </PortalPanel>
        </div>
      </header>

      {/* 管理员可见：平台公共通道（owner_uuid 为空）只读概览，解释管理后台已配置密钥并未丢失 */}
      {platform && platform.total > 0 && (
        <Card>
          <CardContent className="space-y-3 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 text-body font-medium">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
                  <span>{tV2('platformTitle')}</span>
                  <span className="rounded-md bg-primary/10 px-1.5 py-0.5 text-size-badge font-normal text-primary">
                    {tV2('platformBadge')}
                  </span>
                </p>
                <p className="mt-0.5 text-label text-muted-foreground">
                  {tV2('platformSummary', {
                    total: platform.total,
                    enabled: platform.enabledCount,
                    keyed: platform.keyedCount,
                  })}
                </p>
              </div>
              <Link
                href="/admin/ai-models"
                className="inline-flex shrink-0 items-center gap-1 rounded-md border border-line-container px-2.5 py-1 text-label font-medium text-foreground transition-colors hover:border-line-container-strong hover:bg-muted/40"
              >
                {tV2('platformManage')}
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="@container">
              <div className="grid grid-cols-1 gap-2 @[680px]:grid-cols-2">
                {(showAllPlatform ? platform.items : platform.items.slice(0, 6)).map((item) => (
                  <div
                    key={item.id}
                    className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-line-container bg-card px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span
                          className={
                            'h-1.5 w-1.5 shrink-0 rounded-full ' +
                            (item.enabled ? 'bg-primary' : 'bg-muted-foreground/40')
                          }
                        />
                        <span className="truncate text-label font-medium">{item.name}</span>
                        <span className="shrink-0 text-size-badge text-muted-foreground">
                          {item.enabled ? tV2('platformEnabled') : tV2('platformDisabled')}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-size-caption text-muted-foreground">
                        {item.baseUrl}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-0.5 text-size-caption text-muted-foreground">
                      <span>
                        {item.keyConfigured ? tV2('platformKeySaved') : tV2('platformKeyNone')}
                      </span>
                      <span>{tV2('platformModels', { count: item.modelCount })}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            {platform.items.length > 6 && (
              <Button
                variant="bare"
                size="auto"
                type="button"
                onClick={() => setShowAllPlatform((v) => !v)}
                className="inline-flex items-center gap-1 text-label font-medium text-primary hover:underline"
              >
                {showAllPlatform
                  ? tV2('platformShowLess')
                  : tV2('platformShowAll', { count: platform.items.length })}
                <ChevronDown
                  className={
                    'h-3.5 w-3.5 transition-transform' + (showAllPlatform ? ' rotate-180' : '')
                  }
                />
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {/* Two-column layout（容器查询：窄工作区自动上下堆叠，避免服务商卡片被挤到横向溢出） */}
      <div className="@container">
        <div className="workspace-settings-grid grid gap-4">
          <div className="rounded-lg border bg-card p-3">
            <GroupSidebar groups={groups} activeGroup={activeGroup} onChange={setActiveGroup} />
          </div>
          <div className="min-w-0 space-y-3 @container">
            <p className="min-w-0 truncate text-body tabular-nums text-muted-foreground">
              {tV2('listCount', { total, enabledCount })}
            </p>

            {isLoading ? (
              <div className="empty-state-center">
                <Loading iconOnly size="md" className="mr-2 h-4 w-4 shrink-0" />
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
                <CardContent className="space-y-3 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="shrink-0 rounded-md bg-primary/10 p-2.5">
                        <MagicIcon className="h-5 w-5 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-body font-medium">
                          {tV2(platform ? 'emptyPersonalTitle' : 'emptyTitle')}
                        </p>
                        <p className="mt-0.5 text-label text-muted-foreground">
                          {tV2(platform ? 'emptyPersonalDesc' : 'emptyDesc')}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <AiAssistButton
                        ctx={{ channel: 'list', errorCode: 'settings.llm_no_provider' }}
                      />
                      <Button
                        onClick={openCreateProvider}
                        size="sm"
                        className="shrink-0 whitespace-nowrap"
                      >
                        <Sparkles className="mr-1.5 h-4 w-4 shrink-0" />
                        {tV2('firstProvider')}
                      </Button>
                    </div>
                  </div>
                  {quickChannels.length > 0 && (
                    <div className="pt-3">
                      <p className="mb-2 text-label text-muted-foreground">
                        {tV2('quickStartTitle')}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {quickChannels
                          .slice(0, showAllQuick ? quickChannels.length : 8)
                          .map((item) => (
                            <Button
                              variant="bare"
                              key={item.key}
                              type="button"
                              data-tooltip={item.quota}
                              onClick={() => openCreateProviderFromQuick(item)}
                              className="inline-flex max-w-full items-center rounded-md border border-line-container bg-card px-2.5 py-1 text-label font-medium text-foreground transition-colors hover:border-line-container-strong hover:bg-muted/40"
                            >
                              <span className="truncate">{item.name}</span>
                              {item.badge === 'recommend' ? (
                                <span className="ml-1.5 shrink-0 rounded-md bg-primary/10 px-1.5 py-0.5 text-size-badge font-normal text-primary">
                                  {tV2('quickRecommend')}
                                </span>
                              ) : null}
                            </Button>
                          ))}
                      </div>
                      {quickChannels.length > 8 && (
                        <Button
                          variant="bare"
                          size="auto"
                          type="button"
                          onClick={() => setShowAllQuick((v) => !v)}
                          className="mt-2 inline-flex items-center gap-1 text-label font-medium text-primary hover:underline"
                        >
                          {showAllQuick
                            ? tV2('quickShowLess')
                            : tV2('quickShowAll', { count: quickChannels.length })}
                          <ChevronDown
                            className={
                              'h-3.5 w-3.5 transition-transform' +
                              (showAllQuick ? ' rotate-180' : '')
                            }
                          />
                        </Button>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-3 @[720px]:grid-cols-2">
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
      </div>

      {/* Security notice */}
      <div className="flex items-start gap-1.5 text-size-caption text-muted-foreground">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <p>{t('securityNotice')}</p>
      </div>

      {/* Provider create/edit dialog */}
      {provDialogOpen ? (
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
      ) : null}

      {/* Model create/edit dialog */}
      {modelDialogOpen ? (
        <ModelFormDialog
          open={modelDialogOpen}
          provider={modelDialogProvider}
          model={editingModel}
          onClose={() => setModelDialogOpen(false)}
          onSaved={refreshAll}
        />
      ) : null}

      {/* Bulk import/export */}
      {bulkOpen ? (
        <BulkImportExportDialog open={bulkOpen} onClose={() => setBulkOpen(false)} />
      ) : null}

      {/* Cross-provider model compare */}
      {compareOpen ? (
        <CompareModelsDialog
          open={compareOpen}
          providers={allProviders}
          initialSelectedIds={compareSelectedIds}
          onClose={() => setCompareOpen(false)}
        />
      ) : null}

      {/* Copy model to other provider */}
      {copySource ? (
        <CopyModelDialog
          open={Boolean(copySource)}
          sourceProvider={copySource?.prov ?? null}
          sourceModel={copySource?.m ?? null}
          allProviders={allProviders}
          onClose={() => setCopySource(null)}
          onSaved={refreshAll}
        />
      ) : null}
    </Container>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
