// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 应用设置：发布、版本、页面、集合、协作者、通知、外网请求、AI 生成。
//
// 生成应用皮肤域：按钮统一走共享 Button 的 bare + auto，应用品牌色（--gen-primary）与生成器文档档位
// 由 className 保留；不再为每个生成应用另起原生按钮实现。

'use client'

import { ExternalLink } from '@/components/icons/lucide-safe'
import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import {
  BarChart3,
  Bell,
  Check,
  CircleAlert,
  Code2,
  Database,
  FileClock,
  Globe2,
  Plus,
  RefreshCw,
  Rocket,
  Settings2,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react'

import type { GenAppAnalytics, GenAppDetail } from './types'
import type {
  GenAppExternalRequestItem,
  GenAppNotificationItem,
  GenAppNotifyConfigItem,
  GenAppPermissionItem,
  GenAppVersionItem,
} from './types'
import {
  compileCodeBlock,
  decideExternal,
  generateGenApp,
  getGenAppAnalytics,
  listCodeBlocks,
  listExternalRequests,
  listNotifications,
  listNotifyConfigs,
  listPermissions,
  listVersions,
  publishGenApp,
  removePermission,
  rollbackGenApp,
  saveCodeBlock,
  setNotifyConfig,
  setPermission,
  updateGenApp,
} from './client'
import { cn } from '@/lib/utils'
import { formatDateTimeWithSeconds } from '@/lib/format'
import { Button, Loading, TapTarget, Textarea, NativeSelect, Input, StatusPill } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { IconDeleteButton } from '@/components/common/row-delete-button'

type TabKey =
  | 'basic'
  | 'pages'
  | 'data'
  | 'analytics'
  | 'permissions'
  | 'notify'
  | 'versions'
  | 'network'
  | 'code'

type NotifyDraft = {
  to: string
  provider: 'dingtalk' | 'feishu' | 'wechat'
  url: string
  secret: string
}

const EMPTY_NOTIFY_DRAFT: NotifyDraft = { to: '', provider: 'dingtalk', url: '', secret: '' }

function notifyKey(role: string, channel: string): string {
  return `${role}:${channel}`
}

function draftFromConfig(config: Record<string, unknown> | undefined): NotifyDraft {
  const provider = config?.provider
  return {
    to:
      typeof config?.to === 'string'
        ? config.to
        : Array.isArray(config?.to)
          ? config.to.join(',')
          : '',
    provider: provider === 'feishu' || provider === 'wechat' ? provider : 'dingtalk',
    url:
      typeof config?.url === 'string'
        ? config.url
        : typeof config?.webhookUrl === 'string'
          ? config.webhookUrl
          : '',
    secret: typeof config?.secret === 'string' ? config.secret : '',
  }
}

function draftToConfig(channel: string, draft: NotifyDraft): Record<string, unknown> {
  if (channel === 'email' || channel === 'sms') {
    return draft.to.trim() ? { to: draft.to.trim() } : {}
  }
  if (channel === 'im') {
    return {
      provider: draft.provider,
      url: draft.url.trim(),
      ...(draft.secret.trim() ? { secret: draft.secret.trim() } : {}),
    }
  }
  return {}
}

const TABS: Array<{ key: TabKey; label: string; icon: React.ReactNode }> = [
  { key: 'basic', label: '基本', icon: <Settings2 className="h-4 w-4" /> },
  { key: 'pages', label: '页面', icon: <ExternalLink className="h-4 w-4" /> },
  { key: 'data', label: '数据', icon: <Database className="h-4 w-4" /> },
  { key: 'analytics', label: '分析', icon: <BarChart3 className="h-4 w-4" /> },
  { key: 'code', label: '代码', icon: <Code2 className="h-4 w-4" /> },
  { key: 'permissions', label: '权限', icon: <Users className="h-4 w-4" /> },
  { key: 'notify', label: '通知', icon: <Bell className="h-4 w-4" /> },
  { key: 'versions', label: '版本', icon: <FileClock className="h-4 w-4" /> },
  { key: 'network', label: '外网', icon: <Globe2 className="h-4 w-4" /> },
]

const DEFAULT_MANIFEST = JSON.stringify(
  {
    dataScopes: [],
    network: { enabled: false, allowedHosts: [], requireApproval: true },
    actions: ['submit', 'editOwn', 'navigate'],
    storage: 'none',
  },
  null,
  2,
)

const SAMPLE_HTML = `<section style="padding:24px;font-family:var(--font-sans, system-ui)">
  <h2 style="margin:0 0 8px">自定义区块</h2>
  <p style="color:#64748b">这段 HTML 在独立沙箱里运行，只能通过数据桥读写被授权的集合。</p>
  <button id="ping" style="margin-top:12px;padding:8px 14px;border:0;border-radius:8px;background:#0f766e;color:#fff">点我</button>
  <p id="out" style="margin-top:10px;color:#0f766e"></p>
  <script>
    document.getElementById('ping').onclick = async () => {
      const out = document.getElementById('out');
      try {
        const res = await GenAppBridge.query('报名记录');
        out.textContent = '已读取 ' + res.total + ' 条记录';
      } catch (err) { out.textContent = err.message; }
    };
  </script>
</section>`

function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('rounded-lg bg-white p-5 shadow-elevation-sm', className)}>{children}</div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-body font-medium text-slate-700">{label}</span>
      {children}
    </label>
  )
}

export function AppSettings({ app, onRefresh }: { app: GenAppDetail; onRefresh: () => void }) {
  const [tab, setTab] = React.useState<TabKey>('basic')
  const [name, setName] = React.useState(app.name)
  const [description, setDescription] = React.useState(app.description ?? '')
  const [category, setCategory] = React.useState(app.category ?? '')
  const [listed, setListed] = React.useState(app.listed ?? true)
  const [prompt, setPrompt] = React.useState('')
  const [busy, setBusy] = React.useState<string | null>(null)
  const [notice, setNotice] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [versions, setVersions] = React.useState<GenAppVersionItem[]>([])
  const [analytics, setAnalytics] = React.useState<GenAppAnalytics | null>(null)
  const [permissions, setPermissions] = React.useState<GenAppPermissionItem[]>([])
  const [notifyConfigs, setNotifyConfigs] = React.useState<GenAppNotifyConfigItem[]>([])
  const [notifyDrafts, setNotifyDrafts] = React.useState<Record<string, NotifyDraft>>({})
  const [notifications, setNotifications] = React.useState<GenAppNotificationItem[]>([])
  const [externalRequests, setExternalRequests] = React.useState<GenAppExternalRequestItem[]>([])
  const [userId, setUserId] = React.useState('')
  const [codeBlocks, setCodeBlocks] = React.useState<
    Array<{
      id: string
      blockId: string
      kind: 'html' | 'react'
      source: string
      manifest: Record<string, unknown>
      checkStatus: string
      checkResult: Record<string, unknown>
      signature: string | null
      updatedAt: string
    }>
  >([])
  const [codeBlockId, setCodeBlockId] = React.useState('block-1')
  const [codeKind, setCodeKind] = React.useState<'html' | 'react'>('html')
  const [codePagePath, setCodePagePath] = React.useState(app.spec.pages[0]?.path ?? '')
  const [codeSource, setCodeSource] = React.useState(() =>
    SAMPLE_HTML.replace('报名记录', app.spec.collections[0]?.key ?? 'records'),
  )
  const [codeManifest, setCodeManifest] = React.useState(DEFAULT_MANIFEST)

  const loadTab = React.useCallback(
    async (key: TabKey) => {
      setBusy(`load-${key}`)
      setError(null)
      try {
        if (key === 'versions') setVersions(await listVersions(app.id))
        if (key === 'analytics') setAnalytics(await getGenAppAnalytics(app.id))
        if (key === 'permissions') setPermissions(await listPermissions(app.id))
        if (key === 'notify') {
          const [configs, items] = await Promise.all([
            listNotifyConfigs(app.id),
            listNotifications(app.id),
          ])
          setNotifyConfigs(configs)
          setNotifyDrafts((current) => {
            const next = { ...current }
            for (const config of configs) {
              if (config.channel === 'site') continue
              const draftKey = notifyKey(config.role, config.channel)
              next[draftKey] = draftFromConfig(config.config)
            }
            return next
          })
          setNotifications(items)
        }
        if (key === 'network') setExternalRequests(await listExternalRequests(app.id))
        if (key === 'code') setCodeBlocks(await listCodeBlocks(app.id))
      } catch (err) {
        setError(toFriendlyOr(err, '加载失败'))
      } finally {
        setBusy(null)
      }
    },
    [app.id],
  )

  React.useEffect(() => {
    void loadTab(tab)
  }, [tab, loadTab])

  const run = async (key: string, action: () => Promise<void>, options?: { refresh?: boolean }) => {
    setBusy(key)
    setError(null)
    setNotice(null)
    try {
      await action()
      setNotice('已保存')
      if (options?.refresh !== false) onRefresh()
    } catch (err) {
      setError(toFriendlyOr(err, '操作失败'))
    } finally {
      setBusy(null)
    }
  }

  const saveBasic = () =>
    run('basic', async () => {
      await updateGenApp(app.id, {
        name: name.trim(),
        description: description.trim(),
        category: category.trim(),
      })
    })

  const publish = () =>
    run('publish', async () => {
      const result = await publishGenApp(app.id, {
        listed,
        category: category.trim() || undefined,
      })
      setNotice(`已发布 v${result.version.version}`)
    })

  const generate = () =>
    run('generate', async () => {
      if (!prompt.trim()) throw new Error('先写一句生成要求')
      await generateGenApp(app.id, prompt.trim())
      setPrompt('')
      setNotice('已生成新版本，请检查后发布')
    })

  const saveCode = () =>
    run('code-save', async () => {
      if (!codeBlockId.trim()) throw new Error('请填写区块 ID')
      if (!codeSource.trim()) throw new Error('请填写源码')
      let manifest: Record<string, unknown>
      try {
        manifest = JSON.parse(codeManifest) as Record<string, unknown>
      } catch {
        throw new Error('权限清单不是合法 JSON')
      }
      const saved = await saveCodeBlock(app.id, {
        blockId: codeBlockId.trim(),
        kind: codeKind,
        source: codeSource,
        manifest,
        pagePath: codePagePath,
      })
      setCodeBlocks(await listCodeBlocks(app.id))
      if (saved.checkStatus !== 'passed') {
        throw new Error(
          '静态检查未通过：' + JSON.stringify(saved.checkResult.issues ?? saved.checkResult),
        )
      }
    })

  const compileCode = (blockId: string) =>
    run(`code-compile-${blockId}`, async () => {
      await compileCodeBlock(app.id, blockId)
      setCodeBlocks(await listCodeBlocks(app.id))
    })

  const loadCode = (block: (typeof codeBlocks)[number]) => {
    setCodeBlockId(block.blockId)
    setCodeKind(block.kind)
    setCodeSource(block.source)
    setCodeManifest(JSON.stringify(block.manifest ?? {}, null, 2))
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6 lg:p-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-label font-medium text-[var(--gen-primary,#0f766e)]">
            <ShieldCheck className="h-4 w-4" />
            应用设置 · {app.status === 'published' ? `已发布 v${app.publishedVersion}` : '草稿'}
          </div>
          <h1 className="mt-2 page-title text-slate-900">{app.name}</h1>
          <p className="font-[weight:inherit] mt-1 text-body text-slate-500">
            页面、数据、权限、通知和发布都在这里管理。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href={`/s/${app.shortCode}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-xl border border-line-container bg-white px-4 py-2 text-body font-medium text-slate-700 hover:bg-slate-50"
          >
            <ExternalLink className="h-4 w-4" />
            公开页
          </a>
          <Button
            variant="bare"
            size="auto"
            type="button"
            onClick={() => void publish()}
            disabled={busy === 'publish'}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--gen-primary,#0f766e)] px-4 py-2 text-body font-medium text-white disabled:opacity-50"
          >
            {busy === 'publish' ? (
              <Loading iconOnly size="md" className="h-4 w-4" />
            ) : (
              <Rocket className="h-4 w-4" />
            )}
            发布
          </Button>
        </div>
      </header>

      {(notice || error) && (
        <div
          className={cn(
            'font-[weight:inherit] flex items-center gap-2 rounded-xl border border-line-container px-4 py-3 text-body',
            error
              ? 'border-line-danger bg-rose-50 text-rose-700'
              : 'bg-emerald-50 text-emerald-700',
          )}
        >
          {error ? <CircleAlert className="h-4 w-4" /> : <Check className="h-4 w-4" />}
          {error || notice}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[220px,1fr]">
        <nav className="flex gap-1 overflow-x-auto rounded-2xl bg-white p-2 lg:flex-col">
          {TABS.map((item) => (
            <TapTarget
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={cn(
                'flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-left text-body font-medium transition',
                tab === item.key
                  ? 'bg-[var(--gen-primary-soft,#ecfdf5)] text-[var(--gen-primary-text,#134e4a)]'
                  : 'text-slate-600 hover:bg-slate-50',
              )}
            >
              {item.icon}
              {item.label}
            </TapTarget>
          ))}
        </nav>

        <div className="min-w-0 space-y-4">
          {tab === 'basic' && (
            <Card className="space-y-4">
              <div className="flex items-center gap-2 section-title-sm text-slate-900">
                <Sparkles className="h-4 w-4 text-[var(--gen-primary,#0f766e)]" />
                AI 继续生成
              </div>
              <Textarea
                value={prompt}
                onChange={(event) => setPrompt(event.target.value)}
                placeholder="例如：增加一个“课程安排”页面，字段有课程名、日期、老师；再加一个报名表单，手机号必填。"
                className="font-[weight:inherit] min-h-28 w-full rounded-md border border-line-container px-3 py-2.5 text-body outline-none focus:border-line-focus"
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="bare"
                  size="auto"
                  type="button"
                  onClick={() => void generate()}
                  disabled={busy === 'generate'}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-body font-medium text-white disabled:opacity-50"
                >
                  {busy === 'generate' ? (
                    <Loading iconOnly size="md" className="h-4 w-4" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  生成新版本
                </Button>
                <span className="font-[weight:inherit] self-center text-label text-slate-400">
                  生成后先预览，再点右上角发布
                </span>
              </div>

              <div className="pt-4" />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="应用名称">
                  <Input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    className="font-[weight:inherit] w-full rounded-md border border-line-container px-3 py-2.5 text-body h-auto focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                  />
                </Field>
                <Field label="分类">
                  <Input
                    value={category}
                    onChange={(event) => setCategory(event.target.value)}
                    placeholder="教育 / 活动 / 工具"
                    className="font-[weight:inherit] w-full rounded-md border border-line-container px-3 py-2.5 text-body h-auto focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                  />
                </Field>
              </div>
              <Field label="简介">
                <Textarea
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  className="font-[weight:inherit] min-h-24 w-full rounded-md border border-line-container px-3 py-2.5 text-body focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                />
              </Field>
              <label className="font-[weight:inherit] flex items-center gap-2 text-body text-slate-700">
                <input
                  type="checkbox"
                  checked={listed}
                  onChange={(event) => setListed(event.target.checked)}
                />
                发布后自动上架到生成应用广场
              </label>
              <Button
                variant="bare"
                size="auto"
                type="button"
                onClick={() => void saveBasic()}
                disabled={busy === 'basic'}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--gen-primary,#0f766e)] px-4 py-2 text-body font-medium text-white disabled:opacity-50"
              >
                {busy === 'basic' ? (
                  <Loading iconOnly size="md" className="h-4 w-4" />
                ) : (
                  <Check className="h-4 w-4" />
                )}
                保存基本信息
              </Button>
            </Card>
          )}

          {tab === 'pages' && (
            <Card>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="section-title-sm text-slate-900">页面（{app.spec.pages.length}）</h2>
                <span className="font-[weight:inherit] text-label text-slate-400">
                  页面路径可在 AppSpec 里由 AI 修改
                </span>
              </div>
              <div className="space-y-2">
                {app.spec.pages.map((page) => (
                  <div
                    key={page.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-body font-medium text-slate-800">
                        {page.title}
                        <StatusPill toneClassName="bg-slate-100 text-caption text-slate-500 font-normal whitespace-normal">
                          {page.kind}
                        </StatusPill>
                      </div>
                      <div className="font-[weight:inherit] mt-1 font-mono text-label text-slate-400">
                        /{page.path}
                      </div>
                    </div>
                    <a
                      href={`/apps/${app.id}/${page.path}`}
                      className="inline-flex items-center gap-1 text-label font-medium text-[var(--gen-primary,#0f766e)] hover:underline"
                    >
                      打开
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {tab === 'data' && (
            <Card>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="section-title-sm text-slate-900">数据集合</h2>
                <a
                  href={`/apps/${app.id}/data/${app.spec.collections[0]?.key ?? ''}`}
                  className="text-label font-medium text-[var(--gen-primary,#0f766e)] hover:underline"
                >
                  打开数据管理
                </a>
              </div>
              <div className="space-y-2">
                {app.spec.collections.map((collection) => (
                  <a
                    key={collection.key}
                    href={`/apps/${app.id}/data/${collection.key}`}
                    className="font-[weight:inherit] flex items-center justify-between rounded-xl border border-line-container px-4 py-3 text-body hover:bg-slate-50"
                  >
                    <span>
                      <span className="font-medium text-slate-800">{collection.name}</span>
                      <span className="font-[weight:inherit] ml-2 font-mono text-label text-slate-400">
                        {collection.key}
                      </span>
                    </span>
                    <span className="font-[weight:inherit] text-label text-slate-400">
                      {collection.fields.length} 个字段
                    </span>
                  </a>
                ))}
                {app.spec.collections.length === 0 && (
                  <p className="font-[weight:inherit] text-body text-slate-500">还没有数据集合</p>
                )}
              </div>
            </Card>
          )}

          {tab === 'analytics' && (
            <div className="space-y-4">
              <Card>
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="section-title-sm text-slate-900">基础分析</h2>
                    <p className="font-[weight:inherit] mt-1 text-label text-slate-500">
                      访问与公开提交为生成应用广场累计口径，转化率 = 公开提交 / 访问。
                    </p>
                  </div>
                  <Button
                    variant="bare"
                    size="auto"
                    type="button"
                    onClick={() => void loadTab('analytics')}
                    className="font-[weight:inherit] inline-flex items-center gap-1 text-label text-slate-500 hover:text-slate-800 [&_svg]:size-3.5"
                  >
                    <RefreshCw
                      className={cn('h-3.5 w-3.5', busy === 'load-analytics' && 'animate-spin')}
                    />
                    刷新
                  </Button>
                </div>
                {analytics ? (
                  <>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <div className="rounded-xl bg-slate-50 p-4">
                        <div className="font-[weight:inherit] text-label text-slate-500">
                          访问量
                        </div>
                        <div className="mt-1 text-display font-semibold text-slate-900">
                          {analytics.summary.views}
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-4">
                        <div className="font-[weight:inherit] text-label text-slate-500">
                          提交记录
                        </div>
                        <div className="mt-1 text-display font-semibold text-slate-900">
                          {analytics.summary.recordsTotal}
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-4">
                        <div className="font-[weight:inherit] text-label text-slate-500">
                          转化率
                        </div>
                        <div className="mt-1 text-display font-semibold text-slate-900">
                          {analytics.summary.conversionRate === null
                            ? '—'
                            : `${analytics.summary.conversionRate.toFixed(1)}%`}
                        </div>
                        {analytics.summary.conversionRate === null && (
                          <div className="mt-1 text-badge text-slate-400">访问样本不足</div>
                        )}
                      </div>
                      <div className="rounded-xl bg-slate-50 p-4">
                        <div className="font-[weight:inherit] text-label text-slate-500">收藏</div>
                        <div className="mt-1 text-display font-semibold text-slate-900">
                          {analytics.summary.favorites}
                        </div>
                      </div>
                    </div>
                    <p className="mt-3 text-caption text-slate-400">
                      {analytics.meta.viewsSince
                        ? `访问统计自 ${formatDateTimeWithSeconds(analytics.meta.viewsSince, { locale: 'zh-CN' })} 起累计；`
                        : '该应用尚未产生广场访问；'}
                      仅统计生成应用广场公开页，不含编辑态预览。
                    </p>
                  </>
                ) : (
                  <p className="font-[weight:inherit] py-6 text-body text-slate-500">
                    {busy === 'load-analytics' ? '正在读取分析数据…' : '暂无分析数据'}
                  </p>
                )}
              </Card>

              {analytics && (
                <>
                  <Card>
                    <div className="mb-4 flex items-center justify-between">
                      <h2 className="section-title-sm text-slate-900">近 14 天提交</h2>
                      <span className="font-[weight:inherit] text-label text-slate-400">
                        共 {analytics.summary.recordsTotal} 条记录
                      </span>
                    </div>
                    <div className="flex h-32 items-end gap-1.5">
                      {analytics.trend.map((point) => {
                        const max = Math.max(1, ...analytics.trend.map((item) => item.count))
                        return (
                          <Tooltip key={point.date} content={`${point.date}：${point.count} 条`}>
                            <div className="flex min-w-0 flex-1 flex-col items-center gap-1">
                              <div
                                className={cn(
                                  'w-full rounded-t-md',
                                  point.count > 0
                                    ? 'bg-[var(--gen-primary,#0f766e)]'
                                    : 'bg-slate-100',
                                )}
                                style={{ height: `${Math.max(4, (point.count / max) * 100)}%` }}
                              />
                              <span className="text-badge text-slate-400">
                                {point.date.slice(5)}
                              </span>
                            </div>
                          </Tooltip>
                        )
                      })}
                    </div>
                  </Card>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Card>
                      <h2 className="section-title-sm text-slate-900">记录状态</h2>
                      <div className="mt-4 grid grid-cols-2 gap-3">
                        {[
                          ['待审核', analytics.summary.pending],
                          ['已通过', analytics.summary.approved],
                          ['已驳回', analytics.summary.rejected],
                          ['已取消', analytics.summary.cancelled],
                        ].map(([label, value]) => (
                          <div key={String(label)} className="rounded-xl p-3">
                            <div className="font-[weight:inherit] text-label text-slate-500">
                              {label}
                            </div>
                            <div className="mt-1 text-heading font-semibold text-slate-900">
                              {value}
                            </div>
                          </div>
                        ))}
                      </div>
                    </Card>

                    <Card>
                      <h2 className="section-title-sm text-slate-900">集合分布</h2>
                      <div className="mt-3 space-y-2">
                        {analytics.collections.map((collection) => (
                          <div key={collection.key} className="rounded-xl p-3">
                            <div className="font-[weight:inherit] flex items-center justify-between gap-2 text-body">
                              <span className="truncate font-medium text-slate-800">
                                {collection.name}
                              </span>
                              <span className="font-[weight:inherit] shrink-0 text-label text-slate-500">
                                {collection.total} 条
                              </span>
                            </div>
                            <div className="mt-1 text-caption text-slate-400">
                              待审 {collection.pending} · 通过 {collection.approved} · 驳回{' '}
                              {collection.rejected}
                            </div>
                          </div>
                        ))}
                        {analytics.collections.length === 0 && (
                          <p className="font-[weight:inherit] text-body text-slate-500">
                            还没有数据集合
                          </p>
                        )}
                      </div>
                    </Card>
                  </div>
                </>
              )}
            </div>
          )}

          {tab === 'permissions' && (
            <Card className="space-y-4">
              <div>
                <h2 className="section-title-sm text-slate-900">协作权限</h2>
                <p className="font-[weight:inherit] mt-1 text-label text-slate-500">
                  创建者可以改页面；数据协作者只能管理数据，不能改页面。
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Input
                  value={userId}
                  onChange={(event) => setUserId(event.target.value)}
                  placeholder="输入用户 ID"
                  className="font-[weight:inherit] min-w-0 flex-1 rounded-md border border-line-container px-3 py-2.5 text-body h-auto focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                />
                <Button
                  variant="bare"
                  size="auto"
                  type="button"
                  onClick={() =>
                    void run('permission-add', async () => {
                      if (!userId.trim()) throw new Error('请输入用户 ID')
                      const item = await setPermission(app.id, {
                        userId: userId.trim(),
                        role: 'data_manager',
                      })
                      setPermissions((current) => [
                        ...current.filter((entry) => entry.userId !== item.userId),
                        item,
                      ])
                      setUserId('')
                    })
                  }
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-body font-medium text-white"
                >
                  <Plus className="h-4 w-4" />
                  添加数据协作者
                </Button>
              </div>
              <div className="space-y-2">
                {permissions.map((item) => (
                  <div
                    key={item.id}
                    className="font-[weight:inherit] flex items-center justify-between gap-3 py-3 text-body"
                  >
                    <div>
                      <span className="font-[weight:inherit] font-mono text-label text-slate-700">
                        {item.userId}
                      </span>
                      <StatusPill toneClassName="ml-2 bg-slate-100 text-caption text-slate-500 font-normal whitespace-normal">
                        {item.role === 'data_manager' ? '数据协作者' : item.role}
                      </StatusPill>
                    </div>
                    {item.role !== 'owner' && (
                      <IconDeleteButton
                        type="button"
                        aria-label={`移除协作者 ${item.userId}`}
                        onClick={() =>
                          void run(`permission-del-${item.userId}`, async () => {
                            await removePermission(app.id, item.userId)
                            setPermissions((current) =>
                              current.filter((entry) => entry.userId !== item.userId),
                            )
                          })
                        }
                        className="text-slate-400 hover:text-rose-600"
                        iconClassName={'h-4 w-4'}
                      />
                    )}
                  </div>
                ))}
                {permissions.length === 0 && (
                  <p className="font-[weight:inherit] py-3 text-body text-slate-500">暂无协作者</p>
                )}
              </div>
            </Card>
          )}

          {tab === 'notify' && (
            <div className="space-y-4">
              <Card>
                <h2 className="section-title-sm text-slate-900">通知规则</h2>
                <p className="font-[weight:inherit] mt-1 text-label text-slate-500">
                  新提交、审核通过、审核驳回、状态变更会通知对应角色。重要事件即时，普通事件汇总。
                </p>
                <div className="mt-4 space-y-3">
                  {(['visitor', 'data_manager', 'owner'] as const).map((role) => (
                    <div key={role} className="rounded-xl p-3">
                      <div className="mb-2 text-label font-medium text-slate-500">
                        {role === 'visitor'
                          ? '访客'
                          : role === 'data_manager'
                            ? '数据协作者'
                            : '创建者'}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {(['site', 'email', 'sms', 'im'] as const).map((channel) => {
                          const existing = notifyConfigs.find(
                            (config) => config.role === role && config.channel === channel,
                          )
                          return (
                            <Button
                              variant="bare"
                              size="auto"
                              key={channel}
                              type="button"
                              onClick={() =>
                                void run(
                                  `notify-${role}-${channel}`,
                                  async () => {
                                    const draftKey = notifyKey(role, channel)
                                    const draft = notifyDrafts[draftKey] ?? EMPTY_NOTIFY_DRAFT
                                    const item = await setNotifyConfig(app.id, {
                                      role,
                                      channel,
                                      enabled: !existing?.enabled,
                                      config:
                                        channel === 'site'
                                          ? undefined
                                          : draftToConfig(channel, draft),
                                    })
                                    setNotifyConfigs((current) => [
                                      ...current.filter(
                                        (config) =>
                                          !(config.role === role && config.channel === channel),
                                      ),
                                      item,
                                    ])
                                    if (!existing?.enabled && channel !== 'site') {
                                      setNotifyDrafts((current) => ({
                                        ...current,
                                        [draftKey]: draftFromConfig(item.config),
                                      }))
                                    }
                                  },
                                  { refresh: false },
                                )
                              }
                              className={cn(
                                'rounded-md border border-line-container px-3 py-1.5 text-label font-medium',
                                existing?.enabled
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'border-line-container bg-white text-slate-500',
                              )}
                            >
                              {channel === 'site'
                                ? '站内'
                                : channel === 'email'
                                  ? '邮件'
                                  : channel === 'sms'
                                    ? '短信'
                                    : 'IM'}
                            </Button>
                          )
                        })}
                      </div>
                      <div className="mt-3 space-y-3">
                        {notifyConfigs
                          .filter(
                            (config) =>
                              config.role === role && config.channel !== 'site' && config.enabled,
                          )
                          .map((config) => {
                            const draftKey = notifyKey(config.role, config.channel)
                            const draft = notifyDrafts[draftKey] ?? draftFromConfig(config.config)
                            const update = (patch: Partial<NotifyDraft>) =>
                              setNotifyDrafts((current) => ({
                                ...current,
                                [draftKey]: { ...draft, ...patch },
                              }))
                            return (
                              <div key={draftKey} className="rounded-lg bg-slate-50 p-3">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-label font-medium text-slate-700">
                                    {config.channel === 'email'
                                      ? '邮件投递目标'
                                      : config.channel === 'sms'
                                        ? '短信投递目标'
                                        : 'IM 机器人'}
                                  </span>
                                  <Button
                                    variant="bare"
                                    size="auto"
                                    type="button"
                                    disabled={
                                      busy === `save-notify-${draftKey}` ||
                                      (config.channel === 'im' && !draft.url.trim())
                                    }
                                    onClick={() =>
                                      void run(
                                        `save-notify-${draftKey}`,
                                        async () => {
                                          if (
                                            config.channel === 'im' &&
                                            !/^https?:\/\//.test(draft.url.trim())
                                          ) {
                                            throw new Error(
                                              'Webhook 地址必须以 http:// 或 https:// 开头',
                                            )
                                          }
                                          const item = await setNotifyConfig(app.id, {
                                            role: config.role,
                                            channel: config.channel,
                                            enabled: true,
                                            config: draftToConfig(config.channel, draft),
                                          })
                                          setNotifyConfigs((current) => [
                                            ...current.filter(
                                              (row) =>
                                                !(
                                                  row.role === config.role &&
                                                  row.channel === config.channel
                                                ),
                                            ),
                                            item,
                                          ])
                                          setNotice('通知投递目标已保存')
                                        },
                                        { refresh: false },
                                      )
                                    }
                                    className="font-[weight:inherit] inline-flex items-center gap-1 rounded-lg border border-line-container-strong bg-white px-2.5 py-1 text-label text-slate-700 disabled:opacity-40 [&_svg]:size-3"
                                  >
                                    {busy === `save-notify-${draftKey}` ? (
                                      <Loading iconOnly size="md" className="h-3 w-3" />
                                    ) : (
                                      <Check className="h-3 w-3" />
                                    )}
                                    保存
                                  </Button>
                                </div>
                                {config.channel === 'email' || config.channel === 'sms' ? (
                                  <>
                                    <Input
                                      value={draft.to}
                                      onChange={(event) => update({ to: event.target.value })}
                                      placeholder={
                                        config.channel === 'email'
                                          ? '接收邮箱，多个用逗号分隔；留空使用成员资料邮箱'
                                          : '接收手机号，多个用逗号分隔；留空使用成员资料手机号'
                                      }
                                      className="font-[weight:inherit] mt-2 w-full rounded-md border border-line-container bg-white px-2.5 py-1.5 text-label h-auto focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                                    />
                                    <p className="mt-1 text-caption text-slate-500">
                                      留空时按“
                                      {config.role === 'owner'
                                        ? '创建者'
                                        : config.role === 'data_manager'
                                          ? '数据协作者'
                                          : '访客'}
                                      ”的成员资料发送；填写后固定发给该目标。
                                    </p>
                                  </>
                                ) : (
                                  <div className="mt-2 grid gap-2 sm:grid-cols-[110px_1fr]">
                                    <NativeSelect
                                      value={draft.provider}
                                      onChange={(event) =>
                                        update({
                                          provider: event.target.value as NotifyDraft['provider'],
                                        })
                                      }
                                      className="font-[weight:inherit] rounded-md border border-line-container bg-white px-2 py-1.5 text-label"
                                    >
                                      <option value="dingtalk">钉钉</option>
                                      <option value="feishu">飞书</option>
                                      <option value="wechat">企业微信</option>
                                    </NativeSelect>
                                    <Input
                                      value={draft.url}
                                      onChange={(event) => update({ url: event.target.value })}
                                      placeholder="机器人 Webhook 地址（https://...）"
                                      className="font-[weight:inherit] rounded-md border border-line-container bg-white px-2.5 py-1.5 text-label h-auto focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                                    />
                                    <Input
                                      value={draft.secret}
                                      onChange={(event) => update({ secret: event.target.value })}
                                      placeholder="签名密钥（可选）"
                                      className="font-[weight:inherit] rounded-md border border-line-container bg-white px-2.5 py-1.5 text-label sm:col-span-2 h-auto focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                                    />
                                  </div>
                                )}
                              </div>
                            )
                          })}
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
              <Card>
                <h2 className="section-title-sm text-slate-900">最近通知</h2>
                <div className="mt-3 space-y-2">
                  {notifications.slice(0, 8).map((item) => (
                    <div key={item.id} className="py-3">
                      <div className="font-[weight:inherit] flex items-center justify-between gap-2 text-body">
                        <span className="font-medium text-slate-800">{item.title}</span>
                        <span className="font-[weight:inherit] text-label text-slate-400">
                          {formatDateTimeWithSeconds(item.createdAt, { locale: 'zh-CN' })}
                        </span>
                      </div>
                      <p className="font-[weight:inherit] mt-1 text-label text-slate-500">
                        {item.body}
                      </p>
                    </div>
                  ))}
                  {notifications.length === 0 && (
                    <p className="font-[weight:inherit] py-3 text-body text-slate-500">暂无通知</p>
                  )}
                </div>
              </Card>
            </div>
          )}

          {tab === 'versions' && (
            <Card>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="section-title-sm text-slate-900">版本历史</h2>
                <Button
                  variant="bare"
                  size="auto"
                  type="button"
                  onClick={() => void loadTab('versions')}
                  className="font-[weight:inherit] inline-flex items-center gap-1 text-label text-slate-500 hover:text-slate-800 [&_svg]:size-3.5"
                >
                  <RefreshCw
                    className={cn('h-3.5 w-3.5', busy === 'load-versions' && 'animate-spin')}
                  />
                  刷新
                </Button>
              </div>
              <div className="space-y-2">
                {versions.map((version) => (
                  <div
                    key={version.id}
                    className="font-[weight:inherit] flex items-center justify-between gap-3 py-3 text-body"
                  >
                    <div>
                      <span className="font-medium text-slate-800">v{version.version}</span>
                      {version.version === app.publishedVersion && (
                        <StatusPill toneClassName="ml-2 bg-emerald-50 text-caption text-emerald-700 font-normal whitespace-normal">
                          当前线上
                        </StatusPill>
                      )}
                      <div className="font-[weight:inherit] mt-1 text-label text-slate-400">
                        {formatDateTimeWithSeconds(version.createdAt, { locale: 'zh-CN' })}
                      </div>
                    </div>
                    <Button
                      variant="bare"
                      size="auto"
                      type="button"
                      onClick={() =>
                        void run(`rollback-${version.version}`, async () => {
                          await rollbackGenApp(app.id, version.version)
                          setNotice(`已回滚到 v${version.version}`)
                        })
                      }
                      className="font-[weight:inherit] rounded-md border border-line-container px-3 py-1.5 text-label text-slate-600 hover:bg-slate-50"
                    >
                      回滚到此版
                    </Button>
                  </div>
                ))}
                {versions.length === 0 && (
                  <p className="font-[weight:inherit] py-3 text-body text-slate-500">
                    还没有版本记录
                  </p>
                )}
              </div>
            </Card>
          )}

          {tab === 'code' && (
            <div className="space-y-4">
              <Card className="space-y-4">
                <div>
                  <h2 className="section-title-sm text-slate-900">自定义代码区块</h2>
                  <p className="font-[weight:inherit] mt-1 text-label text-slate-500">
                    区块在独立沙箱运行，不能直连外网、不能读宿主存储。数据读写与外网请求都要先在权限清单里声明。
                  </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Field label="区块 ID">
                    <Input
                      value={codeBlockId}
                      onChange={(event) => setCodeBlockId(event.target.value)}
                      className="font-[weight:inherit] w-full rounded-md border border-line-container px-3 py-2.5 text-body h-auto focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                    />
                  </Field>
                  <Field label="类型">
                    <NativeSelect
                      value={codeKind}
                      onChange={(event) => setCodeKind(event.target.value as 'html' | 'react')}
                      className="font-[weight:inherit] w-full rounded-md border border-line-container bg-white px-3 py-2.5 text-body"
                    >
                      <option value="html">HTML</option>
                      <option value="react">React（发布前服务端编译）</option>
                    </NativeSelect>
                  </Field>
                  <Field label="插入页面">
                    <NativeSelect
                      value={codePagePath}
                      onChange={(event) => setCodePagePath(event.target.value)}
                      className="font-[weight:inherit] w-full rounded-md border border-line-container bg-white px-3 py-2.5 text-body"
                    >
                      {app.spec.pages.map((page) => (
                        <option key={page.id} value={page.path}>
                          {page.title}（/{page.path}）
                        </option>
                      ))}
                    </NativeSelect>
                  </Field>
                </div>
                <Field label="源码">
                  <Textarea
                    value={codeSource}
                    onChange={(event) => setCodeSource(event.target.value)}
                    spellCheck={false}
                    className="font-[weight:inherit] min-h-64 w-full rounded-md border border-line-container bg-slate-50 px-3 py-2.5 font-mono text-label leading-6 outline-none focus:border-line-focus"
                  />
                </Field>
                <Field label="权限清单（JSON）">
                  <Textarea
                    value={codeManifest}
                    onChange={(event) => setCodeManifest(event.target.value)}
                    spellCheck={false}
                    className="font-[weight:inherit] min-h-36 w-full rounded-md border border-line-container bg-slate-50 px-3 py-2.5 font-mono text-label leading-6 outline-none focus:border-line-focus"
                  />
                </Field>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="bare"
                    size="auto"
                    type="button"
                    onClick={() => void saveCode()}
                    disabled={busy === 'code-save'}
                    className="inline-flex items-center gap-2 rounded-xl bg-[var(--gen-primary,#0f766e)] px-4 py-2 text-body font-medium text-white disabled:opacity-50"
                  >
                    {busy === 'code-save' ? (
                      <Loading iconOnly size="md" className="h-4 w-4" />
                    ) : (
                      <Code2 className="h-4 w-4" />
                    )}
                    保存并检查
                  </Button>
                  <span className="font-[weight:inherit] text-label text-slate-400">
                    保存后自动插入页面；React 区块还要点“编译”才能预览
                  </span>
                </div>
              </Card>

              <Card>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="section-title-sm text-slate-900">
                    已保存区块（{codeBlocks.length}）
                  </h2>
                  <Button
                    variant="bare"
                    size="auto"
                    type="button"
                    onClick={() => void loadTab('code')}
                    className="font-[weight:inherit] inline-flex items-center gap-1 text-label text-slate-500 hover:text-slate-800 [&_svg]:size-3.5"
                  >
                    <RefreshCw
                      className={cn('h-3.5 w-3.5', busy === 'load-code' && 'animate-spin')}
                    />
                    刷新
                  </Button>
                </div>
                <div className="space-y-2">
                  {codeBlocks.map((block) => (
                    <div
                      key={block.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-3"
                    >
                      <div className="min-w-0">
                        <div className="font-[weight:inherit] flex flex-wrap items-center gap-2 text-body">
                          <span className="font-[weight:inherit] font-mono text-label text-slate-700">
                            {block.blockId}
                          </span>
                          <StatusPill toneClassName="bg-slate-100 text-caption text-slate-500 font-normal whitespace-normal">
                            {block.kind === 'html' ? 'HTML' : 'React'}
                          </StatusPill>
                          <span
                            className={cn(
                              'rounded-md px-2 py-0.5 text-caption',
                              block.checkStatus === 'passed'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700',
                            )}
                          >
                            {block.checkStatus === 'passed' ? '检查通过' : '检查未通过'}
                          </span>
                          {!block.signature && (
                            <span className="text-caption text-rose-600">未签名</span>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="bare"
                          size="auto"
                          type="button"
                          onClick={() => loadCode(block)}
                          className="font-[weight:inherit] rounded-md border border-line-container px-3 py-1.5 text-label text-slate-600 hover:bg-slate-50"
                        >
                          载入
                        </Button>
                        {block.kind === 'react' && (
                          <Button
                            variant="bare"
                            size="auto"
                            type="button"
                            onClick={() => void compileCode(block.blockId)}
                            disabled={busy === `code-compile-${block.blockId}`}
                            className="font-[weight:inherit] inline-flex items-center gap-1 rounded-lg border border-line-container px-3 py-1.5 text-label text-slate-600 hover:bg-slate-50 disabled:opacity-50 [&_svg]:size-3"
                          >
                            {busy === `code-compile-${block.blockId}` && (
                              <Loading iconOnly size="md" className="h-3 w-3" />
                            )}
                            编译
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                  {codeBlocks.length === 0 && (
                    <p className="font-[weight:inherit] py-3 text-body text-slate-500">
                      还没有自定义代码区块
                    </p>
                  )}
                </div>
              </Card>
            </div>
          )}

          {tab === 'network' && (
            <Card>
              <div className="mb-4">
                <h2 className="section-title-sm text-slate-900">外网请求</h2>
                <p className="font-[weight:inherit] mt-1 text-label text-slate-500">
                  自定义代码不允许直连外网。每次请求都要管理方确认，超时自动拒绝。
                </p>
              </div>
              <div className="space-y-2">
                {externalRequests.map((item) => (
                  <div key={item.id} className="rounded-xl p-3">
                    <div className="font-[weight:inherit] flex flex-wrap items-center gap-2 text-body">
                      <span
                        className={cn(
                          'rounded-md border border-line-container px-2 py-0.5 text-caption',
                          item.status === 'pending'
                            ? 'bg-amber-50 text-amber-700'
                            : item.status === 'approved'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'border-line-container bg-slate-50 text-slate-500',
                        )}
                      >
                        {item.status === 'pending'
                          ? '待确认'
                          : item.status === 'approved'
                            ? '已通过'
                            : item.status === 'expired'
                              ? '已超时'
                              : '已拒绝'}
                      </span>
                      <span className="font-[weight:inherit] font-mono text-label text-slate-700">
                        {item.method} {item.url}
                      </span>
                    </div>
                    {item.status === 'pending' && (
                      <div className="mt-2 flex gap-2">
                        <Button
                          variant="bare"
                          size="auto"
                          type="button"
                          onClick={() =>
                            void run(`net-approve-${item.id}`, async () => {
                              const next = await decideExternal(app.id, item.id, 'approve')
                              setExternalRequests((current) =>
                                current.map((entry) => (entry.id === next.id ? next : entry)),
                              )
                            })
                          }
                          className="font-[weight:inherit] rounded-md bg-emerald-50 px-3 py-1.5 text-label text-emerald-700"
                        >
                          通过
                        </Button>
                        <Button
                          variant="bare"
                          size="auto"
                          type="button"
                          onClick={() =>
                            void run(`net-reject-${item.id}`, async () => {
                              const next = await decideExternal(app.id, item.id, 'reject')
                              setExternalRequests((current) =>
                                current.map((entry) => (entry.id === next.id ? next : entry)),
                              )
                            })
                          }
                          className="font-[weight:inherit] rounded-md bg-rose-50 px-3 py-1.5 text-label text-rose-700"
                        >
                          拒绝
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
                {externalRequests.length === 0 && (
                  <p className="font-[weight:inherit] text-body text-slate-500">还没有外网请求</p>
                )}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
