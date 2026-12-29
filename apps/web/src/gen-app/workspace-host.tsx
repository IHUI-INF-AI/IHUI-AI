// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 生成式应用工作区宿主：固定壳之内的可替换工作区、最多 5 标签、全屏、真实路由。
//
// 生成应用皮肤域宿主壳：按钮统一走共享 Button 的 bare + auto，弹性编排、全屏浮层定位与字重继承由 className 保留。

'use client'

import { ChevronDown, ExternalLink, Maximize2, Minimize2 } from '@/components/icons/lucide-safe'
import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { usePathname, useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  ArrowLeft,
  Database,
  LayoutGrid,
  Lock,
  Plus,
  RefreshCw,
  Rocket,
  Settings2,
  X,
} from 'lucide-react'

import type { GenAppSpec } from '@ihui/shared/gen-app'
import { cn } from '@/lib/utils'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'
import { TOOLTIP_HOVER_MOTION_CLASS, TOOLTIP_SURFACE_CLASS } from '@ihui/ui-react/tooltip'
import { Loading, ShareButton } from '@ihui/ui-react'
import { shareOnWeb } from '@/lib/share'
import { SITE_ORIGIN } from '@/lib/site-origin'
import { AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import type { GenAppApiCollection, GenAppDetail, GenAppPublicPayload } from './types'
import { getGenApp, getPublicGenApp, listCollections } from './client'
import { AppRenderer, AppNotFound } from './app-renderer'
import { AppSettings } from './settings'
import { AppDataManager } from './data-manager'
import { parseGenAppPath, genAppHref } from './routes'
import { GEN_APP_MAX_TABS, useGenAppWorkspace, type GenAppTab } from './workspace-store'
import { NativeSelect, Button } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'

const WORKSPACE_FULLSCREEN_OVERLAY_ID = 'gen-app-workspace-fullscreen'

function tabHref(tab: GenAppTab): string {
  if (tab.mode === 'edit' && tab.appId) {
    return tab.pagePath ? `/apps/${tab.appId}/${tab.pagePath}` : `/apps/${tab.appId}`
  }
  if (tab.code) {
    return tab.pagePath ? `/s/${tab.code}/${tab.pagePath}` : `/s/${tab.code}`
  }
  return '/app-square'
}

function fallbackTabTarget(tab: GenAppTab | null): string {
  if (!tab) return '/app-square'
  return tabHref(tab)
}

function normalizeCollections(
  spec: GenAppSpec,
  remote: GenAppApiCollection[] | null,
): GenAppApiCollection[] {
  if (remote && remote.length > 0) return remote
  return spec.collections.map((collection) => ({
    id: collection.key,
    tenantId: '',
    appId: '',
    key: collection.key,
    name: collection.name,
    description: collection.description,
    schema: { fields: collection.fields },
    indexes: collection.indexes,
    version: 1,
    createdAt: '',
    updatedAt: '',
  }))
}

function PublicPayloadToDetail(payload: GenAppPublicPayload): GenAppDetail {
  return {
    id: payload.app.id,
    name: payload.app.name,
    slug: payload.app.slug,
    shortCode: payload.app.shortCode,
    description: payload.app.description,
    icon: payload.app.icon,
    cover: payload.app.cover,
    status: 'published',
    spec: payload.app.spec,
    publishedSpec: payload.app.spec,
    version: payload.app.publishedVersion,
    publishedVersion: payload.app.publishedVersion,
    pageCount: payload.app.spec.pages.length,
    collectionCount: payload.app.spec.collections.length,
    publishedAt: payload.app.publishedAt,
  }
}

export function GenAppWorkspaceHost() {
  const t = useTranslations('genAppWorkspace')
  const ts = useTranslations('share')
  const pathname = usePathname()
  const router = useRouter()
  const { ready, allow } = useAuthGate()
  const route = React.useMemo(() => parseGenAppPath(pathname ?? ''), [pathname])
  const scrollRef = React.useRef<HTMLDivElement | null>(null)
  // 全局壳里服务端不知道登录态；先不在 SSR 画 AuthGate，挂载后再接管，避免 hydration 图标/布局抖变。
  const [mounted, setMounted] = React.useState(false)
  React.useEffect(() => setMounted(true), [])

  // 切页/切标签/进设置或数据页时回到工作区顶部：两个应用页面的滚动位置不能互相继承。
  React.useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0, left: 0 })
  }, [route?.mode, route?.appId, route?.code, route?.pagePath, route?.section])

  const [app, setApp] = React.useState<GenAppDetail | null>(null)
  const [collections, setCollections] = React.useState<GenAppApiCollection[]>([])
  const [role, setRole] = React.useState<'owner' | 'data_manager' | 'visitor'>('owner')
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [copied, setCopied] = React.useState(false)
  const [refreshKey, setRefreshKey] = React.useState(0)

  const tabs = useGenAppWorkspace((state) => state.tabs)
  const activeKey = useGenAppWorkspace((state) => state.activeKey)
  const limitOpen = useGenAppWorkspace((state) => state.limitOpen)
  const registerTab = useGenAppWorkspace((state) => state.registerTab)
  const activateTab = useGenAppWorkspace((state) => state.activateTab)
  const closeTab = useGenAppWorkspace((state) => state.closeTab)
  const setFullscreen = useGenAppWorkspace((state) => state.setFullscreen)
  const setLimitOpen = useGenAppWorkspace((state) => state.setLimitOpen)
  const activeTab = tabs.find((tab) => tab.key === activeKey) ?? null
  const routeKey = route ? `${route.mode}:${route.appId ?? route.code ?? ''}` : null
  const isFullscreen = Boolean(activeTab?.fullscreen && activeTab.key === routeKey)

  const load = React.useCallback(async () => {
    if (!route) {
      setLoading(false)
      setApp(null)
      setError(null)
      return
    }
    setLoading(true)
    setError(null)
    try {
      if (route.mode === 'edit') {
        const detail = await getGenApp(route.appId!)
        setApp(detail)
        setRole('owner')
        try {
          setCollections(await listCollections(detail.id))
        } catch {
          setCollections(normalizeCollections(detail.spec, null))
        }
      } else {
        const payload = await getPublicGenApp(route.code!)
        const detail = PublicPayloadToDetail(payload)
        setApp(detail)
        setRole(payload.viewer.role)
        setCollections(normalizeCollections(detail.spec, payload.collections))
      }
    } catch (err) {
      setApp(null)
      setError(toFriendlyOr(err, t('appLoadFailed')))
      setCollections([])
    } finally {
      setLoading(false)
    }
  }, [route])

  React.useEffect(() => {
    if (!ready) return
    if (!allow) {
      setLoading(false)
      return
    }
    void load()
  }, [allow, load, ready, refreshKey])

  React.useEffect(() => {
    if (!route || !app) return
    const input = {
      mode: route.mode,
      appId: route.appId,
      code: route.mode === 'public' ? app.shortCode : undefined,
      title: app.name,
      shortCode: app.shortCode,
      pagePath: route.pagePath,
    }
    const result = registerTab(input)
    if (result.ok) activateTab(result.key)
  }, [activateTab, app, registerTab, route])

  React.useEffect(() => {
    if (!isFullscreen) {
      delete document.documentElement.dataset.workspaceFullscreen
      return
    }
    document.documentElement.dataset.workspaceFullscreen = 'true'
    pushOverlay(WORKSPACE_FULLSCREEN_OVERLAY_ID)
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      // 全屏工作区是最外层浮层:上层 Dialog/Sheet 已入栈时,这一次 Esc 归它们。
      if (!isTopOverlay(WORKSPACE_FULLSCREEN_OVERLAY_ID)) return
      if (activeTab) setFullscreen(activeTab.key, false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      popOverlay(WORKSPACE_FULLSCREEN_OVERLAY_ID)
      delete document.documentElement.dataset.workspaceFullscreen
    }
  }, [activeTab, isFullscreen, setFullscreen])

  const refresh = React.useCallback(() => {
    setRefreshKey((key) => key + 1)
  }, [])

  const shareApp = React.useCallback(async () => {
    if (!app) return
    const url = `${SITE_ORIGIN}/s/${app.shortCode}`
    const outcome = await shareOnWeb(
      { title: app.name, url },
      { copiedMessage: t('copied'), failedMessage: ts('failed') },
    )
    if (outcome === 'copied') {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    }
  }, [app, t, ts])

  if (!mounted) {
    return null
  }
  if (!route) {
    return null
  }
  if (!ready) {
    return (
      <div className="font-[weight:inherit] flex min-h-[60vh] items-center justify-center gap-2 text-body text-slate-500">
        <Loading iconOnly size="md" className="h-4 w-4" />
        {t('loadingAuth')}
      </div>
    )
  }
  if (!allow) {
    return <AuthGatePrompt message={t('loginToOpen')} className="min-h-[60vh]" />
  }
  if (loading) {
    return (
      <div className="font-[weight:inherit] flex min-h-[60vh] flex-col items-center justify-center gap-3 text-body text-slate-500">
        <Loading iconOnly size="md" className="h-5 w-5" />
        {t('openingWorkspace')}
      </div>
    )
  }
  if (error || !app) {
    return (
      <div className="p-6">
        <AppNotFound message={error || t('appNotFound')} />
        <div className="mt-4 flex justify-center gap-2">
          <Button
            variant="bare"
            size="auto"
            type="button"
            onClick={() => void load()}
            className="font-[weight:inherit] inline-flex items-center gap-2 rounded-xl border border-line-container bg-white px-4 py-2 text-body text-slate-700"
          >
            <RefreshCw className="h-4 w-4" />
            {t('retry')}
          </Button>
          <Link
            href="/app-square"
            className="font-[weight:inherit] inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-body text-white"
          >
            {t('createAppSquare')}
          </Link>
        </div>
      </div>
    )
  }

  const currentTabKey = `${route.mode}:${route.appId ?? route.code ?? ''}`
  const tabPages = app.spec.pages
  const currentPage =
    tabPages.find(
      (page) => page.path.replace(/^\/+|\/+$/g, '') === route.pagePath.replace(/^\/+|\/+$/g, ''),
    ) ?? tabPages[0]
  const baseHref = genAppHref(route.mode, route.mode === 'edit' ? app.id : app.shortCode)

  const closeTabAndNavigate = (key: string) => {
    const next = closeTab(key)
    const nextTabs = useGenAppWorkspace.getState().tabs
    const target = nextTabs.find((tab) => tab.key === next) ?? null
    if (target) router.push(tabHref(target))
    else router.push(fallbackTabTarget(nextTabs[nextTabs.length - 1] ?? null))
  }

  const closeForLimit = (key: string) => {
    closeTab(key)
    setLimitOpen(false)
    const input = {
      mode: route.mode,
      appId: route.appId,
      code: route.mode === 'public' ? app.shortCode : undefined,
      title: app.name,
      shortCode: app.shortCode,
      pagePath: route.pagePath,
    }
    registerTab(input)
  }

  return (
    <div className="relative flex h-full min-h-0 flex-col bg-slate-100">
      {/* 全屏退出热区层级取 z-sticky(990)：工作区是封闭画框后卡片内层级只在卡片内比较，
          且必须低于工作区文件预览(z-overlay 1000)，否则预览打开时热区会压在预览上(原 9999)。 */}
      {isFullscreen && (
        <Button
          variant="bare"
          size="auto"
          type="button"
          aria-label={t('exitFullscreen')}
          onClick={() => activeTab && setFullscreen(activeTab.key, false)}
          className="font-[weight:inherit] text-inherit group fixed inset-x-0 top-0 z-sticky flex h-2 items-center justify-center rounded-none bg-transparent hover:h-9 hover:bg-slate-950/85 [&_svg]:size-3"
        >
          <span
            className={cn(
              // 退出全屏提示:直接复用全站 Tooltip 表面与悬浮动效,不再自带暗色皮肤。
              'pointer-events-none inline-flex translate-y-1 scale-95 items-center gap-1.5 opacity-0 group-hover:translate-y-0 group-hover:scale-100 group-hover:opacity-100',
              TOOLTIP_HOVER_MOTION_CLASS,
              TOOLTIP_SURFACE_CLASS,
            )}
          >
            <Minimize2 className="h-3 w-3" />
            {t('exitFullscreenEsc')}
          </span>
        </Button>
      )}

      <div className="flex h-10 shrink-0 items-center gap-1 bg-white px-2">
        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
          {tabs.map((tab) => {
            const active = tab.key === currentTabKey
            return (
              <div
                key={tab.key}
                className={cn(
                  'font-[weight:inherit] group inline-flex max-w-[220px] shrink-0 items-center gap-1 rounded-t-lg border border-line-container border-b-0 px-2.5 py-1.5 text-label transition',
                  active
                    ? 'border-line-container bg-slate-50 text-slate-900'
                    : 'border-transparent text-slate-500 hover:bg-slate-50',
                )}
              >
                <Button
                  variant="bare"
                  size="auto"
                  type="button"
                  onClick={() => router.push(tabHref(tab))}
                  className="text-inherit inline-flex min-w-0 items-center gap-1.5 [&_svg]:size-3.5"
                >
                  {tab.mode === 'public' ? (
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <LayoutGrid className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span className="truncate">{tab.title}</span>
                  {tab.mode === 'public' && (
                    <span className="rounded-md bg-slate-200 px-1 text-size-badge text-slate-500">
                      {t('publicLabel')}
                    </span>
                  )}
                </Button>
                <Button
                  variant="bare"
                  size="icon-3xs"
                  type="button"
                  aria-label={t('closeTab')}
                  onClick={() => closeTabAndNavigate(tab.key)}
                  className="opacity-40 hover:bg-slate-200 hover:opacity-100"
                >
                  <X className="h-3 w-3" />
                </Button>
              </div>
            )
          })}
          <Tooltip content={t('maxTabsTitle', { max: GEN_APP_MAX_TABS })}>
            <span
              className={cn(
                'ml-1 inline-flex shrink-0 items-center gap-1 text-size-caption',
                tabs.length >= GEN_APP_MAX_TABS ? 'text-amber-600' : 'text-slate-400',
              )}
            >
              <Lock className="h-3 w-3" />
              {tabs.length}/{GEN_APP_MAX_TABS}
            </span>
          </Tooltip>
        </div>
        <Button
          variant="bare"
          size="auto"
          type="button"
          onClick={() => router.push('/app-square')}
          className="font-[weight:inherit] inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-label text-slate-500 hover:bg-slate-50 hover:text-slate-900 [&_svg]:size-3.5"
        >
          <Plus className="h-3.5 w-3.5" />
          {t('square')}
        </Button>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2 bg-white px-3 py-2">
        <Link
          href="/app-square"
          className="font-[weight:inherit] inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-label text-slate-400 hover:text-slate-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {t('workspace')}
        </Link>
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900 text-label font-bold text-white">
            A
          </span>
          <span className="max-w-[240px] truncate section-title-sm text-slate-900">{app.name}</span>
          <span
            className={cn(
              'rounded-md border border-line-container px-2 py-0.5 text-size-badge font-medium',
              app.status === 'published'
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-amber-50 text-amber-700',
            )}
          >
            {app.status === 'published'
              ? t('publishedVersion', { version: app.publishedVersion })
              : t('draft')}
          </span>
        </div>

        {tabPages.length > 1 && (
          <div className="relative">
            <NativeSelect
              value={currentPage?.path ?? ''}
              onChange={(event) =>
                router.push(
                  genAppHref(
                    route.mode,
                    route.mode === 'edit' ? app.id : app.shortCode,
                    event.target.value,
                  ),
                )
              }
              className="font-[weight:inherit] appearance-none rounded-md border border-line-container bg-white py-1.5 pl-3 pr-8 text-label text-slate-700 outline-none"
            >
              {tabPages.map((page) => (
                <option key={page.id} value={page.path}>
                  {page.title}
                </option>
              ))}
            </NativeSelect>
            <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          </div>
        )}

        <div className="ml-auto flex flex-wrap items-center gap-1">
          {route.mode === 'edit' && (
            <>
              <Button
                variant="bare"
                size="auto"
                type="button"
                onClick={() => router.push(`/apps/${app.id}/settings`)}
                className="font-[weight:inherit] inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-label text-slate-500 hover:bg-slate-50 hover:text-slate-900 [&_svg]:size-3.5"
              >
                <Settings2 className="h-3.5 w-3.5" />
                {t('settings')}
              </Button>
              <Button
                variant="bare"
                size="auto"
                type="button"
                onClick={() =>
                  router.push(`/apps/${app.id}/data/${app.spec.collections[0]?.key ?? ''}`)
                }
                className="font-[weight:inherit] inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-label text-slate-500 hover:bg-slate-50 hover:text-slate-900 [&_svg]:size-3.5"
              >
                <Database className="h-3.5 w-3.5" />
                {t('data')}
              </Button>
              <Button
                variant="bare"
                size="auto"
                type="button"
                onClick={() => router.push(`/apps/${app.id}/settings`)}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-label font-medium text-white hover:bg-slate-800 [&_svg]:size-3.5"
              >
                <Rocket className="h-3.5 w-3.5" />
                {t('publish')}
              </Button>
            </>
          )}
          <ShareButton
            label={copied ? t('copied') : t('share')}
            variant="outline"
            size="sm"
            iconClassName="h-3.5 w-3.5"
            onClick={() => void shareApp()}
            className="font-[weight:inherit] inline-flex h-auto items-center gap-1 rounded-lg border-line-container px-2.5 py-1.5 text-label text-slate-600 hover:bg-slate-50"
          />
          <Tooltip content={isFullscreen ? t('exitFullscreen') : t('fullscreen')}>
            <Button
              variant="bare"
              size="icon-2xs"
              type="button"
              onClick={() => activeTab && setFullscreen(activeTab.key, !activeTab.fullscreen)}
              aria-label={isFullscreen ? t('exitFullscreen') : t('fullscreen')}
              className="rounded-md border border-line-container text-slate-600 hover:bg-slate-50"
            >
              {isFullscreen ? <Minimize2 /> : <Maximize2 />}
            </Button>
          </Tooltip>
        </div>
      </div>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {route.section === 'settings' && <AppSettings app={app} onRefresh={refresh} />}
        {route.section === 'data' && route.collectionKey && (
          <AppDataManager
            app={app}
            collectionKey={route.collectionKey}
            onBack={() => router.push(baseHref)}
          />
        )}
        {route.section === 'app' && (
          <AppRenderer
            app={app}
            mode={route.mode}
            role={role}
            collections={collections}
            pagePath={route.pagePath}
          />
        )}
      </div>

      {limitOpen && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-elevation-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {t('maxTabsTitle', { max: GEN_APP_MAX_TABS })}
                </h2>
                <p className="font-[weight:inherit] mt-1 text-body text-slate-500">
                  {t('maxTabsBody')}
                </p>
              </div>
              <Button
                variant="bare"
                size="icon-3xs"
                aria-label="关闭标签页上限提示"
                type="button"
                onClick={() => setLimitOpen(false)}
                className="text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="mt-4 space-y-2">
              {tabs.map((tab) => (
                <div
                  key={tab.key}
                  className="font-[weight:inherit] flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-body"
                >
                  <span className="truncate text-slate-700">{tab.title}</span>
                  <Button
                    variant="bare"
                    size="auto"
                    type="button"
                    onClick={() => closeForLimit(tab.key)}
                    className="font-[weight:inherit] shrink-0 rounded-md bg-rose-50 px-2.5 py-1 text-label text-rose-700"
                  >
                    {t('close')}
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
