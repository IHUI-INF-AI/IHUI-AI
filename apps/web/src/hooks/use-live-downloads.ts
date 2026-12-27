// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * `useLiveDownloads` — 侧边栏「下载」栏的运行期真值(2026-11-02 立)。
 *
 * 失效方向刻意是"什么都不改":取不到(离线/超时/路由 404)就一直用构建期底稿,
 * 于是这条腿挂掉的可见表现是"版本号旧一格",而不是"整栏点不动"或抛错打断侧栏渲染。
 * 因此本 hook 不暴露 loading/error —— 调用方没有能据此分支的合法动作,给了只会诱导出
 * 一闪而过的骨架屏(AGENTS §0.3:说不出结论的中间态不要伪装成状态机)。
 *
 * 类型只走 `import type`:判据住在 downloads-live-meta(纯、两面可用),
 * 而 downloads-live.ts 含 `node:fs`,进了浏览器包就是构建错误。
 */
import { useEffect, useState } from 'react'

import type { LiveDownloads } from '@/config/downloads-live-meta'

interface DownloadsFeedDocument {
  downloads?: LiveDownloads
}

// 模块级共享：首页/侧栏可能同时挂载多个消费方，/downloads.json 是运行期静态真值，
// 同一会话只取一次即可；并发挂载共享同一个在途请求，避免重复下载与重复 setState。
let cachedLiveDownloads: LiveDownloads | null = null
let liveDownloadsRequest: Promise<LiveDownloads | null> | null = null

function loadLiveDownloads(): Promise<LiveDownloads | null> {
  if (liveDownloadsRequest) return liveDownloadsRequest
  if (typeof fetch === 'undefined') return Promise.resolve(null)
  liveDownloadsRequest = fetch('/downloads.json')
    .then((res) => (res.ok ? (res.json() as Promise<DownloadsFeedDocument>) : null))
    .then((doc) => {
      const downloads = doc?.downloads ?? null
      if (!downloads) {
        liveDownloadsRequest = null
        return null
      }
      cachedLiveDownloads = downloads
      return downloads
    })
    .catch(() => {
      liveDownloadsRequest = null
      return null
    })
  return liveDownloadsRequest
}

export function useLiveDownloads(): LiveDownloads | null {
  const [live, setLive] = useState<LiveDownloads | null>(() => cachedLiveDownloads)

  useEffect(() => {
    if (cachedLiveDownloads) {
      setLive(cachedLiveDownloads)
      return
    }
    let cancelled = false
    void loadLiveDownloads().then((downloads) => {
      if (!cancelled && downloads) setLive(downloads)
    })
    return () => {
      cancelled = true
    }
  }, [])

  return live
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
