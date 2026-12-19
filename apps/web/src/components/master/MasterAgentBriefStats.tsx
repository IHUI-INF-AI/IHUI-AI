// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

type BriefT = (key: string, values?: Record<string, string | number>) => string

/**
 * 智能体履历抽屉的三格统计卡（2026-12-19 拆分自 MasterAgentBriefDrawer）：
 * 总运行次数 / 近 7 天运行次数 / 近 7 天成功率；未加载到数据时统一显示破折号。
 */
export function MasterAgentBriefStats({
  stats,
  t,
}: {
  stats: { runsTotal: number; runs7d: number; successRate: number } | null
  t: BriefT
}) {
  return (
    <div className="mt-3 grid grid-cols-3 gap-2">
      <div className="rounded-md bg-master-canvas px-2.5 py-2">
        <p className="text-size-badge text-master-ink-faint">{t('totalRuns')}</p>
        <p className="mt-0.5 text-size-strong font-semibold tabular-nums text-master-ink">
          {stats ? t('runsCount', { count: stats.runsTotal }) : '—'}
        </p>
      </div>
      <div className="rounded-md bg-master-canvas px-2.5 py-2">
        <p className="text-size-badge text-master-ink-faint">{t('last7d')}</p>
        <p className="mt-0.5 text-size-strong font-semibold tabular-nums text-master-ink">
          {stats ? t('runsCount', { count: stats.runs7d }) : '—'}
        </p>
      </div>
      <div className="rounded-md bg-master-canvas px-2.5 py-2">
        <p className="text-size-badge text-master-ink-faint">{t('successRate7d')}</p>
        <p className="mt-0.5 text-size-strong font-semibold tabular-nums text-master-ink">
          {stats && stats.runs7d > 0 ? `${Math.round(stats.successRate * 100)}%` : '—'}
        </p>
      </div>
    </div>
  )
}
