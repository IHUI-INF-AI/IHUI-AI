// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'

/**
 * 开机进度页的轻量自动刷新。
 *
 * 这不是另一套轮询接口:页面仍是服务端组件,router.refresh() 会让它在原地重新读
 * 生产状态文件并重渲染,滚动位置与全屏状态都不会被重置。默认 30 秒一次,既能
 * 让开机自检的后续步骤自动出现,也不会把一台生产机打成轮询风暴。
 */
export function BootStatusLiveRefresh({ intervalMs = 30_000 }: { intervalMs?: number }) {
  const router = useRouter()

  React.useEffect(() => {
    const timer = window.setInterval(() => router.refresh(), intervalMs)
    return () => window.clearInterval(timer)
  }, [intervalMs, router])

  return null
}
