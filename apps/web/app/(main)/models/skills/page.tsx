// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { getTranslations } from 'next-intl/server'
import {
  Search,
  CloudSun,
  Plug,
  Heart,
  Zap,
  FileText,
  Mail,
  BarChart3,
  Palette,
  Mic,
  Calendar,
  Database,
} from 'lucide-react'

import { Button, Card, CardContent } from '@ihui/ui-react'
import { BackButton } from '@/components/common'

export default async function SkillsPage() {
  const t = await getTranslations('models')

  const categories = [
    'skills.categories.weather',
    'skills.categories.search',
    'skills.categories.code',
    'skills.categories.productivity',
    'skills.categories.communication',
    'skills.categories.data',
    'skills.categories.media',
    'skills.categories.system',
  ]

  const skills = [
    {
      name: 'weather',
      author: 'yunwu',
      category: 'skills.categories.weather',
      desc: 'skills.items.weather.desc',
      icon: CloudSun,
      installs: '12.3k',
      featured: true,
    },
    {
      name: 'node-connect',
      author: 'mcp',
      category: 'skills.categories.system',
      desc: 'skills.items.nodeConnect.desc',
      icon: Plug,
      installs: '8.7k',
      featured: true,
    },
    {
      name: 'healthcheck',
      author: 'ops',
      category: 'skills.categories.system',
      desc: 'skills.items.healthcheck.desc',
      icon: Heart,
      installs: '5.2k',
      featured: false,
    },
    {
      name: 'web-search',
      author: 'search',
      category: 'skills.categories.search',
      desc: 'skills.items.webSearch.desc',
      icon: Search,
      installs: '24.1k',
      featured: true,
    },
    {
      name: 'code-runner',
      author: 'dev',
      category: 'skills.categories.code',
      desc: 'skills.items.codeRunner.desc',
      icon: Zap,
      installs: '18.5k',
      featured: false,
    },
    {
      name: 'pdf-toolkit',
      author: 'doc',
      category: 'skills.categories.productivity',
      desc: 'skills.items.pdfToolkit.desc',
      icon: FileText,
      installs: '15.3k',
      featured: false,
    },
    {
      name: 'email-sender',
      author: 'comm',
      category: 'skills.categories.communication',
      desc: 'skills.items.emailSender.desc',
      icon: Mail,
      installs: '7.9k',
      featured: false,
    },
    {
      name: 'data-viz',
      author: 'data',
      category: 'skills.categories.data',
      desc: 'skills.items.dataViz.desc',
      icon: BarChart3,
      installs: '9.4k',
      featured: false,
    },
    {
      name: 'image-gen',
      author: 'media',
      category: 'skills.categories.media',
      desc: 'skills.items.imageGen.desc',
      icon: Palette,
      installs: '21.8k',
      featured: true,
    },
    {
      name: 'audio-transcribe',
      author: 'media',
      category: 'skills.categories.media',
      desc: 'skills.items.audioTranscribe.desc',
      icon: Mic,
      installs: '6.7k',
      featured: false,
    },
    {
      name: 'calendar',
      author: 'productivity',
      category: 'skills.categories.productivity',
      desc: 'skills.items.calendar.desc',
      icon: Calendar,
      installs: '11.2k',
      featured: false,
    },
    {
      name: 'database-query',
      author: 'data',
      category: 'skills.categories.data',
      desc: 'skills.items.databaseQuery.desc',
      icon: Database,
      installs: '13.6k',
      featured: false,
    },
  ]

  return (
    <div className="px-4 space-y-4 py-4">
      <BackButton />
      {/* 搜索 */}
      <div className="relative w-full min-[640px]:max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          placeholder={t('skills.searchPlaceholder')}
          className="h-10 w-full rounded-md border border-input bg-background pl-9 pr-3 text-body text-foreground transition-colors placeholder:text-muted-foreground/70 focus:border-border focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-stroke-focus dark:bg-input/30"
        />
      </div>

      {/* 分类 */}
      <div className="flex flex-wrap items-center gap-1.5">
        {categories.map((c, i) => (
          <Button
            key={c}
            type="button"
            size="sm"
            className={
              i === 0
                ? 'rounded-md border border-brand-accent-deep bg-cta px-3 text-label font-medium text-cta-foreground'
                : 'rounded-md border border-border bg-background px-3 text-label font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground'
            }
          >
            {t(c)}
          </Button>
        ))}
      </div>

      {/* 精选 Skills */}
      <div>
        <h2 className="mb-3 text-base font-semibold">{t('skills.featuredTitle')}</h2>
        <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
          {skills
            .filter((s) => s.featured)
            .map((s) => (
              <Card key={s.name} className="group transition-all hover:border-stroke-strong">
                <CardContent className="min-[640px]:p-3 flex items-start gap-3 p-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted text-heading font-normal">
                    <s.icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="truncate text-body font-semibold">{s.name}</h3>
                      <span className="rounded bg-cta/8 px-2 py-0.5 text-size-badge font-medium text-primary">
                        {t('skills.featured')}
                      </span>
                    </div>
                    <p className="mt-0.5 text-label text-muted-foreground">@{s.author}</p>
                    <p className="mt-1.5 line-clamp-2 text-label text-muted-foreground">
                      {t(s.desc)}
                    </p>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="text-size-badge text-muted-foreground">
                        {t('skills.installs', { count: s.installs })}
                      </span>
                      <Button
                        variant="outline"
                        type="button"
                        className="rounded-md border border-border bg-background px-2 py-0.5 text-size-badge font-medium transition-colors hover:bg-cta hover:text-cta-foreground"
                      >
                        {t('skills.install')}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
        </div>
      </div>

      {/* 全部 Skills */}
      <div>
        <h2 className="mb-3 text-base font-semibold">{t('skills.allTitle')}</h2>
        <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-4">
          {skills.map((s) => (
            <Card key={s.name} className="group transition-all hover:border-stroke-strong">
              <CardContent className="min-[640px]:p-3 flex flex-col items-start gap-2 p-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-lg">
                  <s.icon className="h-4 w-4" />
                </div>
                <h3 className="w-full truncate text-body font-semibold">{s.name}</h3>
                <p className="text-size-badge text-muted-foreground">@{s.author}</p>
                <p className="line-clamp-2 text-size-caption text-muted-foreground">{t(s.desc)}</p>
                <div className="mt-auto flex w-full items-center justify-between pt-1">
                  <span className="text-size-badge text-muted-foreground">{s.installs}</span>
                  <Button
                    variant="outline"
                    type="button"
                    className="rounded-md border border-border bg-background px-2 py-0.5 text-size-badge font-medium transition-colors hover:bg-cta hover:text-cta-foreground"
                  >
                    {t('skills.install')}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
