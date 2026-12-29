// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 作品库状态机 — 授权状态、列表分页、扫码登录、按需取官方文本。
 * 与 UI 解耦:页面只消费返回值,不在渲染层堆 async 链。
 */
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useTranslations } from 'next-intl'

import { apiOrThrow, fetchRaw } from '@/lib/api'
import { useToast } from '@/hooks/use-toast'
import type { LoginPhase } from './AccountStatusCard'
import type {
  DouyinAuthStatus,
  DouyinLoginTicket,
  DouyinPage,
  DouyinVideo,
  TranscriptState,
} from './types'

type ListKind = 'videos' | 'favorites'

const PAGE_SIZE = 20
const LOGIN_TIMEOUT_MS = 180_000
const POLL_INTERVAL_MS = 2_500

export function useDouyinWorkspace() {
  const t = useTranslations('publish.workspace')
  const toast = useToast()

  const [status, setStatus] = React.useState<DouyinAuthStatus | null>(null)
  const [statusLoading, setStatusLoading] = React.useState(true)
  const [loggingOut, setLoggingOut] = React.useState(false)
  const [tab, setTab] = React.useState<ListKind>('videos')
  const [items, setItems] = React.useState<DouyinVideo[]>([])
  const [cursor, setCursor] = React.useState<number | null>(null)
  const [hasMore, setHasMore] = React.useState(false)
  const [listLoading, setListLoading] = React.useState(false)
  const [transcripts, setTranscripts] = React.useState<Record<string, TranscriptState>>({})
  const [loginPhase, setLoginPhase] = React.useState<LoginPhase>('idle')
  const [qrUrl, setQrUrl] = React.useState<string | null>(null)

  const pollRef = React.useRef<number | null>(null)
  const qrRef = React.useRef<string | null>(null)

  const clearPoll = React.useCallback(() => {
    if (pollRef.current !== null) {
      window.clearTimeout(pollRef.current)
      pollRef.current = null
    }
  }, [])

  const setQr = React.useCallback((url: string | null) => {
    if (qrRef.current) URL.revokeObjectURL(qrRef.current)
    qrRef.current = url
    setQrUrl(url)
  }, [])

  React.useEffect(
    () => () => {
      clearPoll()
      if (qrRef.current) URL.revokeObjectURL(qrRef.current)
    },
    [clearPoll],
  )

  const loadList = React.useCallback(
    async (kind: ListKind, nextCursor: number | null, append: boolean) => {
      setListLoading(true)
      try {
        const qs = new URLSearchParams({ count: String(PAGE_SIZE) })
        if (nextCursor !== null) qs.set('cursor', String(nextCursor))
        const page = await apiOrThrow<DouyinPage>(`/api/douyin-workspace/${kind}?${qs.toString()}`)
        setItems((prev) => (append ? [...prev, ...page.items] : page.items))
        setCursor(page.nextCursor)
        setHasMore(page.hasMore)
      } catch (err) {
        toast.error(toUserFriendlyMessage(err) || t('errLoad'))
        if (!append) setItems([])
      } finally {
        setListLoading(false)
      }
    },
    [t, toast],
  )

  const loadStatus = React.useCallback(async () => {
    setStatusLoading(true)
    try {
      const next = await apiOrThrow<DouyinAuthStatus>('/api/douyin-workspace/status')
      setStatus(next)
      return next
    } catch {
      // 未登录是常态:授权卡自己会显示「未授权」,不再弹 toast 打扰
      setStatus(null)
      return null
    } finally {
      setStatusLoading(false)
    }
  }, [])

  React.useEffect(() => {
    void (async () => {
      const next = await loadStatus()
      if (next?.loggedIn) await loadList('videos', null, false)
    })()
  }, [loadStatus, loadList])

  const switchTab = (kind: ListKind): void => {
    if (kind === tab) return
    setTab(kind)
    setItems([])
    setCursor(null)
    setHasMore(false)
    void loadList(kind, null, false)
  }

  const refresh = async (): Promise<void> => {
    const next = await loadStatus()
    if (!next?.loggedIn) {
      setItems([])
      setCursor(null)
      setHasMore(false)
      setTranscripts({})
      return
    }
    await loadList(tab, null, false)
  }

  const logout = async (): Promise<void> => {
    clearPoll()
    setLoggingOut(true)
    try {
      await apiOrThrow<{ loggedOut: boolean }>('/api/douyin-workspace/logout', {
        method: 'POST',
      })
      setStatus(null)
      setItems([])
      setCursor(null)
      setHasMore(false)
      setTranscripts({})
      setLoginPhase('idle')
      setQr(null)
      toast.success(t('logoutDone'))
    } catch (err) {
      toast.error(toUserFriendlyMessage(err) || t('logoutFailed'))
    } finally {
      setLoggingOut(false)
    }
  }

  const loadAll = React.useCallback(async (): Promise<DouyinVideo[]> => {
    const all: DouyinVideo[] = []
    let nextCursor: number | null = null
    for (let pageNo = 0; pageNo < 20; pageNo++) {
      const qs = new URLSearchParams({ count: String(PAGE_SIZE) })
      if (nextCursor !== null) qs.set('cursor', String(nextCursor))
      const page = await apiOrThrow<DouyinPage>(`/api/douyin-workspace/${tab}?${qs.toString()}`)
      all.push(...page.items)
      nextCursor = page.nextCursor
      if (!page.hasMore || nextCursor === null) break
    }
    return all
  }, [tab])

  const startLogin = async (): Promise<void> => {
    clearPoll()
    setLoginPhase('loading')
    setQr(null)
    try {
      const ticket = await apiOrThrow<DouyinLoginTicket>('/api/douyin-workspace/login/begin', {
        method: 'POST',
      })
      if (ticket.alreadyLoggedIn) {
        setLoginPhase('success')
        await refresh()
        return
      }
      const blob = await fetchRaw('/api/douyin-workspace/login/qrcode')
      setQr(URL.createObjectURL(blob))
      setLoginPhase('waiting')

      const deadline = Date.now() + LOGIN_TIMEOUT_MS
      const tick = async (): Promise<void> => {
        if (Date.now() > deadline) {
          setLoginPhase('expired')
          return
        }
        try {
          const result = await apiOrThrow<{ done: boolean; pending: boolean }>(
            '/api/douyin-workspace/login/complete',
            { method: 'POST' },
          )
          if (result.done) {
            setLoginPhase('success')
            setQr(null)
            await refresh()
            return
          }
        } catch (err) {
          setLoginPhase('expired')
          toast.error(toUserFriendlyMessage(err))
          return
        }
        pollRef.current = window.setTimeout(() => void tick(), POLL_INTERVAL_MS)
      }
      pollRef.current = window.setTimeout(() => void tick(), POLL_INTERVAL_MS)
    } catch (err) {
      setLoginPhase('idle')
      toast.error(toUserFriendlyMessage(err) || t('errCliMissing'))
    }
  }

  const loadTranscript = async (itemId: string): Promise<void> => {
    setTranscripts((prev) => ({ ...prev, [itemId]: { loading: true } }))
    try {
      const res = await apiOrThrow<{ itemId: string; text: string; empty: boolean }>(
        `/api/douyin-workspace/transcript?itemId=${encodeURIComponent(itemId)}`,
      )
      setTranscripts((prev) => ({
        ...prev,
        [itemId]: { loading: false, text: res.text, empty: res.empty },
      }))
    } catch (err) {
      setTranscripts((prev) => {
        const next = { ...prev }
        delete next[itemId]
        return next
      })
      toast.error(toUserFriendlyMessage(err))
    }
  }

  return {
    status,
    statusLoading,
    loggingOut,
    tab,
    items,
    cursor,
    hasMore,
    listLoading,
    transcripts,
    loginPhase,
    qrUrl,
    loggedIn: Boolean(status?.loggedIn),
    switchTab,
    refresh,
    logout,
    startLogin,
    loadTranscript,
    loadAll,
    loadMore: () => loadList(tab, cursor, true),
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠