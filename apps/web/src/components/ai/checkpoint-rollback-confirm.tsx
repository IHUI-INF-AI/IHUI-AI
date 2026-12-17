// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

// 回退影响预览确认层(遵循统一工程规范)。
// 打开时拉取 GET /api/checkpoints/{id}/impact,列出影响文件(路径 + 增/删徽章),
// 支持展开单文件 diff(复用 DiffPreview);确认后才由父级执行恢复。

import * as React from 'react'
import { Loader2, Check, ChevronDown, AlertTriangle } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  Button,
  Badge,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@ihui/ui-react'
import {
  getCheckpointImpact,
  type CheckpointScope,
  type CheckpointImpactResult,
} from '@/api/checkpoint-api'
import { prepareImpactFiles } from '@/components/ai/checkpoint-impact'
import { DiffPreview } from '@/components/ai/diff-preview'

interface CheckpointRollbackConfirmProps {
  open: boolean
  checkpointId: string
  sessionId: string
  scope: CheckpointScope
  checkpointLabel: string
  onConfirm: () => void | Promise<void>
  onClose: () => void
}

export function CheckpointRollbackConfirm({
  open,
  checkpointId,
  sessionId,
  scope,
  checkpointLabel,
  onConfirm,
  onClose,
}: CheckpointRollbackConfirmProps) {
  const t = useTranslations('ai.checkpointHistory')
  const [impact, setImpact] = React.useState<CheckpointImpactResult | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set())
  const [confirming, setConfirming] = React.useState(false)
  // D222:预览加载失败后必须给重试出口;自增即重新拉取影响范围,不另建状态机。
  const [reloadToken, setReloadToken] = React.useState(0)

  React.useEffect(() => {
    if (!open) return
    let alive = true
    setLoading(true)
    setError(null)
    setImpact(null)
    setExpanded(new Set())
    getCheckpointImpact(checkpointId, sessionId, scope)
      .then((data) => {
        if (alive) setImpact(data)
      })
      .catch(() => {
        // D222:失败原因不直接抛给用户,统一由「不可用 + 工作区未发生变化」说明承接。
        if (alive) setError(t('rollbackConfirmLoadFailed'))
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [open, checkpointId, sessionId, scope, t, reloadToken])

  if (!open) return null

  const prepared = impact ? prepareImpactFiles(impact.files) : null

  const toggle = (path: string) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(path)) next.delete(path)
      else next.add(path)
      return next
    })
  }

  const handleConfirm = async () => {
    setConfirming(true)
    try {
      await onConfirm()
    } catch {
      setConfirming(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !confirming && onClose()}>
      <DialogContent className="flex max-h-[80vh] max-w-lg flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" aria-hidden />
            <span className="min-w-0 break-words">{t('rollbackConfirmTitle')}</span>
          </DialogTitle>
          <DialogDescription className="break-words">{checkpointLabel}</DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-auto">
          {loading && (
            <div className="flex items-center gap-2 py-8 text-body text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              <span>{t('rollbackConfirmLoading')}</span>
            </div>
          )}
          {error && !loading && (
            /* D222:预览读不出来时必须明说"这次什么都没改",并给重试出口,
               而不是把原始错误串丢给用户 */
            <div
              className="space-y-2 rounded-md border border-stroke-danger-soft bg-destructive/5 px-3 py-2"
              role="alert"
              data-testid="rollback-confirm-unavailable"
            >
              <p className="text-body font-medium text-destructive">
                {t('rollbackUnavailableTitle')}
              </p>
              <p className="text-label text-destructive">{t('rollbackUnavailableDesc')}</p>
              <p className="text-size-caption text-muted-foreground">{error}</p>
              <Button
                variant="outline"
                size="sm"
                data-testid="rollback-confirm-retry"
                onClick={() => setReloadToken((n) => n + 1)}
              >
                {t('rollbackRetry')}
              </Button>
            </div>
          )}
          {impact && !loading && (
            <div className="space-y-2">
              {prepared && prepared.display.length > 0 ? (
                <>
                  <p className="text-label text-muted-foreground">{t('rollbackConfirmDesc')}</p>
                  {prepared.display.map((f) => {
                    const isOpen = expanded.has(f.path)
                    return (
                      <div
                        key={f.path}
                        className="rounded-md border border-stroke-default bg-muted/30 p-2"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="min-w-0 flex-1 truncate font-mono text-label">
                            {f.path}
                          </span>
                          <Badge className="border-transparent bg-emerald-500/15 text-emerald-600 hover:bg-emerald-500/15">
                            {t('rollbackConfirmAdded', { count: f.added })}
                          </Badge>
                          <Badge className="border-transparent bg-rose-500/15 text-rose-600 hover:bg-rose-500/15">
                            {t('rollbackConfirmDeleted', { count: f.deleted })}
                          </Badge>
                          <Button
                            variant="ghost"
                            size="xs"
                            className="px-2 text-label text-muted-foreground hover:text-primary"
                            onClick={() => toggle(f.path)}
                          >
                            <ChevronDown
                              className={`h-3 w-3 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                              aria-hidden
                            />
                            {isOpen ? t('rollbackConfirmHideDiff') : t('rollbackConfirmViewDiff')}
                          </Button>
                        </div>
                        {f.readError || f.snapshotError ? (
                          /* G-814423:任一侧"读不到" ⇒ 显式缺省态,不渲染
                             "空文件 vs 内容"的伪 diff(整文件新增/删除) */
                          <p
                            className="mt-1 flex items-center gap-1.5 text-size-caption text-amber-600 dark:text-amber-500"
                            data-testid="rollback-confirm-content-unreadable"
                          >
                            <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden />
                            {t('rollbackConfirmContentUnreadable')}
                          </p>
                        ) : (
                          <>
                            {f.contentTruncated && (
                              <p className="mt-1 text-size-caption text-muted-foreground">
                                {t('rollbackConfirmContentTruncated')}
                              </p>
                            )}
                            {isOpen && (
                              <div className="mt-2">
                                <DiffPreview
                                  oldContent={f.oldContent}
                                  newContent={f.newContent}
                                  filename={f.path}
                                />
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    )
                  })}
                  {prepared.truncated && (
                    <p className="text-label text-muted-foreground">
                      {t('rollbackConfirmMoreFiles', { count: prepared.remaining })}
                    </p>
                  )}
                </>
              ) : (
                <p className="rounded-md border border-stroke-default bg-muted/30 px-3 py-2 text-label text-muted-foreground">
                  {t('rollbackConfirmNoFiles', { count: impact.restored_message_count })}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-3">
          <Button variant="outline" size="sm" onClick={onClose} disabled={confirming}>
            {t('rollbackConfirmCancel')}
          </Button>
          <Button
            size="sm"
            onClick={() => void handleConfirm()}
            disabled={confirming || loading || error !== null}
          >
            {confirming ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <Check className="h-4 w-4" aria-hidden />
            )}
            <span>{t('rollbackConfirmConfirm')}</span>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default CheckpointRollbackConfirm
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
