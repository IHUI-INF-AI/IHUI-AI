// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Monitor } from 'lucide-react'

import type { DownloadPlatform } from '@/config/downloads.config'
import { AppleIcon } from '@/lib/downloads'
import { InstallCommandBlock } from './InstallCommandBlock'

/**
 * CLI 的 npm 安装命令。
 * 包名是 unscoped 的 `ihui-cli`(apps/cli/package.json),不是 `@ihui/cli` ——
 * 该 scope 在 npm 上属于第三方,写成 scoped 会让用户装到别人的包。
 * 复制按钮与代码块共用此常量,避免两处漂移。
 */
const CLI_INSTALL_COMMAND = 'npm install -g ihui-cli'

/**
 * 安装指南内容(基于 platform 渲染不同形式):
 *  - cli:显示 npm install 命令(可复制)
 *  - extension:显示加载步骤 + 命令
 *  - 其他:显示纯文本指南
 */
export function InstallGuideContent({
  platform,
  t,
  guideKey,
}: {
  platform: DownloadPlatform
  t: (key: string) => string
  guideKey: string
}) {
  const guideText = t(guideKey)

  // CLI:渲染 npm 命令块(可复制)
  if (platform === 'cli') {
    return (
      <div className="space-y-3">
        <p className="whitespace-pre-line text-body text-muted-foreground">{guideText}</p>
        <InstallCommandBlock
          command={CLI_INSTALL_COMMAND}
          copyLabel={t('downloadCopy')}
          copiedLabel={t('downloadCopied')}
          hint={
            <>
              {t('downloadCliUsageHint')} <code className="font-mono">ihui --help</code>
            </>
          }
        />
      </div>
    )
  }

  // Extension:渲染加载步骤 + 命令
  if (platform === 'extension') {
    return (
      <div className="space-y-3">
        <p className="whitespace-pre-line text-body text-muted-foreground">{guideText}</p>
        <ol className="ml-4 list-decimal space-y-1 text-body text-muted-foreground">
          <li>{t('downloadExtensionStep1')}</li>
          <li>{t('downloadExtensionStep2')}</li>
          <li>{t('downloadExtensionStep3')}</li>
          <li>{t('downloadExtensionStep4')}</li>
        </ol>
      </div>
    )
  }

  // Desktop:把 Windows / macOS 两段拆成并列的 OS 卡片,避免整块大段白底文字
  if (platform === 'desktop') {
    const lines = guideText.split(/\r?\n/).filter((line) => line.trim())
    return (
      <div className="grid gap-3 md:grid-cols-2">
        {lines.map((line, index) => {
          const match = line.match(/^([^:：]{1,30})[:：]\s*(.*)$/s)
          const heading = match?.[1] ?? (index === 0 ? 'Windows' : 'macOS')
          const desc = match?.[2] ?? line
          const isWindows = /windows/i.test(heading)
          const Icon = isWindows ? Monitor : AppleIcon
          return (
            <div
              key={`${heading}-${index}`}
              className="rounded-lg border border-line-container bg-background p-3.5"
            >
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted text-foreground">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <p className="text-body font-medium text-foreground">{heading}</p>
              </div>
              <p className="mt-2.5 text-label leading-relaxed text-muted-foreground">{desc}</p>
            </div>
          )
        })}
      </div>
    )
  }

  // 其他:纯文本
  return (
    <p className="px-4 py-4 whitespace-pre-line text-body text-muted-foreground">{guideText}</p>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
