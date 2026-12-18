// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { ArrowLeft, ListChecks, Users } from 'lucide-react'
import { useEffect, useState } from 'react'

import { MasterChatPanel } from '@/components/master/MasterChatPanel'
import { useAiPanelStore } from '@/stores/ai-panel'

/**
 * 手机浏览器里的总管对话（2026-12-04 立；2026-12-11 会话同源）。
 *
 * 会话 id 改为读写全局 `ihui-ai-panel` 里的 masterSessionId —— 原来这里自己存
 * `ihui.master.mobile.session`，和桌面 AI 面板是两套会话：手机上聊完回桌面，
 * 面板里是另一场对话。同一浏览器/同一域名下现在共用一场。
 *
 * 等 persist 水合完再挂面板：本页是直达入口，首帧 store 里还是 null，
 * 挂早了会把"上一场对话"当成新对话开一个。
 */
export default function MobileMasterPage() {
  const masterSessionId = useAiPanelStore((state) => state.masterSessionId)
  const setMasterSessionId = useAiPanelStore((state) => state.setMasterSessionId)
  const [hydrated, setHydrated] = useState(() => useAiPanelStore.persist.hasHydrated())

  useEffect(() => {
    if (useAiPanelStore.persist.hasHydrated()) {
      setHydrated(true)
      return
    }
    return useAiPanelStore.persist.onFinishHydration(() => setHydrated(true))
  }, [])

  // 这一页本身就是总管对话：水合完把全局面板收起来。手机档（<640）面板是全屏抽屉，
  // 不收起会把整页盖住 —— 实测 390px 打开 /m/master 只看到面板的「空工作区」，
  // 页面自己的标题和对话区完全进不去。放在水合之后，免得被 persist 的 open:true 盖回来。
  useEffect(() => {
    if (!hydrated) return
    if (useAiPanelStore.getState().open) useAiPanelStore.setState({ open: false })
  }, [hydrated])

  return (
    <div className="flex h-[100dvh] flex-col bg-master-soft-2">
      <header className="flex shrink-0 items-center gap-2 bg-master-canvas px-3 py-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <Link
          href="/"
          aria-label="返回首页"
          className="inline-flex h-9 w-9 items-center justify-center rounded-md text-master-ink-muted hover:bg-master-soft"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="truncate section-title-sm text-master-ink">AI 总管</p>
          <p className="truncate text-size-caption text-master-ink-subtle">派活、查任务、收交付物</p>
        </div>
        <Link
          href="/master"
          aria-label="我的智能体"
          className="font-[weight:inherit] inline-flex h-9 items-center gap-1 rounded-md px-2 text-label text-master-ink-muted hover:bg-master-soft"
        >
          <Users className="h-4 w-4" />
          智能体
        </Link>
        <Link
          href="/master?view=tasks"
          className="font-[weight:inherit] inline-flex h-9 items-center gap-1 rounded-md px-2 text-label text-master-ink-muted hover:bg-master-soft"
        >
          <ListChecks className="h-4 w-4" />
          我的任务
        </Link>
      </header>
      <main className="min-h-0 flex-1">
        {hydrated ? (
          <MasterChatPanel
            initialSessionId={masterSessionId ?? undefined}
            onSessionIdChange={setMasterSessionId}
          />
        ) : null}
      </main>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
