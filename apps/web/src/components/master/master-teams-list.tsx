// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ChevronRight, Plus, RefreshCw, Sparkles, Users } from 'lucide-react'
import { AlertCircle } from '@/components/icons/lucide-safe'
import { Input, Button } from '@ihui/ui-react'
import { buildTeamOverview, formatTeamTime } from './master-teams-model'
import type { MasterTeamsController } from './use-master-teams'

export function MasterTeamsList({
  team,
  className = '',
  onCoordinate,
}: {
  team: MasterTeamsController
  className?: string
  onCoordinate: () => void
}) {
  const { t, rows, loading, error, notice, name, setName, creating, create, load, openTeam } = team
  const overview = buildTeamOverview(rows)

  return (
    <div className={`flex h-full min-h-0 flex-col ${className}`}>
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2 text-size-strong font-medium text-master-ink">
          <Users className="h-4 w-4 text-master-ink-muted" />
          {t('teamsPanelTitle')}
        </div>
        <Button
          type="button"
          variant="icon-muted"
          size="icon-xs"
          onClick={() => void load()}
          aria-label={t('teamsRefreshAria')}
          className="text-master-ink-muted hover:bg-master-soft-4 hover:text-master-ink [&_svg]:size-3.5"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
        </Button>
      </div>

      <div className="shrink-0 px-4 pb-2 sm:px-6">
        <div className="flex gap-2">
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') void create()
            }}
            placeholder={t('teamsNewPlaceholder')}
            aria-label={t('teamsNewAria')}
            maxLength={128}
            className="h-9 min-w-0 flex-1 rounded-md border border-line-container bg-master-surface px-3 text-size-label text-master-ink shadow-none outline-none transition placeholder:text-master-ink-faint focus:border-line-focus"
          />
          <Button
            type="button"
            variant="bare"
            disabled={!name.trim() || creating}
            onClick={() => void create()}
            className="shrink-0 gap-1 rounded-md bg-master-ink px-3 py-0 text-size-label font-medium text-white transition hover:opacity-90 disabled:opacity-40 [&_svg]:size-3.5"
          >
            <Plus className="h-3.5 w-3.5" />
            {creating ? t('teamsCreating') : t('teamsCreate')}
          </Button>
        </div>
        <p className="mt-1.5 text-size-body-sm leading-5 text-master-ink-faint">
          {t('teamsIntro')}
        </p>
      </div>

      <div className="min-h-0 flex-1 overflow-auto px-4 pb-4 sm:px-6">
        {notice && (
          <div className="mb-2 rounded-md bg-master-green-soft px-3 py-2 text-size-label text-master-green">
            {notice}
          </div>
        )}
        {error && (
          <div className="mb-2 flex items-start gap-2 rounded-md bg-master-soft-2 p-3 text-size-label text-master-red">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span className="min-w-0 flex-1">{error}</span>
            <Button size="auto"
              variant="bare"
              type="button"
              onClick={() => void load()}
              className="shrink-0 p-0 underline"
            >
              {t('teamsRetry')}
            </Button>
          </div>
        )}

        {loading && rows.length === 0 && !error && (
          <p className="mt-8 text-center text-size-label text-master-ink-faint">
            {t('teamsLoadingTeams')}
          </p>
        )}

        {!loading && rows.length === 0 && !error && (
          <div className="mt-8 rounded-lg bg-muted/30 px-4 py-8 text-center">
            <p className="text-size-label text-master-ink-muted">{t('teamsEmptyTitle')}</p>
            <p className="mt-1 text-size-label text-master-ink-faint">{t('teamsEmptyBody')}</p>
          </div>
        )}

        {!loading && rows.length > 0 && (
          <div className="mb-3 rounded-lg bg-master-soft-2 p-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-4">
                <div>
                  <p className="text-size-strong font-semibold leading-6 text-master-ink">
                    {overview.activeCount}
                  </p>
                  <p className="text-size-body-sm text-master-ink-subtle">{t('teamsStatActive')}</p>
                </div>
                <div>
                  <p className="text-size-strong font-semibold leading-6 text-master-ink">
                    {overview.memberCount}
                  </p>
                  <p className="text-size-body-sm text-master-ink-subtle">
                    {t('teamsStatMembers')}
                  </p>
                </div>
                <div>
                  <p className="text-size-strong font-semibold leading-6 text-master-ink">
                    {overview.dissolvedCount}
                  </p>
                  <p className="text-size-body-sm text-master-ink-subtle">
                    {t('teamsStatDissolved')}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="bare"
                size="sm"
                onClick={onCoordinate}
                className="shrink-0 gap-1 rounded-md bg-master-ink px-2.5 text-size-label font-medium text-white transition hover:opacity-90 [&_svg]:size-3.5"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {t('teamsCoordinate')}
              </Button>
            </div>
          </div>
        )}

        <ul className="space-y-1">
          {rows.map((row) => {
            const active = row.team.status === 'active'
            return (
              <li key={row.team.id}>
                <Button size="auto"
                  type="button"
                  variant="bare"
                  disabled={!active}
                  onClick={() => void openTeam(row)}
                  className={`flex w-full items-center justify-start gap-2 rounded-md px-2 py-2 text-left transition ${
                    active ? 'hover:bg-master-soft-2' : 'opacity-70'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                      active ? 'bg-master-green' : 'bg-master-ink-faint'
                    }`}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-size-label text-master-ink">
                      {row.team.name}
                    </span>
                    <span className="mt-0.5 block text-size-body-sm text-master-ink-subtle">
                      {active ? t('teamsStatusActive') : t('teamsStatusDissolved')}
                      {t('teamsMetaLine', {
                        count: row.memberCount,
                        time: formatTeamTime(row.team.createdAt),
                      })}
                    </span>
                  </span>
                  {active && (
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-master-ink-faint" />
                  )}
                </Button>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
