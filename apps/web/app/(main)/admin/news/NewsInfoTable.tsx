// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { Download, Plus, Edit, Info } from 'lucide-react'

import { exportToExcel } from '@/lib/export-utils'
import { HasPermi } from '@/components/auth/HasPermi'
import { Tooltip } from '@/components/feedback'
import { Button, Input } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { TruncatedText } from '@/components/common'
import { cn } from '@/lib/utils'

import { inputSm } from './types'
import type { useNewsInformation } from './useNewsInformation'
import { RowDeleteButton } from '@/components/common/row-delete-button'

type Props = ReturnType<typeof useNewsInformation>

export function NewsInfoTable(props: Props) {
  const t = useTranslations('admin.news')
  const tc = useTranslations('common')
  const {
    infoSearch,
    setInfoSearch,
    infoPage,
    setInfoPage,
    infoTotal,
    infoTotalPages,
    infoList,
    infoLoading,
    infoError,
    hasInfoSearch,
    openCreateInfo,
    openEditInfo,
    handleDeleteInfo,
    deleteInfoMut,
  } = props

  function handleExport() {
    const list = infoList as unknown as Record<string, unknown>[]
    exportToExcel(
      t('exportInfoTitle'),
      [
        { key: 'id', title: 'ID' },
        { key: 'title', title: t('colTitle') },
        { key: 'type', title: t('type') },
        { key: 'url', title: 'URL' },
        { key: 'sourceName', title: t('sourceName') },
        { key: 'sourceUrl', title: t('sourceUrl') },
        { key: 'sourceCreator', title: t('sourceCreator') },
        { key: 'sourceTime', title: t('sourceTime') },
        { key: 'insertTime', title: t('insertTime') },
        { key: 'browse', title: t('browse') },
        { key: 'creator', title: t('creator') },
        { key: 'crearedTime', title: t('colCreatedAt') },
      ],
      list,
    )
  }

  const columns: Column<(typeof infoList)[number]>[] = [
    {
      key: 'c1',
      title: 'ID',
      render: (info) => <>{info.id}</>,
    },
    {
      key: 'c2',
      title: t('colTitle'),
      render: (info) => (
        <>
          <TruncatedText value={info.title} className="max-w-[200px] font-medium" />
        </>
      ),
    },
    {
      key: 'c3',
      title: t('type'),
      render: (info) => <>{info.type ?? <span className="text-muted-foreground">—</span>}</>,
    },
    {
      key: 'c4',
      title: 'URL',
      render: (info) => (
        <>
          {info.url ? (
            <a
              href={info.url}
              target="_blank"
              rel="noreferrer"
              className="text-primary hover:underline"
            >
              {info.url}
            </a>
          ) : (
            <span className="text-muted-foreground">—</span>
          )}
        </>
      ),
    },
    {
      key: 'c5',
      title: t('sourceName'),
      render: (info) => <>{info.sourceName ?? <span className="text-muted-foreground">—</span>}</>,
    },
    {
      key: 'c6',
      title: t('sourceCreator'),
      render: (info) => (
        <>{info.sourceCreator ?? <span className="text-muted-foreground">—</span>}</>
      ),
    },
    {
      key: 'c7',
      title: t('sourceTime'),
      render: (info) => <>{info.sourceTime ?? '—'}</>,
    },
    {
      key: 'c8',
      title: t('browse'),
      render: (info) => <>{info.browse ?? 0}</>,
    },
    {
      key: 'c9',
      title: t('colActions'),
      align: 'right',
      render: (info) => (
        <>
          <div className="flex items-center justify-end gap-1">
            <HasPermi code="ai:information:edit">
              <Tooltip content={tc('edit')}>
                <Button variant="ghost" size="icon-sm" onClick={() => openEditInfo(info)}>
                  <Edit className="h-4 w-4" />
                </Button>
              </Tooltip>
            </HasPermi>
            <HasPermi code="ai:information:remove">
              <Tooltip content={tc('delete')}>
                <span className="inline-flex">
                  <RowDeleteButton
                    onClick={() => handleDeleteInfo(info)}
                    disabled={deleteInfoMut.isPending}
                  />
                </span>
              </Tooltip>
            </HasPermi>
          </div>
        </>
      ),
    },
  ]

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <HasPermi code="ai:information:export">
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download className="h-4 w-4" />
            {t('export')}
          </Button>
        </HasPermi>
        <HasPermi code="ai:information:add">
          <Button size="sm" onClick={openCreateInfo} className="ml-auto">
            <Plus className="h-4 w-4" />
            {t('addInfo')}
          </Button>
        </HasPermi>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Input
          value={infoSearch.title}
          onChange={(e) => setInfoSearch({ ...infoSearch, title: e.target.value })}
          placeholder={t('colTitle')}
          className={cn('w-32', inputSm)}
        />
        <Input
          value={infoSearch.url}
          onChange={(e) => setInfoSearch({ ...infoSearch, url: e.target.value })}
          placeholder="URL"
          className={cn('w-32', inputSm)}
        />
        <Input
          value={infoSearch.sourceName}
          onChange={(e) => setInfoSearch({ ...infoSearch, sourceName: e.target.value })}
          placeholder={t('sourceName')}
          className={cn('w-32', inputSm)}
        />
        <Input
          value={infoSearch.sourceUrl}
          onChange={(e) => setInfoSearch({ ...infoSearch, sourceUrl: e.target.value })}
          placeholder={t('sourceUrl')}
          className={cn('w-32', inputSm)}
        />
        <Input
          value={infoSearch.sourceCreator}
          onChange={(e) => setInfoSearch({ ...infoSearch, sourceCreator: e.target.value })}
          placeholder={t('sourceCreator')}
          className={cn('w-28', inputSm)}
        />
        <Input
          value={infoSearch.browse}
          onChange={(e) => setInfoSearch({ ...infoSearch, browse: e.target.value })}
          placeholder={t('browse')}
          className={cn('w-24', inputSm)}
        />
        <Input
          type="date"
          value={infoSearch.sourceTime}
          onChange={(e) => setInfoSearch({ ...infoSearch, sourceTime: e.target.value })}
          className={cn('w-36', inputSm)}
          aria-label={t('sourceTime')}
        />
        <Input
          type="date"
          value={infoSearch.insertTime}
          onChange={(e) => setInfoSearch({ ...infoSearch, insertTime: e.target.value })}
          className={cn('w-36', inputSm)}
          aria-label={t('insertTime')}
        />
        {hasInfoSearch && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              setInfoSearch({
                title: '',
                url: '',
                sourceName: '',
                sourceUrl: '',
                sourceCreator: '',
                sourceTime: '',
                insertTime: '',
                browse: '',
              })
            }
            className="text-label"
          >
            {tc('reset')}
          </Button>
        )}
      </div>

      <div className="overflow-x-auto ui-card rounded-lg">
        <DataTable<(typeof infoList)[number]>
          columns={columns}
          data={infoList}
          rowKey={(info, index) => String(info.id ?? index)}
          loading={infoLoading}
          errorState={infoError ? <>{toUserFriendlyMessage(infoError)}</> : undefined}
          emptyState={
            <>
              <Info className="empty-state-icon" />
              {t('noInfo')}
            </>
          }
          rowClassName="hover:bg-muted/30"
          pagination={{
            page: infoPage,
            pageSize: Math.max(1, Math.ceil(infoTotal / Math.max(1, infoTotalPages))),
            total: infoTotal,
          }}
          onPageChange={(page) => setInfoPage(page)}
        />
      </div>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
