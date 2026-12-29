// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Crown, Users } from 'lucide-react'

import { Button } from '@ihui/ui-react'
import { adminTabCls as tabCls } from '@/lib/admin-tab'
import { useVipCrud } from './useVipCrud'
import { VipTable } from './VipTable'
import { VipFormDialog, VipDeleteDialog } from './VipDialogs'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import {
  LEVEL_RESOURCE,
  LEVEL_PERM,
  LEVEL_FIELDS,
  LEVEL_SEARCH,
  LEVEL_DATE_FIELDS,
  LEVEL_ALL_KEYS,
  LEVEL_LABELS,
  LEVEL_EMPTY,
  buildLevelExport,
  USER_RESOURCE,
  USER_PERM,
  USER_FIELDS,
  USER_SEARCH,
  USER_DATE_FIELDS,
  USER_ALL_KEYS,
  USER_LABELS,
  USER_EMPTY,
  buildUserExport,
  type VipCrudConfig,
} from './helpers'

type TFn = (key: string, values?: Record<string, string | number>) => string

function translateItems<T extends { label: string }>(items: T[], tf: TFn): T[] {
  return items.map((item) => ({ ...item, label: tf(item.label) }))
}

function translateLabels(
  keys: string[],
  labels: Record<string, string>,
  tf: TFn,
): Record<string, string> {
  return Object.fromEntries(keys.map((k) => [k, tf(labels[k] ?? '')]))
}

function buildLevelConfig(tf: TFn): VipCrudConfig {
  return {
    resource: LEVEL_RESOURCE,
    perm: LEVEL_PERM,
    fields: translateItems(LEVEL_FIELDS, tf),
    searchFields: translateItems(LEVEL_SEARCH, tf),
    dateFields: translateItems(LEVEL_DATE_FIELDS, tf),
    allKeys: LEVEL_ALL_KEYS,
    labels: translateLabels(LEVEL_ALL_KEYS, LEVEL_LABELS, tf),
    empty: LEVEL_EMPTY,
    exportColumns: buildLevelExport((k) => tf(k)),
    exportName: '',
    exportMode: 'api',
  }
}

function buildUserConfig(tf: TFn): VipCrudConfig {
  return {
    resource: USER_RESOURCE,
    perm: USER_PERM,
    fields: translateItems(USER_FIELDS, tf),
    searchFields: translateItems(USER_SEARCH, tf),
    dateFields: translateItems(USER_DATE_FIELDS, tf),
    allKeys: USER_ALL_KEYS,
    labels: translateLabels(USER_ALL_KEYS, USER_LABELS, tf),
    empty: USER_EMPTY,
    exportColumns: buildUserExport((k) => tf(k)),
    exportName: '',
    exportMode: 'list',
  }
}

export default function VipLevelPage() {
  const t = useTranslations('admin.membersLevels')
  const tf = useTranslations('admin.memberLevelFields') as unknown as TFn
  const levelConfig = React.useMemo(() => buildLevelConfig(tf), [tf])
  const userConfig = React.useMemo(() => buildUserConfig(tf), [tf])
  const [tab, setTab] = React.useState<'level' | 'user'>('level')
  const level = useVipCrud({ ...levelConfig, exportName: t('exportNameLevel') })
  const user = useVipCrud({
    ...userConfig,
    exportName: t('exportNameUser'),
    enabled: tab === 'user',
  })

  return (
    <AdminPageContainer>
      <div className="flex items-center justify-between">
        <AdminPageTitle className="flex items-center gap-2">
          <Crown className="h-6 w-6 text-primary" />
          {t('title')}
        </AdminPageTitle>
      </div>

      <div className="flex gap-1 rounded-lg bg-muted/30 p-1">
        <Button
          variant="bare"
          size="auto"
          onClick={() => setTab('level')}
          className={tabCls(tab === 'level')}
        >
          <Crown className="mr-1 inline h-4 w-4" />
          {t('tabLevel')}
        </Button>
        <Button
          variant="bare"
          size="auto"
          onClick={() => setTab('user')}
          className={tabCls(tab === 'user')}
        >
          <Users className="mr-1 inline h-4 w-4" />
          {t('tabUser')}
        </Button>
      </div>

      {tab === 'level' && (
        <>
          <VipTable
            perm={LEVEL_PERM}
            searchFields={levelConfig.searchFields}
            allKeys={LEVEL_ALL_KEYS}
            labels={levelConfig.labels}
            list={level.list}
            isLoading={level.isLoading}
            total={level.total}
            page={level.page}
            totalPages={level.totalPages}
            search={level.search}
            onSearchChange={level.setSearch}
            onSearch={() => level.setPage(1)}
            onReset={level.handleReset}
            onExport={level.handleExport}
            onCreate={level.openCreate}
            onEdit={level.openEdit}
            onDelete={level.setDelId}
            onPageChange={level.setPage}
            emptyIcon={<Crown className="empty-state-icon" />}
          />
          <VipFormDialog
            open={level.open}
            editing={level.editing}
            form={level.form}
            fields={levelConfig.fields}
            dateFields={levelConfig.dateFields}
            titleCreate={t('titleCreateLevel')}
            titleEdit={t('titleEditLevel')}
            descCreate={t('descCreateLevel')}
            descEdit={t('descEditLevel')}
            isPending={level.saveMut.isPending}
            onFormChange={level.setForm}
            onClose={level.closeDialog}
            onSubmit={level.submit}
          />
          <VipDeleteDialog
            open={level.delId !== null}
            isPending={level.delMut.isPending}
            onClose={() => level.setDelId(null)}
            onConfirm={() => level.delId && level.delMut.mutate(level.delId)}
          />
        </>
      )}

      {tab === 'user' && (
        <>
          <VipTable
            perm={USER_PERM}
            searchFields={userConfig.searchFields}
            allKeys={USER_ALL_KEYS}
            labels={userConfig.labels}
            list={user.list}
            isLoading={user.isLoading}
            total={user.total}
            page={user.page}
            totalPages={user.totalPages}
            search={user.search}
            onSearchChange={user.setSearch}
            onSearch={() => user.setPage(1)}
            onReset={user.handleReset}
            onExport={user.handleExport}
            onCreate={user.openCreate}
            onEdit={user.openEdit}
            onDelete={user.setDelId}
            onPageChange={user.setPage}
            emptyIcon={<Users className="empty-state-icon" />}
          />
          <VipFormDialog
            open={user.open}
            editing={user.editing}
            form={user.form}
            fields={userConfig.fields}
            dateFields={userConfig.dateFields}
            titleCreate={t('titleCreateUser')}
            titleEdit={t('titleEditUser')}
            descCreate={t('descCreateUser')}
            descEdit={t('descEditUser')}
            isPending={user.saveMut.isPending}
            onFormChange={user.setForm}
            onClose={user.closeDialog}
            onSubmit={user.submit}
          />
          <VipDeleteDialog
            open={user.delId !== null}
            isPending={user.delMut.isPending}
            onClose={() => user.setDelId(null)}
            onConfirm={() => user.delId && user.delMut.mutate(user.delId)}
          />
        </>
      )}
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
