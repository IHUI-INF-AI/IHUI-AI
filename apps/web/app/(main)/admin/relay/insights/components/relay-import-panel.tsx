// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‍‌​​‌​‌​‍​‌​‌​‌​‌‍‌​‌‌‌​‌‍‍‌​‌​‌​‌​​‌​​‌​‍​‌​‍​​‌‍‍‌​​​‌‌‍‌​‌‌​‌⁠
'use client'

import * as React from 'react'
import { Link2 } from 'lucide-react'
import { Button, Card, CardContent } from '@ihui/ui-react'
import { RelayImportForm } from './relay-import-form'
import { RelayImportGenerator } from './relay-import-generator'
import { RelayImportProviders } from './relay-import-providers'
import { RelayRemoteMagpiePanel } from './relay-remote-magpie-panel'
import { RelaySignInPanel } from './relay-signin-panel'

type Tab = 'import' | 'generate'

export function RelayImportPanel() {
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
            导入链接（Add to magpie）
          </div>
          <div className="flex items-center gap-1" role="tablist" aria-label="导入链接模式">
            <Button
              size="sm"
              variant={tab === 'import' ? 'default' : 'outline'}
              role="tab"
              aria-selected={tab === 'import'}
              onClick={() => setTab('import')}
            >
              粘贴导入
            </Button>
            <Button
              size="sm"
              variant={tab === 'generate' ? 'default' : 'outline'}
              role="tab"
              aria-selected={tab === 'generate'}
              onClick={() => setTab('generate')}
            >
              生成导入链接
            </Button>
          </div>
        </div>

        <p className="text-label text-muted-foreground">
          用一条链接把 provider
          的端点、模型、官网、图标与余额查询交给网关：先解析预览（密钥只显示掩码），确认后再写入
          provider、模型与 Key 池；也可以反向生成 magpie://import 链接给其他电脑或文档使用。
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
