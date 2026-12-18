// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import {
  Store,
  Plug,
  Loader2,
  FolderOpen,
  GitBranch,
  Globe,
  Database,
  BrainCircuit,
  Clock,
  Server,
  Trash2,
  Power,
  PowerOff,
  ShieldAlert,
  KeyRound,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

import {
  getMcpStore,
  installStoreServer,
  uninstallStoreServer,
  setStoreServerEnabled,
  listExternalServers,
  getMcpServerScore,
  type McpStoreEntry,
  type McpStoreResponse,
  type McpExternalServersResponse,
  type McpRegisteredServer,
  type McpScoreDetail,
} from '@ihui/api-client/endpoints/mcp'
import { clearMcpAuth } from '@ihui/api-client/endpoints/control-frames'
import { useAuthStore } from '@/stores/auth'
import { Badge } from '@/components/data'
import { Tooltip, TooltipProvider } from '@/components/feedback'
import { ReviewBadge, ScoringBadges } from '@/components/mcp/mcp-scoring-badges'
import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  Input,
  Label,
} from '@ihui/ui-react'
import { PageShell } from '@/components/common'

/** 按目录 key 映射 lucide 图标(无 icon 字段,前端静态映射) */
const KEY_ICON: Record<string, LucideIcon> = {
  filesystem: FolderOpen,
  git: GitBranch,
  fetch: Globe,
  memory: Database,
  'sequential-thinking': BrainCircuit,
  time: Clock,
  postgres: Database,
  github: GitBranch,
}

/**
 * MCP 商店页 — 2026-09-01 新增(P2-1 商店闭环 2026-09-02 升级)
 *
 * 定位:内置 MCP Server 目录(8 个),一键安装(官方 SDK stdio 热挂载,工具注入
 * 对话工具表,LLM 立即可调用)+ 卸载 / 启停 / 状态持久化(重启不丢)。
 * 接口:GET /api/mcp/store(目录 + 安装状态合并,一个接口渲染整页)
 *       + POST /api/mcp/store/install | /uninstall | /enable | /disable
 *       + GET /api/mcp/external/servers(手动注册的外部 Server,保留原有功能)
 *       (均经 next rewrites → ai-service 8803)。
 */
export default function McpStorePageClient() {
  const t = useTranslations('mcpStore')
  const queryClient = useQueryClient()
  /**
   * 当前登录主体 id(未取到主体时为 null)。只订阅 `user?.id` 这一个标量,
   * 与 providers/query-provider.tsx:52 同一读法:以 principalId 作为 queryKey 维度之一,隔离不同登录主体的连接器列表缓存。
   */
  const principalId = useAuthStore((s) => s.user?.id ?? null)

  // 商店合并列表(目录 + 安装状态,唯一数据源)
  // 键**不含主体**是有意为之:`GET /api/mcp/store` 的 handler 根本不收 user_id
  // (mcp.py:577 全站目录 + 全局安装记录),所以它不是按人取数的面。
  const {
    data: store,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['mcp-store', 'store'],
    queryFn: async (): Promise<McpStoreResponse> => {
      const r = await getMcpStore()
      if (!r.success || !r.data) throw new Error(r.error ?? 'load failed')
      return r.data
    },
  })

  /**
   * 已注册外部 Server 列表(手动注册通道,含连接状态)
   *
   * queryKey 必须含登录主体(2026-09-29 立):后端
   * `GET /api/mcp/external/servers` 已由 `require_request_user_id` +
   * `MCPClientManager.list_registered(user_id)`(唯一判据 `is_visible`,
   * mcp.py:354 / mcp_client.py:998)收窄成"自己注册的 + 部署级",条目含
   * name / transport / 连接状态 ⇒ 属个人配置数据。缓存是模块级单例
   * (lib/query-client.ts,staleTime 5min),键里不带主体时同一浏览器换账号会在
   * refetch 完成前把上一个账号的 Server 渲染给新账号。
   *
   * 与 `useConnectors()` 同一条口径:刻意**不用** `enabled: principal !== null`
   * 把请求关掉 —— 那会把本页永久停在 loading 态。
   * 无主体时请求照发,结果落 'anonymous' 这一格;跨账号的另一半由
   * 无主体时请求照发,结果落 'anonymous' 这一格;跨账号的另一半由
   * `providers/query-provider.tsx:52-59` 的"主体由有到无 ⇒ 清空缓存"补上。
   */
  const {
    data: registered,
    isLoading: registeredLoading,
    error: registeredError,
    refetch: refetchRegistered,
  } = useQuery({
    queryKey: ['mcp-store', 'registered', principalId ?? 'anonymous'],
    queryFn: async (): Promise<McpExternalServersResponse> => {
      const r = await listExternalServers()
      if (!r.success || !r.data) throw new Error(r.error ?? 'load failed')
      return r.data
    },
  })

  // 环境变量对话框状态:当前待安装条目 + 各 env 输入值
  const [envEntry, setEnvEntry] = React.useState<McpStoreEntry | null>(null)
  const [envValues, setEnvValues] = React.useState<Record<string, string>>({})
  const [installingKey, setInstallingKey] = React.useState<string | null>(null)
  const [actingName, setActingName] = React.useState<string | null>(null)

  // 高风险安装确认对话框状态(P1 1-4):待确认条目 + 暂存的 env + 评分完整明细
  const [riskEntry, setRiskEntry] = React.useState<McpStoreEntry | null>(null)
  const [riskEnv, setRiskEnv] = React.useState<Record<string, string>>({})
  const [riskDetail, setRiskDetail] = React.useState<McpScoreDetail | null>(null)
  const [riskLoading, setRiskLoading] = React.useState(false)

  /** 打开 env 对话框前初始化输入值 */
  const openEnvDialog = (entry: McpStoreEntry) => {
    setEnvEntry(entry)
    setEnvValues(Object.fromEntries(entry.env_required.map((k) => [k, ''])))
  }

  /**
   * 刷新商店列表 + 外部 Server 列表。
   * 外部 Server 那一行必须打在**含主体**的三段键上(与上面的 queryKey 同形):
   * 失效裸两段键在新键形态下什么都匹配不到,安装/卸载后界面会停在旧列表。
   */
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['mcp-store', 'store'] })
    void queryClient.invalidateQueries({
      queryKey: ['mcp-store', 'registered', principalId ?? 'anonymous'],
    })
  }

  /**
   * 打开高风险确认对话框(P1 1-4):拉取评分完整明细(risk_factors/recommendation),
   * 明细加载失败不阻塞确认 —— 对话框降级展示内联摘要的分数。
   */
  const openRiskDialog = async (entry: McpStoreEntry, env: Record<string, string>) => {
    setRiskEntry(entry)
    setRiskEnv(env)
    setRiskDetail(null)
    setRiskLoading(true)
    try {
      const r = await getMcpServerScore(entry.key)
      if (r.success && r.data) setRiskDetail(r.data)
    } catch {
      // 评分详情加载失败:对话框仍可确认(降级展示通用文案)
    } finally {
      setRiskLoading(false)
    }
  }

  /**
   * 统一的安装逻辑:409 已存在 / 409 高风险未确认 / 400 缺 env / 500 热挂载失败分别提示。
   * confirmRisk=true 表示用户已在风险确认对话框中明确同意,随请求传 confirm_risk。
   */
  const handleInstall = async (
    entry: McpStoreEntry,
    env: Record<string, string>,
    confirmRisk = false,
  ) => {
    if (installingKey) return
    // P1 1-4 高风险确认门:评分要求确认且用户尚未确认 → 先弹风险确认对话框
    if (!confirmRisk && entry.scoring?.confirm_required) {
      await openRiskDialog(entry, env)
      return
    }
    setInstallingKey(entry.key)
    try {
      const r = await installStoreServer(entry.key, {
        env,
        ...(confirmRisk ? { confirm_risk: true } : {}),
      })
      if (r.success) {
        toast.success(t('success', { name: r.data.name }))
        setEnvEntry(null)
        setRiskEntry(null)
        refresh()
      } else if (r.status === 409 && r.errorCode === 'RISK_CONFIRM_REQUIRED') {
        // 兜底:内联评分缺失/过期时,后端评分门拒绝 → 弹风险确认对话框
        await openRiskDialog(entry, env)
      } else if (r.status === 409) {
        toast.error(t('exists', { name: entry.server_name }))
      } else {
        toast.error(r.error ?? t('error'))
      }
    } catch {
      toast.error(t('error'))
    } finally {
      setInstallingKey(null)
    }
  }

  /** 风险确认对话框内"确认安装":带 confirm_risk=true 重试 */
  const handleRiskConfirm = async () => {
    if (!riskEntry || installingKey) return
    await handleInstall(riskEntry, riskEnv, true)
  }

  /** env 对话框内提交安装(校验必需 env 非空) */
  const handleEnvInstall = async () => {
    if (!envEntry) return
    const empty = envEntry.env_required.filter((k) => !envValues[k]?.trim())
    if (empty.length > 0) {
      toast.error(t('missingEnv', { env: empty.join(', ') }))
      return
    }
    await handleInstall(envEntry, envValues)
  }

  /** 启用 / 停用切换 */
  const handleToggleEnabled = async (entry: McpStoreEntry) => {
    if (actingName) return
    setActingName(entry.server_name)
    const enable = !entry.enabled
    try {
      const r = await setStoreServerEnabled(entry.server_name, enable)
      if (r.success) {
        toast.success(
          enable
            ? t('enableSuccess', { name: entry.name })
            : t('disableSuccess', { name: entry.name }),
        )
        refresh()
      } else {
        toast.error(r.error ?? t('actionFailed'))
      }
    } catch {
      toast.error(t('actionFailed'))
    } finally {
      setActingName(null)
    }
  }

  /** 卸载:关闭子进程 + 移除注入工具 + 删除持久化记录 */
  const handleUninstall = async (entry: McpStoreEntry) => {
    if (actingName) return
    setActingName(entry.server_name)
    try {
      const r = await uninstallStoreServer(entry.server_name)
      if (r.success) {
        toast.success(t('uninstallSuccess', { name: entry.name }))
        refresh()
      } else {
        toast.error(r.error ?? t('actionFailed'))
      }
    } catch {
      toast.error(t('actionFailed'))
    } finally {
      setActingName(null)
    }
  }

  /**
   * 控制帧 `mcp_clear_auth` —— 撤回**用户自授权**给某台外部 MCP Server 的 OAuth 凭据。
   *
   * 三条纪律(与竞品 `mcp_clear_auth` 帧的"按 serverName 逐台点名"语义对齐):
   * ① **逐台点名**,没有「一键全清」入口 —— 撤回是逐个第三方站点分别做的决定;
   * ② **失败必须给可见原因** —— 403(不是你的)/404(已不在)/服务端失败 三者说不同的
   *    话,不能一律弹「操作失败」;
   * ③ **不静默** —— 撤回后立刻重取列表,让「已未授权」这件事在 UI 上看得见。
   *
   * 口径边界(AGENTS §5「可清除的是业务元数据,不是授权凭据」):本端点清的是
   * **用户自己**给某个第三方站的 OAuth token,不碰 client_secret / 系统令牌 /
   * 其它 Server 的凭据 —— 那是 OAuth 服务端持有的东西,本进程根本拿不到。
   */
  const handleClearAuth = async (srv: McpRegisteredServer) => {
    if (actingName) return
    setActingName(srv.name)
    try {
      const r = await clearMcpAuth(srv.name)
      if (r.cleared) {
        toast.success(t('clearAuthSuccess', { name: srv.name }))
      } else if (r.reason === 'no_oauth') {
        // 这台压根没走 OAuth 通道 —— 不是错误,是「本来就没有可撤的授权」
        toast.success(t('clearAuthNoOauth', { name: srv.name }))
      } else {
        toast.error(r.error || r.reason || t('clearAuthFailed', { name: srv.name }))
      }
      // 撤回后重取列表:连接态可能已随之变化
      refresh()
    } catch (e) {
      toast.error(
        e instanceof Error && e.message ? e.message : t('clearAuthFailed', { name: srv.name }),
      )
    } finally {
      setActingName(null)
    }
  }

  const servers = store?.servers ?? []
  const registeredServers = registered?.servers ?? []

  return (
    <TooltipProvider>
      <PageShell className="mx-auto w-full max-w-6xl space-y-5">
        {/* 顶部:标题 + 统计 */}
        <header className="space-y-1">
          <div className="flex items-center gap-2">
            <Store className="h-6 w-6 text-primary" />
            <h1 className="page-title">{t('title')}</h1>
            {!isLoading && !error && (
              <Badge variant="primary">
                {t('count', { count: store?.count ?? servers.length })}
              </Badge>
            )}
          </div>
          <p className="text-label text-muted-foreground">{t('subtitle')}</p>
        </header>

        {/* 目录列表(含安装状态) */}
        {isLoading && (
          <div className="flex items-center justify-center gap-2 py-8 text-body text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{t('loading')}</span>
          </div>
        )}
        {error && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-stroke-danger-soft bg-destructive/10 p-3 text-body text-destructive">
            <span>{t('loadFailed')}</span>
            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              {t('retry')}
            </Button>
          </div>
        )}
        {!isLoading && !error && servers.length === 0 && (
          <div className="rounded-lg bg-card py-8 text-center text-body text-muted-foreground">
            {t('empty')}
          </div>
        )}
        {!isLoading && !error && servers.length > 0 && (
          <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
            {servers.map((entry) => (
              <DirectoryCard
                key={entry.key}
                entry={entry}
                installing={installingKey === entry.key}
                acting={actingName === entry.server_name}
                onInstall={
                  entry.env_required.length > 0
                    ? () => openEnvDialog(entry)
                    : () => void handleInstall(entry, {})
                }
                onToggleEnabled={() => void handleToggleEnabled(entry)}
                onUninstall={() => void handleUninstall(entry)}
              />
            ))}
          </div>
        )}

        {/* 已接入的外部工具（手动接入通道） */}
        <section className="space-y-3">
          <div className="flex items-center gap-1.5">
            <Server className="h-4 w-4 text-muted-foreground" />
            <h2 className="section-title-sm">{t('registeredTitle')}</h2>
            {registeredServers.length > 0 && (
              <Badge variant="default">{registeredServers.length}</Badge>
            )}
          </div>
          {registeredLoading ? (
            <div className="flex items-center justify-center gap-2 rounded-lg bg-card py-6 text-body text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{t('loading')}</span>
            </div>
          ) : registeredError ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-card px-3 py-4 text-body text-muted-foreground">
              <span>{t('registeredLoadFailed')}</span>
              <Button variant="outline" size="sm" onClick={() => void refetchRegistered()}>
                {t('retry')}
              </Button>
            </div>
          ) : registeredServers.length === 0 ? (
            <div className="rounded-lg bg-card py-6 text-center text-body text-muted-foreground">
              {t('registeredEmpty')}
            </div>
          ) : (
            <div className="space-y-2">
              {registeredServers.map((srv) => (
                <div
                  key={srv.name}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-card px-3 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <Plug className="h-4 w-4 shrink-0 text-primary" />
                    <span className="truncate text-body font-medium text-foreground">
                      {srv.name}
                    </span>
                    <span className="text-label text-muted-foreground">
                      {srv.transport === 'sse' ? t('transportRemote') : t('transportLocal')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={srv.connected ? 'success' : 'default'}>
                      {srv.connected ? t('connected') : t('disconnected')}
                    </Badge>
                    {/* 控制帧 `mcp_clear_auth`:撤回本台 Server 的用户自授权凭据(逐台点名) */}
                    <Tooltip content={t('clearAuthHint')}>
                      <span className="inline-flex">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void handleClearAuth(srv)}
                          disabled={actingName !== null}
                          data-testid={`mcp-clear-auth-${srv.name}`}
                        >
                          {actingName === srv.name ? (
                            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <KeyRound className="mr-1.5 h-3.5 w-3.5" />
                          )}
                          {t('clearAuth')}
                        </Button>
                      </span>
                    </Tooltip>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 环境变量输入对话框 */}
        <Dialog open={envEntry !== null} onOpenChange={(v) => !v && setEnvEntry(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{envEntry?.name}</DialogTitle>
              <DialogDescription>{t('envHint')}</DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              {envEntry?.env_required.map((key) => (
                <div key={key} className="space-y-1.5">
                  <Label
                    htmlFor={`mcp-env-${key}`}
                    className="text-label text-muted-foreground"
                  >
                    {t('requiredEnv')}：{key}
                  </Label>
                  <Input
                    id={`mcp-env-${key}`}
                    type="text"
                    value={envValues[key] ?? ''}
                    onChange={(e) => setEnvValues((prev) => ({ ...prev, [key]: e.target.value }))}
                    placeholder={t('envPlaceholder', { env: key })}
                    autoComplete="off"
                  />
                </div>
              ))}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setEnvEntry(null)}>
                {t('cancel')}
              </Button>
              <Button onClick={() => void handleEnvInstall()} disabled={installingKey !== null}>
                {installingKey ? (
                  <>
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    {t('installing')}
                  </>
                ) : (
                  t('submit')
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* 高风险安装确认对话框(P1 1-4:评分 high/critical 时安装前确认) */}
        <Dialog open={riskEntry !== null} onOpenChange={(v) => !v && setRiskEntry(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-destructive" />
                {t('riskConfirmTitle')}
              </DialogTitle>
              <DialogDescription>
                {t('riskConfirmDesc', {
                  name: riskEntry?.name ?? '',
                  score: riskDetail?.security.score ?? riskEntry?.scoring?.security_score ?? 0,
                })}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              {riskLoading && (
                <div className="flex items-center gap-2 text-body text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t('loading')}
                </div>
              )}
              {!riskLoading && (
                <ul className="space-y-1.5">
                  {(riskDetail?.risk_factors.length
                    ? riskDetail.risk_factors
                    : [t('riskGeneric')]
                  ).map((factor, i) => (
                    <li key={i} className="flex items-start gap-1.5 text-label text-foreground">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-red-500" />
                      {factor}
                    </li>
                  ))}
                </ul>
              )}
              {riskDetail?.recommendation && (
                <p className="rounded-md bg-muted px-2.5 py-2 text-label text-muted-foreground">
                  {t('riskRecommendation')}: {riskDetail.recommendation}
                </p>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setRiskEntry(null)}>
                {t('riskCancel')}
              </Button>
              <Button
                variant="outline"
                onClick={() => void handleRiskConfirm()}
                disabled={installingKey !== null || riskLoading}
                className="text-destructive hover:text-destructive"
              >
                {installingKey ? (
                  <>
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    {t('installing')}
                  </>
                ) : (
                  t('riskConfirmProceed')
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </PageShell>
    </TooltipProvider>
  )
}

/** 安装状态徽章:未安装 / 运行中 / 已停用 / 错误(停用但有 last_error) */
function StatusBadge({ entry }: { entry: McpStoreEntry }) {
  const t = useTranslations('mcpStore')
  if (!entry.installed) {
    return <Badge variant="default">{t('notInstalled')}</Badge>
  }
  if (entry.enabled) {
    return <Badge variant="success">{t('running')}</Badge>
  }
  if (entry.last_error) {
    return <Badge variant="danger">{t('statusError')}</Badge>
  }
  return <Badge variant="default">{t('stopped')}</Badge>
}

/**
 * P1 1-4 评分徽章与 P2-5 审核徽章已抽出为独立组件(Tooltip 提示完整分数):
 * @/components/mcp/mcp-scoring-badges(ScoringBadges / ReviewBadge)。
 */

/** 单个目录条目卡片:名称/状态徽章/描述/tool_count + 安装/启停/卸载按钮 */
function DirectoryCard({
  entry,
  installing,
  acting,
  onInstall,
  onToggleEnabled,
  onUninstall,
}: {
  entry: McpStoreEntry
  installing: boolean
  acting: boolean
  onInstall: () => void
  onToggleEnabled: () => void
  onUninstall: () => void
}) {
  const t = useTranslations('mcpStore')
  const Icon = KEY_ICON[entry.key] ?? Plug
  const needsEnv = entry.env_required.length > 0

  return (
    <div className="flex flex-col gap-2.5 ui-card rounded-lg border bg-card p-3 transition-colors hover:border-stroke-strong">
      <div className="flex items-start gap-2.5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="section-title-sm leading-tight text-foreground">{entry.name}</span>
            <Badge variant={entry.source === 'official' ? 'primary' : 'default'}>
              {entry.source === 'official' ? t('official') : t('community')}
            </Badge>
            <StatusBadge entry={entry} />
            {entry.scoring && (
              <ScoringBadges
                score={entry.scoring.score}
                grade={entry.scoring.grade}
                securityScore={entry.scoring.security_score}
                securityLevel={entry.scoring.security_level}
              />
            )}
            {entry.review_status && <ReviewBadge status={entry.review_status} />}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-size-caption text-muted-foreground">
            <span className="inline-flex items-center gap-0.5">
              <Plug className="h-3 w-3" />
              {entry.transport === 'sse' ? t('transportRemote') : t('transportLocal')}
            </span>
            {needsEnv && (
              <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-500">
                <Database className="h-3 w-3" />
                {t('envRequired')}：{entry.env_required.join('、')}
              </span>
            )}
            {entry.installed && (
              <span className="inline-flex items-center gap-0.5">
                <Server className="h-3 w-3" />
                {t('toolCount', { count: entry.tool_count })}
              </span>
            )}
          </div>
        </div>
      </div>
      <p className="line-clamp-2 text-label leading-relaxed text-muted-foreground">
        {entry.description}
      </p>
      {entry.last_error && (
        <p className="text-label text-destructive">
          {t('lastErrorText', { error: entry.last_error })}
        </p>
      )}
      <div className="mt-auto flex gap-2">
        {!entry.installed ? (
          <Button
            variant={needsEnv ? 'outline' : 'default'}
            onClick={onInstall}
            disabled={installing || acting || entry.review_status === 'rejected'}
            className="w-full"
          >
            {installing ? (
              <>
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                {t('installing')}
              </>
            ) : (
              <>
                <Store className="mr-1.5 h-3.5 w-3.5" />
                {needsEnv ? t('registerWithEnv') : t('install')}
              </>
            )}
          </Button>
        ) : (
          <>
            <Button
              variant="outline"
              onClick={onToggleEnabled}
              disabled={acting}
              className="flex-1"
            >
              {acting ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : entry.enabled ? (
                <>
                  <PowerOff className="mr-1.5 h-3.5 w-3.5" />
                  {t('disable')}
                </>
              ) : (
                <>
                  <Power className="mr-1.5 h-3.5 w-3.5" />
                  {t('enable')}
                </>
              )}
            </Button>
            <Button
              variant="outline"
              onClick={onUninstall}
              disabled={acting}
              className="flex-1 text-destructive hover:text-destructive"
            >
              <Trash2 className="mr-1.5 h-3.5 w-3.5" />
              {t('uninstall')}
            </Button>
          </>
        )}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
