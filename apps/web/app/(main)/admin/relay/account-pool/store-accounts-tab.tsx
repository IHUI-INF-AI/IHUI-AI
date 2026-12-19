// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​

'use client'

import { Button, Loader2, MonitorDown, Plus, RefreshCw } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { STORE_CATEGORY_LABEL } from '@ihui/shared/constants/store-platforms'
import type { StoreProbeReport } from '@/lib/tauri-bridge'
import { type AccountRow } from './account-pool-shared'
import { StoreAddDialog, StoreProbeDialog } from './components/store-account-dialogs'

export interface StoreAccountsTabProps {
  storeColumns: Column<AccountRow>[]
  storeList: AccountRow[]
  storeQuery: { refetch: () => unknown; isFetching: boolean; isLoading: boolean }
  storeSessionQuery: { refetch: () => unknown }
  storeAddOpen: boolean
  onStoreAddOpenChange: (open: boolean) => void
  storeProbe: { title: string; report: StoreProbeReport } | null
  onStoreProbeChange: (probe: { title: string; report: StoreProbeReport } | null) => void
  seedPending: boolean
  onSeed: () => void
}

export function StoreAccountsTab(props: StoreAccountsTabProps) {
  const {
    storeColumns,
    storeList,
    storeQuery,
    storeSessionQuery,
    storeAddOpen,
    onStoreAddOpenChange,
    storeProbe,
    onStoreProbeChange,
    seedPending,
    onSeed,
  } = props
  return (
    <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg bg-card px-4 py-3">

              <div className="space-y-1">

                <div className="flex items-center gap-2 text-body font-medium">

                  <MonitorDown className="h-4 w-4 text-primary" />

                  {STORE_CATEGORY_LABEL}

                </div>

                <p className="max-w-3xl text-label text-muted-foreground">

                  这里只存商店开发者后台的账号标识与登录入口,不存密码。桌面端每个账号使用独立的浏览器配置(profile),登录态落本机磁盘;同一平台多个账号互不覆盖,关闭窗口或重启应用后再打开仍是该账号的登录态。注意:旧内置浏览器标签里的登录态不会共享到独立账号窗口,接口分析也只分析独立窗口。窗口打开后会识别平台自己的高频心跳

                  GET,每 10 分钟带 Cookie

                  错峰重放一次;识别不到才回退站点根。不采集、不保存请求头值到磁盘。同一平台同时登录多个账号可能被平台互相挤下线,建议按需切换;平台侧会话过期/风控验证仍需重登一次。

                </p>

              </div>

              <div className="flex items-center gap-2">

                <Button variant="outline" onClick={() => onStoreAddOpenChange(true)}>

                  <Plus className="h-4 w-4" />

                  新增账号

                </Button>

                <Button

                  variant="outline"

                  onClick={() => {

                    void storeQuery.refetch()

                    void storeSessionQuery.refetch()

                  }}

                  disabled={storeQuery.isFetching}

                >

                  <RefreshCw className={`h-4 w-4 ${storeQuery.isFetching ? 'animate-spin' : ''}`} />

                  刷新

                </Button>

              </div>

            </div>



            <DataTable

              columns={storeColumns}

              data={storeList}

              rowKey={(k) => k.id}

              loading={storeQuery.isLoading}

              loadingRows={7}

              emptyState={

                <div className="py-4 text-center">

                  <p className="text-muted-foreground">

                    应用上架平台账号还没写入号池(内置 7 个平台可一键补齐)

                  </p>

                  <Button

                    className="mt-3"

                    disabled={seedPending}

                    onClick={onSeed}

                  >

                    {seedPending ? (

                      <Loader2 className="h-4 w-4 animate-spin" />

                    ) : (

                      <Plus className="h-4 w-4" />

                    )}

                    写入内置 7 个平台

                  </Button>

                </div>

              }

            />

            <StoreAddDialog open={storeAddOpen} onOpenChange={onStoreAddOpenChange} />

            <StoreProbeDialog

              probe={storeProbe}

              onOpenChange={(o) => {

                if (!o) onStoreProbeChange(null)

              }}

            />
    </div>
  )
}
