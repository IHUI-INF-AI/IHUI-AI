// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  FileText,
  Label,
  Loader2,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ihui/ui-react'

import {
  EXAMPLE_JSON,
  IMPORT_STATUS_LABEL,
  PROVIDER_OPTIONS,
  textareaClass,
  type ImportResult,
  type ProviderCode,
} from '../account-pool-shared'
import { importRelayAccounts, providerFromPayload } from '../account-import'
import { AdminTable } from '@/components/common'

/**
 * 导入账号弹窗(2026-12-12 从 3000 行页面抽出)
 *
 * 自己持有平台、JSON、文件名、拖拽态与导入结果;父页面只留 open 与「导入完成后
 * 清掉一键重登态」一个回调。
 *
 * 顺带修掉一个真实使用不便:JSON 顶层带 providerCode 时,旧代码先 setState 再立刻
 * 读旧 state,首次提交仍报「请选择平台」,必须点第二次。这里改为把识别结果作为本次
 * 提交的局部值,一次就过。
 */
export function ImportAccountDialog({
  open,
  onOpenChange,
  onImported,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onImported?: (result: ImportResult) => void
}) {
  const qc = useQueryClient()
  const fileRef = React.useRef<HTMLInputElement | null>(null)
  const [provider, setProvider] = React.useState<ProviderCode | ''>('')
  const [text, setText] = React.useState('')
  const [result, setResult] = React.useState<ImportResult | null>(null)
  const [dragOver, setDragOver] = React.useState(false)
  const [fileName, setFileName] = React.useState('')

  const reset = React.useCallback(() => {
    setProvider('')
    setText('')
    setResult(null)
    setDragOver(false)
    setFileName('')
  }, [])

  const importMut = useMutation({
    mutationFn: importRelayAccounts,
    onSuccess: (d) => {
      setResult(d)
      setFileName('')
      toast.success(
        `导入完成:新增 ${d.imported} / 更新 ${d.updated} / 跳过 ${d.skipped} / 失败 ${d.failed}`,
      )
      onImported?.(d)
      void qc.invalidateQueries({ queryKey: ['admin', 'relay', 'account-pool'] })
    },
    onError: (e: Error) => toast.error(e.message || '导入失败'),
  })

  const applyFile = (file: File | null | undefined): void => {
    if (!file) return
    const name = file.name || 'pasted.json'
    if (!/\.(json|txt)$/i.test(name)) {
      toast.error('只接受 .json / .txt 账号导出文件')
      return
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.error(`文件过大(${Math.round(file.size / 1048576)}MB),单次上限 8MB`)
      return
    }
    file
      .text()
      .then((t) => {
        if (!t.trim()) {
          toast.error('文件是空的')
          return
        }
        setText(t)
        setFileName(name)
        toast.success(`已读取「${name}」,点「提交导入」入池`)
      })
      .catch(() => toast.error('读取文件失败,请改用「粘贴」'))
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const raw = text.trim()
    if (!raw) {
      toast.error('把 .json 拖进来、点「选文件」,或直接粘贴账号导出 JSON')
      return
    }
    let accounts: unknown[]
    let parsedTop: unknown
    try {
      parsedTop = JSON.parse(raw)
      if (Array.isArray(parsedTop)) {
        accounts = parsedTop
      } else if (
        parsedTop &&
        typeof parsedTop === 'object' &&
        Array.isArray((parsedTop as { accounts?: unknown }).accounts)
      ) {
        accounts = (parsedTop as { accounts: unknown[] }).accounts
      } else if (parsedTop && typeof parsedTop === 'object' && !Array.isArray(parsedTop)) {
        // 单条账号对象也吃(最傻瓜:workbuddy-switch 等工具常一文件一号)
        accounts = [parsedTop]
      } else {
        toast.error('JSON 需为账号数组、{ accounts: [...] } 整包或单条对象')
        return
      }
    } catch {
      toast.error('JSON 解析失败,请检查格式')
      return
    }

    // 导出包顶层自带 providerCode 时自动选平台(用户手选过则尊重手选)。
    // 注意用局部值参与本次校验,不能 setState 后立刻读旧 state。
    const detected = providerFromPayload(parsedTop)
    if (!provider && detected) setProvider(detected)
    const effectiveProvider = provider || detected
    if (!effectiveProvider) {
      toast.error('请选择平台(或让导出 JSON 顶层带 providerCode)')
      return
    }
    if (accounts.length === 0) {
      toast.error('accounts 为空')
      return
    }
    if (accounts.length > 500) {
      toast.error(`单次最多导入 500 条,当前 ${accounts.length} 条`)
      return
    }
    importMut.mutate({ providerCode: effectiveProvider, accounts })
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset()
        onOpenChange(next)
      }}
    >
      <DialogContent className="max-w-2xl">
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>导入账号</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>平台</Label>
              <Select
                value={provider || 'none'}
                onValueChange={(v) => v !== 'none' && setProvider(v as ProviderCode)}
              >
                <SelectTrigger aria-label="导入平台">
                  <SelectValue placeholder="选择平台" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none" disabled>
                    选择平台
                  </SelectItem>
                  {PROVIDER_OPTIONS.map((p) => (
                    <SelectItem key={p} value={p}>
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="a-import-json">账号导出 JSON</Label>
              <div className="flex items-center gap-1">
                <input
                  ref={fileRef}
                  type="file"
                  accept=".json,.txt,application/json,text/plain"
                  className="hidden"
                  onChange={(e) => applyFile(e.target.files?.[0])}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  className="px-2 text-label"
                  onClick={() => fileRef.current?.click()}
                >
                  <FileText className="mr-1 h-3 w-3" />
                  选文件
                </Button>
              </div>
            </div>
            <textarea
              id="a-import-json"
              rows={10}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onDragOver={(e) => {
                e.preventDefault()
                setDragOver(true)
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault()
                setDragOver(false)
                applyFile(e.dataTransfer.files?.[0])
              }}
              placeholder='把 .json 备份文件拖进来 / 点「选文件」;也支持粘贴整包 { "accounts": [...] }、裸数组、单条,以及 workbuddy-switch 等第三方导出(access_token 形状由服务端自动归一)'
              className={
                textareaClass +
                ' transition-colors' +
                (dragOver
                  ? ' border-brand-accent-deep bg-primary/5 ring-1 ring-stroke-selected/40'
                  : '')
              }
            />
            <p className="text-label text-muted-foreground">
              {fileName
                ? `已载入文件 ${fileName}（点「提交导入」才写进号池）`
                : '字段:name / token / refreshToken / deviceId / machineId / enabled / cookies(proxyUrl 可选);第三方导出自动识别。示例:'}
            </p>
            <pre className="max-h-40 overflow-auto rounded-md bg-muted/50 p-2 text-label text-muted-foreground">
              {EXAMPLE_JSON}
            </pre>
          </div>
          {result && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-label">
                <span className="text-muted-foreground">导入结果(共 {result.total} 条):</span>
                <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 text-emerald-600 dark:text-emerald-400">
                  新增 {result.imported}
                </span>
                <span className="rounded-md bg-blue-500/10 px-2 py-0.5 text-blue-600 dark:text-blue-400">
                  更新 {result.updated}
                </span>
                <span className="rounded-md bg-muted px-2 py-0.5 text-muted-foreground">
                  跳过 {result.skipped}
                </span>
                <span className="rounded-md bg-red-500/10 px-2 py-0.5 text-red-600 dark:text-red-400">
                  失败 {result.failed}
                </span>
              </div>
              <div className="max-h-60 overflow-auto rounded-md border border-border">
                <AdminTable className="w-full text-label">
                  <thead className="bg-muted/50 text-muted-foreground">
                    <tr>
                      <th className="px-2 py-1 text-left">#</th>
                      <th className="px-2 py-1 text-left">名称</th>
                      <th className="px-2 py-1 text-left">uid</th>
                      <th className="px-2 py-1 text-left">状态</th>
                      <th className="px-2 py-1 text-left">原因</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.items.map((it) => (
                      <tr
                        key={it.index}
                        className={
                          it.status === 'failed'
                            ? 'bg-red-500/5 text-red-600 dark:text-red-400'
                            : ''
                        }
                      >
                        <td className="px-2 py-1 tabular-nums">{it.index}</td>
                        <td className="px-2 py-1">{it.name ?? '-'}</td>
                        <td className="px-2 py-1 font-mono">{it.uid ?? '-'}</td>
                        <td className="px-2 py-1">{IMPORT_STATUS_LABEL[it.status] ?? it.status}</td>
                        <td
                          className="max-w-[16rem] truncate px-2 py-1"
                          title={it.reason ?? undefined}
                        >
                          {it.reason ?? '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </AdminTable>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                reset()
                onOpenChange(false)
              }}
            >
              关闭
            </Button>
            <Button type="submit" disabled={importMut.isPending}>
              {importMut.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              提交导入
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
