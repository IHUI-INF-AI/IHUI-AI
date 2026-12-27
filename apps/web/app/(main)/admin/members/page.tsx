// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useDebouncedSearch } from '@/hooks/use-debounce'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Crown, Plus, UploadCloud } from 'lucide-react'
import {
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { selectClass } from '@/lib/form-styles'
import { fetchMembers, type Member, type MemberLevel, api, PAGE_SIZE } from './types'
import { MemberStats } from './MemberStats'
import { MembersTable } from './MembersTable'
import { MemberCreateDialog } from './MemberCreateDialog'
import { MemberImportDialog } from './MemberImportDialog'
import { MemberResetPwdDialog } from './MemberResetPwdDialog'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'

export default function AdminMembersPage() {
  const t = useTranslations('admin.members')
  const tm = useTranslations('members')

  const [search, setSearch] = React.useState('')
  const [page, setPage] = React.useState(1)
  const [statusFilter, setStatusFilter] = React.useState('all')
  const [levelFilter, setLevelFilter] = React.useState('all')
  const [open, setOpen] = React.useState(false)
  const [importOpen, setImportOpen] = React.useState(false)
  const [resetTarget, setResetTarget] = React.useState<Member | null>(null)

  const debounced = useDebouncedSearch(search, () => setPage(1))
  const { data: levelsData } = useQuery({
    queryKey: ['admin', 'members', 'levels', 'all'],
    queryFn: () =>
      api<{ list: MemberLevel[] }>(`/api/admin/members/levels`).then((d) => d.list ?? []),
  })
  const levelMap = React.useMemo(() => {
    const m = new Map<string, string>()
    const levels = levelsData ?? []
    for (const l of levels) m.set(l.id, l.name)
    return m
  }, [levelsData])

  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'members', 'list', debounced, page, statusFilter, levelFilter],
    queryFn: () =>
      fetchMembers({
        page,
        search: debounced,
        status: statusFilter,
        levelId: levelFilter,
      }),
  })

  const total = data?.total ?? 0
  const members = data?.list ?? []

  return (
    <AdminPageContainer>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />
        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/members/levels">
              <Crown className="h-4 w-4" />
              {t('levels')}
            </Link>
          </Button>
          <Button onClick={() => setOpen(true)} size="sm">
            <Plus className="h-4 w-4" />
            {t('create')}
          </Button>
          <Button onClick={() => setImportOpen(true)} variant="outline" size="sm">
            <UploadCloud className="h-4 w-4" />
            {t('importBtn')}
          </Button>
        </div>
      </div>

      <MemberStats t={t} />

      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('searchPlaceholder')}
          aria-label={t('search')}
          size="lg"
          wrapperClassName="w-full max-w-xs"
        />
        <Select
          value={statusFilter}
          onValueChange={(v) => {
            setStatusFilter(v)
            setPage(1)
          }}
        >
          <SelectTrigger className={selectClass} aria-label={tm('status')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{tm('allStatus')}</SelectItem>
            <SelectItem value="1">{t('statusActive')}</SelectItem>
            <SelectItem value="0">{t('statusPending')}</SelectItem>
            <SelectItem value="2">{t('statusSealed')}</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={levelFilter}
          onValueChange={(v) => {
            setLevelFilter(v)
            setPage(1)
          }}
        >
          <SelectTrigger className={selectClass} aria-label={tm('level')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{tm('allLevels')}</SelectItem>
            {(levelsData ?? []).map((l) => (
              <SelectItem key={l.id} value={l.id}>
                {l.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <MembersTable
        members={members}
        isLoading={isLoading}
        error={error}
        levelMap={levelMap}
        page={page}
        pageSize={PAGE_SIZE}
        total={total}
        onPageChange={setPage}
        onReset={setResetTarget}
      />

      <MemberCreateDialog
        open={open}
        onClose={() => setOpen(false)}
        levelsData={levelsData}
        t={t}
      />
      <MemberImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        onSuccess={() => setImportOpen(false)}
      />
      <MemberResetPwdDialog
        open={!!resetTarget}
        resetTarget={resetTarget}
        onClose={() => setResetTarget(null)}
        t={t}
      />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
