// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Calculator, FileText, Gift, Info } from 'lucide-react'

import { Card, CardContent } from '@ihui/ui-react'

export function BillingRules(): React.JSX.Element {
  const t = useTranslations('developerPricingPage')
  const tByok = useTranslations('byokGuide')

  return (
    <Card>
      <CardContent className="min-[640px]:p-3 space-y-4 p-3">
        <div className="flex items-center gap-2">
          <Calculator className="h-4 w-4 text-primary" />
          <p className="section-title-sm">{t('rulesTitle')}</p>
        </div>

        <p className="text-label text-muted-foreground">{t('rulesSubtitle')}</p>

        {/* 公式卡片 */}
        <div className="rounded-md border border-stroke-default bg-muted/30 p-3">
          <p className="text-label font-medium text-muted-foreground">{t('formula')}</p>
          <p className="mt-1.5 font-mono section-title-sm">{t('formulaBody')}</p>
        </div>

        {/* 公式参数说明 */}
        <div className="overflow-hidden rounded-md border border-stroke-default">
          <div className="overflow-x-auto">
            <table className="w-full text-label">
              <thead className="bg-muted/40">
                <tr className="text-left">
                  <th className="px-3 py-1.5 font-medium">{t('paramCol')}</th>
                  <th className="px-3 py-1.5 font-medium">{t('paramDesc')}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="px-3 py-1.5 font-mono">{t('paramInputPrice')}</td>
                  <td className="px-3 py-1.5 text-muted-foreground">{t('paramInputPriceDesc')}</td>
                </tr>
                <tr>
                  <td className="px-3 py-1.5 font-mono">{t('paramOutputPrice')}</td>
                  <td className="px-3 py-1.5 text-muted-foreground">{t('paramOutputPriceDesc')}</td>
                </tr>
                <tr>
                  <td className="px-3 py-1.5 font-mono">{t('paramInputTokens')}</td>
                  <td className="px-3 py-1.5 text-muted-foreground">{t('paramInputTokensDesc')}</td>
                </tr>
                <tr>
                  <td className="px-3 py-1.5 font-mono">{t('paramOutputTokens')}</td>
                  <td className="px-3 py-1.5 text-muted-foreground">
                    {t('paramOutputTokensDesc')}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* 示例 */}
        <div className="rounded-md border border-stroke-selected bg-primary/5 p-3">
          <div className="flex items-center gap-2 text-label font-semibold text-primary">
            <FileText className="h-3.5 w-3.5" />
            {t('exampleTitle')}
          </div>
          <p className="mt-1.5 text-label text-muted-foreground">{t('exampleIntro')}</p>
          <p className="mt-2 font-mono text-label leading-relaxed">
            {t('exampleStep1')}
            <br />
            {t('exampleStep2')}
            <br />
            <span className="text-primary">{t('exampleResult')}</span>
          </p>
        </div>

        {/* 计费说明 */}
        <div className="flex items-start gap-2 rounded-md border border-stroke-warning-soft bg-amber-500/5 p-3">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
          <div className="space-y-1 text-label text-muted-foreground">
            <p>{t('noteRegion')}</p>
            <p>{t('noteSettlement')}</p>
            <p>{t('noteRound')}</p>
          </div>
        </div>

        {/* 免费模型不收费说明(BYOK) */}
        <div className="flex items-start gap-2 rounded-md border border-stroke-success-soft bg-emerald-500/5 p-3">
          <Gift className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <div className="space-y-1 text-label text-muted-foreground">
            <p className="font-medium text-emerald-700 dark:text-emerald-400">
              {tByok('freeNoteTitle')}
            </p>
            <p>{tByok('freeNoteDesc')}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
