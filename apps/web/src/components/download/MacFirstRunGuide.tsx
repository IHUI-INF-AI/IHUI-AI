// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ShieldAlert } from 'lucide-react'

/**
 * macOS 首次安装引导（2026-12-28 立；同日随 PKG 安装包更新）。
 *
 * 背景：macOS 通用版 PKG 安装包未做 Apple 开发者公证，下载后首次双击会被 Gatekeeper 拦截
 * （弹窗只有「完成」），需到「系统设置 → 隐私与安全性」底部点「仍要打开」后进入安装器。
 * 下载页按访问者系统只展示对应端的首次运行说明，避免 macOS 访客误读 Windows SmartScreen 步骤。
 * 不教用户关闭任何安全设置，只走系统自带的「仍要打开」单次放行路径。
 */
export function MacFirstRunGuide({ t }: { t: (key: string) => string }) {
  const steps = [
    { title: t('downloadMacStep1Title'), desc: t('downloadMacStep1Desc') },
    { title: t('downloadMacStep2Title'), desc: t('downloadMacStep2Desc') },
    { title: t('downloadMacStep3Title'), desc: t('downloadMacStep3Desc') },
  ]

  return (
    <section id="macos-first-run" aria-labelledby="macos-first-run-title" className="mb-6 scroll-mt-24">
      <div className="rounded-lg bg-card p-4 text-card-foreground sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-sky-500/10 px-2.5 py-1 text-size-caption font-medium text-sky-700 dark:bg-sky-400/10 dark:text-sky-300">
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              {t('downloadMacGuideBadge')}
            </span>
            <h2 id="macos-first-run-title" className="mt-3 section-title text-foreground sm:text-heading">
              {t('downloadMacGuideTitle')}
            </h2>
            <p className="mt-1.5 max-w-2xl text-body leading-relaxed text-muted-foreground">
              {t('downloadMacGuideIntro')}
            </p>
          </div>
        </div>
        <ol className="mt-4 grid gap-2">
          {steps.map((step, index) => (
            <li
              key={step.title}
              className="flex gap-2.5 rounded-lg border border-line-container bg-background p-2.5"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-sky-500/15 text-size-caption font-semibold text-sky-700 dark:bg-sky-400/15 dark:text-sky-300">
                {index + 1}
              </span>
              <div className="min-w-0">
                <p className="text-body font-medium text-foreground">{step.title}</p>
                <p className="mt-0.5 text-label leading-relaxed text-muted-foreground">{step.desc}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-3 rounded-lg bg-muted/40 px-3 py-2 text-label leading-relaxed text-muted-foreground">
          {t('downloadMacNote')}
        </p>
      </div>
    </section>
  )
}