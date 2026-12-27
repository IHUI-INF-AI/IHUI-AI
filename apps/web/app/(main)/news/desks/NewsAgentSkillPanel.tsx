// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import { ArrowUpRight } from '@/components/icons/lucide-safe'
import { useTranslations } from 'next-intl'
import { Bot, Terminal } from 'lucide-react'
import { NEWS_AGENT_SKILL_DEFAULT_ORIGIN, NEWS_AGENT_SKILL_VERSION } from '@ihui/shared/news'
import { NewsAgentCopyBlock } from './NewsAgentCopyBlock'
import { Button } from '@ihui/ui-react'

/** Agent 接入中心 · Skill 面板：安装提示词、验证问题、命令行与手动回退。 */
export function NewsAgentSkillPanel({ onOpenMcp }: { onOpenMcp: () => void }) {
  const t = useTranslations('newsAgentHub')
  const origin = NEWS_AGENT_SKILL_DEFAULT_ORIGIN
  const skillUrl = `${origin}/api/news/agent/skill`
  const latestUrl = `${origin}/api/news/agent/latest?limit=5`
  const guideUrl = `${origin}/api/news/agent/guide`
  const installSh = `${origin}/news/agent/install.sh`
  const installPs1 = `${origin}/news/agent/install.ps1`
  const prompt = t('skillPrompt', { skillUrl, latestUrl })
  const samples = [
    t('sample1'),
    t('sample2'),
    t('sample3'),
    t('sample4'),
    t('sample5'),
    t('sample6'),
  ]

  return (
    <section className="space-y-4 rounded-xl bg-card p-5 shadow-elevation-sm">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-300">
          <Bot className="h-4.5 w-4.5" aria-hidden />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-title font-semibold tracking-tight text-foreground">
              {t('skillTitle')}
            </h2>
            <span className="rounded-md bg-muted px-1.5 py-0.5 text-badge font-medium text-muted-foreground">
              v{NEWS_AGENT_SKILL_VERSION}
            </span>
          </div>
          <p className="mt-1 text-body-sm leading-relaxed text-muted-foreground">
            {t('skillDesc')}
          </p>
        </div>
      </div>

      <ol className="space-y-3">
        <li className="rounded-xl bg-muted/35 p-3">
          <div className="mb-2 flex items-center gap-2">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-foreground text-badge font-semibold text-background">
              1
            </span>
            <span className="text-body-sm font-semibold text-foreground">{t('step1Title')}</span>
          </div>
          <NewsAgentCopyBlock value={prompt} label={t('skillPromptLabel')} />
          <p className="mt-1.5 text-caption text-muted-foreground">{t('step1Desc')}</p>
        </li>
        <li className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-muted/35 p-3">
            <div className="mb-1 flex items-center gap-2">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-foreground text-badge font-semibold text-background">
                2
              </span>
              <span className="text-body-sm font-semibold text-foreground">{t('step2Title')}</span>
            </div>
            <p className="text-caption leading-relaxed text-muted-foreground">{t('step2Desc')}</p>
          </div>
          <div className="rounded-xl bg-muted/35 p-3">
            <div className="mb-1 flex items-center gap-2">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-foreground text-badge font-semibold text-background">
                3
              </span>
              <span className="text-body-sm font-semibold text-foreground">{t('step3Title')}</span>
            </div>
            <p className="text-caption leading-relaxed text-muted-foreground">{t('step3Desc')}</p>
          </div>
        </li>
      </ol>

      <div>
        <h3 className="text-caption font-semibold text-muted-foreground">{t('sampleTitle')}</h3>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {samples.map((sample) => (
            <span
              key={sample}
              className="rounded-lg bg-muted/55 px-2.5 py-1 text-caption text-foreground/85"
            >
              {sample}
            </span>
          ))}
        </div>
      </div>

      <details className="rounded-xl bg-muted/35 px-3 py-2.5">
        <summary className="flex cursor-pointer items-center gap-2 text-body-sm font-medium text-foreground">
          <Terminal className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
          {t('cliTitle')}
        </summary>
        <div className="mt-3 space-y-2.5">
          <p className="text-caption leading-relaxed text-muted-foreground">{t('cliNote')}</p>
          <NewsAgentCopyBlock value={`curl -fsSL ${installSh} | bash`} label={t('cliMacLabel')} />
          <NewsAgentCopyBlock value={`irm ${installPs1} | iex`} label={t('cliWinLabel')} />
          <p className="text-caption text-muted-foreground">
            {t('cliInspectHint')}{' '}
            <a
              href="/news/agent/install.sh"
              className="font-medium text-primary hover:underline"
              target="_blank"
              rel="noreferrer"
            >
              install.sh
            </a>
            {' · '}
            <a
              href="/news/agent/install.ps1"
              className="font-medium text-primary hover:underline"
              target="_blank"
              rel="noreferrer"
            >
              install.ps1
            </a>
          </p>
        </div>
      </details>

      <div className="flex flex-wrap items-center gap-2 pt-3.5 text-caption text-muted-foreground">
        <span className="mr-auto">{t('manualDesc')}</span>
        <a
          href={guideUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 rounded-lg bg-muted/55 px-2.5 py-1.5 font-medium text-foreground transition-colors hover:bg-accent"
        >
          {t('manualGuide')}
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
        </a>
        <Button
          variant="bare"
          type="button"
          onClick={onOpenMcp}
          className="inline-flex items-center gap-1 rounded-lg bg-muted/55 px-2.5 py-1.5 font-medium text-foreground transition-colors hover:bg-accent"
        >
          {t('manualMcp')}
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
        </Button>
      </div>
    </section>
  )
}
