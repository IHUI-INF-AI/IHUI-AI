// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​​‌‍‍​‌​​‌​​‌‍‍‌‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌​​‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍‌​‌‌​‌‌‌‍‍‌​‌‌​‌‌‌‍‌‍​‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​​‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌‌​‌‌‌‌​‍‍​‌​​‌‌‌​‍‍​‌​​‌‌‌​‍‍‌​‌‌​​‌‍‍​‌​​‌‌‌​‍‍​​‌‌‌​​‌​‍‍‌​​‌​‌​‍‌‍​‌‌​‌‌​‍‌⁠
'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { Loader2, PlugZap, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Input, Label } from '@ihui/ui-react'
import { libraryRequest } from './agent-library-types'

export interface RemoteMagpieView {
  id: string
  name: string
  baseUrl: string
  rootUrl: string
  enabled: boolean
  exposed: number
  models: string[]
}

/** Remote magpie：把另一台 Magpie 网关接成本机 Provider（2026-12-21，第 170 批）。 */
export function RelayRemoteMagpiePanel() {
  const [url, setUrl] = React.useState('')
  const [key, setKey] = React.useState('')
  const [id, setId] = React.useState('')
  const [name, setName] = React.useState('')
  const [connecting, setConnecting] = React.useState(false)
  const q = useQuery({
    queryKey: ['admin', 'relay', 'magpie-remote'],
    queryFn: () =>
      libraryRequest<{ providers: RemoteMagpieView[] }>('/api/admin/relay/magpie-remote'),
    staleTime: 30000,
  })
  const items = q.data?.providers ?? []

  const connect = async () => {
    if (!url.trim()) {
      toast.error('请填写远程 Magpie 地址')
      return
    }
    if (!key.trim()) {
      toast.error('请填写远程 Magpie 的网关 Key')
      return
    }
    setConnecting(true)
    try {
      const result = await libraryRequest<{ provider: RemoteMagpieView; discovered: number }>(
        '/api/admin/relay/magpie-remote/connect',
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            url: url.trim(),
            key: key.trim(),
            ...(id.trim() ? { id: id.trim() } : {}),
            ...(name.trim() ? { name: name.trim() } : {}),
          }),
        },
      )
      toast.success(`已连接 ${result.provider.name}，发现 ${result.discovered} 个模型`)
      setKey('')
      await q.refetch()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '连接远程 Magpie 失败')
    } finally {
      setConnecting(false)
    }
  }

  return (
    <section
      className="space-y-2 border-t border-line-divider pt-3"
      data-testid="relay-remote-magpie-panel"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-body font-medium">
            Remote magpie 远程网关
            <span className="ml-2 text-label font-normal text-muted-foreground">
              平台独占：Web 管理端
            </span>
          </h3>
          <p className="text-label text-muted-foreground">
            把另一台电脑或实例上的 Magpie 兼容网关接进来：填写地址与网关 Key，自动探测远端
            /v1/models 并保存为 Provider。仅本机/局域网允许 http，公网地址必须 https。
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => q.refetch()} disabled={q.isFetching}>
          <RefreshCw className={q.isFetching ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} aria-hidden />
          刷新列表
        </Button>
      </div>

      <div className="grid gap-2 min-[640px]:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="remote-magpie-url">远程地址</Label>
          <Input
            id="remote-magpie-url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="http://192.168.1.20:3425"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="remote-magpie-key">网关 Key</Label>
          <Input
            id="remote-magpie-key"
            type="password"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="sk-magpie-…"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="remote-magpie-id">Provider ID（可选）</Label>
          <Input
            id="remote-magpie-id"
            value={id}
            onChange={(e) => setId(e.target.value)}
            placeholder="office"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="remote-magpie-name">显示名称（可选）</Label>
          <Input
            id="remote-magpie-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="办公室 Magpie"
          />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={() => void connect()} disabled={connecting}>
          {connecting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <PlugZap className="h-4 w-4" aria-hidden />
          )}
          连接并探测模型
        </Button>
        <span className="text-label text-muted-foreground">
          Key 只发往填写的远端地址，不在这里回显。
        </span>
      </div>

      {q.isLoading ? (
        <p className="flex items-center gap-1.5 text-label text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          读取远程 Magpie…
        </p>
      ) : q.error ? (
        <p className="rounded-md bg-destructive/5 p-3 text-body text-destructive">
          {q.error instanceof Error ? q.error.message : '读取远程 Magpie 失败'}
        </p>
      ) : items.length === 0 ? (
        <p className="text-label text-muted-foreground">还没有连接远程 Magpie。</p>
      ) : (
        <div className="grid gap-2 min-[640px]:grid-cols-2">
          {items.map((p) => (
            <div key={p.id} className="space-y-1 rounded-lg bg-muted/40 p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-body font-medium">{p.name}</span>
                <span className="text-label text-muted-foreground">{p.id}</span>
                <span className="text-label text-muted-foreground">
                  {p.enabled ? '启用中' : '已关闭'}
                </span>
              </div>
              <p className="truncate text-label text-muted-foreground">{p.rootUrl || p.baseUrl}</p>
              <p className="text-label text-muted-foreground">
                已发现 {p.exposed} 个暴露模型
                {p.models.length > 0 ? `：${p.models.slice(0, 4).join('、')}` : ''}
                {p.models.length > 4 ? ` 等 ${p.models.length} 个` : ''}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
