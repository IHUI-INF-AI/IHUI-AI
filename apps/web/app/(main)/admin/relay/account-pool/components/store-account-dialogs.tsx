// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'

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
import type { StoreProbeReport } from '@/lib/tauri-bridge'
import { AdminTable } from '@/components/common'

/**
 * 应用上架平台账号的新增弹窗。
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
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      toast.success('已新增应用上架平台账号')
      reset()
      onOpenChange(false)
      void qc.invalidateQueries({ queryKey: ['admin', 'relay', 'account-pool'] })
    },
    onError: (e: Error) => toast.error(e.message || '新增应用上架平台账号失败'),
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
          <DialogTitle>新增应用上架平台账号</DialogTitle>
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
            新增后立即拥有独立的浏览器配置;首次点「打开 / 切换」登录一次,之后随时切回该账号。
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={close}>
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
          <div className="max-h-[50vh] overflow-auto rounded-md border border-border">
            <AdminTable className="w-full text-label">
              <thead className="sticky top-0 bg-muted text-label uppercase text-muted-foreground">
                <tr>
                  <th className="px-2 py-1.5 text-left">方法</th>
                  <th className="px-2 py-1.5 text-left">路径 / 查询</th>
                  <th className="px-2 py-1.5 text-right">次数</th>
                  <th className="px-2 py-1.5 text-left">请求头(脱敏)</th>
                  <th className="px-2 py-1.5 text-left">请求体参数名</th>
                  <th className="px-2 py-1.5 text-left">可重放</th>
                </tr>
              </thead>
              <tbody>
                {(probe?.report.rows ?? []).map((r, i) => (
                  <tr key={`${r.method}-${r.path}-${i}`} className="align-top even:bg-muted/30">
                    <td className="px-2 py-1.5 font-mono">{r.method}</td>
                    <td className="max-w-[22rem] break-all px-2 py-1.5 font-mono">{r.path}</td>
                    <td className="px-2 py-1.5 text-right font-mono">{r.count}</td>
                    <td className="max-w-[18rem] px-2 py-1.5 font-mono">
                      {r.headers.length === 0 ? (
                        <span className="text-muted-foreground">-</span>
                      ) : (
                        <div className="space-y-0.5">
                          {r.headers.map((h, j) => (
                            <div key={`${h.name}-${j}`} className="break-all">
                              {h.name}: {h.value}
                            </div>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="max-w-[14rem] break-all px-2 py-1.5 font-mono">
                      {r.bodyKeys.length === 0 ? (
                        <span className="text-muted-foreground">-</span>
                      ) : (
                        r.bodyKeys.join(', ')
                      )}
                    </td>
                    <td className="px-2 py-1.5">
                      {r.replaySafe ? (
                        <span className="text-emerald-600 dark:text-emerald-400">是</span>
                      ) : (
                        <span className="text-muted-foreground">否</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </AdminTable>
          </div>
          <p className="text-label text-muted-foreground">
            请求头值只存在账号窗口的页面内存,展示时敏感值已脱敏;请求体只记录参数名、不记录值。POST
            等非 GET 请求只展示,不自动重放。至少出现 2 次的同源请求才会列出。
          </p>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={async () => {
              if (!probe) return
              try {
                await navigator.clipboard.writeText(JSON.stringify(probe.report, null, 2))
                toast.success('分析结果已复制')
              } catch {
                toast.error('复制失败')
              }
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
