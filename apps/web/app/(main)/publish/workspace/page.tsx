// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 作品库 — 抖音本人账号的官方只读数据面 + 按 IHUI 用户隔离的登录生命周期。
 *
 * 数据只读:作品列表 / 官方文本 / 收藏;登录与退出只改当前 IHUI 用户自己的 CLI 凭据。
 * 写入(发布、评论、点赞)不在此页,走原有发布链路。
 * 状态机在 useDouyinWorkspace,本文件只负责排版。
 */
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { Loading, Button, StatusPill } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'
import { Download } from 'lucide-react'

import { Empty, PageShell } from '@/components/common'
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog'
import { useToast } from '@/hooks/use-toast'
import { AccountStatusCard } from './AccountStatusCard'
import { VideoCard } from './VideoCard'
import { useDouyinWorkspace } from './useDouyinWorkspace'
import type { DouyinVideo } from './types'
import { cn } from '@/lib/utils'

function csvCell(value: string | number | null): string {
  const raw = value === null ? '' : String(value)
  // Excel 公式注入防护:标题等用户内容若以 = + - @ 开头,先加单引号再转义。
  const text = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function exportCsv(items: DouyinVideo[], kind: 'videos' | 'favorites'): void {
  const header = [
    'itemId',
    'title',
    'createTime',
    'digg',
    'comment',
    'share',
    'collect',
    'shareUrl',
  ]
  const rows = items.map((item) =>
    [
      item.itemId,
      item.title,
      item.createTimeMs ? new Date(item.createTimeMs).toISOString() : '',
      item.digg,
      item.comment,
      item.share,
      item.collect,
      item.shareUrl ?? '',
    ]
      .map(csvCell)
      .join(','),
  )
  const blob = new Blob(['\uFEFF' + [header.join(','), ...rows].join('\n')], {
    type: 'text/csv;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `douyin-${kind}-${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function WorkspacePage() {
  const t = useTranslations('publish.workspace')
  const ws = useDouyinWorkspace()
  const toast = useToast()
  const [exporting, setExporting] = React.useState(false)
  const [logoutOpen, setLogoutOpen] = React.useState(false)

  const handleExport = async (): Promise<void> => {
    setExporting(true)
    try {
      const all = await ws.loadAll()
      if (all.length === 0) return
      exportCsv(all, ws.tab)
    } catch (err) {
      toast.error(toUserFriendlyMessage(err) || t('errExport'))
    } finally {
      setExporting(false)
    }
  }

  return (
    <PageShell className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold">{t('title')}</h2>
          <p className="text-label text-muted-foreground">{t('subtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            type="button"
            className="inline-flex items-center gap-1 rounded-md border border-line-container px-2 py-1 text-label hover:bg-accent/50 disabled:opacity-50"
            onClick={() => void handleExport()}
            disabled={ws.items.length === 0 || exporting}
          >
            {exporting ? (
              <Loading iconOnly size="md" className="h-3.5 w-3.5" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            {t('exportCsv')}
          </Button>
          <StatusPill className="rounded-md bg-muted px-2 py-0.5 text-label text-muted-foreground">
            {t('readOnly')}
          </StatusPill>
        </div>
      </div>

      <AccountStatusCard
        status={ws.status}
        statusLoading={ws.statusLoading}
        loginPhase={ws.loginPhase}
        qrUrl={ws.qrUrl}
        loggingOut={ws.loggingOut}
        onRefresh={() => void ws.refresh()}
        onLogin={() => void ws.startLogin()}
        onLogout={() => setLogoutOpen(true)}
      />

      <div className="flex items-center gap-1 rounded-md bg-muted/30 p-1">
        {(['videos', 'favorites'] as const).map((kind) => (
          <Button
            variant="bare"
            key={kind}
            type="button"
            onClick={() => ws.switchTab(kind)}
            className={cn(
              'h-auto',
              ws.tab === kind
                ? 'rounded-md bg-card px-3 py-1.5 text-body font-medium shadow-elevation-sm'
                : 'rounded-md px-3 py-1.5 text-body text-muted-foreground hover:text-foreground',
            )}
          >
            {kind === 'videos' ? t('videosTab') : t('favoritesTab')}
          </Button>
        ))}
      </div>

      {ws.listLoading && ws.items.length === 0 ? (
        <div className="flex items-center justify-center py-10">
          <Loading iconOnly size="md" className="h-5 w-5 text-muted-foreground" />
        </div>
      ) : ws.items.length === 0 ? (
        <Empty
          title={ws.tab === 'videos' ? t('emptyVideos') : t('emptyFavorites')}
          description={ws.loggedIn ? undefined : t('expiresHint')}
          action={
            ws.loggedIn ? undefined : (
              <Button
                type="button"
                className="rounded-md bg-cta px-3 py-1.5 text-label text-cta-foreground hover:opacity-90"
                onClick={() => void ws.startLogin()}
              >
                {t('login')}
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-2">
          {ws.items.map((video) => (
            <VideoCard
              key={video.itemId}
              video={video}
              transcript={ws.transcripts[video.itemId]}
              onLoadTranscript={(id) => void ws.loadTranscript(id)}
            />
          ))}
          {ws.hasMore && (
            <Button
              variant="outline"
              type="button"
              className="w-full rounded-md border border-line-container py-2 text-label hover:bg-accent/50"
              onClick={() => void ws.loadMore()}
              disabled={ws.listLoading}
            >
              {ws.listLoading ? t('loginWaiting') : t('loadMore')}
            </Button>
          )}
        </div>
      )}

      <ConfirmDialog
        open={logoutOpen}
        title={t('logoutConfirmTitle')}
        description={t('logoutConfirmDesc')}
        confirmText={t('logout')}
        cancelText={t('cancel')}
        variant="destructive"
        onConfirm={() => {
          setLogoutOpen(false)
          void ws.logout()
        }}
        onCancel={() => setLogoutOpen(false)}
      />
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
