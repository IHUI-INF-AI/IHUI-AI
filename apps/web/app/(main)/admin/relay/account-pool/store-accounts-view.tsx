// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Button, LogIn, ShieldCheck, Cpu } from '@ihui/ui-react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { isStoreLoggedOutUrl } from '@ihui/shared/constants/store-platforms'
import type { Column } from '@/components/data/DataTable'
import { Tooltip } from '@/components/feedback'
import { type AccountRow, type StoreSessionState, storePlatformLogin } from './account-pool-shared'

export function storeSessionBadge(
  state: StoreSessionState | undefined,
  row: AccountRow,
): { text: string; cls: string } {
  if (!state?.url) return { text: '未打开', cls: 'bg-muted text-muted-foreground' }
  const { platform } = storePlatformLogin(row)
  if (platform && isStoreLoggedOutUrl(state.url, platform)) {
    return { text: '需重登', cls: 'bg-red-500/10 text-red-600 dark:text-red-400' }
  }
  const cookie = state.cookie
  if (cookie && cookie.httpOnlyPersistentCookies === 0 && cookie.httpOnlySessionCookies > 0) {
    return { text: '会话态', cls: 'bg-amber-500/10 text-amber-600 dark:text-amber-400' }
  }
  if (cookie && cookie.httpOnlyPersistentCookies > 0) {
    return {
      text: '持久登录',
      cls: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    }
  }
  return { text: '已打开', cls: 'bg-sky-500/10 text-sky-600 dark:text-sky-400' }
}

export function storeSessionDetail(state: StoreSessionState | undefined, locale: string): string {
  if (!state?.url) return '登录窗未打开'
  const cookie = state.cookie
  if (!cookie) return '窗口已打开,但未能读取 Cookie 摘要'
  const fmtTs = (ts: number) => new Date(ts * 1000).toLocaleString(locale)
  const parts = [
    `Cookie 共 ${cookie.total} 个`,
    `持久 ${cookie.persistentCookies}`,
    `会话 ${cookie.sessionCookies}`,
    `HttpOnly 持久 ${cookie.httpOnlyPersistentCookies}`,
  ]
  if (cookie.earliestExpiry) parts.push(`最早到期 ${fmtTs(cookie.earliestExpiry)}`)
  if (cookie.latestExpiry) parts.push(`最晚到期 ${fmtTs(cookie.latestExpiry)}`)
  parts.push(
    state.keepalive
      ? `保活接口 GET ${state.keepalive}${state.keepaliveLive ? '' : '(上次识别)'}`
      : '保活接口未识别(回退站点根)',
  )
  return parts.join(' · ')
}

export interface StoreColumnsContext {
  sessionStates: Record<string, StoreSessionState> | undefined
  locale: string
  openStoreLogin: (row: AccountRow) => Promise<void> | void
  detectStoreSession: (row: AccountRow) => Promise<void> | void
  analyzeStoreAccount: (row: AccountRow) => Promise<void> | void
  removeStoreAccount: (row: AccountRow) => void
}

export function buildStoreColumns(ctx: StoreColumnsContext): Column<AccountRow>[] {
  const {
    sessionStates,
    locale,
    openStoreLogin,
    detectStoreSession,
    analyzeStoreAccount,
    removeStoreAccount,
  } = ctx
  return [
    {
      key: 'platform',
      title: '平台',
      render: (k) => {
        const { platform } = storePlatformLogin(k)
        const label = platform?.label ?? k.providerCode
        const note = platform?.note
        return (
          <div>
            <div className="flex flex-wrap items-center gap-1 font-medium">
              {label}
              {note && (
                <span className="whitespace-nowrap rounded-md bg-sky-500/10 px-1.5 py-0.5 text-label font-normal text-sky-600 dark:text-sky-400">
                  {note}
                </span>
              )}
            </div>
            <div className="font-mono text-label text-muted-foreground">{k.providerCode}</div>
          </div>
        )
      },
    },
    {
      key: 'name',
      title: '账号',
      render: (k) => <span className="font-medium">{k.name}</span>,
    },
    {
      key: 'uid',
      title: 'uid / 开发者 ID',
      render: (k) => (
        <span className="font-mono text-label text-muted-foreground">{k.uid ?? '-'}</span>
      ),
    },
    {
      key: 'session',
      title: '登录态',
      render: (k) => {
        const sessionState = sessionStates?.[k.id]
        const session = storeSessionBadge(sessionState, k)
        return (
          <>
            <Tooltip content={storeSessionDetail(sessionState, locale)}>
              <span
                className={`whitespace-nowrap rounded-md px-1.5 py-0.5 text-label ${session.cls}`}
              >
                {session.text}
              </span>
            </Tooltip>
            {sessionState?.url && sessionState.cookie && (
              <div className="mt-0.5 whitespace-nowrap text-label text-muted-foreground">
                持久 {sessionState.cookie.persistentCookies} · 会话{' '}
                {sessionState.cookie.sessionCookies}
              </div>
            )}
          </>
        )
      },
    },
    {
      key: 'loginUrl',
      title: '登录入口',
      render: (k) => {
        const { loginUrl } = storePlatformLogin(k)
        return loginUrl ? (
          <Tooltip content={loginUrl}>
            <span className="block max-w-[20rem] truncate text-label text-muted-foreground">
              {loginUrl}
            </span>
          </Tooltip>
        ) : (
          <span className="text-label text-muted-foreground">未登记</span>
        )
      },
    },
    {
      key: 'actions',
      title: '操作',
      align: 'right',
      render: (k) => {
        const { loginUrl } = storePlatformLogin(k)
        return (
          <div className="flex items-center justify-end gap-1">
            <Button size="sm" disabled={!loginUrl} onClick={() => void openStoreLogin(k)}>
              <LogIn className="h-4 w-4" />
              打开 / 切换
            </Button>
            <Button size="sm" variant="outline" onClick={() => void detectStoreSession(k)}>
              <ShieldCheck className="h-4 w-4" />
              检测
            </Button>
            <Button size="sm" variant="outline" onClick={() => void analyzeStoreAccount(k)}>
              <Cpu className="h-4 w-4" />
              分析
            </Button>
            <RowDeleteButton
              size="sm"
              variant="ghost"
              aria-label="删除账号"
              onClick={() => removeStoreAccount(k)}
              tone="default"
              iconClassName="h-4 w-4"
            />
          </div>
        )
      },
    },
  ]
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
