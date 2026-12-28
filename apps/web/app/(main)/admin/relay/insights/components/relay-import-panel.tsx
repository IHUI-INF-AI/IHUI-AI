// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‍‌​​‌​‌​‍​‌​‌​‌​‌‍‌​‌‌‌​‌‍‍‌​‌​‌​‌​​‌​​‌​‍​‌​‍​​‌‍‍‌​​​‌‌‍‌​‌‌​‌⁠
'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Link2 } from 'lucide-react'
import { Button, Card, CardContent } from '@ihui/ui-react'
import { RelayImportForm } from './relay-import-form'
import { RelayImportGenerator } from './relay-import-generator'
import { RelayImportProviders } from './relay-import-providers'
import { RelayRemoteMagpiePanel } from './relay-remote-magpie-panel'
import { RelaySignInPanel } from './relay-signin-panel'

type TFn = (key: string, values?: Record<string, string | number>) => string

type Tab = 'import' | 'generate'

export function RelayImportPanel() {
  const t = useTranslations('admin.relayImportPanel') as unknown as TFn
  const [tab, setTab] = React.useState<Tab>('import')
  const [pendingLink, setPendingLink] = React.useState('')

  const useLink = React.useCallback((link: string) => {
    setPendingLink(link)
    setTab('import')
  }, [])

  return (
    <Card data-testid="relay-import-panel">
      <CardContent className="space-y-3 p-3 min-[640px]:p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-body font-medium">
            <Link2 className="h-4 w-4" aria-hidden />
            {t('title')}
          </div>
          <div className="flex items-center gap-1" role="tablist" aria-label={t('tabsAria')}>
            <Button
              size="sm"
              variant={tab === 'import' ? 'default' : 'outline'}
              role="tab"
              aria-selected={tab === 'import'}
              onClick={() => setTab('import')}
            >
              {t('paste')}
            </Button>
            <Button
              size="sm"
              variant={tab === 'generate' ? 'default' : 'outline'}
              role="tab"
              aria-selected={tab === 'generate'}
              onClick={() => setTab('generate')}
            >
              {t('generate')}
            </Button>
          </div>
        </div>

        <p className="text-label text-muted-foreground">
          {t('desc')}
        </p>

        {tab === 'import' ? (
          <RelayImportForm
            initialLink={pendingLink}
            onConsumeInitialLink={() => setPendingLink('')}
          />
        ) : (
          <RelayImportGenerator onUseLink={useLink} />
        )}

        <RelayImportProviders />
        <RelaySignInPanel />
        <RelayRemoteMagpiePanel />
      </CardContent>
    </Card>
  )
}