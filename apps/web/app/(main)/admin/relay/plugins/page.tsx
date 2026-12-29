// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 插件管理页(2026-09-17 立,补强 59,对齐竞品 /plugins)。
 * 声明式插件:零任意代码执行,内置类型 request_block(请求拦截)/
 * upstream_header_inject(上游头注入);安装默认停用,验证后手动启用。
 */
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { ToneBadge } from '@/components/common/tone-badge'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Blocks, RefreshCw } from 'lucide-react'

import { Loading, Button, Input, Textarea, NativeSelect, StatusPill } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { cn } from '@/lib/utils'
import { apiFailureToError, toUserFriendlyMessage } from '@ihui/shared/utils'

interface Plugin {
  id: string
  pluginKey: string
  name: string
  description: string | null
  pluginType: string
  config: unknown
  priority: number
  status: string
  createdAt: string
}

type TFn = (key: string, values?: Record<string, string | number>) => string
const TYPE_LABEL_KEYS: Record<string, string> = {
  request_block: 'typeRequestBlock',
  upstream_header_inject: 'typeUpstreamHeader',
}

const BADGE: Record<string, string> = {
  enabled: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  disabled: 'bg-muted text-muted-foreground',
}

export default function RelayPluginsPage() {
  const t = useTranslations('admin.relayPluginsPage') as unknown as TFn
  const qc = useQueryClient()
  const [msg, setMsg] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [form, setForm] = React.useState({
    pluginKey: '',
    name: '',
    pluginType: 'request_block',
    config: '',
  })

  const q = useQuery({
    queryKey: ['admin', 'relay', 'plugins'],
    queryFn: async () => {
      const r = await fetchApi<{ list: Plugin[]; total: number }>('/api/admin/relay/plugins')
      if (!r.success) throw apiFailureToError(r)
      return r.data.list
    },
  })

  // 显式 post/del 两个入口:method 字面量与 path 同行,保证 check-api-routes 静态识别
  const post = async (path: string, body?: unknown) => {
    setBusy(true)
    setMsg('')
    try {
      const r = await fetchApi(path, {
        method: 'POST',
        body: body ? JSON.stringify(body) : undefined,
      })
      if (!r.success) throw apiFailureToError(r)
      setMsg(t('opSuccess'))
      void qc.invalidateQueries({ queryKey: ['admin', 'relay', 'plugins'] })
    } catch (e) {
      setMsg(toUserFriendlyMessage(e))
    } finally {
      setBusy(false)
    }
  }
  const del = async (path: string) => {
    setBusy(true)
    setMsg('')
    try {
      // method 用小写字面量:check-api-routes 的 sameLine 正则区分大小写
      const r = await fetchApi(path, { method: 'delete' })
      if (!r.success) throw apiFailureToError(r)
      setMsg(t('opSuccess'))
      void qc.invalidateQueries({ queryKey: ['admin', 'relay', 'plugins'] })
    } catch (e) {
      setMsg(toUserFriendlyMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const install = () => {
    let config: unknown
    try {
      config = form.config.trim() ? JSON.parse(form.config) : {}
    } catch {
      setMsg(t('invalidJson'))
      return
    }
    void post('/api/admin/relay/plugins', {
      pluginKey: form.pluginKey,
      name: form.name,
      pluginType: form.pluginType,
      config,
    })
  }

  return (
    <AdminPageContainer>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <AdminPageHeading
          icon={Blocks}
          iconClassName="h-5 w-5"
          iconAriaHidden
          titleClassName="flex items-center gap-2"
          title={t('title')}
          subtitle={t('subtitle')}
        />
        <Button size="sm" variant="outline" onClick={() => q.refetch()} disabled={q.isFetching}>
          <RefreshCw className={cn('h-4 w-4', q.isFetching && 'animate-spin')} aria-hidden />
          <span>{t('refresh')}</span>
        </Button>
      </div>
      {msg && <p className="text-body text-muted-foreground">{msg}</p>}

      {/* 安装表单 */}
      <div className="rounded-lg bg-card p-3 space-y-2">
        <p className="text-body font-medium">{t('installTitle')}</p>
        <div className="grid gap-2 min-[640px]:grid-cols-3">
          <Input
            placeholder={t('pluginKeyPlaceholder')}
            value={form.pluginKey}
            onChange={(e) => setForm({ ...form, pluginKey: e.target.value })}
          />
          <Input
            placeholder={t('namePlaceholder')}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <NativeSelect
            className="rounded-md border border-line-container bg-background px-3 py-2 text-body"
            value={form.pluginType}
            onChange={(e) => setForm({ ...form, pluginType: e.target.value, config: '' })}
            aria-label={t('pluginTypeAria')}
          >
            <option value="request_block">{t('optionRequestBlock')}</option>
            <option value="upstream_header_inject">{t('optionUpstreamHeader')}</option>
          </NativeSelect>
        </div>
        <Textarea
          className="min-h-[72px] w-full rounded-md border border-line-container bg-background px-3 py-2 font-mono text-label focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
          placeholder={t('configPlaceholder', {
            example:
              form.pluginType === 'upstream_header_inject'
                ? t('exampleUpstreamHeader')
                : t('exampleRequestBlock'),
          })}
          value={form.config}
          onChange={(e) => setForm({ ...form, config: e.target.value })}
          aria-label={t('configAria')}
        />
        <Button size="sm" disabled={busy || !form.pluginKey || !form.name} onClick={install}>
          <span>{t('installButton')}</span>
        </Button>
      </div>

      {/* 插件列表 */}
      {q.isLoading ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
          {t('loading')}
        </div>
      ) : (q.data ?? []).length === 0 ? (
        <p className="py-12 text-center text-body text-muted-foreground">{t('empty')}</p>
      ) : (
        <div className="space-y-3">
          {(q.data ?? []).map((p) => (
            <div key={p.id} className="rounded-lg bg-card p-3 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-body font-medium">{p.name}</p>
                <ToneBadge status={p.status} tone={BADGE} />
                <StatusPill className="rounded-md bg-muted px-2 py-0.5 text-label">
                  {TYPE_LABEL_KEYS[p.pluginType] ? t(TYPE_LABEL_KEYS[p.pluginType]!) : p.pluginType}
                </StatusPill>
                <span className="text-label text-muted-foreground">
                  {t('priority', { priority: p.priority })}
                </span>
              </div>
              <p className="text-label text-muted-foreground">
                {p.pluginKey}
                {p.description ? ` · ${p.description}` : ''}
              </p>
              <pre className="overflow-x-auto rounded-md bg-muted/50 p-2 text-label">
                {JSON.stringify(p.config, null, 2)}
              </pre>
              <div className="flex gap-2 pt-1">
                <Button
                  size="xs"
                  disabled={busy || p.status === 'enabled'}
                  onClick={() => post(`/api/admin/relay/plugins/${p.id}/enable`)}
                >
                  <span>{t('enable')}</span>
                </Button>
                <Button
                  size="xs"
                  variant="outline"
                  disabled={busy || p.status === 'disabled'}
                  onClick={() => post(`/api/admin/relay/plugins/${p.id}/disable`)}
                >
                  <span>{t('disable')}</span>
                </Button>
                <Button
                  size="xs"
                  variant="outline"
                  disabled={busy}
                  onClick={() => del(`/api/admin/relay/plugins/${p.id}`)}
                >
                  <span>{t('delete')}</span>
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
