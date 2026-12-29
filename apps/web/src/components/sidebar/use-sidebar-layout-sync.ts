// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import { getSidebarLayoutPreference, updateSidebarLayoutPreference } from '@ihui/api-client'
import {
  parseSidebarLayoutPreference,
  sidebarLayoutKey,
  type SidebarLayoutSnapshot,
} from './sidebar-layout-sync'

/**
 * 侧栏布局偏好跨设备同步(2026-12-30 立)。
 *
 * - localStorage/cookie 仍是首帧即时来源；登录后从服务端读一次，有远端值即覆盖本机。
 * - 远端从未设置过时，把本机当前布局种到账号，避免首次设置要等下一次改动才上云。
 * - 本机后续变更 500ms 防抖后整体覆盖上传；未登录不请求、不上行。
 */
export function useSidebarLayoutSync({
  userId,
  width,
  collapsed,
  minWidth,
  maxWidth,
  onApplyRemote,
}: {
  userId: string | null
  width: number
  collapsed: boolean
  minWidth: number
  maxWidth: number
  onApplyRemote: (layout: SidebarLayoutSnapshot) => void
}): void {
  const widthRef = React.useRef(width)
  widthRef.current = width
  const collapsedRef = React.useRef(collapsed)
  collapsedRef.current = collapsed
  const onApplyRemoteRef = React.useRef(onApplyRemote)
  onApplyRemoteRef.current = onApplyRemote
  const readyRef = React.useRef(false)
  const syncedKeyRef = React.useRef<string | null>(null)

  React.useEffect(() => {
    if (!userId) return
    let cancelled = false
    let appliedKey: string | null = null
    let shouldSeedRemote = false
    void getSidebarLayoutPreference()
      .then((res) => {
        if (cancelled || !res?.success) return
        const remote = parseSidebarLayoutPreference(res.data?.layout, minWidth, maxWidth)
        if (remote) {
          appliedKey = sidebarLayoutKey(remote)
          onApplyRemoteRef.current(remote)
        } else {
          shouldSeedRemote = true
        }
      })
      .catch(() => {
        // 网络失败保持本机偏好，下次挂载/换号重试
      })
      .finally(() => {
        if (cancelled) return
        readyRef.current = true
        const current = { width: widthRef.current, collapsed: collapsedRef.current }
        if (appliedKey) {
          syncedKeyRef.current = appliedKey
          return
        }
        const key = sidebarLayoutKey(current)
        syncedKeyRef.current = key
        if (shouldSeedRemote) {
          void updateSidebarLayoutPreference(current)
            .then((res) => {
              if (!cancelled && res?.success) syncedKeyRef.current = key
            })
            .catch(() => {})
        }
      })
    return () => {
      cancelled = true
      readyRef.current = false
    }
  }, [userId, minWidth, maxWidth])

  React.useEffect(() => {
    if (!userId || !readyRef.current) return
    const snapshot = { width, collapsed }
    const key = sidebarLayoutKey(snapshot)
    if (syncedKeyRef.current === key) return
    const timer = setTimeout(() => {
      void updateSidebarLayoutPreference(snapshot)
        .then((res) => {
          if (res?.success) syncedKeyRef.current = key
        })
        .catch(() => {
          // 上传失败保留旧基线，下一次改动再试
        })
    }, 500)
    return () => clearTimeout(timer)
  }, [userId, width, collapsed])
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
