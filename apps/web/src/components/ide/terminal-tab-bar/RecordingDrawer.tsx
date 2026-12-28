// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { X, Play, Clock } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
import type { TerminalRecordingListItem } from '@ihui/types'
import { useTranslations } from 'next-intl'
// 2026-09-15 治理:浮层定位/portal/关闭逻辑统一收敛到 PortalPanel
import { PortalPanel } from '@/components/feedback/portal-panel'
import { formatRecordingDuration, formatRecordingStartedAt } from './model'
import { Button } from '@ihui/ui-react'
import { IconDeleteButton } from '@/components/common/row-delete-button'
import { formatUnreadBadgeText } from '@ihui/shared/ui/unread-badge-spec'

interface RecordingDrawerProps {
  recordings: TerminalRecordingListItem[]
  /** 打开抽屉时触发(拉取最新列表) */
  onRefresh: () => void
  /** 回放录制(POST /recordings/:id/play) */
  onPlay: (recordingId: string) => void
  /** 删除录制(DELETE /recordings/:id) */
  onDelete: (recordingId: string) => void
}

/**
 * 录制列表抽屉 — 触发按钮 + 计数徽章 + 列表(回放/删除操作)。
 * 打开态自持;打开时调用 onRefresh 拉取最新列表,外部点击自动关闭。
 */
export function RecordingDrawer({ recordings, onRefresh, onPlay, onDelete }: RecordingDrawerProps) {
  const t = useTranslations('ide')
  const [open, setOpen] = React.useState(false)
  const drawerRef = React.useRef<HTMLDivElement>(null)

  // 打开时拉取最新列表
  React.useEffect(() => {
    if (open) onRefresh()
  }, [open, onRefresh])

  return (
    <div className="relative flex items-center" ref={drawerRef}>
      <Tooltip content={t('terminalTabBar.recordingList')}>
        <Button
          variant="bare"
          size="icon-3xs"
          type="button"
          className={cn(
            'flex items-center justify-center rounded-md text-muted-foreground transition-colors',
            'hover:bg-background hover:text-foreground',
            open && 'bg-background text-foreground',
          )}
          onClick={() => setOpen((v) => !v)}
          aria-label={t('terminalTabBar.recordingList')}
        >
          <Clock className="h-3 w-3" />
        </Button>
      </Tooltip>
      {recordings.length > 0 && (
        <span className="absolute -right-0.5 -top-0.5 flex h-3 min-w-3 items-center justify-center rounded-md bg-accent px-0.5 text-size-badge font-medium text-accent-foreground">
          {formatUnreadBadgeText(recordings.length)}
        </span>
      )}
      <PortalPanel
        open={open}
        anchorRef={drawerRef}
        onClose={() => setOpen(false)}
        side="bottom"
        align="end"
        gap={4}
        className="w-80 max-w-[calc(100cqw-1rem)] overflow-hidden rounded-xl border border-line-container-strong bg-popover shadow-elevation-md"
      >
        <div className="flex items-center justify-between bg-muted/40 px-2.5 py-1.5">
          <span className="text-size-badge uppercase tracking-wide text-muted-foreground">
            {t('terminalTabBar.recordingListWithCount', { count: recordings.length })}
          </span>
          <Button
            variant="bare"
            size="icon-3xs"
            type="button"
            className="flex text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            onClick={() => setOpen(false)}
            aria-label={t('terminalPanel.close')}
          >
            <X className="h-3 w-3" />
          </Button>
        </div>
        <div className="max-h-80 overflow-y-auto">
          {recordings.length === 0 ? (
            <div className="px-2.5 py-4 text-center text-label text-muted-foreground">
              {t('terminalTabBar.noRecordingsHint')}
            </div>
          ) : (
            recordings.map((rec) => (
              <div
                key={rec.id}
                className="group flex items-center gap-2 px-2.5 py-1.5 text-label transition-colors hover:bg-accent"
              >
                <Play className="h-3 w-3 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-foreground">
                    {rec.title ||
                      t('terminalTabBar.defaultRecTitle', {
                        time: formatRecordingStartedAt(rec.startedAt),
                      })}
                  </div>
                  <div className="flex items-center gap-2 text-size-badge text-muted-foreground">
                    <span>{formatRecordingStartedAt(rec.startedAt)}</span>
                    <span>{formatRecordingDuration(rec.durationMs)}</span>
                    <span>{t('terminalTabBar.eventCount', { count: rec.eventCount })}</span>
                  </div>
                </div>
                <Tooltip content={t('terminalTabBar.play')}>
                  <Button
                    variant="bare"
                    size="icon-3xs"
                    type="button"
                    className="flex shrink-0 text-muted-foreground opacity-0 transition-opacity hover:bg-accent hover:text-foreground group-hover:opacity-100 group-focus-within:opacity-100"
                    onClick={(e) => {
                      e.stopPropagation()
                      onPlay(rec.id)
                      setOpen(false)
                    }}
                    aria-label={t('terminalTabBar.play')}
                  >
                    <Play className="h-3 w-3" />
                  </Button>
                </Tooltip>
                <Tooltip content={t('terminalTabBar.delete')}>
                  <IconDeleteButton
                    as="tap"
                    type="button"
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-opacity hover:bg-destructive/15 hover:text-destructive group-hover:opacity-100 group-focus-within:opacity-100"
                    onClick={(e) => {
                      e.stopPropagation()
                      onDelete(rec.id)
                    }}
                    aria-label={t('terminalTabBar.delete')}
                    iconClassName={'h-3 w-3'}
                  />
                </Tooltip>
              </div>
            ))
          )}
        </div>
      </PortalPanel>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
