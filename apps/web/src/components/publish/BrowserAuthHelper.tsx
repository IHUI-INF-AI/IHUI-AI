// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 浏览器辅助引导组件(针对 browser_cookie 类型平台)
 * 4 步图文引导:打开官网 → F12 开发者工具 → 找 Cookie → 粘贴到表单
 * 小白友好:每步有 lucide Icon 占位 + 平台官网直达链接
 * AGENTS.md §4:无 rounded-full / 无渐变遮罩 / 无分割线 / 中文字体垂直对齐
 */

import { ExternalLink } from '@/components/icons/lucide-safe'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Globe, Keyboard, Cookie, ClipboardPaste, AlertTriangle } from 'lucide-react'

interface CookieFieldHint {
  readonly name: string
  readonly label: string
}

interface BrowserAuthHelperProps {
  platformName: string
  platformUrl: string
  cookieFields: ReadonlyArray<CookieFieldHint>
}

interface Step {
  readonly icon: React.ComponentType<{ className?: string }>
  readonly title: string
  readonly body: React.ReactNode
}

export function BrowserAuthHelper({
  platformName,
  platformUrl,
  cookieFields,
}: BrowserAuthHelperProps) {
  const t = useTranslations('publish.cookieGuide')
  const steps: readonly Step[] = React.useMemo(
    () => [
      {
        icon: Globe,
        title: t('step1Title'),
        body: (
          <>
            {t('step1Before')}{' '}
            <a
              href={platformUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 font-medium text-primary underline-offset-2 hover:underline"
            >
              {platformName} {t('step1Site')}
              <ExternalLink className="h-3 w-3" />
            </a>
            {t('step1After')}
          </>
        ),
      },
      {
        icon: Keyboard,
        title: t('step2Title'),
        body: (
          <>
            {t('step2Before')}{' '}
            <kbd className="rounded-md bg-muted px-1 py-0.5 text-size-badge font-mono">F12</kbd>{' '}
            {t('step2After')} <span className="font-medium">Application</span>{' '}
            {t('step2App')} <span className="font-medium">Cookies</span>{' '}
            {t('step2SelectDomain')}
          </>
        ),
      },
      {
        icon: Cookie,
        title: t('step3Title'),
        body: (
          <>
            {t('step3Before')} <span className="font-medium">Value</span> {t('step3Value')}
            <kbd className="rounded-md bg-muted px-1 py-0.5 text-size-badge font-mono">Ctrl+A</kbd>
            {t('step3Copy')}
            <kbd className="rounded-md bg-muted px-1 py-0.5 text-size-badge font-mono">Ctrl+C</kbd>):
            <ul className="mt-1.5 space-y-1">
              {cookieFields.map((f) => (
                <li key={f.name} className="flex items-center gap-1.5">
                  <Cookie className="h-3 w-3 text-orange-500" />
                  <code className="rounded bg-orange-500/10 px-1 py-0.5 text-size-caption font-mono text-orange-600 dark:text-orange-400">
                    {f.name}
                  </code>
                  <span className="text-muted-foreground">— {f.label}</span>
                </li>
              ))}
            </ul>
          </>
        ),
      },
      {
        icon: ClipboardPaste,
        title: t('step4Title'),
        body: (
          <>
            {t('step4Before')}{' '}
            <kbd className="rounded-md bg-muted px-1 py-0.5 text-size-badge font-mono">Ctrl+V</kbd>{' '}
            {t('step4Paste')}
          </>
        ),
      },
    ],
    [platformName, platformUrl, cookieFields],
  )

  return (
    <div className="space-y-2.5 rounded-md bg-orange-500/5 p-3">
      <div className="flex items-center gap-1.5 text-label font-medium text-orange-600 dark:text-orange-400">
        <Cookie className="h-3.5 w-3.5" />
        {t('heading')}
      </div>
      <ol className="space-y-2">
        {steps.map((step, idx) => {
          const Icon = step.icon
          return (
            <li key={idx} className="flex gap-2">
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-orange-500/10 text-size-caption font-semibold text-orange-600 dark:text-orange-400">
                {idx + 1}
              </div>
              <div className="min-w-0 flex-1 space-y-0.5 pt-0.5">
                <div className="flex items-center gap-1 text-label font-medium">
                  <Icon className="h-3 w-3 text-orange-500" />
                  {step.title}
                </div>
                <div className="font-[weight:inherit] text-label leading-relaxed text-muted-foreground">
                  {step.body}
                </div>
              </div>
            </li>
          )
        })}
      </ol>
      <div className="flex items-start gap-1.5 rounded bg-orange-500/10 p-2 text-size-caption leading-relaxed text-orange-700 dark:text-orange-300">
        <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
        <span>
          {t('warningBefore')}{' '}
          <span className="font-medium">
            7-30 {t('warningDays')}
          </span>
          {t('warningAfter')}
        </span>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
