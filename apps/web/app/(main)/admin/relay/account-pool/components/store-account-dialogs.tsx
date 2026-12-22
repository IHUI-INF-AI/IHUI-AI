// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { toast } from '@/components/common/Toaster'

import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ihui/ui-react'
import { STORE_PLATFORMS } from '@ihui/shared/constants/store-platforms'
import { fetchApi } from '@/lib/api'
import { copyTextToClipboard } from '@/lib/clipboard'
import type { StoreProbeReport, StoreProbeRow } from '@/lib/tauri-bridge'
import { DataTable, type Column } from '@/components/data/DataTable'

/**
 * 程序发布账号的新增弹窗。
 *
 * 自持平台/名称/uid 与创建 mutation:父页只控制开关,成功后就地失效账号池查询。
 */
export function StoreAddDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const qc = useQueryClient()
  const [provider, setProvider] = React.useState(STORE_PLATFORMS[0]?.providerCode ?? '')
  const [name, setName] = React.useState('')
  const [uid, setUid] = React.useState('')

  const reset = () => {
    setProvider(STORE_PLATFORMS[0]?.providerCode ?? '')
    setName('')
    setUid('')
  }

  const createMut = useMutation({
    mutationFn: async (body: { providerCode: string; name: string; uid: string }) => {
      const r = await fetchApi<{ created: boolean; id: string }>(
        '/api/admin/relay/store-accounts',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
      )
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      toast.success('已新增程序发布账号')
      reset()
      onOpenChange(false)
      void qc.invalidateQueries({ queryKey: ['admin', 'relay', 'account-pool'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || '新增程序发布账号失败'),
  })

  const close = () => {
    if (createMut.isPending) return
    reset()
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(true) : close())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>新增程序发布账号</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>平台</Label>
            <Select value={provider} onValueChange={setProvider}>
              <SelectTrigger>
                <SelectValue placeholder="选择平台" />
              </SelectTrigger>
              <SelectContent>
                {STORE_PLATFORMS.map((p) => (
                  <SelectItem key={p.providerCode} value={p.providerCode}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="store-add-name">账号名称</Label>
            <Input
              id="store-add-name"
              value={name}
              maxLength={128}
              placeholder="例如:智汇AI社区"
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="store-add-uid">uid / 开发者 ID</Label>
            <Input
              id="store-add-uid"
              value={uid}
              maxLength={128}
              placeholder="同平台下唯一,用作账号切换与去重键"
              onChange={(e) => setUid(e.target.value)}
            />
          </div>
          <p className="text-label text-muted-foreground">
            新增后会在工作区内置浏览器中打开该平台后台;首次点「打开 /
            切换」登录一次,之后启动桌面端会自动打开并持续保活。
          </p>
        </div>
        <DialogFooter>
          <Button variant="tertiary" onClick={close}>
            取消
          </Button>
          <Button
            disabled={createMut.isPending || !name.trim() || !uid.trim()}
            onClick={() =>
              createMut.mutate({
                providerCode: provider,
                name: name.trim(),
                uid: uid.trim(),
              })
            }
          >
            {createMut.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            新增
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** 上架平台登录后的接口分析结果:只读表格 + 复制 JSON,不写任何账号数据。 */
export function StoreProbeDialog({
  probe,
  onOpenChange,
}: {
  probe: { title: string; report: StoreProbeReport } | null
  onOpenChange: (open: boolean) => void
}) {
  const probeColumns: Column<StoreProbeRow>[] = [
    { key: 'method', title: '方法', render: (r) => <span className="font-mono">{r.method}</span> },
    {
      key: 'path',
      title: '路径 / 查询',
      render: (r) => <span className="break-all font-mono">{r.path}</span>,
    },
    {
      key: 'count',
      title: '次数',
      align: 'right',
      render: (r) => <span className="font-mono">{r.count}</span>,
    },
    {
      key: 'headers',
      title: '请求头(脱敏)',
      render: (r) =>
        r.headers.length === 0 ? (
          <span className="text-muted-foreground">-</span>
        ) : (
          <div className="space-y-0.5">
            {r.headers.map((h, j) => (
              <div key={`${h.name}-${j}`} className="break-all font-mono">
                {h.name}: {h.value}
              </div>
            ))}
          </div>
        ),
    },
    {
      key: 'bodyKeys',
      title: '请求体参数名',
      render: (r) =>
        r.bodyKeys.length === 0 ? (
          <span className="text-muted-foreground">-</span>
        ) : (
          <span className="break-all font-mono">{r.bodyKeys.join(', ')}</span>
        ),
    },
    {
      key: 'replaySafe',
      title: '可重放',
      render: (r) =>
        r.replaySafe ? (
          <span className="text-emerald-600 dark:text-emerald-400">是</span>
        ) : (
          <span className="text-muted-foreground">否</span>
        ),
    },
  ]

  return (
    <Dialog open={probe !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>接口分析 · {probe?.title ?? ''}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="rounded-md bg-muted px-3 py-2 text-label">
            当前保活接口:
            {probe?.report.target ? (
              <code className="ml-1 font-mono">GET {probe.report.target}</code>
            ) : (
              <span className="ml-1 text-muted-foreground">未识别(回退站点根)</span>
            )}
            {probe?.report.targetSource ? (
              <Badge variant="outline" className="ml-2">
                {probe.report.targetSource === 'hint' ? '预置入口' : '运行时识别'}
              </Badge>
            ) : null}
          </div>
          <DataTable<StoreProbeRow>
            columns={probeColumns}
            data={probe?.report.rows ?? []}
            rowKey={(r, i) => `${r.method}-${r.path}-${i}`}
            emptyState="暂无接口记录"
            rowClassName="align-top"
            maxHeight={400}
          />
          <p className="text-label text-muted-foreground">
            请求头值只存在账号窗口的页面内存,展示时敏感值已脱敏;请求体只记录参数名、不记录值。POST
            等非 GET 请求只展示,不自动重放。至少出现 2 次的同源请求才会列出。
          </p>
        </div>
        <DialogFooter>
          <Button
            variant="tertiary"
            onClick={async () => {
              if (!probe) return
              const ok = await copyTextToClipboard(JSON.stringify(probe.report, null, 2))
              if (ok) toast.success('分析结果已复制')
              else toast.error('复制失败')
            }}
          >
            复制 JSON
          </Button>
          <Button onClick={() => onOpenChange(false)}>关闭</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
