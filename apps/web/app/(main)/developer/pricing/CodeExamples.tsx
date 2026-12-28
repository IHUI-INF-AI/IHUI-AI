// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Code2, Copy, Terminal, Check } from 'lucide-react'
import { toast } from '@/components/common/Toaster'

import { Card, CardContent, Button } from '@ihui/ui-react'
import { richAnchorRenderer } from '@/components/chat/rich-anchor-text'
import { copyTextToClipboard } from '@/lib/clipboard'
import { cn } from '@/lib/utils'

type LangKey = 'curl' | 'node' | 'python'

interface LangConfig {
  key: LangKey
  labelKey: string
  icon: typeof Terminal
}

const LANGS: LangConfig[] = [
  { key: 'curl', labelKey: 'langCurl', icon: Terminal },
  { key: 'node', labelKey: 'langNode', icon: Code2 },
  { key: 'python', labelKey: 'langPython', icon: Code2 },
]

export function CodeExamples(): React.JSX.Element {
  const t = useTranslations('developerPricingPage')
  const [active, setActive] = React.useState<LangKey>('curl')
  const [copied, setCopied] = React.useState<LangKey | null>(null)

  const codeKeys: Record<LangKey, string> = {
    curl: 'codeCurl',
    node: 'codeNode',
    python: 'codePython',
  }

  async function copyCode(lang: LangKey) {
    const code = t(codeKeys[lang])
    const ok = await copyTextToClipboard(code)
    if (!ok) {
      toast.error(t('toastCopyFailed'))
      return
    }
    setCopied(lang)
    toast.success(t('toastCopied'))
    setTimeout(() => setCopied(null), 1500)
  }

  return (
    <Card>
      <CardContent className="min-[640px]:p-3 space-y-3 p-3">
        <div className="flex items-center gap-2">
          <Code2 className="h-4 w-4 text-primary" />
          <p className="section-title-sm">{t('examplesTitle')}</p>
        </div>

        <p className="text-label text-muted-foreground">{t('examplesSubtitle')}</p>

        <div className="flex flex-wrap gap-1.5">
          {LANGS.map((l) => {
            const Icon = l.icon
            return (
              <Button
                key={l.key}
                size="xs"
                variant={active === l.key ? 'default' : 'outline'}
                onClick={() => setActive(l.key)}
              >
                <Icon className="h-3.5 w-3.5" />
                {t(l.labelKey)}
              </Button>
            )
          })}
        </div>

        <div className="relative">
          <pre
            className={cn(
              // 2026-08-17 P3:dark 模式代码块用更深 zinc-950(与 markdown-stream 对齐),
              // 原 bg-zinc-950 light + dark:bg-zinc-900 反向,已修正
              'overflow-x-auto rounded-md bg-zinc-100 p-3 text-label leading-relaxed text-zinc-800',
              'dark:bg-zinc-950 dark:text-zinc-100',
            )}
          >
            <code className="font-mono">{t(codeKeys[active])}</code>
          </pre>
          <Button
            size="icon-3xs"
            onClick={() => copyCode(active)}
            className="absolute right-2 top-2 bg-zinc-800 text-zinc-300 hover:bg-zinc-700 hover:text-zinc-100"
            aria-label={t('copyAria')}
            variant="icon-muted"
          >
            {copied === active ? (
              <Check className="text-emerald-400" />
            ) : (
              <Copy />
            )}
          </Button>
        </div>

        <p className="text-label text-muted-foreground">
          {/* D04① 词包腿可点击载体:句中本来就报的站内路由包进 <link>,内文以 "/" 过 SAFE_HREF ⇒ 产出真 <a href> */}
          {t.rich('examplesTip', { link: richAnchorRenderer('link') })}
        </p>
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
