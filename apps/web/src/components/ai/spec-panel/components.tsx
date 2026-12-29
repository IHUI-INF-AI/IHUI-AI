// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// Spec 模式面板:展示型子组件(从 spec-panel.tsx 抽取的头部/导航/工具区)
// 仅负责渲染,状态与事件来自 useSpecPanel 返回的 SpecPanelApi。

import { Eye, EyeOff } from '@/components/icons/lucide-safe'
import { History, Download, GitCompare, Play, Sparkles, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
import { SCOPE_OPTIONS, TAB_OPTIONS } from './constants'
import type { SpecPanelApi } from './useSpecPanel'
import { Loading, Button, TapTarget, NativeSelect, Input, StatusPill } from '@ihui/ui-react'

export function SpecScopeSelector({ p }: { p: SpecPanelApi }) {
  const { t } = p
  return (
    <div className="flex items-center gap-2">
      <span className="text-label text-muted-foreground">{t('scopeLabel')}</span>
      <div
        role="group"
        aria-label={t('scopeAriaLabel')}
        className="flex items-center rounded-md overflow-hidden"
      >
        {SCOPE_OPTIONS.map((opt, idx) => {
          const isActive = opt.type === p.scopeType
          const Icon = opt.icon
          return (
            <Tooltip key={opt.type} content={t(opt.label)}>
              <TapTarget
                type="button"
                onClick={() => p.setScopeType(opt.type)}
                aria-pressed={isActive}
                className={cn(
                  'flex h-7 items-center gap-1 px-2 text-label font-medium transition-colors',
                  idx < SCOPE_OPTIONS.length - 1 && 'border-line-container',
                  isActive
                    ? 'bg-cta text-cta-foreground'
                    : 'bg-muted text-muted-foreground hover:bg-muted/80',
                )}
              >
                <Icon className="h-3 w-3" />
                <span>{t(opt.label)}</span>
              </TapTarget>
            </Tooltip>
          )
        })}
      </div>
      {p.showPathInput && (
        <Input
          type="text"
          value={p.scopePath}
          onChange={(e) => p.setScopePath(e.target.value)}
          placeholder={
            p.scopeType === 'file' ? t('scopeFilePlaceholder') : t('scopeDirPlaceholder')
          }
          className="h-7 flex-1 rounded-md border border-line-container bg-background px-2 text-label text-foreground placeholder:text-muted-foreground focus:border-line-focus focus:outline-none"
        />
      )}
      <Button
        variant="bare"
        size="xs"
        type="button"
        onClick={p.handleGenerate}
        disabled={p.loading}
        className={cn(
          '',
          'flex shrink-0 whitespace-nowrap items-center gap-1 rounded-md px-3 text-label font-medium transition-colors',
          'bg-cta text-cta-foreground hover:bg-cta/90',
          p.loading && 'cursor-not-allowed opacity-60',
        )}
      >
        {p.loading ? (
          <Loading iconOnly size="md" className="h-3 w-3" />
        ) : (
          <Sparkles className="h-3 w-3" />
        )}
        <span>{p.loading ? t('generating') : t('generateAction')}</span>
      </Button>
    </div>
  )
}

export function SpecResultHeader({ p }: { p: SpecPanelApi }) {
  const { t } = p
  return (
    <div className="mt-2 flex items-center gap-2 text-label text-muted-foreground">
      <span>{t('fileStat', { count: p.result!.stats.files })}</span>
      <span>{t('symbolStat', { count: p.result!.stats.symbols })}</span>
      <span>{t('apiStat', { count: p.result!.stats.endpoints })}</span>
      <span>{t('modelStat', { count: p.result!.stats.schemas })}</span>
      <span>{t('durationStat', { ms: p.result!.durationMs })}</span>
      {/* 历史版本下拉 */}
      {p.history.length > 0 && (
        <div className="flex items-center gap-1">
          <History className="h-3 w-3" />
          <Tooltip content={t('historyVersion')}>
            <NativeSelect
              value={p.selectedVersion}
              onChange={(e) => void p.handleLoadVersion(e.target.value)}
              className="h-6 rounded-md border border-line-container bg-background px-1 text-label text-foreground"
            >
              <option value="latest">{t('latest')}</option>
              {p.history.map((h) => (
                <option key={h.timestamp} value={h.timestamp}>
                  {h.timestamp}
                </option>
              ))}
            </NativeSelect>
          </Tooltip>
        </div>
      )}
      {/* 对比当前 */}
      <Tooltip content={t('regenCompare')}>
        <span className="inline-flex">
          <Button
            variant="bare"
            type="button"
            onClick={p.handleDiff}
            disabled={p.diffLoading}
            className={cn(
              'h-auto',
              'flex items-center gap-1 rounded-md border border-line-container bg-background px-2 py-1 text-label text-foreground hover:bg-muted/60',
              p.diffLoading && 'cursor-not-allowed opacity-60',
            )}
          >
            {p.diffLoading ? (
              <Loading iconOnly size="md" className="h-3 w-3" />
            ) : (
              <GitCompare className="h-3 w-3" />
            )}
            <span>{t('compareCurrent')}</span>
          </Button>
        </span>
      </Tooltip>
      {/* 导出 */}
      <Button
        variant="outline"
        type="button"
        onClick={p.handleDownload}
        className="ml-auto flex items-center gap-1 rounded-md border border-line-container bg-background px-2 py-1 text-label text-foreground hover:bg-muted/60"
      >
        <Download className="h-3 w-3" />
        <span>{t('exportAction')}</span>
      </Button>
    </div>
  )
}

export function SpecTabNav({ p }: { p: SpecPanelApi }) {
  const { t } = p
  return (
    <div className="mt-2 flex items-center gap-1 pb-1">
      {TAB_OPTIONS.map((tab) => {
        const isActive = p.tabMode === tab.mode
        const Icon = tab.icon
        return (
          <Button
            size="2xs"
            variant="bare"
            key={tab.mode}
            type="button"
            onClick={() => p.setTabMode(tab.mode)}
            className={cn(
              'flex items-center gap-1 rounded-md font-medium transition-colors',
              isActive
                ? 'bg-primary/10 text-primary'
                : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
            )}
          >
            <Icon className="h-3 w-3" />
            <span>{t(tab.label)}</span>
          </Button>
        )
      })}
    </div>
  )
}

export function DiffView({
  diff,
  className,
  simple = false,
}: {
  diff: string
  className?: string
  simple?: boolean
}) {
  return (
    <pre className={cn('font-mono', className)}>
      {diff.split('\n').map((line, idx) => {
        const isAdd = line.startsWith('+') && !line.startsWith('+++')
        const isDel = line.startsWith('-') && !line.startsWith('---')
        const isHunk = line.startsWith('@@')
        const isHeader = line.startsWith('---') || line.startsWith('+++')
        return (
          <div
            key={idx}
            className={cn(
              'px-2 whitespace-pre-wrap break-all',
              isAdd && 'bg-green-500/10 text-green-700 dark:text-green-400',
              isDel && 'bg-red-500/10 text-red-700 dark:text-red-400',
              !simple && isHunk && 'text-cyan-600 dark:text-cyan-400',
              !simple && isHeader && 'text-muted-foreground',
              !isAdd && !isDel && !isHunk && !isHeader && 'text-muted-foreground',
              simple && !isAdd && !isDel && 'text-muted-foreground',
            )}
          >
            {line || ' '}
          </div>
        )
      })}
    </pre>
  )
}

export function SpecWatchControl({ p }: { p: SpecPanelApi }) {
  const { t } = p
  return (
    <div className="mt-3 flex items-center gap-2 pt-2">
      <Eye className="h-3 w-3 text-muted-foreground" />
      <span className="text-label text-muted-foreground">{t('watchLabel')}</span>
      <Button
        size="2xs"
        variant="bare"
        type="button"
        onClick={p.handleStartWatch}
        disabled={p.watchLoading || !p.activeWorkspacePath}
        className={cn(
          'flex shrink-0 whitespace-nowrap items-center gap-1 rounded-md border border-line-container bg-background text-foreground hover:bg-muted/60',
          (p.watchLoading || !p.activeWorkspacePath) && 'cursor-not-allowed opacity-60',
        )}
      >
        <Play className="h-3 w-3" />
        <span>{t('startAction')}</span>
      </Button>
      <Button
        size="2xs"
        variant="outline"
        type="button"
        onClick={p.refreshWatchStatus}
        disabled={p.watchLoading}
        className="flex shrink-0 whitespace-nowrap items-center gap-1 rounded-md border border-line-container bg-background text-foreground hover:bg-muted/60 disabled:opacity-60"
      >
        <EyeOff className="h-3 w-3" />
        <span>{t('refresh')}</span>
      </Button>
      {p.watchStatus?.watchers.length ? (
        <div className="flex flex-wrap items-center gap-1">
          {p.watchStatus.watchers.map((w) => (
            <Tooltip
              key={w.watchId}
              content={t('watchTooltip', { path: w.watchPath, started: w.startedAt })}
            >
              <StatusPill toneClassName="flex bg-muted/60 text-size-badge text-muted-foreground font-normal whitespace-normal">
                <span className="h-1.5 w-1.5 rounded-full bg-green-500" />
                <span>{w.watchId.slice(0, 8)}</span>
                <Tooltip content={t('stopListening')}>
                  <Button
                    variant="icon-muted"
                    size="icon-3xs"
                    type="button"
                    onClick={() => void p.handleStopWatch(w.watchId)}
                    className="text-red-500 hover:text-red-600"
                    aria-label={t('stopListening')}
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </Button>
                </Tooltip>
              </StatusPill>
            </Tooltip>
          ))}
        </div>
      ) : (
        <span className="text-size-badge text-muted-foreground">{t('noActiveWatch')}</span>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
