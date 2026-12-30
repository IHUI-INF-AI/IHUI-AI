// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 智能体详情抽屉：编号/版本/工具/最近更新 + 历史版本。
 * 从 registry-console-views.tsx 原样搬出（2026-12-10 O76 收口）。
 */
'use client'

import type { RegistryConsoleData } from './registry-console-data'
import { useTranslations } from 'next-intl'
import { Button } from '@ihui/ui-react'

export function RegistryDefinitionDrawer({ ctx }: { ctx: RegistryConsoleData }) {
  const t = useTranslations('registryConsole')
  if (!ctx.selected) return null
  const selected = ctx.selected
  return (
    // 豁免类别:方向性边缘影(右侧抽屉向左投影,档位表无方向位)
    <aside className="fixed inset-y-0 right-0 z-overlay w-full max-w-[430px] overflow-y-auto border-l border-line-divider bg-master-surface p-6 text-master-ink-muted shadow-[-12px_0_40px_var(--color-master-drawer-shadow)]">
      <section>
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-size-heading font-semibold text-master-ink">
              {selected.displayName || t('untitledAgent')}
            </h2>
          </div>
          <Button size="auto"
            variant="bare"
            type="button"
            className="rounded-md border border-line-container px-2.5 py-1 text-size-caption text-master-ink-muted"
            onClick={() => ctx.setSelected(null)}
          >
            {t('close')}
          </Button>
        </div>
        <dl className="mt-6 grid grid-cols-2 gap-3 text-size-label">
          <div>
            <dt className="text-size-badge uppercase tracking-[0.12em] text-master-ink-faint">
              {t('fieldId')}
            </dt>
            <dd className="mt-1 break-all text-master-ink-muted">{selected.id}</dd>
          </div>
          <div>
            <dt className="text-size-badge uppercase tracking-[0.12em] text-master-ink-faint">
              {t('fieldVersion')}
            </dt>
            <dd className="mt-1 tabular-nums text-master-ink-muted">{selected.version}</dd>
          </div>
          <div>
            <dt className="text-size-badge uppercase tracking-[0.12em] text-master-ink-faint">
              {t('fieldTools')}
            </dt>
            <dd className="mt-1 break-words text-master-ink-muted">
              {selected.tools.join(', ') || '—'}
            </dd>
          </div>
          <div>
            <dt className="text-size-badge uppercase tracking-[0.12em] text-master-ink-faint">
              {t('fieldUpdated')}
            </dt>
            <dd className="mt-1 break-all text-master-ink-muted">{selected.updatedAt}</dd>
          </div>
        </dl>
        <h3 className="mt-[calc(var(--spacing-2xl)_+_var(--spacing-xs))] text-size-caption uppercase tracking-[0.14em] text-master-ink-faint">
          {t('historyVersions')}
        </h3>
        <ul className="mt-2 space-y-1 overflow-hidden rounded-lg p-1">
          {ctx.versions.length === 0 && (
            <li className="px-3.5 py-3 text-size-label text-master-ink-faint">{t('noVersions')}</li>
          )}
          {ctx.versions.map((version) => (
            <li
              key={String(version.version)}
              className="px-3.5 py-2.5 text-size-label text-master-ink-muted"
            >
              v{String(version.version)} · {String(version.changeKind ?? '')} ·{' '}
              {String(version.createdAt ?? '')}
            </li>
          ))}
        </ul>
      </section>
    </aside>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
