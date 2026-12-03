// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { Globe, Loader2, ExternalLink, Info } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle, Button } from '@ihui/ui-react'
import { Alert } from '@/components/feedback'
import { BackButton } from '@/components/common'
import { AiAlert } from '@/components/ai/ai-assist'

interface AiCategory {
  id: string
  name: string
  icon: string
}

interface HotApp {
  id: string
  name: string
  href: string
}

interface AiWorldData {
  categories: AiCategory[]
  hotApps: HotApp[]
}

const ICON_KEYS = [
  'message',
  'palette',
  'video',
  'music',
  'code',
  'briefcase',
  'graduation',
  'megaphone',
] as const

type IconKey = (typeof ICON_KEYS)[number]

function isIconKey(k: string): k is IconKey {
  return (ICON_KEYS as readonly string[]).includes(k)
}

/** i18n 静态映射表 — 用于消除 `t(\`iconLabels.${var}\`)` 动态拼接 */
const ICON_LABEL_KEY: Record<IconKey, string> = {
  message: 'iconLabels.message',
  palette: 'iconLabels.palette',
  video: 'iconLabels.video',
  music: 'iconLabels.music',
  code: 'iconLabels.code',
  briefcase: 'iconLabels.briefcase',
  graduation: 'iconLabels.graduation',
  megaphone: 'iconLabels.megaphone',
}

export default function AdminAiWorldSitesPage() {
  const t = useTranslations('aiWorld.admin.sites')
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['admin', 'ai-world'],
    queryFn: () => apiOrThrow<AiWorldData>('/api/ai-world'),
  })

  const categories = data?.categories ?? []
  const hotApps = data?.hotApps ?? []

  return (
    <div className="space-y-4 px-4 py-4">
      <BackButton />
      <div className="flex items-center justify-between">
        <h1 className="flex items-center gap-2 text-display font-bold tracking-tight">
          <Globe className="h-6 w-6 text-primary" />
          {t('title')}
        </h1>
        <Button size="sm" variant="outline" asChild>
          <Link href="/admin/agents">
            <ExternalLink className="h-4 w-4" />
            {t('agentManagerBtn')}
          </Link>
        </Button>
      </div>

      <Alert variant="info" description={t('notice')} />

      {isError && (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.ai-world.sites.error' }}
          variant="danger"
          description={(error as Error).message}
        />
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          {t('loading')}
        </div>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {t('categoriesTitle', { count: categories.length })}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 gap-2 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-4">
                {categories.map((cat) => (
                  <div
                    key={cat.id}
                    className="flex items-center gap-2 rounded-lg border bg-muted/30 p-3"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary/10 text-label font-medium text-primary">
                      {isIconKey(cat.icon) ? t(ICON_LABEL_KEY[cat.icon]) : cat.icon}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-body font-medium">{cat.name}</p>
                      <p className="text-label text-muted-foreground">{cat.id}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {t('hotAppsTitle', { count: hotApps.length })}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {hotApps.length === 0 ? (
                <div className="flex items-center justify-center gap-2 py-8 text-body text-muted-foreground">
                  <Info className="h-4 w-4" />
                  {t('emptyHotApps')}
                </div>
              ) : (
                <div className="overflow-hidden rounded-lg border">
                  <div className="overflow-x-auto">
                    <table className="w-full text-body">
                      <thead className="bg-muted/40 text-left text-label text-muted-foreground">
                        <tr>
                          <th className="px-3 py-2 font-medium">{t('table.name')}</th>
                          <th className="px-3 py-2 font-medium">{t('table.id')}</th>
                          <th className="px-3 py-2 text-right font-medium">{t('table.action')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {hotApps.map((app) => (
                          <tr key={app.id} className="transition-colors hover:bg-accent/50">
                            <td className="px-3 py-2 font-medium">{app.name}</td>
                            <td className="px-3 py-2 font-mono text-label text-muted-foreground">
                              {app.id}
                            </td>
                            <td className="px-3 py-2 text-right">
                              <Button size="sm" variant="ghost" asChild>
                                <Link href="/admin/agents">{t('edit')}</Link>
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
