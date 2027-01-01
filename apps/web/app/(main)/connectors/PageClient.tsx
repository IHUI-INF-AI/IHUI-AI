// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'
import { Library, Plug, Plus, Settings2 } from 'lucide-react'

import {
  getConnectorCatalog,
  getConnectors,
  type ConnectorListResponse,
} from '@ihui/api-client/endpoints/connectors'
import { useAuthStore } from '@/stores/auth'
import { AuthGatePrompt, PageShell } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog'
import { Badge } from '@/components/data'
import { TapTarget, Loading, Button } from '@ihui/ui-react'

import { ConnectorCard } from '@/components/connectors/connector-card'
import { useConnectorActions } from '@/components/connectors/use-connector-actions'

/** 已登录才展示的各平台接入区块与覆盖面板按需分包，连接器首屏只下载连接器列表。 */
const ManagedQuickSection = dynamic(
  () => import('@/components/connectors/managed-quick-section').then((m) => m.ManagedQuickSection),
  { loading: () => null },
)
const WecomRobotSection = dynamic(
  () => import('@/components/connectors/wecom-robot-section').then((m) => m.WecomRobotSection),
  { loading: () => null },
)
const WechatHubSection = dynamic(
  () => import('@/components/connectors/wechat-hub-section').then((m) => m.WechatHubSection),
  { loading: () => null },
)
const WechatMasterConnectSection = dynamic(
  () =>
    import('@/components/connectors/wechat-master-connect-section').then(
      (m) => m.WechatMasterConnectSection,
    ),
  { loading: () => null },
)
const PersonalWechatSecretaryCard = dynamic(
  () =>
    import('@/components/connectors/personal-wechat-secretary-card').then(
      (m) => m.PersonalWechatSecretaryCard,
    ),
  { loading: () => null },
)
const MasterReportingCard = dynamic(
  () => import('@/components/wechat-hub/master-reporting-card').then((m) => m.default),
  { loading: () => null },
)
const CoveragePanel = dynamic(
  () => import('@/components/connectors/coverage/coverage-panel').then((m) => m.CoveragePanel),
  { loading: () => null },
)

/** 连接器配置/调用弹窗仅在打开时渲染:按需拆包,连接器首屏不再下载两套重表单。 */
const ConnectorConfigDialog = dynamic(
  () =>
    import('@/components/connectors/connector-config-dialog').then((m) => m.ConnectorConfigDialog),
  { loading: () => null },
)
const ConnectorInvokeDialog = dynamic(
  () =>
    import('@/components/connectors/connector-invoke-dialog').then((m) => m.ConnectorInvokeDialog),
  { loading: () => null },
)

/**
 * 连接器接入中心。
 *
 * 上半部分:预置平台一键接入(托管凭据)+ 平台 API 目录覆盖探测;
 * 下半部分:已配置连接器列表(调用 / 同步 / 自检 / 编辑 / 删除)。
 */
export default function ConnectorsPageClient() {
  const t = useTranslations('connectors')
  const tGate = useTranslations('chatHistory')
  const { allow } = useAuthGate()
  const queryClient = useQueryClient()
  const principalId = useAuthStore((s) => s.user?.id ?? null)

  const {
    data: list,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['connectors', 'list', principalId ?? 'anonymous'],
    enabled: allow,
    queryFn: async (): Promise<ConnectorListResponse> => {
      const r = await getConnectors()
      if (!r.success || !r.data) throw new Error(r.error ?? 'load failed')
      return r.data
    },
  })

  const { data: catalog } = useQuery({
    queryKey: ['connectors', 'catalog'],
    enabled: allow,
    staleTime: 30 * 60 * 1000,
    queryFn: async () => {
      const r = await getConnectorCatalog()
      if (!r.success || !r.data) throw new Error(r.error ?? 'load failed')
      return r.data
    },
  })

  const refresh = () => {
    void queryClient.invalidateQueries({
      queryKey: ['connectors', 'list', principalId ?? 'anonymous'],
    })
    void queryClient.invalidateQueries({ queryKey: ['connectors', 'coverage'] })
  }

  const actions = useConnectorActions(refresh)

  const connectors = list?.connectors ?? []
  const quickTemplates = (catalog?.templates ?? []).filter((item) => item.type !== 'yuque')
  const managedByType = new Map(connectors.map((item) => [item.type, item]))

  return (
    <PageShell className="mx-auto w-full max-w-6xl space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Library className="h-6 w-6 text-primary" />
            <h1 className="page-title">{t('title')}</h1>
            {allow && !isLoading && !error && (
              <Badge variant="primary">
                {t('count', { count: list?.count ?? connectors.length })}
              </Badge>
            )}
          </div>
          <p className="text-label text-muted-foreground">{t('subtitle')}</p>
        </div>
        <Button variant="outline" onClick={actions.openCreate}>
          <Settings2 className="mr-1.5 h-3.5 w-3.5" />
          {t('advancedAdd')}
        </Button>
      </header>

      {allow && quickTemplates.length > 0 && (
        <ManagedQuickSection
          templates={quickTemplates}
          installed={managedByType}
          connectingType={actions.connectingType}
          onConnect={(type, label) => void actions.handleManagedConnect(type, label)}
          onInvoke={(entry) => actions.setInvokeTarget(entry)}
          onUserAuthorize={(type) => void actions.handleUserAuthorize(type)}
        />
      )}

      {allow && <WecomRobotSection />}

      {allow && <WechatMasterConnectSection />}

      {allow && <WechatHubSection />}

      {allow && <PersonalWechatSecretaryCard />}

      {allow && <MasterReportingCard />}

      {allow && <CoveragePanel connectors={connectors} onRefresh={refresh} />}

      {allow && catalog?.unsupported?.length ? (
        <div className="space-y-1 rounded-lg bg-muted-soft p-3">
          <p className="text-label font-medium">{t('unsupportedTitle')}</p>
          {catalog.unsupported.map((item) => (
            <p key={item.type} className="text-label text-muted-foreground">
              {item.label}:{item.reason}
            </p>
          ))}
        </div>
      ) : null}

      {!allow ? (
        <AuthGatePrompt message={tGate('loginRequired')} />
      ) : (
        isLoading && (
          <div className="flex items-center justify-center gap-2 py-8 text-body text-muted-foreground">
            <Loading iconOnly size="md" className="h-4 w-4" />
            <span>{t('loading')}</span>
          </div>
        )
      )}

      {allow && error && (
        <div className="rounded-md bg-destructive-soft p-3 text-body text-destructive">
          {t('loadFailed')}
        </div>
      )}

      {allow && !isLoading && !error && connectors.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-lg bg-card py-12 text-center">
          <Plug className="h-8 w-8 text-muted-foreground" />
          <p className="text-body text-muted-foreground">{t('empty')}</p>
          <Button variant="outline" onClick={actions.openCreate}>
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            {t('add')}
          </Button>
        </div>
      )}

      {allow && !isLoading && !error && connectors.length > 0 && (
        <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2">
          {connectors.map((entry) => (
            <ConnectorCard
              key={entry.key}
              entry={entry}
              syncing={actions.syncingKey === entry.key}
              checking={actions.checkingKey === entry.key}
              reading={actions.readingKey}
              items={actions.syncItems[entry.key] ?? entry.sync_items ?? []}
              onToggle={(enabled) => void actions.handleToggle(entry, enabled)}
              onSync={() => void actions.handleSync(entry)}
              onCheck={() => void actions.handleCheck(entry)}
              onInvoke={() => actions.setInvokeTarget(entry)}
              onEdit={() => actions.openEdit(entry)}
              onRead={(item) => void actions.handleFetchDoc(entry, item)}
              onDelete={() => actions.setDeleteTarget(entry)}
            />
          ))}
        </div>
      )}

      {actions.configOpen ? (
        <ConnectorConfigDialog
          open={actions.configOpen}
          onOpenChange={actions.setConfigOpen}
          editing={actions.editing}
          catalog={catalog}
          saving={actions.saving}
          onSubmit={(input) => void actions.handleSave(input)}
        />
      ) : null}

      {actions.invokeTarget !== null ? (
        <ConnectorInvokeDialog
          entry={actions.invokeTarget}
          open={actions.invokeTarget !== null}
          onOpenChange={(v) => !v && actions.setInvokeTarget(null)}
        />
      ) : null}

      {actions.docDialog && (
        // 2026-11-28:z-50 → z-modal(低于 AI 面板 z-sticky=990 会被盖住),并对齐项目手搓 dialog
        // 惯例(hooks-manager 同形):role/aria-modal + 遮罩点击关闭
        // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- 模态遮罩点击外部关闭;键盘用户通过关闭按钮提供等价交互
        <TapTarget asChild><div
          role="dialog"
          aria-modal="true"
          aria-label={actions.docDialog.title}
          className="fixed inset-0 z-modal flex items-center justify-center bg-background/80 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) actions.setDocDialog(null)
          }}
        >
          <div className="max-h-full w-full max-w-2xl overflow-auto rounded-lg bg-card p-4 shadow-elevation-lg">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 className="section-title-sm">{actions.docDialog.title}</h2>
              <Button variant="outline" size="sm" onClick={() => actions.setDocDialog(null)}>
                {t('cancel')}
              </Button>
            </div>
            {actions.docDialog.truncated && (
              <p className="mb-2 text-size-caption text-muted-foreground">
                {t('truncatedHint', { chars: actions.docDialog.content.length })}
              </p>
            )}
            <pre className="whitespace-pre-wrap rounded-md border border-line-container bg-muted-soft p-3 text-label leading-relaxed">
              {actions.docDialog.content}
            </pre>
          </div>
        </div></TapTarget>
      )}

      <ConfirmDialog
        open={actions.deleteTarget !== null}
        title={t('deleteConfirmTitle')}
        description={t('deleteConfirmDesc', { name: actions.deleteTarget?.name ?? '' })}
        confirmText={t('delete')}
        cancelText={t('cancel')}
        variant="destructive"
        onConfirm={() => void actions.handleDelete()}
        onCancel={() => actions.setDeleteTarget(null)}
      />
    </PageShell>
  )
}
