// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { Button, LogIn, ShieldCheck, Cpu } from '@ihui/ui-react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { isStoreLoggedOutUrl } from '@ihui/shared/constants/store-platforms'
import type { Column } from '@/components/data/DataTable'
import { Tooltip } from '@/components/feedback'
import { type AccountRow, type StoreSessionState, storePlatformLogin } from './account-pool-shared'


interface StoreColumnsContext {
  sessionStates: Record<string, StoreSessionState> | undefined
  locale: string
  openStoreLogin: (row: AccountRow) => Promise<void> | void
  detectStoreSession: (row: AccountRow) => Promise<void> | void
  analyzeStoreAccount: (row: AccountRow) => Promise<void> | void
  removeStoreAccount: (row: AccountRow) => void
}

export function useStoreColumns(ctx: StoreColumnsContext): Column<AccountRow>[] {
  const t = useTranslations('admin.storeAccounts')
  const storeSessionBadge = (
    state: StoreSessionState | undefined,
    row: AccountRow,
  ): { text: string; cls: string } => {
    if (!state?.url) return { text: t('notOpened'), cls: 'bg-muted text-muted-foreground' }
    const { platform } = storePlatformLogin(row)
    if (platform && isStoreLoggedOutUrl(state.url, platform)) {
      return { text: t('needRelogin'), cls: 'bg-red-500/10 text-red-600 dark:text-red-400' }
    }
    const cookie = state.cookie
    if (cookie && cookie.httpOnlyPersistentCookies === 0 && cookie.httpOnlySessionCookies > 0) {
      return { text: t('sessionState'), cls: 'bg-amber-500/10 text-amber-600 dark:text-amber-400' }
    }
    if (cookie && cookie.httpOnlyPersistentCookies > 0) {
      return {
        text: t('persistentLogin'),
        cls: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
      }
    }
    return { text: t('opened'), cls: 'bg-sky-500/10 text-sky-600 dark:text-sky-400' }
  }
  const storeSessionDetail = (state: StoreSessionState | undefined, locale: string): string => {
    if (!state?.url) return t('loginWindowNotOpen')
    const cookie = state.cookie
    if (!cookie) return t('cookieUnreadable')
    const fmtTs = (ts: number) => new Date(ts * 1000).toLocaleString(locale)
    const parts = [
      t('cookieSummary', { total: cookie.total }),
      t('cookiePersistent', { count: cookie.persistentCookies }),
      t('cookieSession', { count: cookie.sessionCookies }),
      t('cookieHttpOnlyPersistent', { count: cookie.httpOnlyPersistentCookies }),
    ]
    if (cookie.earliestExpiry) parts.push(t('earliestExpiry', { time: fmtTs(cookie.earliestExpiry) }))
    if (cookie.latestExpiry) parts.push(t('latestExpiry', { time: fmtTs(cookie.latestExpiry) }))
    parts.push(
      state.keepalive
        ? t('keepaliveApi', { url: state.keepalive, suffix: state.keepaliveLive ? '' : t('lastDetected') })
        : t('keepaliveUnknown'),
    )
    return parts.join(' · ')
  }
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
      title: t('colPlatform'),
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
      title: t('colAccount'),
      render: (k) => <span className="font-medium">{k.name}</span>,
    },
    {
      key: 'uid',
      title: t('colUid'),
      render: (k) => (
        <span className="font-mono text-label text-muted-foreground">{k.uid ?? '-'}</span>
      ),
    },
    {
      key: 'session',
      title: t('colSession'),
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
                {t('persistentShort', { persistent: sessionState.cookie.persistentCookies, session: sessionState.cookie.sessionCookies })}
              </div>
            )}
          </>
        )
      },
    },
    {
      key: 'loginUrl',
      title: t('colLoginUrl'),
      render: (k) => {
        const { loginUrl } = storePlatformLogin(k)
        return loginUrl ? (
          <Tooltip content={loginUrl}>
            <span className="block max-w-[20rem] truncate text-label text-muted-foreground">
              {loginUrl}
            </span>
          </Tooltip>
        ) : (
          <span className="text-label text-muted-foreground">{t('notRegistered')}</span>
        )
      },
    },
    {
      key: 'actions',
      title: t('colActions'),
      align: 'right',
      render: (k) => {
        const { loginUrl } = storePlatformLogin(k)
        return (
          <div className="flex items-center justify-end gap-1">
            <Button size="sm" disabled={!loginUrl} onClick={() => void openStoreLogin(k)}>
              <LogIn className="h-4 w-4" />
              {t('btnOpenSwitch')}
            </Button>
            <Button size="sm" variant="outline" onClick={() => void detectStoreSession(k)}>
              <ShieldCheck className="h-4 w-4" />
              {t('btnDetect')}
            </Button>
            <Button size="sm" variant="outline" onClick={() => void analyzeStoreAccount(k)}>
              <Cpu className="h-4 w-4" />
              {t('btnAnalyze')}
            </Button>
            <RowDeleteButton
              size="sm"
              variant="ghost"
              aria-label={t('deleteAria')}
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