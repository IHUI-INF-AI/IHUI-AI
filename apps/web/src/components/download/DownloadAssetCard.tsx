// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Download, HardDrive, Monitor } from 'lucide-react'

import { cn } from '@/lib/utils'
import { assetNameFromHref, isSafeAssetName } from '@/lib/desktop-download-leg'
import { AppleIcon } from '@/lib/downloads'
import { TapTarget, Card } from '@ihui/ui-react'
import {
  formatFileSize,
  type DownloadAsset,
  type DownloadPlatform,
} from '@/config/downloads.config'
import { useDownloadTrack } from '@ihui/shared/hooks'

import { isTauri, openExternalUrl } from '@/lib/tauri-bridge'

/** 单个下载资源卡片(format / arch / size + 下载按钮) */
export function DownloadAssetCard({
  asset,
  label,
  t,
  platform,
}: {
  asset: DownloadAsset
  label: string
  t: (key: string) => string
  platform: DownloadPlatform
}) {
  const trackDownload = useDownloadTrack()
  const isExternal = /^https?:/.test(asset.href)
  // 桌面端的一击交同源解析器 `/dl/desktop`(优先同域自建直连:Windows zip→/dl/update、已镜像包→/downloads/desktop,
  // 未镜像的回退 GitHub Releases 权威腿；旧平台 腿已彻底弃用)。
  // 判据全在服务端那一份(`lib/desktop-download-leg.ts` + `config/desktop-feed-live.ts`),这里只负责
  // "文件名不合法 / 不是桌面端 ⇒ 原样直链",不在前端猜第二条腿,也不给小程序/RN 那两端换语义。
  const assetName = platform === 'desktop' ? assetNameFromHref(asset.href) : ''
  const legHref =
    /^https?:/.test(asset.href) && assetName && isSafeAssetName(assetName)
      ? `/dl/desktop?file=${encodeURIComponent(assetName)}`
      : asset.href
  const sizeLabel = formatFileSize(asset.sizeBytes)
  const isMacAsset = /mac|pkg/i.test(asset.format)
  const isWindowsAsset = /win/i.test(asset.format)
  const AssetIcon = isMacAsset ? AppleIcon : isWindowsAsset ? Monitor : Download

  return (
    <Card className="flex flex-col overflow-hidden p-0">
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
              <AssetIcon className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-heading font-semibold text-foreground">
                {asset.format}
              </h3>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-label text-muted-foreground">
                {asset.arch && (
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full bg-neutral-400 dark:bg-neutral-500"
                    />
                    {asset.arch}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <HardDrive className="h-3 w-3" aria-hidden="true" />
                  {sizeLabel}
                </span>
              </p>
            </div>
          </div>
        </div>
        {asset.sha256 && (
          <p className="mt-4 truncate rounded-md bg-muted-soft px-2.5 py-1.5 font-mono text-size-caption text-muted-foreground">
            SHA256: {asset.sha256.slice(0, 8)}…
          </p>
        )}
      </div>
      <div className="border-t border-line-divider p-3 sm:px-4">
        <TapTarget asChild><a
          href={legHref}
          target={isExternal ? '_blank' : undefined}
          rel={isExternal ? 'noopener noreferrer' : undefined}
          onClick={(e) => {
            trackDownload(platform, 'detail_page', asset.href)
            if (!isExternal) return
            // 与侧栏下载栏同一口径(2026-12-30):桌面壳主窗会拦掉 target=_blank/window.open,
            // 浏览器里给附件开新标签页只会留下空白页。桌面端改走系统默认浏览器;
            // 安卓安装包在浏览器里同页发起下载(附件响应不会离开当前页)。
            if (isTauri()) {
              e.preventDefault()
              void openExternalUrl(new URL(legHref, window.location.origin).toString())
              return
            }
            if (platform === 'android-apk') {
              e.preventDefault()
              window.location.assign(legHref)
            }
          }}
          className={cn(
            'inline-flex h-10 w-full shrink-0 items-center justify-center gap-1.5 rounded-md bg-cta px-4 text-body font-medium text-cta-foreground transition-colors hover:bg-cta/90 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus',
          )}
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>{t('downloadNow')}</span>
          <span className="sr-only">— {label}</span>
        </a></TapTarget>
      </div>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
