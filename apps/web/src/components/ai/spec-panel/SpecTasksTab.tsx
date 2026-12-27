// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// Spec 模式面板:任务拆分标签页
import { ListTree } from '@/components/icons/lucide-safe'
import { Download } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { SpecPanelApi } from './useSpecPanel'
import { PRIORITY_BADGE } from './constants'
import { Loading, Button } from '@ihui/ui-react'

export function SpecTasksTab({ p }: { p: SpecPanelApi }) {
  const { t } = p
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <Button
          size="xs"
          type="button"
          onClick={p.handleSplitTasks}
          disabled={p.tasksLoading}
          className={cn(
            'shrink-0 gap-1 whitespace-nowrap shadow-none [&_svg]:size-3',
            'bg-cta text-cta-foreground hover:bg-cta/90',
            p.tasksLoading && 'cursor-not-allowed opacity-60',
          )}
        >
          {p.tasksLoading ? (
            <Loading iconOnly size="md" className="h-3 w-3" />
          ) : (
            <ListTree className="h-3 w-3" />
          )}
          <span>{p.tasksLoading ? t('splitting') : t('splitTasks')}</span>
        </Button>
        {p.tasksResult?.tasks.length ? (
          <Button
            variant="outline"
            type="button"
            onClick={p.handleExportTasks}
            className="flex shrink-0 whitespace-nowrap items-center gap-1 rounded-md border border-line-container bg-background px-3 text-label text-foreground hover:bg-muted/60"
            size="xs"
          >
            <Download className="h-3 w-3" />
            <span>{t('exportToPlan')}</span>
          </Button>
        ) : null}
        {p.tasksResult?.fallback && (
          <span className="text-label text-amber-600 dark:text-amber-400">{t('fallbackMode')}</span>
        )}
      </div>
      {p.tasksResult?.tasks.length ? (
        <div className="max-h-[50vh] space-y-1 overflow-auto rounded-md bg-background p-2">
          {p.tasksResult.tasks.map((task, idx) => (
            <div key={idx} className="rounded-md bg-muted/40 p-2">
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    'rounded px-1.5 py-0.5 text-size-badge font-bold',
                    PRIORITY_BADGE[task.priority] || PRIORITY_BADGE.P2,
                  )}
                >
                  {task.priority}
                </span>
                <span className="rounded-md bg-muted px-1.5 py-0.5 text-size-badge text-muted-foreground">
                  {task.estimated_complexity}
                </span>
                <span className="text-label font-medium text-foreground">{task.title}</span>
              </div>
              {task.description && (
                <p className="mt-1 text-label text-muted-foreground">{task.description}</p>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="text-label text-muted-foreground p-2">{t('tasksEmptyHint')}</p>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠