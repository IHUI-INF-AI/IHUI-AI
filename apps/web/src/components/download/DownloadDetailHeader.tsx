// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Calendar, CheckCircle2, Package } from 'lucide-react'

import { Card, StatusPill } from '@ihui/ui-react'
import type { PlatformMeta } from '@/config/downloads.config'
import type { DownloadEntry } from '@/lib/downloads'

/**
 * 详情页头部卡:平台图标 + 名称 + 版本 + 发布日期 + 状态徽章。
 *
 * `isAvailable` 由调用方按 `isPlatformLaunched(meta)` 传入 —— 徽章与「尚未上线」态的
 * 可选平台清单必须是同一个判据,不能在这里再算一遍。
 */
export function DownloadDetailHeader({
  icon: Icon,
  label,
  desc,
  meta,
  isAvailable,
  t,
}: {
  icon: DownloadEntry['icon']
  label: string
  /** 平台一句话说明（来自 DOWNLOADS 的 descKey，可选） */
  desc?: string
  meta: PlatformMeta
  isAvailable: boolean
  t: (key: string) => string
}) {
  return (
    <Card className="mb-6 overflow-hidden border-0 bg-cta p-0 text-cta-foreground">
      <div className="p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-cta-foreground/10 text-cta-foreground">
              <Icon className="h-8 w-8" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="page-title flex-wrap text-cta-foreground">
                <span>{label}</span>
                {meta.version && (
                  <StatusPill className="rounded-md bg-cta-foreground/15 px-2 py-0.5 text-label font-medium text-cta-foreground">
                    v{meta.version}
                  </StatusPill>
                )}
              </h1>
              {desc && <p className="page-subtitle text-cta-foreground/70">{desc}</p>}
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-label text-cta-foreground/70">
                {meta.releaseDate && (
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    {meta.releaseDate}
                  </span>
                )}
                {isAvailable ? (
                  <span className="inline-flex items-center gap-1.5 text-cta-foreground">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {t('downloadAvailable')}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5">
                    <Package className="h-3.5 w-3.5" aria-hidden="true" />
                    {t('downloadComingSoon')}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
