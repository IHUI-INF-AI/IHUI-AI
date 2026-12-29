// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 变现路径面板（2026-12-17 立，一人公司路线第三部）。
 *
 * 经营账本回答「花了多少、谁在产出」，扩编回答「怎么把人铺起来」，
 * 这一屏回答老板最关心的一句：**怎么把产出变成钱**。
 * 结构就是三步：① 手上有什么（在编员工 / 产物库 / 市场上架，三路真实接口各自独立）；
 * ② 让总管写变现方案（卖点、定价、发布文案、交付与收款步骤，只出方案不执行对外动作）；
 *    也可点「生成上架草案」直接出结构化草案卡（可复制、带上架前检查清单），
 *    「去上架页」会把名称/简介/价格/备注预填进 /agents/create（见 @/lib/listing-draft-prefill）。
 * ③ 去对应页面确认落地（产物库 / 智能体市场 / 内容发布 / 挣钱中心 / 分销）。
 *
 * 三条硬规矩：
 * 1. 三路数据各自成败：单独读不到就写「读不到」，绝不把读不到画成 0；
 * 2. 对外动作一个都不替用户按：此屏只盘点、出方案、给链接；
 * 3. 链接只指向真实存在的页面（/artifacts、/agents/my、/publish/new、/earnings、/distribution）。
 *
 * 2026-12-18 按 250 行上限拆分：数据与动作在 use-master-monetize / use-listing-metrics，
 * 四步与草案卡各自独立文件（master-monetize-* / MasterMonetize*Step）。
 */

import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { ChevronRight, Coins, LogIn, RefreshCw, Sparkles, X } from 'lucide-react'

import { cn } from '@/lib/utils'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import { Button } from '@ihui/ui-react'
import { MasterMonetizeArtifactStep } from './MasterMonetizeArtifactStep'
import { MasterMonetizeDraftStep } from './MasterMonetizeDraftStep'
import { MasterMonetizeLandingStep } from './MasterMonetizeLandingStep'
import { MasterMonetizeMetricsStep } from './MasterMonetizeMetricsStep'
import { useListingMetrics } from './use-listing-metrics'
import { useMasterMonetize } from './use-master-monetize'

export function MasterMonetizeBoard({
  onClose,
  className,
}: {
  onClose: () => void
  className?: string
}) {
  const t = useTranslations('masterMonetize')
  const router = useRouter()
  const b = useMasterMonetize(onClose)
  const guest = b.ledger.guest === true
  const suggestedName = b.draftState.status === 'ok' ? b.draftState.data.title : b.focusName
  const m = useListingMetrics({
    reloadKey: b.reloadKey,
    suggestedName,
    enabled: b.ledger.settled && !guest,
  })

  return (
    <div className={cn('flex h-full min-h-0 flex-col bg-master-surface', className)}>
      <div className="flex h-10 shrink-0 items-center justify-between px-3">
        <span className="inline-flex items-center gap-1.5 text-body font-medium">
          <Coins className="h-4 w-4 text-master-gold" aria-hidden />
          {t('boardTitle')}
          <span className="text-caption font-normal text-master-ink-subtle">
            {t('boardStepSubtitle')}
          </span>
        </span>
        <div className="flex items-center gap-1">
          {guest ? null : (
            <Button
              variant="ghost"
              size="2xs"
              onClick={b.refreshAll}
              aria-label={t('refreshAria')}
              className="gap-1 px-1.5 text-size-caption text-master-ink-subtle hover:bg-master-soft hover:text-master-ink [&_svg]:size-3"
            >
              <RefreshCw className={cn('h-3 w-3', b.loading && 'animate-spin')} aria-hidden />
              {t('refresh')}
            </Button>
          )}
          <Button
            variant="bare"
            size="icon-2xs"
            type="button"
            onClick={onClose}
            aria-label={t('closeAria')}
            className="flex text-master-ink-muted hover:bg-master-soft"
          >
            <X className="h-4 w-4" aria-hidden />
          </Button>
        </div>
      </div>

      {guest ? (
        <div className="min-h-0 flex-1 px-3 pb-3">
          <div className="mt-2 rounded-lg bg-master-soft px-3 py-2.5">
            <p className="text-size-label leading-5 text-master-ink-muted">{t('guestDesc')}</p>
            <Button size="xs" onClick={() => openLoginDialogOnce('/master')} className="mt-2 gap-1">
              <LogIn className="h-3 w-3" aria-hidden />
              {t('guestAction')}
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div className="grid shrink-0 grid-cols-3 gap-1.5 px-3 pb-1.5">
            {b.tiles.map((tile) => {
              const Icon = tile.icon
              return (
                <div
                  key={tile.key}
                  className={cn(
                    'flex flex-col items-start gap-0.5 rounded-lg px-2 py-1.5',
                    tile.bg,
                  )}
                >
                  <span
                    className={cn('inline-flex items-center gap-1 text-size-caption', tile.tone)}
                  >
                    <Icon className="h-3 w-3" aria-hidden />
                    {tile.label}
                  </span>
                  <span className={cn('text-base font-semibold tabular-nums', tile.tone)}>
                    {tile.value}
                  </span>
                </div>
              )
            })}
          </div>

          <div className="flex shrink-0 flex-col gap-0.5 px-3 pb-1.5">
            <span className="text-size-badge leading-4 text-master-ink-faint">
              {t('boardDataNote', { note: b.artifactNote })}
            </span>
            {b.dataPartial ? (
              <span className="text-size-badge leading-4 text-master-gold">
                {t('boardPartial')}
              </span>
            ) : null}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
            <ol className="space-y-2">
              <MasterMonetizeArtifactStep
                artifacts={b.artifacts}
                artifactItems={b.artifactItems}
                focusIndex={b.focusIndex}
                onPin={b.setPinIndex}
                onOpenArtifacts={() => router.push('/artifacts')}
              />
              <MasterMonetizeDraftStep
                draftState={b.draftState}
                focusName={b.focusName}
                onGenerate={() => void b.generateDraft()}
                onCopy={(draft) => void b.copyDraft(draft)}
              />
              <MasterMonetizeLandingStep
                market={b.market}
                followupTitle={suggestedName}
                onAskMaster={b.askMaster}
              />
              <MasterMonetizeMetricsStep m={m} focusName={b.focusName} onAskMaster={b.askMaster} />
            </ol>
          </div>

          <div className="shrink-0 bg-master-soft px-2 py-2">
            <Button
              variant="ghost"
              size="xs"
              onClick={() => b.askMaster(b.monetizePrompt)}
              className="w-full justify-between gap-1 px-2 py-1.5 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
              aria-label={t('boardAskMasterAria')}
            >
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-3 w-3" aria-hidden />
                {t('boardAskMasterBtn')}
              </span>
              <ChevronRight className="h-3 w-3" aria-hidden />
            </Button>
            <p className="px-2 pt-1 text-size-badge leading-4 text-master-ink-faint">
              {t('boardFootnote')}
            </p>
          </div>
        </>
      )}
    </div>
  )
}
