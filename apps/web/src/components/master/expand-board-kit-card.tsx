// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 扩编面板 · 单套现成班组卡片（2026-12-18 从 MasterExpandBoard.tsx 拆出）。
 * 在位判据只认上层传入的 existing 与 kitMissingRoles，不在本文件另算一套。
 */

import { CircleCheck, RefreshCw, UserPlus } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Button } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import {
  isExpandRoleOnDuty,
  kitMissingRoles,
  type ExpandHireResult,
  type ExpandKit,
} from './master-expand-kits'

export function ExpandBoardKitCard({
  kit,
  existing,
  result,
  thisBusy,
  blocked,
  onHire,
}: {
  kit: ExpandKit
  existing: Set<string>
  result?: ExpandHireResult
  thisBusy: boolean
  blocked: boolean
  onHire: (kit: ExpandKit) => void
}) {
  const t = useTranslations('masterExpand')
  const missing = kitMissingRoles(kit, existing)
  const present = kit.roles.length - missing.length
  return (
    <section className="rounded-lg bg-master-surface px-3 py-2.5">
      <h3 className="text-size-label font-medium text-master-ink">{kit.name}</h3>
      <p className="mt-0.5 text-size-badge leading-4 text-master-ink-subtle">{kit.tagline}</p>

      <ul className="mt-2 space-y-1">
        {kit.roles.map((item) => {
          const onDuty = isExpandRoleOnDuty(item, existing)
          return (
            <li key={item.key} className="flex items-start gap-2">
              <span
                className={cn(
                  'mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full',
                  onDuty ? 'bg-master-green' : 'bg-master-gold',
                )}
                aria-hidden
              />
              <div className="min-w-0 flex-1">
                <span className="text-size-label text-master-ink">{item.displayName}</span>
                <span
                  className={cn(
                    'ml-1.5 text-size-badge',
                    onDuty ? 'text-master-green' : 'text-master-gold',
                  )}
                >
                  {onDuty ? t('onDuty') : t('roleMissing')}
                </span>
                <p className="text-size-badge leading-4 text-master-ink-faint">{item.summary}</p>
              </div>
            </li>
          )
        })}
      </ul>

      {result ? (
        <p className="mt-2 text-size-badge leading-4 text-master-ink-subtle">
          {result.created.length > 0
            ? t('createdSummary', {
                count: result.created.length,
                names: result.created.join('、'),
              })
            : ''}
          {result.failed.length > 0
            ? t('failedSummary', {
                count: result.failed.length,
                list: result.failed
                  .map((f) => t('failedItem', { name: f.name, reason: f.reason }))
                  .join('；'),
              })
            : ''}
        </p>
      ) : null}

      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-size-badge tabular-nums text-master-ink-subtle">
          {t('configured', { present, total: kit.roles.length })}
        </span>
        <Button
          variant={missing.length > 0 ? 'default' : 'ghost'}
          size="xs"
          disabled={missing.length === 0 || blocked}
          onClick={() => void onHire(kit)}
          aria-label={
            missing.length === 0
              ? t('kitReadyAria', { name: kit.name })
              : t('kitFillAria', { name: kit.name, count: missing.length })
          }
          className={cn(
            'gap-1 px-2 text-size-caption',
            missing.length === 0 &&
              'text-master-ink-subtle hover:bg-master-soft hover:text-master-ink',
          )}
        >
          {thisBusy ? (
            <RefreshCw className="h-3 w-3 animate-spin" aria-hidden />
          ) : missing.length === 0 ? (
            <CircleCheck className="h-3 w-3" aria-hidden />
          ) : (
            <UserPlus className="h-3 w-3" aria-hidden />
          )}
          {thisBusy
            ? t('filling')
            : missing.length === 0
              ? t('kitReady')
              : t('fillBtn', { count: missing.length })}
        </Button>
      </div>
    </section>
  )
}
